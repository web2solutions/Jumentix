#!/usr/bin/env bun
/* eslint-disable no-console */
/**
 * Coverage for `@jumentix/config-eslint` (JUM-7).
 *
 * Root `bunfig.toml` pins `coverageDir = "coverage"`, and that wins over
 * `--coverage-dir`, so a plain `bun test --coverage` writes
 * `coverage/lcov.info`. The Jest coverage job has already written that file.
 * This run parks the Jest report, lets Bun write its own, then moves the Bun
 * report to `coverage/config-eslint/lcov.info` and puts Jest's file back.
 * The suite is executed from the repository root, so `SF:` is already
 * `packages/config-eslint/src/...`.
 */
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const coverageDir = path.join(root, 'coverage');
const holdDir = path.join(coverageDir, '.config-eslint-hold');
const preserved = ['lcov.info', 'coverage-final.json'];

function park() {
  fs.mkdirSync(holdDir, { recursive: true });
  for (const name of preserved) {
    const source = path.join(coverageDir, name);
    if (!fs.existsSync(source)) continue;
    fs.copyFileSync(source, path.join(holdDir, name));
  }
}

function publishBunReport() {
  const produced = path.join(coverageDir, 'lcov.info');
  if (!fs.existsSync(produced)) {
    throw new Error('Bun did not write coverage/lcov.info for @jumentix/config-eslint.');
  }
  const destinationDir = path.join(coverageDir, 'config-eslint');
  fs.mkdirSync(destinationDir, { recursive: true });
  fs.renameSync(produced, path.join(destinationDir, 'lcov.info'));
}

function restore() {
  for (const name of preserved) {
    const saved = path.join(holdDir, name);
    if (!fs.existsSync(saved)) continue;
    fs.renameSync(saved, path.join(coverageDir, name));
  }
  fs.rmSync(holdDir, { recursive: true, force: true });
}

function run(command, args) {
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit' });
  if (result.error) throw result.error;
  return result.status === null ? 1 : result.status;
}

park();
let status = 1;
try {
  status = run('bun', ['run', '--cwd', 'packages/config-eslint', 'build']);
  if (status === 0) {
    status = run('bun', [
      'test',
      'packages/config-eslint/test',
      '--coverage',
      '--coverage-reporter=lcov'
    ]);
  }
  if (status === 0) publishBunReport();
} finally {
  restore();
}

if (status !== 0) process.exit(status);
console.log('[config-eslint] coverage written to coverage/config-eslint/lcov.info');
