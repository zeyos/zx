/**
 * Runs the browser smoke suites headlessly, so CI exercises them instead of waiting for somebody
 * to open the pages by hand.
 *
 * This gap was not hypothetical: `tests/smoke/smoke.js` audits its own coverage and had been
 * throwing on the first uncovered component for long enough that thirteen of them had drifted out,
 * and the page reported "0 passed, 1 failed" to nobody. `tests/unit/smoke-coverage.test.js` now
 * catches a *missing* case from Node; only a real browser catches a case that *fails*.
 *
 * Deliberately uses `playwright-core` against an installed Chrome rather than `playwright`, which
 * downloads its own browsers on install. GitHub's ubuntu runners ship Google Chrome, and so does
 * every machine that develops this library, so the devDependency stays a few hundred kilobytes.
 */
import { fileURLToPath } from 'node:url';
import { launchBrowser } from './browser.js';
import { startServer } from './serve-child.js';
import { buildSubset } from '../bin/zx-css.js';
import { checkLanguage } from './check-language.js';
import { LAYOUT_IDS, PATTERN_IDS, TEMPLATE_IDS } from '../website/layouts/index.js';

/** Origin of the server this run started; set once it is up. */
let base = '';

/** Where a mounted layout's root sits: inside the scope `website/layout-host.js` mounts it into. */
const MOUNTED = '.layout-mount > .shell';

/*
 * The two suites, the global each publishes its result on, and the element that says it has
 * finished. Both pages pre-initialise their global to an empty result so a crash still leaves
 * something readable, which means the global's mere presence proves nothing — waiting on it alone
 * reads the placeholder and reports a pass with zero checks. The status element is the real signal:
 * it stays "Running…" with no `data-state` until the run is over.
 */
const suites = [
  { name: 'source', path: '/tests/smoke/smoke.html', global: '__zxSmoke', done: '#summary' },
  { name: 'dist', path: '/tests/smoke/smoke-dist.html', global: '__zxDistSmoke', done: '#result' }
];

// Importing this module (as `tests/unit/browser-tools.test.js` does, for `smokeVerdict`) runs nothing.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let server = null;
  let browser;
  let failed = false;
  try {
    // Its own server, on a port the system picks unless SMOKE_PORT names one. The start fails —
    // rather than testing whatever else answers on the port — when the server cannot bind or exits.
    server = await startServer({ port: Number(process.env.SMOKE_PORT ?? 0), readyPath: 'tests/smoke/smoke.html' });
    base = server.base;
    browser = await launchBrowser();
    for (const suite of suites) failed = (await run(browser, suite)) || failed;
    failed = (await runDocumentationShell(browser)) || failed;
    failed = (await runLayoutGallery(browser)) || failed;
    failed = (await runStandaloneLayout(browser)) || failed;
    failed = (await checkLanguage(browser, base)) || failed;
  } catch (error) {
    console.error(`\nSmoke run could not start: ${error.message}`);
    if (server) console.error('Select an installed browser with ZX_BROWSER_CHANNEL or ZX_BROWSER_EXECUTABLE_PATH.');
    failed = true;
  } finally {
    await browser?.close();
    server?.stop();
  }
  if (server?.errors()) {
    console.error(`FAIL  the dev server reported errors during the run:\n${server.errors().trim()}`);
    failed = true;
  }

  process.exit(failed ? 1 : 0);
}

/**
 * Judges what a suite page published. The verdict rests on the result entries themselves, not on
 * the totals the page states beside them: a page that crashed before counting anything, or
 * published `{passed: 4, failed: 0, results: []}`, has no failing entry to find and would otherwise
 * read as a pass. A suite that ran no checks fails.
 *
 * - source (`tests/smoke/smoke.js`): `{passed: number, failed: number, results: object[]}` — every
 *   entry went through `create`, `exercise`, `destroy` and `recreate`, there is at least one, and
 *   `passed` is their number.
 * - dist (`tests/smoke/smoke-dist.html`): `{passed: boolean, failed: number, results: object[]}` —
 *   `passed` is `true`, `failed` is 0, and there is at least one entry, each with `passed: true`.
 * @param {'source'|'dist'} name Suite.
 * @param {unknown} result The suite's global.
 * @param {string|undefined} [state] The finished element's `data-state`, when read.
 * @returns {{ok: boolean, count: number, reasons: string[], failures: object[]}} `count` is the
 *   number of entries that completed.
 */
export function smokeVerdict(name, result, state) {
  const reasons = [];
  const record = result && typeof result === 'object' ? /** @type {Record<string, any>} */ (result) : null;
  if (!record) return { ok: false, count: 0, reasons: ['the suite published no result object'], failures: [] };

  const results = Array.isArray(record.results) ? record.results : null;
  if (!results) reasons.push('`results` is not an array');
  /** @param {any} entry @returns {boolean} Whether the entry is a check that ran and passed. */
  const completed = name === 'dist'
    ? (entry) => Boolean(entry) && entry.passed === true
    : (entry) => Boolean(entry && entry.create && entry.exercise && entry.destroy && entry.recreate);
  const failures = (results ?? []).filter((entry) => !completed(entry));
  const count = (results ?? []).length - failures.length;
  if (failures.length) reasons.push(`${failures.length} result entr${failures.length === 1 ? 'y' : 'ies'} failed`);
  if (record.failed !== 0) reasons.push(`\`failed\` is ${JSON.stringify(record.failed)}, not 0`);

  if (name === 'dist') {
    if (record.passed !== true) reasons.push(`\`passed\` is ${JSON.stringify(record.passed)}, not true`);
  } else if (!Number.isInteger(record.passed)) {
    reasons.push(`\`passed\` is ${JSON.stringify(record.passed)}, not a count`);
  } else if (results && record.passed !== count) {
    reasons.push(`\`passed\` is ${record.passed}, but ${count} result entr${count === 1 ? 'y' : 'ies'} completed`);
  }
  if (count < 1) reasons.push('the suite ran no checks: `results` holds no completed entry');
  if (state !== undefined && state !== 'pass') reasons.push(`the page reports "${state}"`);
  return { ok: reasons.length === 0, count, reasons, failures };
}

/**
 * Opens one suite and reports it.
 * @param {import('playwright-core').Browser} instance Browser.
 * @param {{name: "source"|"dist", path: string, global: string, done: string}} suite Suite descriptor.
 * @returns {Promise<boolean>} Whether the suite failed.
 */
