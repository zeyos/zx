import { STEP, STEP_LARGE, dragAxis, resolveSize } from '../../core/drag-axis.js';
import { focusTrap } from '../../core/keyboard.js';
import { h, resolveElement } from '../../core/dom.js';
import { clamp } from '../../core/util.js';
import { Dialog } from '../dialog/dialog.js';
import { matchesState, showDialog } from '../modal/native-dialog.js';

/** @typedef {'start'|'end'|'top'|'bottom'} SheetSide */
/** @typedef {true|'trap-focus'|false} SheetModality */
/** @typedef {'dim'|'blur'|'none'} SheetBackdrop */

const SIDES = new Set(['start', 'end', 'top', 'bottom']);
const BACKDROPS = new Set(['dim', 'blur', 'none']);
/**
 * Which way a positive pointer delta grows the sheet. A sheet on the `end` edge grows as the
 * pointer moves left, so its handle counts backwards.
 */
const GROW_SIGN = Object.freeze({ start: 1, end: -1, top: 1, bottom: -1 });

/**
 * @typedef {Object} SheetOptions
 * @property {SheetSide} [side='end'] Edge the sheet is anchored to. Logical, so `start` and `end`
 *   follow the writing direction.
 * @property {SheetModality} [modal=true] `true` traps focus, locks page scroll, and blocks pointer
 *   interaction behind a backdrop; `'trap-focus'` traps focus only; `false` leaves the page fully
 *   interactive. Only `true` renders a backdrop — that is what makes the other two non-modal.
 * @property {SheetBackdrop} [backdrop='dim'] Backdrop treatment, applied only when `modal` is
 *   `true`. `'blur'` reads `--zx-overlay-blur`.
 * @property {string|number|null} [size=null] Size along the sheet's own axis — width for
 *   `start`/`end`, height for `top`/`bottom`. A number is pixels, a string is any CSS length. Null
 *   keeps the per-side default.
 * @property {boolean} [closeButton=true] Whether the header shows its close control. Independent of
 *   `closable`, so a sheet can offer Escape without an ✕, or the reverse. When false the control is
 *   not displayed, not focusable, and closes nothing.
 * @property {boolean} [resizable=false] Whether the inner edge may be dragged to resize the sheet.
 * @property {number} [min=160] Smallest the sheet may be dragged to, in pixels.
 * @property {number|null} [max=null] Largest it may be dragged to; null means the viewport.
 * @property {boolean|'auto'} [handle='auto'] Whether to show a grab handle on the inner edge.
 *   `'auto'` shows one for `top` and `bottom` sheets, which is what makes them read as drawers.
 * @property {Array<number|string>|null} [snap=null] Detents the sheet settles on. A number at or
 *   below 1 is a fraction of the viewport along the sheet's axis, anything larger is pixels, and a
 *   string is any CSS length `resolveSize` understands (`'320px'`, `'90%'`).
 * @property {import('../dialog/dialog.js').DialogTitle} [title=''] Header title: text, or a node.
 * @property {Node|string|number|{toElement: () => Node|null}|null} [content=null] Body content.
 * @property {import('../dialog/dialog.js').DialogButton[]} [buttons=[]] Footer buttons.
 * @property {boolean} [closable=true] Whether Escape may close the sheet.
 * @property {boolean} [lightDismiss=true] Whether a click outside closes the sheet — the backdrop
 *   when modal, a document-level pointer press when not.
 * @property {boolean} [destroyOnClose=false] Whether to destroy the sheet after it closes.
 * @property {Element|string|null} [scope=null] Element whose nearest Zx theme scope owns a floating sheet; defaults to the opener.
 * @property {(event: CustomEvent<Record<string, never>>) => void} [onopen] Open event listener.
 * @property {(event: CustomEvent<{result: unknown}>) => void} [onclose] Close event listener.
 * @property {(event: CustomEvent<{result: unknown}>) => void} [onclosed] Listener for the end of the exit.
 * @property {(event: CustomEvent<import('../modal/modal.js').ModalCancelDetail>) => void} [oncancel] Cancel event listener.
 * @property {(event: CustomEvent<{size: number, ratio: number}>) => void} [onresize] Resize listener.
 * @property {(event: CustomEvent<{docked: boolean, dock: import('../dock/dock.js').Dock|null}>) => void} [ondockchange] Dock-state listener.
 */

