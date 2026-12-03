import { DatabaseSync } from 'node:sqlite';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const dbPath = join(__dirname, 'data', 'vitals.sqlite');
const sql = process.argv.slice(2).join(' ').trim();

if (!sql) {
  console.error('Usage: node query.js "<SQL query>"');
  console.error('Example: node query.js "SELECT * FROM patients;"');
  process.exit(1);
}

const db = new DatabaseSync(dbPath);

try {
  const stmt = db.prepare(sql);
  if (stmt.columns().length > 0) {
    const rows = stmt.all();
    console.table(rows);
  } else {
    const result = stmt.run();
    console.log('Statement executed.', {
      changes: result.changes,
      lastInsertRowid: result.lastInsertRowid
    });
  }
} catch (err) {
  console.error('SQL error:', err.message);
  process.exit(1);
}