async function run(instance, suite) {
  const page = await instance.newPage();
  /** @type {string[]} */
  const problems = [];

  // An uncaught exception is always a failure — it is how the coverage audit announces itself.
  page.on('pageerror', (error) => problems.push(`uncaught: ${error.message}`));

  /*
   * Resources are judged from the response, not from the console. "Failed to load resource" does
   * not say which one, and every page a browser opens asks for /favicon.ico whether it declares
   * one or not — reading that as a failure would make the suite permanently red for a file no page
   * here ever references.
   */
  page.on('response', (response) => {
    const url = response.url();
    if (response.ok() || new URL(url).pathname === '/favicon.ico') return;
    problems.push(`${response.status()} ${url}`);
  });

  page.on('console', (message) => {
    const text = message.text();
    if (message.type() !== 'error') return;
    if (text.startsWith('Failed to load resource')) return; // covered above, with the URL
    problems.push(`console: ${text}`);
  });

  // The distribution suite compares a Select on its `zx-css` subset with one on `zx.css`. Only
  // Node can resolve a subset, so it comes from here, and nothing lands in `dist/`.
  await page.route('**/tests/smoke/zx-css-select.css', (route) => route.fulfill({
    contentType: 'text/css; charset=utf-8',
    body: buildSubset(['select'])
  }));

  await page.goto(`${base}${suite.path}`, { waitUntil: 'load' });
  // The limit only bounds a suite that hangs. The bundle suite takes about 25 seconds on a desk
  // and up to 40 on a hosted runner, and has run past a minute on a slow one.
  const finished = await page.waitForFunction(
    (selector) => ['pass', 'fail'].includes(document.querySelector(selector)?.dataset.state),
    suite.done,
    { timeout: 180_000 }
  ).then(() => true).catch(() => false);
  const { result, state } = finished
    ? await page.evaluate(({ name, selector }) => ({
      result: globalThis[name] ?? null,
      state: document.querySelector(selector)?.dataset.state
    }), { name: suite.global, selector: suite.done })
    : { result: null, state: undefined };
  await page.close();

  if (!result) {
    console.error(`FAIL  ${suite.name}: the suite never finished (${suite.done} never reached a result)`);
    for (const problem of problems.slice(0, 5)) console.error(`        ${problem}`);
    return true;
  }

  // The two pages report differently: the source suite counts surfaces, the dist page is a
  // single pass/fail over the global bundles. `smokeVerdict` knows both shapes.
  const verdict = smokeVerdict(suite.name, result, state);
  if (!verdict.ok) {
    console.error(`FAIL  ${suite.name}: ${verdict.reasons.join('; ')}`);
    for (const entry of verdict.failures) {
      console.error(`        ${entry?.component ?? entry?.name}: ${(entry?.error ?? '').split('\n').join(' / ')}`);
    }
    for (const problem of problems.slice(0, 5)) console.error(`        ${problem}`);
    return true;
  }

  const { count } = verdict;
  if (problems.length) {
    console.error(`FAIL  ${suite.name} passed its assertions but the page reported ${problems.length} problem(s)`);
    for (const problem of problems.slice(0, 5)) console.error(`        ${problem}`);
    return true;
  }
  console.log(`PASS  ${suite.name} — ${count} checks`);
  return false;
}

