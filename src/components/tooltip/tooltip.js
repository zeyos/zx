import { Component } from '../../core/component.js';
import { h, resolveElement } from '../../core/dom.js';
import { connectedOverlayHost, overlayHost } from '../../core/overlay-host.js';
import { afterMotion } from '../../core/motion.js';
import { pushOverlay } from '../../core/overlay-stack.js';
import { position } from '../../core/position.js';
import { uid } from '../../core/util.js';

/** Placements accepted by the option and understood by `position()`. */
const PLACEMENTS = new Set([
  'top', 'bottom', 'top-start', 'top-end', 'bottom-start', 'bottom-end',
  'left', 'right', 'left-start', 'left-end', 'right-start', 'right-end'
]);
/** Trigger modes. `manual` installs no listeners at all. */
const TRIGGERS = new Set(['hover', 'focus', 'both', 'manual']);

/**
 * @typedef {string|number|Node|{toElement: () => Node|null}|null} TooltipContentValue
 * A value the tooltip can render: text, a node, or anything exposing `toElement()`.
 */
/**
 * @typedef {TooltipContentValue|(() => TooltipContentValue)} TooltipContent
 * Tooltip content, or a function returning it. A function is called on every open, so a tooltip
 * can describe state that changes between hovers.
 */

/**
 * @typedef {Object} TooltipOptions
 * @property {TooltipContent} [content=''] Bubble content, re-evaluated on each open when a function.
 * @property {'top'|'bottom'|'top-start'|'top-end'|'bottom-start'|'bottom-end'|'left'|'right'|'left-start'|'left-end'|'right-start'|'right-end'} [placement='top'] Preferred side; flips when it would overflow.
 * @property {number} [offset=6] Gap between anchor and bubble in pixels.
 * @property {number} [delay=400] Delay before a hover opens the tooltip, in milliseconds.
 * @property {number} [hideDelay=80] Delay before a leave or blur closes it, in milliseconds.
 * @property {number|string} [maxWidth=260] Maximum bubble width; a number is pixels, a string is any CSS length.
 * @property {'hover'|'focus'|'both'|'manual'} [trigger='both'] Which interactions open the tooltip.
 * @property {boolean} [disabled=false] Whether the tooltip starts suppressed.
 * @property {(event: CustomEvent<Record<string, never>>) => void} [onopen] Open event listener.
 * @property {(event: CustomEvent<Record<string, never>>) => void} [onclose] Close event listener.
 */

/**
 * A non-interactive description bubble anchored to another element.
 *
 * The bubble is a manual popover in the top layer, positioned by `position()` from the kernel, so
 * it escapes clipping and stacking contexts and flips near a viewport edge. It never takes focus
 * but remains visible while the pointer is over either the anchor or the bubble. While open, the
 * anchor's `aria-describedby` also names the bubble; closing takes out that one id and leaves the
 * rest of the list as it is then, ids the application added meanwhile included — and removes the
 * attribute only when the bubble's id was all it held.
 *
 * A hover opens it after `delay`; keyboard focus opens it at once, because a keyboard user has no
 * way to "hover a little longer". Touch never opens it: a bubble that cannot be dismissed by
 * moving the pointer away would simply stick, so touch pointers are ignored and the anchor is left
 * to its own label.
 * @fires Tooltip#open
 * @fires Tooltip#close
 * @extends {Component<TooltipOptions>}
 */
export class Tooltip extends Component {
  static cssName = 'tooltip';

  /** @type {Readonly<TooltipOptions>} */
  static defaults = {
    content: '',
    placement: 'top',
    offset: 6,
    delay: 400,
    hideDelay: 80,
    maxWidth: 260,
    trigger: 'both',
    disabled: false
  };

  /** @type {Element} */
  #anchor;
  /** @type {TooltipContent} */
  #content;
  /** @type {ReturnType<typeof position>|null} */
  #position = null;
  /** @type {import('../../core/position.js').PositionController|null} Hidden, still leaving. */
  #leaving = null;
  /** @type {(() => void)|null} Cancels the clean-up waiting for the exit. */
  #cancelRelease = null;
  /** Handle of the pending open timer; `0` when none is scheduled. */
  #openTimer = 0;
  /** Handle of the pending close timer; `0` when none is scheduled. */
  #closeTimer = 0;
  /** True between `pointerdown` and `pointerup`, so a click-induced focus cannot re-open. */
  #pointerActive = false;
  #anchorHovered = false;
  #bubbleHovered = false;
  #focused = false;
  /** Whether the tooltip dismisses itself (every trigger but `manual`). */
  #dismissible = false;
  /** @type {import('../../core/overlay-stack.js').OverlayHandle|null} */
  #overlay = null;
  #disabled = false;
  #destroyed = false;

