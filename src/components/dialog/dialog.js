import { h } from '../../core/dom.js';
import { ICON_SIZE, icon } from '../../core/icons.js';
import { uid } from '../../core/util.js';
import { appendContent, replaceContent } from '../../internal/overlay-content.js';
import { Modal } from '../modal/modal.js';
import { button, setButtonBusy } from '../button/button.js';

/** @typedef {'default'|'primary'|'danger'|'ghost'} DialogButtonKind */
/**
 * @typedef {Object} DialogButton
 * @property {string} label Button label.
 * @property {DialogButtonKind} [kind='default'] Visual button kind.
 * @property {'close'|'cancel'|((dialog: Dialog) => void)} [action='close'] Button action.
 * @property {boolean} [autofocus=false] Whether this button receives initial focus.
 * @property {boolean} [disabled=false] Whether the footer button is disabled.
 * @property {boolean} [busy=false] Whether the button is working on its action: it shows a spinner,
 *   keeps focus, and does nothing.
 * @property {'start'|'end'} [align='end'] `'start'` puts the button at the start of the footer: an
 *   action that is not the dialog's answer, such as "Copy link".
 * @property {import('../button/button.js').ButtonShortcut|string} [shortcut] Visible shortcut hint; the host binds the action.
 */
/**
 * A title: text, or a node where it holds a control or a chip. The dialog is named by its text.
 * @typedef {Node|string|number|{toElement: () => Node|null}|null} DialogTitle
 */
/**
 * @typedef {Object} DialogOptions
 * @property {DialogTitle} [title=''] Dialog title.
 * @property {'sm'|'md'|'lg'|number} [size='md'] Preset or pixel width.
 * @property {import('../modal/modal.js').ModalFullscreen} [fullscreen=false] When the dialog fills
 *   the screen: `'auto'` while the viewport is narrower than 640px, `'always'`, or `false`.
 * @property {DialogButton[]} [buttons=[]] Footer buttons.
 * @property {boolean} [closable=true] Whether Escape and the header button may close the dialog. When false the header button is not rendered as a control at all: it is not displayed, not focusable, and closes nothing.
 * @property {Node|string|number|{toElement: () => Node|null}|null} [content=null] Body content.
 * @property {Element|string|null} [scope=null] Element whose nearest Zx theme scope owns the overlay; defaults to the opener. Resolved on every open, so a scope connected after construction still owns it.
 * @property {(event: CustomEvent<Record<string, never>>) => void} [onopen] Open event listener.
 * @property {(event: CustomEvent<{result: unknown}>) => void} [onclose] Close event listener.
 * @property {(event: CustomEvent<{result: unknown}>) => void} [onclosed] Listener for the end of the exit.
 * @property {(event: CustomEvent<import('../modal/modal.js').ModalCancelDetail>) => void} [oncancel] Cancel event listener.
 */
/**
 * @typedef {Object} DialogViewOptions
 * @property {Node|string|number|{toElement: () => Node|null}|null} content View content.
 * @property {DialogButton[]} [buttons] View-specific footer buttons.
 * @property {DialogTitle} [title] View-specific title.
 */
/**
 * @typedef {Object} DialogView
 * @property {string} key View key.
 * @property {HTMLElement} content View content container.
 * @property {DialogButton[]|null} buttons View-specific buttons, or null to use dialog buttons.
 * @property {DialogTitle} title View-specific title, or null to use the dialog title.
 */
/**
 * @typedef {Object} AlertOptions
 * @property {string} [title=''] Alert title.
 * @property {Node|string|number|null} [message=''] Alert message.
 * @property {string} [okLabel='OK'] Confirmation label.
 */
