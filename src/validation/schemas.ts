import { z } from 'zod';

/**
 * Login schema
 */
export const loginSchema = z
  .object({
    email: z.string().email('Invalid email format'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
  })
  .strict();

/**
 * Create user schema
 */
export const createUserSchema = z
  .object({
    email: z.string().email('Invalid email format'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    full_name: z.string().min(1, 'Full name is required').max(255),
    roleIds: z.array(z.string().uuid()).optional().default([]),
  })
  .strict();

/**
 * Update user schema
 */
export const updateUserSchema = z
  .object({
    full_name: z.string().min(1).max(255).optional(),
    is_active: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });

/**
 * Create role schema
 */
export const createRoleSchema = z
  .object({
    name: z.string().min(1, 'Role name is required').max(100),
    description: z.string().max(500).nullable().optional(),
  })
  .strict();

/**
 * Set role permissions schema (replace set)
 */
export const setRolePermissionsSchema = z
  .object({
    permissionKeys: z.array(z.string().min(1)),
  })
  .strict();

/**
 * User permission override schema
 */
export const userPermissionOverrideSchema = z
  .object({
    permissionKey: z.string().min(1, 'Permission key is required'),
    effect: z.enum(['grant', 'deny']),
  })
  .strict();

/**
 * Assign role to user schema
 */
export const assignRoleSchema = z
  .object({
    roleId: z.string().uuid('Invalid role ID format'),
  })
  .strict();
