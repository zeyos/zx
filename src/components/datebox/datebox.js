import { Component } from '../../core/component.js';
import { formatDate, parseDate } from '../../core/date.js';
import { h } from '../../core/dom.js';
import { ICON_SIZE, icon } from '../../core/icons.js';
import { afterMotion } from '../../core/motion.js';
import { position } from '../../core/position.js';
import { uid } from '../../core/util.js';
import { DatePicker } from '../date-picker/date-picker.js';
import { placeholderTokens } from './placeholder.js';

/**
 * @typedef {Object} DateboxOptions
 * @property {Date|number|string|null} [value=null] Date, Unix seconds, or formatted string.
 * @property {string} [format='%d.%m.%Y'] Kernel date format the reader types, shown while the
 *   field has focus. Numeric tokens only (`%d %e %m %Y %y %H %M %S`), since it is parsed.
 * @property {string|null} [displayFormat=null] Format the field shows while it does not have focus,
 *   so a date reads as the rest of the screen writes dates. It is never parsed, so it may use any
 *   `formatDate()` token, month and weekday names included. Null shows `format`.
 * @property {boolean} [time=false] Append `%H:%M` and show time controls.
 * @property {Date|null} [min=null] Earliest selectable date. Bounds are whole local calendar days,
 *   as in the calendar: with `time`, any time on the `min` day is allowed.
 * @property {Date|null} [max=null] Latest selectable date, the whole local calendar day: with
 *   `time`, any time on the `max` day is allowed.
 * @property {string|null} [placeholder=null] Input placeholder; null derives one from the format.
 * @property {boolean} [clearable=true] Show a clear button while a value is present and the box is
 *   enabled; without it the input keeps no room for one.
 * @property {boolean} [disabled=false] Disable all controls.
 * @property {(event: CustomEvent<{date: Date|null}>) => void} [onchange] Change listener.
 * @property {(event: CustomEvent<{text: string}>) => void} [oninvalid] Invalid-input listener.
 * @property {(event: CustomEvent<Record<string, never>>) => void} [onopen] Open listener.
 * @property {(event: CustomEvent<Record<string, never>>) => void} [onclose] Close listener.
 */
/** @typedef {{silent?: boolean}} DateboxSetOptions */
/** @typedef {'date'|'seconds'} DateboxUnit */

/**
 * Formatted date input with an anchored calendar popover.
 * @fires Datebox#change
 * @fires Datebox#invalid
 * @fires Datebox#open
 * @fires Datebox#close
 * @extends {Component<DateboxOptions>}
 */
export class Datebox extends Component {
  static cssName = 'datebox';

  /** @type {DateboxOptions} */
  static defaults = {
    value: null,
    format: '%d.%m.%Y',
    displayFormat: null,
    time: false,
    min: null,
    max: null,
    placeholder: null,
    clearable: true,
    disabled: false
  };

