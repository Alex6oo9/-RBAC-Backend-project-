import { describe, it, expect } from 'vitest';
import * as rbacRepo from '../../../src/db/repositories/rbac.repo.js';
import {
  createTestUser,
  createOwnerUser,
  createTestRole,
  assignRoleToUser,
  assignPermissionToRole,
  setUserPermissionOverride,
} from '../../helpers/db.helper.js';
import { pool } from '../../../src/db/pool.js';

describe('RBAC Repository - Permission Evaluation', () => {
  describe('Rule 1: Owner Bypass', () => {
    it('should allow all permissions for owner users', async () => {
      const { user } = await createOwnerUser();

      const canRead = await rbacRepo.canUserAccessPermission(user.id, 'cars.read');
      const canDelete = await rbacRepo.canUserAccessPermission(user.id, 'cars.delete');
      const canManageRoles = await rbacRepo.canUserAccessPermission(
        user.id,
        'roles.manage'
      );

      expect(canRead).toBe(true);
      expect(canDelete).toBe(true);
      expect(canManageRoles).toBe(true);
    });

    it('should allow even non-existent permissions for owners', async () => {
      const { user } = await createOwnerUser();

      const canAccess = await rbacRepo.canUserAccessPermission(
        user.id,
        'nonexistent.permission'
      );

      expect(canAccess).toBe(true);
    });

    it('should deny if owner is inactive', async () => {
      const { user } = await createTestUser({ is_owner: true, is_active: false });

      const canAccess = await rbacRepo.canUserAccessPermission(user.id, 'cars.read');

      expect(canAccess).toBe(false);
    });
  });

  describe('Rule 2: Deny Override Wins', () => {
    it('should deny access when user has deny override', async () => {
      const { user: actor } = await createOwnerUser();
      const { user } = await createTestUser();

      // Add deny override
      await setUserPermissionOverride(user.id, 'cars.read', 'deny', actor.id);

      const canAccess = await rbacRepo.canUserAccessPermission(user.id, 'cars.read');

      expect(canAccess).toBe(false);
    });

    it('should deny even if user has role with permission', async () => {
      const { user: actor } = await createOwnerUser();
      const { user } = await createTestUser();
      const role = await createTestRole('Test Role', actor.id);

      // Assign role with permission
      await assignPermissionToRole(role.id, 'cars.read', actor.id);
      await assignRoleToUser(user.id, role.id, actor.id);

      // Add deny override (should win)
      await setUserPermissionOverride(user.id, 'cars.read', 'deny', actor.id);

      const canAccess = await rbacRepo.canUserAccessPermission(user.id, 'cars.read');

      expect(canAccess).toBe(false);
    });

    it('should ignore revoked deny overrides', async () => {
      const { user: actor } = await createOwnerUser();
      const { user } = await createTestUser();
      const role = await createTestRole('Test Role', actor.id);

      await assignPermissionToRole(role.id, 'cars.read', actor.id);
      await assignRoleToUser(user.id, role.id, actor.id);

      // Add deny override
      await setUserPermissionOverride(user.id, 'cars.read', 'deny', actor.id);

      // Revoke the deny
      await rbacRepo.revokeUserPermissionOverride(user.id, 'cars.read', actor.id);

      const canAccess = await rbacRepo.canUserAccessPermission(user.id, 'cars.read');

      // Should now allow based on role
      expect(canAccess).toBe(true);
    });

    it('should ignore deny for inactive permissions', async () => {
      const { user: actor } = await createOwnerUser();
      const { user } = await createTestUser();

      // Add deny override
      await setUserPermissionOverride(user.id, 'cars.read', 'deny', actor.id);

      // Deactivate the permission
      const permId = await pool.query(
        'SELECT id FROM permissions WHERE key = $1',
        ['cars.read']
      );
      await pool.query('UPDATE permissions SET is_active = false WHERE id = $1', [
        permId.rows[0].id,
      ]);

      const canAccess = await rbacRepo.canUserAccessPermission(user.id, 'cars.read');

      // Should deny (default deny)
      expect(canAccess).toBe(false);

      // Reactivate for other tests
      await pool.query('UPDATE permissions SET is_active = true WHERE id = $1', [
        permId.rows[0].id,
      ]);
    });
  });

  describe('Rule 3: Grant Override', () => {
    it('should allow access with grant override', async () => {
      const { user: actor } = await createOwnerUser();
      const { user } = await createTestUser();

      // Add grant override
      await setUserPermissionOverride(user.id, 'cars.read', 'grant', actor.id);

      const canAccess = await rbacRepo.canUserAccessPermission(user.id, 'cars.read');

      expect(canAccess).toBe(true);
    });

    it('should allow even without role assignment', async () => {
      const { user: actor } = await createOwnerUser();
      const { user } = await createTestUser();

      await setUserPermissionOverride(user.id, 'cars.delete', 'grant', actor.id);

      const canAccess = await rbacRepo.canUserAccessPermission(user.id, 'cars.delete');

      expect(canAccess).toBe(true);
    });

    it('should ignore revoked grant overrides', async () => {
      const { user: actor } = await createOwnerUser();
      const { user } = await createTestUser();

      await setUserPermissionOverride(user.id, 'cars.read', 'grant', actor.id);
      await rbacRepo.revokeUserPermissionOverride(user.id, 'cars.read', actor.id);

      const canAccess = await rbacRepo.canUserAccessPermission(user.id, 'cars.read');

      expect(canAccess).toBe(false);
    });

    it('should not override a deny (deny always wins)', async () => {
      const { user: actor } = await createOwnerUser();
      const { user } = await createTestUser();
      const role = await createTestRole('Test Role', actor.id);

      // Give user permission via role
      await assignPermissionToRole(role.id, 'cars.read', actor.id);
      await assignRoleToUser(user.id, role.id, actor.id);

      // Add deny (should override the role-based grant)
      await setUserPermissionOverride(user.id, 'cars.read', 'deny', actor.id);

      const canAccess = await rbacRepo.canUserAccessPermission(user.id, 'cars.read');

      // Deny should win over role-based grant
      expect(canAccess).toBe(false);
    });
  });

  describe('Rule 4: Role-Based Grants', () => {
    it('should allow access through role permission', async () => {
      const { user: actor } = await createOwnerUser();
      const { user } = await createTestUser();
      const role = await createTestRole('Test Role', actor.id);

      await assignPermissionToRole(role.id, 'cars.read', actor.id);
      await assignRoleToUser(user.id, role.id, actor.id);

      const canAccess = await rbacRepo.canUserAccessPermission(user.id, 'cars.read');

      expect(canAccess).toBe(true);
    });

    it('should allow with multiple roles', async () => {
      const { user: actor } = await createOwnerUser();
      const { user } = await createTestUser();
      const role1 = await createTestRole('Role 1', actor.id);
      const role2 = await createTestRole('Role 2', actor.id);

      await assignPermissionToRole(role1.id, 'cars.read', actor.id);
      await assignPermissionToRole(role2.id, 'rentals.read', actor.id);
      await assignRoleToUser(user.id, role1.id, actor.id);
      await assignRoleToUser(user.id, role2.id, actor.id);

      const canReadCars = await rbacRepo.canUserAccessPermission(user.id, 'cars.read');
      const canReadRentals = await rbacRepo.canUserAccessPermission(
        user.id,
        'rentals.read'
      );

      expect(canReadCars).toBe(true);
      expect(canReadRentals).toBe(true);
    });

    it('should ignore revoked role assignments', async () => {
      const { user: actor } = await createOwnerUser();
      const { user } = await createTestUser();
      const role = await createTestRole('Test Role', actor.id);

      await assignPermissionToRole(role.id, 'cars.read', actor.id);
      await assignRoleToUser(user.id, role.id, actor.id);

      // Revoke role
      await pool.query(
        `UPDATE user_roles
         SET revoked_at = NOW()
         WHERE user_id = $1 AND role_id = $2`,
        [user.id, role.id]
      );

      const canAccess = await rbacRepo.canUserAccessPermission(user.id, 'cars.read');

      expect(canAccess).toBe(false);
    });

    it('should ignore inactive roles', async () => {
      const { user: actor } = await createOwnerUser();
      const { user } = await createTestUser();
      const role = await createTestRole('Test Role', actor.id);

      await assignPermissionToRole(role.id, 'cars.read', actor.id);
      await assignRoleToUser(user.id, role.id, actor.id);

      // Deactivate role
      await pool.query('UPDATE roles SET is_active = false WHERE id = $1', [role.id]);

      const canAccess = await rbacRepo.canUserAccessPermission(user.id, 'cars.read');

      expect(canAccess).toBe(false);
    });

    it('should ignore revoked role permissions', async () => {
      const { user: actor } = await createOwnerUser();
      const { user } = await createTestUser();
      const role = await createTestRole('Test Role', actor.id);

      await assignPermissionToRole(role.id, 'cars.read', actor.id);
      await assignRoleToUser(user.id, role.id, actor.id);

      // Revoke permission from role
      await pool.query(
        `UPDATE role_permissions
         SET revoked_at = NOW()
         WHERE role_id = $1`,
        [role.id]
      );

      const canAccess = await rbacRepo.canUserAccessPermission(user.id, 'cars.read');

      expect(canAccess).toBe(false);
    });

    it('should ignore inactive permissions in roles', async () => {
      const { user: actor } = await createOwnerUser();
      const { user } = await createTestUser();
      const role = await createTestRole('Test Role', actor.id);

      await assignPermissionToRole(role.id, 'cars.read', actor.id);
      await assignRoleToUser(user.id, role.id, actor.id);

      // Deactivate permission
      const permId = await pool.query(
        'SELECT id FROM permissions WHERE key = $1',
        ['cars.read']
      );
      await pool.query('UPDATE permissions SET is_active = false WHERE id = $1', [
        permId.rows[0].id,
      ]);

      const canAccess = await rbacRepo.canUserAccessPermission(user.id, 'cars.read');

      expect(canAccess).toBe(false);

      // Reactivate
      await pool.query('UPDATE permissions SET is_active = true WHERE id = $1', [
        permId.rows[0].id,
      ]);
    });
  });

  describe('Rule 5: Default Deny', () => {
    it('should deny when user has no grants', async () => {
      const { user } = await createTestUser();

      const canAccess = await rbacRepo.canUserAccessPermission(user.id, 'cars.read');

      expect(canAccess).toBe(false);
    });

    it('should deny for inactive users', async () => {
      const { user: actor } = await createOwnerUser();
      const { user } = await createTestUser({ is_active: false });
      const role = await createTestRole('Test Role', actor.id);

      await assignPermissionToRole(role.id, 'cars.read', actor.id);
      await assignRoleToUser(user.id, role.id, actor.id);

      const canAccess = await rbacRepo.canUserAccessPermission(user.id, 'cars.read');

      expect(canAccess).toBe(false);
    });

    it('should deny for non-existent users', async () => {
      const nonExistentUserId = '00000000-0000-0000-0000-000000000000';
      const canAccess = await rbacRepo.canUserAccessPermission(nonExistentUserId, 'cars.read');

      expect(canAccess).toBe(false);
    });
  });

  describe('getEffectivePermissions', () => {
    it('should return all permissions for owner', async () => {
      const { user } = await createOwnerUser();

      const permissions = await rbacRepo.getEffectivePermissions(user.id);

      // Should include all seeded permissions
      expect(permissions.length).toBeGreaterThan(15);
      expect(permissions).toContain('cars.read');
      expect(permissions).toContain('roles.manage');
      expect(permissions).toContain('permissions.assign');
    });

    it('should merge role and grant overrides', async () => {
      const { user: actor } = await createOwnerUser();
      const { user } = await createTestUser();
      const role = await createTestRole('Test Role', actor.id);

      await assignPermissionToRole(role.id, 'cars.read', actor.id);
      await assignRoleToUser(user.id, role.id, actor.id);
      await setUserPermissionOverride(user.id, 'rentals.read', 'grant', actor.id);

      const permissions = await rbacRepo.getEffectivePermissions(user.id);

      expect(permissions).toContain('cars.read');
      expect(permissions).toContain('rentals.read');
    });

    it('should exclude denied permissions', async () => {
      const { user: actor } = await createOwnerUser();
      const { user } = await createTestUser();
      const role = await createTestRole('Test Role', actor.id);

      await assignPermissionToRole(role.id, 'cars.read', actor.id);
      await assignPermissionToRole(role.id, 'cars.create', actor.id);
      await assignRoleToUser(user.id, role.id, actor.id);

      // Deny one permission
      await setUserPermissionOverride(user.id, 'cars.create', 'deny', actor.id);

      const permissions = await rbacRepo.getEffectivePermissions(user.id);

      expect(permissions).toContain('cars.read');
      expect(permissions).not.toContain('cars.create');
    });

    it('should return empty array for user with no permissions', async () => {
      const { user } = await createTestUser();

      const permissions = await rbacRepo.getEffectivePermissions(user.id);

      expect(permissions).toEqual([]);
    });

    it('should return empty array for inactive user', async () => {
      const { user } = await createTestUser({ is_active: false });

      const permissions = await rbacRepo.getEffectivePermissions(user.id);

      expect(permissions).toEqual([]);
    });

    it('should not include duplicates', async () => {
      const { user: actor } = await createOwnerUser();
      const { user } = await createTestUser();
      const role1 = await createTestRole('Role 1', actor.id);
      const role2 = await createTestRole('Role 2', actor.id);

      // Both roles grant same permission
      await assignPermissionToRole(role1.id, 'cars.read', actor.id);
      await assignPermissionToRole(role2.id, 'cars.read', actor.id);
      await assignRoleToUser(user.id, role1.id, actor.id);
      await assignRoleToUser(user.id, role2.id, actor.id);

      const permissions = await rbacRepo.getEffectivePermissions(user.id);

      const carsReadCount = permissions.filter((p) => p === 'cars.read').length;
      expect(carsReadCount).toBe(1);
    });
  });

  describe('setUserPermissionOverride', () => {
    it('should create grant override', async () => {
      const { user: actor } = await createOwnerUser();
      const { user } = await createTestUser();

      await rbacRepo.setUserPermissionOverride(user.id, 'cars.read', 'grant', actor.id);

      const canAccess = await rbacRepo.canUserAccessPermission(user.id, 'cars.read');
      expect(canAccess).toBe(true);
    });

    it('should create deny override', async () => {
      const { user: actor } = await createOwnerUser();
      const { user } = await createTestUser();

      await rbacRepo.setUserPermissionOverride(user.id, 'cars.read', 'deny', actor.id);

      const canAccess = await rbacRepo.canUserAccessPermission(user.id, 'cars.read');
      expect(canAccess).toBe(false);
    });
  });

  describe('revokeUserPermissionOverride', () => {
    it('should revoke permission override', async () => {
      const { user: actor } = await createOwnerUser();
      const { user } = await createTestUser();

      await setUserPermissionOverride(user.id, 'cars.read', 'grant', actor.id);
      await rbacRepo.revokeUserPermissionOverride(user.id, 'cars.read', actor.id);

      const result = await pool.query(
        `SELECT * FROM user_permissions up
         JOIN permissions p ON up.permission_id = p.id
         WHERE up.user_id = $1 AND p.key = $2`,
        [user.id, 'cars.read']
      );

      expect(result.rows[0].revoked_at).toBeDefined();
    });
  });
});
