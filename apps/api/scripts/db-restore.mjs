#!/usr/bin/env node
// Restores a plain-SQL backup made by db-backup.mjs.
// Usage: npm run db:restore -- backups/<file>.sql
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const here = path.dirname(fileURLToPath(import.meta.url));
const apiRoot = path.resolve(here, '..');
const repoRoot = path.resolve(apiRoot, '..', '..');

const fileArg = process.argv[2];
if (!fileArg) {
  console.error('Usage: npm run db:restore -- backups/<file>.sql');
  process.exit(1);
}
const file = path.resolve(process.cwd(), fileArg);
if (!fs.existsSync(file)) {
  console.error(`Backup file not found: ${file}`);
  process.exit(1);
}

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

const result = spawnSync('psql', [
  '-h', process.env.DATABASE_HOST ?? '127.0.0.1',
  '-p', process.env.DATABASE_PORT ?? '5432',
  '-U', process.env.DATABASE_USER ?? 'macos',
  '-d', process.env.DATABASE_NAME ?? 'retailpoint',
  '-v', 'ON_ERROR_STOP=1',
  '-f', file,
], {
  stdio: 'inherit',
  env: { ...process.env, PGPASSWORD: process.env.DATABASE_PASSWORD ?? '' },
});

if (result.error) {
  console.error('psql is not available. Install PostgreSQL client tools first:', result.error.message);
  process.exit(1);
}
if (result.status !== 0) process.exit(result.status ?? 1);
console.log('Restore finished.');
