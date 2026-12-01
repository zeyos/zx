import assert from 'node:assert/strict';
import test from 'node:test';

import { MOTION_ATTRIBUTE, afterMotion, animate, flip, prefersReducedMotion, watchMotion } from '../../src/core/motion.js';
import { ChartJsAdapter } from '../../src/components/chart/chart.js';

/*
 * Motion as a setting, for script. The questions are pure tree walks, so they run against a small
 * element double: `closest()`, `getRootNode()`, and an attribute map — enough to model a document,
 * a reduced region, and a shadow root without a DOM.
 */

const REGION = '[data-zx-motion="reduced"]';

class FakeElement {
  /** @param {FakeElement|FakeShadowRoot|null} [parent] */
  constructor(parent = null) {
    this.nodeType = 1;
    this.parent = parent;
    /** @type {Map<string, string>} */
    this.attributes = new Map();
  }

  /** @param {string} selector @returns {FakeElement|null} */
  closest(selector) {
    assert.equal(selector, REGION, `unexpected selector ${selector}`);
    for (let node = /** @type {any} */ (this); node instanceof FakeElement; node = node.parent) {
      if (node.attributes.get(MOTION_ATTRIBUTE) === 'reduced') return node;
    }
    return null;
  }

  /** @returns {FakeElement|FakeShadowRoot} */
  getRootNode() {
    let node = /** @type {any} */ (this);
    while (node instanceof FakeElement && node.parent) node = node.parent;
    return node;
  }
}

class FakeShadowRoot {
  /** @param {FakeElement} host */
  constructor(host) {
    this.nodeType = 11;
    this.host = host;
  }
}

/** Installs a `matchMedia` and a `MutationObserver` double for one test. */
function environment(t, { reduced = false } = {}) {
  const media = new EventTarget();
  media.matches = reduced;
  /** @type {{callback: Function, targets: object[], disconnected: boolean}[]} */
  const observers = [];
  const saved = {
    matchMedia: globalThis.matchMedia,
    MutationObserver: globalThis.MutationObserver,
    document: globalThis.document
  };
  globalThis.matchMedia = (query) => {
    assert.equal(query, '(prefers-reduced-motion: reduce)');
    return media;
  };
  globalThis.MutationObserver = class {
    constructor(callback) {
      this.record = { callback, targets: [], options: [], disconnected: false };
      observers.push(this.record);
    }
    observe(target, options) {
      this.record.targets.push(target);
      this.record.options.push(options);
    }
    disconnect() { this.record.disconnected = true; }
  };
  const html = new FakeElement();
  globalThis.document = /** @type {any} */ ({ documentElement: html });
  t.after(() => Object.assign(globalThis, saved));
  return {
    html,
    observers,
    /** Flips the operating-system preference and announces it. */
    setSystem(value) {
      media.matches = value;
      media.dispatchEvent(new Event('change'));
    },
    /** Announces an attribute mutation to every live observer. */
    mutate() {
      for (const observer of observers) if (!observer.disconnected) observer.callback([]);
    }
  };
}

test('motion is reduced under the system preference or inside a reduced region', (t) => {
  const env = environment(t);
  const region = new FakeElement(env.html);
  const leaf = new FakeElement(new FakeElement(region));

  assert.equal(prefersReducedMotion(leaf), false);
  region.attributes.set(MOTION_ATTRIBUTE, 'reduced');
  assert.equal(prefersReducedMotion(leaf), true, 'a descendant of a reduced region may still move');
  assert.equal(prefersReducedMotion(region), true, 'the region element itself may still move');
  assert.equal(prefersReducedMotion(env.html), false, 'the region leaked to its ancestor');

  // There is no "full": any other value is simply not a reduced region, and cannot override one.
  region.attributes.set(MOTION_ATTRIBUTE, 'system');
  assert.equal(prefersReducedMotion(leaf), false);
  env.setSystem(true);
  leaf.attributes.set(MOTION_ATTRIBUTE, 'full');
  assert.equal(prefersReducedMotion(leaf), true, 'a region overrode the system preference');
});

test('without an element the document root answers', (t) => {
  const env = environment(t);
  assert.equal(prefersReducedMotion(), false);
  env.html.attributes.set(MOTION_ATTRIBUTE, 'reduced');
  assert.equal(prefersReducedMotion(), true);
  assert.equal(prefersReducedMotion(null), true);
});

