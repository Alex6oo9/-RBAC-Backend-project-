import { pool } from '../pool.js';
import { getPermissionId, listPermissions } from './permissions.repo.js';

/**
 * CRITICAL: 5-Rule Permission Evaluation System
 *
 * Rule 1: Owner Bypass - is_owner=true → allow all
 * Rule 2: Deny Override - active user_permissions.effect=deny → deny
 * Rule 3: Grant Override - active user_permissions.effect=grant → allow
 * Rule 4: Role-Based Grants - active role_permissions → allow
 * Rule 5: Default Deny - no grants → deny
 *
 * Priority: Deny > Grant > Role > Default Deny
 */

/**
 * Check if user can access a specific permission
 * Implements the 5-rule evaluation system
 */
export async function canUserAccessPermission(
  userId: string,
  permissionKey: string
): Promise<boolean> {
  const client = await pool.connect();
  try {
    // Rule 1: Check if user is owner (and active)
    const ownerCheck = await client.query<{ is_owner: boolean }>(
      `SELECT is_owner FROM users WHERE id = $1 AND is_active = true`,
      [userId]
    );

    if (ownerCheck.rows.length === 0) {
      // User doesn't exist or is inactive
      return false;
    }

    if (ownerCheck.rows[0].is_owner) {
      // Owners bypass all permission checks
      return true;
    }

    // Rule 2: Check for deny override (deny always wins)
    const denyCheck = await client.query(
      `SELECT 1 FROM user_permissions up
       JOIN permissions p ON up.permission_id = p.id
       WHERE up.user_id = $1
         AND p.key = $2
         AND up.effect = 'deny'
         AND up.revoked_at IS NULL
         AND p.is_active = true
       LIMIT 1`,
      [userId, permissionKey]
    );

    if (denyCheck.rows.length > 0) {
      // Explicit deny found
      return false;
    }

    // Rule 3: Check for grant override
    const grantCheck = await client.query(
      `SELECT 1 FROM user_permissions up
       JOIN permissions p ON up.permission_id = p.id
       WHERE up.user_id = $1
         AND p.key = $2
         AND up.effect = 'grant'
         AND up.revoked_at IS NULL
         AND p.is_active = true
       LIMIT 1`,
      [userId, permissionKey]
    );

    if (grantCheck.rows.length > 0) {
      // Explicit grant found
      return true;
    }

    // Rule 4: Check role-based grants
    const roleCheck = await client.query(
      `SELECT 1 FROM user_roles ur
       JOIN roles r ON ur.role_id = r.id
       JOIN role_permissions rp ON r.id = rp.role_id
       JOIN permissions p ON rp.permission_id = p.id
       WHERE ur.user_id = $1
         AND p.key = $2
         AND ur.revoked_at IS NULL
         AND r.is_active = true
         AND rp.revoked_at IS NULL
         AND p.is_active = true
       LIMIT 1`,
      [userId, permissionKey]
    );

    if (roleCheck.rows.length > 0) {
      // Permission granted through role
      return true;
    }

    // Rule 5: Default deny
    return false;
  } finally {
    client.release();
  }
}

/**
 * Get all effective permissions for a user
 * Returns all allowed permission keys (excluding denied ones)
 */
export async function getEffectivePermissions(userId: string): Promise<string[]> {
  const client = await pool.connect();
  try {
    // Check if owner
    const ownerCheck = await client.query<{ is_owner: boolean }>(
      `SELECT is_owner FROM users WHERE id = $1 AND is_active = true`,
      [userId]
    );

    if (ownerCheck.rows.length === 0) {
      // User doesn't exist or is inactive
      return [];
    }

    if (ownerCheck.rows[0].is_owner) {
      // Owners get all permissions
      const allPerms = await listPermissions();
      return allPerms.map((p) => p.key);
    }

    // Get all denied permissions
    const deniedPerms = await client.query<{ key: string }>(
      `SELECT DISTINCT p.key
       FROM user_permissions up
       JOIN permissions p ON up.permission_id = p.id
       WHERE up.user_id = $1
         AND up.effect = 'deny'
         AND up.revoked_at IS NULL
         AND p.is_active = true`,
      [userId]
    );

    const deniedKeys = new Set(deniedPerms.rows.map((r) => r.key));

    // Get all granted permissions (from grant overrides + roles)
    const grantedPerms = await client.query<{ key: string }>(
      `SELECT DISTINCT p.key
       FROM permissions p
       WHERE p.is_active = true
         AND p.id IN (
           -- Grant overrides
           SELECT up.permission_id
           FROM user_permissions up
           WHERE up.user_id = $1
             AND up.effect = 'grant'
             AND up.revoked_at IS NULL

           UNION

           -- Role-based permissions
           SELECT rp.permission_id
           FROM user_roles ur
           JOIN roles r ON ur.role_id = r.id
           JOIN role_permissions rp ON r.id = rp.role_id
           WHERE ur.user_id = $1
             AND ur.revoked_at IS NULL
             AND r.is_active = true
             AND rp.revoked_at IS NULL
         )`,
      [userId]
    );

    // Filter out denied permissions
    const effectivePerms = grantedPerms.rows
      .map((r) => r.key)
      .filter((key) => !deniedKeys.has(key));

    return effectivePerms.sort();
  } finally {
    client.release();
  }
}

/**
 * Set user permission override (grant or deny)
 */
export async function setUserPermissionOverride(
  userId: string,
  permissionKey: string,
  effect: 'grant' | 'deny',
  actorId: string
): Promise<void> {
  const permId = await getPermissionId(permissionKey);
  if (!permId) {
    throw new Error(`Permission '${permissionKey}' not found`);
  }

  await pool.query(
    `INSERT INTO user_permissions (user_id, permission_id, effect, assigned_by)
     VALUES ($1, $2, $3, $4)`,
    [userId, permId, effect, actorId]
  );
}

/**
 * Revoke user permission override
 * Note: revoked_by column doesn't exist in actual schema
 */
export async function revokeUserPermissionOverride(
  userId: string,
  permissionKey: string,
  _actorId: string // Not used - revoked_by column doesn't exist
): Promise<void> {
  const permId = await getPermissionId(permissionKey);
  if (!permId) {
    throw new Error(`Permission '${permissionKey}' not found`);
  }

  await pool.query(
    `UPDATE user_permissions
     SET revoked_at = NOW()
     WHERE user_id = $1
       AND permission_id = $2
       AND revoked_at IS NULL`,
    [userId, permId]
  );
}
