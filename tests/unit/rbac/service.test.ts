import { describe, it, expect } from 'vitest';
import * as rbacService from '../../../src/rbac/service.js';
import {
  createTestUser,
  createOwnerUser,
  createTestRole,
  assignRoleToUser,
  assignPermissionToRole,
  setUserPermissionOverride,
} from '../../helpers/db.helper.js';
import { pool } from '../../../src/db/pool.js';

describe('RBAC Service', () => {
  describe('getEffectivePermissions', () => {
    it('should return all permissions for owner', async () => {
      const { user } = await createOwnerUser();

      const permissions = await rbacService.getEffectivePermissions(user.id);

      expect(permissions.length).toBeGreaterThan(15);
      expect(permissions).toContain('cars.read');
      expect(permissions).toContain('roles.manage');
    });

    it('should merge role and grant permissions', async () => {
      const { user: actor } = await createOwnerUser();
      const { user } = await createTestUser();
      const role = await createTestRole('Test Role', actor.id);

      await assignPermissionToRole(role.id, 'cars.read', actor.id);
      await assignRoleToUser(user.id, role.id, actor.id);
      await setUserPermissionOverride(user.id, 'rentals.read', 'grant', actor.id);

      const permissions = await rbacService.getEffectivePermissions(user.id);

      expect(permissions).toContain('cars.read');
      expect(permissions).toContain('rentals.read');
    });

    it('should filter out denied permissions', async () => {
      const { user: actor } = await createOwnerUser();
      const { user } = await createTestUser();
      const role = await createTestRole('Test Role', actor.id);

      await assignPermissionToRole(role.id, 'cars.read', actor.id);
      await assignPermissionToRole(role.id, 'cars.create', actor.id);
      await assignRoleToUser(user.id, role.id, actor.id);
      await setUserPermissionOverride(user.id, 'cars.create', 'deny', actor.id);

      const permissions = await rbacService.getEffectivePermissions(user.id);

      expect(permissions).toContain('cars.read');
      expect(permissions).not.toContain('cars.create');
    });

    it('should return empty array for user with no permissions', async () => {
      const { user } = await createTestUser();

      const permissions = await rbacService.getEffectivePermissions(user.id);

      expect(permissions).toEqual([]);
    });
  });

  describe('getUserRoles', () => {
    it('should return active role names', async () => {
      const { user: actor } = await createOwnerUser();
      const { user } = await createTestUser();
      const role1 = await createTestRole('Manager', actor.id);
      const role2 = await createTestRole('Sales', actor.id);

      await assignRoleToUser(user.id, role1.id, actor.id);
      await assignRoleToUser(user.id, role2.id, actor.id);

      const roles = await rbacService.getUserRoles(user.id);

      expect(roles).toContain('Manager');
      expect(roles).toContain('Sales');
      expect(roles.length).toBe(2);
    });

    it('should return empty array for user with no roles', async () => {
      const { user } = await createTestUser();

      const roles = await rbacService.getUserRoles(user.id);

      expect(roles).toEqual([]);
    });

    it('should not include revoked roles', async () => {
      const { user: actor } = await createOwnerUser();
      const { user } = await createTestUser();
      const role = await createTestRole('Manager', actor.id);

      await assignRoleToUser(user.id, role.id, actor.id);

      // Revoke role
      await pool.query(
        `UPDATE user_roles SET revoked_at = NOW()
         WHERE user_id = $1 AND role_id = $2`,
        [user.id, role.id]
      );

      const roles = await rbacService.getUserRoles(user.id);

      expect(roles).toEqual([]);
    });

    it('should not include inactive roles', async () => {
      const { user: actor } = await createOwnerUser();
      const { user } = await createTestUser();
      const role = await createTestRole('Manager', actor.id);

      await assignRoleToUser(user.id, role.id, actor.id);

      // Deactivate role
      await pool.query('UPDATE roles SET is_active = false WHERE id = $1', [role.id]);

      const roles = await rbacService.getUserRoles(user.id);

      expect(roles).toEqual([]);
    });
  });

  describe('canUserAccess', () => {
    it('should return true for owner', async () => {
      const { user } = await createOwnerUser();

      const canAccess = await rbacService.canUserAccess(user.id, 'cars.read');

      expect(canAccess).toBe(true);
    });

    it('should return true for user with permission', async () => {
      const { user: actor } = await createOwnerUser();
      const { user } = await createTestUser();
      const role = await createTestRole('Test Role', actor.id);

      await assignPermissionToRole(role.id, 'cars.read', actor.id);
      await assignRoleToUser(user.id, role.id, actor.id);

      const canAccess = await rbacService.canUserAccess(user.id, 'cars.read');

      expect(canAccess).toBe(true);
    });

    it('should return false for user without permission', async () => {
      const { user } = await createTestUser();

      const canAccess = await rbacService.canUserAccess(user.id, 'cars.read');

      expect(canAccess).toBe(false);
    });

    it('should return false when denied', async () => {
      const { user: actor } = await createOwnerUser();
      const { user } = await createTestUser();

      await setUserPermissionOverride(user.id, 'cars.read', 'deny', actor.id);

      const canAccess = await rbacService.canUserAccess(user.id, 'cars.read');

      expect(canAccess).toBe(false);
    });
  });
});
