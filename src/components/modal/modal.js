import { Component } from '../../core/component.js';
import { h } from '../../core/dom.js';
import { connectedOverlayHost, overlayScope } from '../../core/overlay-host.js';
import { endLeaving, hideLeaving } from '../../core/leaving.js';
import { afterMotion } from '../../core/motion.js';
import { overlayStack, pushOverlay } from '../../core/overlay-stack.js';
import { replaceContent } from '../../internal/overlay-content.js';
import { closeDialog, isBackdropClick, isDialogOpen, matchesState, showDialogModal } from './native-dialog.js';

/**
 * Controls initial focus may be placed on: what a reader reaches with Tab, rather than everything
 * the platform will focus programmatically.
 */
const FOCUSABLE_SELECTOR = [
  'a[href]', 'button:not([disabled])', 'input:not([disabled])', 'select:not([disabled])',
  'textarea:not([disabled])', '[contenteditable="true"]', '[tabindex]:not([tabindex="-1"])'
].join(',');

/** The viewport `fullscreen: 'auto'` fills: narrower than this a floating panel is mostly margin. */
const SMALL_SCREEN = '(max-width: 639.98px)';

/**
 * When a dialog fills the screen instead of floating over the page: `'auto'` while the viewport is
 * narrower than 640px, `'always'`, or `false` for never.
 * @typedef {'auto'|'always'|false} ModalFullscreen
 */
/**
 * @typedef {Object} ModalOptions
 * @property {Node|string|number|{toElement: () => Node|null}|null} [content=null] Modal content.
 * @property {string|number} [width='auto'] CSS width, or a pixel width when numeric.
 * @property {ModalFullscreen} [fullscreen=false] When the dialog fills the screen. It then stands on
 *   an opaque surface and carries `data-fullscreen`; its width applies again as soon as it floats.
 * @property {boolean} [closable=true] Whether Escape may close the modal.
 * @property {boolean} [lightDismiss=false] Whether a backdrop click closes the modal. Like every
 *   dismissal by the reader, it raises a preventable `cancel` first.
 * @property {boolean} [destroyOnClose=false] Whether to destroy the modal after it closes.
 * @property {Element|string|null} [scope=null] Element whose nearest Zx theme scope owns the overlay; defaults to the opener. Resolved on every open, so a scope connected after construction still owns it.
 * @property {(event: CustomEvent<Record<string, never>>) => void} [onopen] Open event listener.
 * @property {(event: CustomEvent<{result: unknown}>) => void} [onclose] Close event listener.
 * @property {(event: CustomEvent<{result: unknown}>) => void} [onclosed] Listener for the end of the exit.
 * @property {(event: CustomEvent<ModalCancelDetail>) => void} [oncancel] Cancel event listener.
 */
/**
 * What the reader did to ask for dismissal: pressed Escape, used a header close button, chose a
 * footer button whose action is `'cancel'`, clicked the backdrop, pressed outside a non-modal
 * overlay, or dragged it away.
 * @typedef {'escape'|'close-button'|'button'|'backdrop'|'outside'|'drag'} ModalDismissReason
 */
/** @typedef {{reason: ModalDismissReason}} ModalCancelDetail */

/**
 * Thin native-dialog overlay with lifecycle-safe content and dismissal behavior.
 * The constructor always creates and appends a new dialog; its target argument is ignored.
 *
 * Accessibility is the platform's wherever the platform has an answer. The root is a real
 * `<dialog>` and `_show()` presents it with `showModal()`, so focus containment, the inertness of
 * everything behind it, Escape, the top layer and the implicit `dialog` role all come from the
 * browser — there is no hand-written focus trap here, and adding one on top of `:modal` would be
 * two traps fighting over the same Tab key. What the platform leaves undone is the rest of this
 * class's accessibility work: it stops initial focus at the panel instead of the first control,
 * and it restores focus to the opener only for its own native presentation, not for the popover
 * one a non-modal subclass uses.
 * @fires Modal#open
 * @fires Modal#close
 * @fires Modal#closed
 * @fires Modal#cancel
 * @extends {Component<ModalOptions>}
 */