  /** @returns {HTMLElement} */
  render() {
    const root = /** @type {HTMLElement} */ (this.el ?? h('div'));
    this.el = root;
    this._originalState = root.getAttribute('data-state');
    this._originalAriaDisabled = root.getAttribute('aria-disabled');
    this._originalClearable = root.getAttribute('data-clearable');
    root.toggleAttribute('data-clearable', Boolean(this.options.clearable));
    const formats = dateboxFormats(this.options);
    this._format = formats.format;
    this._displayFormat = formats.display;
    this._disabled = Boolean(this.options.disabled);
    this._open = false;
    this._focused = false;
    this._position = null;
    this._leaving = null;
    this._cancelRelease = null;
    this._min = validDate(this.options.min);
    this._max = validDate(this.options.max);
    this._value = this._normalizeValue(this.options.value);
    const popoverId = uid('zx-datebox-popover');

    const content = h('div', { class: 'zx-datebox__content' },
      h('div', { ref: 'control', class: 'zx-datebox__control' },
        // APG date picker combobox: the text field owns the expanded state of the calendar dialog.
        h('input', {
          ref: 'input',
          class: 'zx-datebox__input',
          type: 'text',
          role: 'combobox',
          autocomplete: 'off',
          placeholder: this.options.placeholder ?? placeholderFromFormat(this._format, (key) => this.msg(key)),
          'aria-haspopup': 'dialog',
          ariaControls: popoverId,
          ariaExpanded: 'false'
        }),
        h('button', {
          ref: 'clear',
          class: 'zx-icon-btn zx-datebox__clear',
          type: 'button',
          ariaLabel: this.msg('datebox.clear')
        }, icon('x', { size: ICON_SIZE.dismiss })),
        h('button', {
          ref: 'toggle',
          class: 'zx-datebox__toggle',
          type: 'button',
          ariaLabel: this.msg('datebox.choose'),
          'aria-haspopup': 'dialog',
          ariaControls: popoverId,
          ariaExpanded: 'false'
        }, icon('calendar'))
      ),
      h('div', {
        ref: 'popover',
        id: popoverId,
        class: 'zx-datebox__popover',
        role: 'dialog',
        ariaLabel: this.msg('datebox.choose'),
        popover: 'manual',
        // The calendar grows out of the field and shrinks back into it (`styles/base.css`).
        dataset: { state: 'closed', zxOverlay: 'anchored' }
      })
    );
    this._content = content;
    root.append(content);

    this._picker = new DatePicker(null, {
      value: this._value,
      min: this._min,
      max: this._max,
      time: Boolean(this.options.time)
    });
    this.refs.popover.append(this._picker.el);
    this._picker.on('change', (event) => {
      this.set(event.detail.date);
      if (!this.options.time) this._close(true);
    });

    // Focus swaps the resting text for the typing text; a valid commit on blur swaps it back.
    this.listen(this.refs.input, 'focus', () => {
      this._focused = true;
      if (this.el.dataset.state !== 'invalid') this._syncDisplay();
    });
    this.listen(this.refs.input, 'blur', () => {
      this._focused = false;
      this._commitText();
    });
    this.listen(this.refs.input, 'keydown', (event) => this._onInputKeydown(event));
    this.listen(this.refs.toggle, 'click', () => this._open ? this.close() : this.open());
    this.listen(this.refs.toggle, 'keydown', (event) => {
      if (event.key !== 'ArrowDown') return;
      event.preventDefault();
      this.open();
    });
    this.listen(this.refs.clear, 'click', () => {
      this.set(null);
      this.focus();
    });
    this.listen(document, 'keydown', (event) => {
      if (!this._open || event.defaultPrevented || event.key !== 'Escape') return;
      event.preventDefault();
      this._close(true);
    });
    this.listen(document, 'pointerdown', (event) => {
      if (this._open && !root.contains(event.target)) this.close();
    });

    this._syncDisplay();
    this._syncDisabled();
    return root;
  }

  /**
   * Returns the selected date or Unix timestamp.
   * @param {DateboxUnit} [unit='date'] Return unit.
   * @returns {Date|number|null}
   */
  get(unit = 'date') {
    if (!this._value) return null;
    if (unit === 'seconds') return Math.floor(this._value.getTime() / 1000);
    return new Date(this._value.getTime());
  }

  /**
   * Sets a Date, Unix-seconds number, formatted string, or null.
   * @param {Date|number|string|null} value Value to set.
   * @param {DateboxSetOptions} [options={}] Update behavior.
   * @returns {this}
   * @fires Datebox#change
   */
  set(value, { silent = false } = {}) {
    this._value = this._normalizeValue(value);
    this._picker?.set(this._value, { silent: true });
    this._setValid();
    this._syncDisplay();
    if (!silent) this.emit('change', { date: this._copyValue() });
    return this;
  }

  /**
   * Opens and positions the calendar popover, then moves focus into its grid.
   * @returns {this}
   * @fires Datebox#open
   */
  open() {
    if (this._disabled || this._open) return this;
    this._picker.set(this._value, { silent: true });
    this._open = true;
    this.refs.popover.dataset.state = 'open';
    this.refs.input.setAttribute('aria-expanded', 'true');
    this.refs.toggle.setAttribute('aria-expanded', 'true');
    // Opened again while leaving: the exit reverses from where it got to.
    this._releasePopover();
    this._position = position(this.refs.control, this.refs.popover, {
      placement: 'bottom-start',
      flip: true
    });
    this._picker.focus();
    this.emit('open');
    return this;
  }

