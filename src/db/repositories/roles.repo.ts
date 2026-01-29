import { pool } from '../pool.js';
import type { Role, RoleWithPermissions } from '../../types/models.js';
import { getPermissionId } from './permissions.repo.js';

/**
 * Create a new role
 */
export async function createRole(
  name: string,
  description: string | null,
  createdBy: string
): Promise<Role> {
  const result = await pool.query<Role>(
    `INSERT INTO roles (name, description, created_by, is_active)
     VALUES ($1, $2, $3, true)
     RETURNING id, name, description, is_active, created_by, created_at, updated_at`,
    [name, description, createdBy]
  );

  return result.rows[0];
}

/**
 * List all active roles with permission counts
 */
export async function listRoles(): Promise<RoleWithPermissions[]> {
  const result = await pool.query<RoleWithPermissions>(
    `SELECT
       r.id,
       r.name,
       r.description,
       r.is_active,
       r.created_by,
       r.created_at,
       r.updated_at,
       CAST(COUNT(rp.permission_id) FILTER (WHERE rp.revoked_at IS NULL) AS INTEGER) AS permission_count
     FROM roles r
     LEFT JOIN role_permissions rp ON r.id = rp.role_id AND rp.revoked_at IS NULL
     WHERE r.is_active = true
     GROUP BY r.id
     ORDER BY r.created_at DESC`
  );

  return result.rows;
}

/**
 * Get role by ID
 */
export async function getRoleById(roleId: string): Promise<Role | null> {
  const result = await pool.query<Role>(
    `SELECT id, name, description, is_active, created_by, created_at, updated_at
     FROM roles
     WHERE id = $1`,
    [roleId]
  );

  return result.rows[0] || null;
}

/**
 * Get active permissions for a role (returns permission keys)
 */
export async function getRolePermissions(roleId: string): Promise<string[]> {
  const result = await pool.query<{ key: string }>(
    `SELECT p.key
     FROM role_permissions rp
     JOIN permissions p ON rp.permission_id = p.id
     WHERE rp.role_id = $1
       AND rp.revoked_at IS NULL
       AND p.is_active = true
     ORDER BY p.key ASC`,
    [roleId]
  );

  return result.rows.map((row) => row.key);
}

/**
 * Set role permissions (replace set)
 * Revokes all existing permissions and adds new ones in a transaction
 */
export async function setRolePermissions(
  roleId: string,
  permissionKeys: string[],
  actorId: string
): Promise<void> {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Revoke all existing permissions (note: no revoked_by column in actual schema)
    await client.query(
      `UPDATE role_permissions
       SET revoked_at = NOW()
       WHERE role_id = $1 AND revoked_at IS NULL`,
      [roleId]
    );

    // Add new permissions (column is 'granted_by' not 'assigned_by')
    for (const permKey of permissionKeys) {
      const permId = await getPermissionId(permKey);
      if (!permId) {
        throw new Error(`Permission '${permKey}' not found`);
      }

      await client.query(
        `INSERT INTO role_permissions (role_id, permission_id, granted_by)
         VALUES ($1, $2, $3)`,
        [roleId, permId, actorId]
      );
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Assign a role to a user
 */
export async function assignRoleToUser(
  userId: string,
  roleId: string,
  assignedBy: string
): Promise<void> {
  await pool.query(
    `INSERT INTO user_roles (user_id, role_id, assigned_by)
     VALUES ($1, $2, $3)`,
    [userId, roleId, assignedBy]
  );
}

/**
 * Revoke a role from a user (soft delete)
 * Note: revoked_by column doesn't exist in actual schema
 */
export async function revokeRoleFromUser(
  userId: string,
  roleId: string,
  _revokedBy: string // Not used - column doesn't exist
): Promise<void> {
  await pool.query(
    `UPDATE user_roles
     SET revoked_at = NOW()
     WHERE user_id = $1 AND role_id = $2 AND revoked_at IS NULL`,
    [userId, roleId]
  );
}

/**
 * Set role active/inactive
 */
export async function setRoleActive(roleId: string, isActive: boolean): Promise<void> {
  await pool.query(
    `UPDATE roles
     SET is_active = $1, updated_at = NOW()
     WHERE id = $2`,
    [isActive, roleId]
  );
}