  /**
   * Attaches a tooltip to an existing element.
   * @param {Element|string} anchor Anchor element or selector.
   * @param {TooltipOptions} [options={}] Tooltip options.
   */
  constructor(anchor, options = {}) {
    const resolved = resolveElement(anchor);
    if (!resolved) throw new TypeError('Tooltip anchor could not be resolved');
    super(null, options);

    this.#anchor = resolved;
    // A detached anchor has no theme scope yet: the bubble waits and finds its host in show().
    connectedOverlayHost(resolved, { dialog: false })?.append(this.el);
    this.#content = this.options.content;
    this.#disabled = Boolean(this.options.disabled);
    this.el.style.setProperty('--zx-tooltip-max-inline-size', cssLength(this.options.maxWidth));

    const trigger = TRIGGERS.has(this.options.trigger) ? this.options.trigger : 'both';
    if (trigger === 'manual') return;
    this.#dismissible = true;

    if (trigger === 'hover' || trigger === 'both') {
      this.listen(this.#anchor, 'pointerenter', (event) => {
        // A touch tooltip has no "move away" gesture to close it, so it would stick open.
        if (/** @type {PointerEvent} */ (event).pointerType === 'touch') return;
        this.#anchorHovered = true;
        this.#scheduleShow(Number(this.options.delay));
      });
      this.listen(this.#anchor, 'pointerleave', (event) => {
        if (/** @type {PointerEvent} */ (event).pointerType === 'touch') return;
        this.#anchorHovered = false;
        this.#scheduleHide(Number(this.options.hideDelay));
      });
    }

    this.listen(this.el, 'pointerenter', (event) => {
      if (/** @type {PointerEvent} */ (event).pointerType === 'touch') return;
      this.#bubbleHovered = true;
      this.#cancelTimers();
    });
    this.listen(this.el, 'pointerleave', () => {
      this.#bubbleHovered = false;
      this.#scheduleHide(Number(this.options.hideDelay));
    });

    if (trigger === 'focus' || trigger === 'both') {
      this.listen(this.#anchor, 'focusin', () => {
        // Focus that came from a click is not a request for a tooltip; the pointer already closed it.
        if (this.#pointerActive || !isFocusVisible(this.#anchor)) return;
        this.#focused = true;
        this.#scheduleShow(0);
      });
      this.listen(this.#anchor, 'focusout', () => {
        this.#focused = false;
        this.#scheduleHide(Number(this.options.hideDelay));
      });
    }

    // A press on the anchor closes the bubble and cancels a pending open, and the focus that
    // arrives with it is not a request for one. Presses elsewhere, Escape, and focus moving away
    // reach an open bubble through the overlay stack, so a closed tooltip listens to nothing
    // outside its own anchor.
    this.listen(this.#anchor, 'pointerdown', () => {
      this.#pointerActive = true;
      this.#cancelTimers();
      this.hide();
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) {
      this.listen(this.#anchor, type, () => { this.#pointerActive = false; });
    }
  }

  /**
   * Creates the owned bubble. Runs inside the base constructor, so it touches nothing but the DOM.
   * @returns {HTMLElement}
   */
  render() {
    const panel = h('div', {
      id: uid('zx-tooltip'),
      role: 'tooltip',
      popover: 'manual',
      // It grows out of its anchor and shrinks back into it (`styles/base.css`).
      dataset: { zxOverlay: 'anchored' }
    });
    panel.dataset.state = 'closed';
    return panel;
  }

  /**
   * Opens the tooltip, evaluating the content first. Does nothing while disabled, already open, or
   * when the content resolves to nothing.
   * @returns {this}
   * @fires Tooltip#open
   */
  show() {
    if (this.#destroyed || this.#disabled || this.isOpen()) return this;
    this.#cancelTimers();
    // Shown again while leaving: finish that close first, so its clean-up cannot empty this one.
    this.#release();
    const host = overlayHost(this.#anchor);
    if (this.el.parentElement !== host) host.append(this.el);
    const node = resolveContent(this.#content);
    if (node === null) return this;

    this.el.replaceChildren(node);
    const placement = PLACEMENTS.has(this.options.placement) ? this.options.placement : 'top';
    this.#position = position(this.#anchor, /** @type {HTMLElement} */ (this.el), {
      placement,
      offset: Number(this.options.offset),
      flip: true
    });
    // A bubble beside its anchor that fits on neither side goes above or below it instead. Only
    // the anchor-positioned path sets fallbacks; the script fallback clamps into the viewport.
    if (/^(left|right)/.test(placement) && this.el.style.getPropertyValue('position-try-fallbacks')) {
      this.el.style.setProperty('position-try-fallbacks', 'flip-inline, top span-all, bottom span-all');
    }
    this.el.dataset.state = 'open';
    // Read now, not at construction: a field error described since then stays described.
    this.#anchor.setAttribute('aria-describedby', appendToken(this.#anchor.getAttribute('aria-describedby'), this.el.id));
    /*
     * On the stack even when manual, so the order is shared and a closing parent takes the bubble
     * with it; only a dismissible tooltip takes Escape (WCAG 1.4.13), presses, and focus. Escape
     * reaches it only while it is the topmost layer that takes Escape, so one press never closes
     * both a tooltip and the menu beneath it.
     */
    this.#overlay = pushOverlay({
      kind: 'tooltip',
      root: this.el,
      owner: this,
      anchor: this.#anchor,
      inside: [this.#anchor],
      onEscape: this.#dismissible ? () => { this.hide(); } : undefined,
      onOutsidePointer: this.#dismissible ? () => this.hide() : undefined,
      onFocusOutside: this.#dismissible ? () => {
        this.#focused = false;
        this.#scheduleHide(Number(this.options.hideDelay));
      } : undefined,
      onParentClose: () => this.hide()
    });
    this.emit('open');
    return this;
  }

  /**
   * Closes the tooltip and takes its id out of the anchor's `aria-describedby`.
   * @returns {this}
   * @fires Tooltip#close
   */
  hide() {
    this.#cancelTimers();
    if (!this.isOpen()) return this;
    // Hidden now; positioning is released and the bubble emptied once the exit is over, so it
    // does not go blank on its way out.
    this.#leaving = this.#position;
    this.#position = null;
    this.#leaving?.hide();
    this.#bubbleHovered = false;
    this.el.dataset.state = 'closed';
    this.#removeDescribedBy();
    this.#cancelRelease?.();
    this.#cancelRelease = afterMotion(this.el, () => this.#release());
    const overlay = this.#overlay;
    this.#overlay = null;
    overlay?.release();
    this.emit('close');
    return this;
  }

  /**
   * Finishes a close once the exit is over — or at once, when the tooltip shows again or goes
   * away: restores what positioning changed and empties the bubble. Does nothing when no close is
   * pending.
   * @returns {void}
   */
  #release() {
    this.#cancelRelease?.();
    this.#cancelRelease = null;
    const leaving = this.#leaving;
    if (!leaving) return;
    this.#leaving = null;
    leaving.destroy();
    this.el.replaceChildren();
  }

  /**
   * Opens a closed tooltip, closes an open one.
   * @returns {this}
   */
  toggle() {
    return this.isOpen() ? this.hide() : this.show();
  }

  /**
   * Reports whether the bubble is currently visible.
   * @returns {boolean}
   */
  isOpen() {
    return this.#position !== null;
  }

  /**
   * Replaces the content. Strings are never parsed as HTML. A function is stored, not called, and
   * runs on every subsequent open.
   * @param {TooltipContent} content Next content.
   * @returns {this}
   */
  setContent(content) {
    this.#content = content;
    if (!this.isOpen()) return this;
    const node = resolveContent(content);
    if (node === null) return this.hide();
    this.el.replaceChildren(node);
    this.#position?.update();
    return this;
  }

  /**
   * Allows the tooltip to open again.
   * @returns {this}
   */
  enable() {
    this.#disabled = false;
    return this;
  }

  /**
   * Suppresses the tooltip and closes it if it is open.
   * @returns {this}
   */
  disable() {
    this.#disabled = true;
    return this.hide();
  }

  /**
   * Reports whether the tooltip is currently suppressed.
   * @returns {boolean}
   */
  isDisabled() {
    return this.#disabled;
  }

  /**
   * Returns the anchor the tooltip describes.
   * @returns {Element}
   */
  getAnchor() {
    return this.#anchor;
  }

  /**
   * Closes the tooltip, removes the bubble, and takes its id out of the anchor's ARIA.
   * @returns {void}
   */
  destroy() {
    if (this.#destroyed) return;
    this.#destroyed = true;
    this.hide();
    this.#release();
    this.#removeDescribedBy();
    super.destroy();
  }

  /** @param {number} delay @returns {void} */
  #scheduleShow(delay) {
    this.#cancelTimers();
    if (this.#destroyed || this.#disabled || this.isOpen()) return;
    const ms = Number.isFinite(delay) ? Math.max(0, delay) : 0;
    if (ms === 0) {
      this.show();
      return;
    }
    this.#openTimer = setTimeout(() => {
      this.#openTimer = 0;
      this.show();
    }, ms);
  }

  /** @param {number} delay @returns {void} */
  #scheduleHide(delay) {
    this.#cancelTimers();
    if (this.#anchorHovered || this.#bubbleHovered || this.#focused) return;
    if (!this.isOpen()) return;
    const ms = Number.isFinite(delay) ? Math.max(0, delay) : 0;
    if (ms === 0) {
      this.hide();
      return;
    }
    this.#closeTimer = setTimeout(() => {
      this.#closeTimer = 0;
      this.hide();
    }, ms);
  }

  /** @returns {void} */
  #cancelTimers() {
    if (this.#openTimer !== 0) clearTimeout(this.#openTimer);
    if (this.#closeTimer !== 0) clearTimeout(this.#closeTimer);
    this.#openTimer = 0;
    this.#closeTimer = 0;
  }

  /**
   * Takes the bubble's id out of the anchor's `aria-describedby`, leaving every other id in place.
   * @returns {void}
   */
  #removeDescribedBy() {
    const current = this.#anchor.getAttribute('aria-describedby');
    if (current === null) return;
    const tokens = current.split(/\s+/).filter(Boolean);
    if (!tokens.includes(this.el.id)) return;
    const rest = tokens.filter((token) => token !== this.el.id);
    if (rest.length) this.#anchor.setAttribute('aria-describedby', rest.join(' '));
    else this.#anchor.removeAttribute('aria-describedby');
  }
}

