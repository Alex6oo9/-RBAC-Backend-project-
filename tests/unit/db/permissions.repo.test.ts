import { describe, it, expect } from 'vitest';
import * as permissionsRepo from '../../../src/db/repositories/permissions.repo.js';
import { pool } from '../../../src/db/pool.js';

describe('Permissions Repository', () => {
  describe('listPermissions', () => {
    it('should return all active permissions', async () => {
      const permissions = await permissionsRepo.listPermissions();

      expect(permissions.length).toBeGreaterThan(0);
      expect(permissions[0]).toHaveProperty('id');
      expect(permissions[0]).toHaveProperty('key');
      expect(permissions[0]).toHaveProperty('description');
      expect(permissions[0]).toHaveProperty('is_active');
      expect(permissions[0].is_active).toBe(true);
    });

    it('should include seeded permissions', async () => {
      const permissions = await permissionsRepo.listPermissions();

      const keys = permissions.map((p) => p.key);
      expect(keys).toContain('cars.read');
      expect(keys).toContain('roles.manage');
      expect(keys).toContain('permissions.assign');
    });
  });

  describe('getPermissionByKey', () => {
    it('should return permission when key exists', async () => {
      const perm = await permissionsRepo.getPermissionByKey('cars.read');

      expect(perm).toBeDefined();
      expect(perm?.key).toBe('cars.read');
      expect(perm?.is_active).toBe(true);
    });

    it('should return null when key does not exist', async () => {
      const perm = await permissionsRepo.getPermissionByKey('nonexistent.permission');
      expect(perm).toBeNull();
    });
  });

  describe('createPermission', () => {
    it('should create new permission', async () => {
      const key = `test.permission.${Date.now()}`;
      const description = 'Test permission';

      const permission = await permissionsRepo.createPermission(key, description);

      expect(permission.id).toBeDefined();
      expect(permission.key).toBe(key);
      expect(permission.description).toBe(description);
      expect(permission.is_active).toBe(true);
    });

    it('should reject duplicate permission key', async () => {
      const key = `duplicate.permission.${Date.now()}`;

      await permissionsRepo.createPermission(key, 'First');

      await expect(
        permissionsRepo.createPermission(key, 'Second')
      ).rejects.toThrow();
    });

    it('should create permission with null description', async () => {
      const key = `test.null.${Date.now()}`;

      const permission = await permissionsRepo.createPermission(key, null);

      expect(permission.key).toBe(key);
      expect(permission.description).toBeNull();
    });
  });

  describe('setPermissionActive', () => {
    it('should deactivate permission', async () => {
      const key = `test.deactivate.${Date.now()}`;
      const perm = await permissionsRepo.createPermission(key, 'Test');

      await permissionsRepo.setPermissionActive(perm.id, false);

      const updated = await pool.query(
        'SELECT is_active FROM permissions WHERE id = $1',
        [perm.id]
      );
      expect(updated.rows[0].is_active).toBe(false);
    });

    it('should reactivate permission', async () => {
      const key = `test.reactivate.${Date.now()}`;
      const perm = await permissionsRepo.createPermission(key, 'Test');

      await permissionsRepo.setPermissionActive(perm.id, false);
      await permissionsRepo.setPermissionActive(perm.id, true);

      const updated = await pool.query(
        'SELECT is_active FROM permissions WHERE id = $1',
        [perm.id]
      );
      expect(updated.rows[0].is_active).toBe(true);
    });
  });

  describe('getPermissionId', () => {
    it('should return ID for existing permission key', async () => {
      const id = await permissionsRepo.getPermissionId('cars.read');
      expect(id).toBeDefined();
      expect(typeof id).toBe('string'); // UUID
    });

    it('should return null for non-existent key', async () => {
      const id = await permissionsRepo.getPermissionId('nonexistent.key');
      expect(id).toBeNull();
    });
  });
});