test('a region outside a shadow root reaches the element inside it', (t) => {
  const env = environment(t);
  const host = new FakeElement(env.html);
  const inner = new FakeElement(new FakeShadowRoot(host));
  assert.equal(prefersReducedMotion(inner), false);
  env.html.attributes.set(MOTION_ATTRIBUTE, 'reduced');
  assert.equal(prefersReducedMotion(inner), true);
});

test('watchMotion reports real changes from the system and from region attributes', (t) => {
  const env = environment(t);
  const host = new FakeElement(env.html);
  const shadow = new FakeShadowRoot(host);
  const element = new FakeElement(shadow);
  const seen = [];
  const stop = watchMotion(/** @type {any} */ (element), (reduced) => seen.push(reduced));

  // Both trees on the way up are watched, for the one attribute only.
  const [observer] = env.observers;
  assert.deepEqual(observer.targets, [shadow, env.html]);
  for (const options of observer.options) {
    assert.deepEqual(options, { attributes: true, attributeFilter: [MOTION_ATTRIBUTE], subtree: true });
  }

  env.mutate();
  assert.deepEqual(seen, [], 'called back without a change');
  env.html.attributes.set(MOTION_ATTRIBUTE, 'reduced');
  env.mutate();
  env.setSystem(true);
  assert.deepEqual(seen, [true], 'the system flip inside a reduced region is not a change');
  env.html.attributes.delete(MOTION_ATTRIBUTE);
  env.mutate();
  assert.deepEqual(seen, [true], 'the system still asks for reduced motion');
  env.setSystem(false);
  assert.deepEqual(seen, [true, false]);

  stop();
  stop();
  assert.equal(observer.disconnected, true);
  env.setSystem(true);
  assert.deepEqual(seen, [true, false], 'called back after the disposer ran');
});

test('watchMotion honours immediate and an abort signal', (t) => {
  const env = environment(t, { reduced: true });
  const seen = [];
  const controller = new AbortController();
  watchMotion(null, (reduced) => seen.push(reduced), { immediate: true, signal: controller.signal });
  assert.deepEqual(seen, [true]);
  controller.abort();
  assert.equal(env.observers[0].disconnected, true);
  env.setSystem(false);
  assert.deepEqual(seen, [true], 'called back after the signal aborted');

  const before = env.observers.length;
  watchMotion(null, () => assert.fail('an aborted signal still watched'), { signal: controller.signal });
  assert.equal(env.observers.length, before);
  assert.throws(() => watchMotion(null, /** @type {any} */ (null)), TypeError);
});

test('ChartJsAdapter turns the engine animation off when motion is reduced', () => {
  const configs = [];
  class FakeChart {
    constructor(canvas, config) {
      this.options = config.options;
      configs.push(config);
    }
    update() { configs.push({ options: this.options }); }
    destroy() {}
  }
  const adapter = new ChartJsAdapter(FakeChart);
  const spec = (reducedMotion) => ({
    type: 'bar',
    data: { labels: ['A'], datasets: [{ data: [1] }] },
    // An application's own animation settings lose to the reader's preference.
    options: { animation: { duration: 800 } },
    reducedMotion,
    onSelect() {}
  });
  const handle = adapter.create(/** @type {any} */ ({}), spec(false));
  assert.deepEqual(configs[0].options.animation, { duration: 800 });
  handle.update(spec(true));
  assert.equal(configs[1].options.animation, false);
  handle.update(spec(false));
  assert.deepEqual(configs[2].options.animation, { duration: 800 });
  handle.destroy();
});

/*
 * afterMotion: clean-up after an exit. An animation double is enough — a play state, a `finished`
 * promise the test settles, and the computed end time that tells a loop from an exit.
 */

/** @param {{playState?: string, pending?: boolean, endTime?: number}} [state] */
function animation({ playState = 'running', pending = false, endTime = 120 } = {}) {
  let resolve;
  let reject;
  const finished = new Promise((res, rej) => { resolve = res; reject = rej; });
  return {
    playState,
    pending,
    finished,
    effect: { getComputedTiming: () => ({ endTime }) },
    finish() { resolve(); },
    cancel() { reject(new DOMException('cancelled', 'AbortError')); }
  };
}