/**
 * @typedef {Object} ConfirmOptions
 * @property {string} [title=''] Confirmation title.
 * @property {Node|string|number|null} [message=''] Confirmation message.
 * @property {string} [okLabel='OK'] Confirmation label.
 * @property {string} [cancelLabel='Cancel'] Cancellation label.
 * @property {boolean} [danger=false] Whether the confirmation action is dangerous.
 * @property {string|null} [confirmText=null] Text the reader must type before the confirm button
 *   enables — the name of what is about to be deleted, say. The dialog adds an input labelled
 *   "Type <confirmText> to confirm" (message `dialog.typeToConfirm`, `%1` standing for the text),
 *   focuses it, and enables the confirm button, and Enter, only while its value matches exactly,
 *   ignoring surrounding spaces.
 * @property {string|null} [warning=null] One line in the danger colour under the message, such as
 *   "This cannot be undone."
 * @property {Node|string|Array<Node|string>|null} [consequences=null] What goes with it. A list is
 *   drawn as one.
 * @property {(() => unknown)|null} [action=null] Runs when the reader confirms. The dialog stays
 *   open and busy while the returned promise is pending and cannot be dismissed. It then closes and
 *   resolves `true`, or stays open and shows the message of the error the promise rejected with.
 * @property {boolean} [keys=false] Whether Mod+Enter confirms from anywhere in the dialog, with the
 *   key shown on both buttons.
 */
/**
 * @typedef {Object} PromptOptions
 * @property {string} [title=''] Prompt title.
 * @property {Node|string|number|null} [message=''] Prompt message.
 * @property {string} [value=''] Initial input value.
 * @property {string} [placeholder=''] Input placeholder.
 * @property {string} [okLabel='OK'] Confirmation label.
 * @property {string} [cancelLabel='Cancel'] Cancellation label.
 */

/**
 * Structured modal with a title, body, footer actions, and switchable views.
 * @fires Modal#open
 * @fires Modal#close
 * @fires Modal#closed
 * @fires Modal#cancel
 */
export class Dialog extends Modal {
  static cssName = 'dialog';

  /** @type {Readonly<DialogOptions>} */
  static defaults = {
    title: '',
    size: 'md',
    buttons: [],
    closable: true
  };

  /** @type {Map<string, DialogView>} */
  #views = new Map();
  /** @type {DialogView|null} */
  #currentView = null;
  /** @type {DialogButton[]} */
  #baseButtons = [];
  /** @type {DialogTitle} */
  #baseTitle = '';

  /**
   * Creates a structured dialog in the configured theme scope, or at document level when unscoped.
   * @param {Element|string|null} [_target=null] Ignored; Dialog always owns its root.
   * @param {DialogOptions} [options={}] Dialog options.
   */
  constructor(_target = null, options = {}) {
    super(null, options);
    this._applySize(this.options.size);
    this.#baseTitle = keptTitle(this.options.title);
    this.#applyTitle(this.#baseTitle);
    this.#baseButtons = normalizeDialogButtons(this.options.buttons);
    this.#renderButtons(this.#baseButtons);
    this.refs.close.hidden = !this._hasCloseButton();

    this.listen(this.refs.close, 'click', () => {
      // Switched off, the button is not displayed; a click dispatched at it all the same — by a
      // script, or by a stylesheet that shows it again — must not close what was made unclosable.
      if (this._hasCloseButton()) this._requestDismiss('close-button');
    });
    this.listen(this.refs.footer, 'click', (event) => {
      const button = event.target.closest?.('[data-dialog-button]');
      if (!button || !this.refs.footer.contains(button)) return;
      const definition = this.#renderedButtons[Number(button.dataset.dialogButton)];
      if (!definition) return;
      this.#runButton(definition);
    });
  }

  /** @type {DialogButton[]} */
  #renderedButtons = [];

  /**
   * Creates the structured native dialog.
   * @returns {HTMLDialogElement}
   */
  render() {
    const titleId = uid('zx-dialog-title');
    const close = this._message('dialog.close', 'Close');
    const dialog = /** @type {HTMLDialogElement} */ (h('dialog', {
      class: 'zx-modal zx-dialog',
      ariaLabelledby: titleId,
      dataset: { zxFocus: 'container' }
    },
      h('header', { class: 'zx-dialog__header' },
        h('h2', { class: 'zx-dialog__title', id: titleId, ref: 'title' }),
        h('button', {
          class: 'zx-btn zx-dialog__close',
          ref: 'close',
          type: 'button',
          'data-kind': 'ghost',
          ariaLabel: close,
          title: close
        }, icon('x', { size: ICON_SIZE.dismiss }))
      ),
      h('div', { class: 'zx-modal__content zx-dialog__body', ref: 'content' }),
      h('footer', { class: 'zx-dialog__footer', ref: 'footer' })
    ));
    dialog.dataset.state = 'closed';
    this._mountInitial(dialog);
    return dialog;
  }

