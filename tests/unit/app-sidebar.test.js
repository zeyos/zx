import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { AppSidebar } from '../../src/components/app-sidebar/app-sidebar.js';
import { normalizeAppItems } from '../../src/internal/app-rail.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

/**
 * `getItems()` reads nothing but the normalized items, so a prototype probe exercises it without a
 * DOM.
 * @param {unknown[]} items Items as an application passes them.
 * @returns {AppSidebar}
 */
function sidebar(items) {
  const probe = Object.create(AppSidebar.prototype);
  probe._items = normalizeAppItems(items);
  return probe;
}

test('getItems() leaves leaves without the empty children normalization gives them', () => {
  const input = [
    { id: 'home', label: 'Home', href: '#home' },
    {
      id: 'sales', label: 'Sales', children: [
        { id: 'leads', label: 'Leads', href: '#leads' },
        { id: 'deals', label: 'Deals', children: [{ id: 'won', label: 'Won', href: '#won' }] }
      ]
    },
    { id: 'empty', label: 'Empty', href: '#empty', children: [] }
  ];
  const items = sidebar(input).getItems();

  assert.equal(Object.hasOwn(items[0], 'children'), false, 'a leaf has no children property');
  assert.equal(Object.hasOwn(items[2], 'children'), false, 'an empty list is dropped too');
  assert.equal(items[1].children.length, 2);
  assert.equal(Object.hasOwn(items[1].children[0], 'children'), false, 'nested leaves as well');
  assert.equal(items[1].children[1].children[0].id, 'won', 'branches keep their descendants');
});

test('getItems() returns copies the caller can change without touching the sidebar', () => {
  const probe = sidebar([{ id: 'sales', label: 'Sales', children: [{ id: 'leads', label: 'Leads' }] }]);
  const first = probe.getItems();
  first[0].label = 'Changed';
  first[0].children[0].label = 'Changed';
  first[0].children.push({ id: 'extra', label: 'Extra' });
  const second = probe.getItems();
  assert.equal(second[0].label, 'Sales');
  assert.equal(second[0].children[0].label, 'Leads');
  assert.equal(second[0].children.length, 1);
});

test('collapsible: false hides the minimise button over the icon-button display rule', () => {
  const css = read('../../src/components/app-sidebar/app-sidebar.css');
  // `.zx-scope .zx-icon-btn` sets a display, so a single-class [hidden] rule would lose to it.
  assert.match(css, /\.zx-app-sidebar \.zx-app-sidebar__collapse\[hidden\] \{ display: none; \}/);
});

