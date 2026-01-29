import { Router } from 'express';
import passport from '../auth/passport.js';
import { requireAuth } from '../auth/middleware.js';
import { validate } from '../middleware/validate.js';
import { loginSchema } from '../validation/schemas.js';
import { loginRateLimit } from '../middleware/rateLimit.js';
import * as rbacService from '../rbac/service.js';
import { logger } from '../utils/logger.js';

const router = Router();

/**
 * POST /auth/login
 * Authenticate user with email and password
 */
router.post(
  '/login',
  loginRateLimit,
  validate(loginSchema),
  passport.authenticate('local', { session: true }),
  async (req, res, next) => {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication failed' });
        return;
      }

      // Get user's effective permissions and roles
      const permissions = await rbacService.getEffectivePermissions(req.user.id);
      const roles = await rbacService.getUserRoles(req.user.id);

      logger.info({ userId: req.user.id }, 'User logged in successfully');

      res.json({
        user: req.user,
        permissions,
        roles,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /auth/logout
 * Destroy user session
 */
router.post('/logout', requireAuth, (req, res, next) => {
  const userId = req.user?.id;

  req.logout((err) => {
    if (err) {
      return next(err);
    }

    req.session.destroy((err) => {
      if (err) {
        logger.error({ error: err, userId }, 'Session destruction failed');
        return next(err);
      }

      logger.info({ userId }, 'User logged out successfully');
      res.json({ message: 'Logged out successfully' });
    });
  });
});

/**
 * GET /auth/me
 * Get current user with permissions and roles
 */
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }

    const permissions = await rbacService.getEffectivePermissions(req.user.id);
    const roles = await rbacService.getUserRoles(req.user.id);

    res.json({
      user: req.user,
      permissions,
      roles,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
