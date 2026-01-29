import type { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger.js';

/**
 * Middleware to require authentication
 * Checks if user is authenticated and active
 */
export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.isAuthenticated()) {
    logger.info({ path: req.path }, 'Unauthenticated access attempt');
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  // Check if user is active
  if (req.user && !req.user.is_active) {
    logger.info({ userId: req.user.id }, 'Inactive user access attempt');
    res.status(403).json({ error: 'Account is inactive' });
    return;
  }

  next();
}
