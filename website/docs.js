/*
 * The Zx documentation application.
 *
 * One page holds three kinds of entry, all reachable from the sidebar and addressable by URL hash
 * (`#getting-started/theming`, `#components/overview`, `#components/select`, …):
 *
 *   guide      prose from a <template data-guide> in docs.html
 *   overview   every component by group, built from the registry itself
 *   component  a demo module from website/demos/<id>.demo.js
 *
 * Whole application layouts have a page of their own, `layouts.html`; the header search still
 * finds them, and the old `#layouts/<id>` addresses forward there.
 *
 * A component entry is a single scrolling document rather than a set of views: the API reference
 * first, then one card per example, then the behavioural notes. Each example card carries its own
 * code, disclosed underneath the running demo, so the demo never disappears to make room for the
 * source — and the source is extracted from the function the browser just executed, so it cannot
 * drift from what is on screen. A sticky "On this page" rail keeps the long document navigable and
 * gives every example a linkable anchor (`#components/select/async-filter`).
 */

import { highlightMatch } from '../src/core/dom.js';
import { icon } from '../src/core/icons.js';
import { copyButton as libraryCopyButton } from '../src/components/copy/copy-button.js';
import { Search } from '../src/components/search/search.js';
import { describe as describeControl } from '../src/components/tooltip/tooltip.js';
import { componentGlyph } from './component-glyphs.js';
import { collectDependencies } from './demo-source.js';
import { rankDocsSearch } from './docs-search.js';
import { LAYOUT_IDS } from './layouts/index.js';
// Registers the outline glyphs the overview's group headings use beside the bundled set; the
// layout search below loads the same module with every layout, so the page carries it either way.
import './layouts/layout-icons.js';

/** Component demos, in sidebar order. The id is the `website/demos/<id>.demo.js` basename. */
const COMPONENT_IDS = [
  'tokens', 'kernel', 'icons', 'helpers', 'prose', 'kbd', 'truncate',
  'button', 'badge', 'check-button', 'toggle', 'search', 'launcher', 'app-icon', 'avatar', 'account-menu', 'workspace-switcher', 'number-field', 'rating', 'slider', 'copy',
  'layout', 'groupbox', 'card', 'stat-tile', 'aurora', 'panel', 'tabbox', 'navigation-bar', 'toolbar', 'empty-state',
  'stepper', 'breadcrumb', 'split-view', 'dock', 'app-sidebar', 'module-bar',
  'loading', 'skeleton',
  'message', 'modal', 'dialog', 'sheet', 'sheet-stack', 'dropdown', 'menu-button', 'context-menu', 'tooltip',
  'select', 'checklist', 'tag-picker',
  'date-picker', 'datebox', 'date-range', 'timebox',
  'entity-ref', 'file-item', 'file-list', 'activity-item', 'activity-list',
  'table', 'table-view', 'card-view', 'kanban-view', 'grid', 'chart', 'calendar', 'data-filter', 'filter', 'filter-panel', 'sort-control', 'list-toolbar', 'view-settings', 'pagination', 'tree', 'finder',
  'form', 'form-widgets', 'code-editor', 'questionnaire', 'elements',
  'value-list', 'multi-value-editor', 'field-upload',
  'agent-thread', 'agent-avatar', 'block-view', 'run-trace', 'approval-card', 'source-list', 'prompt-starters', 'composer', 'run-status',
  'surface'
];

const DOCS_URL = '../docs/llms.md';
const API_URL = '../docs/api.json';

/**
 * Where the published agent documentation lives. A prompt is pasted into another tool, so it names
 * the public addresses rather than wherever this page happens to be served from.
 */
const SITE_URL = 'https://zx.zeyos.com';

/**
 * The glyph each group carries in its heading on the components overview, keyed by group name. A
 * group without an entry here still gets one, so a new demo group never renders a bare label among
 * labelled ones. The sidebar's headings carry none: its rows have pictograms of their own, and a
 * heading reads as one by being larger and heavier than they are.
 */
const NAVIGATION_ICONS = {
  Core: 'cube',
  Helpers: 'screwdriver-wrench',
  Inputs: 'sliders',
  Layout: 'table-columns',
  Feedback: 'bell',
  Overlays: 'layer-group',
  Pickers: 'calendar-days',
  Data: 'database',
  Forms: 'clipboard-list',
  Agents: 'robot'
};
const NAVIGATION_ICON_FALLBACK = 'folder';

/** Where the sidebar remembers which of its sections the reader folded away. */
const NAVIGATION_STORAGE_KEY = 'zx-docs-navigation-collapsed';

/** What the overview says about a page whose demo module and reference give it no one-line lede. */
const OVERVIEW_LEDES = {
  kernel: 'The Component base class and the core helpers every component is built from: DOM, events, positioning, and messages.'
};

/**
 * Reference bullets whose lead-in label belongs in the API card at the top of the page. Everything
 * else in a `docs/llms.md` section is behaviour, and reads better after the examples that show it.
 */
const API_LABELS = /^(options?|methods?|events?|propert(y|ies)|constructor|factor(y|ies)|signature|exports?|returns?|params?|parameters|statics?|getters?|refs?|fields?|types?|variants?)\b/i;

/** Reference bullets that make up the keyboard and screen-reader contract. */
const ACCESSIBILITY_LABELS = /\b(keyboard|accessibilit|a11y|screen reader|aria)\b/i;

/** Matches a bullet in the reference markdown and captures its indent and text. */
const BULLET = /^(\s*)[-*]\s+(.*)$/;

/** Reference bullets that enumerate a list, and so read better as a table than as a sentence. */
const ENUMERABLE = /^(options?|methods?|events?|propert(y|ies)|getters?|statics?|refs?)$/i;

/** @type {Map<string, string>} Module sources, fetched at most once each. */
const sourceCache = new Map();

/** Distinguishes one disclosure's tabs from another's, so a tab can label its own panel. */
let disclosures = 0;

/** @type {Record<string, {options: object[], methods: object[], events: object[]}>} */
let apiData = {};

/*
 * Everything above is declared before the first render, which runs at the bottom of this module's
 * evaluation — a `const` placed further down would still be in its temporal dead zone by then.
 * Module-level data belongs here, not beside the function that happens to use it.
 */

// The layouts used to live here as `#layouts` and `#layouts/<id>`. Those links forward to the
// gallery before anything is built; the await that follows never settles, so this page stops
// here while the browser navigates away.
if (forwardLayoutHash()) await new Promise(() => {});

const root = document.querySelector('#docs-app');
const shell = element('div', 'docs-shell');
const sidebar = element('aside', 'docs-sidebar');
const navigation = element('nav', 'docs-navigation');
const filterField = element('input', 'docs-filter');
const main = element('main', 'docs-main');
const article = element('div', 'docs-article');
const rail = element('aside', 'docs-rail');

navigation.setAttribute('aria-label', 'Documentation');
filterField.type = 'search';
filterField.placeholder = 'Filter…';
filterField.setAttribute('aria-label', 'Filter the documentation');
sidebar.append(filterField, navigation);
main.append(article);
shell.append(sidebar, main, rail);
// The shell is opaque — the navigation on the chrome tone, the reading canvas on the surface — so
// the documentation carries no ambient light of its own; Aurora is documented on its own page.
root.replaceChildren(shell);

/** @type {Map<string, object>} Every entry, keyed by `<section>/<id>`. */
const entries = new Map();
/**
 * @type {{id: string, label: string, lead: object[], groups: Map<string, object[]>}[]} `lead`
 *   holds the entries listed directly under the section title, above its groups.
 */
const sections = [];
/**
 * @type {{title: string, group: string, row: HTMLElement, heading: HTMLElement | null,
 *   block: HTMLElement}[]} Every sidebar row, with the headings that have to disappear with it.
 */
const navigationRows = [];
/**
 * @type {{id: string, button: HTMLButtonElement, panel: HTMLElement}[]} Every sidebar heading that
 *   folds the list under it.
 */
const navigationDisclosures = [];
/** @type {Set<string>} Ids of the sidebar sections and groups the reader has folded away. */
const collapsedNavigation = readCollapsedNavigation();
/** Whether the sidebar filter holds a query; a filtered sidebar shows every match, folded or not. */
let navigationFiltering = false;

/** Teardown for whatever the current page mounted; run before the next page is built. */
let pageCleanups = [];
let activeKey = null;
let referenceText = null;

await buildRegistry();
renderNavigation();
buildGlobalSearch();
observeHeaderHeight();
window.addEventListener('hashchange', () => {
  if (!forwardLayoutHash()) route();
});
route();

/* ------------------------------------------------------------------- registry -- */

/** Loads the guides and demo modules that make up the sidebar. */
async function buildRegistry() {
  const guides = [...document.querySelectorAll('template[data-guide]')].map((template) => ({
    section: 'getting-started',
    id: template.dataset.guide,
    title: template.dataset.title || template.dataset.guide,
    blurb: template.dataset.blurb || '',
    group: 'Guides',
    kind: 'guide',
    template
  }));

  const [demoModules, reference, api] = await Promise.all([
    Promise.all(COMPONENT_IDS.map((id) => import(`./demos/${id}.demo.js`))),
    // Every component page opens with its reference, so the two files behind all of them are
    // fetched once here rather than on each navigation.
    fetch(moduleUrl(DOCS_URL)).then((response) => (response.ok ? response.text() : '')).catch(() => ''),
    fetch(moduleUrl(API_URL)).then((response) => (response.ok ? response.json() : {})).catch(() => ({}))
  ]);
  referenceText = reference;
  apiData = api;

  const components = demoModules.map((module, index) => describe(module.default, {
    section: 'components',
    id: COMPONENT_IDS[index],
    kind: 'component',
    group: module.default.group,
    source: `./demos/${COMPONENT_IDS[index]}.demo.js`
  }));

  // The overview is built from the registry rather than authored, and leads its section.
  const overview = {
    section: 'components',
    id: 'overview',
    title: 'Overview',
    heading: 'Components',
    blurb: 'Every component, helper, and foundation Zx ships, by group. Each has a page of its own '
      + 'with live examples, their source, and the API reference.',
    group: 'Components',
    kind: 'overview'
  };

  const all = [...guides, ...components];
  for (const entry of [overview, ...all]) entries.set(`${entry.section}/${entry.id}`, entry);

  for (const [id, label] of [
    ['getting-started', 'Getting started'],
    ['components', 'Components']
  ]) {
    const groups = new Map();
    for (const entry of all.filter((item) => item.section === id)) {
      if (!groups.has(entry.group)) groups.set(entry.group, []);
      groups.get(entry.group).push(entry);
    }
    // The guides are chapters, read in the order docs.html writes them. Components are looked up
    // rather than read through, so each group lists them alphabetically.
    if (id === 'components') for (const items of groups.values()) items.sort(compareEntriesByTitle);
    sections.push({ id, label, lead: id === 'components' ? [overview] : [], groups });
  }
}

