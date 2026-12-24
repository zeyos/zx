import assert from 'node:assert/strict';
import test from 'node:test';

import { appNavLauncherItems } from '../../src/components/app-sidebar/nav-launcher-items.js';

/*
 * The navigation tree as Launcher items: folders as pages to browse while the field is empty, and
 * every destination below a level, with its folder path, while it holds a query.
 */

const tree = [
  { id: 'home', label: 'Home', icon: 'home' },
  { section: true, label: 'Lists', children: [
    { id: 'sales', label: 'Sales', icon: 'folder', children: [
      { id: 'enterprise', label: 'Enterprise pipeline', badge: 4 },
      { id: 'emea', label: 'EMEA', children: [
        { id: 'dach', label: 'DACH renewals' }
      ] }
    ] },
    { id: 'partners', label: 'Partnerships', disabled: true }
  ] },
  { id: 'archive', label: 'Archive', children: [
    { id: 'old', label: 'Old pipeline', icon: () => null }
  ] }
];

/** @param {any[]} items @param {'empty'|'query'} when */
const shown = (items, when) => items.filter((item) => item.when === when);

test('while the field is empty a level shows its folders as pages and its destinations', () => {
  const items = appNavLauncherItems(tree);
  assert.deepEqual(shown(items, 'empty').map((item) => [item.id, item.group ?? null, Boolean(item.items)]), [
    ['home', null, false], ['sales', 'Lists', true], ['partners', 'Lists', false], ['archive', null, true]
  ]);
  const sales = items.find((item) => item.id === 'sales');
  assert.equal(sales.icon, 'folder');
  // A page browses its own level and searches its own subtree.
  assert.deepEqual(shown(sales.items, 'empty').map((item) => item.id), ['enterprise', 'emea']);
  assert.deepEqual(shown(sales.items, 'query').map((item) => [item.id, item.description ?? null]),
    [['enterprise', null], ['dach', 'EMEA']]);
  const emea = sales.items.find((item) => item.id === 'emea');
  assert.deepEqual(shown(emea.items, 'empty').map((item) => item.id), ['dach']);
  // Launcher sorts ties by label; the menu's order travels as itemOrder.
  assert.deepEqual(shown(items, 'empty').map((item) => item.itemOrder), [0, 1, 2, 3]);
  assert.deepEqual(shown(items, 'query').map((item) => item.itemOrder), [0, 1, 2, 3, 4]);
});

test('while it holds a query every destination below shows once, with its path and group', () => {
  const items = shown(appNavLauncherItems(tree), 'query');
  assert.deepEqual(items.map((item) => [item.id, item.description ?? null, item.group ?? null]), [
    ['home', null, null],
    ['enterprise', 'Sales', 'Lists'],
    ['dach', 'Sales › EMEA', 'Lists'],
    ['partners', null, 'Lists'],
    ['old', 'Archive', 'Archive']
  ]);
  // The path is search text too, so a folder's name finds what it holds.
  assert.deepEqual(items.find((item) => item.id === 'dach').keywords, ['Sales', 'EMEA']);
  // Folders are never results: the menu opens them rather than going there.
  assert.ok(!items.some((item) => ['sales', 'emea', 'archive'].includes(item.id)));
});

test('entries carry the destination id as value, its look, and the current mark', () => {
  const items = appNavLauncherItems(tree, { active: 'dach', separator: ' / ' });
  const dach = shown(items, 'query').find((item) => item.id === 'dach');
  assert.equal(dach.value, 'dach');
  assert.equal(dach.current, true);
  assert.equal(dach.description, 'Sales / EMEA');
  const enterprise = shown(items, 'query').find((item) => item.id === 'enterprise');
  assert.equal(enterprise.badge, 4);
  assert.equal(enterprise.current, undefined);
  assert.equal(shown(items, 'empty').find((item) => item.id === 'partners').disabled, true);
  // Only icon names travel; a factory belongs to the menu, and links and callbacks stay there.
  const old = shown(items, 'query').find((item) => item.id === 'old');
  assert.equal(old.icon, undefined);
  for (const item of items) {
    assert.equal(item.href, undefined);
    assert.equal(item.invoke, undefined);
  }
  // Ids are unique among the items shown at one time.
  for (const when of ['empty', 'query']) {
    const ids = shown(items, when).map((item) => String(item.id));
    assert.equal(new Set(ids).size, ids.length, `duplicate ids while the field is ${when}`);
  }
});

test('an empty or missing tree gives no items, and a number id matches its active string', () => {
  assert.deepEqual(appNavLauncherItems([]), []);
  assert.deepEqual(appNavLauncherItems(/** @type {any} */ (null)), []);
  const items = appNavLauncherItems([{ id: 7, label: 'Seven' }], { active: '7' });
  assert.equal(items[0].current, true);
  assert.equal(items[0].value, 7);
});

test('a folder that is somewhere to go opens its page with itself, and a query finds it', () => {
  const items = appNavLauncherItems([
    { id: 'clients', label: 'Clients', icon: 'folder', destination: true, href: '#clients', children: [
      { id: 'northwind', label: 'Northwind', destination: true, children: [{ id: 'offer', label: 'Offer' }] }
    ] }
  ], { active: 'clients' });
  const [page] = shown(items, 'empty');
  assert.equal(page.id, 'clients');
  assert.deepEqual(shown(page.items, 'empty').map((item) => [item.id, Boolean(item.items), item.current ?? false]), [
    ['clients', false, true], ['northwind', true, false]
  ]);
  assert.deepEqual(shown(items, 'query').map((item) => [item.id, item.description ?? null]), [
    ['clients', null], ['northwind', 'Clients'], ['offer', 'Clients › Northwind']
  ]);
  // On the folder's own page a query finds the folder as well.
  assert.deepEqual(shown(page.items, 'query').map((item) => item.id), ['clients', 'northwind', 'offer']);
  const ids = page.items.map((item) => `${item.when}:${item.id}`);
  assert.equal(new Set(ids).size, ids.length);
});

test('keywords are passed on, a folder\'s to what it holds, and stay out of the description', () => {
  const items = shown(appNavLauncherItems([
    { id: 'people', label: 'Team', keywords: ['Staff'], children: [{ id: 'leave', label: 'Absence', keywords: 'Holidays' }] },
    { id: 'plain', label: 'Plain' }
  ]), 'query');
  assert.deepEqual(items.map((item) => [item.id, item.keywords ?? null, item.description ?? null]), [
    ['leave', ['Team', 'Staff', 'Holidays'], 'Team'], ['plain', null, null]
  ]);
});