  /**
   * Opens the dialog and focuses its autofocus control or first focusable descendant.
   * @returns {this}
   */
  open() {
    /*
     * Capturing the opener, placing initial focus and restoring it afterwards are `Modal`'s, so
     * that every overlay built on it is accessible rather than only the structured one. The
     * override stays because the promise is the dialog's: the header close button is the first
     * focusable descendant, and a footer button declared `autofocus` outranks it.
     */
    return super.open();
  }

  /**
   * Sets the title shown in the dialog header.
   * @param {DialogTitle} title Title text, or a node.
   * @returns {this}
   */
  setTitle(title) {
    this.#baseTitle = keptTitle(title);
    this.#applyTitle(this.#baseTitle);
    return this;
  }

  /**
   * Changes the width, open or closed. A dialog that fills the screen takes it once it floats again.
   * @param {'sm'|'md'|'lg'|number} size Preset or pixel width.
   * @returns {this}
   */
  setSize(size) {
    this._applySize(size);
    return this;
  }

  /**
   * Replaces the body content and clears any registered views.
   * @param {Node|string|number|{toElement: () => Node|null}|null} content Body content.
   * @returns {this}
   */
  setContent(content) {
    this.#views.clear();
    this.#currentView = null;
    replaceContent(this.refs.content, content);
    return this;
  }

  /**
   * Replaces the default footer buttons.
   * @param {DialogButton[]} list Button definitions.
   * @returns {this}
   */
  setButtons(list) {
    this.#baseButtons = normalizeDialogButtons(list);
    this.#renderButtons(this.#baseButtons);
    return this;
  }

  /**
   * Changes one button of the footer shown, in place: focus stays on it. A focused button that
   * becomes disabled hands focus to the dialog. The change lasts as long as the list it is in, so
   * a view shown again still has it.
   * @param {number} index The button's place in the list it was given in.
   * @param {Partial<DialogButton>} partial What changes.
   * @returns {this}
   * @throws {RangeError} When the footer has no such button.
   */
  updateButton(index, partial) {
    const list = this.#currentView?.buttons ?? this.#baseButtons;
    const before = list[index];
    if (!before) throw new RangeError(`Unknown dialog button: ${index}`);
    const [next] = normalizeDialogButtons([{ ...before, ...partial }]);
    list[index] = next;
    this.#renderedButtons[index] = next;
    const control = /** @type {HTMLButtonElement} */ (
      this.refs.footer.querySelector(`[data-dialog-button="${index}"]`));
    const focused = control === this.el.ownerDocument.activeElement;
    drawButton(control, next);
    if (next.align !== before.align) this.#orderButtons();
    if (focused && next.disabled) this._focusPanel();
    else if (focused && control !== this.el.ownerDocument.activeElement) control.focus({ preventScroll: true });
    return this;
  }

