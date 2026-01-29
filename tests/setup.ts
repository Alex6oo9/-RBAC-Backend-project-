import dotenv from 'dotenv';
// Load test environment BEFORE importing any other modules
dotenv.config({ path: '.env.test' });
process.env.NODE_ENV = 'test';

import { beforeAll, afterAll, beforeEach } from 'vitest';
import { pool, closePool, testConnection } from '../src/db/pool.js';
import { verifySchema } from '../src/db/migrations/verify-schema.js';
import { seedPermissions } from '../src/db/seeds/permissions.seed.js';
import { cleanupDB } from './helpers/db.helper.js';

// Global test setup
beforeAll(async () => {
  // Test database connection
  await testConnection();

  // Verify schema exists
  await verifySchema();

  // Seed permissions (idempotent)
  await seedPermissions();
});

// Clean up before each test
beforeEach(async () => {
  await cleanupDB();
});

// Cleanup after all tests
afterAll(async () => {
  await closePool();
});