/** Locale-independent alphabetical documentation order. @param {object} left @param {object} right @returns {number} */
function compareEntriesByTitle(left, right) {
  const a = String(left.title ?? '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
  const b = String(right.title ?? '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
  return a < b ? -1 : a > b ? 1 : String(left.title ?? '').localeCompare(String(right.title ?? ''), 'en');
}

/**
 * Normalises one demo module into a registry entry.
 *
 * Modules come in two shapes. The current one exports `examples: [{title, render}]`, which gives
 * the page one card per example with its own extracted source. The older one exports a single
 * `mount(container)`; those still render, as one unnamed example showing the whole module, so the
 * catalogue never has to be converted in one go.
 * @param {object} module The module's default export.
 * @param {{section: string, id: string, kind: string, group: string, source: string}} base
 * @returns {object}
 */
function describe(module, base) {
  const examples = (module.examples ?? []).map((example, index) => ({
    ...example,
    id: example.id || slug(example.title) || `example-${index + 1}`
  }));
  return {
    ...base,
    title: module.title,
    blurb: module.blurb || '',
    import: module.import || '',
    demoTitle: module.demoTitle || '',
    api: module.api || null,
    examples,
    mount: examples.length === 0 ? module.mount : null
  };
}

/* ---------------------------------------------------------------- navigation -- */

/**
 * Builds the sidebar from the registry: a section per kind of entry, and inside Components a group
 * per demo group. Every heading is a disclosure — a button that folds the list under it — so a
 * reader can keep only the groups they work with open.
 * @returns {void}
 */
function renderNavigation() {
  for (const section of sections) {
    const block = element('section', 'docs-navigation__section');
    const body = element('div', 'docs-navigation__panel');
    const title = navigationHeading('h2', 'docs-navigation__section-title', section.id, section.label, body);
    title.id = `nav-${section.id}`;

    if (section.lead.length) body.append(navigationList(section.lead, null, block));
    for (const [group, items] of section.groups) {
      const list = navigationList(items, null, block);
      // A single-group section needs no second-level label.
      if (section.groups.size > 1) {
        const heading = navigationHeading('h3', 'docs-navigation__group', `${section.id}/${slug(group)}`, group, list);
        for (const row of navigationRows.slice(-items.length)) row.heading = heading;
        body.append(heading);
      }
      body.append(list);
    }
    block.append(title, body);
    navigation.append(block);
  }
  syncNavigationDisclosures();
  buildFilter();
}

/**
 * One list of sidebar rows, registered with the filter.
 * @param {object[]} items Registry entries, in display order.
 * @param {HTMLElement | null} heading The group heading that disappears when no row matches.
 * @param {HTMLElement} block The section the rows belong to.
 * @returns {HTMLUListElement}
 */
function navigationList(items, heading, block) {
  const list = element('ul', 'docs-navigation__list');
  for (const entry of items) {
    const key = `${entry.section}/${entry.id}`;
    const link = element('a', 'docs-navigation__item');
    // A component's row leads with its pictogram, small, in the column the indent leaves free.
    if (entry.kind === 'component') {
      link.classList.add('docs-navigation__item--glyph');
      link.append(componentGlyph(entry.id, { width: 20 }));
    }
    link.append(element('span', 'docs-navigation__name', entry.title));
    link.href = `#${key}`;
    link.dataset.key = key;
    const row = element('li', 'docs-navigation__row', undefined, link);
    list.append(row);
    navigationRows.push({ title: entry.title, group: entry.group, row, heading, block });
  }
  return list;
}

/**
 * A sidebar heading that folds the panel under it: a button inside the heading, as the disclosure
 * pattern has it, carrying its label and a chevron that shows the state.
 * @param {'h2' | 'h3'} tag Heading level.
 * @param {string} className Heading class.
 * @param {string} id Disclosure id, also what the folded state is remembered under.
 * @param {string} label Heading text.
 * @param {HTMLElement} panel What the heading folds.
 * @returns {HTMLElement}
 */
function navigationHeading(tag, className, id, label, panel) {
  const button = /** @type {HTMLButtonElement} */ (element('button', 'docs-navigation__toggle'));
  button.type = 'button';
  panel.id = `nav-panel-${id.replace(/\W+/g, '-')}`;
  button.setAttribute('aria-controls', panel.id);
  button.append(
    element('span', 'docs-navigation__label', label),
    icon('chevron-down', { size: 14, class: 'docs-navigation__chevron' })
  );
  button.addEventListener('click', () => {
    // A filtered sidebar shows every match; folding a group then would hide what was asked for.
    if (navigationFiltering) return;
    if (collapsedNavigation.has(id)) collapsedNavigation.delete(id);
    else collapsedNavigation.add(id);
    writeCollapsedNavigation();
    syncNavigationDisclosures();
  });
  navigationDisclosures.push({ id, button, panel });
  return element(tag, className, undefined, button);
}

/** Applies the folded state to every sidebar heading and its panel. @returns {void} */
function syncNavigationDisclosures() {
  navigation.toggleAttribute('data-filtering', navigationFiltering);
  for (const { id, button, panel } of navigationDisclosures) {
    const open = navigationFiltering || !collapsedNavigation.has(id);
    button.setAttribute('aria-expanded', String(open));
    panel.hidden = !open;
  }
}

/**
 * Opens the sidebar section and group that hold an entry, so the page being read is never marked
 * inside a folded list, and brings its row into view.
 * @param {string} key Registry key, `<section>/<id>`.
 * @returns {void}
 */
function revealInNavigation(key) {
  const entry = entries.get(key);
  if (!entry) return;
  const before = collapsedNavigation.size;
  collapsedNavigation.delete(entry.section);
  collapsedNavigation.delete(`${entry.section}/${slug(entry.group)}`);
  if (collapsedNavigation.size !== before) {
    writeCollapsedNavigation();
    syncNavigationDisclosures();
  }
  navigation.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest' });
}

/** @returns {Set<string>} The folded sidebar sections remembered from an earlier visit. */
function readCollapsedNavigation() {
  try {
    const stored = JSON.parse(window.localStorage.getItem(NAVIGATION_STORAGE_KEY) ?? '[]');
    return new Set(Array.isArray(stored) ? stored.filter((id) => typeof id === 'string') : []);
  } catch {
    // Storage can be unavailable or hold something else; the sidebar then starts fully open.
    return new Set();
  }
}

/** Remembers the folded sidebar sections for the next visit. @returns {void} */
function writeCollapsedNavigation() {
  try {
    window.localStorage.setItem(NAVIGATION_STORAGE_KEY, JSON.stringify([...collapsedNavigation]));
  } catch {
    // The sidebar still folds for this visit when persistence is blocked.
  }
}

/**
 * Wires the sidebar filter. A hundred entries is more than a reader can scan, and the redesign made
 * each page longer rather than shorter, so getting to the right page quickly matters more than it
 * used to. Matching covers the group name as well as the title: "picker" should find Select and
 * TagPicker even though neither says so.
 * @returns {void}
 */
function buildFilter() {
  const empty = element('p', 'docs-navigation__empty', 'No match.');
  empty.hidden = true;
  navigation.append(empty);

  const apply = () => {
    const query = filterField.value.trim().toLowerCase();
    // Every match shows while a query is held, whatever the reader folded; clearing it restores
    // the sidebar they arranged.
    navigationFiltering = query !== '';
    syncNavigationDisclosures();
    const blocks = new Set();
    const headings = new Set();
    let matches = 0;

    for (const { title, group, row, heading, block } of navigationRows) {
      const hit = query === '' || `${title} ${group}`.toLowerCase().includes(query);
      row.hidden = !hit;
      if (!hit) continue;
      matches += 1;
      blocks.add(block);
      if (heading) headings.add(heading);
    }

    // A group label or a section with nothing left under it would read as an empty heading.
    for (const { heading, block } of navigationRows) {
      if (heading) heading.hidden = !headings.has(heading);
      block.hidden = !blocks.has(block);
    }
    empty.hidden = matches > 0;
  };

  filterField.addEventListener('input', apply);
  filterField.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      filterField.value = '';
      apply();
      return;
    }
    if (event.key !== 'Enter') return;
    const first = navigation.querySelector('.docs-navigation__row:not([hidden]) [data-key]');
    if (first) window.location.hash = `#${first.dataset.key}`;
  });

}

/* ------------------------------------------------------------ global search -- */

/**
 * Builds a destination-level index from the registry already loaded for the documentation app.
 * Source code is deliberately excluded: it would swamp component, API, preset, and guide hits.
 * @returns {Array<Record<string, any>>}
 */
function docsSearchIndex() {
  const records = [];
  const push = (record) => records.push({ ...record, id: `docs-search-record-${records.length}` });

  for (const entry of entries.values()) {
    const base = `#${entry.section}/${entry.id}`;
    if (entry.kind === 'overview') {
      push({
        label: 'Components overview',
        parent: '',
        category: 'Overview',
        path: ['Components', 'Overview'],
        description: entry.blurb,
        aliases: [entry.id, 'all components', 'catalogue', 'index'],
        keywords: '',
        href: base
      });
      continue;
    }
    const category = `${entry.kind === 'guide' ? 'Guide' : 'Component'} · ${entry.group}`;
    const rootPath = entry.kind === 'guide' ? 'Getting started' : entry.group;
    const generated = (entry.api ?? []).map((name) => apiData[name]).filter(Boolean);
    push({
      label: entry.title,
      parent: '',
      category,
      path: [rootPath, entry.title],
      description: entry.blurb,
      aliases: [entry.id, entry.import, ...(entry.api ?? [])],
      keywords: `${referenceMarkdown(entry.id)} ${JSON.stringify(generated)}`,
      href: base
    });

    if (entry.kind === 'guide') {
      for (const heading of entry.template.content.querySelectorAll('h2')) {
        let copy = '';
        for (let node = heading.nextSibling; node && node.nodeName !== 'H2'; node = node.nextSibling) {
          copy += ` ${node.textContent ?? ''}`;
        }
        push({
          label: heading.textContent,
          parent: entry.title,
          category: 'Guide section',
          path: [rootPath, entry.title, heading.textContent],
          description: copy.trim(),
          aliases: [entry.id],
          keywords: copy,
          href: `${base}/${slug(heading.textContent)}`
        });
      }
      continue;
    }

    for (const example of entry.examples) {
      push({
        label: example.title,
        parent: entry.title,
        category: `${example.preset ? 'Preset' : 'Example'} · ${entry.group}`,
        path: [rootPath, entry.title, example.title],
        description: example.blurb ?? '',
        aliases: [entry.id, entry.title, example.id],
        keywords: example.blurb ?? '',
        href: `${base}/${example.id}`
      });
    }

    const reference = splitReference(entry.id);
    for (const [anchor, label, nodes] of [
      ['api', 'API', reference.api],
      ['notes', 'Behaviour', reference.notes],
      ['accessibility', 'Keyboard and screen readers', reference.accessibility]
    ]) {
      if (nodes.length === 0 && anchor !== 'api') continue;
      const prose = nodes.map((node) => node.textContent ?? '').join(' ');
      push({
        label: `${entry.title} ${label}`,
        parent: entry.title,
        category: label,
        path: [rootPath, entry.title, label],
        description: prose,
        aliases: [entry.id, label],
        keywords: `${prose} ${anchor === 'api' ? JSON.stringify(generated) : ''}`,
        href: `${base}/${anchor}`
      });
    }
  }
  return records;
}