/**
 * Edge-anchored surface: a Dialog that attaches to one side of the viewport instead of floating in
 * the middle. One primitive covers both side sheets and mobile drawers; only the edge differs.
 *
 * Extends `Dialog` rather than reimplementing it, so the header, footer buttons, switchable views,
 * and focus restoration all come from the same structured-dialog foundation.
 *
 * Modality is a three-way choice rather than a boolean because the three real behaviours do not
 * collapse into two: a modal sheet delegates focus containment, page inertness, and Escape to the
 * browser via `showModal()`; floating non-modal sheets use the manual Popover top layer so a
 * transformed or clipped application scope cannot displace them, and re-implement only what they
 * still want. Docked sheets remain native non-modal dialogs in flow. That is also why `backdrop`
 * applies only to `modal: true`: painting one for either non-modal mode would make the sheet look
 * blocking while it is not.
 * @fires Sheet#open
 * @fires Sheet#close
 * @fires Sheet#closed
 * @fires Sheet#cancel
 * @fires Sheet#resize
 * @fires Sheet#dockchange
 */
export class Sheet extends Dialog {
  static cssName = 'sheet';

  /**
   * A sheet's `size` is any CSS length along its axis, wider than Dialog's presets, so the static
   * side is typed loosely there to stay assignable to Dialog's.
   * @type {Readonly<SheetOptions & {size?: any}>}
   */
  static defaults = {
    side: 'end',
    modal: true,
    backdrop: 'dim',
    size: null,
    closeButton: true,
    resizable: false,
    min: 160,
    max: null,
    handle: 'auto',
    snap: null,
    // A sheet is a transient surface, so dismissal is on by default — Modal's is not.
    lightDismiss: true
  };

  /** @type {{activate: () => void, deactivate: () => void}|null} */
  #trap = null;
  /** @type {ReturnType<typeof dragAxis>|null} */
  #drag = null;
  /** Size when the current drag began, in pixels. */
  #dragStart = 0;