/** @param {object[]} animations @returns {FakeElement & {getAnimations: Function, asked: object[]}} */
function animated(animations) {
  const element = /** @type {any} */ (new FakeElement());
  element.asked = [];
  element.getAnimations = (options) => {
    element.asked.push(options);
    return animations;
  };
  return element;
}

/** Lets queued promise reactions run. */
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

test('afterMotion runs at once when there is nothing to wait for', (t) => {
  environment(t);
  const calls = [];
  // No getAnimations at all: a DOM without animations, as the unit tests use.
  afterMotion(/** @type {any} */ (new FakeElement()), () => calls.push('bare'));
  afterMotion(/** @type {any} */ (animated([])), () => calls.push('empty'));
  // Done, idle, paused and endless animations are nothing a clean-up should wait for.
  afterMotion(/** @type {any} */ (animated([
    animation({ playState: 'finished' }),
    animation({ playState: 'idle' }),
    animation({ playState: 'paused' }),
    animation({ endTime: Infinity })
  ])), () => calls.push('settled'));
  assert.deepEqual(calls, ['bare', 'empty', 'settled'], 'each ran synchronously');
});

test('afterMotion runs at once under reduced motion, whatever is running', (t) => {
  environment(t, { reduced: true });
  let ran = false;
  afterMotion(/** @type {any} */ (animated([animation()])), () => { ran = true; });
  assert.equal(ran, true);
});

test('afterMotion waits for every finite running animation and runs once', async (t) => {
  environment(t);
  const fade = animation();
  const scale = animation({ playState: 'paused', pending: true });
  const element = animated([fade, scale, animation({ endTime: Infinity })]);
  let runs = 0;
  afterMotion(/** @type {any} */ (element), () => { runs += 1; });
  assert.deepEqual(element.asked, [{ subtree: false }]);
  assert.equal(runs, 0, 'ran before the exit finished');
  fade.finish();
  await flush();
  assert.equal(runs, 0, 'ran with an animation still running');
  // A cancelled animation is over too.
  scale.cancel();
  await flush();
  assert.equal(runs, 1);
  await flush();
  assert.equal(runs, 1, 'ran more than once');

  const subtree = animated([]);
  afterMotion(/** @type {any} */ (subtree), () => {}, { subtree: true });
  assert.deepEqual(subtree.asked, [{ subtree: true }]);
});

test('the canceller and an abort signal stop a pending afterMotion', async (t) => {
  environment(t);
  const exit = animation();
  let ran = 0;
  const cancel = afterMotion(/** @type {any} */ (animated([exit])), () => { ran += 1; });
  cancel();
  cancel();
  const controller = new AbortController();
  afterMotion(/** @type {any} */ (animated([exit])), () => { ran += 1; }, { signal: controller.signal });
  controller.abort();
  const aborted = new AbortController();
  aborted.abort();
  afterMotion(/** @type {any} */ (animated([])), () => { ran += 1; }, { signal: aborted.signal });
  exit.finish();
  await flush();
  assert.equal(ran, 0);
  assert.throws(() => afterMotion(/** @type {any} */ (animated([])), /** @type {any} */ (null)), TypeError);
});

/*
 * animate() and flip(): the element double gains a box, computed tokens, and an `animate()` that
 * records what it was asked to do and returns an animation whose end the test controls.
 */

/** Installs `getComputedStyle` and a viewport for one test. */
function stage(t) {
  const saved = {
    getComputedStyle: globalThis.getComputedStyle, innerWidth: globalThis.innerWidth, innerHeight: globalThis.innerHeight
  };
  globalThis.getComputedStyle = (element) => ({ getPropertyValue: (name) => element.tokens?.[name] ?? '' });
  globalThis.innerWidth = 1000;
  globalThis.innerHeight = 800;
  t.after(() => Object.assign(globalThis, saved));
}

/**
 * @param {{left?: number, top?: number, width?: number, height?: number}} [box]
 * @param {Record<string, string>} [tokens]
 */
