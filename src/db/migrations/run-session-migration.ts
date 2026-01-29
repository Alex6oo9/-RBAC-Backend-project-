import { pool } from '../pool.js';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function createSessionTable() {
  const client = await pool.connect();
  try {
    const sql = readFileSync(join(__dirname, 'create-session-table.sql'), 'utf-8');
    await client.query(sql);
    console.log('✓ Session table created successfully');
  } catch (error) {
    console.error('✗ Failed to create session table:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

createSessionTable()
  .then(() => process.exit(0))
  .catch(() => process.exit(1));
