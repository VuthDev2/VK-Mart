#!/usr/bin/env node
// Starts the API and web dev servers together (no extra package needed).
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const isWin = process.platform === 'win32';
const npm = isWin ? 'npm.cmd' : 'npm';

const procs = [
  { name: 'api', color: '\x1b[36m', args: ['--workspace', 'apps/api', 'run', 'start:dev'] },
  { name: 'web', color: '\x1b[35m', args: ['--workspace', 'apps/web', 'run', 'dev'] },
];

const children = [];
let stopping = false;

function stopAll(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const c of children) {
    if (c.exitCode === null) {
      if (isWin) spawn('taskkill', ['/pid', String(c.pid), '/T', '/F'], { stdio: 'ignore' });
      else c.kill('SIGTERM');
    }
  }
  setTimeout(() => process.exit(code), 300);
}

for (const p of procs) {
  const child = spawn(npm, p.args, { cwd: repoRoot, env: process.env, stdio: ['ignore', 'pipe', 'pipe'] });
  children.push(child);
  const prefix = `${p.color}[${p.name}]\x1b[0m `;
  const write = (stream) => (chunk) => {
    for (const line of chunk.toString().split(/\r?\n/)) {
      if (line.trim()) stream.write(prefix + line + '\n');
    }
  };
  child.stdout.on('data', write(process.stdout));
  child.stderr.on('data', write(process.stderr));
  child.on('exit', (code) => {
    if (!stopping) {
      console.error(`${prefix}exited with code ${code}. Stopping the other server.`);
      stopAll(code ?? 1);
    }
  });
}

process.on('SIGINT', () => stopAll(0));
process.on('SIGTERM', () => stopAll(0));

console.log('Starting API (http://localhost:3000/api) and web (http://localhost:5173). Press Ctrl+C to stop both.');
