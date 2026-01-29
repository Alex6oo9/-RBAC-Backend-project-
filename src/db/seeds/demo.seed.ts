import { pool } from '../pool.js';
import { logger } from '../../utils/logger.js';
import bcrypt from 'bcrypt';

/**
 * Seed demo data for manual testing
 * Creates: 1 owner, 2 roles, 2 employees with role assignments
 */
export async function seedDemoData(): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Create owner user
    const ownerPassword = await bcrypt.hash('owner123', 10);
    const ownerResult = await client.query(
      `INSERT INTO users (email, password_hash, full_name, is_owner, is_active)
       VALUES ($1, $2, $3, true, true)
       RETURNING id`,
      ['owner@example.com', ownerPassword, 'System Owner']
    );
    const ownerId = ownerResult.rows[0].id;

    // 2. Create Manager role
    const managerRoleResult = await client.query(
      `INSERT INTO roles (name, description, created_by, is_active)
       VALUES ($1, $2, $3, true)
       RETURNING id`,
      ['Manager', 'Full management access', ownerId]
    );
    const managerRoleId = managerRoleResult.rows[0].id;

    // 3. Create Sales role
    const salesRoleResult = await client.query(
      `INSERT INTO roles (name, description, created_by, is_active)
       VALUES ($1, $2, $3, true)
       RETURNING id`,
      ['Sales Representative', 'Sales and customer access', ownerId]
    );
    const salesRoleId = salesRoleResult.rows[0].id;

    // 4. Assign permissions to Manager role
    const managerPermissions = [
      'cars.read',
      'cars.create',
      'cars.update',
      'rentals.read',
      'rentals.create',
      'purchases.read',
      'customers.read',
      'customers.update',
      'employees.read',
    ];

    for (const permKey of managerPermissions) {
      const permResult = await client.query(
        'SELECT id FROM permissions WHERE key = $1',
        [permKey]
      );
      if (permResult.rows.length > 0) {
        await client.query(
          `INSERT INTO role_permissions (role_id, permission_id, granted_by)
           VALUES ($1, $2, $3)`,
          [managerRoleId, permResult.rows[0].id, ownerId]
        );
      }
    }

    // 5. Assign permissions to Sales role
    const salesPermissions = [
      'cars.read',
      'rentals.read',
      'rentals.create',
      'purchases.read',
      'purchases.create',
      'customers.read',
    ];

    for (const permKey of salesPermissions) {
      const permResult = await client.query(
        'SELECT id FROM permissions WHERE key = $1',
        [permKey]
      );
      if (permResult.rows.length > 0) {
        await client.query(
          `INSERT INTO role_permissions (role_id, permission_id, granted_by)
           VALUES ($1, $2, $3)`,
          [salesRoleId, permResult.rows[0].id, ownerId]
        );
      }
    }

    // 6. Create manager employee
    const managerPassword = await bcrypt.hash('manager123', 10);
    const managerResult = await client.query(
      `INSERT INTO users (email, password_hash, full_name, is_owner, is_active)
       VALUES ($1, $2, $3, false, true)
       RETURNING id`,
      ['manager@example.com', managerPassword, 'John Manager']
    );
    const managerId = managerResult.rows[0].id;

    // Assign Manager role
    await client.query(
      `INSERT INTO user_roles (user_id, role_id, assigned_by)
       VALUES ($1, $2, $3)`,
      [managerId, managerRoleId, ownerId]
    );

    // 7. Create sales employee
    const salesPassword = await bcrypt.hash('sales123', 10);
    const salesResult = await client.query(
      `INSERT INTO users (email, password_hash, full_name, is_owner, is_active)
       VALUES ($1, $2, $3, false, true)
       RETURNING id`,
      ['sales@example.com', salesPassword, 'Jane Sales']
    );
    const salesId = salesResult.rows[0].id;

    // Assign Sales role
    await client.query(
      `INSERT INTO user_roles (user_id, role_id, assigned_by)
       VALUES ($1, $2, $3)`,
      [salesId, salesRoleId, ownerId]
    );

    await client.query('COMMIT');

    logger.info('Demo data seeded successfully');
    console.log('\n=== Demo Credentials ===');
    console.log('Owner: owner@example.com / owner123');
    console.log('Manager: manager@example.com / manager123');
    console.log('Sales: sales@example.com / sales123');
  } catch (error) {
    await client.query('ROLLBACK');
    logger.error({ error }, 'Failed to seed demo data');
    throw error;
  } finally {
    client.release();
  }
}

// Run seed if executed directly
import { pathToFileURL } from 'url';

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  seedDemoData()
    .then(async () => {
      console.log('\n✓ Demo data seeded successfully');
      await pool.end();
      process.exit(0);
    })
    .catch(async (error) => {
      console.error('✗ Failed to seed demo data:', error.message);
      await pool.end();
      process.exit(1);
    });
}