/** Exercises the real documentation shell, which the isolated component fixture cannot cover. */
async function runDocumentationShell(instance) {
  const page = await instance.newPage({ viewport: { width: 1440, height: 900 } });
  const problems = [];
  page.on('pageerror', (error) => problems.push(`uncaught: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`console: ${message.text()}`);
  });
  try {
    await page.goto(`${base}/website/docs.html#components/filter`, { waitUntil: 'load' });
    await page.waitForFunction(() => document.querySelector('.docs-title')?.textContent === 'Filter');
    const search = page.locator('.site-docs-search').first();
    const searchBox = await search.boundingBox();
    if (!searchBox || Math.abs(searchBox.x + searchBox.width / 2 - 720) > 2) {
      throw new Error('documentation search is not centered');
    }
    await search.locator('input').fill('toolbar');
    await page.waitForSelector('.docs-global-search__result');
    const breadcrumb = await page.locator('.docs-global-search__meta').first().textContent();
    if (!String(breadcrumb).includes('Layout > Toolbar')) throw new Error(`search breadcrumb was ${breadcrumb}`);
    await search.locator('input').press('Escape');

    for (const width of [1280, 1024]) {
      await page.setViewportSize({ width, height: 900 });
      const headerLayout = await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => {
        const searchRect = document.querySelector('.site-docs-search')?.getBoundingClientRect();
        const chrome = [...document.querySelectorAll('.site-brand, .site-version, .site-nav, .site-actions')]
          .map((node) => ({ name: node.className, rect: node.getBoundingClientRect() }));
        const overlaps = chrome.filter(({ rect }) => searchRect
          && searchRect.left < rect.right && searchRect.right > rect.left
          && searchRect.top < rect.bottom && searchRect.bottom > rect.top)
          .map(({ name }) => name);
        resolve({ overlaps, header: document.querySelector('.site-header')?.getBoundingClientRect().height });
      })));
      if (headerLayout.overlaps.length) {
        throw new Error(`documentation search overlaps header chrome at ${width}px: ${headerLayout.overlaps.join(', ')}`);
      }
    }
    await page.setViewportSize({ width: 1440, height: 900 });

    await page.goto(`${base}/website/docs.html#components/app-icon`, { waitUntil: 'load' });
    await page.waitForSelector('#section-application-gallery .zx-app-icon');
    const appIcons = await page.evaluate(() => {
      const icons = [...document.querySelectorAll('#section-application-gallery .zx-app-icon')];
      const surfaces = icons.map((icon) => icon.querySelector('.zx-app-icon__surface'));
      const centres = icons.map((icon, index) => {
        const root = icon.getBoundingClientRect();
        const glyph = icon.querySelector('.zx-app-icon__glyph').getBoundingClientRect();
        return Math.max(
          Math.abs(root.left + root.width / 2 - glyph.left - glyph.width / 2),
          Math.abs(root.top + root.height / 2 - glyph.top - glyph.height / 2)
        );
      });
      return {
        count: icons.length,
        colours: new Set(surfaces.map((surface) => getComputedStyle(surface).backgroundColor)).size,
        circles: icons.every((icon) => icon.dataset.shape === 'circle'),
        white: icons.every((icon) => {
          const channels = getComputedStyle(icon).color.match(/[\d.]+/g)?.slice(0, 3).map(Number) ?? [];
          return channels.length === 3 && channels.every((channel) => channel >= 240);
        }),
        centred: Math.max(...centres),
        noBlur: surfaces.every((surface) => getComputedStyle(surface).backdropFilter === 'none')
      };
    });
    if (appIcons.count < 12 || appIcons.colours < 12 || !appIcons.circles || !appIcons.white
      || appIcons.centred >= 0.6 || !appIcons.noBlur) {
      throw new Error(`AppIcon gallery failed visual contracts: ${JSON.stringify(appIcons)}`);
    }

    await page.evaluate(async () => {
      const { AppIcon } = await import('/src/components/app-icon/app-icon.js');
      const target = document.createElement('button');
      target.id = 'qa-interactive-app-icon';
      target.type = 'button';
      target.style.position = 'fixed';
      target.style.inset = '80px auto auto 300px';
      document.body.append(target);
      window.__qaAppIcon = new AppIcon(target, { icon: 'file', color: '#535494', label: 'QA icon' });
    });
    const interactiveIcon = page.locator('#qa-interactive-app-icon');
    const materialOf = () => interactiveIcon.locator('.zx-app-icon__surface').evaluate((surface) => {
      const style = getComputedStyle(surface);
      return { filter: style.filter, shadow: style.boxShadow, transform: style.transform };
    });
    const restingMaterial = await materialOf();
    await interactiveIcon.hover();
    await page.waitForTimeout(180);
    const hoverMaterial = await materialOf();
    if (hoverMaterial.transform !== 'none'
      || (hoverMaterial.filter === restingMaterial.filter && hoverMaterial.shadow === restingMaterial.shadow)) {
      throw new Error(`AppIcon hover feedback is missing or moves geometry: ${JSON.stringify(hoverMaterial)}`);
    }
    await interactiveIcon.evaluate((button) => { button.disabled = true; });
    await page.waitForTimeout(300);
    const disabledMaterial = await materialOf();
    const disabledState = await interactiveIcon.evaluate((button) => ({
      attribute: button.hasAttribute('disabled'),
      disabled: button.disabled,
      pseudo: button.matches(':disabled'),
      guardedHover: button.matches(':not(:disabled):not([aria-disabled="true"]):hover')
    }));
    if (disabledMaterial.filter !== restingMaterial.filter || disabledMaterial.shadow !== restingMaterial.shadow) {
      throw new Error(`disabled AppIcon retained hover material: ${JSON.stringify({
        restingMaterial, disabledMaterial, disabledState
      })}`);
    }
    await page.evaluate(() => { window.__qaAppIcon?.destroy(); document.querySelector('#qa-interactive-app-icon')?.remove(); });

    await page.setViewportSize({ width: 390, height: 844 });
    const mobile = await page.evaluate(() => {
      const scrollers = [...document.querySelectorAll('.docs-api__scroller')];
      return {
        root: document.documentElement.scrollWidth - innerWidth,
        apiOverflow: scrollers.some((node) => node.scrollWidth > node.clientWidth + 1)
      };
    });
    if (mobile.root > 1 || !mobile.apiOverflow) {
      throw new Error(`mobile docs overflow root=${mobile.root}, apiScroller=${mobile.apiOverflow}`);
    }

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${base}/website/theme.html`, { waitUntil: 'load' });
    await assertOverlayMaterials(page);
    if (problems.length) throw new Error(problems.slice(0, 5).join(' / '));
    console.log('PASS  documentation shell — search, mobile API tables, and computed overlay materials, nested regions included');
    return false;
  } catch (error) {
    console.error(`FAIL  documentation shell: ${error.message}`);
    return true;
  } finally {
    await page.close();
  }
}

/**
 * Exercises the layout gallery: every tile renders without component chips and carries a named
 * new-tab link of its own, every layout opens from its hash into the popup, closes on Escape with
 * focus back on its tile, and leaves <body> as it found it — the page opens and closes layouts all
 * session, so anything one leaves behind accumulates. Also covers the popup's "Open in new tab"
 * link, deep links, Back, and the forwarding of the documentation's retired layout addresses.
 * @param {import('playwright-core').Browser} instance Browser.
 * @returns {Promise<boolean>} Whether the check failed.
 */
async function runLayoutGallery(instance) {
  const page = await instance.newPage({ viewport: { width: 1440, height: 900 } });
  const problems = [];
  page.on('pageerror', (error) => problems.push(`uncaught: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`console: ${message.text()}`);
  });
  const popupOpen = () => page.evaluate(() => Boolean(document.querySelector('.gallery-popup')?.open));
  const inPopup = `.gallery-popup__stage > ${MOUNTED}`;
  try {
    await page.goto(`${base}/website/layouts.html`, { waitUntil: 'load' });
    await page.waitForSelector('.gallery-tile');
    const tiles = await page.locator('.gallery-tile').count();
    if (tiles !== LAYOUT_IDS.length) throw new Error(`gallery shows ${tiles} tiles, expected ${LAYOUT_IDS.length}`);

    // A tile is its thumbnail, category, title, and blurb, plus a link to the layout's own page
    // that is a control of its own rather than part of the tile's button.
    const tileProblems = await page.$$eval('.gallery-tile', (nodes) => nodes.flatMap((node) => {
      const id = node.dataset.layout;
      const link = node.querySelector('a.gallery-tile__open');
      const found = [];
      if (node.querySelector('.gallery-tile__body .zx-badge, .gallery-tile__chips')) found.push(`${id} still shows chips`);
      if (!link) return [...found, `${id} has no new-tab link`];
      if (link.getAttribute('href') !== `layout.html#${encodeURIComponent(id)}`) found.push(`${id} links ${link.getAttribute('href')}`);
      if (link.target !== '_blank' || link.rel !== 'noopener') found.push(`${id} link is not target=_blank rel=noopener`);
      if (!link.getAttribute('aria-label')?.includes(node.querySelector('.gallery-tile__button').textContent)) {
        found.push(`${id} link is not named after its layout`);
      }
      if (link.closest('button')) found.push(`${id} link is nested in a button`);
      return found;
    }));
    if (tileProblems.length) throw new Error(tileProblems.slice(0, 5).join('; '));
    await page.locator(`.gallery-tile[data-layout="${LAYOUT_IDS[0]}"] .gallery-tile__button`).focus();
    await page.keyboard.press('Tab');
    const tabbed = await page.evaluate(() => document.activeElement?.matches('.gallery-tile__open')
      && document.activeElement.closest('.gallery-tile')?.dataset.layout);
    if (tabbed !== LAYOUT_IDS[0]) throw new Error('Tab from a tile does not reach its new-tab link');
    await page.evaluate(() => /** @type {HTMLElement} */ (document.activeElement)?.blur());

    // Thumbnails mount as their tiles near the viewport; scroll past every one before counting.
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let top = 0; top <= height; top += 450) {
      await page.evaluate((y) => window.scrollTo(0, y), top);
      await page.waitForTimeout(40);
    }
    await page.waitForFunction(() => !document.querySelector('.gallery-thumb[data-state="idle"]'),
      null, { timeout: 15_000 });
    const failedThumbs = await page.$$eval('.gallery-thumb[data-state="failed"]',
      (nodes) => nodes.map((node) => node.closest('.gallery-tile').dataset.layout));
    if (failedThumbs.length) throw new Error(`thumbnails failed to render: ${failedThumbs.join(', ')}`);
    await page.evaluate(() => window.scrollTo(0, 0));
    const baseline = await page.evaluate(() => document.body.childElementCount);

    for (const id of LAYOUT_IDS) {
      await page.evaluate((value) => { window.location.hash = value; }, id);
      await page.waitForSelector(inPopup, { timeout: 10_000 })
        .catch(() => { throw new Error(`${id} rendered no .shell in the popup`); });
      const standalone = await page.$eval('.gallery-popup__standalone',
        (link) => ({ href: link.getAttribute('href'), target: link.target, rel: link.rel }));
      if (standalone.href !== `layout.html#${encodeURIComponent(id)}` || standalone.target !== '_blank'
        || standalone.rel !== 'noopener') {
        throw new Error(`the popup's "Open in new tab" for ${id} is ${JSON.stringify(standalone)}`);
      }
      await page.keyboard.press('Escape');
      // The dialog hides at once; its `close` event, which unmounts and restores focus, follows.
      await page.waitForFunction(() => !document.querySelector('.gallery-popup')?.open
        && document.querySelector('.gallery-popup__stage')?.childElementCount === 0, null, { timeout: 5_000 })
        .catch(() => { throw new Error(`${id} did not close on Escape`); });
      const after = await page.evaluate(() => ({
        focus: document.activeElement?.closest('.gallery-tile')?.dataset.layout ?? null,
        body: document.body.childElementCount,
        stage: document.querySelector('.gallery-popup__stage')?.childElementCount,
        hash: window.location.hash
      }));
      if (after.focus !== id) throw new Error(`closing ${id} left focus on ${after.focus ?? 'no tile'}`);
      if (after.body > baseline) throw new Error(`${id} left ${after.body - baseline} element(s) on <body>`);
      if (after.stage !== 0 || after.hash) throw new Error(`closing ${id} left ${JSON.stringify(after)}`);
    }

    // Opening a tile adds a history entry, so Back closes the popup again.
    await page.locator(`.gallery-tile[data-layout="${LAYOUT_IDS[0]}"] .gallery-tile__button`).click();
    await page.waitForFunction(() => document.querySelector('.gallery-popup')?.open);
    await page.goBack();
    await page.waitForFunction(() => !document.querySelector('.gallery-popup')?.open, null, { timeout: 5_000 })
      .catch(() => { throw new Error('Back did not close the popup'); });

    // A deep link opens its layout on load; an unknown one opens nothing.
    const deep = LAYOUT_IDS.includes('crm') ? 'crm' : LAYOUT_IDS.at(-1);
    await page.goto(`${base}/website/layouts.html#${deep}`, { waitUntil: 'load' });
    await page.waitForSelector(inPopup);

    // "Open in new tab" opens the same layout on its own page.
    const [tab] = await Promise.all([
      page.context().waitForEvent('page'),
      page.locator('.gallery-popup__standalone').click()
    ]);
    tab.on('pageerror', (error) => problems.push(`new tab uncaught: ${error.message}`));
    await tab.waitForSelector(`.layout-page__stage > ${MOUNTED}`, { timeout: 10_000 })
      .catch(() => { throw new Error('"Open in new tab" did not open the layout on its own page'); });
    if (!tab.url().endsWith(`/layout.html#${deep}`)) throw new Error(`"Open in new tab" opened ${tab.url()}`);
    await tab.close();

    await page.goto(`${base}/website/layouts.html#no-such-layout`, { waitUntil: 'load' });
    await page.waitForSelector('.gallery-tile');
    if (await popupOpen()) throw new Error('an unknown layout id opened the popup');

    // The documentation's old layout addresses forward to the gallery.
    await page.goto(`${base}/website/docs.html#layouts/${deep}`, { waitUntil: 'load' });
    await page.waitForURL(`**/layouts.html#${deep}`, { timeout: 10_000 });
    await page.waitForSelector(inPopup);

    if (problems.length) throw new Error(problems.slice(0, 5).join(' / '));
    console.log(`PASS  layout gallery — ${tiles} tiles, every layout opened, closed, and cleaned up`);
    return false;
  } catch (error) {
    console.error(`FAIL  layout gallery: ${error.message}`);
    for (const problem of problems.slice(0, 5)) console.error(`        ${problem}`);
    return true;
  } finally {
    await page.close();
  }
}

