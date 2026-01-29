import { pool } from '../pool.js';
import type { Permission } from '../../types/models.js';

/**
 * List all active permissions
 */
export async function listPermissions(): Promise<Permission[]> {
  const result = await pool.query<Permission>(
    `SELECT id, key, description, is_active, created_at
     FROM permissions
     WHERE is_active = true
     ORDER BY key ASC`
  );

  return result.rows;
}

/**
 * Get permission by key
 */
export async function getPermissionByKey(key: string): Promise<Permission | null> {
  const result = await pool.query<Permission>(
    `SELECT id, key, description, is_active, created_at
     FROM permissions
     WHERE key = $1`,
    [key]
  );

  return result.rows[0] || null;
}

/**
 * Get permission ID by key
 */
export async function getPermissionId(key: string): Promise<string | null> {
  const result = await pool.query<{ id: string }>(
    `SELECT id FROM permissions WHERE key = $1`,
    [key]
  );

  return result.rows[0]?.id || null;
}

/**
 * Create a new permission
 */
export async function createPermission(
  key: string,
  description: string | null
): Promise<Permission> {
  const result = await pool.query<Permission>(
    `INSERT INTO permissions (key, description, is_active)
     VALUES ($1, $2, true)
     RETURNING id, key, description, is_active, created_at`,
    [key, description]
  );

  return result.rows[0];
}

/**
 * Set permission active/inactive
 */
export async function setPermissionActive(permissionId: string, isActive: boolean): Promise<void> {
  await pool.query(
    `UPDATE permissions
     SET is_active = $1
     WHERE id = $2`,
    [isActive, permissionId]
  );
}
