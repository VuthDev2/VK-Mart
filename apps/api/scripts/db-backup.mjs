#!/usr/bin/env node
// Dumps the database to a timestamped plain-SQL file under backups/.
// Restore with: npm run db:restore -- backups/<file>.sql
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const here = path.dirname(fileURLToPath(import.meta.url));
const apiRoot = path.resolve(here, '..');
const repoRoot = path.resolve(apiRoot, '..', '..');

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

const outDir = path.join(repoRoot, 'backups');
fs.mkdirSync(outDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
const dbName = process.env.DATABASE_NAME ?? 'retailpoint';
const outFile = path.join(outDir, `${dbName}-${stamp}.sql`);

const result = spawnSync('pg_dump', [
  '-h', process.env.DATABASE_HOST ?? '127.0.0.1',
  '-p', process.env.DATABASE_PORT ?? '5432',
  '-U', process.env.DATABASE_USER ?? 'macos',
  '-d', dbName,
  '--no-owner',
  '--no-privileges',
  '-f', outFile,
], {
  stdio: 'inherit',
  env: { ...process.env, PGPASSWORD: process.env.DATABASE_PASSWORD ?? '' },
});

if (result.error) {
  console.error('pg_dump is not available. Install PostgreSQL client tools first:', result.error.message);
  process.exit(1);
}
if (result.status !== 0) process.exit(result.status ?? 1);
const size = fs.statSync(outFile).size;
console.log(`Backup written: ${path.relative(repoRoot, outFile)} (${(size / 1024).toFixed(1)} KB)`);