function mover(box = {}, tokens = {}) {
  const element = /** @type {any} */ (new FakeElement());
  element.box = { left: 0, top: 0, width: 100, height: 40, ...box };
  element.tokens = tokens;
  element.measured = 0;
  element.calls = [];
  element.running = [];
  element.getBoundingClientRect = () => {
    element.measured += 1;
    return { ...element.box };
  };
  element.getAnimations = () => element.running;
  element.animate = (keyframes, timing) => {
    const running = animation();
    // As the platform does, a cancelled animation's rejected `finished` counts as handled.
    running.finished.catch(() => {});
    running.id = timing.id ?? '';
    running.cancelled = false;
    const cancel = running.cancel;
    running.cancel = () => { running.cancelled = true; cancel(); };
    element.calls.push({ keyframes, timing, animation: running });
    element.running.push(running);
    return running;
  };
  return element;
}

test('animate reads its duration and curve from the tokens where the element is', (t) => {
  environment(t);
  stage(t);
  const themed = mover({}, { '--zx-dur-slow': '0.3s', '--zx-ease-enter': 'linear' });
  animate(themed, [{ opacity: 0 }, { opacity: 1 }], { duration: 'slow' });
  assert.deepEqual(themed.calls[0].timing, { duration: 300, easing: 'linear', delay: 0 });
  // Unresolved tokens fall back to their documented values; numbers and CSS easings pass through.
  const bare = mover();
  animate(bare, [{ opacity: 0 }]);
  animate(bare, [{ opacity: 0 }], { duration: 'fast', easing: 'standard', fill: 'both', composite: 'add', delay: 20 });
  animate(bare, [{ opacity: 0 }], { duration: 450, easing: 'steps(4)' });
  assert.deepEqual(bare.calls.map((call) => call.timing), [
    { duration: 180, easing: 'cubic-bezier(.2, 0, 0, 1)', delay: 0 },
    { duration: 120, easing: 'cubic-bezier(.2, .6, .3, 1)', delay: 20, fill: 'both', composite: 'add' },
    { duration: 450, easing: 'steps(4)', delay: 0 }
  ]);
});

test('animate starts nothing under reduced motion, without animate(), or at zero', (t) => {
  const env = environment(t);
  stage(t);
  assert.equal(animate(/** @type {any} */ (new FakeElement()), [{ opacity: 0 }]), null);
  assert.equal(animate(mover({}, { '--zx-dur-base': '0ms' }), [{ opacity: 0 }]), null);
  const region = mover();
  region.attributes.set(MOTION_ATTRIBUTE, 'reduced');
  assert.equal(animate(region, [{ opacity: 0 }]), null);
  env.setSystem(true);
  const system = mover();
  assert.equal(animate(system, [{ opacity: 0 }]), null);
  assert.equal(system.calls.length, 0);
  env.setSystem(false);
  const controller = new AbortController();
  const running = /** @type {any} */ (animate(mover(), [{ opacity: 0 }], { signal: controller.signal }));
  controller.abort();
  assert.equal(running.cancelled, true, 'the signal did not cancel the animation');
});

test('flip runs the change once and moves what it displaced from where it was', async (t) => {
  environment(t);
  stage(t);
  const container = mover({}, { '--zx-dur-slow': '280ms' });
  const stays = mover({ left: 10, top: 10 });
  const drops = mover({ left: 10, top: 60 });
  const nudged = mover({ left: 10, top: 110 });
  const far = mover({ left: 2000, top: 10 });
  const leaving = mover({ left: 10, top: 160 });
  let list = [['stays', stays], ['drops', drops], ['nudged', nudged], ['far', far], ['leaving', leaving]];
  const fresh = mover({ left: 300, top: 10 });
  const entered = [];
  let mutations = 0;
  let settled = false;
  const done = flip(container, () => {
    mutations += 1;
    // The dropped card is a new node in another column; one neighbour moves by less than a pixel.
    const moved = mover({ left: 400, top: 10 });
    nudged.box = { ...nudged.box, top: 110.4 };
    far.box = { ...far.box, left: 2100 };
    list = [['stays', stays], ['drops', moved], ['nudged', nudged], ['far', far], ['fresh', fresh]];
    container.moved = moved;
  }, {
    items: () => list,
    enter: (element, key) => entered.push([element, key])
  }).then(() => { settled = true; });
  assert.equal(mutations, 1, 'the change did not run synchronously');
  await flush();
  const moved = container.moved;
  assert.equal(moved.calls.length, 1, 'the moved item did not animate');
  assert.deepEqual(moved.calls[0].keyframes, [{ translate: '-390px 50px' }, { translate: '0 0' }]);
  assert.deepEqual(moved.calls[0].timing,
    { duration: 280, easing: 'cubic-bezier(.2, 0, 0, 1)', composite: 'add', id: 'zx-flip' });
  for (const still of [stays, nudged, far, leaving]) assert.equal(still.calls.length, 0, 'an item that did not visibly move animated');
  assert.deepEqual(entered, [[fresh, 'fresh']]);
  assert.equal(settled, false, 'settled before its animation finished');
  moved.calls[0].animation.finish();
  await done;
  assert.equal(settled, true);
});

