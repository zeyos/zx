/*
 * The layouts moved out of the documentation application onto a gallery page of their own. These
 * checks keep the pieces of that move together: every page links the gallery, nothing links the
 * retired `docs.html#layouts` addresses, the registry is the one list of layouts, and every layout's
 * styles — templates and screen patterns alike — live with the gallery rather than in the
 * documentation's stylesheet.
 *
 * They also hold the chrome to one geometry: no density switch anywhere, tiles without component
 * chips, corners no larger than `--zx-radius-lg`, and every layout reachable on a page of its own
 * (`layout.html#<id>`) from its tile and from the popup.
 *
 * The behaviour — tiles, thumbnails, the popup, the standalone page, routing, and teardown — needs
 * a browser, and is covered by `tools/run-smoke.js`.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import { LAYOUT_IDS } from '../../website/layouts/index.js';

/** @param {string} path Repository-relative path. @returns {string} */
function read(path) {
  return readFileSync(fileURLToPath(new URL(`../../${path}`, import.meta.url)), 'utf8');
}

const PAGES = ['website/index.html', 'website/docs.html', 'website/layouts.html', 'website/theme.html',
  'website/licensing.html'];

/** @param {string} path Repository-relative page. @returns {string} The page's primary navigation. */
function primaryNav(path) {
  return /<nav class="site-nav"[\s\S]*?<\/nav>/.exec(read(path))?.[0] ?? '';
}

