// @ts-check
import { restoreInlineStyle } from './dom.js';
import { endLeaving, hideLeaving } from './leaving.js';
import { clamp, uid } from './util.js';

const PLACEMENTS = new Set([
  'bottom-start', 'bottom-end', 'top-start', 'top-end', 'bottom', 'top',
  'right-start', 'right-end', 'left-start', 'left-end', 'right', 'left'
]);

/** @typedef {'bottom-start'|'bottom-end'|'top-start'|'top-end'|'bottom'|'top'|'right-start'|'right-end'|'left-start'|'left-end'|'right'|'left'} Placement */

/**
 * @typedef {Object} PositionOptions
 * @property {'bottom-start'|'bottom-end'|'top-start'|'top-end'|'bottom'|'top'|'right-start'|'right-end'|'left-start'|'left-end'|'right'|'left'} [placement='bottom-start']
 * @property {number} [offset=4] Gap between anchor and floating element.
 * @property {boolean} [flip=true] Flip vertically when the preferred side overflows.
 * @property {boolean} [matchWidth=false] Set the floating element's minimum width to the anchor width.
 */
/**
 * @typedef {Object} PositionController
 * @property {() => void} update Recompute coordinates, matched width and origin.
 * @property {() => void} hide Hide the popover and stop tracking, but keep the `popover` attribute,
 *   the inline style and the anchor name, so an exit transition keeps its geometry and its anchor.
 *   Until `destroy()` the element is `aria-hidden`: it is on its way out.
 *   Idempotent; `update()` does nothing afterwards.
 * @property {() => void} destroy Hide if still shown, then restore the `popover` attribute, the
 *   inline style and the anchor name. Synchronous; callable after `hide()`.
 */

/** The custom property `position()` writes on the floating element: where it grows from. */
const ORIGIN_PROPERTY = '--zx-position-origin';

/**
 * Anchors and opens a manual popover, using CSS anchor positioning when available.
 *
 * The floating element carries `--zx-position-origin`: the anchor's centre clamped into its box, in
 * pixels — a point on the edge that faces the anchor, nearest the trigger. CSS uses it as the
 * `transform-origin` of an entrance (`[data-zx-overlay="anchored"]` in `styles/base.css`), so a
 * panel grows out of its anchor whichever side it ended up on. With CSS anchor positioning the
 * flip fallback is chosen by CSS, so the origin is measured from the rendered boxes when the
 * popover is shown, on every `update()`, and in `hide()`.
 * @param {Element} anchor Anchor element.
 * @param {HTMLElement} floating Floating popover element.
 * @param {PositionOptions} [options={}] Positioning behavior.
 * @returns {PositionController}
 */
