#!/usr/bin/env node
// Runs SQL migrations from src/database/migrations in filename order and
// records them in the schema_migrations table. Safe to run again: applied
// migrations are skipped.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const here = path.dirname(fileURLToPath(import.meta.url));
const apiRoot = path.resolve(here, '..');

// Load apps/api/.env without extra dependencies. Real env vars win.
const envFile = path.join(apiRoot, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let value = m[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (process.env[m[1]] === undefined) process.env[m[1]] = value;
  }
}

const client = new pg.Client({
  host: process.env.DATABASE_HOST ?? '127.0.0.1',
  port: parseInt(process.env.DATABASE_PORT ?? '5432', 10),
  user: process.env.DATABASE_USER ?? 'macos',
  password: process.env.DATABASE_PASSWORD ?? '',
  database: process.env.DATABASE_NAME ?? 'retailpoint',
});

const migrationsDir = path.join(apiRoot, 'src', 'database', 'migrations');

async function main() {
  await client.connect();
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  const files = fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort();
  const { rows } = await client.query('SELECT name FROM schema_migrations');
  const applied = new Set(rows.map((r) => r.name));

  let ran = 0;
  for (const file of files) {
    if (applied.has(file)) { console.log(`skip  ${file} (already applied)`); continue; }

    // Older development databases were created by TypeORM auto-sync before
    // migrations existed. If the baseline tables already exist, record the
    // baseline as applied instead of failing on existing objects.
    if (file.startsWith('001_baseline')) {
      const { rows: existing } = await client.query(
        "SELECT to_regclass('public.users') AS users, to_regclass('public.sales') AS sales",
      );
      if (existing[0].users && existing[0].sales) {
        await client.query('INSERT INTO schema_migrations(name) VALUES ($1) ON CONFLICT DO NOTHING', [file]);
        console.log(`mark  ${file} (baseline tables already exist)`);
        continue;
      }
    }

    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    console.log(`run   ${file}`);
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations(name) VALUES ($1)', [file]);
      await client.query('COMMIT');
      ran++;
    } catch (err) {
      await client.query('ROLLBACK');
      throw new Error(`Migration ${file} failed: ${err.message}`);
    }
  }
  console.log(ran === 0 ? 'Database is up to date.' : `Applied ${ran} migration(s).`);
}

main()
  .catch((err) => { console.error(err.message); process.exitCode = 1; })
  .finally(() => client.end().catch(() => {}));
