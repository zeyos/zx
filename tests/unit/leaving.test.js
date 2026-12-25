import assert from 'node:assert/strict';
import test from 'node:test';

import { endLeaving, hideLeaving } from '../../src/core/leaving.js';

/** The few parts of an element the helper asks for: attributes, listeners, and who holds focus. */
class FakeOverlay extends EventTarget {
  /** @param {Record<string, string>} [attributes] */
  constructor(attributes = {}) {
    super();
    this.attributes = new Map(Object.entries(attributes));
    this.inside = {};
    this.focused = null;
  }

  getAttribute(name) { return this.attributes.get(name) ?? null; }
  setAttribute(name, value) { this.attributes.set(name, value); }
  removeAttribute(name) { this.attributes.delete(name); }
  contains(node) { return node === this || node === this.inside; }
  getRootNode() { return { activeElement: this.focused }; }

  /** Moves focus the way a browser does: the event first tells where it goes. */
  leaveFor(target) {
    this.focused = target;
    this.dispatchEvent(Object.assign(new Event('focusout'), { relatedTarget: target }));
  }
}

test('a leaving overlay is hidden and gets back what it had', () => {
  const plain = new FakeOverlay();
  hideLeaving(plain);
  assert.equal(plain.getAttribute('aria-hidden'), 'true');
  endLeaving(plain);
  assert.equal(plain.getAttribute('aria-hidden'), null);

  const own = new FakeOverlay({ 'aria-hidden': 'false' });
  hideLeaving(own);
  hideLeaving(own);
  assert.equal(own.getAttribute('aria-hidden'), 'true');
  endLeaving(own);
  assert.equal(own.getAttribute('aria-hidden'), 'false', 'a second call does not take the first one for the original');
});

test('focus inside is waited for, and moving within the overlay is not leaving it', () => {
  const overlay = new FakeOverlay();
  overlay.focused = overlay.inside;
  hideLeaving(overlay);
  assert.equal(overlay.getAttribute('aria-hidden'), null);
  overlay.leaveFor(overlay.inside);
  assert.equal(overlay.getAttribute('aria-hidden'), null);
  overlay.leaveFor(null);
  assert.equal(overlay.getAttribute('aria-hidden'), 'true');
  endLeaving(overlay);
  assert.equal(overlay.getAttribute('aria-hidden'), null);
});

test('an overlay opened again before focus left is never hidden', () => {
  const overlay = new FakeOverlay();
  overlay.focused = overlay.inside;
  hideLeaving(overlay);
  endLeaving(overlay);
  overlay.leaveFor(null);
  assert.equal(overlay.getAttribute('aria-hidden'), null);
});

test('ending what never started changes nothing', () => {
  const overlay = new FakeOverlay({ 'aria-hidden': 'true' });
  endLeaving(overlay);
  assert.equal(overlay.getAttribute('aria-hidden'), 'true');
});
