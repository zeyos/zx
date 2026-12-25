import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { build } from 'esbuild';
import * as zx from '../../src/index.js';
import { bundleOptions } from '../../tools/bundle-options.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));

test('side-effect source imports register component Field adapters after tree-shaking', async () => {
  const result = await build({
    absWorkingDir: root,
    stdin: { contents: "import './src/index.js'; import { Field } from './src/components/field/field.js'; export const registered = ['zxselect', 'rating', 'slider'].map(type => Field.has(type));", resolveDir: root, sourcefile: 'consumer.js' },
    bundle: true, treeShaking: true, write: false, format: 'esm', platform: 'node', target: 'es2022', logLevel: 'silent'
  });
  const consumer = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].contents).toString('base64')}`);
  assert.deepEqual(consumer.registered, [true, true, true]);
});

test('a distribution consumer has every Field type, as if registered on import', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'zx-package-consumer-'));
  try {
    const library = await build({ ...bundleOptions, absWorkingDir: root, entryPoints: ['src/index.js'],
      write: false, format: 'esm', logLevel: 'silent' });
    await mkdir(join(directory, 'dist'));
    await writeFile(join(directory, 'dist/zx.esm.js'), library.outputFiles[0].contents);
    await writeFile(join(directory, 'package.json'), JSON.stringify({ type: 'module', sideEffects: pkg.sideEffects }));
    const result = await build({ stdin: {
      contents: "import { Field } from './dist/zx.esm.js'; export const registered = ['text', 'zxselect', 'rating', 'slider'].map(type => Field.has(type));",
      resolveDir: directory, sourcefile: 'consumer.js'
    }, bundle: true, treeShaking: true, write: false, format: 'esm', platform: 'node', target: 'es2022', logLevel: 'silent' });
    const consumer = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].contents).toString('base64')}`);
    assert.deepEqual(consumer.registered, [true, true, true, true]);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('public component classes are discoverable in the README', () => {
  const readme = readFileSync(new URL('../../README.md', import.meta.url), 'utf8');
  const missing = Object.entries(zx).filter(([name, value]) => typeof value === 'function'
    && value.prototype instanceof zx.Component && !readme.includes('`' + name + '`')).map(([name]) => name);
  assert.deepEqual(missing, []);
});

test('public Surface references ship and working material stays outside the package allowlist', () => {
  for (const path of ['docs/agent-surfaces.md', 'docs/agent-catalog.json']) assert(pkg.files.includes(path), path);
  assert(!pkg.dependencies, 'no runtime dependencies');
  for (const path of pkg.files) assert(!/^(specs|tests|tools|\.pi|AGENTS\.md)(?:\/|$)/.test(path), path);
});

test('every stylesheet the build writes has its minified twin exported, and no files entry repeats its parent', () => {
  const build = readFileSync(new URL('../../tools/build.js', import.meta.url), 'utf8');
  const written = [...build.matchAll(/file: '(zx[\w.-]*\.css)'/g)].map(([, file]) => file);
  assert.ok(written.length >= 3, 'the stylesheet list in tools/build.js changed shape');
  for (const file of written) {
    for (const name of [file, file.replace(/\.css$/, '.min.css')]) {
      assert.equal(pkg.exports[`./${name}`], `./dist/${name}`, `package.json exports is missing ./${name}`);
    }
  }
  const included = pkg.files.filter((entry) => !entry.startsWith('!'));
  for (const entry of included) {
    const parent = included.find((other) => other !== entry && entry.startsWith(`${other}/`));
    assert.equal(parent, undefined, `files lists ${entry}, which ${parent} already publishes`);
  }
});

test('build tools use exact existing lockfile versions and CI never falls back to install', () => {
  const lock = JSON.parse(readFileSync(new URL('../../package-lock.json', import.meta.url), 'utf8'));
  for (const [name, version] of Object.entries(pkg.devDependencies)) {
    assert.match(version, /^\d+\.\d+\.\d+$/);
    assert.equal(lock.packages[''].devDependencies[name], version);
    assert.equal(lock.packages[`node_modules/${name}`].version, version);
  }
  // A checkout without the workflows has no CI to hold to the rule.
  const workflows = new URL('../../.github/workflows/', import.meta.url);
  for (const name of existsSync(workflows) ? ['ci', 'pages', 'publish'] : []) {
    const workflow = readFileSync(new URL(`${name}.yml`, workflows), 'utf8');
    assert.match(workflow, /run: npm ci/);
    assert.doesNotMatch(workflow, /npm install/);
  }
});

test('the deploy-skip rule watches everything the site is built from', () => {
  // A checkout without the host's configuration has no rule to hold.
  const config = new URL('../../netlify.toml', import.meta.url);
  if (!existsSync(config)) return;
  const rule = /^\s*ignore = '''(.*)'''$/m.exec(readFileSync(config, 'utf8'))?.[1] ?? '';
  assert.match(rule, /^\[ -n "\$CACHED_COMMIT_REF" \] && \[ "\$CACHED_COMMIT_REF" != "\$COMMIT_REF" \] && git diff --quiet /,
    'a first build or a rebuild of the same commit would be skipped');
  const watched = rule.slice(rule.indexOf(' -- ') + 4).split(/\s+/).filter(Boolean);
  // What `tools/build-site.js` copies into the site, and the scripts the build and its check run.
  const build = readFileSync(new URL('../../tools/build-site.js', import.meta.url), 'utf8');
  const sources = [...(/const EXTRA_SOURCES = \[([\s\S]*?)\n\];/.exec(build)?.[1] ?? '').matchAll(/\['([^']+)', '[^']+'\]/g)]
    .map(([, source]) => source);
  assert.ok(sources.length >= 6, 'the site build\'s sources were not found');
  const needed = ['website', 'netlify.toml', 'tools/build-site.js', 'tools/build-api.js', 'tools/check-site.js',
    ...sources.map((source) => (source.startsWith('node_modules/') ? 'package-lock.json' : source))];
  for (const path of needed) {
    assert.ok(watched.some((entry) => path === entry || path.startsWith(`${entry}/`)),
      `a change to ${path} would not deploy the site`);
  }
});

test('both machine-readable discovery entry points carry the same public inventory', () => {
  const docs = readFileSync(new URL('../../docs/llms.txt', import.meta.url), 'utf8');
  const website = readFileSync(new URL('../../website/llms.txt', import.meta.url), 'utf8');
  assert.equal(website, docs);
});
