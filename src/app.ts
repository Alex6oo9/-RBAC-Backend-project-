import express from 'express';
import session from 'express-session';
import compression from 'compression';
import pinoHttp from 'pino-http';
import passport from './auth/passport.js';
import { sessionConfig } from './auth/session.js';
import { corsConfig } from './middleware/cors.js';
import { helmetConfig } from './middleware/helmet.js';
import { apiRateLimit } from './middleware/rateLimit.js';
import { errorHandler } from './middleware/errorHandler.js';
import { logger } from './utils/logger.js';

// Route imports
import authRoutes from './routes/auth.routes.js';
import adminPermissionsRoutes from './routes/admin.permissions.routes.js';
import adminRolesRoutes from './routes/admin.roles.routes.js';
import adminUsersRoutes from './routes/admin.users.routes.js';

/**
 * Create and configure Express application
 */
export function createApp(): express.Application {
  const app = express();

  // Request logging (skip in test environment)
  if (process.env.NODE_ENV !== 'test') {
    app.use(pinoHttp({ logger }));
  }

  // Security middleware
  app.use(helmetConfig);
  app.use(corsConfig);

  // Body parsing
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Compression
  app.use(compression());

  // Session management
  app.use(session(sessionConfig));

  // Passport initialization
  app.use(passport.initialize());
  app.use(passport.session());

  // Rate limiting (applies to all routes)
  app.use('/api', apiRateLimit);

  // Routes
  app.use('/auth', authRoutes);
  app.use('/admin/permissions', adminPermissionsRoutes);
  app.use('/admin/roles', adminRolesRoutes);
  app.use('/admin/users', adminUsersRoutes);

  // Health check
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // Error handler (must be last)
  app.use(errorHandler);

  return app;
}