/** Wires the header combobox and its destination result list. @returns {void} */
function buildGlobalSearch() {
  const host = document.querySelector('[data-docs-search]');
  const form = host?.querySelector('[data-docs-search-field]');
  const popover = host?.querySelector('.docs-global-search__popover');
  const results = host?.querySelector('#docs-search-results');
  const status = host?.querySelector('#docs-search-status');
  if (!host || !form || !popover || !results || !status) return;

  const records = docsSearchIndex();
  // The layouts live on their own page, so their records arrive once their modules have loaded,
  // without holding up the documentation itself.
  void layoutSearchRecords().then((layouts) => {
    for (const record of layouts) records.push({ ...record, id: `docs-search-record-${records.length}` });
  });
  const search = new Search(form, {
    placeholder: 'Search documentation',
    debounce: 60
  });
  const input = /** @type {HTMLInputElement} */ (search.refs.input);
  input.role = 'combobox';
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-controls', results.id);
  input.setAttribute('aria-expanded', 'false');

  let matches = [];
  let active = -1;

  const close = () => {
    popover.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    active = -1;
  };

  const syncActive = () => {
    const options = [...results.querySelectorAll('[role="option"]')];
    options.forEach((option, index) => {
      option.dataset.active = String(index === active);
      option.setAttribute('aria-selected', String(index === active));
    });
    const option = options[active];
    if (option) {
      input.setAttribute('aria-activedescendant', option.id);
      option.scrollIntoView({ block: 'nearest' });
    } else input.removeAttribute('aria-activedescendant');
  };

  const render = () => {
    const query = search.get().trim();
    matches = rankDocsSearch(records, query, 10);
    results.replaceChildren(...matches.map((record, index) => {
      const result = element('a', 'docs-global-search__result');
      result.id = `docs-search-option-${index}`;
      result.href = record.href;
      result.role = 'option';
      result.setAttribute('aria-selected', 'false');
      result.append(
        element('span', 'docs-global-search__label', undefined,
          highlightMatch(record.label, query)),
        element('span', 'docs-global-search__meta',
          Array.isArray(record.path) ? record.path.join(' > ')
            : [record.parent, record.category].filter(Boolean).join(' > '))
      );
      if (record.description) {
        result.append(element('span', 'docs-global-search__description', record.description));
      }
      result.addEventListener('pointermove', () => {
        if (active === index) return;
        active = index;
        syncActive();
      });
      return result;
    }));

    if (!query) {
      status.textContent = '';
      close();
      return;
    }
    active = matches.length ? 0 : -1;
    status.textContent = matches.length
      ? `${matches.length} documentation ${matches.length === 1 ? 'result' : 'results'}`
      : `No documentation found for “${query}”`;
    popover.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    syncActive();
  };

  const follow = (index) => {
    const result = matches[index];
    if (!result) return;
    close();
    // Layouts are on another page; everything else is a hash on this one.
    if (!result.href.startsWith('#')) {
      window.location.assign(result.href);
      return;
    }
    window.location.hash = result.href;
    queueMicrotask(focusSearchDestination);
  };

  search.on('input', render);
  search.on('submit', () => follow(active));
  input.addEventListener('focus', () => {
    if (search.get().trim()) render();
  });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (!popover.hidden) event.preventDefault();
      close();
      return;
    }
    if (event.key === 'Tab') {
      close();
      return;
    }
    // Follow the active combobox option directly. Native form submission remains the pointer
    // fallback, while this keeps Enter deterministic for keyboard and assistive-technology users.
    if (event.key === 'Enter' && matches.length) {
      event.preventDefault();
      follow(active);
      return;
    }
    if (matches.length === 0) return;
    if (event.key === 'Home') active = 0;
    else if (event.key === 'End') active = matches.length - 1;
    else if (event.key === 'ArrowDown') active = (active + 1 + matches.length) % matches.length;
    else if (event.key === 'ArrowUp') active = (active - 1 + matches.length) % matches.length;
    else return;
    event.preventDefault();
    syncActive();
  });
  results.addEventListener('click', (event) => {
    if (!event.target.closest?.('.docs-global-search__result')) return;
    close();
    queueMicrotask(focusSearchDestination);
  });
  document.addEventListener('pointerdown', (event) => {
    if (!host.contains(event.target)) close();
  });

  // The header search owns the conventional documentation shortcuts. They stay inert while a
  // reader is typing into another control.
  window.addEventListener('keydown', (event) => {
    const slash = event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey;
    const command = event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)
      && !event.altKey;
    if ((!slash && !command) || event.isComposing) return;
    const focused = document.activeElement;
    if (focused !== input && (focused instanceof HTMLInputElement
      || focused instanceof HTMLTextAreaElement || focused instanceof HTMLSelectElement
      || (focused instanceof HTMLElement && focused.isContentEditable))) return;
    event.preventDefault();
    search.focus();
    input.select();
    if (search.get().trim()) render();
  });

  const incoming = new URLSearchParams(window.location.search).get('q')?.trim();
  if (incoming) {
    search.set(incoming, { silent: true });
    render();
    queueMicrotask(() => {
      search.focus();
      input.select();
    });
  }
}

/**
 * Search records for the layout gallery, the Showcase: one per layout, pointing at
 * `layouts.html#<id>`, under the path label the gallery's header entry carries. A layout that fails
 * to load is left out of the search rather than taking the documentation down with it.
 * @returns {Promise<Array<Record<string, any>>>}
 */
async function layoutSearchRecords() {
  const modules = await Promise.allSettled(LAYOUT_IDS.map((id) => import(`./layouts/${id}.layout.js`)));
  return modules.flatMap((result, index) => {
    if (result.status !== 'fulfilled') return [];
    const layout = result.value.default ?? {};
    const id = LAYOUT_IDS[index];
    const components = Array.isArray(layout.components) ? layout.components : [];
    return [{
      label: String(layout.title ?? id),
      parent: '',
      category: `Layout${layout.category ? ` · ${layout.category}` : ''}`,
      path: ['Showcase', String(layout.title ?? id)],
      description: String(layout.blurb ?? ''),
      aliases: [id, ...components],
      keywords: `${layout.category ?? ''} ${components.join(' ')}`,
      href: `layouts.html#${encodeURIComponent(id)}`
    }];
  });
}

/**
 * Sends the retired `#layouts` and `#layouts/<id>` addresses to the gallery, replacing this history
 * entry so Back does not return to a page that only forwards.
 * @returns {boolean} Whether the page is navigating away.
 */
function forwardLayoutHash() {
  const match = /^#layouts(?:\/([^/]*)(?:\/.*)?)?$/.exec(window.location.hash);
  if (!match) return false;
  let id = '';
  try {
    id = decodeURIComponent(match[1] ?? '');
  } catch {
    id = '';
  }
  window.location.replace(LAYOUT_IDS.includes(id) ? `layouts.html#${encodeURIComponent(id)}` : 'layouts.html');
  return true;
}

/** Focuses the routed section heading after a search selection. @returns {void} */
function focusSearchDestination() {
  requestAnimationFrame(() => {
    const { anchor } = readHash();
    const target = anchor
      ? document.querySelector(`#section-${CSS.escape(anchor)} > :is(h2, h3)`)
      : article.querySelector('h1');
    if (!(target instanceof HTMLElement)) return;
    // A place to start reading, not a control: it draws no focus ring.
    target.dataset.zxFocus = 'container';
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
    target.removeAttribute('tabindex');
  });
}

/** Keeps every sticky offset correct when the responsive header gains a second row. */
function observeHeaderHeight() {
  const header = document.querySelector('.site-header');
  if (!header) return;
  const sync = () => shell.style.setProperty('--docs-header', `${header.getBoundingClientRect().height}px`);
  sync();
  if ('ResizeObserver' in window) new ResizeObserver(sync).observe(header);
  else window.addEventListener('resize', sync);
}

/**
 * Applies the current hash: a new entry is built, while a hash that only changes the trailing
 * example anchor scrolls within the page that is already mounted.
 * @returns {void}
 */
function route() {
  const { key, anchor } = readHash();
  if (key !== activeKey) showEntry(key);
  if (anchor) scrollToAnchor(anchor);
}

/**
 * Reads the routed entry and example from the URL hash, tolerating section-only hashes.
 * @returns {{key: string, anchor: string}}
 */
