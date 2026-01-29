import { pool } from '../db/pool.js';
import * as rbacRepo from '../db/repositories/rbac.repo.js';

/**
 * Get all effective permissions for a user
 */
export async function getEffectivePermissions(userId: string): Promise<string[]> {
  return rbacRepo.getEffectivePermissions(userId);
}

/**
 * Get user's active role names
 */
export async function getUserRoles(userId: string): Promise<string[]> {
  const result = await pool.query<{ name: string }>(
    `SELECT r.name
     FROM user_roles ur
     JOIN roles r ON ur.role_id = r.id
     WHERE ur.user_id = $1
       AND ur.revoked_at IS NULL
       AND r.is_active = true
     ORDER BY r.name ASC`,
    [userId]
  );

  return result.rows.map((row) => row.name);
}

/**
 * Check if user can access a permission
 */
export async function canUserAccess(
  userId: string,
  permissionKey: string
): Promise<boolean> {
  return rbacRepo.canUserAccessPermission(userId, permissionKey);
}
