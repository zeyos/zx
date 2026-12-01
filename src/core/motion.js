// @ts-check
/**
 * Motion as a setting, for the code that animates in script.
 *
 * CSS motion needs nothing from here: `tokens/global.css` sets every `--zx-dur-*` to 0ms and
 * `base.css` stops animations and transitions both under the operating system's reduced-motion
 * preference and inside any `data-zx-motion="reduced"` region. A chart engine's own tweening, a
 * `requestAnimationFrame` loop, or `element.animate()` never sees those rules, so a component that
 * moves things itself asks `prefersReducedMotion()` before it starts and `watchMotion()` for the
 * moment the answer changes.
 *
 * There is no "full motion" value: a region can only ask for less. Someone who asked their system
 * for reduced motion gets it whatever an application or a region says.
 * @module zx/core/motion
 */

/** The attribute that marks a reduced-motion region. Its one meaningful value is `reduced`. */
export const MOTION_ATTRIBUTE = 'data-zx-motion';

const REDUCED_REGION = '[data-zx-motion="reduced"]';

/** The duration names script motion accepts, each with the value its token documents. */
const DURATIONS = Object.freeze({ fast: 120, base: 180, slow: 280 });

/** The curve names script motion accepts: the token each reads, and its documented value. */
const EASINGS = Object.freeze({
  standard: ['--zx-ease', 'cubic-bezier(.2, .6, .3, 1)'],
  enter: ['--zx-ease-enter', 'cubic-bezier(.2, 0, 0, 1)'],
  spring: ['--zx-ease-spring', 'cubic-bezier(.34, 1.32, .64, 1)'],
  drawer: ['--zx-ease-drawer', 'cubic-bezier(.32, .72, 0, 1)']
});

/** The id `flip()` gives its animations, so a later flip can find and replace them. */
const FLIP_ID = 'zx-flip';
const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';

/**
 * Whether motion should stop where `element` is: true under the operating system's reduced-motion
 * preference, or when the element sits inside a `data-zx-motion="reduced"` region (the element
 * itself included). The region check crosses shadow-root boundaries.
 * @param {Element|null} [element] Where the motion would happen. Omitted, the document root is
 *   asked — which answers for an application that sets the attribute on `<html>`.
 * @returns {boolean}
 */
export function prefersReducedMotion(element) {
  if (systemPrefersReducedMotion()) return true;
  const target = element ?? globalThis.document?.documentElement ?? null;
  return inReducedRegion(target);
}

/**
 * @typedef {Object} WatchMotionOptions
 * @property {AbortSignal} [signal] Stops watching when aborted, exactly as calling the returned
 *   disposer does. A signal that is already aborted watches nothing.
 * @property {boolean} [immediate=false] Also calls back once, synchronously, with the current
 *   answer — convenient for a loop that starts or stays stopped in the same callback.
 */

/**
 * Calls back whenever `prefersReducedMotion(element)` changes: when the operating-system preference
 * flips, or when a `data-zx-motion` attribute is set, changed, or removed on the element or any
 * ancestor (in the document, or in the shadow root the element lives in). The callback receives
 * the new answer and runs only on a real change.
 *
 * Moving the element into or out of a reduced region is not observed — ask
 * `prefersReducedMotion()` again after re-parenting.
 * @param {Element|null} element Where the motion happens. Null watches the document root.
 * @param {(reduced: boolean) => void} fn Receives `true` when motion must stop, `false` when it may
 *   run again.
 * @param {WatchMotionOptions} [options={}]
 * @returns {() => void} Disposer: stops watching. Safe to call more than once.
 */
export function watchMotion(element, fn, options = {}) {
  if (typeof fn !== 'function') throw new TypeError('watchMotion requires a callback');
  const { signal, immediate = false } = options;
  if (signal?.aborted) return () => {};

  let current = prefersReducedMotion(element);
  let stopped = false;

  const check = () => {
    if (stopped) return;
    const next = prefersReducedMotion(element);
    if (next === current) return;
    current = next;
    fn(next);
  };

  const media = typeof globalThis.matchMedia === 'function' ? globalThis.matchMedia(REDUCED_QUERY) : null;
  media?.addEventListener?.('change', check);

  // One observer over every tree the element's ancestry passes through: the document, and each
  // shadow root on the way up. The attribute filter keeps it to the one attribute that matters.
  const observer = typeof MutationObserver === 'function' ? new MutationObserver(check) : null;
  if (observer) {
    for (const root of treesAbove(element)) {
      observer.observe(root, { attributes: true, attributeFilter: [MOTION_ATTRIBUTE], subtree: true });
    }
  }

  const stop = () => {
    if (stopped) return;
    stopped = true;
    media?.removeEventListener?.('change', check);
    observer?.disconnect();
    signal?.removeEventListener('abort', stop);
  };
  signal?.addEventListener('abort', stop, { once: true });

  if (immediate) fn(current);
  return stop;
}

