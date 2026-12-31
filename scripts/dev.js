#!/usr/bin/env node
/**
 * One terminal, both halves of the app:
 *   - the backend API (server/index.js) with its log lines prefixed "[api]"
 *   - the Expo dev server (QR code, "press w for web", reload keys all work)
 *
 * Usage (from the project root):
 *   npm start            -> API + Expo (scan the QR code with Expo Go, or press w)
 *   npm run web          -> API + Expo, opens the web app in your browser
 *   npm start -- --clear -> any extra flags are passed straight to `expo start`
 *
 * Ctrl+C stops both. If the API crashes (e.g. the Firebase key is missing) the
 * Expo server is stopped too and the reason is printed at the bottom.
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const readline = require('readline');

const root = path.resolve(__dirname, '..');
const serverDir = path.join(root, 'server');
const expoCli = path.join(root, 'node_modules', 'expo', 'bin', 'cli');

const color = (code) => (s) => (process.stdout.isTTY ? `\x1b[${code}m${s}\x1b[0m` : s);
const cyan = color('36');
const red = color('31');
const yellow = color('33');
const bold = color('1');

function fail(message) {
  console.error(red(`\n${message}\n`));
  process.exit(1);
}

/* ---------------------------- pre-flight checks ---------------------------- */
if (!fs.existsSync(expoCli) || !fs.existsSync(path.join(serverDir, 'node_modules', 'express'))) {
  fail('Dependencies are missing. Run this once in the project folder first:\n\n    npm install');
}
for (const [file, example] of [
  [path.join(root, '.env'), '.env.example'],
  [path.join(serverDir, '.env'), 'server/.env.example'],
]) {
  if (!fs.existsSync(file)) {
    console.warn(yellow(`! ${path.relative(root, file)} not found. Copy ${example} to it and fill in your values.`));
  }
}

/* --------------------------------- backend --------------------------------- */
let shuttingDown = false;
const children = new Set();

function pipeWithPrefix(stream, prefix, out) {
  readline.createInterface({ input: stream }).on('line', (line) => out.write(`${prefix} ${line}\n`));
}

const api = spawn(process.execPath, ['index.js'], {
  cwd: serverDir,
  env: { ...process.env, FORCE_COLOR: process.stdout.isTTY ? '1' : '0' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
children.add(api);
pipeWithPrefix(api.stdout, cyan('[api]'), process.stdout);
pipeWithPrefix(api.stderr, red('[api]'), process.stderr);

/* --------------------------------- frontend -------------------------------- */
// Started straight away: Metro takes a few seconds to boot, the API is ready long before.
const expo = spawn(process.execPath, [expoCli, 'start', ...process.argv.slice(2)], {
  cwd: root,
  env: process.env,
  stdio: 'inherit', // keeps the QR code and keyboard shortcuts working
});
children.add(expo);

/* --------------------------------- shutdown -------------------------------- */
function shutdown(code, message) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (child.exitCode === null && !child.killed) child.kill('SIGTERM');
  }
  // Give the children a moment to exit cleanly, then print the reason (if any) and leave.
  setTimeout(() => {
    if (message) console.error(message);
    process.exit(code);
  }, 800);
}

api.on('exit', (code, signal) => {
  children.delete(api);
  if (shuttingDown) return;
  shutdown(code || 1, red(
    `\n${bold('The API stopped')} (${signal || `exit code ${code}`}), so the app was stopped too.\n` +
    'Look at the [api] lines above for the reason. Most common: server/serviceAccountKey.json\n' +
    'or server/.env is missing, or Firestore is not created in the Firebase project.\n' +
    'Fix that, then run `npm start` again.\n'
  ));
});

expo.on('exit', (code) => {
  children.delete(expo);
  shutdown(code || 0);
});

for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(sig, () => shutdown(0));
}
