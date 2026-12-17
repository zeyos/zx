import assert from 'node:assert/strict';
import test from 'node:test';

import { sameValue } from '../../src/internal/collections.js';

test('scalars are the same value as with Object.is', () => {
  assert.equal(sameValue(7, 7), true);
  assert.equal(sameValue(NaN, NaN), true);
  assert.equal(sameValue(7, '7'), false);
  assert.equal(sameValue(null, undefined), false);
  assert.equal(sameValue(0, false), false);
});

test('plain objects and arrays are compared by content, whatever the order of their keys', () => {
  assert.equal(sameValue({ $me: true }, { $me: true }), true);
  assert.equal(sameValue({ a: 1, b: [2, { c: 3 }] }, { b: [2, { c: 3 }], a: 1 }), true);
  assert.equal(sameValue({ $me: true }, { $me: true, team: 4 }), false);
  assert.equal(sameValue({ a: undefined }, { b: undefined }), false);
  assert.equal(sameValue([1, 2], [2, 1]), false);
  assert.equal(sameValue([1], { 0: 1 }), false);
  assert.equal(sameValue({}, null), false);
});

test('any other object is only itself', () => {
  const date = new Date(0);
  assert.equal(sameValue(date, date), true);
  assert.equal(sameValue(date, new Date(0)), false);
  assert.equal(sameValue(new Map(), new Map()), false);
});
