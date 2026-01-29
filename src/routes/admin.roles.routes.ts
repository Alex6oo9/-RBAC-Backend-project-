import { Router } from 'express';
import { requireAuth } from '../auth/middleware.js';
import { requirePermission } from '../rbac/middleware.js';
import { validate } from '../middleware/validate.js';
import {
  createRoleSchema,
  setRolePermissionsSchema,
} from '../validation/schemas.js';
import * as rolesRepo from '../db/repositories/roles.repo.js';

const router = Router();

/**
 * POST /admin/roles
 * Create a new role
 */
router.post(
  '/',
  requireAuth,
  requirePermission('roles.manage'),
  validate(createRoleSchema),
  async (req, res, next) => {
    try {
      const { name, description } = req.body;
      const role = await rolesRepo.createRole(name, description || null, req.user!.id);
      res.status(201).json(role);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /admin/roles
 * List all roles with permission counts
 */
router.get('/', requireAuth, requirePermission('roles.manage'), async (_req, res, next) => {
  try {
    const roles = await rolesRepo.listRoles();
    res.json(roles);
  } catch (error) {
    next(error);
  }
});

/**
 * GET /admin/roles/:roleId/permissions
 * Get permissions for a role
 */
router.get(
  '/:roleId/permissions',
  requireAuth,
  requirePermission('roles.manage'),
  async (req, res, next) => {
    try {
      const roleId = req.params.roleId;
      const permissions = await rolesRepo.getRolePermissions(roleId);
      res.json(permissions);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /admin/roles/:roleId/permissions
 * Set permissions for a role (replace set)
 */
router.post(
  '/:roleId/permissions',
  requireAuth,
  requirePermission(['permissions.assign', 'roles.manage']),
  validate(setRolePermissionsSchema),
  async (req, res, next) => {
    try {
      const roleId = req.params.roleId;
      const { permissionKeys } = req.body;

      await rolesRepo.setRolePermissions(roleId, permissionKeys, req.user!.id);

      res.json({ message: 'Permissions updated successfully' });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