function readHash() {
  let hash = decodeURIComponent(window.location.hash.replace(/^#/, ''));
  const picker = /^components\/(locale|country)-picker(?:\/.*)?$/.exec(hash);
  if (picker) {
    hash = `components/select/${picker[1]}`;
    window.history.replaceState(null, '', `#${hash}`);
  }
  if (hash === '' || hash === 'getting-started') {
    const introduction = 'getting-started/introduction';
    if (entries.has(introduction)) return { key: introduction, anchor: '' };
  }
  const parts = hash.split('/');
  const key = parts.slice(0, 2).join('/');
  if (entries.has(key)) return { key, anchor: parts.slice(2).join('/') };
  const section = sections.find((item) => item.id === hash);
  return { key: firstKeyOf(section ?? sections[0]), anchor: '' };
}

/** @param {{lead: object[], groups: Map<string, object[]>}} section @returns {string} */
function firstKeyOf(section) {
  const [items] = [...section.groups.values()];
  const entry = section.lead[0] ?? items[0];
  return `${entry.section}/${entry.id}`;
}

/** @param {string} anchor Example id. @returns {void} */
function scrollToAnchor(anchor) {
  const target = document.getElementById(`section-${anchor}`);
  if (target) target.scrollIntoView({ block: 'start', behavior: 'instant' });
}

/* --------------------------------------------------------------------- page -- */

/**
 * Builds one entry as a single scrolling document and fills the "On this page" rail from the
 * sections it produced. Navigation happens through hash links, so this never writes the hash.
 * @param {string} key Registry key, `<section>/<id>`.
 * @returns {void}
 */
function showEntry(key) {
  const entry = entries.get(key);
  if (!entry) return;

  for (const cleanup of pageCleanups.splice(0)) {
    try { cleanup(); } catch { /* a failed teardown must not block navigation */ }
  }
  activeKey = key;

  for (const link of navigation.querySelectorAll('[data-key]')) {
    if (link.dataset.key === key) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  revealInNavigation(key);

  const blocks = entry.kind === 'guide' ? guidePage(entry)
    : entry.kind === 'overview' ? overviewPage(entry) : entryPage(entry);
  article.replaceChildren(...blocks);
  document.title = `${entry.heading ?? entry.title} — Xenon Design System`;
  buildToc();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

/**
 * Composes a component page: heading, API card, one card per example, then the
 * behavioural notes and keyboard contract that the examples have just demonstrated.
 * @param {object} entry
 * @returns {HTMLElement[]}
 */
function entryPage(entry) {
  const reference = splitReference(entry.id);
  const nodes = [pageHeader(entry, reference)];

  const api = apiSection(entry, reference);
  if (api) nodes.push(api);

  const presets = entry.examples.filter((example) => example.preset === true);
  const examples = entry.examples.filter((example) => example.preset !== true);
  if (presets.length) nodes.push(exampleGroup(entry, 'Presets', presets, 'docs-presets'));
  if (examples.length || entry.mount) {
    const group = exampleGroup(entry, 'Examples', examples, 'docs-examples');
    if (entry.mount) group.append(legacyCard(entry));
    nodes.push(group);
  }

  if (reference.notes.length) {
    nodes.push(referenceSection('notes', 'Behaviour', reference.notes));
  }
  if (reference.accessibility.length) {
    nodes.push(referenceSection('accessibility', 'Keyboard and screen readers', reference.accessibility));
  }
  nodes.push(sourceSection(entry));
  return nodes;
}

/**
 * A named group of runnable examples. Presets are deliberately separated from general examples:
 * they are callable pieces of product policy, not just another configuration to scroll past.
 * @param {object} entry Registry entry the examples belong to.
 * @param {string} title Group heading.
 * @param {object[]} examples Examples in display order.
 * @param {string} className Group-specific class.
 * @returns {HTMLElement}
 */
function exampleGroup(entry, title, examples, className) {
  const group = docsSection(slug(title), title, {
    className: `docs-example-group ${className}`
  });
  for (const example of examples) group.append(exampleCard(entry, example));
  return group;
}

/**
 * @param {object} entry
 * @param {{summary: Node[]}} reference
 * @returns {HTMLElement}
 */
function pageHeader(entry, reference) {
  const header = element('header', 'docs-header');
  // The component's pictogram opens its page, as it marks its card on the overview.
  if (entry.kind === 'component') {
    header.append(element('div', 'docs-header__figure', undefined, componentGlyph(entry.id, { width: 96 })));
  }
  const top = element('div', 'docs-header__top', undefined, element('h1', 'docs-title', entry.title));
  const actions = pageActions(entry);
  if (actions) top.append(actions);
  header.append(top);
  if (entry.blurb) header.append(element('p', 'docs-blurb', entry.blurb));
  // The reference's opening paragraphs describe what the component is for; that belongs with the
  // title rather than buried in the API card below it.
  if (reference.summary.length) {
    const summary = element('div', 'docs-prose docs-summary');
    summary.append(...reference.summary);
    header.append(summary);
  }
  return header;
}

/**
 * The page's copy controls, for a reader handing the component to a coding agent: Copy page puts
 * the component's reference section on the clipboard as Markdown, and Copy prompt a short prompt
 * that points the agent at Zx's small reference and this component's own file. Both use the
 * library's copy button, which confirms in place and says nothing when the browser refuses.
 * @param {object} entry
 * @returns {HTMLElement | null} Null when the component has no reference section.
 */
function pageActions(entry) {
  const markdown = referenceMarkdown(entry.id);
  if (!markdown) return null;
  const page = libraryCopyButton({ label: 'Copy page', text: () => `${markdown}\n`, size: 'sm', kind: 'default' });
  const prompt = libraryCopyButton({ label: 'Copy prompt', text: () => agentPrompt(entry), size: 'sm', kind: 'default' });
  for (const [button, hint] of [
    [page, `Copies the ${entry.title} reference as Markdown`],
    [prompt, 'Copies a prompt that points a coding agent at Zx and this component\'s documentation']
  ]) {
    const tip = describeControl(button, hint);
    pageCleanups.push(() => tip.destroy());
  }
  const actions = element('div', 'docs-header__actions', undefined, page, prompt);
  actions.setAttribute('role', 'group');
  actions.setAttribute('aria-label', 'Copy for a coding agent');
  return actions;
}

/**
 * The prompt Copy prompt puts on the clipboard: what to build with, and where its documentation is.
 * @param {object} entry
 * @returns {string}
 */
function agentPrompt(entry) {
  return [
    'Build this with Zx (npm package @zeyos/zx), the dependency-free JavaScript implementation of the Xenon Design System.',
    `First read ${SITE_URL}/docs/llms-small.txt: the rules, the layout to start from, and the component for each job.`,
    `Then read the ${entry.title} reference, ${SITE_URL}/docs/components/${entry.id}.md, and use only the options, methods, and events it documents.`,
    `The complete reference is ${SITE_URL}/docs/llms.md.`,
    ''
  ].join('\n');
}

/**
 * One component's section of `docs/llms.md`, as written there: the text between its
 * `<!-- doc:<id> -->` and `<!-- /doc -->` markers, trimmed.
 * @param {string} id Demo basename, which doubles as the marker's id.
 * @returns {string} The section, or '' when there is none.
 */
function referenceMarkdown(id) {
  const match = new RegExp(`<!--\\s*doc:${id}\\s*-->([\\s\\S]*?)<!--\\s*/doc\\s*-->`).exec(referenceText ?? '');
  return match ? match[1].trim() : '';
}

/**
 * The API card: how to import the component, and its options, methods, and events. This is what a
 * returning reader came for, so it sits above the examples.
 * @param {object} entry
 * @param {{api: Node[]}} reference
 * @returns {HTMLElement | null}
 */
function apiSection(entry, reference) {
  const generated = generatedApi(entry);
  if (entry.kind !== 'component' && reference.api.length === 0 && generated.length === 0) return null;

  const section = docsSection('api', 'API');
  const slot = element('div', 'docs-api__import');
  section.append(slot);
  if (entry.import) {
    slot.replaceChildren(codeBlock(entry.import, 'Import', { compact: true }));
  } else {
    // The source arrives after the page is composed, and the reader may have moved on by then.
    const key = `${entry.section}/${entry.id}`;
    void fetchSource(entry).then((source) => {
      const line = importFrom(source, entry);
      if (line && activeKey === key) slot.replaceChildren(codeBlock(line, 'Import', { compact: true }));
    });
  }

  const body = element('div', 'docs-prose docs-api');
  const notes = referenceNotes(reference.api);
  const covered = new Set();

  for (const { className, groups } of generated) {
    for (const group of groups) {
      covered.add(group.label.toLowerCase());
      body.append(
        element('h3', 'docs-api__group', generated.length > 1 ? `${className} — ${group.label}` : group.label),
        apiScroller(dataTable(group, notes), `${className} ${group.label}`)
      );
      if (group.footnote) body.append(element('p', 'docs-api__footnote', group.footnote));
    }
  }

  // Anything the JSDoc does not describe — Select's getters, a factory's signatures — still comes
  // from the reference, so nothing is lost by preferring the generated tables where they exist.
  body.append(...apiBlocks(reference.api, covered));

  if (body.childNodes.length) section.append(body);
  else if (!reference.found) {
    section.append(element('p', 'docs-note', undefined,
      text('No reference section yet — see '), link(DOCS_URL, 'docs/llms.md'), text('.')));
  }
  return section;
}

/**
 * The generated API for the classes a page documents.
 *
 * A demo names them with `api: [...]` when the page is about more than one — Date range covers
 * both the picker and the box — and otherwise the id's PascalCase is the class.
 * @param {object} entry
 * @returns {{className: string, groups: {label: string, columns: string[], rows: object[], footnote?: string|null}[]}[]}
 */
function generatedApi(entry) {
  const names = entry.api ?? [entry.id.split('-').map((part) => part[0].toUpperCase() + part.slice(1)).join('')];
  const found = [];

  for (const className of names) {
    const record = apiData[className];
    if (!record) continue;
    const groups = [];
    if (record.options?.length) {
      groups.push({
        label: 'Options',
        columns: ['Option', 'Type', 'Default', 'Change', 'Description'],
        rows: record.options,
        // Only where the table has something to explain: a component with no stated setter and no
        // stated rebuild drops the column, and the sentence with it.
        footnote: record.options.some((option) => option.update)
          ? 'Change: the call that changes the option on a live component. “Rebuild” means the option '
            + 'is read at construction and no method replaces it — destroy the component and create it '
            + 'again (a <zx-*> element does so itself); a method may still change the state it starts. '
            + 'A blank says neither: look under Methods for one named differently before rebuilding.'
          : null
      });
    }
    if (record.methods?.length) {
      // A static is called on the class, so its row reads as the call is written:
      // `Select.country([options])`, not `country([options])` among the instance methods.
      const rows = record.methods.map((method) => (method.static
        ? { ...method, signature: `${className}.${method.signature}` }
        : method));
      groups.push({ label: 'Methods', columns: ['Method', 'Returns', 'Description'], rows });
    }
    if (record.events?.length) {
      groups.push({ label: 'Events', columns: ['Event', 'Payload', 'Description'], rows: record.events });
    }
    if (groups.length) found.push({ className, groups });
  }
  return found;
}

/**
 * Builds one generated table. The description falls back to the reference's note, because a
 * listener's own JSDoc sentence is usually thinner than the sentence written about the event.
 * @param {{label: string, columns: string[], rows: object[]}} group
 * @param {Map<string, Node[]>} notes
 * @returns {HTMLTableElement}
 */
function dataTable(group, notes) {
  // Each row's cells, resolved first so a column that is empty for every row can be dropped: the
  // reference documents no payload for some events and no description for others, and a column of
  // nothing reads as missing work rather than as an honest blank.
  const cells = group.rows.map((row) => {
    const note = notes.get(row.name);
    // A listener's JSDoc is often only "Change listener." — it restates the name and says nothing
    // about the event, so the sentence written in the reference wins wherever there is one.
    const thin = !row.description || /^[\w\s-]*(listener|callback)\.?$/i.test(row.description);
    const description = thin && note
      ? note.map((node) => node.cloneNode(true))
      : (row.description ? [renderInline(row.description)] : []);

    // Options carry two columns the other tables do not: the default, and how the option is
    // changed afterwards (`update`, generated by tools/build-api.js).
    const isOptions = group.columns.includes('Default');
    return [
      [inlineCode(row.signature ?? row.name)],
      codeCell(row.type ?? row.returns ?? row.payload),
      isOptions ? codeCell(row.default) : null,
      isOptions ? updateCell(row.update) : null,
      description
    ].filter((cell) => cell !== null);
  });

  const used = group.columns.map((_, index) => cells.some((row) => row[index]?.length));
  // Fixed layout with explicit shares. Left to itself the table sizes columns to their content,
  // and one long union type — `Record<string, string>|Record<string, Record<string, string>>` —
  // takes half the page and pushes the descriptions out of the container.
  const shares = { 2: [30, 70], 3: [24, 22, 54], 4: [18, 22, 14, 46], 5: [16, 19, 11, 16, 38] }[used.filter(Boolean).length]
    ?? [];
  const group_ = document.createElement('colgroup');
  for (const share of shares) {
    const col = document.createElement('col');
    col.style.inlineSize = `${share}%`;
    group_.append(col);
  }

  const head = document.createElement('thead');
  const headRow = document.createElement('tr');
  for (const [index, column] of group.columns.entries()) {
    if (used[index]) headRow.append(element('th', 'docs-api__head', column));
  }
  head.append(headRow);

  const body = document.createElement('tbody');
  for (const row of cells) {
    const line = document.createElement('tr');
    for (const [index, cell] of row.entries()) {
      if (!used[index]) continue;
      if (index === 0) {
        const term = element('th', 'docs-api__term');
        term.scope = 'row';
        term.append(...cell);
        line.append(term);
        continue;
      }
      const last = index === row.length - 1;
      const node = element('td', last ? 'docs-api__note' : 'docs-api__type');
      node.append(...cell);
      line.append(node);
    }
    body.append(line);
  }
  return element('table', 'docs-api__table', undefined, group_, head, body);
}

/**
 * How an option is changed after construction: the calls that do it, or that it takes a rebuild.
 * Empty where the generated API states neither.
 * @param {{methods?: string[], rebuild?: boolean}|undefined} update
 * @returns {Node[]}
 */
function updateCell(update) {
  if (update?.methods?.length) {
    return update.methods.flatMap((method, index) => (index ? [text(', '), inlineCode(method)] : [inlineCode(method)]));
  }
  return update?.rebuild ? [text('Rebuild')] : [];
}

/** @param {string|null|undefined} value @returns {Node[]} */
function codeCell(value) {
  return value === null || value === undefined || value === '' ? [] : [inlineCode(value)];
}

/**
 * Indexes the reference's own entries by name, so a generated row with no sentence of its own can
 * borrow the one written in `docs/llms.md`.
 * @param {Node[]} nodes The API bucket from `splitReference`.
 * @returns {Map<string, Node[]>}
 */
function referenceNotes(nodes) {
  const notes = new Map();
  for (const node of nodes) {
    if (node.nodeName !== 'UL') continue;
    for (const item of node.children) {
      for (const entry of splitEntries([...item.childNodes].slice(1))) {
        const { term, note } = splitEntry(entry);
        const name = /^[\w$]+/.exec(term.map((part) => part.textContent).join(''));
        if (name && note.length) notes.set(name[0], note);
      }
    }
  }
  return notes;
}

/** @param {string} value @returns {HTMLElement} */
function inlineCode(value) {
  const code = document.createElement('code');
  code.textContent = value;
  return code;
}

/**
 * One example: title, blurb, the running component, and its source one click away. The source is
 * read back from the very function that just ran, so the card cannot show code that no longer
 * matches the demo above it.
 * @param {object} entry
 * @param {object} example
 * @returns {HTMLElement}
 */
function exampleCard(entry, example) {
  const card = docsSection(example.id, example.title, {
    className: 'docs-example',
    href: `#${entry.section}/${entry.id}/${example.id}`,
    headingLevel: 3
  });
  if (example.blurb) card.append(element('p', 'docs-example__blurb', example.blurb));

  // The stage supplies the arrangement — a wrapped row by default — so an example's own source
  // stays a list of Zx calls instead of the flex containers that would otherwise surround them.
  const stage = element('div', `docs-example__stage docs-example__stage--${example.layout ?? 'row'}`);
  // A width narrows what the stage holds, not the card: every card keeps the column's width, so
  // the code bar hangs from it edge to edge and the page keeps one rhythm.
  if (example.width) {
    stage.classList.add('docs-example__stage--sized');
    stage.style.setProperty('--docs-stage-width', example.width);
  }
  card.append(stage);
  mountExample(example, card, stage);

  const code = example.code ?? sourceOf(example.render);
  if (code) card.append(exampleCode(entry, code));
  return card;
}

/**
 * The code under one example: the snippet the browser just ran, plus a tab for each declaration in
 * the demo module it leans on.
 *
 * `items: catalogue()` documents nothing on its own — the shape the component wants is in the
 * helper, and a reader who cannot see it has to go and read the whole module to find out what a
 * tree node looks like. The helpers are read out of the module text, which the API card has
 * already fetched by now, so a card that needs none of them is unchanged and costs nothing.
 * @param {object} entry
 * @param {string} code The example's own source.
 * @returns {HTMLElement}
 */
function exampleCode(entry, code) {
  const disclosure = codeDisclosure(code);
  if (!entry.source) return disclosure;

  void fetchSource(entry).then((source) => {
    const dependencies = collectDependencies(source, code);
    if (!dependencies.length) return;
    disclosure.setFiles([
      { name: 'Example', code },
      ...dependencies.map((dependency) => ({ name: dependency.label, code: dependency.code }))
    ]);
  });
  return disclosure;
}

/**
 * Runs one example's `render`, giving it somewhere to report events and somewhere to register
 * teardown, and appending whatever it returns to the stage.
 * @param {object} example
 * @param {HTMLElement} card
 * @param {HTMLElement} stage
 * @returns {void}
 */
function mountExample(example, card, stage) {
  let output = null;
  const lines = [];
  const context = {
    host: stage,
    /** @param {() => void} fn Runs when the reader navigates away. */
    cleanup: (fn) => pageCleanups.push(fn),
    /** @param {string} message Appended to a log below the demo, newest first. */
    log: (message) => {
      if (!output) {
        output = element('output', 'docs-example__log');
        output.setAttribute('aria-live', 'polite');
        stage.after(output);
      }
      lines.unshift(message);
      output.textContent = lines.slice(0, 8).join('\n');
    }
  };

  try {
    const result = example.render(context);
    if (result) stage.append(...[result].flat().filter(Boolean));
  } catch (error) {
    card.append(element('p', 'docs-note', `This example failed to run: ${error.message}`));
    console.error(error);
  }
}

/**
 * Renders a module that exports a single `mount(container)` rather than a list of examples. It gets
 * the same card chrome as a converted example, with the whole module as its code — the right shape
 * for the specimen galleries (tokens, icons, helpers), where the page is one exhibit rather than a
 * sequence of independent usages.
 * @param {object} entry
 * @returns {HTMLElement}
 */
function legacyCard(entry) {
  const title = entry.demoTitle || 'Demo';
  const card = docsSection('demo', title, {
    className: 'docs-example',
    href: `#${entry.section}/${entry.id}/demo`,
    headingLevel: 3
  });
  const stage = element('div', 'docs-example__stage docs-example__stage--full');
  try {
    entry.mount(stage);
  } catch (error) {
    stage.append(element('p', 'docs-note', `This demo failed to run: ${error.message}`));
    console.error(error);
  }
  card.append(stage);

  const disclosure = codeDisclosure('', { label: sourcePath(entry) });
  disclosure.onOpen(async () => disclosure.setCode(await fetchSource(entry)));
  card.append(disclosure);
  return card;
}

/**
 * The page's last block: the whole module behind everything above, and the reference file the API
 * card was built from.
 * @param {object} entry
 * @returns {HTMLElement}
 */
function sourceSection(entry) {
  const section = docsSection('source', 'Source');
  section.append(element('p', 'docs-note', undefined,
    text('Every example on this page comes from '),
    link(entry.source, sourcePath(entry), { target: '_blank' }),
    text(', and the reference from '), link(DOCS_URL, 'docs/llms.md'),
    text(' — the same file the Zx agent skill reads.')));

  const disclosure = codeDisclosure('', { label: sourcePath(entry), toggle: 'Whole module' });
  disclosure.onOpen(async () => disclosure.setCode(await fetchSource(entry)));
  section.append(disclosure);
  return section;
}

/* ------------------------------------------------------------------ api tables -- */

/**
 * Turns the enumerable API bullets into one table each, leaving anything else as it was.
 *
 * `docs/llms.md` writes them as one sentence — a run of code spans, each optionally followed by a
 * parenthesised note — which is compact to author and unreadable to scan once a component has a
 * dozen options.
 * @param {Node[]} nodes The API bucket from `splitReference`.
 * @param {Set<string>} [covered] Group labels a generated table already covers.
 * @returns {Node[]}
 */
function apiBlocks(nodes, covered = new Set()) {
  const blocks = [];
  for (const node of nodes) {
    if (node.nodeName !== 'UL') {
      blocks.push(node);
      continue;
    }
    // Bullets that cannot be tabled stay in a list, and consecutive ones share it.
    let list = null;
    for (const item of [...node.children]) {
      const label = item.firstElementChild?.textContent.trim().toLowerCase();
      if (label && covered.has(label)) continue;
      const table = apiTable(item);
      if (table) {
        blocks.push(...table);
        list = null;
        continue;
      }
      if (!list) {
        list = document.createElement('ul');
        blocks.push(list);
      }
      list.append(item);
    }
  }
  return blocks;
}

/**
 * @param {HTMLLIElement} item
 * @returns {[HTMLElement, HTMLElement] | null} Heading and table, or null when the bullet is not
 *   an enumeration — Button and Badge list their factories by signature, which is prose.
 */
function apiTable(item) {
  const label = item.firstElementChild;
  if (label?.nodeName !== 'STRONG') return null;
  const name = label.textContent.trim();
  if (!ENUMERABLE.test(name)) return null;

  const entries = splitEntries([...item.childNodes].slice(1));
  if (entries.length < 2) return null;

  const body = document.createElement('tbody');
  for (const entry of entries) {
    const { term, note } = splitEntry(entry);
    if (!term.length) return null;
    const row = document.createElement('tr');
    const head = element('th', 'docs-api__term');
    head.scope = 'row';
    head.append(...term);
    const detail = element('td', 'docs-api__note');
    detail.append(...note);
    row.append(head, detail);
    body.append(row);
  }

  const table = element('table', 'docs-api__table', undefined, body);
  table.setAttribute('aria-label', name);
  return [
    element('h3', 'docs-api__group', name),
    apiScroller(table, name)
  ];
}

/**
 * Wraps a wide reference table in a named keyboard-scrollable region. Generated signatures are
 * intentionally wider than a phone; preserving readable columns is better than breaking method
 * names and types every few characters.
 * @param {HTMLTableElement} table Reference table.
 * @param {string} label Region label.
 * @returns {HTMLElement}
 */
function apiScroller(table, label) {
  const scroller = element('div', 'docs-api__scroller', undefined, table);
  scroller.tabIndex = 0;
  scroller.dataset.zxFocus = 'region';
  scroller.setAttribute('role', 'region');
  scroller.setAttribute('aria-label', `${label} API table`);
  return scroller;
}

/**
 * Splits a bullet's contents at the commas that separate its entries.
 *
 * Only text nodes are scanned, so a comma inside a code span — `sort: { id, dir }` — is already
 * out of reach; a paren counter keeps the commas inside a note out of reach too.
 * @param {Node[]} nodes
 * @returns {Node[][]}
 */
function splitEntries(nodes) {
  const entries = [[]];
  let depth = 0;

  for (const node of nodes) {
    if (node.nodeType !== Node.TEXT_NODE) {
      entries.at(-1).push(node);
      continue;
    }
    let buffer = '';
    for (const character of node.textContent) {
      if ('(['.includes(character)) depth += 1;
      else if (')]'.includes(character)) depth = Math.max(0, depth - 1);
      if (character === ',' && depth === 0) {
        if (buffer.trim()) entries.at(-1).push(text(buffer));
        buffer = '';
        entries.push([]);
        continue;
      }
      buffer += character;
    }
    if (buffer.trim()) entries.at(-1).push(text(buffer));
  }
  return entries.filter((entry) => entry.length);
}

/**
 * Separates one entry into the thing being named and the note about it. Code spans joined only by
 * `/` or `|` stay together, so `enable()`/`disable()` is one term rather than a term and a note.
 * @param {Node[]} entry
 * @returns {{term: Node[], note: Node[]}}
 */
function splitEntry(entry) {
  const term = [];
  let index = 0;

  while (index < entry.length) {
    const node = entry[index];
    if (node.nodeName === 'CODE') {
      term.push(node);
      index += 1;
      continue;
    }
    const joiner = node.nodeType === Node.TEXT_NODE && /^[\s/|]+$/.test(node.textContent)
      && term.length && entry[index + 1]?.nodeName === 'CODE';
    if (!joiner) break;
    term.push(node);
    index += 1;
  }

  return { term, note: trimNote(entry.slice(index)) };
}

/**
 * Drops the parentheses and trailing full stop that made the note part of a sentence.
 * @param {Node[]} nodes
 * @returns {Node[]}
 */
function trimNote(nodes) {
  const note = nodes.map((node) => (node.nodeType === Node.TEXT_NODE ? text(node.textContent) : node));
  if (note[0]?.nodeType === Node.TEXT_NODE) {
    note[0].textContent = note[0].textContent.replace(/^[\s(]+/, '');
  }
  if (note.at(-1)?.nodeType === Node.TEXT_NODE) {
    note.at(-1).textContent = note.at(-1).textContent.replace(/[\s).;]+$/, '');
  }
  return note.filter((node) => node.nodeType !== Node.TEXT_NODE || node.textContent !== '');
}

/* ---------------------------------------------------------------- reference -- */

/**
 * Splits a component's `docs/llms.md` section into the three places the page puts it: the opening
 * prose under the title, the API bullets in the card at the top, and the behavioural notes below
 * the examples. The split is on the bold lead-in each bullet already carries — 43 of the 47
 * sections name `Options`, `Methods`, and `Events` this way — so nothing has to be rewritten.
 * @param {string} id Demo basename, which doubles as the `<!-- doc:<id> -->` marker.
 * @returns {{found: boolean, summary: Node[], api: Node[], notes: Node[], accessibility: Node[]}}
 */
function splitReference(id) {
  const empty = { found: false, summary: [], api: [], notes: [], accessibility: [] };
  const markdown = referenceMarkdown(id);
  if (!markdown) return empty;

  const parsed = [...renderMarkdown(markdown).childNodes];
  const result = { ...empty, found: true };
  let seenList = false;

  for (const node of parsed) {
    // The section's own `###` heading repeats the component name the page already shows as its
    // title; its signature, when it carries one, is worth keeping as a lead-in.
    if (node.nodeName === 'H3') {
      const signature = node.textContent.replace(/^[^—–-]*[—–-]\s*/, '');
      if (signature && signature !== node.textContent) {
        result.summary.push(element('p', 'docs-signature', signature));
      }
      continue;
    }
    if (node.nodeName !== 'UL') {
      (seenList ? result.notes : result.summary).push(node);
      continue;
    }
    seenList = true;
    for (const item of [...node.children]) {
      const label = item.firstElementChild?.nodeName === 'STRONG'
        ? item.firstElementChild.textContent : '';
      const bucket = ACCESSIBILITY_LABELS.test(label) ? 'accessibility'
        : API_LABELS.test(label) ? 'api' : 'notes';
      appendItem(result[bucket], item);
    }
  }

  // A section that names no Options or Methods documents its API some other way — Button lists its
  // two factories by signature, for instance. With nothing to separate the API from the notes, the
  // bullets are the API, and splitting them would only hide them under a "Behaviour" heading.
  if (result.api.length === 0) {
    result.api = result.notes;
    result.notes = [];
  }
  return result;
}

/**
 * Adds one bullet to a bucket, reusing the bucket's trailing list so consecutive bullets stay in
 * the same `<ul>` rather than each becoming a list of one.
 * @param {Node[]} bucket
 * @param {HTMLLIElement} item
 * @returns {void}
 */
function appendItem(bucket, item) {
  const last = bucket.at(-1);
  if (last?.nodeName === 'UL') {
    last.append(item);
    return;
  }
  const list = document.createElement('ul');
  list.append(item);
  bucket.push(list);
}

/**
 * @param {string} id
 * @param {string} title
 * @param {Node[]} nodes
 * @returns {HTMLElement}
 */
function referenceSection(id, title, nodes) {
  const section = docsSection(id, title);
  const body = element('div', 'docs-prose');
  body.append(...nodes);
  section.append(body);
  return section;
}

/* ------------------------------------------------------------------- source -- */

/**
 * Recovers an example's source from its `render` function.
 *
 * The site is served and deployed unbundled and unminified — `tools/build-site.js` copies the
 * modules verbatim — so `Function.prototype.toString` hands back the exact text in the file. A
 * parameterless arrow is unwrapped to its body, which is what makes an example read as ordinary
 * usage rather than as a callback; anything else is shown whole, so a parameter is never left
 * dangling without the signature that introduced it.
 * @param {Function} [render]
 * @returns {string}
 */
function sourceOf(render) {
  if (typeof render !== 'function') return '';
  const source = render.toString();
  const arrow = /^(?:async\s+)?\(\s*\)\s*=>\s*/.exec(source);
  if (!arrow) return dedent(source);

  const body = source.slice(arrow[0].length).trim();
  if (body.startsWith('{') && body.endsWith('}')) {
    return dedent(body.slice(1, -1).replace(/^\n|\s+$/g, ''));
  }
  return dedent(body.replace(/;$/, ''));
}

/**
 * Removes the shared indentation a nested function carries from its source file. The first line
 * arrives already flush — it followed the `=>` — so it is excluded from the measurement.
 * @param {string} code
 * @returns {string}
 */
function dedent(code) {
  const lines = code.replace(/\t/g, '  ').split('\n');
  const indents = lines.slice(1).filter((line) => line.trim()).map((line) => /^ */.exec(line)[0].length);
  const shift = indents.length ? Math.min(...indents) : 0;
  return [lines[0], ...lines.slice(1).map((line) => line.slice(shift))].join('\n').trimEnd();
}

/**
 * Builds the import line shown in the API card from the demo module's own imports, rewritten to
 * the published specifier. Deep imports into `src/` are internal paths that no consumer would
 * write, so only the package entry points are shown.
 * @param {string} source The demo module's own source.
 * @param {object} entry The page the line is shown on.
 * @returns {string}
 */
function importFrom(source, entry) {
  const owned = ownExports(entry);
  const lines = [];

  for (const match of source.matchAll(/^import\s+(\{[^}]*\}|[\w*\s,]+?)\s+from\s+'([^']+)';/gm)) {
    const specifier = /\/src\/index\.js$/.test(match[2]) ? '@zeyos/zx'
      : /\/src\/zeyos\//.test(match[2]) ? '@zeyos/zx/zeyos' : null;
    // Anything else is a path into the sources that no consumer would write.
    if (!specifier) continue;

    const clause = match[1].trim();
    if (!clause.startsWith('{')) {
      lines.push(`import ${clause} from '${specifier}';`);
      continue;
    }
    // A demo imports whatever its examples needed to stage themselves — `h` to build a wrapper,
    // `Table` to show what a filter produced. None of that is the component's own surface, and
    // listing it here tells a reader they need it in order to use the component.
    const names = clause.slice(1, -1).split(',').map((name) => name.trim()).filter(Boolean);
    const kept = names.filter((name) => owned(name));
    // A page that documents no single export — the token and helper galleries — keeps the lot.
    lines.push(`import { ${(kept.length ? kept : names).join(', ')} } from '${specifier}';`);
  }
  return lines.join('\n');
}

/**
 * Tests whether an export belongs to the page it would be listed on: whatever the demo declares in
 * `api`, plus anything named after the page itself, which covers a factory and its companion —
 * `badge` and `badgeGroup` on the Badge page.
 * @param {object} entry
 * @returns {(name: string) => boolean}
 */
function ownExports(entry) {
  const bare = entry.id.replace(/-/g, '');
  const declared = new Set((entry.api ?? []).map((name) => name.toLowerCase()));
  return (name) => {
    const lower = name.toLowerCase();
    return declared.has(lower) || lower.startsWith(bare);
  };
}

/**
 * @param {object} entry
 * @returns {Promise<string>}
 */
async function fetchSource(entry) {
  if (sourceCache.has(entry.source)) return sourceCache.get(entry.source);
  try {
    const response = await fetch(moduleUrl(entry.source));
    if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
    const raw = await response.text();
    sourceCache.set(entry.source, raw);
    return raw;
  } catch (error) {
    return `// Could not load ${entry.source}: ${error.message}`;
  }
}

/**
 * Resolves a path that is relative to this module rather than to the page.
 *
 * `fetch()` resolves against the document, while `import()` resolves against the importing module.
 * The two agree until the build serves the application from a revision-stamped directory — then a
 * bare `fetch('./demos/x.js')` reads the unversioned copy at the site root, which is exactly the
 * file a CDN may still be holding from the previous deploy. The links shown to a reader keep
 * pointing at the stable root path; only what is read at runtime is pinned to this revision.
 * @param {string} path Path relative to `website/`.
 * @returns {string}
 */
function moduleUrl(path) {
  return new URL(path, import.meta.url).href;
}

/** @param {object} entry @returns {string} */
function sourcePath(entry) {
  return `website/${entry.source.replace(/^\.\//, '')}`;
}

/* --------------------------------------------------------------------- code -- */

/**
 * A code block that stays folded until asked for. Disclosure rather than a separate view is what
 * keeps the running demo on screen while its source is read: the card grows downward instead of
 * swapping its contents.
 *
 * It holds one file by default and a tab strip as soon as it is given more, so an example can show
 * the data behind it without the snippet growing a second job. The returned element carries
 * `onOpen`, `setCode`, and `setFiles`, so a block whose source arrives later can be appended
 * immediately and filled in when it does.
 * @param {string} code
 * @param {{label?: string, toggle?: string}} [options]
 * @returns {HTMLElement & {onOpen: (fn: () => void | Promise<void>) => void,
 *   setCode: (code: string) => void, setFiles: (files: {name: string, code: string}[]) => void}}
 */
function codeDisclosure(code, options = {}) {
  const { label = '', toggle: toggleLabel = 'Code' } = options;
  const id = `disclosure-${(disclosures += 1)}`;
  const body = element('div', 'docs-disclosure__body');
  body.hidden = true;
  body.id = `${id}-body`;
  /** @type {{name: string, code: string}[]} The first is the one the card is really about. */
  let files = [{ name: label, code }];
  let active = 0;
  let loaded = false;
  /** @type {(() => void | Promise<void>) | null} */
  let onOpenHandler = null;

  const toggle = element('button', 'docs-disclosure__toggle', undefined,
    icon('chevron-down', { size: 14 }),
    element('span', 'docs-disclosure__label', toggleLabel));
  toggle.type = 'button';
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-controls', body.id);

  // What is folded away is otherwise invisible: a reader with no reason to open the code has no
  // reason to suspect the demo data is in there.
  const hint = element('span', 'docs-disclosure__hint');
  const bar = element('div', 'docs-disclosure__bar', undefined,
    toggle, hint, copyButton(() => files[active].code));
  const wrapper = element('div', 'docs-disclosure', undefined, bar, body);

  /** @param {{focus?: boolean}} [options] Whether the newly selected tab should take focus. */
  const render = ({ focus = false } = {}) => {
    const file = files[active];
    const block = codeBlock(file.code, file.name, { bare: files.length > 1 || !file.name });
    if (files.length < 2) {
      body.replaceChildren(block);
      return;
    }
    block.id = `${id}-panel`;
    block.tabIndex = 0;
    block.dataset.zxFocus = 'region';
    block.setAttribute('role', 'tabpanel');
    block.setAttribute('aria-labelledby', `${id}-tab-${active}`);
    body.replaceChildren(codeTabs(id, files, active, select), block);
    if (focus) body.querySelector('[role="tab"][aria-selected="true"]')?.focus();
  };

  /** @param {number} index @param {boolean} focus */
  const select = (index, focus) => {
    active = index;
    render({ focus });
  };

  toggle.addEventListener('click', () => {
    const open = body.hidden;
    body.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    wrapper.classList.toggle('docs-disclosure--open', open);
    if (!open) return;
    render();
    if (!loaded) {
      loaded = true;
      void onOpenHandler?.();
    }
  });

  return Object.assign(wrapper, {
    /** @param {() => void | Promise<void>} fn */
    onOpen(fn) { onOpenHandler = fn; },
    /** @param {string} value */
    setCode(value) {
      files = [{ name: label, code: value }];
      active = 0;
      if (!body.hidden) render();
    },
    /** @param {{name: string, code: string}[]} value At least two, or there is nothing to tab. */
    setFiles(value) {
      if (value.length < 2) return;
      files = value;
      active = 0;
      hint.textContent = `+ ${value.slice(1).map((file) => file.name).join(', ')}`;
      if (!body.hidden) render();
    }
  });
}

/**
 * The tab strip of a disclosure holding more than one file, following the APG tab pattern: the
 * strip is a single stop in the page's tab order, the arrows move between tabs, and selecting one
 * labels the panel below it.
 * @param {string} id Prefix for the ids that tie a tab to its panel.
 * @param {{name: string, code: string}[]} files
 * @param {number} active
 * @param {(index: number, focus: boolean) => void} select
 * @returns {HTMLElement}
 */
function codeTabs(id, files, active, select) {
  const list = element('div', 'docs-disclosure__tabs');
  list.setAttribute('role', 'tablist');
  list.setAttribute('aria-label', 'Files');

  for (const [index, file] of files.entries()) {
    const tab = element('button', 'docs-disclosure__tab', file.name);
    tab.type = 'button';
    tab.id = `${id}-tab-${index}`;
    tab.tabIndex = index === active ? 0 : -1;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-selected', String(index === active));
    tab.setAttribute('aria-controls', `${id}-panel`);
    // Enter and Space on a focused tab arrive as a click, and the strip is rebuilt underneath it,
    // so focus has to be handed to the tab that replaces this one.
    tab.addEventListener('click', () => select(index, list.contains(document.activeElement)));
    list.append(tab);
  }

  list.addEventListener('keydown', (event) => {
    const last = files.length - 1;
    const next = { ArrowRight: active + 1, ArrowLeft: active - 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    select(Math.min(last, Math.max(0, next)), true);
  });
  return list;
}

/**
 * Builds a code block with an optional filename header and a copy button.
 * @param {string} code
 * @param {string} label
 * @param {{bare?: boolean, compact?: boolean}} [options]
 * @returns {HTMLElement}
 */
function codeBlock(code, label, options = {}) {
  const pre = element('pre', 'docs-code__body');
  const codeNode = document.createElement('code');
  codeNode.innerHTML = highlight(code);
  pre.append(codeNode);

  const figure = element('figure', 'docs-code');
  if (options.compact) figure.classList.add('docs-code--compact');
  if (options.bare) {
    figure.classList.add('docs-code--bare');
    figure.append(pre);
    return figure;
  }
  figure.append(
    element('figcaption', 'docs-code__head', undefined,
      element('span', 'docs-code__name', label),
      copyButton(() => code)),
    pre);
  return figure;
}

/**
 * @param {() => string} read Supplies the current text, so a block whose source arrives later
 *   still copies what is on screen.
 * @returns {HTMLButtonElement}
 */
function copyButton(read) {
  const copy = element('button', 'docs-code__copy', 'Copy');
  copy.type = 'button';
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(read());
      copy.textContent = 'Copied';
    } catch {
      copy.textContent = 'Press ⌘C';
    }
    setTimeout(() => { copy.textContent = 'Copy'; }, 1600);
  });
  return /** @type {HTMLButtonElement} */ (copy);
}

