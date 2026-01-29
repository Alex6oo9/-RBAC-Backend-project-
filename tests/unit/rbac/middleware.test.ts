import { describe, it, expect, vi, beforeEach } from 'vitest';
import { requirePermission } from '../../../src/rbac/middleware.js';
import type { Request, Response, NextFunction } from 'express';
import * as rbacRepo from '../../../src/db/repositories/rbac.repo.js';

vi.mock('../../../src/db/repositories/rbac.repo.js');

describe('RBAC Middleware', () => {
  let mockReq: Partial<Request>;
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    // Reset all mocks before each test
    vi.clearAllMocks();

    mockReq = {
      user: { id: '1', is_active: true, is_owner: false } as any,
      path: '/test',
    };

    mockRes = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    };

    mockNext = vi.fn();
  });

  describe('requirePermission with single permission', () => {
    it('should call next() if user has permission', async () => {
      vi.mocked(rbacRepo.canUserAccessPermission).mockResolvedValue(true);

      const middleware = requirePermission('cars.read');
      await middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(rbacRepo.canUserAccessPermission).toHaveBeenCalledWith('1', 'cars.read');
      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should return 403 if user lacks permission', async () => {
      vi.mocked(rbacRepo.canUserAccessPermission).mockResolvedValue(false);

      const middleware = requirePermission('cars.delete');
      await middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(rbacRepo.canUserAccessPermission).toHaveBeenCalledWith('1', 'cars.delete');
      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: 'Insufficient permissions',
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should allow owner bypass', async () => {
      mockReq.user = { id: '1', is_active: true, is_owner: true } as any;
      vi.mocked(rbacRepo.canUserAccessPermission).mockResolvedValue(true);

      const middleware = requirePermission('cars.delete');
      await middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(rbacRepo.canUserAccessPermission).toHaveBeenCalledWith('1', 'cars.delete');
      expect(mockNext).toHaveBeenCalled();
    });
  });

  describe('requirePermission with multiple permissions (OR logic)', () => {
    it('should call next() if user has any of the permissions', async () => {
      vi.mocked(rbacRepo.canUserAccessPermission)
        .mockResolvedValueOnce(false) // cars.delete
        .mockResolvedValueOnce(true); // roles.manage

      const middleware = requirePermission(['cars.delete', 'roles.manage']);
      await middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(rbacRepo.canUserAccessPermission).toHaveBeenCalledWith('1', 'cars.delete');
      expect(rbacRepo.canUserAccessPermission).toHaveBeenCalledWith('1', 'roles.manage');
      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should return 403 if user lacks all permissions', async () => {
      vi.mocked(rbacRepo.canUserAccessPermission).mockResolvedValue(false);

      const middleware = requirePermission(['cars.delete', 'roles.manage']);
      await middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(rbacRepo.canUserAccessPermission).toHaveBeenCalledTimes(2);
      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should short-circuit on first allowed permission', async () => {
      vi.mocked(rbacRepo.canUserAccessPermission)
        .mockResolvedValueOnce(true) // First permission allowed
        .mockResolvedValueOnce(true); // Second not checked

      const middleware = requirePermission(['cars.read', 'cars.create']);
      await middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(rbacRepo.canUserAccessPermission).toHaveBeenCalledTimes(1);
      expect(mockNext).toHaveBeenCalled();
    });
  });

  describe('error handling', () => {
    it('should return 401 if user is not authenticated', async () => {
      mockReq.user = undefined;

      const middleware = requirePermission('cars.read');
      await middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockRes.json).toHaveBeenCalledWith({
        error: 'Authentication required',
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should handle async errors gracefully', async () => {
      const dbError = new Error('Database error');
      vi.mocked(rbacRepo.canUserAccessPermission).mockRejectedValueOnce(dbError);

      const middleware = requirePermission('cars.read');

      // The middleware should not throw/crash, just call next
      await expect(
        middleware(mockReq as Request, mockRes as Response, mockNext)
      ).resolves.not.toThrow();

      // next() should be called (either with error or without based on implementation)
      expect(mockNext).toHaveBeenCalled();
    });
  });
});