/**
 * Fired when the bubble becomes visible. Never fired for a `show()` on an open tooltip.
 * @event Tooltip#open
 * @type {CustomEvent<Record<string, never>>}
 */

/**
 * Fired when the bubble is hidden. Never fired for a `hide()` on a closed tooltip.
 * @event Tooltip#close
 * @type {CustomEvent<Record<string, never>>}
 */

/**
 * Creates a tooltip from either a content value or a full option object.
 * @param {Element|string} anchor Anchor element or selector.
 * @param {TooltipContent|TooltipOptions} [contentOrOptions=''] Content, or tooltip options.
 * @returns {Tooltip}
 */
export function tooltip(anchor, contentOrOptions = '') {
  return new Tooltip(anchor, isOptionsObject(contentOrOptions)
    ? /** @type {TooltipOptions} */ (contentOrOptions)
    : { content: /** @type {TooltipContent} */ (contentOrOptions) });
}

/**
 * Attaches a plain-text tooltip with every default in place — the one-liner replacement for a
 * `title` attribute.
 * @param {Element|string} anchor Anchor element or selector.
 * @param {string} text Description text, inserted as a text node.
 * @returns {Tooltip}
 */
export function describe(anchor, text) {
  return new Tooltip(anchor, { content: String(text ?? '') });
}

