import { Router } from 'express';
import { requireAuth } from '../auth/middleware.js';
import { requirePermission } from '../rbac/middleware.js';
import * as permissionsRepo from '../db/repositories/permissions.repo.js';

const router = Router();

/**
 * GET /admin/permissions
 * List all permissions
 */
router.get('/', requireAuth, requirePermission('roles.manage'), async (_req, res, next) => {
  try {
    const permissions = await permissionsRepo.listPermissions();
    res.json(permissions);
  } catch (error) {
    next(error);
  }
});

export default router;