  /**
   * Creates an edge-anchored sheet.
   * @param {Element|string|null} [_target=null] Ignored; Sheet always owns its root.
   * @param {SheetOptions} [options={}] Sheet options.
   */
  constructor(_target = null, options = {}) {
    super(null, options);
    /*
     * Assigned here rather than declared as a class field: `render()` runs inside the base
     * constructor, before field initializers, and `mountTarget()` is called from there. A declared
     * field would be undefined at best and a private one would throw.
     */
    this._dock = null;
    /** @type {Element|null} The element focus was on when the current `open()` began. */
    this._openedFrom = null;
    this.setSide(this.options.side);
    this.el.dataset.backdrop = BACKDROPS.has(this.options.backdrop) ? this.options.backdrop : 'dim';
    this.el.dataset.modality = modality(this.options.modal);

    /*
     * Registered after Dialog's own restore listener, so focus lands on the opener either way:
     * the trap captured the same element, because `open()` activates it before the sheet shows.
     */
    this.on('close', () => this.#trap?.deactivate());
    // A sheet that was hosted inside a modal it was opened from goes home once it closes, so it
    // neither sits in that dialog's focus search nor goes with the dialog when it is removed.
    this.on('close', () => {
      const home = super.mountTarget();
      if (!this._dock && this.el.parentElement !== home && this.el.parentElement?.closest('dialog')) home.append(this.el);
    });

    if (this.#wantsHandle()) this.#buildHandle();
  }

  /** @returns {boolean} */
  #wantsHandle() {
    const handle = this.options.handle;
    const side = this.getSide();
    const shown = handle === true || (handle === 'auto' && (side === 'top' || side === 'bottom'));
    return Boolean(this.options.resizable) || Array.isArray(this.options.snap) || shown;
  }

  /**
   * Adds the grab handle on the inner edge and wires it to the shared axis-drag engine.
   *
   * Resizing, moving between detents, and swiping to dismiss are one gesture, not three: all of
   * them are "the sheet got bigger or smaller", and which one a drag turns out to be is decided
   * once, when the pointer settles.
   * @returns {void}
   */
  #buildHandle() {
    const vertical = this.getSide() === 'top' || this.getSide() === 'bottom';
    const handle = h('div', {
      class: 'zx-sheet__handle',
      ref: 'handle',
      role: 'separator',
      tabindex: 0,
      ariaOrientation: vertical ? 'horizontal' : 'vertical',
      ariaLabel: this._message('sheet.resize', 'Resize sheet')
    });
    this.el.append(handle);
    this.refs.handle = handle;
    this.#syncHandleAria();

    this.#drag = dragAxis(handle, {
      orientation: vertical ? 'vertical' : 'horizontal',
      // While docked the dock's own divider owns resizing, so the sheet's handle stands down.
      disabled: () => this.isDocked(),
      onStart: () => {
        this.#dragStart = this.getSize();
        this.el.dataset.dragging = 'true';
      },
      onMove: (delta) => this.#dragTo(delta, false),
      onEnd: (delta, moved) => {
        delete this.el.dataset.dragging;
        if (moved) this.#dragTo(delta, true);
      },
      onStep: (direction, large) => {
        /*
         * `#dragTo` applies the grow sign itself, so the step goes in as a raw pointer delta:
         * ArrowLeft on an `end` sheet is a negative delta, which that sign turns into growth.
         */
        this.#dragStart = this.getSize();
        this.#dragTo(direction * (large ? STEP_LARGE : STEP), true);
      }
    });
  }

  /**
   * Applies a pointer delta as a new size, and on settle decides what the gesture meant.
   * @param {number} delta Pixels travelled along the axis since the drag began.
   * @param {boolean} settle Whether the pointer has been released.
   * @returns {void}
   */
  #dragTo(delta, settle) {
    const total = this.#axisTotal();
    const { min, max: bound } = this.#bounds(total);
    /*
     * A sheet that is neither `resizable` nor snapping still has a draggable handle — that is what
     * makes a drawer dismissible — but the gesture may only take size away, never add it. Growing
     * one by dragging when nothing asked for resizing would contradict `resizable: false`.
     */
    const free = Boolean(this.options.resizable) || this.#detents(total).length > 0;
    const max = free ? bound : Math.min(bound, this.#dragStart);
    const next = clamp(this.#dragStart + delta * GROW_SIGN[this.getSide()], 0, max);
    if (!settle) {
      // Below the minimum the sheet still follows the pointer, so a dismissing swipe is visible
      // rather than pinned in place until it suddenly disappears.
      this._applySize(next);
      this.#syncHandleAria();
      return;
    }
    if (this.options.closable && next < min / 2) {
      // Restored first, so a prevented dismissal leaves the sheet at the size it had.
      this._applySize(this.#dragStart);
      this.#syncHandleAria();
      this._requestDismiss('drag');
      return;
    }
    const detents = this.#detents(total);
    const settled = detents.length > 0 ? nearest(next, detents) : next;
    this._applySize(clamp(settled, min, max));
    this.#syncHandleAria();
    this.emit('resize', { size: this.getSize(), ratio: total > 0 ? this.getSize() / total : 0 });
  }

  /**
   * Moves to one of the configured detents.
   * @param {number|string} target Detent index, or one of the `snap` values.
   * @returns {this}
   * @fires Sheet#resize
   */
  snapTo(target) {
    const total = this.#axisTotal();
    const detents = this.#detents(total);
    if (detents.length === 0) return this;
    const size = typeof target === 'number' && Number.isInteger(target) && target >= 0
      && target < detents.length
      ? detents[target]
      : resolveDetent(target, total);
    if (!Number.isFinite(size)) return this;
    const { min, max } = this.#bounds(total);
    this._applySize(clamp(size, min, max));
    this.#syncHandleAria();
    this.emit('resize', { size: this.getSize(), ratio: total > 0 ? this.getSize() / total : 0 });
    return this;
  }

  /**
   * Returns the sheet's current size along its own axis, in pixels.
   * @returns {number}
   */
  getSize() {
    const rect = this.el.getBoundingClientRect();
    const vertical = this.getSide() === 'top' || this.getSide() === 'bottom';
    return vertical ? rect.height : rect.width;
  }

  /**
   * A sheet's header button follows `closeButton`, not `closable`: Escape and the ✕ are separate.
   * @returns {boolean}
   * @protected
   */
  _hasCloseButton() {
    return Boolean(this.options.closeButton);
  }

  /**
   * Resolves a translated string, falling back to English when no translator knows the key.
   * @param {string} key Message key.
   * @param {string} fallback English default.
   * @returns {string}
   */
  _message(key, fallback) {
    const message = this.msg(key);
    return message === key ? fallback : message;
  }

  /** @returns {number} */
  #axisTotal() {
    const vertical = this.getSide() === 'top' || this.getSide() === 'bottom';
    return vertical ? window.innerHeight : window.innerWidth;
  }

  /** @param {number} total @returns {{min: number, max: number}} */
  #bounds(total) {
    const detents = this.#detents(total);
    const declared = Math.max(0, Number(this.options.min) || 0);
    const max = this.options.max == null ? total : Math.min(total, Number(this.options.max) || total);
    // With detents the smallest one is the real floor; `min` still applies underneath it.
    const min = detents.length > 0 ? Math.max(declared, Math.min(...detents)) : declared;
    return { min: Math.min(min, max), max };
  }

  /** @param {number} total @returns {number[]} */
  #detents(total) {
    const snap = this.options.snap;
    if (!Array.isArray(snap)) return [];
    return snap.map((value) => resolveDetent(value, total))
      .filter((value) => Number.isFinite(value) && value > 0)
      .sort((a, b) => a - b);
  }

  /** @returns {void} */
  #syncHandleAria() {
    const handle = this.refs.handle;
    if (!handle) return;
    const total = this.#axisTotal();
    const { min, max } = this.#bounds(total);
    handle.setAttribute('aria-valuenow', String(Math.round(this.getSize())));
    handle.setAttribute('aria-valuemin', String(Math.round(min)));
    handle.setAttribute('aria-valuemax', String(Math.round(max)));
  }

  /**
   * Where the dialog lives: the owning dock while adopted, the document otherwise.
   * @returns {Element}
   */
  mountTarget() {
    if (this._dock) return this._dock.el;
    /*
     * A floating non-modal sheet opened from inside a modal dialog lives inside that dialog: its
     * popover still rises above it, but outside the dialog's subtree `showModal()` would leave it
     * inert. Only asked while opening — `this.el` is unset during `render()` — so a sheet at rest
     * stays in its theme scope. A modal sheet stacks above any dialog wherever it lives.
     */
    if (this.el && this.options.modal !== true) {
      const opener = this._openedFrom ?? resolveElement(this.options.scope);
      const modal = modalAround(opener, this.el);
      if (modal) return modal;
    }
    return super.mountTarget();
  }

  /**
   * Reports whether a dock currently owns this sheet's positioning.
   * @returns {boolean}
   */
  isDocked() {
    return Boolean(this._dock);
  }

  /**
   * Hands positioning to a dock, or takes it back. Called by `Dock.adopt()` and `Dock.release()`;
   * applications go through those rather than here.
   * @param {{el: Element}|null} dock Owning dock, or null to float again.
   * @returns {void}
   * @fires Sheet#dockchange
   */
  _setDock(dock) {
    if (this._dock === dock) return;
    this._dock = dock ?? null;
    this.el.toggleAttribute('data-docked', Boolean(this._dock));
    this._rehost();
    this.emit('dockchange', { docked: Boolean(this._dock), dock: this._dock });
  }

  /**
   * Moves the dialog to its current mount and, when it was open, reopens it there.
   *
   * The close is unavoidable — a dialog cannot cross between presentation layers while open —
   * but it is invisible: Modal's presentation generation drops the stale event, and reopening
   * bypasses `open()` so no lifecycle event is emitted for what is only a change of address.
   * @returns {void}
   */
  _rehost() {
    const wasOpen = this.isOpen();
    if (wasOpen) this._dismiss();
    this.mountTarget().append(this.el);
    if (!wasOpen) return;
    this.el.returnValue = '';
    this._present();
    this.el.dataset.state = 'open';
    this._syncOverlay();
  }


  /**
   * Describes the presentation for the overlay stack. A docked sheet is part of the layout and
   * stays off it.
   *
   * Escape and outside-click are free for a modal dialog and absent for a non-modal one — the
   * browser only wires `cancel` for `showModal()`, and there is no `::backdrop` to click — so a
   * floating non-modal sheet takes both from the stack. That is what makes it aware of what it
   * opened: Escape reaches it only once no popup above it takes the key, and a press inside a menu
   * anchored in the sheet counts as inside the sheet, wherever the menu's panel lives.
   * @returns {import('../../core/overlay-stack.js').OverlayEntryOptions|null}
   * @protected
   */
  _overlayEntry() {
    if (this._dock) return null;
    const entry = super._overlayEntry();
    if (!entry || this.options.modal === true) return entry;
    return {
      ...entry,
      // An Escape pressed outside the sheet and everything it opened is not addressed to it.
      onEscape: (event) => {
        if (!this._overlayContains(/** @type {Node|null} */ (event.target))) return false;
        // Refused, but still reported — and the key stays free for whatever is underneath.
        if (!this.options.closable) {
          this.emit('cancel', { reason: 'escape' });
          return false;
        }
        this._requestDismiss('escape');
        return undefined;
      },
      onOutsidePointer: this.options.lightDismiss ? () => { this._requestDismiss('outside'); } : undefined,
      // Hosted inside a modal that has now closed, the sheet would stay open but never be seen.
      onParentClose: () => {
        const holder = this.el.parentElement?.closest('dialog');
        if (holder && !holder.open && !matchesState(holder, ':popover-open')) this.close();
      }
    };
  }

  /**
   * Opens the sheet, trapping focus first where the modality asks for it.
   * @returns {this}
   * @fires Modal#open
   */
  open() {
    if (this.isOpen()) return this;
    // Read before the trap moves focus: the element the reader was on decides where the sheet lives.
    this._openedFrom = document.activeElement;
    if (this.options.modal === 'trap-focus') {
      this.#trap ??= focusTrap(this.el);
      this.#trap.activate();
    }
    try {
      super.open();
    } finally {
      this._openedFrom = null;
    }
    // The handle is built while the sheet is still closed, where it measures zero; only now is
    // there a real size to report to a screen reader.
    this.#syncHandleAria();
    return this;
  }

  /**
   * Closes the sheet with an optional result.
   * @param {unknown} [result] Result included in the close event.
   * @returns {this}
   */
  close(result) {
    this.#trap?.deactivate();
    return super.close(result);
  }

  /**
   * Moves the sheet to another edge. Takes effect immediately, open or closed.
   * @param {SheetSide} side Edge to anchor to.
   * @returns {this}
   */
  setSide(side) {
    this.el.dataset.side = SIDES.has(side) ? side : 'end';
    return this;
  }

  /**
   * Returns the edge the sheet is anchored to.
   * @returns {SheetSide}
   */
  getSide() {
    return /** @type {SheetSide} */ (this.el.dataset.side);
  }

  /**
   * Resizes the sheet along its own axis.
   * @param {string|number|null} size CSS length, pixel number, or null for the per-side default.
   * @returns {this}
   */
  setSize(size) {
    this._applySize(size);
    return this;
  }

  /**
   * Reports whether focus containment is active.
   * @returns {boolean}
   */
  isModal() {
    return this.options.modal === true;
  }

  /**
   * Sizes the sheet along whichever axis its side implies, by custom property rather than a fixed
   * dimension so the per-side CSS default survives a null.
   *
   * Runs from `Dialog`'s constructor, before this class's field initializers — DOM only.
   * @param {string|number|null} size CSS length, pixel number, or null.
   * @returns {void}
   */
  _applySize(size) {
    // Modal wrote an inline width and Dialog would write a preset one; neither applies to a sheet,
    // and an inline dimension would beat the side rules in the stylesheet.
    this.el.style.removeProperty('inline-size');
    this.el.style.removeProperty('block-size');
    const value = normalizeSize(size);
    if (value === null) this.el.style.removeProperty('--zx-sheet-size');
    else this.el.style.setProperty('--zx-sheet-size', value);
  }

  /**
   * Opens the sheet modally or not, as `modal` asks.
   * @returns {void}
   */
  _show() {
    if (this.options.modal === true && !this._dock) {
      this.el.removeAttribute('popover');
      this.el.removeAttribute('aria-modal');
      super._show();
      return;
    }
    this.el.setAttribute('aria-modal', 'false');
    /*
     * Docked, the sheet is a native non-modal dialog in flow. Floating, it wants the popover top
     * layer; where the platform has no `showPopover()` it is presented the same in-flow way, and
     * without the `popover` attribute, which would otherwise keep it hidden.
     */
    if (this._dock || typeof (/** @type {HTMLElement} */ (this.el)).showPopover !== 'function') {
      this.el.removeAttribute('popover');
      showDialog(this.el);
      return;
    }
    this.el.setAttribute('popover', 'manual');
    /** @type {HTMLElement} */ (this.el).showPopover();
  }

  /**
   * Hides a native dialog or a non-modal Sheet promoted through the popover top layer.
   * @param {string} [result=''] Native string return value.
   * @param {number} [presentation] Presentation generation being hidden.
   * @returns {void}
   */
  _hide(result = '', presentation) {
    if (!matchesState(this.el, ':popover-open')) {
      super._hide(result, presentation);
      return;
    }
    this.el.returnValue = result;
    /** @type {HTMLElement} */ (this.el).hidePopover();
    queueMicrotask(() => this._settleClose(presentation));
  }

  /** @returns {boolean} */
  _isShown() {
    return matchesState(this.el, ':popover-open') || super._isShown();
  }

  /**
   * Releases the focus trap and the owned dialog.
   * @returns {void}
   */
  destroy() {
    this.#trap?.deactivate();
    this.#trap = null;
    this.#drag?.destroy();
    this.#drag = null;
    this._dock?._forget(this);
    this._dock = null;
    super.destroy();
  }
}

