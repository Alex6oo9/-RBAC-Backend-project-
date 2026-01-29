import { Router } from 'express';
import { requireAuth } from '../auth/middleware.js';
import { requirePermission } from '../rbac/middleware.js';
import { validate } from '../middleware/validate.js';
import {
  createUserSchema,
  updateUserSchema,
  assignRoleSchema,
  userPermissionOverrideSchema,
} from '../validation/schemas.js';
import * as usersRepo from '../db/repositories/users.repo.js';
import * as rolesRepo from '../db/repositories/roles.repo.js';
import * as rbacRepo from '../db/repositories/rbac.repo.js';

const router = Router();

/**
 * POST /admin/users
 * Create a new user with optional role assignments
 */
router.post(
  '/',
  requireAuth,
  requirePermission('employees.create'),
  validate(createUserSchema),
  async (req, res, next) => {
    try {
      const { email, password, full_name, roleIds } = req.body;

      // Create user
      const user = await usersRepo.createUser({
        email,
        password,
        full_name,
      });

      // Assign roles if provided
      if (roleIds && roleIds.length > 0) {
        for (const roleId of roleIds) {
          await rolesRepo.assignRoleToUser(user.id, roleId, req.user!.id);
        }
      }

      // Get user with roles
      const users = await usersRepo.listUsers();
      const createdUser = users.find((u) => u.id === user.id);

      res.status(201).json(createdUser);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /admin/users
 * List all users with their active roles
 */
router.get(
  '/',
  requireAuth,
  requirePermission('employees.read'),
  async (_req, res, next) => {
    try {
      const users = await usersRepo.listUsers();
      res.json(users);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * PATCH /admin/users/:userId
 * Update user information
 */
router.patch(
  '/:userId',
  requireAuth,
  requirePermission('employees.update'),
  validate(updateUserSchema),
  async (req, res, next) => {
    try {
      const userId = req.params.userId;
      const { full_name, is_active } = req.body;

      // Update user
      await usersRepo.updateUser(userId, { full_name });

      // Update is_active if provided
      if (is_active !== undefined) {
        await usersRepo.setUserActive(userId, is_active);
      }

      // Get updated user
      const user = await usersRepo.findUserById(userId);
      res.json(user);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /admin/users/:userId/roles
 * Assign a role to a user
 */
router.post(
  '/:userId/roles',
  requireAuth,
  requirePermission('roles.manage'),
  validate(assignRoleSchema),
  async (req, res, next) => {
    try {
      const userId = req.params.userId;
      const { roleId } = req.body;

      await rolesRepo.assignRoleToUser(userId, roleId, req.user!.id);

      res.json({ message: 'Role assigned successfully' });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * DELETE /admin/users/:userId/roles/:roleId
 * Revoke a role from a user
 */
router.delete(
  '/:userId/roles/:roleId',
  requireAuth,
  requirePermission('roles.manage'),
  async (req, res, next) => {
    try {
      const userId = req.params.userId;
      const roleId = req.params.roleId;

      await rolesRepo.revokeRoleFromUser(userId, roleId, req.user!.id);

      res.json({ message: 'Role revoked successfully' });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /admin/users/:userId/permissions
 * Add permission override for a user (grant or deny)
 */
router.post(
  '/:userId/permissions',
  requireAuth,
  requirePermission(['permissions.assign', 'roles.manage']),
  validate(userPermissionOverrideSchema),
  async (req, res, next) => {
    try {
      const userId = req.params.userId;
      const { permissionKey, effect } = req.body;

      await rbacRepo.setUserPermissionOverride(
        userId,
        permissionKey,
        effect,
        req.user!.id
      );

      res.json({ message: 'Permission override added successfully' });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * DELETE /admin/users/:userId/permissions/:permissionKey
 * Revoke permission override for a user
 */
router.delete(
  '/:userId/permissions/:permissionKey',
  requireAuth,
  requirePermission(['permissions.assign', 'roles.manage']),
  async (req, res, next) => {
    try {
      const userId = req.params.userId;
      const { permissionKey } = req.params;

      await rbacRepo.revokeUserPermissionOverride(userId, permissionKey, req.user!.id);

      res.json({ message: 'Permission override revoked successfully' });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