  /**
   * Adds or replaces a named dialog view. The first view is shown immediately.
   * @param {string} key View key.
   * @param {DialogViewOptions} options View options.
   * @returns {DialogView}
   */
  addView(key, options) {
    const normalizedKey = String(key);
    const existing = this.#views.get(normalizedKey);
    existing?.content.remove();
    const content = h('section', {
      class: 'zx-dialog__view',
      hidden: true,
      ariaHidden: 'true'
    });
    appendContent(content, options?.content ?? null);
    const view = {
      key: normalizedKey,
      content,
      buttons: options && Object.hasOwn(options, 'buttons') ? normalizeDialogButtons(options.buttons ?? []) : null,
      title: options && Object.hasOwn(options, 'title') ? keptTitle(options.title) : null
    };
    this.#views.set(normalizedKey, view);
    if (this.#views.size === 1 || this.#currentView?.key === normalizedKey) this.showView(normalizedKey);
    else this.refs.content.append(content);
    return view;
  }

  /**
   * Shows one registered view and applies its title and buttons.
   * @param {string} key View key.
   * @returns {DialogView}
   */
  showView(key) {
    const view = this.#views.get(String(key));
    if (!view) throw new RangeError(`Unknown dialog view: ${key}`);
    if (!this.#currentView) this.refs.content.replaceChildren();
    for (const candidate of this.#views.values()) {
      if (!candidate.content.isConnected) this.refs.content.append(candidate.content);
      const visible = candidate === view;
      candidate.content.hidden = !visible;
      candidate.content.setAttribute('aria-hidden', String(!visible));
    }
    this.#currentView = view;
    this.#applyTitle(view.title ?? this.#baseTitle);
    this.#renderButtons(view.buttons ?? this.#baseButtons);
    return view;
  }

  /**
   * Returns a registered view.
   * @param {string} key View key.
   * @returns {DialogView|null}
   */
  getView(key) {
    return this.#views.get(String(key)) ?? null;
  }

  /**
   * Opens an alert and resolves after it is dismissed.
   * @param {AlertOptions} [options={}] Alert options.
   * @returns {Promise<void>}
   */
  static alert({ title = '', message = '', okLabel } = {}) {
    return new Promise((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        dialog.close();
        resolve();
      };
      const dialog = new Dialog(null, { title, content: message });
      dialog.setButtons([{
        label: okLabel ?? dialog._message('dialog.ok', 'OK'),
        kind: 'primary',
        action: finish,
        autofocus: true
      }]);
      dialog.once('close', () => {
        if (!settled) {
          settled = true;
          resolve();
        }
        dialog.destroy();
      });
      dialog.open();
    });
  }

  /**
   * Opens a confirmation dialog. With `confirmText` it becomes a type-to-confirm dialog: the
   * confirm button stays disabled until the reader has typed that text. With `action` it does the
   * work itself: it stays open and busy meanwhile, and says so when it fails.
   * @param {ConfirmOptions} [options={}] Confirmation options.
   * @returns {Promise<boolean>} True when confirmed, and the action done; false on Cancel, Escape,
   *   or the close button.
   */
  static confirm({
    title = '', message = '', okLabel, cancelLabel, danger = false, confirmText = null,
    warning = null, consequences = null, action = null, keys = false
  } = {}) {
    return new Promise((resolve) => {
      let settled = false;
      const finish = (value) => {
        if (settled) return;
        settled = true;
        dialog.close(value);
        resolve(value);
      };
      const expected = confirmText == null ? '' : String(confirmText).trim();
      const run = typeof action === 'function' ? action : null;
      const plain = !expected && !run && isEmptyContent(warning) && isEmptyContent(consequences);
      const dialog = new Dialog(null, { title, content: plain ? message : null });
      const input = expected ? /** @type {HTMLInputElement} */ (h('input', {
        class: 'zx-dialog__confirm-input',
        id: uid('zx-dialog-confirm'),
        type: 'text',
        autocomplete: 'off',
        autocapitalize: 'off',
        spellcheck: false,
        autofocus: true
      })) : null;
      const matches = () => !input || typedConfirmation(input.value, expected);
      const failure = run ? h('div', { class: 'zx-dialog__error', role: 'alert', hidden: true }) : null;

      /** @type {Promise<boolean>|null} The action under way, and whether it was done. */
      let running = null;
      /** @param {boolean} busy @returns {void} */
      const setRunning = (busy) => {
        const [cancelControl, acceptControl] = /** @type {NodeListOf<HTMLElement>} */ (
          dialog.refs.footer.querySelectorAll('[data-dialog-button]'));
        // What is about to be switched off cannot keep focus; the busy button can.
        if (busy && [cancelControl, dialog.refs.close].includes(dialog.el.ownerDocument.activeElement)) {
          acceptControl.focus({ preventScroll: true });
        }
        dialog.updateButton(0, { disabled: busy });
        dialog.updateButton(1, { busy });
        dialog.refs.close.disabled = busy;
        if (input) input.readOnly = busy;
      };
      const accept = () => {
        if (settled || running || !matches()) return;
        if (!run) {
          finish(true);
          return;
        }
        failure.hidden = true;
        failure.replaceChildren();
        setRunning(true);
        /** @type {unknown} */
        let reason = null;
        running = new Promise((done) => { done(run()); }).then(() => true, (error) => {
          reason = error;
          return false;
        });
        running.then((done) => {
          running = null;
          if (settled) return;
          setRunning(false);
          if (done) {
            finish(true);
            return;
          }
          failure.append(icon('warning', { size: ICON_SIZE.control }), h('span', {}, errorMessage(reason,
            dialog._message('dialog.actionFailed', 'That did not work. Try again.'))));
          failure.hidden = false;
        });
      };

      // A destructive confirmation starts on the least destructive choice, as the APG alert dialog
      // has it; type-to-confirm starts in its input.
      dialog.setButtons([{
        label: cancelLabel ?? dialog._message('dialog.cancel', 'Cancel'),
        action: () => finish(false),
        autofocus: danger && !expected,
        shortcut: keys ? { label: 'Esc', keys: 'Escape' } : undefined
      }, {
        label: okLabel ?? dialog._message('dialog.ok', 'OK'),
        kind: /** @type {DialogButtonKind} */ (danger ? 'danger' : 'primary'),
        action: accept,
        autofocus: !danger && !expected,
        disabled: Boolean(expected),
        shortcut: keys ? { label: 'Mod+Enter', keys: 'Meta+Enter Control+Enter' } : undefined
      }]);
      if (!plain) {
        dialog.setContent(h('div', { class: 'zx-dialog__confirm' },
          isEmptyContent(message) ? null : h('div', { class: 'zx-dialog__prompt-message' }, message),
          isEmptyContent(warning) ? null : h('p', { class: 'zx-dialog__warning' },
            icon('warning', { size: ICON_SIZE.control }), h('span', {}, String(warning))),
          consequencesBlock(consequences),
          input ? confirmLabel(dialog, input, expected) : null,
          input,
          failure));
      }
      if (input) {
        dialog.listen(input, 'input', () => dialog.updateButton(1, { disabled: !matches() }));
        // Enter confirms only a match; otherwise it does nothing, as the disabled button would.
        dialog.listen(input, 'keydown', (event) => {
          const key = /** @type {KeyboardEvent} */ (event);
          if (key.key !== 'Enter' || key.isComposing || key.metaKey || key.ctrlKey) return;
          key.preventDefault();
          accept();
        });
      }
      if (keys) {
        dialog.listen(dialog.el, 'keydown', (event) => {
          const key = /** @type {KeyboardEvent} */ (event);
          if (key.key !== 'Enter' || key.isComposing || !(key.metaKey || key.ctrlKey)) return;
          // The button that has focus would answer the same press.
          key.preventDefault();
          // Held down since before the dialog opened, it was meant for what opened it.
          if (!key.repeat) accept();
        });
      }
      // Closing would not stop the work, only hide what became of it.
      dialog.on('cancel', (event) => {
        if (running) event.preventDefault();
      });
      dialog.once('close', () => {
        if (!settled) {
          settled = true;
          resolve(running ?? false);
        }
        dialog.destroy();
      });
      dialog.open();
    });
  }

  /**
   * Opens a single-line text prompt.
   * @param {PromptOptions} [options={}] Prompt options.
   * @returns {Promise<string|null>}
   */
  static prompt({
    title = '', message = '', value = '', placeholder = '', okLabel, cancelLabel
  } = {}) {
    return new Promise((resolve) => {
      let settled = false;
      const input = h('input', {
        class: 'zx-dialog__prompt-input',
        value: String(value),
        placeholder: String(placeholder),
        autofocus: true
      });
      const content = h('div', { class: 'zx-dialog__prompt' },
        h('div', { class: 'zx-dialog__prompt-message' }, message),
        input
      );
      const finish = (result) => {
        if (settled) return;
        settled = true;
        dialog.close(result);
        resolve(result);
      };
      const dialog = new Dialog(null, { title, content });
      input.setAttribute('aria-label', String(title || dialog._message('dialog.promptValue', 'Prompt value')));
      dialog.setButtons([
        { label: cancelLabel ?? dialog._message('dialog.cancel', 'Cancel'), action: () => finish(null) },
        { label: okLabel ?? dialog._message('dialog.ok', 'OK'), kind: 'primary', action: () => finish(input.value) }
      ]);
      dialog.listen(input, 'keydown', (event) => {
        if (event.key !== 'Enter' || event.isComposing) return;
        event.preventDefault();
        finish(input.value);
      });
      dialog.once('close', () => {
        if (!settled) {
          settled = true;
          resolve(null);
        }
        dialog.destroy();
      });
      dialog.open();
    });
  }

  /**
   * Whether the header close button is offered. Switched off, it is not displayed, not focusable,
   * and does not dismiss the dialog. A dialog shows it while it is `closable`; a subclass with a
   * setting of its own for the button overrides this.
   *
   * Called from the constructor before any subclass field initializers have run, so an override
   * may read `this.options` but no instance state.
   * @returns {boolean}
   * @protected
   */
  _hasCloseButton() {
    return Boolean(this.options.closable);
  }

  /**
   * Applies the dialog width. Subclasses that size themselves on a different axis override this.
   *
   * Called from the constructor before any subclass field initializers have run, so an override
   * may only touch the DOM — reading an uninitialized private field here throws.
   * @param {'sm'|'md'|'lg'|number} size Preset or pixel width.
   * @returns {void}
   */
  _applySize(size) {
    const presets = { sm: 400, md: 600, lg: 840 };
    const width = typeof size === 'number' && Number.isFinite(size) ? size : (presets[size] ?? presets.md);
    this.el.style.inlineSize = `${Math.max(0, width)}px`;
  }

  /**
   * Resolves a component message, falling back to the built-in English text.
   * @param {string} key Message key.
   * @param {string} fallback English default.
   * @returns {string}
   */
  _message(key, fallback) {
    const message = this.msg(key);
    return message === key ? fallback : message;
  }

  /** @param {DialogTitle} title @returns {void} */
  #applyTitle(title) {
    replaceContent(this.refs.title, title);
  }

