import assert from 'node:assert/strict';
import test from 'node:test';

import { positionOrigin } from '../../src/core/position.js';

/*
 * Where an anchored panel grows from: the anchor's centre clamped into the panel's box. The
 * arithmetic is pure, so it runs on plain rectangles; `position()` feeds it rendered boxes.
 */

const anchor = { left: 100, top: 100, width: 40, height: 20 };

test('below its anchor a panel grows from its top edge, under the trigger', () => {
  assert.deepEqual(positionOrigin(anchor, { left: 100, top: 124, width: 200, height: 160 }), { x: 20, y: 0 });
  // Aligned to the trigger's end: the point moves along the edge with it.
  assert.deepEqual(positionOrigin(anchor, { left: -60, top: 124, width: 200, height: 160 }), { x: 180, y: 0 });
});

test('flipped above its anchor it grows from its bottom edge', () => {
  assert.deepEqual(positionOrigin(anchor, { left: 100, top: -64, width: 200, height: 160 }), { x: 20, y: 160 });
});

test('beside its anchor it grows from the near side', () => {
  assert.deepEqual(positionOrigin(anchor, { left: 144, top: 90, width: 120, height: 80 }), { x: 0, y: 20 });
  assert.deepEqual(positionOrigin(anchor, { left: -24, top: 90, width: 120, height: 80 }), { x: 120, y: 20 });
});

test('the origin stays inside the box and lands on whole pixels', () => {
  const wide = { left: 0, top: 0, width: 1000, height: 31 };
  assert.deepEqual(positionOrigin(wide, { left: 300, top: 35, width: 100, height: 50 }), { x: 100, y: 0 });
  assert.deepEqual(positionOrigin(anchor, { left: 100.4, top: 124, width: 200, height: 160 }), { x: 20, y: 0 });
  // A box with no size yet has one possible origin.
  assert.deepEqual(positionOrigin(anchor, { left: 0, top: 0, width: 0, height: 0 }), { x: 0, y: 0 });
});