export function position(anchor, floating, options = {}) {
  if (!(anchor instanceof Element) || !(floating instanceof HTMLElement)) {
    throw new TypeError('position() requires an Element anchor and HTMLElement floating element');
  }
  const placement = PLACEMENTS.has(options.placement) ? options.placement : 'bottom-start';
  const offset = Number(options.offset ?? 4);
  const flip = options.flip ?? true;
  const matchWidth = options.matchWidth ?? false;
  const floatingStyle = floating.getAttribute('style');
  const popover = floating.getAttribute('popover');
  let destroyed = false;
  let hidden = false;
  let observer = null;
  let update = () => {};
  let cleanupMode = () => {};

  endLeaving(floating);
  floating.setAttribute('popover', 'manual');
  const supportsAnchors = typeof CSS !== 'undefined' && CSS.supports?.('anchor-name: --zx-a');
  const anchorName = `--${uid('zx-a')}`;
  if (supportsAnchors) {
    // One element can anchor several floating elements at once — a tooltip and a menu on the same
    // trigger — so the name joins the anchor's list rather than replacing it.
    const names = anchorNames(anchor);
    /** @type {HTMLElement} */ (anchor).style.setProperty('anchor-name', [...names, anchorName].join(', '));
    floating.style.position = 'fixed';
    floating.style.inset = 'auto';
    floating.style.margin = '0';
    floating.style.setProperty('position-anchor', anchorName);
    const area = positionArea(placement, getComputedStyle(anchor).direction === 'rtl');
    floating.style.setProperty('position-area', area);
    floating.style.setProperty('inset-area', area);
    floating.style.setProperty(
      'position-try-fallbacks',
      flip ? 'flip-block, flip-inline, flip-block flip-inline' : 'none'
    );
    const margin = placement.startsWith('top') ? 'margin-bottom'
      : placement.startsWith('bottom') ? 'margin-top'
        : placement.startsWith('left') ? 'margin-right' : 'margin-left';
    floating.style.setProperty(margin, `${offset}px`);
    update = () => {
      if (matchWidth) floating.style.minWidth = `${anchor.getBoundingClientRect().width}px`;
      measureOrigin(anchor, floating);
    };
    if (typeof ResizeObserver === 'function') {
      observer = new ResizeObserver(update);
      observer.observe(anchor);
    }
  } else {
    floating.style.position = 'fixed';
    floating.style.inset = 'auto';
    floating.style.margin = '0';
    update = () => updateFallback(anchor, floating, { placement, offset, flip, matchWidth });
    window.addEventListener('scroll', update, { capture: true, passive: true });
    window.addEventListener('resize', update, { passive: true });
    if (typeof ResizeObserver === 'function') {
      observer = new ResizeObserver(update);
      observer.observe(anchor);
    }
    cleanupMode = () => {
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
    };
  }

  showPopover(floating);
  update();

  /** @returns {void} */
  const hide = () => {
    if (hidden) return;
    hidden = true;
    observer?.disconnect();
    cleanupMode();
    // Where it is now, so the exit shrinks back toward the anchor even after a scroll flipped it.
    if (floating.isConnected) measureOrigin(anchor, floating);
    hidePopover(floating);
    hideLeaving(floating);
  };

  return {
    /** Recomputes coordinates, matched width and origin. @returns {void} */
    update() {
      if (!hidden) update();
    },

    /** Hides the popover and stops tracking; attributes, style and anchor name stay. @returns {void} */
    hide,

    /** Hides if still shown, then restores changed attributes. @returns {void} */
    destroy() {
      if (destroyed) return;
      hide();
      destroyed = true;
      endLeaving(floating);
      if (supportsAnchors) {
        // Only this name leaves: another floating element may still be anchored to the same one.
        const rest = anchorNames(anchor).filter((name) => name !== anchorName);
        if (rest.length) /** @type {HTMLElement} */ (anchor).style.setProperty('anchor-name', rest.join(', '));
        else /** @type {HTMLElement} */ (anchor).style.removeProperty('anchor-name');
        // Whichever controller leaves last, an attribute emptied by our names goes with them.
        if (anchor.getAttribute('style') === '') anchor.removeAttribute('style');
      }
      restoreInlineStyle(floating, floatingStyle);
      restoreAttribute(floating, 'popover', popover);
    }
  };
}

/**
 * The anchor names set inline on an element.
 * @param {Element} anchor
 * @returns {string[]}
 */
function anchorNames(anchor) {
  return String(/** @type {HTMLElement} */ (anchor).style?.getPropertyValue('anchor-name') ?? '')
    .split(',').map((name) => name.trim()).filter((name) => name && name !== 'none');
}

/** @param {string} placement @param {boolean} rtl @returns {string} */
function positionArea(placement, rtl) {
  return {
    'bottom-start': rtl ? 'bottom span-left' : 'bottom span-right',
    'bottom-end': rtl ? 'bottom span-right' : 'bottom span-left',
    'top-start': rtl ? 'top span-left' : 'top span-right',
    'top-end': rtl ? 'top span-right' : 'top span-left',
    'right-start': 'right span-bottom',
    'right-end': 'right span-top',
    'left-start': 'left span-bottom',
    'left-end': 'left span-top',
    bottom: 'bottom',
    top: 'top',
    right: 'right',
    left: 'left'
  }[placement];
}

/**
 * @param {Element} anchor
 * @param {HTMLElement} floating
 * @param {Required<PositionOptions>} options
 * @returns {void}
 */