test('every page links the gallery from its header as Showcase, and nothing links the retired addresses', () => {
  for (const path of PAGES) {
    assert.match(primaryNav(path), /<a href="layouts\.html" data-nav="showcase">Showcase<\/a>/,
      `${path}: the header does not link layouts.html as Showcase`);
  }
  for (const path of [...PAGES, 'website/llms.txt', 'website/site.js', 'website/docs.js']) {
    assert.doesNotMatch(read(path), /docs\.html#layouts|href="#layouts/, `${path} links the retired layout address`);
  }
});

test('every header link names its glyph with data-nav, and site.css draws each one without the href', () => {
  // The deployed site serves the pages at clean URLs (`/docs`), so a glyph chosen by `href` stops
  // matching there and the mask paints as a filled square. `data-nav` is left alone by every host.
  const used = new Set();
  for (const path of PAGES) {
    const links = [...primaryNav(path).matchAll(/<a\b[^>]*>/g)].map(([tag]) => tag);
    assert.ok(links.length > 0, `${path}: the header has no navigation links`);
    for (const tag of links) {
      const value = /\sdata-nav="([a-z-]+)"/.exec(tag)?.[1];
      assert.ok(value, `${path}: ${tag} names no glyph with data-nav`);
      used.add(value);
    }
  }
  assert.deepEqual([...used].sort(), ['docs', 'showcase', 'theme']);

  const css = read('website/site.css');
  assert.doesNotMatch(css, /\.site-nav a\[href/, 'site.css still picks a header glyph by href');
  // The pseudo-element only exists where a glyph does, so an unknown value draws no empty box.
  const base = /^\.site-nav a::before \{([^}]*)\}/m.exec(css)?.[1] ?? '';
  assert.ok(base, 'site.css has no base rule for the header glyph');
  assert.doesNotMatch(base, /\bcontent:/, 'every header link gets a glyph box, known data-nav or not');
  for (const value of used) {
    const rule = new RegExp(`^\\.site-nav a\\[data-nav="${value}"\\]::before \\{([^}]*)\\}`, 'm').exec(css)?.[1] ?? '';
    assert.match(rule, /\bcontent: "";/, `site.css draws no glyph for data-nav="${value}"`);
    const asset = /url\("(assets\/[\w-]+\.svg)"\)/.exec(rule)?.[1];
    assert.ok(asset, `site.css names no icon for data-nav="${value}"`);
    assert.ok(existsSync(fileURLToPath(new URL(`../../website/${asset}`, import.meta.url))),
      `data-nav="${value}" points at a missing ${asset}`);
  }
});

test('the gallery and the standalone page are titled Showcase, and so is the search path', () => {
  assert.match(read('website/layouts.html'), /<title>Showcase — Xenon Design System<\/title>/);
  const page = read('website/layout.html');
  assert.match(page, /<title>Showcase — Xenon Design System<\/title>/);
  assert.match(page, /<h1 class="layout-bar__title">Showcase<\/h1>/);
  assert.match(read('website/layouts.js'), /h\('h1', \{ class: 'gallery-intro__title' \}, 'Showcase'\)/);
  assert.match(read('website/docs.js'), /path: \['Showcase', String\(layout\.title \?\? id\)\]/);
  // The home page names the destination the same way wherever it links the gallery.
  const home = read('website/index.html');
  assert.match(home, /<a href="layouts\.html">See the Showcase<\/a>/);
  assert.match(home, /<span class="path-card__cue">Showcase<\/span>/);
});

test('the gallery page loads its own stylesheet and script, and imports every layout after the shell', () => {
  const page = read('website/layouts.html');
  assert.match(page, /<link rel="stylesheet" href="layouts\.css">/);
  assert.match(page, /<script type="module" src="layouts\.js"><\/script>/);
  assert.match(page, /<script src="site\.js"><\/script>/);

  const imports = [...read('website/layouts.css').matchAll(/^@import url\('([^']+)'\);/gm)].map(([, url]) => url);
  // The shell, then the overview composition the record screens share, then one sheet per layout.
  assert.deepEqual(imports, ['layouts/kit.css', 'layouts/overview.css', ...LAYOUT_IDS.map((id) => `layouts/${id}.layout.css`)]);
});

test('the documentation reads the layouts from the registry and has no layout section', () => {
  const docs = read('website/docs.js');
  assert.match(docs, /^import \{ LAYOUT_IDS \} from '\.\/layouts\/index\.js';$/m);
  assert.doesNotMatch(docs, /const LAYOUT_IDS\s*=/, 'docs.js keeps its own copy of the layout list');
  assert.doesNotMatch(docs, /\['layouts', 'Layouts'\]/, 'docs.js still builds a Layouts sidebar section');
  assert.match(docs, /href: `layouts\.html#\$\{encodeURIComponent\(id\)\}`/, 'layout search results do not point at the gallery');
});

test('the screen patterns are built like the templates, not styled by the documentation', () => {
  const docs = read('website/docs.css');
  // The stylesheet the patterns once shared is gone: each is a shell with its own block stylesheet.
  for (const block of ['layout-frame', 'layout-split', 'stat-card', 'wizard-rail', 'record-header', 'invoice-workspace']) {
    assert.doesNotMatch(docs, new RegExp(`\\.${block}\\b`), `docs.css still styles .${block}`);
  }
  assert.doesNotMatch(read('tests/layouts/harness.html'), /patterns\.css/);
});

/**
 * The gallery's own stylesheet, below the block that imports the layouts' stylesheets.
 * @returns {string}
 */
function galleryChrome() {
  return read('website/layouts.css').replace(/^[\s\S]*@import url\('[^']+'\);\n/, '');
}

/** @param {string} html @returns {string[]} The stylesheets a page links, in order. */
function stylesheets(html) {
  return [...html.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map(([, href]) => href);
}

test('nothing in the documentation or gallery chrome switches density', () => {
  for (const path of [
    'website/layouts.html', 'website/layout.html', 'website/layouts.js', 'website/layout.js',
    'website/layout-host.js', 'website/layouts.css', 'website/docs.js', 'website/docs.css',
    'website/README.md'
  ]) {
    assert.doesNotMatch(read(path), /densit|cozy|zxDensity|gallery-segmented|docs-switcher/i,
      `${path} still offers or applies a density`);
  }
});

test('gallery tiles carry no component chips, and the page opens on its title and the tiles', () => {
  const gallery = read('website/layouts.js');
  assert.doesNotMatch(gallery, /gallery-tile__chips|CHIP_LIMIT|componentsOf|\.components\b/);
  assert.doesNotMatch(galleryChrome(), /gallery-tile__chips/);
  assert.doesNotMatch(gallery, /new Search\(|gallery-intro__(?:lead|filter|count|tools)/,
    'the gallery brings back an intro paragraph or a filter');
});

test('the gallery chrome keeps its corners at --zx-radius-lg or less', () => {
  const chrome = galleryChrome();
  assert.doesNotMatch(chrome, /--zx-radius-(?:xl|full)\b/, 'layouts.css rounds a surface past --zx-radius-lg');
  for (const block of ['.gallery-tile', '.zx-modal.gallery-popup']) {
    const rule = new RegExp(`^${block.replace(/\./g, '\\.')} \\{[^}]*border-radius: var\\(--zx-radius-lg\\)`, 'm');
    assert.match(chrome, rule, `${block} is not cornered with --zx-radius-lg`);
  }
  assert.doesNotMatch(read('website/docs.css'), /--zx-radius-xl\b/);
});

test('every layout opens on a page of its own, from its tile and from the popup', () => {
  const host = read('website/layout-host.js');
  assert.match(host, /return `layout\.html#\$\{encodeURIComponent\(id\)\}`;/);
  assert.match(host, /const LAYOUTS_TITLE = 'Showcase — Xenon Design System';/);
  assert.match(host, /preview: false,/, 'layouts are not mounted with a normal context');
  // Only an id the registry lists is ever imported.
  assert.match(host, /known: LAYOUT_IDS\.includes\(id\)/);

  const gallery = read('website/layouts.js');
  const tile = /^function tile\(entry\) \{[\s\S]*?^\}/m.exec(gallery)?.[0] ?? '';
  assert.match(tile, /h\('a', \{\s*class: 'zx-icon-btn gallery-tile__open',\s*href: standaloneHref\(entry\.id\),\s*target: '_blank',\s*rel: 'noopener',\s*'aria-label': `Open \$\{entry\.title\} in a new tab`/,
    'the tile has no named new-tab link');
  // The link follows the title's heading, so it is never inside the tile's button.
  assert.match(tile, /\}, entry\.title\)\),[\s\S]*h\('a', \{\s*class: 'zx-icon-btn gallery-tile__open'/,
    'the new-tab link is not a sibling of the tile\'s button');
  assert.match(gallery, /class: 'zx-btn gallery-popup__standalone',\s*target: '_blank',\s*rel: 'noopener'/);
  assert.match(gallery, /'Open in new tab'/);
  assert.match(gallery, /popup\.standalone\.href = standaloneHref\(entry\.id\);/);

  const page = read('website/layout.html');
  assert.deepEqual(stylesheets(page), stylesheets(read('website/layouts.html')),
    'layout.html does not load the gallery\'s stylesheets');
  assert.match(page, /<script src="site\.js"><\/script>/);
  assert.match(page, /<script type="module" src="layout\.js"><\/script>/);
  assert.match(page, /<a class="layout-bar__back" href="layouts\.html">All layouts<\/a>/);
  assert.match(page, /data-theme-toggle/);
  assert.doesNotMatch(page, /site-header|site-footer|site-nav/, 'layout.html carries the site chrome');

  const standalone = read('website/layout.js');
  assert.match(standalone, /window\.addEventListener\('hashchange', route\);/);
  assert.match(standalone, /document\.title = `\$\{name\} — \$\{LAYOUTS_TITLE\}`;/);
  assert.match(standalone, /label: 'Source'/);
});

test('the site check requires the standalone page, and the smoke run opens a layout through it', () => {
  // A checkout without the site check has only the smoke run to look at.
  const checkPath = fileURLToPath(new URL('../../tools/check-site.js', import.meta.url));
  const check = existsSync(checkPath) ? read('tools/check-site.js') : null;
  for (const file of check === null ? [] : ['layout.html', 'layout.js', 'layout-host.js']) {
    assert.ok(check.includes(`'${file}'`), `check-site.js does not require ${file}`);
  }
  const smoke = read('tools/run-smoke.js');
  assert.match(smoke, /failed = \(await runStandaloneLayout\(browser\)\) \|\| failed;/);
  assert.match(smoke, /website\/layout\.html#\$\{id\}/);
  assert.doesNotMatch(smoke, /densit|cozy/i);
});

test('the shell gives columns up at the widths its controller knows', () => {
  // `adaptiveShell()` decides focus and drawer behaviour from `SHELL_BREAKPOINTS`; `kit.css` hides
  // and shows the columns. Both must name the same widths.
  const script = read('website/layouts/kit.js');
  const literal = /const SHELL_BREAKPOINTS = Object\.freeze\(\{([^}]*)\}\)/.exec(script)?.[1] ?? '';
  const entries = [...literal.matchAll(/(\w+):\s*(\d+)/g)].map(([, name, width]) => [name, Number(width)]);
  assert.deepEqual(entries.map(([name]) => name).sort(), ['aside', 'named', 'nav', 'single'],
    'SHELL_BREAKPOINTS names the aside, nav, and single-pane widths, and the modules-only named width');
  // `named` changes the modules sidebar's presentation, not the grid, so the stylesheet never queries it.
  const declared = entries.filter(([name]) => name !== 'named').map(([, width]) => width).sort((a, b) => a - b);
  const queried = [...new Set([...read('website/layouts/kit.css').matchAll(/@container shell \(max-width: (\d+)px\)/g)]
    .map(([, width]) => Number(width)))].sort((a, b) => a - b);
  assert.deepEqual(queried, declared);
});