/**
 * Minimal JavaScript syntax highlighter. The source is HTML-escaped as it is emitted, so the
 * only tags in the result are the spans produced here.
 * @param {string} code
 * @returns {string}
 */
function highlight(code) {
  const pattern = new RegExp([
    /(?<comment>\/\*[\s\S]*?\*\/|\/\/[^\n]*)/,
    /(?<string>`(?:\\[\s\S]|[^`\\])*`|'(?:\\[\s\S]|[^'\\\n])*'|"(?:\\[\s\S]|[^"\\\n])*")/,
    /(?<number>\b0[xX][\da-fA-F]+\b|\b\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?\b)/,
    /(?<keyword>\b(?:as|async|await|break|case|catch|class|const|continue|default|delete|do|else|export|extends|false|finally|for|from|function|if|import|in|instanceof|let|new|null|of|return|static|super|switch|this|throw|true|try|typeof|undefined|var|void|while|yield)\b)/
  ].map((part) => part.source).join('|'), 'g');

  let result = '';
  let last = 0;
  for (const match of code.matchAll(pattern)) {
    const [kind] = Object.entries(match.groups).find(([, value]) => value !== undefined);
    result += escapeHtml(code.slice(last, match.index));
    result += `<span class="tok-${kind}">${escapeHtml(match[0])}</span>`;
    last = match.index + match[0].length;
  }
  return result + escapeHtml(code.slice(last));
}

/* ---------------------------------------------------------------------- toc -- */

/**
 * Fills the "On this page" rail from the sections the page just rendered, and keeps the entry for
 * the section under the reader highlighted.
 * @returns {void}
 */
function buildToc() {
  const targets = [...article.querySelectorAll('.docs-section')];
  rail.replaceChildren();
  if (targets.length < 2) return;

  const list = element('ul', 'docs-toc__list');
  const links = new Map();
  for (const target of targets) {
    const anchor = element('a', 'docs-toc__link', target.dataset.title);
    anchor.href = `#${target.id.replace(/^section-/, '')}`;
    anchor.addEventListener('click', (event) => {
      event.preventDefault();
      target.scrollIntoView({ block: 'start', behavior: 'smooth' });
    });
    if (target.classList.contains('docs-example')) anchor.classList.add('docs-toc__link--nested');
    links.set(target, anchor);
    list.append(element('li', '', undefined, anchor));
  }

  const nav = element('nav', 'docs-toc', undefined,
    element('h2', 'docs-toc__title', 'On this page'), list);
  nav.setAttribute('aria-label', 'On this page');
  rail.append(nav);

  let frame = 0;
  const spy = () => {
    frame = 0;
    // The section whose top has most recently passed under the sticky header is the one being
    // read; before any has, the first stays marked. A shallow viewport-relative reading line
    // tolerates live demos and source hints expanding above a freshly routed anchor.
    const readingLine = Math.max(140, Math.min(240, window.innerHeight * 0.25));
    let current = targets[0];
    for (const target of targets) {
      if (target.getBoundingClientRect().top <= readingLine) current = target;
    }
    for (const [target, anchor] of links) {
      anchor.classList.toggle('docs-toc__link--current', target === current);
    }
  };
  const onScroll = () => {
    if (!frame) frame = requestAnimationFrame(spy);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  pageCleanups.push(() => {
    window.removeEventListener('scroll', onScroll);
    if (frame) cancelAnimationFrame(frame);
  });
  spy();
}

/**
 * A page section: an anchored heading the rail can link to, plus a self-link on the heading so a
 * reader can hand someone a URL that lands on this exact example.
 * @param {string} id
 * @param {string} title
 * @param {{className?: string, href?: string, headingLevel?: 2|3}} [options]
 * @returns {HTMLElement}
 */
function docsSection(id, title, options = {}) {
  const section = element('section', `docs-section ${options.className ?? ''}`.trim());
  section.id = `section-${id}`;
  section.dataset.title = title;

  const heading = element(options.headingLevel === 3 ? 'h3' : 'h2', 'docs-section__title');
  if (options.href) {
    const anchor = element('a', 'docs-section__anchor', title);
    anchor.href = options.href;
    heading.append(anchor);
  } else {
    heading.textContent = title;
  }
  section.append(heading);
  return section;
}

/* ------------------------------------------------------------------- overview -- */

/**
 * Builds the components overview: one section per group, in sidebar order, and in it a card per
 * entry that draws its pictogram, names it, says in a line what it is, and links to its page. It is read from the
 * registry, so a demo module registered in `COMPONENT_IDS` appears here without further work.
 * @param {object} entry The overview's registry entry.
 * @returns {HTMLElement[]}
 */
function overviewPage(entry) {
  const section = sections.find((item) => item.id === entry.section);
  const groups = [...(section?.groups ?? [])];
  const total = groups.reduce((count, [, items]) => count + items.length, 0);

  const header = element('header', 'docs-header');
  header.append(
    element('h1', 'docs-title', entry.heading),
    element('p', 'docs-blurb', entry.blurb),
    element('p', 'docs-overview__count', `${total} pages in ${groups.length} groups.`)
  );

  const nodes = [header];
  for (const [group, items] of groups) {
    const block = docsSection(slug(group), group, { className: 'docs-overview' });
    const heading = block.querySelector('.docs-section__title');
    heading.prepend(icon(NAVIGATION_ICONS[group] ?? NAVIGATION_ICON_FALLBACK, { size: 20, class: 'docs-overview__glyph' }));
    heading.append(element('span', 'docs-overview__tally', String(items.length)));

    const list = element('ul', 'docs-overview__grid');
    for (const item of items) {
      const copy = element('span', 'docs-overview__copy', undefined,
        element('span', 'docs-overview__name', item.title));
      const lede = overviewLede(item);
      if (lede) copy.append(element('span', 'docs-overview__lede', lede));
      const card = element('a', 'docs-overview__card', undefined,
        element('span', 'docs-overview__figure', undefined, componentGlyph(item.id)), copy);
      card.href = `#${item.section}/${item.id}`;
      list.append(element('li', 'docs-overview__cell', undefined, card));
    }
    block.append(list);
    nodes.push(block);
  }
  return nodes;
}

/**
 * One line saying what a page is about: the first sentence of its demo module's blurb, or of the
 * paragraph its reference section opens with.
 * @param {object} entry A component's registry entry.
 * @returns {string}
 */
function overviewLede(entry) {
  const prose = entry.blurb
    || splitReference(entry.id).summary.map((node) => node.textContent ?? '').join(' ');
  // A sentence ends at a full stop followed by a space and a capital, which leaves `Select.country()`
  // and `e.g. this` in one piece.
  const sentence = /^[\s\S]*?[.!?](?=\s+\p{Lu}|\s*$)/u.exec(prose.replace(/\s+/g, ' ').trim());
  return (sentence?.[0] ?? prose).trim() || OVERVIEW_LEDES[entry.id] || '';
}

/* --------------------------------------------------------------------- guides -- */

/**
 * Builds a guide page from its template, upgrading `<pre data-code="path">` blocks and giving each
 * `<h2>` an anchor so the rail can index the prose the same way it indexes examples.
 * @param {object} entry
 * @returns {HTMLElement[]}
 */
function guidePage(entry) {
  const header = element('header', 'docs-header');
  header.append(element('h1', 'docs-title', entry.title));
  if (entry.blurb) header.append(element('p', 'docs-blurb', entry.blurb));

  const body = element('div', 'docs-guide');
  body.append(entry.template.content.cloneNode(true));
  for (const pre of body.querySelectorAll('pre[data-code]')) {
    pre.replaceWith(codeBlock(pre.textContent.replace(/^\n|\s+$/g, ''), pre.dataset.code));
  }
  for (const frame of body.querySelectorAll('iframe[data-guide-example]')) {
    mountGuideFrame(frame);
  }

  // Each `<h2>` and the content up to the next one becomes a section, so the guide gets the same
  // rail as a component page without the guides being authored any differently.
  const nodes = [];
  let current = null;
  for (const node of [...body.childNodes]) {
    if (node.nodeName === 'H2') {
      current = docsSection(slug(node.textContent), node.textContent, { className: 'docs-guide' });
      nodes.push(current);
      continue;
    }
    if (current) current.append(node);
    else header.append(node);
  }
  return nodes.length ? [header, ...nodes] : [header, body];
}

/**
 * Embeds a runnable guide example with its own module state, matching the guide's theme and
 * source revision. Removing the page tears down the frame and both parent-owned observers.
 * @param {HTMLIFrameElement} frame Authored example frame.
 * @returns {void}
 */
function mountGuideFrame(frame) {
  const controller = new AbortController();
  const attributes = ['data-zx-theme', 'data-zx-preset'];
  const syncTheme = () => {
    const root = frame.contentDocument?.documentElement;
    if (!root) return;
    for (const name of attributes) {
      const value = document.documentElement.getAttribute(name);
      if (value === null) root.removeAttribute(name);
      else root.setAttribute(name, value);
    }
  };
  const resize = new ResizeObserver(() => {
    const body = frame.contentDocument?.body;
    if (body && frame.isConnected) {
      const border = frame.offsetHeight - frame.clientHeight;
      frame.style.height = `${Math.ceil(body.getBoundingClientRect().height) + border}px`;
    }
  });
  const theme = new MutationObserver(syncTheme);
  theme.observe(document.documentElement, { attributes: true, attributeFilter: attributes });
  frame.addEventListener('load', () => {
    syncTheme();
    resize.disconnect();
    if (frame.contentDocument?.body) resize.observe(frame.contentDocument.body);
  }, { signal: controller.signal });
  frame.src = moduleUrl(frame.getAttribute('src'));

  const wrapper = element('div', 'docs-example');
  frame.replaceWith(wrapper);
  wrapper.append(frame);
  const paths = (frame.dataset.exampleSources ?? '').split(/\s+/).filter(Boolean);
  if (paths.length) {
    const disclosure = codeDisclosure('// Loading example source…');
    wrapper.append(disclosure);
    void Promise.all(paths.map(async (source) => ({
      name: source.split('/').pop(), code: await fetchSource({ source })
    }))).then((files) => {
      if (controller.signal.aborted) return;
      if (files.length === 1) disclosure.setCode(files[0].code);
      else disclosure.setFiles(files);
    });
  }
  pageCleanups.push(() => {
    controller.abort();
    resize.disconnect();
    theme.disconnect();
    frame.remove();
  });
}

/* ---------------------------------------------------------------- markdown -- */

/**
 * Markdown → DOM for the reference blocks. It covers what `docs/llms.md` actually uses — ATX
 * headings, paragraphs, nested bullet lists with continuation lines, fenced code, and inline
 * code/bold/links — and builds nodes rather than a markup string, so fenced blocks get the same
 * highlighting and copy button as a source view and nothing is ever assigned as HTML.
 * @param {string} md
 * @returns {DocumentFragment}
 */
function renderMarkdown(md) {
  const fragment = document.createDocumentFragment();
  const lines = md.replace(/\r\n?/g, '\n').trim().split('\n');
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) {
      index += 1;
      continue;
    }

    const fence = line.match(/^\s*```(\w*)\s*$/);
    if (fence) {
      const body = [];
      index += 1;
      while (index < lines.length && !/^\s*```\s*$/.test(lines[index])) {
        body.push(lines[index]);
        index += 1;
      }
      index += 1;
      fragment.append(codeBlock(body.join('\n'), fence[1] || 'js'));
      continue;
    }

    const heading = line.match(/^(#{2,5})\s+(.*)$/);
    if (heading) {
      // The page already carries the component name as its title, so the section's own `###` is
      // the top heading here and `####` its subsections.
      const node = document.createElement(`h${Math.min(5, Math.max(3, heading[1].length))}`);
      node.append(renderInline(heading[2]));
      fragment.append(node);
      index += 1;
      continue;
    }

    if (BULLET.test(line)) {
      const [list, next] = renderList(lines, index);
      fragment.append(list);
      index = next;
      continue;
    }

    const paragraph = [];
    while (index < lines.length && lines[index].trim()
      && !BULLET.test(lines[index]) && !/^(#{2,5})\s/.test(lines[index])
      && !/^\s*```/.test(lines[index])) {
      paragraph.push(lines[index].trim());
      index += 1;
    }
    const node = document.createElement('p');
    node.append(renderInline(paragraph.join(' ')));
    fragment.append(node);
  }
  return fragment;
}

/**
 * Consumes one bullet list, including deeper-indented sublists and wrapped continuation lines.
 * @param {string[]} lines All lines of the block.
 * @param {number} start Index of the list's first bullet.
 * @returns {[HTMLUListElement, number]} The list and the index of the first line after it.
 */
function renderList(lines, start) {
  const root = document.createElement('ul');
  const stack = [{ indent: BULLET.exec(lines[start])[1].length, list: root }];
  let index = start;

  while (index < lines.length) {
    const bullet = BULLET.exec(lines[index]);
    if (!bullet) break;

    // Take the bullet's own text together with every continuation line before rendering any of
    // it. Rendering line by line would cut an inline code span that wraps — `columns: [{ … }]` in
    // the Table reference spans four lines — leaving its backticks unpaired and printed as text.
    const parts = [bullet[2]];
    let next = index + 1;
    while (next < lines.length && lines[next].trim()
      && /^\s/.test(lines[next]) && !BULLET.test(lines[next])) {
      parts.push(lines[next].trim());
      next += 1;
    }

    const indent = bullet[1].length;
    while (stack.length > 1 && indent < stack.at(-1).indent) stack.pop();
    if (indent > stack.at(-1).indent) {
      const nested = document.createElement('ul');
      (stack.at(-1).list.lastElementChild ?? stack.at(-1).list).append(nested);
      stack.push({ indent, list: nested });
    }

    const item = document.createElement('li');
    item.append(renderInline(parts.join(' ')));
    trimLabelSeparator(item);
    stack.at(-1).list.append(item);
    index = next;
  }
  return [root, index];
}

/**
 * Drops the dash between a `**Label** — detail` lead-in and its text. The label is styled as a
 * heading above the detail, where a dangling dash would read as a stray character.
 * @param {HTMLLIElement} item
 * @returns {void}
 */
function trimLabelSeparator(item) {
  const label = item.firstChild;
  const rest = label?.nextSibling;
  if (label?.nodeName !== 'STRONG' || rest?.nodeType !== Node.TEXT_NODE) return;
  rest.textContent = rest.textContent.replace(/^\s*[—–-]\s*/, '');
}

/**
 * Renders inline markdown — `code`, **bold**, and links — as text and element nodes.
 * @param {string} value
 * @returns {DocumentFragment}
 */
function renderInline(value) {
  const fragment = document.createDocumentFragment();
  let last = 0;
  for (const match of value.matchAll(/`([^`]+)`|\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)]+)\)/g)) {
    if (match.index > last) fragment.append(text(value.slice(last, match.index)));
    if (match[1] !== undefined) {
      const code = document.createElement('code');
      code.textContent = match[1];
      fragment.append(code);
    } else if (match[2] !== undefined) {
      // Bold and link text are rendered rather than assigned: the reference regularly puts a code
      // span inside them — `**`button(options)`**` — and the backticks would otherwise be printed.
      const strong = document.createElement('strong');
      strong.append(renderInline(match[2]));
      fragment.append(strong);
    } else {
      const href = safeHref(match[4]);
      const anchor = link(href, '', /^https?:/i.test(href) ? { target: '_blank' } : {});
      anchor.append(renderInline(match[3]));
      fragment.append(anchor);
    }
    last = match.index + match[0].length;
  }
  fragment.append(text(value.slice(last)));
  return fragment;
}

/**
 * Keeps a markdown link on a navigable scheme, so a stray `javascript:` in the source cannot
 * become a live link.
 * @param {string} href
 * @returns {string}
 */
function safeHref(href) {
  return /^(https?:|mailto:|#|[./])/i.test(href.trim()) ? href.trim() : '#';
}

/* ----------------------------------------------------------------- DOM helpers -- */

/**
 * @param {string} tag
 * @param {string} className
 * @param {string} [textContent]
 * @param {...Node} children
 * @returns {HTMLElement}
 */
function element(tag, className, textContent, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (textContent !== undefined) node.textContent = textContent;
  if (children.length) node.append(...children);
  return node;
}

/** @param {string} value @returns {Text} */
function text(value) {
  return document.createTextNode(value);
}

/** @param {string} href @param {string} label @param {{target?: string}} [options] @returns {HTMLAnchorElement} */
function link(href, label, options = {}) {
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.textContent = label;
  if (options.target) {
    anchor.target = options.target;
    anchor.rel = 'noopener';
  }
  return anchor;
}

/** @param {string} value @returns {string} */
function slug(value) {
  return (value ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** @param {string} value @returns {string} */
function escapeHtml(value) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