function updateFallback(anchor, floating, { placement, offset, flip, matchWidth }) {
  const anchorRect = anchor.getBoundingClientRect();
  if (matchWidth) floating.style.minWidth = `${anchorRect.width}px`;
  const floatingRect = floating.getBoundingClientRect();
  // The untransformed size: an entrance scale in progress must not skew the origin.
  const width = floating.offsetWidth || floatingRect.width;
  const height = floating.offsetHeight || floatingRect.height;
  const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
  const viewportHeight = document.documentElement.clientHeight || window.innerHeight;
  let actualPlacement = placement;
  const side = placementSide(placement);
  const bottomY = anchorRect.bottom + offset;
  const topY = anchorRect.top - offset - floatingRect.height;
  const rightX = anchorRect.right + offset;
  const leftX = anchorRect.left - offset - floatingRect.width;

  if (flip) {
    if (side === 'bottom' && bottomY + floatingRect.height > viewportHeight && topY >= 0) {
      actualPlacement = flipPlacement(placement, 'bottom', 'top');
    } else if (side === 'top' && topY < 0 && bottomY + floatingRect.height <= viewportHeight) {
      actualPlacement = flipPlacement(placement, 'top', 'bottom');
    } else if (side === 'right' && rightX + floatingRect.width > viewportWidth && leftX >= 0) {
      actualPlacement = flipPlacement(placement, 'right', 'left');
    } else if (side === 'left' && leftX < 0 && rightX + floatingRect.width <= viewportWidth) {
      actualPlacement = flipPlacement(placement, 'left', 'right');
    }
  }

  const actualSide = placementSide(actualPlacement);
  let left;
  let top;
  if (actualSide === 'bottom' || actualSide === 'top') {
    const rtl = getComputedStyle(anchor).direction === 'rtl';
    if (actualPlacement.endsWith('-end')) {
      left = rtl ? anchorRect.left : anchorRect.right - floatingRect.width;
    } else if (actualPlacement.endsWith('-start')) {
      left = rtl ? anchorRect.right - floatingRect.width : anchorRect.left;
    } else left = anchorRect.left + (anchorRect.width - floatingRect.width) / 2;
    top = actualSide === 'bottom' ? bottomY : topY;
  } else {
    left = actualSide === 'right' ? rightX : leftX;
    if (actualPlacement.endsWith('-end')) top = anchorRect.bottom - floatingRect.height;
    else if (actualPlacement.endsWith('-start')) top = anchorRect.top;
    else top = anchorRect.top + (anchorRect.height - floatingRect.height) / 2;
  }
  const x = Math.round(clamp(left, 0, Math.max(0, viewportWidth - floatingRect.width)));
  const y = Math.round(clamp(top, 0, Math.max(0, viewportHeight - floatingRect.height)));
  floating.style.left = `${x}px`;
  floating.style.top = `${y}px`;
  writeOrigin(floating, positionOrigin(anchorRect, { left: x, top: y, width, height }));
}

/**
 * Where a floating element grows from: the anchor's centre clamped into the floating box, relative
 * to that box. Below its anchor that is a point on its top edge under the trigger; flipped above,
 * on its bottom edge; beside the anchor, on the near side.
 * @param {{left: number, top: number, width: number, height: number}} anchorRect The anchor's box.
 * @param {{left: number, top: number, width: number, height: number}} floatingRect The floating
 *   element's untransformed box.
 * @returns {{x: number, y: number}} Pixels from the floating box's top-left corner.
 */
export function positionOrigin(anchorRect, floatingRect) {
  const width = Math.max(0, floatingRect.width);
  const height = Math.max(0, floatingRect.height);
  return {
    x: Math.round(clamp(anchorRect.left + anchorRect.width / 2 - floatingRect.left, 0, width)),
    y: Math.round(clamp(anchorRect.top + anchorRect.height / 2 - floatingRect.top, 0, height))
  };
}

/**
 * Measures and writes the origin from the rendered boxes. The floating box is taken at its layout
 * size around its rendered centre, so a scale in progress does not move the edge it grows from.
 * @param {Element} anchor
 * @param {HTMLElement} floating
 * @returns {void}
 */
function measureOrigin(anchor, floating) {
  const anchorRect = anchor.getBoundingClientRect();
  const rendered = floating.getBoundingClientRect();
  const width = floating.offsetWidth || rendered.width;
  const height = floating.offsetHeight || rendered.height;
  const left = rendered.left + rendered.width / 2 - width / 2;
  const top = rendered.top + rendered.height / 2 - height / 2;
  writeOrigin(floating, positionOrigin(anchorRect, { left, top, width, height }));
}

/** @param {HTMLElement} floating @param {{x: number, y: number}} origin @returns {void} */
function writeOrigin(floating, { x, y }) {
  floating.style.setProperty(ORIGIN_PROPERTY, `${x}px ${y}px`);
}

/** @param {string} placement @returns {'top'|'bottom'|'left'|'right'} */
function placementSide(placement) {
  return /** @type {'top'|'bottom'|'left'|'right'} */ (placement.split('-')[0]);
}

/**
 * @param {string} placement
 * @param {'top'|'bottom'|'left'|'right'} from
 * @param {'top'|'bottom'|'left'|'right'} to
 * @returns {Placement}
 */
function flipPlacement(placement, from, to) {
  return /** @type {Placement} */ (placement.replace(from, to));
}

/** @param {HTMLElement} element @returns {void} */
function showPopover(element) {
  if (typeof element.showPopover !== 'function') return;
  try {
    element.showPopover();
  } catch {
    // A disconnected, already-open, or transitioning popover cannot be shown.
  }
}

/** @param {HTMLElement} element @returns {void} */
function hidePopover(element) {
  if (typeof element.hidePopover !== 'function') return;
  try {
    element.hidePopover();
  } catch {
    // A disconnected or already-hidden popover is absent from the top layer.
  }
}

/** @param {Element} element @param {string} name @param {string|null} value @returns {void} */
function restoreAttribute(element, name, value) {
  if (value === null) element.removeAttribute(name);
  else element.setAttribute(name, value);
}
