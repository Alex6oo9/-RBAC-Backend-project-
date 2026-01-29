import { pool } from '../pool.js';
import { logger } from '../../utils/logger.js';

// All permission keys from specification
const PERMISSIONS = [
  // Cars
  { key: 'cars.read', description: 'View car inventory' },
  { key: 'cars.create', description: 'Add new cars to inventory' },
  { key: 'cars.update', description: 'Update car details' },
  { key: 'cars.delete', description: 'Delete cars from inventory' },
  { key: 'cars.publish', description: 'Publish cars for sale/rent' },

  // Rentals
  { key: 'rentals.read', description: 'View rental records' },
  { key: 'rentals.create', description: 'Create new rental agreements' },
  { key: 'rentals.update_status', description: 'Update rental status' },
  { key: 'rentals.cancel', description: 'Cancel rental agreements' },

  // Purchases
  { key: 'purchases.read', description: 'View purchase records' },
  { key: 'purchases.create', description: 'Create new purchase orders' },
  { key: 'purchases.refund', description: 'Process purchase refunds' },

  // Customers
  { key: 'customers.read', description: 'View customer information' },
  { key: 'customers.update', description: 'Update customer details' },

  // Employees & RBAC
  { key: 'employees.read', description: 'View employee list' },
  { key: 'employees.create', description: 'Create new employee accounts' },
  { key: 'employees.update', description: 'Update employee information' },
  { key: 'employees.disable', description: 'Disable employee accounts' },
  { key: 'roles.manage', description: 'Create and manage roles' },
  { key: 'permissions.assign', description: 'Assign permissions to users/roles' },
];

/**
 * Seed permissions into database (idempotent)
 * Only inserts permissions that don't already exist
 */
export async function seedPermissions(): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    let insertedCount = 0;
    let skippedCount = 0;

    for (const perm of PERMISSIONS) {
      // Check if permission already exists
      const existingResult = await client.query(
        'SELECT id FROM permissions WHERE key = $1',
        [perm.key]
      );

      if (existingResult.rows.length === 0) {
        // Insert new permission
        await client.query(
          `INSERT INTO permissions (key, description, is_active)
           VALUES ($1, $2, true)`,
          [perm.key, perm.description]
        );
        insertedCount++;
      } else {
        skippedCount++;
      }
    }

    await client.query('COMMIT');

    if (insertedCount > 0) {
      logger.info(
        { insertedCount, skippedCount },
        'Permissions seeded successfully'
      );
    }
  } catch (error) {
    await client.query('ROLLBACK');
    logger.error({ error }, 'Failed to seed permissions');
    throw error;
  } finally {
    client.release();
  }
}

// Run seed if executed directly
import { pathToFileURL } from 'url';

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  seedPermissions()
    .then(async () => {
      console.log('✓ Permissions seeded successfully');
      await pool.end();
      process.exit(0);
    })
    .catch(async (error) => {
      console.error('✗ Failed to seed permissions:', error.message);
      await pool.end();
      process.exit(1);
    });
}
