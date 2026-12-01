import assert from 'node:assert/strict';
import test from 'node:test';

import { Component } from '../../src/core/component.js';
import { htmlEscape, restoreTarget, safeHref, snapshotTarget } from '../../src/core/dom.js';

test('htmlEscape escapes all HTML-significant characters', () => {
  assert.equal(
    htmlEscape(`<button title="'">A & B</button>`),
    '&lt;button title=&quot;&#39;&quot;&gt;A &amp; B&lt;/button&gt;'
  );
});

test('htmlEscape coerces non-string scalar values', () => {
  assert.equal(htmlEscape(42), '42');
});

test('safeHref preserves ordinary destinations and rejects executable or malformed schemes', () => {
  assert.equal(safeHref('  #invoices  '), '#invoices');
  assert.equal(safeHref('/records/42'), '/records/42');
  assert.equal(safeHref('mailto:help@example.test'), 'mailto:help@example.test');
  for (const href of [
    'javascript:alert(1)', 'java\nscript:alert(1)', 'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)', '', 'http://['
  ]) assert.equal(safeHref(href), null, `accepted unsafe href: ${href}`);
});

/**
 * A stand-in for an enhanced target: just the attribute and child operations a restore performs.
 * @param {Record<string, string>} attributes Initial attributes.
 * @param {unknown[]} children Initial child nodes.
 * @returns {any}
 */
function fakeTarget(attributes, children) {
  const map = new Map(Object.entries(attributes));
  return {
    nodeType: 1,
    childNodes: [...children],
    classList: { contains: () => false, add() {}, remove() {} },
    get attributes() { return Array.from(map, ([name, value]) => ({ name, value })); },
    hasAttribute: (name) => map.has(name),
    getAttribute: (name) => map.get(name) ?? null,
    setAttribute(name, value) { map.set(name, String(value)); },
    removeAttribute(name) { map.delete(name); },
    replaceChildren(...nodes) { this.childNodes = nodes; }
  };
}

test('restoreTarget puts a snapshot back once and ignores it afterwards', () => {
  const target = fakeTarget({ id: 'host', title: 'Before' }, ['original']);
  const snapshot = snapshotTarget(target);
  target.setAttribute('role', 'tree');
  target.replaceChildren('enhanced');

  restoreTarget(target, snapshot);
  assert.deepEqual(target.attributes, [{ name: 'id', value: 'host' }, { name: 'title', value: 'Before' }]);
  assert.deepEqual(target.childNodes, ['original']);

  // The target is the page's again: what is mounted on it next must survive the old snapshot.
  target.setAttribute('role', 'grid');
  target.replaceChildren('replacement');
  restoreTarget(target, snapshot);
  assert.equal(target.getAttribute('role'), 'grid');
  assert.deepEqual(target.childNodes, ['replacement']);

  // A fresh snapshot of the same target is a new takeover and restores normally.
  const next = snapshotTarget(target);
  target.replaceChildren('second takeover');
  restoreTarget(target, next);
  assert.deepEqual(target.childNodes, ['replacement']);
});

test('a second destroy() leaves an enhanced target to the component mounted on it since', () => {
  class Enhancer extends Component {
    render() {
      this._snapshot = snapshotTarget(this.el);
      this.el.setAttribute('data-owner', this.options.name);
      this.el.replaceChildren(`${this.options.name} markup`);
      return this.el;
    }

    destroy() {
      const root = this.el;
      super.destroy();
      restoreTarget(root, this._snapshot);
    }
  }

  const target = fakeTarget({ id: 'host' }, ['original']);
  const first = new Enhancer(target, { name: 'first' });
  first.destroy();
  assert.deepEqual(target.childNodes, ['original']);

  const second = new Enhancer(target, { name: 'second' });
  first.destroy();
  assert.equal(target.getAttribute('data-owner'), 'second');
  assert.deepEqual(target.childNodes, ['second markup']);
  assert.equal(Component.from(target), second);

  second.destroy();
  second.destroy();
  assert.equal(target.getAttribute('data-owner'), null);
  assert.deepEqual(target.childNodes, ['original']);
});
