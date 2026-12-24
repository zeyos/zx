import assert from 'node:assert/strict';
import test from 'node:test';

import { isFolderDestination, isNavDestination, normalizeAppItems, pressedState } from '../../src/internal/app-rail.js';

test('application navigation normalization is recursive and does not mutate input', () => {
  const input = [{ id: 1, label: 42, children: [{ id: 2, label: 'Child' }] }];
  const normalized = normalizeAppItems(input);
  assert.equal(normalized[0].label, '42');
  assert.equal(normalized[0].children[0].label, 'Child');
  normalized[0].children.push({ id: 3, label: 'New' });
  assert.equal(input[0].children.length, 1);
});

test('application navigation drops malformed entries', () => {
  assert.deepEqual(normalizeAppItems([null, {}, { id: 'x' }, { label: 'No id' }]), []);
});

test('application navigation disables unsafe destinations but preserves explicit safe actions', () => {
  const invoke = () => {};
  const [unsafe, action, safe, branch] = normalizeAppItems([
    { id: 'unsafe', label: 'Unsafe', href: 'java\nscript:alert(1)' },
    { id: 'action', label: 'Action', href: 'data:text/html,unsafe', invoke },
    { id: 'safe', label: 'Safe', href: '#safe' },
    { id: 'branch', label: 'Branch', href: 'javascript:void 0', children: [
      { id: 'child', label: 'Child', href: '#child' }
    ] }
  ]);
  assert.equal(unsafe.href, undefined);
  assert.equal(unsafe.disabled, true);
  assert.equal(action.href, undefined);
  assert.equal(action.disabled, undefined);
  assert.equal(action.invoke, invoke);
  assert.equal(safe.href, '#safe');
  assert.equal(branch.href, undefined);
  assert.equal(branch.disabled, undefined);
  assert.equal(branch.children[0].href, '#child');
});

test('a folder is somewhere to go only when it says so and has somewhere to lead', () => {
  const child = { id: 'child', label: 'Child' };
  const [flagged, plain, unsafe, invoking, leaf, section] = normalizeAppItems([
    { id: 'flagged', label: 'Flagged', destination: true, children: [child] },
    { id: 'plain', label: 'Plain', href: '#plain', children: [child] },
    { id: 'unsafe', label: 'Unsafe', destination: true, href: 'javascript:alert(1)', children: [child] },
    { id: 'invoking', label: 'Invoking', destination: true, href: 'javascript:alert(1)', invoke: () => {}, children: [child] },
    { id: 'leaf', label: 'Leaf', destination: true },
    { section: true, id: 'section', label: 'Section', destination: true, children: [child] }
  ]);
  assert.deepEqual([flagged, plain, unsafe, invoking, leaf, section].map((item) => [isFolderDestination(item), isNavDestination(item)]), [
    [true, true], [false, false], [false, false], [true, true], [false, true], [false, false]
  ]);
  assert.equal(Boolean(unsafe.disabled), false, 'the folder still opens');
});

test('only a row that goes nowhere and opens nothing is a toggle', () => {
  const child = { id: 'child', label: 'Child' };
  const states = normalizeAppItems([
    { id: 'on', label: 'On', pressed: true }, { id: 'off', label: 'Off', pressed: false },
    { id: 'plain', label: 'Plain' }, { id: 'link', label: 'Link', href: '#link', pressed: true },
    { id: 'folder', label: 'Folder', pressed: true, children: [child] },
    { id: 'goes', label: 'Goes', pressed: true, destination: true, children: [child] },
    { section: true, label: 'Section', pressed: true, children: [child] }
  ]).map(pressedState);
  assert.deepEqual(states, ['true', 'false', null, null, null, 'true', null]);
});