export class Modal extends Component {
  static cssName = 'modal';

  /** @type {Readonly<ModalOptions>} */
  static defaults = {
    content: null,
    width: 'auto',
    fullscreen: false,
    closable: true,
    lightDismiss: false,
    destroyOnClose: false,
    scope: null
  };

  /** @type {Map<number, {result: unknown}>} */
  #pendingResults = new Map();
  #destroying = false;
  #presentation = 0;
  /** @type {number[]} */
  #nativeClosingPresentations = [];
  /** @type {Element|null} Element that had focus when the overlay was opened. */
  #opener = null;
  /** @type {import('../../core/overlay-stack.js').OverlayHandle|null} Entry on the overlay stack while shown. */
  #overlay = null;
  /** Whether the `open` attribute stands in for a `showModal()` the platform does not have. */
  #attributeModal = false;
  /** Whether the press the next `click` completes began on the backdrop. */
  #backdropPress = false;
  /** Set once `destroy()` has finished; a close queued before it then settles nothing. */
  #destroyed = false;
  /** The close whose exit is not over yet: its result, until `closed` reports it. */
  #leaving = /** @type {{result: unknown}|null} */ (null);
  /** Stops waiting for that exit. */
  #cancelExit = /** @type {(() => void)|null} */ (null);

  /**
   * Creates a modal in the configured theme scope, or at document level when none is present.
   * @param {Element|string|null} [_target=null] Ignored; Modal always owns its root dialog.
   * @param {ModalOptions} [options={}] Modal options.
   */
  constructor(_target = null, options = {}) {
    super(null, options);
    this.#setWidth(this.options.width);
    replaceContent(this.refs.content, this.options.content);
    this.#watchScreen(this.options.fullscreen);

    /*
     * Escape on a modal presentation is answered here rather than by the browser's close request.
     * A browser stops honouring a prevented `cancel` once close requests repeat without other
     * interaction, which would let a third Escape through an "unsaved changes" guard; a cancelled
     * keydown never becomes a close request at all. The listener sits on `window`, the last stop
     * of the bubble, so everything that may use the key first has had it: a popup inside the
     * dialog, the overlay stack, an application's own `document` handler. Whatever they prevented
     * is not ours. Only the topmost modal answers, so a dialog opened above this one — the
     * library's or the application's — keeps its key.
     */
    if (typeof window !== 'undefined') this.listen(window, 'keydown', (event) => {
      const key = /** @type {KeyboardEvent} */ (event);
      if (key.key !== 'Escape' || key.defaultPrevented || key.isComposing) return;
      if (!this.isOpen() || !this._isModal()) return;
      const topmost = topmostModalFor(key);
      if (topmost && topmost !== this.el) return;
      // Reported before the key is cancelled: a `cancel` listener may ask whether something else
      // had already claimed this keydown, and our own claim must not answer for it.
      if (this.options.closable) this._requestDismiss('escape');
      else this.emit('cancel', { reason: 'escape' });
      key.preventDefault();
    });
    /*
     * The platform's own close request, for what is not a keydown this class saw: a back gesture,
     * an Escape pressed mid-composition, an assistive-technology dismiss. The browser may make
     * such a request non-cancelable, and then the dialog closes whatever a listener says.
     */
    this.listen(this.el, 'cancel', (event) => {
      const cancelEvent = this.emit('cancel', { reason: 'escape' });
      if (!this.options.closable || cancelEvent.defaultPrevented) event.preventDefault();
    });
    this.listen(this.el, 'close', () => {
      this._settleClose(this.#nativeClosingPresentations.shift());
    });
    /*
     * A backdrop click is a press that starts and ends on the backdrop. The `click` alone cannot
     * tell: a press inside the panel — selecting text in a field — dragged out and released over
     * the backdrop dispatches its `click` on the dialog, outside the panel's box.
     */
    this.listen(this.el, 'pointerdown', (event) => {
      this.#backdropPress = event.target === this.el && isBackdropClick(this.el, /** @type {MouseEvent} */ (event));
    });
    this.listen(this.el, 'click', (event) => {
      const pressed = this.#backdropPress;
      this.#backdropPress = false;
      if (!this.options.lightDismiss || !pressed || event.target !== this.el
        || !isBackdropClick(this.el, /** @type {MouseEvent} */ (event))) return;
      this._requestDismiss('backdrop');
    });
    /*
     * One listener for every close path, because `close` is the one event all four converge on:
     * a footer button and a programmatic `close()` go through `_dismiss()`, Escape and a native
     * dismissal arrive as the platform's own `close`, and light dismiss calls `close()` itself.
     * A subclass that traps focus registers its own restore after this one and so wins, which is
     * what keeps `Sheet`'s trap authoritative over its own capture.
     */
    this.on('close', () => this.#restoreFocus());
  }

  /**
   * Element the owned dialog is appended to. Overridden by subclasses that live inside a host
   * rather than at the document level.
   *
   * Called from `render()`, which the base constructor runs before any subclass field
   * initializers, so an override may read `this.options` but must not touch instance state.
   * @returns {Element}
   */
  mountTarget() {
    // The theme scope, never an open dialog: a dialog opened from inside another stacks above it in
    // the top layer wherever it lives, and nesting it would tie its rendering to the outer one.
    return overlayScope(this.options.scope);
  }

  /**
   * Puts the dialog on screen. Overridden by subclasses that open non-modally.
   *
   * Where the platform has no `showModal()` — a DOM implementation used for unit tests — the dialog
   * is presented through its `open` attribute instead: no top layer and no inertness, but `open()`,
   * `close()`, Escape and the lifecycle events behave the same.
   * @returns {void}
   */
  _show() {
    this.#attributeModal = !showDialogModal(this.el);
  }

  /**
   * Whether the current presentation is the modal one: the platform's `:modal`, or the `open`
   * attribute standing in for `showModal()` where that is missing.
   * @returns {boolean}
   * @protected
   */
  _isModal() {
    return matchesState(this.el, ':modal') || (this.#attributeModal && isDialogOpen(this.el));
  }

  /**
   * Removes the dialog from its current presentation layer.
   * Subclasses may replace native dialog presentation while preserving Modal lifecycle events.
   * @param {string} [result=''] Native string return value.
   * @param {number} [presentation=this.#presentation] Presentation generation being hidden.
   * @returns {void}
   */
  _hide(result = '', presentation = this.#presentation) {
    this.#nativeClosingPresentations.push(presentation);
    try {
      closeDialog(this.el, result);
    } catch (error) {
      this.#nativeClosingPresentations.pop();
      throw error;
    }
  }

  /**
   * Shows a new presentation and gives it a generation of its own. Close events are queued by the
   * platform, so the generation lets an event from an earlier presentation expire harmlessly if
   * the same overlay has already reopened.
   * @returns {void}
   */
  _present() {
    this.#attributeModal = false;
    // Before it shows, so that focus never enters a panel that is still hidden as a leaving one.
    endLeaving(this.el);
    this._show();
    this.#forgetExit();
    this.#presentation += 1;
    this.#syncModality();
  }

  /**
   * Mirrors the presentation's real modality onto the panel as `aria-modal`.
   *
   * Asked of the platform (`:modal`) rather than of an option, so it stays true through every
   * presentation a subclass chooses: `showModal()` is modal, a popover or an in-flow `show()` is
   * not, and a sheet that moves between them is re-answered when it is presented again. The
   * `<dialog>` element already carries the implicit `dialog` role and, while `:modal`, the
   * implicit modal semantics — the attribute states them for assistive technology that reads the
   * markup rather than the top-layer state.
   * @returns {void}
   */
  #syncModality() {
    if (matchesState(this.el, ':modal')) this.el.setAttribute('aria-modal', 'true');
    else if (this.el.getAttribute('aria-modal') === 'true') this.el.removeAttribute('aria-modal');
  }

  /**
   * Describes the current presentation for the overlay stack, or returns null to stay off it.
   *
   * The kind is read from the platform like `aria-modal` is: a `showModal()` dialog is `modal`,
   * and the stack leaves its Escape alone (this class answers it, see the constructor); anything
   * else is `non-modal`, and a subclass presenting that way adds the Escape and outside-press
   * handling it wants.
   * @returns {import('../../core/overlay-stack.js').OverlayEntryOptions|null}
   * @protected
   */
  _overlayEntry() {
    return {
      kind: this._isModal() ? 'modal' : 'non-modal',
      root: this.el,
      owner: this,
      anchor: this.#opener
    };
  }

  /**
   * Asks to close on the reader's behalf: emits a preventable `cancel` naming what they did, and
   * closes unless a listener prevented it. Every dismissal gesture goes through here; `close()`
   * itself stays unconditional, for the application's own decisions.
   * @param {ModalDismissReason} reason What the reader did.
   * @returns {boolean} Whether the overlay is closing.
   * @fires Modal#cancel
   * @protected
   */
  _requestDismiss(reason) {
    if (!this.isOpen()) return false;
    if (this.emit('cancel', { reason }).defaultPrevented) return false;
    this.close();
    return true;
  }

  /**
   * Re-registers the current presentation on the overlay stack: called after every presentation,
   * including a subclass's change of address that bypasses `open()`.
   * @returns {void}
   * @protected
   */
  _syncOverlay() {
    this._releaseOverlay();
    if (!this._isShown()) return;
    const entry = this._overlayEntry();
    if (!entry) return;
    this.#overlay = pushOverlay(entry);
    this.el.dataset.zxOverlayOrder = String(this.#overlay.order);
  }

  /**
   * Takes the overlay off the stack. Safe to call repeatedly.
   * @returns {void}
   * @protected
   */
  _releaseOverlay() {
    const overlay = this.#overlay;
    this.#overlay = null;
    delete (/** @type {HTMLElement} */ (this.el)).dataset.zxOverlayOrder;
    overlay?.release();
  }

  /**
   * Whether a node is inside this overlay or anything opened from it, as the overlay stack sees it.
   * @param {Node|null|undefined} node Candidate.
   * @returns {boolean}
   * @protected
   */
  _overlayContains(node) {
    return this.#overlay ? this.#overlay.contains(node) : this.el.contains(node ?? null);
  }

  /**
   * Hides the current presentation and records which generation its queued close event belongs to.
   * @param {string} [result=''] Native string return value.
   * @returns {void}
   */
  _dismiss(result = '') {
    this._hide(result, this.#presentation);
  }

  /**
   * Reports whether the current presentation layer is visible.
   * @returns {boolean}
   */
  _isShown() {
    return isDialogOpen(this.el);
  }

  /**
   * Whether an incoming `close` event is a real dismissal.
   *
   * `close` is dispatched in a queued task, not synchronously. By the time it arrives the overlay
   * may have reopened or crossed presentation layers, so only the event for the current hidden
   * generation may settle state, emit lifecycle events, or trigger `destroyOnClose`.
   * @param {number|undefined} closingPresentation Presentation that produced the event, if known.
   * @returns {boolean}
   */
  _isRealClose(closingPresentation) {
    if (closingPresentation !== undefined && closingPresentation !== this.#presentation) return false;
    return !this._isShown();
  }

  /**
   * Settles one presentation's close without allowing a queued event to invalidate a newer one.
   * Popover-based subclasses call this directly; native dialog events arrive through the listener.
   * @param {number|undefined} closingPresentation Presentation that was hidden, if known.
   * @returns {boolean} Whether this event closed the current presentation.
   */
  _settleClose(closingPresentation) {
    if (this.#destroyed || !this._isRealClose(closingPresentation)) {
      if (closingPresentation !== undefined) this.#pendingResults.delete(closingPresentation);
      return false;
    }
    this.el.dataset.state = 'closed';
    hideLeaving(this.el);
    this._releaseOverlay();
    /*
     * Only the flag this class raised. A subclass presenting non-modally writes
     * `aria-modal="false"` and owns that value across its own presentations.
     */
    if (this.el.getAttribute('aria-modal') === 'true') this.el.removeAttribute('aria-modal');
    const pending = closingPresentation === undefined
      ? undefined
      : this.#pendingResults.get(closingPresentation);
    if (closingPresentation !== undefined) this.#pendingResults.delete(closingPresentation);
    const result = pending ? pending.result : (this.el.returnValue || undefined);
    const leaving = { result };
    this.#leaving = leaving;
    this.emit('close', { result });
    // A listener may have opened the dialog again, or destroyed it, which reports the end itself.
    if (this.#leaving === leaving && !this.#destroying) {
      this.#cancelExit = afterMotion(this.el, () => this.#finishClose());
    }
    return true;
  }

  /**
   * Reports the end of an exit, once per close, and destroys the dialog when it asked for that:
   * removing it any earlier would cut the exit short. A dialog opened again meanwhile is not
   * leaving any more; its next close starts over.
   * @returns {void}
   * @fires Modal#closed
   */
  #finishClose() {
    const leaving = this.#leaving;
    this.#forgetExit();
    if (!leaving) return;
    this.emit('closed', { result: leaving.result });
    if (this.options.destroyOnClose && !this.#destroying && !this._isShown()) this.destroy();
  }

  /** Stops waiting for an exit, without reporting its end. @returns {void} */
  #forgetExit() {
    this.#cancelExit?.();
    this.#cancelExit = null;
    this.#leaving = null;
    endLeaving(this.el);
  }

  /**
   * Returns focus to whatever held it when the overlay opened.
   *
   * A closing `<dialog>` restores focus itself, but only for its own native presentation and only
   * while the opener is still where it was; doing it here covers the popover presentation a
   * non-modal subclass uses, and covers `destroyOnClose`, which takes the opener's document
   * position out from under the platform's own restore.
   * @returns {void}
   */
  #restoreFocus() {
    const opener = /** @type {HTMLElement|null} */ (this.#opener);
    this.#opener = null;
    if (opener?.isConnected && typeof opener.focus === 'function') opener.focus();
  }

  /**
   * Places initial focus inside the panel.
   *
   * `showModal()` focuses an `autofocus` control when the content declares one and otherwise stops
   * at the dialog element, which leaves a reader one Tab short of the first control. This keeps
   * that preference — so a `Dialog` footer button marked `autofocus` still wins — and then falls
   * through to the first focusable descendant, with the panel itself as the last resort so focus
   * is never left outside the overlay.
   * @returns {void}
   */
  _focusInitial() {
    if (!this.isOpen()) return;
    const target = initialFocusTarget(this.el);
    if (target) {
      target.focus();
      return;
    }
    this._focusPanel();
  }

  /**
   * Puts focus on the panel itself, where no control in it can take it.
   *
   * It is made focusable only for that: `tabindex="-1"` is programmatic focus, so it adds nothing to
   * the Tab order, and `data-zx-focus="container"` (set in `render()`) keeps the focus ring off the
   * surface.
   * @returns {void}
   */
  _focusPanel() {
    const panel = /** @type {HTMLElement} */ (this.el);
    if (!panel.hasAttribute('tabindex')) panel.setAttribute('tabindex', '-1');
    panel.focus({ preventScroll: true });
  }

  /**
   * Creates the owned native dialog.
   * @returns {HTMLDialogElement}
   */
  render() {
    const dialog = /** @type {HTMLDialogElement} */ (h('dialog', {
      class: 'zx-modal',
      // The panel is a surface, never a control: when it holds focus itself it draws no ring.
      dataset: { zxFocus: 'container' }
    }, h('div', { class: 'zx-modal__content', ref: 'content' })));
    dialog.dataset.state = 'closed';
    this._mountInitial(dialog);
    return dialog;
  }

  /**
   * Gives a freshly rendered dialog its first home.
   *
   * A `scope` that is not in the document yet cannot say which theme it belongs to, and the
   * `<body>` that `mountTarget()` would answer is outside it. The dialog then stays detached and
   * `open()` places it, by which time the scope is in place. Called from `render()`, so it may
   * read `this.options` but no instance state.
   * @param {HTMLDialogElement} dialog The rendered dialog.
   * @returns {void}
   */
  _mountInitial(dialog) {
    if (this.options.scope != null && !connectedOverlayHost(this.options.scope)) return;
    this.mountTarget().append(dialog);
  }

  /**
   * Opens the modal in the browser top layer.
   * @returns {this}
   * @fires Modal#open
   */
  open() {
    if (this.isOpen()) return this;
    /*
     * Captured before anything is presented, so it is the element the reader was actually on
     * rather than whatever the overlay is about to focus. A subclass that traps focus before
     * delegating here has already moved it and restores its own capture afterwards.
     */
    this.#opener = document.activeElement instanceof Element ? document.activeElement : null;
    const host = this.mountTarget();
    if (this.el.parentElement !== host) host.append(this.el);
    this.el.returnValue = '';
    try {
      this._present();
    } catch (error) {
      // Nothing was presented, so nothing will close; a capture left behind would outlive its open.
      this.#opener = null;
      throw error;
    }
    this._syncOverlay();
    this.el.dataset.state = 'open';
    this.emit('open');
    // Deferred by one microtask: the platform's own focusing step runs as part of presenting, and
    // this has to be the one that settles, not the one it overwrites.
    queueMicrotask(() => this._focusInitial());
    return this;
  }

  /**
   * Closes the modal with an optional result.
   * @param {unknown} [result] Result included in the close event.
   * @returns {this}
   */
  close(result) {
    if (!this.isOpen()) return this;
    const presentation = this.#presentation;
    this.#pendingResults.set(presentation, { result });
    try {
      this._dismiss(typeof result === 'string' ? result : '');
    } catch (error) {
      this.#pendingResults.delete(presentation);
      throw error;
    }
    return this;
  }

  /**
   * Replaces the modal content without interpreting strings as HTML.
   * @param {Node|string|number|{toElement: () => Node|null}|null} content Content to display.
   * @returns {this}
   */
  setContent(content) {
    replaceContent(this.refs.content, content);
    return this;
  }

  /**
   * Reports whether the native dialog is open.
   * @returns {boolean}
   */
  isOpen() {
    return this._isShown();
  }

  /**
   * Changes the width, open or closed. A dialog that fills the screen takes it once it floats again.
   * @param {string|number} size CSS width, or a pixel width when numeric.
   * @returns {this}
   */
  setSize(size) {
    this.#setWidth(size);
    return this;
  }

  /**
   * Closes and removes the owned dialog. Safe to call repeatedly.
   * @returns {void}
   */
  destroy() {
    if (this.#destroying) return;
    this.#destroying = true;
    if (this.isOpen()) this._dismiss();
    /*
     * A close under way — started just now, or by a `close()` called just before — settles from a
     * queued event that never arrives once listeners are aborted, so it is settled here: `close` is
     * emitted once with that close's result, as on every other close path, and focus goes back to
     * the opener while that listener is still attached.
     */
    if (this.el.dataset.state === 'open') {
      this.#nativeClosingPresentations.length = 0;
      this._settleClose(this.#presentation);
    }
    // The exit ends here: whoever frees what the dialog held on `closed` hears it while it is whole.
    this.#finishClose();
    this._releaseOverlay();
    super.destroy();
    this.#destroyed = true;
  }

  /**
   * Marks the dialog while it fills the screen, following a rotated phone or a resized window.
   * @param {unknown} fullscreen The `fullscreen` option.
   * @returns {void}
   */
  #watchScreen(fullscreen) {
    if (fullscreen === 'always') this.el.toggleAttribute('data-fullscreen', true);
    if (fullscreen !== 'auto' || typeof matchMedia !== 'function') return;
    const small = matchMedia(SMALL_SCREEN);
    const sync = () => this.el.toggleAttribute('data-fullscreen', small.matches);
    this.listen(small, 'change', sync);
    sync();
  }

  /** @param {string|number} width @returns {void} */
  #setWidth(width) {
    if (typeof width === 'number' && Number.isFinite(width)) {
      this.el.style.inlineSize = `${Math.max(0, width)}px`;
    } else {
      this.el.style.inlineSize = String(width ?? 'auto');
    }
  }
}

/**
 * Fired after the modal enters the top layer.
 * @event Modal#open
 * @type {CustomEvent<Record<string, never>>}
 */

/**
 * Fired after the native dialog closes. Its exit animation is still running: content that is to go
 * with the dialog goes on `closed`.
 * @event Modal#close
 * @type {CustomEvent<{result: unknown}>}
 */

/**
 * Fired once the exit is over, with the result `close` had — at once where nothing moves — and
 * before `destroyOnClose` or `destroy()` removes the dialog. Every `close` is followed by one,
 * unless the dialog is opened again first.
 * @event Modal#closed
 * @type {CustomEvent<{result: unknown}>}
 */

/**
 * Fired when the reader asks to dismiss the modal — Escape, a header close button, a `'cancel'`
 * footer button, a backdrop click, a press outside a non-modal overlay, a drag — with the gesture
 * in `detail.reason`. Preventing it keeps the modal open. A programmatic `close()` does not raise it.
 * @event Modal#cancel
 * @type {CustomEvent<ModalCancelDetail>}
 */

/**
 * Picks the control initial focus belongs on inside an overlay panel: an `autofocus` control when
 * the content named one, the first focusable descendant otherwise, and null when the panel holds
 * neither and must take focus itself.
 *
 * Candidates in a hidden, `aria-hidden` or `inert` subtree are skipped, because `focus()` on one
 * is a silent no-op: a `Dialog` whose header close button is hidden by `closable: false`, or whose
 * other registered views sit hidden in the same body, would otherwise "focus" nothing at all and
 * leave the reader with no way into the overlay.
 * @param {Element} root Overlay panel.
 * @returns {HTMLElement|null}
 */
export function initialFocusTarget(root) {
  const declared = root.querySelector('[autofocus]:not([disabled])');
  if (declared && isFocusable(declared, root)) return /** @type {HTMLElement} */ (declared);
  for (const candidate of root.querySelectorAll(FOCUSABLE_SELECTOR)) {
    if (isFocusable(candidate, root)) return /** @type {HTMLElement} */ (candidate);
  }
  return null;
}

/**
 * Whether a candidate can take focus from where it sits inside the panel.
 *
 * Duck-typed on `focus` rather than tested against `HTMLElement`, so a focusable SVG or MathML
 * element inside the panel is a candidate rather than a silently skipped one.
 * @param {Element} element Candidate found by the focusable selector.
 * @param {Element} root Panel the search is bounded by.
 * @returns {boolean}
 */
function isFocusable(element, root) {
  if (typeof (/** @type {HTMLElement} */ (element).focus) !== 'function') return false;
  for (let node = /** @type {Element|null} */ (element); node; node = node.parentElement) {
    if (/** @type {HTMLElement} */ (node).hidden) return false;
    if (node.getAttribute('aria-hidden') === 'true') return false;
    if (node.hasAttribute('inert')) return false;
    if (node === root) break;
  }
  return true;
}

/**
 * The modal dialog an Escape keydown belongs to.
 *
 * Everything outside the topmost modal dialog is inert, so a key pressed inside an open modal
 * dialog was pressed in the topmost one — whoever opened it, the library or the application.
 * A key with no such dialog around it (focus on a popup above the dialog, or lost to the body)
 * goes to the modal opened last, which is the overlay stack's order. Document order cannot answer
 * either: a dialog constructed early sits before one constructed later wherever it opens.
 * @param {KeyboardEvent} event Escape keydown.
 * @returns {Element|null}
 */
function topmostModalFor(event) {
  const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
  for (let node = /** @type {any} */ (path[0] ?? event.target); node; node = node.parentNode ?? node.host ?? null) {
    if (node.localName === 'dialog' && matchesState(node, ':modal')) return node;
  }
  return overlayStack.topmostModal();
}