/**
 * Exercises the standalone layout page, `layout.html#<id>`: an application template and a screen
 * pattern each fill the window below the page's slim bar and title the document after themselves;
 * changing the hash swaps one layout for another without leaving anything behind; an unknown id
 * and an empty hash get a message rather than a mount; and the bar is reachable from the keyboard.
 * @param {import('playwright-core').Browser} instance Browser.
 * @returns {Promise<boolean>} Whether the check failed.
 */
async function runStandaloneLayout(instance) {
  const page = await instance.newPage({ viewport: { width: 1440, height: 900 } });
  const problems = [];
  page.on('pageerror', (error) => problems.push(`uncaught: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`console: ${message.text()}`);
  });
  page.on('response', (response) => {
    if (!response.ok() && new URL(response.url()).pathname !== '/favicon.ico') {
      problems.push(`${response.status()} ${response.url()}`);
    }
  });
  const mounted = (id) => `.layout-page__stage > .layout-mount[data-layout="${id}"] > .shell`;
  const template = TEMPLATE_IDS.includes('issue-tracker') ? 'issue-tracker' : TEMPLATE_IDS[0];
  const pattern = PATTERN_IDS.includes('master-detail') ? 'master-detail' : PATTERN_IDS[0];
  try {
    for (const id of [template, pattern]) {
      await page.goto(`${base}/website/layout.html#${id}`, { waitUntil: 'load' });
      await page.waitForSelector(mounted(id), { timeout: 10_000 })
        .catch(() => { throw new Error(`${id} rendered no .shell on its own page`); });
      const fit = await page.evaluate((selector) => {
        const root = document.querySelector(selector).getBoundingClientRect();
        const bar = document.querySelector('.layout-bar').getBoundingClientRect();
        return {
          left: root.left, top: root.top, width: root.width, bottom: root.bottom, bar: bar.bottom,
          scroll: document.documentElement.scrollHeight - innerHeight, title: document.title,
          heading: document.querySelector('.layout-bar__title')?.textContent
        };
      }, mounted(id));
      if (Math.abs(fit.left) > 1 || Math.abs(fit.width - 1440) > 1 || Math.abs(fit.top - fit.bar) > 1
        || Math.abs(fit.bottom - 900) > 1 || fit.scroll > 0) {
        throw new Error(`${id} does not fill the window below the bar: ${JSON.stringify(fit)}`);
      }
      if (fit.title !== `${fit.heading} — Showcase — Xenon Design System`) {
        throw new Error(`${id} is titled "${fit.title}"`);
      }
    }

    // The bar comes first in the tab order: back to the gallery, Source, the theme.
    const first = await page.evaluate(() => document.querySelector(
      'a[href], button:not(:disabled), input, select, textarea, [tabindex]:not([tabindex="-1"])'
    )?.matches('.layout-bar__back'));
    if (!first) throw new Error('"All layouts" is not the first stop in the tab order');
    await page.locator('.layout-bar__back').focus();
    const order = [];
    for (let step = 0; step < 3; step += 1) {
      order.push(await page.evaluate(() => document.activeElement?.closest('.layout-bar')
        ? document.activeElement.getAttribute('aria-label') ?? document.activeElement.textContent.trim()
        : null));
      await page.keyboard.press('Tab');
    }
    if (order[0] !== 'All layouts' || order[1] !== 'Source' || !order[2]?.startsWith('Switch to')) {
      throw new Error(`the bar's tab order is ${JSON.stringify(order)}`);
    }

    // A new hash unmounts the layout and mounts the next; coming back leaves <body> as it was.
    const baseline = await page.evaluate(() => document.body.childElementCount);
    for (const id of [template, pattern]) {
      await page.evaluate((value) => { window.location.hash = value; }, id);
      await page.waitForSelector(mounted(id), { timeout: 10_000 })
        .catch(() => { throw new Error(`changing the hash to ${id} did not mount it`); });
      const count = await page.locator('.layout-mount').count();
      if (count !== 1) throw new Error(`after changing the hash to ${id} the page holds ${count} layouts`);
    }
    const body = await page.evaluate(() => document.body.childElementCount);
    if (body > baseline) throw new Error(`re-mounting left ${body - baseline} element(s) on <body>`);

    // An id the registry does not list, and no id at all, get a message rather than a layout.
    await page.evaluate(() => { window.location.hash = 'no-such-layout'; });
    await page.waitForSelector('.layout-page__missing');
    if (await page.locator('.layout-mount').count()) throw new Error('an unknown id left a layout mounted');
    if (!(await page.title()).startsWith('Layout not found')) throw new Error(`an unknown id is titled "${await page.title()}"`);
    if (await page.evaluate(() => document.body.childElementCount) > baseline) {
      throw new Error('unmounting for an unknown id left elements on <body>');
    }
    await page.goto(`${base}/website/layout.html`, { waitUntil: 'load' });
    await page.waitForSelector('.layout-page__missing a[href="layouts.html"]');

    if (problems.length) throw new Error(problems.slice(0, 5).join(' / '));
    console.log(`PASS  standalone layout page — ${template} and ${pattern} fill the window, re-mount on hashchange, unknown ids handled`);
    return false;
  } catch (error) {
    console.error(`FAIL  standalone layout page: ${error.message}`);
    for (const problem of problems.slice(0, 5)) console.error(`        ${problem}`);
    return true;
  } finally {
    await page.close();
  }
}