  /** @param {DialogButton[]} list @returns {void} */
  #renderButtons(list) {
    this.#renderedButtons = normalizeDialogButtons(list);
    this.refs.footer.hidden = this.#renderedButtons.length === 0;
    this.refs.footer.replaceChildren(...this.#renderedButtons.map((definition, index) => {
      const control = button();
      control.dataset.dialogButton = String(index);
      control.autofocus = definition.autofocus;
      return drawButton(control, definition);
    }));
    this.#orderButtons();
  }

  /**
   * Puts the buttons aligned to the start first, in the DOM as on the screen, so Tab follows what is
   * seen. The others keep the order they were given in.
   * @returns {void}
   */
  #orderButtons() {
    const footer = this.refs.footer;
    const controls = /** @type {HTMLElement[]} */ ([...footer.children])
      .sort((a, b) => Number(a.dataset.dialogButton) - Number(b.dataset.dialogButton));
    const start = controls.filter((control) => control.dataset.align === 'start');
    const order = [...start, ...controls.filter((control) => !start.includes(control))];
    if (order.some((control, index) => footer.children[index] !== control)) footer.append(...order);
  }

  /** @param {DialogButton} definition @returns {void} */
  #runButton(definition) {
    // A native disabled button swallows its own clicks, but the footer listener is delegated and
    // a host may dispatch one at the row; the descriptor is the authority either way.
    if (definition.disabled || definition.busy) return;
    const action = definition.action ?? 'close';
    if (action === 'close') {
      this.close();
    } else if (action === 'cancel') {
      this._requestDismiss('button');
    } else if (typeof action === 'function') {
      action(this);
    }
  }
}