/**
 * Distinguishes an option object from a content value. Nodes, functions, arrays, and primitives
 * are content; anything else that is a plain object is options.
 * @param {unknown} value Second argument of {@link tooltip}.
 * @returns {boolean}
 */
function isOptionsObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  if (typeof (/** @type {any} */ (value).nodeType) === 'number') return false;
  return typeof (/** @type {any} */ (value).toElement) !== 'function';
}

/**
 * Evaluates tooltip content into a single node, or null when there is nothing to show.
 * @param {TooltipContent} content Stored content.
 * @returns {Node|null}
 */
function resolveContent(content) {
  const value = typeof content === 'function' ? content() : content;
  if (value === null || value === undefined) return null;
  if (typeof value === 'object' && typeof (/** @type {any} */ (value).nodeType) === 'number') {
    return /** @type {Node} */ (value);
  }
  if (typeof value === 'object' && typeof (/** @type {any} */ (value).toElement) === 'function') {
    return /** @type {any} */ (value).toElement();
  }
  const text = String(value);
  return text === '' ? null : document.createTextNode(text);
}

/**
 * Adds an id to a space-separated token list without duplicating it.
 * @param {string|null} list Existing attribute value.
 * @param {string} token Token to add.
 * @returns {string}
 */
function appendToken(list, token) {
  const tokens = String(list ?? '').split(/\s+/).filter(Boolean);
  if (!tokens.includes(token)) tokens.push(token);
  return tokens.join(' ');
}

/**
 * Normalizes a length option: a number is pixels, a string is passed through.
 * @param {number|string} value Length option.
 * @returns {string}
 */
function cssLength(value) {
  return typeof value === 'number' && Number.isFinite(value) ? `${value}px` : String(value);
}

/**
 * Reports whether an element is focused in a way that deserves a visible affordance. Browsers
 * without `:focus-visible` fall back to treating every focus as visible.
 * @param {Element} element Focused element.
 * @returns {boolean}
 */
function isFocusVisible(element) {
  try {
    return element.matches(':focus-visible');
  } catch {
    return true;
  }
}