  /**
   * Closes the calendar popover.
   * @returns {this}
   * @fires Datebox#close
   */
  close() {
    this._close(false);
    return this;
  }

  /** Enables the datebox. @returns {this} */
  enable() {
    this._disabled = false;
    this._syncDisabled();
    return this;
  }

  /** Disables the datebox and closes its popover. @returns {this} */
  disable() {
    this._disabled = true;
    this.close();
    this._syncDisabled();
    return this;
  }

  /** Moves focus to the text input. @returns {this} */
  focus() {
    this.refs.input.focus();
    return this;
  }

  /**
   * Finishes a close once the popover's exit is over — or at once, when it opens again or the box
   * goes away. Does nothing when no close is pending.
   * @returns {void}
   */
  _releasePopover() {
    this._cancelRelease?.();
    this._cancelRelease = null;
    const leaving = this._leaving;
    this._leaving = null;
    leaving?.destroy();
  }

  /** Cleans up the open popover, child picker, and generated host content. @returns {void} */
  destroy() {
    this._position?.destroy();
    this._position = null;
    this._releasePopover();
    this._open = false;
    this._picker?.destroy();
    this._picker = null;
    this._content?.remove();
    if (this._originalState === null) this.el.removeAttribute('data-state');
    else this.el.setAttribute('data-state', this._originalState);
    if (this._originalAriaDisabled === null) this.el.removeAttribute('aria-disabled');
    else this.el.setAttribute('aria-disabled', this._originalAriaDisabled);
    if (this._originalClearable === null) this.el.removeAttribute('data-clearable');
    else this.el.setAttribute('data-clearable', this._originalClearable);
    super.destroy();
  }

  /** @param {KeyboardEvent} event @returns {void} */
  _onInputKeydown(event) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.open();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      this._commitText();
    } else if (event.key === 'Escape' && this._open) {
      event.preventDefault();
      this._close(true);
    }
  }

  /** @returns {void} */
  _commitText() {
    if (this._disabled) return;
    const text = this.refs.input.value.trim();
    const current = this._value ? formatDate(this._value, this._format) : '';
    if (text === current) {
      this._setValid();
      this._syncDisplay();
      return;
    }
    const parsed = text === '' ? null : parseDate(text, this._format);
    if (text !== '' && !parsed) {
      this.el.dataset.state = 'invalid';
      this.refs.input.setAttribute('aria-invalid', 'true');
      this.emit('invalid', { text });
      return;
    }
    const next = this._normalizeValue(parsed);
    const unchanged = (next?.getTime() ?? null) === (this._value?.getTime() ?? null);
    this.set(next, { silent: unchanged });
  }

  /** @param {Date|number|string|null|unknown} value @returns {Date|null} */
  _normalizeValue(value) {
    let date = null;
    if (value instanceof Date && !Number.isNaN(value.getTime())) date = new Date(value.getTime());
    else if (typeof value === 'number' && Number.isFinite(value)) date = new Date(value * 1000);
    else if (typeof value === 'string') date = parseDate(value, this._format);
    if (!date || Number.isNaN(date.getTime())) return null;
    return clampDay(date, this._min, this._max);
  }

  /**
   * Writes the value into the input: in the typing format while the input has focus, in the
   * display format otherwise. Text that is already there is left alone, so the caret stays put.
   * @returns {void}
   */
  _syncDisplay() {
    const input = this.refs.input;
    const format = this._focused ? this._format : this._displayFormat;
    const text = this._value ? formatDate(this._value, format) : '';
    if (input.value !== text) input.value = text;
    this._syncClear();
  }

  /** A disabled box offers no clear button: there is nothing it could do. @returns {void} */
  _syncClear() {
    this.refs.clear.hidden = !this.options.clearable || !this._value || this._disabled;
  }

  /** @returns {void} */
  _syncDisabled() {
    this.refs.input.disabled = this._disabled;
    this.refs.toggle.disabled = this._disabled;
    this.refs.clear.disabled = this._disabled;
    this.el.setAttribute('aria-disabled', String(this._disabled));
    this._syncClear();
  }

  /** @returns {void} */
  _setValid() {
    if (this.el.dataset.state === 'invalid') {
      if (this._originalState === null) this.el.removeAttribute('data-state');
      else this.el.setAttribute('data-state', this._originalState);
    }
    this.refs.input.removeAttribute('aria-invalid');
  }

  /** @param {boolean} returnFocus @returns {void} */
  _close(returnFocus) {
    if (!this._open) return;
    // Hidden now; what positioning changed is restored once the exit is over.
    this._leaving = this._position;
    this._position = null;
    this._leaving?.hide();
    this._cancelRelease?.();
    this._cancelRelease = afterMotion(this.refs.popover, () => this._releasePopover());
    this._open = false;
    this.refs.popover.dataset.state = 'closed';
    this.refs.input.setAttribute('aria-expanded', 'false');
    this.refs.toggle.setAttribute('aria-expanded', 'false');
    if (returnFocus) this.focus();
    this.emit('close');
  }

  /** @returns {Date|null} */
  _copyValue() {
    return this._value ? new Date(this._value.getTime()) : null;
  }
}