/**
 * Exercises the material selector against real top-layer components. CSS-string tests cannot tell
 * whether a blur is hidden behind an effectively opaque colour, so this contract uses computed
 * alpha, filtering, reflection layers, backdrop transmission, accessibility fallbacks, and a
 * nested theme scope.
 * @param {import('playwright-core').Page} page
 * @returns {Promise<void>}
 */
async function assertOverlayMaterials(page) {
  const studioSpecimens = await page.evaluate(() => ({
    buttonCount: document.querySelectorAll('#card-buttons button').length,
    overlayAurora: document.querySelector('#card-overlays .studio-overlay-canvas')
      ?.classList.contains('zx-aurora') ?? false
  }));
  if (studioSpecimens.buttonCount < 10 || !studioSpecimens.overlayAurora) {
    throw new Error(`Theme Studio material specimens are incomplete: ${JSON.stringify(studioSpecimens)}`);
  }

  await chooseStudioRadio(page, 'Appearance', 'Dark');
  await chooseStudioRadio(page, 'Material', 'Glass');
  const dateMaterial = await sampleDateboxMaterial(page);
  if (dateMaterial.surfaceImage === 'none' || dateMaterial.childImages.some((image) => image !== 'none')) {
    throw new Error(`Datebox repaints its material on child controls: ${JSON.stringify(dateMaterial)}`);
  }

  const appearances = ['Light', 'Dark'];
  const materials = ['Flat', 'Glass', 'Deep glass', 'Frost', 'Smoke', 'Paper', 'Satin', 'Enamel'];
  const samples = {};

  for (const appearance of appearances) {
    samples[appearance] = {};
    for (const material of materials) {
      samples[appearance][material] = await sampleOverlayMaterial(page, appearance, material);
    }
  }

  for (const appearance of appearances) {
    const flat = samples[appearance].Flat;
    const glass = samples[appearance].Glass;
    const deep = samples[appearance]['Deep glass'];
    assertRange(flat.compact.alpha, .995, 1, `${appearance} Flat compact alpha`);
    assertRange(flat.panel.alpha, .995, 1, `${appearance} Flat panel alpha`);
    if (flat.compact.filter !== 'none' || flat.panel.filter !== 'none'
      || flat.compact.image !== 'none' || flat.panel.image !== 'none'
      // A toast composes its own status tint over the material image, which is `none` on Flat.
      || flat.toast.filter !== 'none' || !/(?:^|, )none$/.test(flat.toast.image)) {
      throw new Error(`${appearance} Flat retained glass effects: ${JSON.stringify(flat)}`);
    }

    // Glass is a thin pane lit from its edge: the base stays thin and the lift gradient does the
    // lightening, so the bands sit lower than an opaque-leaning tint would.
    assertRange(glass.compact.alpha, .50, .66, `${appearance} Glass compact alpha`);
    assertRange(glass.panel.alpha, .58, .72, `${appearance} Glass panel alpha`);
    assertRange(deep.compact.alpha, .36, .52, `${appearance} Deep Glass compact alpha`);
    assertRange(deep.panel.alpha, .42, .58, `${appearance} Deep Glass panel alpha`);
    if (glass.compact.image === 'none' || glass.panel.image === 'none'
      || deep.compact.image === 'none' || deep.panel.image === 'none') {
      throw new Error(`${appearance} glass lost its reflection layers`);
    }
    if (deep.compact.alpha > glass.compact.alpha - .099
      || deep.panel.alpha > glass.panel.alpha - .099) {
      throw new Error(`${appearance} Deep Glass is not materially more translucent`);
    }
    if (glass.panel.alpha < glass.compact.alpha + .059
      || deep.panel.alpha < deep.compact.alpha + .059) {
      throw new Error(`${appearance} reading panels are not calmer than compact overlays`);
    }
    if (blurRadius(deep.compact.filter) < blurRadius(glass.compact.filter) + 5.9
      || blurRadius(deep.panel.filter) < blurRadius(glass.panel.filter) + 5.9) {
      throw new Error(`${appearance} Deep Glass did not increase refraction`);
    }
    assertRange(glass.backdrop.alpha, .18, .40, `${appearance} Glass backdrop alpha`);
    assertRange(deep.backdrop.alpha, .08, .28, `${appearance} Deep Glass backdrop alpha`);
    if ((1 - glass.panel.alpha) * (1 - glass.backdrop.alpha) < .10
      || (1 - deep.panel.alpha) * (1 - deep.backdrop.alpha) < .18) {
      throw new Error(`${appearance} backdrop erases the page behind its reading panel`);
    }
    if (deep.toast.alpha > .70) {
      throw new Error(`${appearance} Deep Glass toast is effectively opaque (${deep.toast.alpha})`);
    }

    // Every translucent pane keeps a body — base over shade — under which the scene cannot drag
    // text contrast: a floor, not a contrast measurement, but one the alpha bands alone lack.
    for (const name of ['Glass', 'Deep glass', 'Frost', 'Smoke']) {
      const pane = samples[appearance][name];
      assertRange(pane.compact.coverage, .55, 1, `${appearance} ${name} compact body coverage`);
      assertRange(pane.panel.coverage, .60, 1, `${appearance} ${name} panel body coverage`);
    }

    // Frost diffuses more than glass and reflects less; Smoke is a tinted pane with a real
    // backing that still filters; Paper, Satin and Enamel are opaque and filter nothing, which is
    // what lets them cost nothing.
    const frost = samples[appearance].Frost;
    const smoke = samples[appearance].Smoke;
    assertRange(frost.compact.alpha, .64, .82, `${appearance} Frost compact alpha`);
    if (blurRadius(frost.compact.filter) < blurRadius(glass.compact.filter) + 9.9) {
      throw new Error(`${appearance} Frost does not diffuse more than Glass`);
    }
    assertRange(smoke.compact.alpha, .50, .74, `${appearance} Smoke compact alpha`);
    if (blurRadius(smoke.compact.filter) < 15.9 || smoke.compact.image === 'none') {
      throw new Error(`${appearance} Smoke is not a filtering pane: ${JSON.stringify(smoke.compact)}`);
    }
    for (const name of ['Paper', 'Satin', 'Enamel']) {
      const solid = samples[appearance][name];
      assertRange(solid.compact.alpha, .995, 1, `${appearance} ${name} compact alpha`);
      assertRange(solid.panel.alpha, .995, 1, `${appearance} ${name} panel alpha`);
      if (solid.compact.filter !== 'none' || solid.panel.filter !== 'none' || solid.toast.filter !== 'none') {
        throw new Error(`${appearance} ${name} still filters: ${JSON.stringify(solid)}`);
      }
    }
  }

  for (const role of ['compact', 'panel']) {
    const delta = Math.abs(samples.Light.Glass[role].alpha - samples.Dark.Glass[role].alpha);
    if (delta > .02) throw new Error(`${role} alpha changes across light/dark by ${delta}`);
  }

  await assertNestedMaterial(page, 'Smoke');

  const cdp = await page.context().newCDPSession(page);
  try {
    await chooseStudioRadio(page, 'Appearance', 'Dark');
    await chooseStudioRadio(page, 'Material', 'Deep glass');
    await cdp.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }]
    });
    const reduced = await sampleCompactOverlay(page);
    if (reduced.alpha < .995 || reduced.filter !== 'none' || reduced.image !== 'none') {
      throw new Error(`reduced-transparency did not restore an opaque surface: ${JSON.stringify(reduced)}`);
    }
    const reducedSheetBackdrop = await sampleBlurredSheetBackdrop(page);
    if (reducedSheetBackdrop !== 'none') {
      throw new Error(`reduced-transparency retained Sheet backdrop blur: ${reducedSheetBackdrop}`);
    }

    await cdp.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'forced-colors', value: 'active' }]
    });
    const forced = await sampleCompactOverlay(page);
    if (forced.filter !== 'none' || forced.image !== 'none') {
      throw new Error(`forced colours retained optical effects: ${JSON.stringify(forced)}`);
    }
    const forcedSheetBackdrop = await sampleBlurredSheetBackdrop(page);
    if (forcedSheetBackdrop !== 'none') {
      throw new Error(`forced colours retained Sheet backdrop blur: ${forcedSheetBackdrop}`);
    }

    await cdp.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-contrast', value: 'more' }]
    });
    const contrastSheetBackdrop = await sampleBlurredSheetBackdrop(page);
    if (contrastSheetBackdrop !== 'none') {
      throw new Error(`increased contrast retained Sheet backdrop blur: ${contrastSheetBackdrop}`);
    }
  } finally {
    await cdp.send('Emulation.setEmulatedMedia', { features: [] });
    await cdp.detach();
  }

  const scoped = await page.evaluate(async () => {
    const { ContextMenu, Dropdown, Launcher, Message, Modal, Sheet, Tooltip } = await import('/src/index.js');
    const scope = document.createElement('section');
    scope.className = 'zx-scope';
    scope.dataset.zxTheme = 'dark';
    scope.style.setProperty('--zx-color-overlay-surface', 'rgb(1 2 3 / 41%)');
    scope.style.setProperty('--zx-color-overlay-panel', 'rgb(4 5 6 / 43%)');
    Object.assign(scope.style, {
      position: 'fixed', left: '100px', top: '100px', width: '300px', height: '300px',
      overflow: 'hidden', transform: 'translateZ(0)'
    });
    const anchor = document.createElement('button');
    scope.append(anchor);
    document.body.append(scope);

    const dropdown = new Dropdown(anchor, { content: 'Scoped', openOn: 'manual' });
    const tooltip = new Tooltip(anchor, { content: 'Scoped', trigger: 'manual' });
    const modal = new Modal(null, { content: 'Scoped', scope });
    const sheet = new Sheet(null, { content: 'Scoped', scope });
    const nonModalSheet = new Sheet(null, {
      content: 'Scoped non-modal', scope, modal: false, side: 'end', size: 250
    });
    nonModalSheet.open();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await Promise.allSettled(nonModalSheet.el.getAnimations().map((animation) => animation.finished));
    const nonModalRect = nonModalSheet.el.getBoundingClientRect();
    const nonModalBackdrop = getComputedStyle(nonModalSheet.el, '::backdrop');
    const launcher = new Launcher(null, { items: [], scope, shortcut: false });
    const contextMenu = new ContextMenu(scope, { items: [{ label: 'Scoped' }] });
    const toast = Message.info('Scoped', { scope, timeout: 0 });
    const result = {
      dropdown: dropdown.el.parentElement === scope,
      tooltip: tooltip.el.parentElement === scope,
      modal: modal.el.parentElement === scope,
      sheet: sheet.el.parentElement === scope,
      nonModalSheet: nonModalSheet.el.parentElement === scope,
      nonModalTopLayer: nonModalSheet.el.matches(':popover-open') && !nonModalSheet.el.matches(':modal'),
      nonModalRect: {
        left: nonModalRect.left, right: nonModalRect.right,
        top: nonModalRect.top, bottom: nonModalRect.bottom,
        width: nonModalRect.width, height: nonModalRect.height,
        viewportWidth: innerWidth, viewportHeight: innerHeight
      },
      nonModalGeometry: Math.abs(nonModalRect.right - innerWidth) <= 1
        && Math.abs(nonModalRect.top) <= 1 && Math.abs(nonModalRect.bottom - innerHeight) <= 1,
      nonModalBackdrop: nonModalBackdrop.backgroundColor === 'rgba(0, 0, 0, 0)'
        && (nonModalBackdrop.backdropFilter || nonModalBackdrop.webkitBackdropFilter || 'none') === 'none',
      nonModalAria: nonModalSheet.el.getAttribute('aria-modal') === 'false',
      launcher: launcher.el.parentElement === scope,
      contextMenu: Boolean(scope.querySelector('.zx-context-menu')),
      toast: Boolean(scope.querySelector('.zx-message-region')),
      compactAlpha: colourAlpha(getComputedStyle(dropdown.el).backgroundColor),
      panelAlpha: colourAlpha(getComputedStyle(modal.el).backgroundColor)
    };
    toast.close();
    contextMenu.destroy();
    launcher.destroy();
    nonModalSheet.destroy();
    sheet.destroy();
    modal.destroy();
    tooltip.destroy();
    dropdown.destroy();
    scope.remove();
    return result;

    function colourAlpha(value) {
      const slash = value.match(/\/\s*([\d.]+)\s*\)$/);
      if (slash) return Number(slash[1]);
      const rgba = value.match(/^rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)$/);
      return rgba ? Number(rgba[1]) : 1;
    }
  });
  if (Object.entries(scoped).some(([key, value]) => ![
    'compactAlpha', 'panelAlpha', 'nonModalRect'
  ].includes(key) && !value)
    || Math.abs(scoped.compactAlpha - .41) > .01 || Math.abs(scoped.panelAlpha - .43) > .01) {
    throw new Error(`top-layer components lost their nearest theme scope: ${JSON.stringify(scoped)}`);
  }
}