/**
 * @typedef {Object} AfterMotionOptions
 * @property {boolean} [subtree=false] Also wait for the animations of the element's descendants.
 * @property {AbortSignal} [signal] Cancels the pending callback when aborted, exactly as calling
 *   the returned canceller does. A signal that is already aborted runs nothing.
 */

/**
 * Runs `callback` once the element's current animations and transitions have finished — or at
 * once when there is nothing to wait for. This is how a component tidies up after an exit: the
 * state, the events and the focus change happen when it closes, and only the DOM clean-up that
 * the exit must not see — removing, re-parenting, emptying — waits here.
 *
 * It runs synchronously when motion is reduced where the element is (`prefersReducedMotion`),
 * when the platform has no `getAnimations()`, or when nothing is running after the state change
 * that started the exit: so reduced motion, browsers that skip an exit, and a DOM without
 * animations behave as if the clean-up were inline. Otherwise it runs once every finite running
 * animation has finished or been cancelled; a loop that never ends is not waited for. It runs at
 * most once. A component that reverses an exit (opens again) cancels it first.
 * @param {Element} element The element that is leaving.
 * @param {() => void} callback The clean-up.
 * @param {AfterMotionOptions} [options={}]
 * @returns {() => void} Cancels the pending callback. Safe to call more than once.
 */
export function afterMotion(element, callback, options = {}) {
  if (typeof callback !== 'function') throw new TypeError('afterMotion requires a callback');
  const { subtree = false, signal } = options;
  if (signal?.aborted) return () => {};

  let settled = false;
  const cancel = () => {
    settled = true;
    signal?.removeEventListener('abort', cancel);
  };
  const run = () => {
    if (settled) return;
    cancel();
    callback();
  };

  const pending = prefersReducedMotion(element) ? [] : runningAnimations(element, subtree);
  if (!pending.length) {
    run();
    return cancel;
  }
  signal?.addEventListener('abort', cancel, { once: true });
  // A cancelled animation rejects `finished`; for clean-up it counts as done.
  Promise.all(pending.map((animation) => animation.finished.catch(() => undefined))).then(run);
  return cancel;
}

/**
 * The finite animations still to finish on an element: running, or pending and not yet finished.
 * Reading them flushes style, so a transition the state change just started is included.
 * @param {Element} element
 * @param {boolean} subtree
 * @returns {Animation[]}
 */
function runningAnimations(element, subtree) {
  if (!element || typeof element.getAnimations !== 'function') return [];
  return element.getAnimations({ subtree }).filter((animation) => {
    if (animation.playState === 'finished' || animation.playState === 'idle') return false;
    if (animation.playState === 'paused' && !animation.pending) return false;
    const end = animation.effect?.getComputedTiming?.().endTime;
    return end !== Infinity;
  });
}

/**
 * @typedef {Object} AnimateOptions
 * @property {'fast'|'base'|'slow'|number} [duration='base'] A duration token by name — read from
 *   the element, so a theme override and a reduced region apply — or milliseconds. Components use
 *   the names; a number is for applications.
 * @property {'standard'|'enter'|'spring'|'drawer'|string} [easing='enter'] A curve token by name
 *   (`standard` is `--zx-ease`), or any CSS easing.
 * @property {number} [delay=0] Milliseconds before it starts.
 * @property {FillMode} [fill] As for `Element.animate()`.
 * @property {CompositeOperation} [composite] As for `Element.animate()`.
 * @property {AbortSignal} [signal] Cancels the animation when aborted.
 */

/**
 * `Element.animate()` that speaks the motion tokens. It starts nothing — and returns null — when
 * motion is reduced where the element is, when the element cannot animate, or when the duration
 * resolves to 0.
 * @param {Element} element What moves.
 * @param {Keyframe[]|PropertyIndexedKeyframes} keyframes As for `Element.animate()`.
 * @param {AnimateOptions} [options={}]
 * @returns {Animation|null} The running animation, or null when nothing started.
 */
