import { pool } from '../pool.js';
import bcrypt from 'bcrypt';
import type { User, UserWithPassword, UserWithRoles } from '../../types/models.js';

const BCRYPT_ROUNDS = 10;

/**
 * Find user by email (includes password_hash for authentication)
 */
export async function findUserByEmail(email: string): Promise<UserWithPassword | null> {
  const result = await pool.query<UserWithPassword>(
    `SELECT id, email, password_hash, full_name, is_active, is_owner, last_login_at, created_at, updated_at
     FROM users
     WHERE email = $1`,
    [email]
  );

  return result.rows[0] || null;
}

/**
 * Find user by ID (NEVER returns password_hash)
 */
export async function findUserById(id: string): Promise<User | null> {
  const result = await pool.query<User>(
    `SELECT id, email, full_name, is_active, is_owner, last_login_at, created_at, updated_at
     FROM users
     WHERE id = $1`,
    [id]
  );

  return result.rows[0] || null;
}

/**
 * Create a new user
 */
export async function createUser(data: {
  email: string;
  password: string;
  full_name: string;
  is_active?: boolean;
  is_owner?: boolean;
}): Promise<User> {
  const password_hash = await bcrypt.hash(data.password, BCRYPT_ROUNDS);

  const result = await pool.query<User>(
    `INSERT INTO users (email, password_hash, full_name, is_active, is_owner)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, email, full_name, is_active, is_owner, last_login_at, created_at, updated_at`,
    [
      data.email,
      password_hash,
      data.full_name,
      data.is_active !== undefined ? data.is_active : true,
      data.is_owner || false,
    ]
  );

  return result.rows[0];
}

/**
 * Set user active/inactive status
 */
export async function setUserActive(userId: string, isActive: boolean): Promise<void> {
  await pool.query(
    `UPDATE users
     SET is_active = $1, updated_at = NOW()
     WHERE id = $2`,
    [isActive, userId]
  );
}

/**
 * Update user's last login timestamp
 */
export async function updateLastLogin(userId: string): Promise<void> {
  await pool.query(
    `UPDATE users
     SET last_login_at = NOW(), updated_at = NOW()
     WHERE id = $1`,
    [userId]
  );
}

/**
 * List all users with their active roles
 */
export async function listUsers(): Promise<UserWithRoles[]> {
  const result = await pool.query<UserWithRoles>(
    `SELECT
       u.id,
       u.email,
       u.full_name,
       u.is_active,
       u.is_owner,
       u.last_login_at,
       u.created_at,
       u.updated_at,
       COALESCE(
         ARRAY_AGG(r.name) FILTER (WHERE r.id IS NOT NULL AND ur.revoked_at IS NULL),
         ARRAY[]::text[]
       ) AS roles
     FROM users u
     LEFT JOIN user_roles ur ON u.id = ur.user_id AND ur.revoked_at IS NULL
     LEFT JOIN roles r ON ur.role_id = r.id AND r.is_active = true
     GROUP BY u.id
     ORDER BY u.created_at DESC`
  );

  return result.rows;
}

/**
 * Update user information (excludes password)
 */
export async function updateUser(
  userId: string,
  data: {
    full_name?: string;
  }
): Promise<void> {
  const updates: string[] = [];
  const values: any[] = [];
  let paramCount = 1;

  if (data.full_name !== undefined) {
    updates.push(`full_name = $${paramCount++}`);
    values.push(data.full_name);
  }

  if (updates.length === 0) {
    return; // Nothing to update
  }

  updates.push(`updated_at = NOW()`);
  values.push(userId);

  await pool.query(
    `UPDATE users SET ${updates.join(', ')} WHERE id = $${paramCount}`,
    values
  );
}
