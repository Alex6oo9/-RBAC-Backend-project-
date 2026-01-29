import { pool } from '../../src/db/pool.js';
import bcrypt from 'bcrypt';
import type { User } from '../../src/types/models.js';

/**
 * Clean up all test data from database
 * Truncates all tables except core permissions (which are seeded)
 */
export async function cleanupDB(): Promise<void> {
  await pool.query(`
    TRUNCATE
      user_permissions,
      role_permissions,
      user_roles,
      users,
      roles,
      session
    CASCADE
  `);

  // Also delete test-generated permissions (not core permissions)
  await pool.query(`
    DELETE FROM permissions
    WHERE key LIKE 'test.%'
       OR key LIKE 'duplicate.%'
  `);
}

/**
 * Create a test user with optional overrides
 */
export async function createTestUser(
  overrides: Partial<{
    email: string;
    password: string;
    full_name: string;
    is_active: boolean;
    is_owner: boolean;
  }> = {}
): Promise<{ user: User; password: string }> {
  const password = overrides.password || 'password123';
  const password_hash = await bcrypt.hash(password, 10);

  const result = await pool.query<User>(
    `INSERT INTO users (email, password_hash, full_name, is_active, is_owner)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, email, full_name, is_active, is_owner, last_login_at, created_at, updated_at`,
    [
      overrides.email || `test-${Date.now()}@example.com`,
      password_hash,
      overrides.full_name || 'Test User',
      overrides.is_active !== undefined ? overrides.is_active : true,
      overrides.is_owner || false,
    ]
  );

  return { user: result.rows[0], password };
}

/**
 * Create an owner user for tests
 */
export async function createOwnerUser(): Promise<{ user: User; password: string }> {
  return createTestUser({
    email: `owner-${Date.now()}@example.com`,
    is_owner: true,
    full_name: 'Test Owner',
  });
}

/**
 * Create a test role
 */
export async function createTestRole(
  name: string,
  createdBy: string,
  description?: string
): Promise<{ id: string; name: string }> {
  const result = await pool.query(
    `INSERT INTO roles (name, description, created_by, is_active)
     VALUES ($1, $2, $3, true)
     RETURNING id, name`,
    [name, description || null, createdBy]
  );

  return result.rows[0];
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
 * Get permission ID by key
 */
export async function getPermissionId(permissionKey: string): Promise<string | null> {
  const result = await pool.query<{ id: string }>(
    `SELECT id FROM permissions WHERE key = $1`,
    [permissionKey]
  );
  return result.rows[0]?.id || null;
}

/**
 * Assign a permission to a role
 * Note: Column is 'granted_by' not 'assigned_by'
 */
export async function assignPermissionToRole(
  roleId: string,
  permissionKey: string,
  grantedBy: string
): Promise<void> {
  const permId = await getPermissionId(permissionKey);
  if (!permId) {
    throw new Error(`Permission ${permissionKey} not found`);
  }

  await pool.query(
    `INSERT INTO role_permissions (role_id, permission_id, granted_by)
     VALUES ($1, $2, $3)`,
    [roleId, permId, grantedBy]
  );
}

/**
 * Set user permission override
 */
export async function setUserPermissionOverride(
  userId: string,
  permissionKey: string,
  effect: 'grant' | 'deny',
  assignedBy: string
): Promise<void> {
  const permId = await getPermissionId(permissionKey);
  if (!permId) {
    throw new Error(`Permission ${permissionKey} not found`);
  }

  await pool.query(
    `INSERT INTO user_permissions (user_id, permission_id, effect, assigned_by)
     VALUES ($1, $2, $3, $4)`,
    [userId, permId, effect, assignedBy]
  );
}