test('a sidebar that creates its own root adds no landmark around its navigation', () => {
  const source = read('../../src/components/app-sidebar/app-sidebar.js');
  assert.match(source, /this\.el \?\? h\('div'\)/);
  assert.doesNotMatch(source, /h\('aside'/, 'an <aside> root is an unnamed complementary landmark');
});

/**
 * The folded-section state reads the normalized items alone, so the same kind of probe carries it:
 * no tree is mounted, and every call is silent.
 * @param {unknown[]} items Items as an application passes them.
 * @returns {AppSidebar}
 */
function sections(items, { modules = false } = {}) {
  const probe = sidebar(items);
  probe.refs = {};
  probe._modules = modules;
  probe._expanded = new Set();
  probe._closedSections = new Set();
  probe._sections = new Map();
  probe._reconcileSections();
  return probe;
}

const FOLDING = [
  { id: 'home', label: 'Home' },
  { section: true, id: 'records', label: 'Records', collapsible: true, children: [{ id: 'people', label: 'People' }] },
  { section: true, id: 'lists', label: 'Lists', collapsible: true, collapsed: true, children: [{ id: 'renewals', label: 'Renewals' }] },
  { section: true, id: 'plain', label: 'Plain', collapsed: true, children: [{ id: 'notes', label: 'Notes' }] },
  { section: true, id: 'empty', label: 'Empty', collapsible: true, collapsed: true }
];

test('a collapsible section starts as its collapsed says; a plain or empty one never folds', () => {
  const probe = sections(FOLDING);
  assert.deepEqual(probe.getCollapsedSections(), ['lists']);
  probe.toggleSection('plain', { silent: true }).toggleSection('empty', { silent: true })
    .toggleSection('home', { silent: true }).toggleSection('missing', { silent: true });
  assert.deepEqual(probe.getCollapsedSections(), ['lists'], 'only a collapsible section with rows toggles');
});

test('toggleSection() and setCollapsedSections() report the closed sections in navigation order', () => {
  const probe = sections(FOLDING);
  probe.toggleSection('records', { silent: true });
  assert.deepEqual(probe.getCollapsedSections(), ['records', 'lists']);
  probe.toggleSection('lists', { silent: true });
  assert.deepEqual(probe.getCollapsedSections(), ['records']);
  probe.setCollapsedSections(['lists', 'records', 'plain', 'nowhere'], { silent: true });
  assert.deepEqual(probe.getCollapsedSections(), ['records', 'lists'], 'ids that are no collapsible section are dropped');
  probe.setCollapsedSections([], { silent: true });
  assert.deepEqual(probe.getCollapsedSections(), []);
});

test('setItems() keeps a section as it was left, and gives a new one its collapsed', () => {
  const probe = sections(FOLDING);
  probe._rail = null;
  probe.toggleSection('lists', { silent: true }).toggleSection('records', { silent: true });
  probe.setItems([
    ...FOLDING.slice(0, 3),
    { section: true, id: 'archive', label: 'Archive', collapsible: true, collapsed: true, children: [{ id: 'old', label: 'Old' }] }
  ]);
  assert.deepEqual(probe.getCollapsedSections(), ['records', 'archive'],
    'lists stays open though its item says collapsed; archive is new');
  probe.setItems(FOLDING.slice(0, 2));
  probe.setItems(FOLDING);
  assert.deepEqual(probe.getCollapsedSections(), ['records', 'lists'], 'a section that went away starts over');
});

test('reveal() opens the closed sections above an item', () => {
  const probe = sections([
    { section: true, id: 'outer', label: 'Outer', collapsible: true, collapsed: true, children: [
      { id: 'folder', label: 'Folder', children: [
        { section: true, id: 'inner', label: 'Inner', collapsible: true, collapsed: true, children: [{ id: 'leaf', label: 'Leaf' }] }
      ] }
    ] },
    { section: true, id: 'other', label: 'Other', collapsible: true, collapsed: true, children: [{ id: 'far', label: 'Far' }] }
  ]);
  probe.reveal('leaf', { silent: true });
  assert.deepEqual(probe.getCollapsedSections(), ['other']);
  assert.deepEqual(probe.getExpanded(), ['folder']);
});

test('sections written without an id in two menus are two sections', () => {
  const menu = (id) => ({ id, label: id, children: [
    { section: true, label: 'Lists', collapsible: true, children: [{ id: `${id}-list`, label: 'List' }] }
  ] });
  const items = normalizeAppItems([menu('crm'), menu('mail'), { section: true, label: 'Lists', children: [] }]);
  assert.equal(items[0].children[0].id, 'section:crm/0:Lists');
  assert.equal(items[1].children[0].id, 'section:mail/0:Lists');
  assert.equal(items[2].id, 'section:2:Lists', 'a top-level section keeps the plain spelling');

  const probe = sections([menu('crm'), menu('mail')], { modules: true });
  probe.toggleSection('section:crm/0:Lists', { silent: true });
  assert.deepEqual(probe.getCollapsedSections(), ['section:crm/0:Lists'], 'closing one menu\'s Lists leaves the other open');
});

test('a section that heads modules on the strip never folds; a section in a module\'s menu does', () => {
  const tree = [
    { section: true, id: 'sales', label: 'Sales', collapsible: true, collapsed: true, children: [
      { id: 'crm', label: 'CRM', children: [
        { section: true, id: 'records', label: 'Records', collapsible: true, collapsed: true, children: [{ id: 'people', label: 'People' }] }
      ] }
    ] }
  ];
  const probe = sections(tree, { modules: true });
  assert.deepEqual(probe.getCollapsedSections(), ['records']);
  probe.toggleSection('sales', { silent: true });
  probe.setCollapsedSections(['sales'], { silent: true });
  assert.deepEqual(probe.getCollapsedSections(), [], 'the strip heading is no collapsible section');
  // In the tree layout the same item is an ordinary section of the menu, and folds.
  assert.deepEqual(sections(tree).getCollapsedSections(), ['sales', 'records']);
});