/**
 * The studio writes a material to `:root`; a region of the other theme nested in the page has to
 * paint it exactly as a page of that theme does, colours and filters alike.
 * @param {import('playwright-core').Page} page
 * @param {string} material
 * @returns {Promise<void>}
 */
async function assertNestedMaterial(page, material) {
  const sample = (theme) => page.evaluate((nested) => {
    const host = nested ? document.body.appendChild(document.createElement('section')) : document.body;
    if (nested) host.dataset.zxTheme = nested;
    const probe = host.appendChild(document.createElement('div'));
    Object.assign(probe.style, {
      backgroundColor: 'var(--zx-color-overlay-surface)', backgroundImage: 'var(--zx-overlay-surface-image)',
      backdropFilter: 'var(--zx-glass-filter-overlay)', boxShadow: 'var(--zx-glass-overlay-shadow)',
      color: 'var(--zx-color-glass-chrome)'
    });
    const style = getComputedStyle(probe);
    const result = {
      surface: style.backgroundColor, image: style.backgroundImage, filter: style.backdropFilter,
      shadow: style.boxShadow, chrome: style.color
    };
    (nested ? host : probe).remove();
    return result;
  }, theme);
  await chooseStudioRadio(page, 'Material', material);
  const pages = {};
  for (const appearance of ['Light', 'Dark']) {
    await chooseStudioRadio(page, 'Appearance', appearance);
    pages[appearance] = await sample(null);
  }
  const inDark = await sample('light');
  await chooseStudioRadio(page, 'Appearance', 'Light');
  const inLight = await sample('dark');
  for (const [where, nested, expected] of [['dark in a light page', inLight, pages.Dark], ['light in a dark page', inDark, pages.Light]]) {
    const differs = Object.keys(expected).filter((key) => nested[key] !== expected[key]);
    if (differs.length) {
      throw new Error(`${material} in a nested ${where} differs from the page in ${differs.join(', ')}: `
        + JSON.stringify({ nested, expected }));
    }
  }
}

