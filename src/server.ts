import { createApp } from './app.js';
import { env } from './config/env.js';
import { testConnection, closePool } from './db/pool.js';
import { verifySchema } from './db/migrations/verify-schema.js';
import { logger } from './utils/logger.js';

/**
 * Start the server
 */
async function start() {
  try {
    // Test database connection
    await testConnection();

    // Verify schema
    await verifySchema();

    // Create app
    const app = createApp();

    // Start listening
    const server = app.listen(env.PORT, () => {
      logger.info(`Server running on port ${env.PORT} in ${env.NODE_ENV} mode`);
    });

    // Graceful shutdown
    process.on('SIGTERM', async () => {
      logger.info('SIGTERM received, shutting down gracefully');
      server.close(async () => {
        await closePool();
        process.exit(0);
      });
    });

    process.on('SIGINT', async () => {
      logger.info('SIGINT received, shutting down gracefully');
      server.close(async () => {
        await closePool();
        process.exit(0);
      });
    });
  } catch (error) {
    logger.error({ error }, 'Failed to start server');
    process.exit(1);
  }
}

start();