/**
 * Reports whether what the reader typed confirms a type-to-confirm dialog: the same text, exactly
 * — case and inner spacing included — once surrounding spaces are ignored on both sides.
 * @param {unknown} typed Input value.
 * @param {unknown} expected Text the dialog asks for.
 * @returns {boolean}
 */
export function typedConfirmation(typed, expected) {
  const target = expected == null ? '' : String(expected).trim();
  return target !== '' && String(typed ?? '').trim() === target;
}

/**
 * Splits the type-to-confirm message around `%1`, where the text to type goes. A translation that
 * leaves `%1` out gets the text after it, following a space; a second `%1` is filled in as text.
 * @param {string} template Message such as "Type %1 to confirm".
 * @param {string} expected Text to type.
 * @returns {[string, string]} The text before and after the text to type.
 */
export function typeToConfirmParts(template, expected) {
  const parts = String(template).split('%1');
  if (parts.length === 1) return [`${parts[0]} `, ''];
  return [parts[0], parts.slice(1).join(expected)];
}

/** @param {unknown} content @returns {boolean} */
function isEmptyContent(content) {
  return content == null || content === '';
}

/**
 * The label over the input of a type-to-confirm dialog, with the text to type set apart.
 * @param {Dialog} dialog
 * @param {HTMLInputElement} input
 * @param {string} expected
 * @returns {HTMLElement}
 */
