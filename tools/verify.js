/**
 * Runs every check a change or a release has to pass, on this machine, in the order that fails
 * fastest: the unit tests and the token lint, the build and its size budget, the browser
 * regressions and smoke suites, then the documentation site and its audit.
 *
 *     npm run verify
 *
 * The hosted workflows run only the quick part of this — browser minutes there are metered — so
 * this is the gate before a tag. It stops at the first step that fails and exits with its code.
 * A step whose script a checkout does not carry is skipped and named as skipped.
 *
 * Needs an installed Google Chrome for the browser suites, like `npm run test:browser`.
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/**
 * @typedef {Object} Step
 * @property {string} name What the step checks, as the summary prints it.
 * @property {string[]} run Arguments to node.
 */

/** @type {Step[]} */
const STEPS = [
  { name: 'unit tests', run: ['--test'] },
  { name: 'token lint', run: ['tests/lint-tokens.js'] },
  { name: 'build', run: ['tools/build.js'] },
  { name: 'size budget', run: ['tools/check-size.js'] },
  { name: 'browser regressions', run: ['tools/run-regressions.js'] },
  { name: 'browser smoke suites', run: ['tools/run-smoke.js'] },
  { name: 'API reference', run: ['tools/build-api.js'] },
  { name: 'site build', run: ['tools/build-site.js'] },
  { name: 'site check', run: ['tools/check-site.js'] },
  { name: 'public tree', run: ['tools/export-public.js', '--check', '--worktree'] }
];

/** @param {number} ms @returns {string} A duration as `1m 05s` or `12s`. */
function duration(ms) {
  const seconds = Math.round(ms / 1000);
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, '0')}s`;
}

/** @type {Array<{name: string, outcome: string}>} */
const done = [];
let status = 0;

for (const step of STEPS) {
  const script = step.run.find((argument) => argument.endsWith('.js'));
  if (script && !existsSync(join(root, script))) {
    done.push({ name: step.name, outcome: 'skipped — this checkout does not carry it' });
    continue;
  }
  console.log(`\n── ${step.name} ──`);
  const started = Date.now();
  const result = spawnSync(process.execPath, step.run, { cwd: root, stdio: 'inherit' });
  const took = duration(Date.now() - started);
  if (result.status !== 0) {
    status = result.status ?? 1;
    done.push({ name: step.name, outcome: `FAILED after ${took}` });
    break;
  }
  done.push({ name: step.name, outcome: `passed in ${took}` });
}

console.log('\n── verify ──');
for (const { name, outcome } of done) console.log(`  ${name.padEnd(22)} ${outcome}`);
for (const step of STEPS.slice(done.length)) console.log(`  ${step.name.padEnd(22)} not run`);
console.log(status === 0 ? '\nEverything passed.' : '\nStopped at the first failure.');
process.exit(status);