export function animate(element, keyframes, options = {}) {
  const { duration = 'base', easing = 'enter', delay = 0, fill, composite, signal } = options;
  if (!canAnimate(element) || signal?.aborted || prefersReducedMotion(element)) return null;
  const milliseconds = resolveDuration(element, duration);
  if (!(milliseconds > 0)) return null;
  /** @type {KeyframeAnimationOptions} */
  const timing = { duration: milliseconds, easing: resolveEasing(element, easing), delay };
  if (fill) timing.fill = fill;
  if (composite) timing.composite = composite;
  const animation = element.animate(keyframes, timing);
  if (signal) {
    // The signal usually outlives the animation — it is a component's — so the listener goes
    // once the animation has ended, rather than holding it and its element until then.
    const cancel = () => animation.cancel();
    signal.addEventListener('abort', cancel, { once: true });
    animation.finished.catch(() => undefined).then(() => signal.removeEventListener('abort', cancel));
  }
  return animation;
}

/**
 * @typedef {Object} FlipOptions
 * @property {() => Iterable<[unknown, Element]>} items The keyed elements to follow, read before and
 *   after the change. Keys are compared as `Map` keys, so a record id serves as it is; the elements
 *   may be different nodes after the change.
 * @property {'fast'|'base'|'slow'|number} [duration='slow'] As for `animate()`.
 * @property {'standard'|'enter'|'spring'|'drawer'|string} [easing='enter'] As for `animate()`.
 * @property {number} [max=60] More moving items than this, and none animates: everything lands.
 * @property {Map<unknown, {left: number, top: number}>} [from] Where an item starts instead of
 *   where it was — a dropped card settles from the drag preview.
 * @property {(element: Element, key: unknown) => void} [enter] Receives each item that was not there
 *   before, so only genuinely new items get an entrance.
 * @property {AbortSignal} [signal] Cancels the animations when aborted.
 */

/**
 * Layout motion: runs a change and moves the items it displaced from where they were to where they
 * are, instead of letting them jump. The items are measured, `mutate()` runs synchronously, and the
 * items are measured again once the microtasks the change queued — focus restoration, which may
 * scroll — have run, still before the next paint. Each item that moved by a pixel or more, and is
 * on screen before or after, animates its `translate` from the difference back to `0 0`, adding to
 * any `translate` it already has; a flip already running on it is replaced, so motion starts from
 * where things are on screen. An item that was not there before goes to `enter`; an item that is
 * gone just goes. Pass one level of items — cards, or the columns holding them, never both.
 *
 * Under reduced motion, or where nothing can animate, it only runs `mutate()`.
 * @param {Element} container Where the motion happens: reduced motion and the tokens are read here.
 * @param {() => void} mutate The change — a re-render, a reorder, an insertion, a removal.
 * @param {FlipOptions} options
 * @returns {Promise<void>} Settles when every animation it started has finished; at once when none.
 */
export function flip(container, mutate, options) {
  if (typeof mutate !== 'function') throw new TypeError('flip requires a mutate callback');
  const { items, duration = 'slow', easing = 'enter', max = 60, from, enter, signal } = options ?? {};
  if (typeof items !== 'function') throw new TypeError('flip requires an items callback');
  if (!canAnimate(container) || signal?.aborted || prefersReducedMotion(container)) {
    mutate();
    return Promise.resolve();
  }

  /** @type {Map<unknown, {left: number, top: number, width: number, height: number}>} */
  const before = new Map();
  for (const [key, element] of items()) before.set(key, boxOf(element));
  if (from) {
    for (const [key, start] of from) {
      const size = before.get(key) ?? { width: 0, height: 0 };
      before.set(key, { left: start.left, top: start.top, width: size.width, height: size.height });
    }
  }
  mutate();

  return new Promise((resolve) => {
    // Two hops: past the microtasks the change queued, and past those its caller queued after it.
    queueMicrotask(() => queueMicrotask(() => {
      if (signal?.aborted) {
        resolve();
        return;
      }
      const after = [...items()];
      for (const [, element] of after) {
        for (const running of element.getAnimations?.() ?? []) if (running.id === FLIP_ID) running.cancel();
      }
      /** @type {[Element, number, number][]} */
      const moves = [];
      /** @type {[Element, unknown][]} */
      const entering = [];
      for (const [key, element] of after) {
        const start = before.get(key);
        if (!start) {
          entering.push([element, key]);
          continue;
        }
        const end = boxOf(element);
        const dx = start.left - end.left;
        const dy = start.top - end.top;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
        if (offscreen({ ...end, left: start.left, top: start.top }) && offscreen(end)) continue;
        moves.push([element, dx, dy]);
      }
      const milliseconds = resolveDuration(container, duration);
      /** @type {Animation[]} */
      const animations = [];
      if (moves.length <= max && milliseconds > 0) {
        const curve = resolveEasing(container, easing);
        for (const [element, dx, dy] of moves) {
          if (!canAnimate(element)) continue;
          animations.push(element.animate(
            [{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }],
            { duration: milliseconds, easing: curve, composite: 'add', id: FLIP_ID }
          ));
        }
      }
      if (enter) for (const [element, key] of entering) enter(element, key);
      const cancel = () => { for (const animation of animations) animation.cancel(); };
      if (animations.length) signal?.addEventListener('abort', cancel, { once: true });
      Promise.all(animations.map((animation) => animation.finished.catch(() => undefined))).then(() => {
        // The signal usually outlives the move, so the listener does not wait for it.
        signal?.removeEventListener('abort', cancel);
        resolve();
      });
    }));
  });
}