test('flip starts from `from`, replaces a running flip, and lands everything past max', async (t) => {
  environment(t);
  stage(t);
  const container = mover();
  const card = mover({ left: 10, top: 10 });
  const earlier = animation();
  earlier.id = 'zx-flip';
  earlier.cancelled = false;
  earlier.cancel = () => { earlier.cancelled = true; };
  card.running.push(earlier);
  flip(container, () => { card.box = { ...card.box, left: 210 }; }, {
    items: () => [['card', card]],
    from: new Map([['card', { left: 500, top: 300 }]]),
    duration: 'fast'
  });
  await flush();
  assert.equal(earlier.cancelled, true, 'the running flip was not replaced');
  assert.deepEqual(card.calls[0].keyframes, [{ translate: '290px 290px' }, { translate: '0 0' }]);
  assert.equal(card.calls[0].timing.duration, 120);

  const many = Array.from({ length: 4 }, (_, index) => mover({ top: index * 50 }));
  await flip(container, () => { for (const item of many) item.box = { ...item.box, left: 300 }; }, {
    items: () => many.map((item, index) => [index, item]),
    max: 3
  });
  assert.ok(many.every((item) => item.calls.length === 0), 'more than max items animated');
});

test('flip under reduced motion only runs the change', async (t) => {
  environment(t, { reduced: true });
  stage(t);
  const container = mover();
  const card = mover();
  let mutations = 0;
  let entered = 0;
  await flip(container, () => { mutations += 1; card.box = { ...card.box, left: 300 }; }, {
    items: () => [['card', card]],
    enter: () => { entered += 1; }
  });
  await flush();
  assert.equal(mutations, 1);
  assert.equal(card.measured, 0, 'it measured under reduced motion');
  assert.equal(card.calls.length, 0);
  assert.equal(entered, 0);
  assert.throws(() => flip(container, () => {}, /** @type {any} */ ({})), TypeError);
  assert.throws(() => flip(container, /** @type {any} */ (null), { items: () => [] }), TypeError);
});

test('animate and flip leave no listener on a signal that outlives them', async (t) => {
  environment(t);
  stage(t);
  // A component's signal: it lives until destroy(), long after any one animation.
  const signal = /** @type {any} */ ({
    aborted: false,
    listeners: new Set(),
    addEventListener(type, listener) { this.listeners.add(listener); },
    removeEventListener(type, listener) { this.listeners.delete(listener); }
  });
  const container = mover({}, { '--zx-dur-slow': '280ms', '--zx-dur-base': '180ms' });
  for (let round = 0; round < 3; round += 1) await flip(container, () => {}, { items: () => [], signal });
  assert.equal(signal.listeners.size, 0, 'a flip that moved nothing left a listener behind');

  const card = mover({ left: 10, top: 10 });
  const done = flip(container, () => { card.box = { ...card.box, left: 300 }; }, { items: () => [['card', card]], signal });
  await flush();
  assert.equal(signal.listeners.size, 1, 'a running flip cannot be cancelled by its signal');
  card.calls[0].animation.finish();
  await done;
  assert.equal(signal.listeners.size, 0, 'a finished flip left its listener behind');

  const single = mover({}, { '--zx-dur-base': '180ms' });
  const running = animate(single, [{ opacity: 0 }, { opacity: 1 }], { signal });
  assert.ok(running, 'animate() started nothing');
  assert.equal(signal.listeners.size, 1);
  single.calls[0].animation.finish();
  await flush();
  assert.equal(signal.listeners.size, 0, 'a finished animation left its listener behind');
});
