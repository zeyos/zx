import assert from 'node:assert/strict';
import test from 'node:test';

import { filterNavTree, markText, navTree, queryWords } from '../../src/components/app-sidebar/nav-filter.js';

/*
 * What AppSidebar's navigation browser shows for a query: matching destinations with the folders
 * above them, those folders open, and the matched text marked.
 */

const ITEMS = [
  { id: 'recent', label: 'Recent', badge: 3 },
  { section: true, id: 'folders', label: 'Folders', children: [
    { id: 'clients', label: 'Clients', children: [
      { id: 'northwind', label: 'Northwind GmbH', children: [
        { id: 'contract', label: 'Framework contract' },
        { id: 'offers', label: 'Offers', children: [
          { id: 'offer-114', label: 'Offer 2026-114' },
          { id: 'renewal', label: 'Workspace renewal' }
        ] }
      ] },
      { id: 'zurich', label: 'Zürich Café AG', children: [
        { id: 'brief', label: 'Project brief', disabled: true }
      ] }
    ] },
    { id: 'templates', label: 'Templates', children: [
      { id: 'tpl-offer', label: 'Offer template' }
    ] }
  ] }
];

const tree = navTree(ITEMS);

/** @param {any[]} nodes @returns {any[]} The kept tree as ids, folders as [id, children]. */
const shape = (nodes) => nodes.map((node) => (node.children ? [node.id, shape(node.children)] : node.id));

test('the tree opens sections up and keeps each item for its look', () => {
  assert.deepEqual(shape(tree), ['recent', ['clients', [['northwind', ['contract', ['offers', ['offer-114', 'renewal']]]],
    ['zurich', ['brief']]]], ['templates', ['tpl-offer']]]);
  assert.equal(tree[0].badge, 3);
  assert.equal(tree[0].item, ITEMS[0], 'the node does not carry its item');
  const brief = tree[1].children[1].children[0];
  assert.equal(brief.disabled, true);
  assert.deepEqual(navTree(/** @type {any} */ (null)), []);
});

test('an empty query keeps the whole tree and opens nothing', () => {
  for (const query of ['', '   ']) {
    const result = filterNavTree(tree, query);
    assert.equal(result.items, tree);
    assert.deepEqual([result.open, result.count, result.words], [[], 0, []]);
  }
});

test('a word finds a destination at any depth, with the folders above it open', () => {
  const result = filterNavTree(tree, '114');
  assert.deepEqual(shape(result.items), [['clients', [['northwind', [['offers', ['offer-114']]]]]]]);
  assert.deepEqual(result.open, ['offers', 'northwind', 'clients']);
  assert.equal(result.count, 1);
});

test('words match across the label and the folders above, ignoring case and diacritics', () => {
  assert.deepEqual(shape(filterNavTree(tree, 'NORTHWIND offer').items),
    [['clients', [['northwind', [['offers', ['offer-114', 'renewal']]]]]]],
    'every word may sit in the label or a folder above it');
  assert.deepEqual(shape(filterNavTree(tree, 'zurich cafe').items), [['clients', [['zurich', ['brief']]]]]);
  assert.equal(filterNavTree(tree, 'offer template').count, 1);
  assert.deepEqual(filterNavTree(tree, 'nothing here').items, []);
});

test('a folder whose name matches shows everything inside it', () => {
  const result = filterNavTree(tree, 'clients');
  assert.deepEqual(shape(result.items), shape([tree[1]]));
  assert.equal(result.count, 4);
  assert.deepEqual(new Set(result.open), new Set(['clients', 'northwind', 'offers', 'zurich']));
});

test('a query outside the scope it was given does not match the scope\'s own name', () => {
  // A section's search filters the section's children; the section label is not on the path.
  const offers = navTree(ITEMS[1].children[0].children[0].children);
  assert.equal(filterNavTree(offers, 'northwind').count, 0);
});

test('the query is split into folded words', () => {
  assert.deepEqual(queryWords('  Zürich   CAFÉ '), ['zurich', 'cafe']);
});

test('marked text cuts a label into matched and unmatched runs, in the original spelling', () => {
  assert.deepEqual(markText('Offer 2026-114', ['offer']), [{ text: 'Offer', match: true }, { text: ' 2026-114', match: false }]);
  assert.deepEqual(markText('Zürich Café AG', queryWords('zur fe')),
    [{ text: 'Zür', match: true }, { text: 'ich Ca', match: false }, { text: 'fé', match: true }, { text: ' AG', match: false }]);
  assert.deepEqual(markText('banana', ['an']), [{ text: 'b', match: false }, { text: 'anan', match: true }, { text: 'a', match: false }],
    'adjacent occurrences did not merge');
  assert.deepEqual(markText('Templates', []), [{ text: 'Templates', match: false }]);
  assert.deepEqual(markText('', ['a']), []);
});

test('a folder that is somewhere to go is a result when its words match, and context when only its content does', () => {
  const folders = navTree([
    { id: 'clients', label: 'Clients', destination: true, children: [
      { id: 'northwind', label: 'Northwind', destination: true, children: [{ id: 'offer', label: 'Offer' }] },
      { id: 'contoso', label: 'Contoso', children: [{ id: 'brief', label: 'Brief' }] }
    ] }
  ]);
  const byName = filterNavTree(folders, 'northwind');
  assert.equal(byName.count, 2, 'the folder and what it holds');
  const [clients] = byName.items;
  assert.equal(clients.context, true, 'a folder kept for what it holds is not marked');
  assert.deepEqual(clients.children.map((node) => [node.id, node.context]), [['northwind', false]]);
  // A plain folder that matches is no result of its own: what it holds is.
  assert.equal(filterNavTree(folders, 'contoso').count, 1);
  assert.equal(filterNavTree(folders, 'offer').count, 1);
  assert.equal(filterNavTree(folders, 'clients').count, 4);
});

test('keywords find an item, and a folder\'s what it holds, without being shown or marked', () => {
  const words = navTree([
    { id: 'people', label: 'Team', keywords: ['Staff', 'Mitarbeiter'], children: [
      { id: 'leave', label: 'Absence', keywords: 'Urlaub holidays' }, { id: 'payroll', label: 'Payroll' }
    ] }
  ]);
  assert.deepEqual(shape(filterNavTree(words, 'urlaub').items), [['people', ['leave']]]);
  assert.deepEqual(shape(filterNavTree(words, 'staff').items), [['people', ['leave', 'payroll']]]);
  assert.deepEqual(shape(filterNavTree(words, 'mitarbeiter holidays').items), [['people', ['leave']]]);
  assert.equal(markText('Absence', queryWords('urlaub')).some((part) => part.match), false);
});