/** @param {unknown} element @returns {element is Element} Whether it can run a Web Animation. */
function canAnimate(element) {
  return Boolean(element) && typeof /** @type {Element} */ (element).animate === 'function';
}

/**
 * A duration in milliseconds: a token by name, read from the element, else its documented value.
 * @param {Element} element
 * @param {string|number} value
 * @returns {number}
 */
function resolveDuration(element, value) {
  if (typeof value === 'number') return value;
  const name = Object.hasOwn(DURATIONS, value) ? value : 'base';
  const match = /^(-?\d*\.?\d+)(ms|s)$/.exec(tokenValue(element, `--zx-dur-${name}`));
  if (!match) return DURATIONS[/** @type {keyof typeof DURATIONS} */ (name)];
  return Number(match[1]) * (match[2] === 's' ? 1000 : 1);
}

/**
 * A curve: a token by name, read from the element, else its documented value; any other string
 * as it is.
 * @param {Element} element
 * @param {string} value
 * @returns {string}
 */
function resolveEasing(element, value) {
  if (!Object.hasOwn(EASINGS, value)) return value;
  const [token, fallback] = EASINGS[/** @type {keyof typeof EASINGS} */ (value)];
  return tokenValue(element, token) || fallback;
}

/** @param {Element} element @param {string} name @returns {string} The computed custom property, trimmed. */
function tokenValue(element, name) {
  if (typeof globalThis.getComputedStyle !== 'function') return '';
  try {
    return globalThis.getComputedStyle(element).getPropertyValue(name).trim();
  } catch {
    return '';
  }
}

/** @param {Element} element @returns {{left: number, top: number, width: number, height: number}} */
function boxOf(element) {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { left, top, width, height };
}

/** @param {{left: number, top: number, width: number, height: number}} box @returns {boolean} */
function offscreen(box) {
  const width = globalThis.innerWidth ?? Infinity;
  const height = globalThis.innerHeight ?? Infinity;
  return box.left + box.width < 0 || box.top + box.height < 0 || box.left > width || box.top > height;
}

/** @returns {boolean} Whether the operating system asks for reduced motion. */
function systemPrefersReducedMotion() {
  return typeof globalThis.matchMedia === 'function' && globalThis.matchMedia(REDUCED_QUERY).matches;
}

/**
 * @param {Element|null} element
 * @returns {boolean} Whether the element is inside a reduced region, across shadow boundaries.
 */
function inReducedRegion(element) {
  /** @type {Element|null} */
  let node = element;
  while (node && typeof node.closest === 'function') {
    if (node.closest(REDUCED_REGION)) return true;
    const root = node.getRootNode?.();
    node = isShadowRoot(root) ? root.host : null;
  }
  return false;
}

/**
 * The trees a region attribute could be set in: the shadow roots on the element's way up, and the
 * document element.
 * @param {Element|null} element
 * @returns {Node[]}
 */
function treesAbove(element) {
  const trees = [];
  /** @type {Element|null} */
  let node = element;
  while (node && typeof node.getRootNode === 'function') {
    const root = node.getRootNode();
    if (!isShadowRoot(root)) break;
    trees.push(root);
    node = root.host;
  }
  const documentElement = (element?.ownerDocument ?? globalThis.document)?.documentElement;
  if (documentElement) trees.push(documentElement);
  return trees;
}

/**
 * @param {unknown} node
 * @returns {node is ShadowRoot}
 */
function isShadowRoot(node) {
  return Boolean(node) && /** @type {Node} */ (node).nodeType === 11 && 'host' in /** @type {object} */ (node);
}