/**
 * Datebox factory with time selection enabled. It is callable with or without `new`.
 * @param {Element|string|null} target Existing component root, selector, or null.
 * @param {DateboxOptions} [options={}] Datebox options; `time` is always enabled.
 * @returns {Datebox}
 */
export const DateTimeBox = function DateTimeBox(target, options = {}) {
  return new Datebox(target, { ...options, time: true });
};

/** @event Datebox#change @type {CustomEvent<{date: Date|null}>} */
/** @event Datebox#invalid @type {CustomEvent<{text: string}>} */
/** @event Datebox#open @type {CustomEvent<Record<string, never>>} */
/** @event Datebox#close @type {CustomEvent<Record<string, never>>} */

/** @param {unknown} value @returns {Date|null} */
function validDate(value) {
  return value instanceof Date && !Number.isNaN(value.getTime()) ? new Date(value.getTime()) : null;
}

/**
 * Keeps a date inside the bounds by local calendar day, as the calendar does: a date on a day
 * outside them moves to the nearest bound's day and keeps its time of day. Mutates `date`.
 * @param {Date} date Date to clamp.
 * @param {Date|null} min Earliest allowed day.
 * @param {Date|null} max Latest allowed day.
 * @returns {Date}
 */
function clampDay(date, min, max) {
  const day = startOfDay(date);
  const bound = min && day < startOfDay(min) ? min : max && day > startOfDay(max) ? max : null;
  if (bound) date.setFullYear(bound.getFullYear(), bound.getMonth(), bound.getDate());
  return date;
}

/** @param {Date} date @returns {number} */
function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/**
 * Resolves the two formats a Datebox works with: `format`, which the reader types and the field
 * shows while focused, and `display`, which the field shows at rest. A missing format is
 * `'%d.%m.%Y'`, a missing display format is the typing format, and with `time` either one that
 * names no hour or minute gets `' %H:%M'` appended, so the time is never hidden.
 * @param {{format?: string|null, displayFormat?: string|null, time?: boolean}} [options={}]
 *   The Datebox options that decide them.
 * @returns {{format: string, display: string}}
 */
export function dateboxFormats({ format = null, displayFormat = null, time = false } = {}) {
  const typing = effectiveFormat(format, time);
  return { format: typing, display: displayFormat ? effectiveFormat(displayFormat, time) : typing };
}

/** @param {unknown} format @param {unknown} time @returns {string} */
function effectiveFormat(format, time) {
  const value = String(format || '%d.%m.%Y');
  return time && !/%[HM]/.test(value) ? `${value} %H:%M` : value;
}

/** @param {string} format @param {(key: string) => string} message @returns {string} */
function placeholderFromFormat(format, message) {
  const tokens = placeholderTokens(message);
  return format.replace(/%[demYyHMS]/g, (token) => tokens[token] ?? token);
}
