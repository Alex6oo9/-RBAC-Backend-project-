import { pool } from '../pool.js';

async function checkAllTables() {
  const client = await pool.connect();
  try {
    console.log('\n=== Complete Database Schema Report ===\n');

    const tables = ['users', 'roles', 'permissions', 'user_roles', 'role_permissions', 'user_permissions', 'session'];

    for (const tableName of tables) {
      console.log(`\n${tableName.toUpperCase()} table:`);
      console.log('─'.repeat(50));

      const columns = await client.query(`
        SELECT
          column_name,
          data_type,
          is_nullable,
          column_default
        FROM information_schema.columns
        WHERE table_schema = 'public'
        AND table_name = $1
        ORDER BY ordinal_position
      `, [tableName]);

      if (columns.rows.length === 0) {
        console.log(`  ❌ Table not found!`);
      } else {
        columns.rows.forEach(col => {
          const nullable = col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL';
          const def = col.column_default ? ` DEFAULT ${col.column_default}` : '';
          console.log(`  ${col.column_name.padEnd(20)} ${col.data_type.padEnd(30)} ${nullable}${def}`);
        });
      }
    }

    console.log('\n' + '='.repeat(50) + '\n');

  } finally {
    client.release();
    await pool.end();
  }
}

checkAllTables()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Error:', error.message);
    process.exit(1);
  });
