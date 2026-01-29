import { describe, it, expect } from 'vitest';
import * as rolesRepo from '../../../src/db/repositories/roles.repo.js';
import { createTestUser, createOwnerUser, getPermissionId } from '../../helpers/db.helper.js';
import { pool } from '../../../src/db/pool.js';

describe('Roles Repository', () => {
  describe('createRole', () => {
    it('should create a new role', async () => {
      const { user } = await createOwnerUser();

      const role = await rolesRepo.createRole(
        'Test Role',
        'Test role description',
        user.id
      );

      expect(role.id).toBeDefined();
      expect(role.name).toBe('Test Role');
      expect(role.description).toBe('Test role description');
      expect(role.is_active).toBe(true);
      expect(role.created_by).toBe(user.id);
    });

    it('should create role with null description', async () => {
      const { user } = await createOwnerUser();

      const role = await rolesRepo.createRole('Test Role', null, user.id);

      expect(role.description).toBeNull();
    });

    it('should reject duplicate role name', async () => {
      const { user } = await createOwnerUser();

      await rolesRepo.createRole('Duplicate Role', null, user.id);

      await expect(
        rolesRepo.createRole('Duplicate Role', null, user.id)
      ).rejects.toThrow();
    });
  });

  describe('listRoles', () => {
    it('should return all active roles', async () => {
      const { user } = await createOwnerUser();
      await rolesRepo.createRole('Role 1', null, user.id);
      await rolesRepo.createRole('Role 2', null, user.id);

      const roles = await rolesRepo.listRoles();

      expect(roles.length).toBeGreaterThanOrEqual(2);
      expect(roles[0]).toHaveProperty('id');
      expect(roles[0]).toHaveProperty('name');
      expect(roles[0].is_active).toBe(true);
    });

    it('should include permission_count for each role', async () => {
      const { user } = await createOwnerUser();
      const role = await rolesRepo.createRole('Test Role', null, user.id);

      // Assign some permissions
      await rolesRepo.setRolePermissions(role.id, ['cars.read', 'cars.create'], user.id);

      const roles = await rolesRepo.listRoles();
      const foundRole = roles.find((r) => r.id === role.id);

      expect(foundRole).toBeDefined();
      expect(foundRole?.permission_count).toBe(2);
    });
  });

  describe('getRoleById', () => {
    it('should return role when ID exists', async () => {
      const { user } = await createOwnerUser();
      const created = await rolesRepo.createRole('Test Role', 'Description', user.id);

      const role = await rolesRepo.getRoleById(created.id);

      expect(role).toBeDefined();
      expect(role?.id).toBe(created.id);
      expect(role?.name).toBe('Test Role');
    });

    it('should return null when ID does not exist', async () => {
      const nonExistentRoleId = '00000000-0000-0000-0000-000000000000';
      const role = await rolesRepo.getRoleById(nonExistentRoleId);
      expect(role).toBeNull();
    });
  });

  describe('getRolePermissions', () => {
    it('should return permission keys for role', async () => {
      const { user } = await createOwnerUser();
      const role = await rolesRepo.createRole('Test Role', null, user.id);

      await rolesRepo.setRolePermissions(
        role.id,
        ['cars.read', 'cars.create', 'rentals.read'],
        user.id
      );

      const permissions = await rolesRepo.getRolePermissions(role.id);

      expect(permissions.length).toBe(3);
      expect(permissions).toContain('cars.read');
      expect(permissions).toContain('cars.create');
      expect(permissions).toContain('rentals.read');
    });

    it('should return empty array for role with no permissions', async () => {
      const { user } = await createOwnerUser();
      const role = await rolesRepo.createRole('Empty Role', null, user.id);

      const permissions = await rolesRepo.getRolePermissions(role.id);

      expect(permissions).toEqual([]);
    });

    it('should not include revoked permissions', async () => {
      const { user } = await createOwnerUser();
      const role = await rolesRepo.createRole('Test Role', null, user.id);

      // Set permissions
      await rolesRepo.setRolePermissions(role.id, ['cars.read', 'cars.create'], user.id);

      // Replace with different set
      await rolesRepo.setRolePermissions(role.id, ['cars.read'], user.id);

      const permissions = await rolesRepo.getRolePermissions(role.id);

      expect(permissions).toEqual(['cars.read']);
      expect(permissions).not.toContain('cars.create');
    });
  });

  describe('setRolePermissions', () => {
    it('should set permissions for role', async () => {
      const { user } = await createOwnerUser();
      const role = await rolesRepo.createRole('Test Role', null, user.id);

      await rolesRepo.setRolePermissions(
        role.id,
        ['cars.read', 'cars.create'],
        user.id
      );

      const permissions = await rolesRepo.getRolePermissions(role.id);
      expect(permissions.length).toBe(2);
    });

    it('should replace existing permissions (revoke old, add new)', async () => {
      const { user } = await createOwnerUser();
      const role = await rolesRepo.createRole('Test Role', null, user.id);

      // Set initial permissions
      await rolesRepo.setRolePermissions(role.id, ['cars.read', 'cars.create'], user.id);

      // Replace with new set
      await rolesRepo.setRolePermissions(
        role.id,
        ['rentals.read', 'purchases.read'],
        user.id
      );

      const permissions = await rolesRepo.getRolePermissions(role.id);

      expect(permissions.length).toBe(2);
      expect(permissions).toContain('rentals.read');
      expect(permissions).toContain('purchases.read');
      expect(permissions).not.toContain('cars.read');
      expect(permissions).not.toContain('cars.create');
    });

    it('should handle empty permissions array (revoke all)', async () => {
      const { user } = await createOwnerUser();
      const role = await rolesRepo.createRole('Test Role', null, user.id);

      await rolesRepo.setRolePermissions(role.id, ['cars.read'], user.id);
      await rolesRepo.setRolePermissions(role.id, [], user.id);

      const permissions = await rolesRepo.getRolePermissions(role.id);
      expect(permissions).toEqual([]);
    });

    it('should use transaction (all or nothing)', async () => {
      const { user } = await createOwnerUser();
      const role = await rolesRepo.createRole('Test Role', null, user.id);

      // Try to set permissions with invalid key (should fail entirely)
      await expect(
        rolesRepo.setRolePermissions(
          role.id,
          ['cars.read', 'invalid.permission.key'],
          user.id
        )
      ).rejects.toThrow();

      // No permissions should be assigned
      const permissions = await rolesRepo.getRolePermissions(role.id);
      expect(permissions).toEqual([]);
    });
  });

  describe('assignRoleToUser', () => {
    it('should assign role to user', async () => {
      const { user: owner } = await createOwnerUser();
      const { user: employee } = await createTestUser();
      const role = await rolesRepo.createRole('Test Role', null, owner.id);

      await rolesRepo.assignRoleToUser(employee.id, role.id, owner.id);

      const result = await pool.query(
        `SELECT * FROM user_roles
         WHERE user_id = $1 AND role_id = $2 AND revoked_at IS NULL`,
        [employee.id, role.id]
      );

      expect(result.rows.length).toBe(1);
      expect(result.rows[0].assigned_by).toBe(owner.id);
    });

    it('should prevent duplicate active role assignment', async () => {
      const { user: owner } = await createOwnerUser();
      const { user: employee } = await createTestUser();
      const role = await rolesRepo.createRole('Test Role', null, owner.id);

      await rolesRepo.assignRoleToUser(employee.id, role.id, owner.id);

      await expect(
        rolesRepo.assignRoleToUser(employee.id, role.id, owner.id)
      ).rejects.toThrow();
    });
  });

  describe('revokeRoleFromUser', () => {
    it('should revoke role by setting revoked_at', async () => {
      const { user: owner } = await createOwnerUser();
      const { user: employee } = await createTestUser();
      const role = await rolesRepo.createRole('Test Role', null, owner.id);

      await rolesRepo.assignRoleToUser(employee.id, role.id, owner.id);
      await rolesRepo.revokeRoleFromUser(employee.id, role.id, owner.id);

      const result = await pool.query(
        `SELECT * FROM user_roles
         WHERE user_id = $1 AND role_id = $2`,
        [employee.id, role.id]
      );

      expect(result.rows[0].revoked_at).toBeDefined();
      expect(result.rows[0].revoked_at).toBeInstanceOf(Date);
    });
  });

  describe('setRoleActive', () => {
    it('should deactivate role', async () => {
      const { user } = await createOwnerUser();
      const role = await rolesRepo.createRole('Test Role', null, user.id);

      await rolesRepo.setRoleActive(role.id, false);

      const updated = await rolesRepo.getRoleById(role.id);
      expect(updated?.is_active).toBe(false);
    });

    it('should reactivate role', async () => {
      const { user } = await createOwnerUser();
      const role = await rolesRepo.createRole('Test Role', null, user.id);

      await rolesRepo.setRoleActive(role.id, false);
      await rolesRepo.setRoleActive(role.id, true);

      const updated = await rolesRepo.getRoleById(role.id);
      expect(updated?.is_active).toBe(true);
    });
  });
});
