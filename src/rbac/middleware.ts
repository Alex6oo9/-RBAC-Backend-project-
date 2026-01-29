import type { Request, Response, NextFunction } from 'express';
import * as rbacRepo from '../db/repositories/rbac.repo.js';
import { logger } from '../utils/logger.js';

/**
 * Middleware to require specific permission(s)
 * Supports single permission or array of permissions (OR logic)
 *
 * @param permissions - Permission key(s) required to access the route
 * @returns Express middleware function
 */
export function requirePermission(
  permissions: string | string[]
): (req: Request, res: Response, next: NextFunction) => Promise<void> {
  const permArray = Array.isArray(permissions) ? permissions : [permissions];

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    // Check authentication first
    if (!req.user) {
      logger.info({ path: req.path }, 'Permission check - unauthenticated');
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const userId = req.user.id;

    try {
      // Check each permission (OR logic - user needs at least one)
      for (const permKey of permArray) {
        const hasPermission = await rbacRepo.canUserAccessPermission(userId, permKey);

        if (hasPermission) {
          // User has at least one required permission
          logger.debug(
            { userId, permission: permKey, path: req.path },
            'Permission check passed'
          );
          next();
          return;
        }
      }

      // User doesn't have any of the required permissions
      logger.info(
        { userId, permissions: permArray, path: req.path },
        'Permission check failed'
      );
      res.status(403).json({ error: 'Insufficient permissions' });
    } catch (error) {
      logger.error({ error, userId, permissions: permArray }, 'Permission check error');
      next(error);
    }
  };
}