function confirmLabel(dialog, input, expected) {
  const [before, after] = typeToConfirmParts(
    dialog._message('dialog.typeToConfirm', 'Type %1 to confirm'), expected);
  return h('label', { class: 'zx-dialog__confirm-label', for: input.id }, before, h('b', {}, expected), after);
}

/**
 * What goes with a confirmed action: a list as one, anything else as it is.
 * @param {ConfirmOptions['consequences']} consequences
 * @returns {HTMLElement|null}
 */
function consequencesBlock(consequences) {
  if (Array.isArray(consequences)) {
    const items = consequences.filter((item) => !isEmptyContent(item));
    return items.length === 0 ? null : h('ul', { class: 'zx-dialog__consequences' },
      items.map((item) => h('li', {}, item)));
  }
  return isEmptyContent(consequences) ? null : h('div', { class: 'zx-dialog__consequences' }, consequences);
}

/**
 * What to say about a failed action: the error's own message, or the text given for none.
 * @param {unknown} error
 * @param {string} fallback
 * @returns {string}
 */
function errorMessage(error, fallback) {
  const message = error && typeof error === 'object' && 'message' in error ? error.message : error;
  return typeof message === 'string' && message.trim() ? message : fallback;
}

/**
 * A title that can be drawn again when a view gives way to another: a fragment is empty once it has
 * been drawn, so its nodes move into an element.
 * @param {unknown} title
 * @returns {DialogTitle}
 */
function keptTitle(title) {
  if (title == null) return '';
  if (typeof title !== 'object') return String(title);
  const node = /** @type {Node} */ (title);
  return node.nodeType === 11 ? h('span', { class: 'zx-dialog__title-content' }, node) : /** @type {DialogTitle} */ (title);
}

/**
 * Draws a footer button's descriptor onto its element, which stays the same one.
 * @param {HTMLButtonElement} control
 * @param {DialogButton} definition Normalized descriptor.
 * @returns {HTMLButtonElement}
 */
function drawButton(control, definition) {
  const drawn = button({
    label: definition.label,
    kind: definition.kind,
    shortcut: definition.shortcut,
    disabled: definition.disabled
  });
  for (const name of ['title', 'aria-label', 'aria-keyshortcuts']) {
    const value = drawn.getAttribute(name);
    if (value === null) control.removeAttribute(name);
    else control.setAttribute(name, value);
  }
  control.dataset.kind = drawn.dataset.kind;
  control.disabled = drawn.disabled;
  if (definition.align === 'start') control.dataset.align = 'start';
  else delete control.dataset.align;
  control.replaceChildren(...drawn.childNodes);
  if (definition.busy || control.hasAttribute('aria-busy')) setButtonBusy(control, Boolean(definition.busy));
  return control;
}

/**
 * Copies footer-button descriptors without mutating the caller's array or objects, and settles
 * the two booleans the footer renders from.
 *
 * `autofocus` and `disabled` are resolved together because they contradict each other: a control
 * that refuses activation must not be the one initial focus lands on, and a host that writes both
 * has said what it wants twice. Deciding it here rather than at render time keeps `Sheet` — which
 * takes the same descriptors through the same footer — on one answer.
 * @param {DialogButton[]|null|undefined} list Button descriptors.
 * @returns {DialogButton[]} Normalized copies.
 */
export function normalizeDialogButtons(list) {
  if (!Array.isArray(list)) return [];
  return list.map((button) => {
    const disabled = Boolean(button?.disabled);
    return {
      ...button,
      label: String(button?.label ?? ''),
      align: button?.align === 'start' ? 'start' : 'end',
      busy: Boolean(button?.busy),
      disabled,
      autofocus: Boolean(button?.autofocus) && !disabled
    };
  });
}