/**
 * The open modal dialog around an element, other than the sheet itself, or null.
 * @param {Element|null|undefined} element
 * @param {Element} self
 * @returns {Element|null}
 */
function modalAround(element, self) {
  if (!element || typeof element.closest !== 'function' || self.contains(element)) return null;
  try {
    return element.closest('dialog:modal');
  } catch {
    return null;
  }
}

/**
 * Resolves one `snap` entry. A bare number at or below 1 is a fraction of the axis, which is the
 * convention every drawer library uses; everything else goes through `resolveSize`.
 * @param {number|string} value Detent.
 * @param {number} total Axis extent in pixels.
 * @returns {number}
 */
function resolveDetent(value, total) {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= 1) {
    return value * total;
  }
  return resolveSize(value, total);
}

/** @param {number} value @param {number[]} targets @returns {number} */
function nearest(value, targets) {
  let best = value;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const target of targets) {
    const distance = Math.abs(target - value);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = target;
    }
  }
  return best;
}

/** @param {SheetModality} value @returns {'modal'|'trap-focus'|'none'} */
function modality(value) {
  if (value === true) return 'modal';
  return value === 'trap-focus' ? 'trap-focus' : 'none';
}

/** @param {string|number|null|undefined} size @returns {string|null} */
function normalizeSize(size) {
  if (size === null || size === undefined || size === '') return null;
  if (typeof size === 'number') return Number.isFinite(size) ? `${Math.max(0, size)}px` : null;
  return String(size);
}

/**
 * Sheet resize event.
 * @event Sheet#resize
 * @type {CustomEvent<{size: number, ratio: number}>}
 */

/**
 * Sheet dock-state event.
 * @event Sheet#dockchange
 * @type {CustomEvent<{docked: boolean, dock: import('../dock/dock.js').Dock|null}>}
 */
