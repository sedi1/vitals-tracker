import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const dbPath = join(__dirname, 'vitals.db');
const schemaPath = join(__dirname, 'schema.sql');

const db = new DatabaseSync(dbPath);
const schemaSql = readFileSync(schemaPath, 'utf8');

db.exec(schemaSql);

const counts = db
  .prepare(
    `
    SELECT
      (SELECT COUNT(*) FROM patients) AS patient_count,
      (SELECT COUNT(*) FROM readings) AS reading_count
    `
  )
  .get();

console.log(`Database reset complete at ${dbPath}`);
console.log(`Seeded ${counts.patient_count} patients and ${counts.reading_count} readings.`);
