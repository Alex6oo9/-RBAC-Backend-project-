import { describe, it, expect, vi } from 'vitest';
import { requireAuth } from '../../../src/auth/middleware.js';
import type { Request, Response, NextFunction } from 'express';

describe('Auth Middleware', () => {
  describe('requireAuth', () => {
    it('should call next() for authenticated active user', () => {
      const mockReq = {
        isAuthenticated: vi.fn().mockReturnValue(true),
        user: { id: 1, is_active: true },
      } as unknown as Request;

      const mockRes = {} as Response;
      const mockNext = vi.fn() as NextFunction;

      requireAuth(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalled();
    });

    it('should return 401 for unauthenticated user', () => {
      const mockReq = {
        isAuthenticated: vi.fn().mockReturnValue(false),
        path: '/test',
      } as unknown as Request;

      const mockRes = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response;

      const mockNext = vi.fn() as NextFunction;

      requireAuth(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockRes.json).toHaveBeenCalledWith({ error: 'Authentication required' });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 403 for inactive user', () => {
      const mockReq = {
        isAuthenticated: vi.fn().mockReturnValue(true),
        user: { id: 1, is_active: false },
      } as unknown as Request;

      const mockRes = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      } as unknown as Response;

      const mockNext = vi.fn() as NextFunction;

      requireAuth(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith({ error: 'Account is inactive' });
      expect(mockNext).not.toHaveBeenCalled();
    });
  });
});