/** @param {import('playwright-core').Page} page @param {string} group @param {string} label */
async function chooseStudioRadio(page, group, label) {
  const radio = page.getByRole('radiogroup', { name: group })
    .getByRole('radio', { name: label, exact: true });
  if (await radio.getAttribute('aria-checked') !== 'true') await radio.click();
}

/** @param {import('playwright-core').Page} page @param {string} appearance @param {string} material */
async function sampleOverlayMaterial(page, appearance, material) {
  await chooseStudioRadio(page, 'Appearance', appearance);
  await chooseStudioRadio(page, 'Material', material);
  const compact = await sampleCompactOverlay(page);
  const card = page.locator('#card-overlays');
  await card.getByRole('button', { name: 'Modal', exact: true }).click();
  const modal = page.locator('.zx-modal[open]').first();
  await modal.waitFor();
  const scrollLock = await page.locator('body').evaluate((body) => ({
    matches: body.matches(':has(.zx-modal:modal)'),
    overflow: getComputedStyle(body).overflow
  }));
  if (!scrollLock.matches || scrollLock.overflow !== 'hidden') {
    throw new Error(`scoped modal did not lock page scrolling: ${JSON.stringify(scrollLock)}`);
  }
  const panel = await materialStyle(modal);
  const backdrop = await modal.evaluate((element) => {
    const style = getComputedStyle(element, '::backdrop');
    const colour = style.backgroundColor;
    const slash = colour.match(/\/\s*([\d.]+)\s*\)$/);
    const rgba = colour.match(/^rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)$/);
    return {
      alpha: slash ? Number(slash[1]) : rgba ? Number(rgba[1]) : 1,
      colour,
      image: style.backgroundImage,
      filter: style.backdropFilter || style.webkitBackdropFilter || 'none'
    };
  });
  await modal.getByRole('button', { name: 'Cancel', exact: true }).click();
  await modal.waitFor({ state: 'hidden' });

  await card.getByRole('button', { name: 'Info', exact: true }).click();
  const toastNode = page.locator('.zx-message__toast[data-state="open"]').last();
  await toastNode.waitFor();
  const toast = await materialStyle(toastNode);
  await toastNode.getByRole('button', { name: 'Close message' }).click();
  return { compact, panel, backdrop, toast };
}

