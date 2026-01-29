import { pool } from '../pool.js';
import { logger } from '../../utils/logger.js';

const REQUIRED_TABLES = [
  'users',
  'roles',
  'permissions',
  'user_roles',
  'role_permissions',
  'user_permissions',
  'session',
];

export async function verifySchema(): Promise<void> {
  const client = await pool.connect();
  try {
    for (const table of REQUIRED_TABLES) {
      const result = await client.query(
        `SELECT EXISTS (
          SELECT FROM information_schema.tables
          WHERE table_schema = 'public'
          AND table_name = $1
        ) AS exists`,
        [table]
      );

      if (!result.rows[0].exists) {
        throw new Error(`Required table '${table}' does not exist in database`);
      }
    }

    logger.info('Schema verification successful - all required tables exist');
  } finally {
    client.release();
  }
}

// Run verification if executed directly
import { pathToFileURL } from 'url';

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  verifySchema()
    .then(async () => {
      console.log('✓ Schema verification passed');
      await pool.end();
      process.exit(0);
    })
    .catch(async (error) => {
      console.error('✗ Schema verification failed:', error.message);
      await pool.end();
      process.exit(1);
    });
}
