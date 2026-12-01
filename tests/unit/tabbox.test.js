import assert from 'node:assert/strict';
import test from 'node:test';

import { tabIndicator } from '../../src/components/tabbox/tabbox.js';

/*
 * Where Tabbox's sliding selection goes. The component measures layout offsets — counted from the
 * list's left padding edge in either direction, and fixed while the list scrolls — and the
 * indicator is positioned from the list's inline start, so a right-to-left list counts back from
 * the right edge.
 */

test('left to right, the indicator starts where the selected tab starts', () => {
  assert.deepEqual(tabIndicator({ offset: 0, size: 80 }, { size: 400, rtl: false }), { start: 0, size: 80 });
  assert.deepEqual(tabIndicator({ offset: 162, size: 96 }, { size: 400, rtl: false }), { start: 162, size: 96 });
});

test('right to left, it starts that far from the right edge', () => {
  // The first tab of a right-to-left row sits at the right edge.
  assert.deepEqual(tabIndicator({ offset: 320, size: 80 }, { size: 400, rtl: true }), { start: 0, size: 80 });
  assert.deepEqual(tabIndicator({ offset: 142, size: 96 }, { size: 400, rtl: true }), { start: 162, size: 96 });
});

test('a scrolled row keeps its numbers: offsets run past the visible box', () => {
  // A tab beyond the visible width, left to right; and one overflowing to the left, right to left.
  assert.deepEqual(tabIndicator({ offset: 620, size: 90 }, { size: 400, rtl: false }), { start: 620, size: 90 });
  assert.deepEqual(tabIndicator({ offset: -310, size: 90 }, { size: 400, rtl: true }), { start: 620, size: 90 });
});