/** @param {import('playwright-core').Page} page */
async function sampleCompactOverlay(page) {
  const card = page.locator('#card-overlays');
  const anchor = card.getByRole('button', { name: 'Assign to', exact: true });
  await anchor.click();
  const panel = page.locator('.zx-dropdown[data-state="open"]').first();
  await panel.waitFor();
  const material = await materialStyle(panel);
  await anchor.click();
  return material;
}

/** @param {import('playwright-core').Page} page */
async function sampleBlurredSheetBackdrop(page) {
  return page.evaluate(async () => {
    const { Sheet } = await import('/src/index.js');
    const sheet = new Sheet(null, { backdrop: 'blur', content: 'Backdrop fallback probe' });
    sheet.open();
    const style = getComputedStyle(sheet.el, '::backdrop');
    const filter = style.backdropFilter || style.webkitBackdropFilter || 'none';
    sheet.destroy();
    return filter;
  });
}

/** @param {import('playwright-core').Page} page */
async function sampleDateboxMaterial(page) {
  return page.evaluate(async () => {
    const { Datebox } = await import('/src/index.js');
    const host = document.createElement('div');
    document.body.append(host);
    const datebox = new Datebox(host, { value: new Date(2026, 7, 26) });
    datebox.open();
    const surface = host.querySelector('.zx-date-picker__surface');
    const controls = [
      host.querySelector('.zx-date-picker__nav'),
      host.querySelector('.zx-date-picker__heading'),
      host.querySelector('.zx-date-picker__day:not([aria-selected="true"])')
    ].filter(Boolean);
    const result = {
      surfaceImage: getComputedStyle(surface).backgroundImage,
      childImages: controls.map((control) => getComputedStyle(control).backgroundImage)
    };
    datebox.destroy();
    host.remove();
    return result;
  });
}

/** @param {import('playwright-core').Locator} locator */
async function materialStyle(locator) {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element);
    const colour = style.backgroundColor;
    const slash = colour.match(/\/\s*([\d.]+)\s*\)$/);
    const rgba = colour.match(/^rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)$/);
    // The pane's body is its base colour under the shade ingredient, which every translucent
    // material paints as a flat two-stop gradient in its image layers. Their combined coverage is
    // the floor under which the scene can drag text contrast. The computed image resolves the
    // ingredient to a colour, so the layer is found by its shape, not by the token's text.
    const alpha = slash ? Number(slash[1]) : rgba ? Number(rgba[1]) : 1;
    const flat = /linear-gradient\((rgba?\([^)]+\)|color\([^)]+\)), \1\)/.exec(style.backgroundImage);
    const shadeColour = flat?.[1] ?? '';
    const shadeSlash = shadeColour.match(/\/\s*([\d.]+)\s*\)$/);
    const shadeRgba = shadeColour.match(/^rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)$/);
    const shadeAlpha = !shadeColour ? 0 : shadeSlash ? Number(shadeSlash[1]) : shadeRgba ? Number(shadeRgba[1]) : 1;
    return {
      alpha,
      coverage: 1 - (1 - alpha) * (1 - shadeAlpha),
      colour,
      image: style.backgroundImage,
      filter: style.backdropFilter || style.webkitBackdropFilter || 'none'
    };
  });
}

/** @param {string} filter */
function blurRadius(filter) {
  return Number(filter.match(/blur\(([\d.]+)px\)/)?.[1] ?? 0);
}

/** @param {number} value @param {number} min @param {number} max @param {string} label */
function assertRange(value, min, max, label) {
  if (value < min - .001 || value > max + .001) {
    throw new Error(`${label} ${value} is outside ${min}–${max}`);
  }
}
