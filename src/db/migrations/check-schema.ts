import { pool } from '../pool.js';

async function checkSchema() {
  const client = await pool.connect();
  try {
    console.log('\n=== Checking Database Schema ===\n');

    // Check permissions table columns
    const permColumns = await client.query(`
      SELECT column_name, data_type
      FROM information_schema.columns
      WHERE table_schema = 'public'
      AND table_name = 'permissions'
      ORDER BY ordinal_position
    `);

    console.log('PERMISSIONS table columns:');
    permColumns.rows.forEach(row => {
      console.log(`  - ${row.column_name} (${row.data_type})`);
    });

    // Check all tables
    console.log('\nAll tables in database:');
    const tables = await client.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
      AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `);

    tables.rows.forEach(row => {
      console.log(`  - ${row.table_name}`);
    });

  } finally {
    client.release();
    await pool.end();
  }
}

checkSchema()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Error:', error.message);
    process.exit(1);
  });
