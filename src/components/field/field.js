import { Component } from '../../core/component.js';
import { h } from '../../core/dom.js';
import { ICON_SIZE, icon } from '../../core/icons.js';
import { uid } from '../../core/util.js';
import { registerDefaultAdapters } from './default-adapters.js';

/**
 * @typedef {Object} FieldOptions
 * @property {string|null} [id=null] DOM id of the control. Generated when omitted; a Fieldset
 *   derives it from its `idPrefix` and the field key, so a key never becomes a DOM id by itself.
 * @property {string|null} [name=null] Field name: the `name` of a native control and the key the
 *   field is filed under. A Fieldset sets it to the field key; a standalone field falls back to `id`.
 * @property {string} [type='text'] Registered field type.
 * @property {string} [label=''] Visible label.
 * @property {string} [description=''] Supporting description.
 * @property {unknown} [value=undefined] Initial value.
 * @property {string} [placeholder=''] Control placeholder.
 * @property {boolean} [required=false] Whether a value is required.
 * @property {boolean} [disabled=false] Whether the control is disabled.
 * @property {boolean} [readonly=false] Whether the value is read-only: shown and focusable, not
 *   editable. Types whose control has no read-only state (`checkbox`, `select`, `optionlist`,
 *   `zxselect`, `date`, `time`, …) ignore it.
 * @property {string[]|Record<string, string>|null} [options=null] Select or option-list values.
 * @property {'stack'|'inline'} [layout='stack'] Label/control layout.
 * @property {boolean} [reveal=false] Whether a `password` field has a button that shows what is typed
 *   and hides it again. A reset and the form's submit hide it too. Other types ignore it.
 * @property {FieldAdornment|null} [adornment=null] What stands inside the control, before and after
 *   the value: a currency, a protocol, a unit, an icon. For every type whose control is a single-line
 *   `<input>`; the others ignore it. A `number` field has a `unit` of its own.
 * @property {Record<string, unknown>} [props={}] Adapter-specific control properties.
 * @property {FieldAdapterFactory} [adapter] Adapter used by the `custom` type.
 * @property {(event: CustomEvent<{value: unknown}>) => void} [onchange] Value change listener.
 * @property {(event: CustomEvent<{message: string}>) => void} [oninvalid] Validation failure listener.
 */

/**
 * Text is read as part of the control's description. A node names itself, or is marked
 * `aria-hidden="true"` where it only decorates; a button in it is `size: 'sm'` to fit. The field
 * gives a node back to where it was when it is destroyed.
 * @typedef {Object} FieldAdornment
 * @property {string|Node|null} [start] Before the value.
 * @property {string|Node|null} [end] After the value.
 */

/**
 * @typedef {Object} FieldAdapter
 * @property {Element} el Control root.
 * @property {() => unknown} get Read the current value.
 * @property {(value: unknown, options?: {silent?: boolean}) => void} set Set the current value.
 * @property {() => void} focus Focus the control.
 * @property {(disabled: boolean) => void} setDisabled Set disabled state.
 * @property {(readonly: boolean) => void} [setReadonly] Set read-only state; left out when the
 *   control has none.
 * @property {() => void} [destroy] Release adapter-owned resources.
 * @property {Element} [labelTarget] The element the field's label, description, and validity
 *   belong to when it is not `el` — the text input inside a composite control. The field's label
 *   names it through `aria-labelledby`, over any name the component gave it. Left out, a
 *   wrapper that cannot be labelled hands them to the first unnamed form control inside it.
 */

/** @typedef {(field: Field, options: Readonly<FieldOptions>) => FieldAdapter} FieldAdapterFactory */
/** @typedef {{valid: boolean, value: number|string}} NumericCoercion */

/**
 * One labelled form control backed by a registered adapter.
 * @fires Field#change
 * @fires Field#input
 * @fires Field#invalid
 * @extends {Component<FieldOptions>}
 */
export class Field extends Component {
  static cssName = 'field';

  /** @type {FieldOptions & {msg: Record<string, string>}} */
  static defaults = {
    id: null,
    name: null,
    type: 'text',
    label: '',
    description: '',
    value: undefined,
    placeholder: '',
    required: false,
    disabled: false,
    readonly: false,
    options: null,
    layout: 'stack',
    reveal: false,
    adornment: null,
    props: {},
    msg: {
      'field.int': 'Enter a whole number.',
      'field.float': 'Enter a valid number.',
      'field.unknown': 'Unknown field type: %1'
    }
  };

  /** @type {Map<string, FieldAdapterFactory>|null} The registry, built when it is first asked for. */
  static #registry = null;

  /**
   * The registered adapters. The first caller, whoever it is, finds the built-in ones in place, so
   * what an application registers itself always comes after them.
   * @returns {Map<string, FieldAdapterFactory>}
   */
  static #adapters() {
    if (Field.#registry === null) {
      Field.#registry = nativeAdapters();
      registerDefaultAdapters();
    }
    return Field.#registry;
  }

  /**
   * Registers or replaces a field adapter.
   * @param {string} type Adapter type name.
   * @param {FieldAdapterFactory} adapter Adapter factory.
   * @returns {typeof Field}
   */
  static register(type, adapter) {
    const name = String(type).trim().toLowerCase();
    if (!name) throw new TypeError('Field adapter type must not be empty');
    if (typeof adapter !== 'function') throw new TypeError('Field adapter must be a function');
    Field.#adapters().set(name, adapter);
    return this;
  }

  /**
   * Reports whether a field adapter is registered.
   * @param {string} type Adapter type name.
   * @returns {boolean}
   */
  static has(type) {
    return Field.#adapters().has(String(type).trim().toLowerCase());
  }

  // `adapter` (FieldAdapter), `initialValue`, `controlId` (the control's DOM id), and `name` (the
  // field name, '' when there is none) are assigned in render(); declaring them as class fields
  // would re-initialize them to undefined after the base constructor (which calls render())
  // returns.

  /** @returns {HTMLElement} */
  render() {
    const root = /** @type {HTMLElement} */ (this.el ?? h('div'));
    this.el = root;
    const type = String(this.options.type || 'text').toLowerCase();
    const layout = this.options.layout === 'inline' ? 'inline' : 'stack';
    this._ownedComponents = new Set();
    this._ownedNodes = [];
    /** @type {Array<{node: Node, parent: Node|null, next: Node|null}>} Adornments of the page's. */
    this._adornments = [];
    /** @type {HTMLButtonElement|null} */
    this._reveal = null;
    this._rootAttributes = rememberAttributes(root, ['data-layout', 'data-field-type', 'data-disabled', 'data-readonly', 'data-state']);
    root.dataset.layout = layout;
    root.dataset.fieldType = type;

    /** @type {string} The control's DOM id: `options.id`, or a generated one. */
    this.controlId = this.options.id ? String(this.options.id) : uid('zx-field');
    /** @type {string} The field name (`options.name`, else `options.id`), '' when there is none. */
    this.name = String(this.options.name ?? this.options.id ?? '');
    const labelId = `${this.controlId}-label`;
    const descriptionId = `${this.controlId}-description`;
    const highlightId = `${this.controlId}-highlight`;
    const label = h('label', {
      class: 'zx-field__label',
      id: labelId,
      htmlFor: this.controlId
    }, String(this.options.label ?? ''), this.options.required ? h('span', {
      class: 'zx-field__required',
      ariaHidden: 'true'
    }, ' *') : null);
    const controlSlot = h('div', { class: 'zx-field__control' });
    const description = h('div', {
      class: 'zx-field__description',
      id: descriptionId
    }, String(this.options.description ?? ''));
    const highlight = h('div', {
      class: 'zx-field__highlight',
      id: highlightId,
      ariaLive: 'polite',
      hidden: true
    });
    const body = h('div', { class: 'zx-field__body' }, controlSlot, description, highlight);
    this._ownedNodes.push(label, body);
    root.append(label, body);

    const factory = Field.#adapters().get(type);
    if (!factory) {
      const message = this.msg('field.unknown', type);
      console.warn(`[zx.Field] ${message}`);
      this.adapter = errorAdapter(message, this.controlId);
    } else {
      try {
        this.adapter = validateAdapter(factory(this, /** @type {Readonly<FieldOptions>} */ (this.options)));
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.warn(`[zx.Field] Adapter "${type}" failed: ${message}`);
        this.adapter = errorAdapter(message, this.controlId);
      }
    }

    const control = this.adapter.el;
    if (!control.id) control.id = this.controlId;
    // A wrapper (a `custom` adapter's box) cannot carry a name; the control inside it can.
    const labelled = this.adapter.labelTarget
      ?? (isLabelable(control) ? control : unnamedControlWithin(control)) ?? control;
    this._labelled = labelled;
    if (labelled !== control && isLabelable(labelled) && !labelled.id) labelled.id = `${this.controlId}-input`;
    label.htmlFor = isLabelable(labelled) ? labelled.id : control.id;
    // The field's label names the control. A wrapper has no `<label for>`; the input inside a
    // composite usually carries a name of its own — an `aria-label`, which beats `<label for>`,
    // or a visually hidden label of its own that would be read as well — so both are pointed at
    // the label explicitly. A plain native control keeps `<label for>` alone.
    if (!isLabelable(labelled) || labelled !== control || labelled.hasAttribute('aria-label')) {
      labelled.setAttribute('aria-labelledby', labelId);
    }
    // A group (a rating's radios, a duration's segments) cannot be the target of `<label for>`, so
    // a click on the label is turned into the adapter's own focus.
    if (!isLabelable(labelled)) {
      this.listen(label, 'click', (event) => {
        if (event.defaultPrevented) return;
        event.preventDefault();
        this.adapter.focus();
      });
    }
    this._baseDescribedBy = labelled.getAttribute('aria-describedby') ?? '';
    controlSlot.append(this._frame(control, type) ?? control);
    this._descriptionId = String(this.options.description ?? '') ? descriptionId : '';
    this._highlightId = highlightId;
    this._highlight = highlight;
    this._syncDescription();
    this.initialValue = initialValue(type, this.options.value);
    this.adapter.set(this.initialValue, { silent: true });
    this.setDisabled(Boolean(this.options.disabled));
    if (this.options.readonly) this.setReadonly(true);
    // Adapters whose widget reports its own commits stop the native `change` before this sees it.
    this.listen(control, 'change', () => {
      this.emit('change', { value: this.getValue() });
    });
    return root;
  }

  /**
   * Returns the adapter value.
   * @returns {unknown}
   */
  getValue() {
    return this.adapter.get();
  }

  /**
   * Sets the adapter value.
   * @param {unknown} value New value.
   * @param {{silent?: boolean}} [options={}] Set `silent` to suppress `change`.
   * @returns {this}
   * @fires Field#change
   */
  setValue(value, { silent = false } = {}) {
    this.adapter.set(value, { silent });
    if (!silent) this.emit('change', { value: this.getValue() });
    return this;
  }

  /**
   * Focuses the adapter control.
   * @returns {this}
   */
  focus() {
    this.adapter.focus();
    return this;
  }

  /**
   * Restores the initial value without emitting `change`.
   * @returns {this}
   */
  reset() {
    this.setValue(this.initialValue, { silent: true });
    this.clearHighlight();
    this._setRevealed(false);
    return this;
  }

  /**
   * Enables or disables the adapter control.
   * @param {boolean} disabled Disabled state.
   * @returns {this}
   */
  setDisabled(disabled) {
    const value = Boolean(disabled);
    this.adapter.setDisabled(value);
    if (this._reveal) this._reveal.disabled = value;
    this.el.dataset.disabled = String(value);
    return this;
  }

  /**
   * Makes the value read-only or editable again, where the control has a read-only state (see
   * the `readonly` option); reflected as `data-readonly` on the root either way.
   * @param {boolean} readonly Read-only state.
   * @returns {this}
   */
  setReadonly(readonly) {
    const value = Boolean(readonly);
    this.adapter.setReadonly?.(value);
    this.el.dataset.readonly = String(value);
    return this;
  }

  /**
   * Displays a validation or status message.
   * @param {string} message Message text.
   * @param {'danger'|'warning'|'success'} [kind='danger'] Message kind.
   * @returns {this}
   */
  setHighlight(message, kind = 'danger') {
    if (!message) return this.clearHighlight();
    const normalizedKind = ['danger', 'warning', 'success'].includes(kind) ? kind : 'danger';
    this.el.dataset.state = normalizedKind;
    this._highlight.textContent = String(message ?? '');
    this._highlight.hidden = !message;
    if (normalizedKind === 'danger' && message) {
      this._highlight.setAttribute('role', 'alert');
      this._labelled.setAttribute('aria-invalid', 'true');
      this.emit('invalid', { message: String(message) });
    } else {
      this._highlight.removeAttribute('role');
      this._labelled.removeAttribute('aria-invalid');
    }
    this._syncDescription(Boolean(message));
    return this;
  }

  /**
   * Clears the current validation or status message.
   * @returns {this}
   */
  clearHighlight() {
    delete this.el.dataset.state;
    this._highlight.textContent = '';
    this._highlight.hidden = true;
    this._highlight.removeAttribute('role');
    this._labelled.removeAttribute('aria-invalid');
    this._syncDescription(false);
    return this;
  }

  /**
   * Returns the adapter's control root.
   * @returns {Element}
   */
  getInput() {
    return this.adapter.el;
  }

  /**
   * Registers a child component for destruction with this field.
   * @template {Component} T
   * @param {T} component Child component.
   * @returns {T} The registered component.
   */
  own(component) {
    if (!(component instanceof Component)) throw new TypeError('Field.own() requires a Component');
    this._ownedComponents.add(component);
    return component;
  }

  /**
   * The frame around a single-line input that has something beside its value, or null.
   * @param {Element} control The adapter's control.
   * @param {string} type Field type.
   * @returns {HTMLElement|null}
   */
  _frame(control, type) {
    const { start = null, end = null } = this.options.adornment ?? {};
    const reveal = Boolean(this.options.reveal) && type === 'password';
    if ((isBlank(start) && isBlank(end) && !reveal) || !isTextInput(control)) return null;
    const frame = h('div', { class: 'zx-field__frame' },
      this._adorn(start, 'start'), control, this._adorn(end, 'end'));
    if (reveal) {
      // Shown, a secret is ordinary text to the browser: no spelling service, no capitals.
      for (const [name, value] of [['spellcheck', 'false'], ['autocapitalize', 'none'], ['autocorrect', 'off']]) {
        if (!control.hasAttribute(name)) control.setAttribute(name, value);
      }
      this._reveal = /** @type {HTMLButtonElement} */ (h('button', { type: 'button', class: 'zx-icon-btn zx-field__reveal' }));
      frame.append(this._reveal);
      this._setRevealed(false);
      this.listen(this._reveal, 'click', () => this._setRevealed(/** @type {HTMLInputElement} */ (control).type === 'password'));
    }
    // A press beside the value is a press on the field, and one on the eye leaves the caret alone.
    this.listen(frame, 'mousedown', (event) => {
      const target = /** @type {Element} */ (event.target);
      if (target === control) return;
      if (this._reveal?.contains(target)) event.preventDefault();
      else if (!target.closest('button, a, input, select, textarea, label, [tabindex]')) {
        event.preventDefault();
        this.adapter.focus();
      }
    });
    return frame;
  }

  /**
   * @param {string|Node|null} content Text or node.
   * @param {'start'|'end'} side Where it stands.
   * @returns {HTMLElement|null}
   */
  _adorn(content, side) {
    if (isBlank(content)) return null;
    const node = content !== null && typeof content === 'object' ? content : null;
    if (node) this._adornments.push({ node, parent: node.parentNode, next: node.nextSibling });
    const id = `${this.controlId}-${side}`;
    if (!node) this._baseDescribedBy = `${this._baseDescribedBy} ${id}`;
    return h('span', { class: 'zx-field__adornment', id, dataset: { side } }, node ?? String(content));
  }

  /**
   * Shows or hides what is typed in a password field with `reveal`.
   * @param {boolean} shown
   * @returns {void}
   */
  _setRevealed(shown) {
    if (!this._reveal) return;
    const input = /** @type {HTMLInputElement} */ (this.adapter.el);
    const type = shown ? 'text' : 'password';
    if (input.type !== type) {
      const held = input.ownerDocument.activeElement === input ? [input.selectionStart, input.selectionEnd] : null;
      input.type = type;
      if (held) input.setSelectionRange(held[0], held[1]);
    }
    const name = String(this.options.label || input.getAttribute('aria-label') || '');
    this._reveal.setAttribute('aria-label', this.msg(shown ? 'field.hide' : 'field.show', name).trim());
    this._reveal.replaceChildren(icon(shown ? 'eye-slash' : 'eye', { size: ICON_SIZE.control }));
    // Submitted as text, the secret would go into the browser's list of earlier entries.
    if (shown && input.form && input.form !== this._revealForm) {
      this._revealForm = input.form;
      this.listen(input.form, 'submit', () => this._setRevealed(false), { capture: true });
    }
  }

  /** @param {boolean} [highlighted=false] @returns {void} */
  _syncDescription(highlighted = false) {
    const ids = [this._baseDescribedBy, this._descriptionId, highlighted ? this._highlightId : '']
      .flatMap((value) => value.split(/\s+/)).filter(Boolean);
    if (ids.length) this._labelled.setAttribute('aria-describedby', [...new Set(ids)].join(' '));
    else this._labelled.removeAttribute('aria-describedby');
  }

  /**
   * Destroys the control adapter and owned components, removes the generated label and body, and
   * restores the root's attributes.
   * @returns {void}
   */
  destroy() {
    this.adapter?.destroy?.();
    for (const component of this._ownedComponents ?? []) component.destroy();
    this._ownedComponents?.clear();
    for (const adornment of [...this._adornments ?? []].reverse()) restoreAdopted(adornment);
    for (const node of this._ownedNodes ?? []) node.remove();
    restoreAttributes(this.el, this._rootAttributes ?? new Map());
    super.destroy();
  }
}

/**
 * Coerces a localized integer string. Empty strings remain empty and valid.
 * @param {unknown} input Input value.
 * @returns {NumericCoercion}
 */
export function coerceInteger(input) {
  if (typeof input === 'number') {
    return Number.isInteger(input) ? { valid: true, value: input } : { valid: false, value: String(input) };
  }
  const source = String(input ?? '').trim();
  if (source === '') return { valid: true, value: '' };
  const parsed = parseLocalizedNumber(source);
  if (parsed !== null && Number.isInteger(parsed)) return { valid: true, value: parsed };
  return { valid: false, value: source };
}

/**
 * Coerces a localized floating-point string. The rightmost comma or dot is the decimal separator
 * when both occur, so values such as `1.234,56` are accepted.
 * @param {unknown} input Input value.
 * @returns {NumericCoercion}
 */
export function coerceFloat(input) {
  if (typeof input === 'number') {
    return Number.isFinite(input) ? { valid: true, value: input } : { valid: false, value: String(input) };
  }
  const source = String(input ?? '').trim();
  if (source === '') return { valid: true, value: '' };
  const parsed = parseLocalizedNumber(source);
  return parsed !== null ? { valid: true, value: parsed } : { valid: false, value: source };
}

/** @param {string} source @returns {number|null} */
function parseLocalizedNumber(source) {
  const compact = source.replace(/[\s\u00a0]/g, '');
  if (!/^[+-]?[\d.,]+$/.test(compact)) return null;
  const sign = /^[+-]/.test(compact) ? compact[0] : '';
  const unsigned = sign ? compact.slice(1) : compact;
  if (!/\d/.test(unsigned)) return null;
  const dots = [...unsigned.matchAll(/\./g)].map((match) => match.index);
  const commas = [...unsigned.matchAll(/,/g)].map((match) => match.index);
  let normalized;

  if (dots.length && commas.length) {
    const decimal = dots.at(-1) > commas.at(-1) ? '.' : ',';
    const thousands = decimal === '.' ? ',' : '.';
    const decimalIndex = unsigned.lastIndexOf(decimal);
    const whole = unsigned.slice(0, decimalIndex);
    const fraction = unsigned.slice(decimalIndex + 1);
    if (!/^\d+$/.test(fraction) || !validGroupedWhole(whole, thousands)) return null;
    normalized = whole.split(thousands).join('') + '.' + fraction;
  } else if (commas.length > 1 || dots.length > 1) {
    const separator = commas.length ? ',' : '.';
    if (!validGroupedWhole(unsigned, separator)) return null;
    normalized = unsigned.split(separator).join('');
  } else if (commas.length === 1) {
    normalized = unsigned.replace(',', '.');
  } else {
    normalized = unsigned;
  }

  if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(normalized)) return null;
  const result = Number(sign + normalized);
  return Number.isFinite(result) ? result : null;
}

/** @param {string} value @param {string} separator @returns {boolean} */
function validGroupedWhole(value, separator) {
  const groups = value.split(separator);
  return groups.length > 0 && /^\d{1,3}$/.test(groups[0]) && groups.slice(1).every((part) => /^\d{3}$/.test(part));
}

/** @param {string} type @param {unknown} value @returns {unknown} */
function initialValue(type, value) {
  if (value !== undefined) return value;
  if (type === 'checkbox') return false;
  return '';
}

/** @param {unknown} adapter @returns {FieldAdapter} */
function validateAdapter(adapter) {
  if (!adapter || typeof adapter !== 'object') throw new TypeError('Adapter must return an object');
  if (!(adapter.el && adapter.el.nodeType === 1)) throw new TypeError('Adapter must provide an Element');
  for (const method of ['get', 'set', 'focus', 'setDisabled']) {
    if (typeof adapter[method] !== 'function') throw new TypeError(`Adapter is missing ${method}()`);
  }
  return /** @type {FieldAdapter} */ (adapter);
}

/** @param {string} message @param {string} id @returns {FieldAdapter} */
function errorAdapter(message, id) {
  // Stands in for a control that could not be built; `focus()` reaches it, Tab does not.
  const el = h('div', { class: 'zx-field__error-control', id, role: 'alert', tabIndex: -1, dataset: { zxFocus: 'container' } }, message);
  return {
    el,
    get: () => null,
    set: () => {},
    focus: () => el.focus(),
    setDisabled: () => {}
  };
}

/** @param {Element} element @returns {boolean} */
function isLabelable(element) {
  return ['BUTTON', 'INPUT', 'METER', 'OUTPUT', 'PROGRESS', 'SELECT', 'TEXTAREA'].includes(element.tagName);
}

/** Input types that are not a line of text, so nothing stands beside a value in them. */
const NOT_TEXT = new Set(['checkbox', 'radio', 'range', 'color', 'file', 'hidden', 'image', 'button', 'submit', 'reset']);

/** @param {Element} control @returns {boolean} Whether a control is a single line of text. */
function isTextInput(control) {
  return control.tagName === 'INPUT' && !NOT_TEXT.has(/** @type {HTMLInputElement} */ (control).type);
}

/** @param {unknown} content @returns {boolean} Whether an adornment is left out. */
function isBlank(content) {
  return content === null || content === undefined || content === '';
}

/**
 * The first form control inside `root` that nothing names yet — no `aria-label`, no
 * `aria-labelledby`, no `<label>` with any text — or null.
 * @param {Element} root
 * @returns {Element|null}
 */
function unnamedControlWithin(root) {
  for (const candidate of root.querySelectorAll('input:not([type="hidden"]), select, textarea')) {
    if (candidate.hasAttribute('aria-label') || candidate.hasAttribute('aria-labelledby')) continue;
    const labels = [.../** @type {HTMLInputElement} */ (candidate).labels ?? []];
    if (labels.some((label) => label.textContent?.trim())) continue;
    return candidate;
  }
  return null;
}

/** @param {HTMLElement} element @param {string[]} names @returns {Map<string, string|null>} */
function rememberAttributes(element, names) {
  return new Map(names.map((name) => [name, element.getAttribute(name)]));
}

/** @param {Element} element @param {Map<string, string|null>} attributes @returns {void} */
function restoreAttributes(element, attributes) {
  for (const [name, value] of attributes) {
    if (value === null) element.removeAttribute(name);
    else element.setAttribute(name, value);
  }
}

/**
 * The properties a native control is built with: the adapter's own `base` over the caller's
 * `props`, with the field name as the control's `name` unless `props` gives one.
 * @param {Field} field Field the control belongs to.
 * @param {Readonly<FieldOptions>} options Field options.
 * @param {Record<string, unknown>} base Properties the adapter owns.
 * @returns {Record<string, unknown>}
 */
function controlProps(field, options, base) {
  const props = { ...(options.props ?? {}) };
  for (const key of Object.keys(props)) {
    if (/^on[a-z]/i.test(key) || key === 'content') delete props[key];
  }
  return { name: field.name || undefined, ...props, ...base };
}

/** @param {'input'|'textarea'} tag @param {string} type @returns {FieldAdapterFactory} */
function textAdapter(tag, type) {
  return (field, options) => {
    const el = h(tag, controlProps(field, options, {
      type: tag === 'input' ? type : undefined,
      placeholder: options.placeholder,
      required: options.required,
      disabled: options.disabled
    }));
    return { ...elementValueAdapter(el), setReadonly: (readonly) => { el.readOnly = readonly; } };
  };
}

/** @param {HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement} el @returns {FieldAdapter} */
function elementValueAdapter(el) {
  return {
    el,
    get: () => el.value,
    set: (value) => { el.value = value == null ? '' : String(value); },
    focus: () => el.focus(),
    setDisabled: (disabled) => { el.disabled = disabled; }
  };
}

/** @param {'int'|'float'} kind @returns {FieldAdapterFactory} */
function numericAdapter(kind) {
  return (field, options) => {
    const coerce = kind === 'int' ? coerceInteger : coerceFloat;
    const input = h('input', controlProps(field, options, {
      type: 'text',
      inputMode: kind === 'int' ? 'numeric' : 'decimal',
      placeholder: options.placeholder,
      required: options.required,
      disabled: options.disabled
    }));
    field.listen(input, 'blur', () => {
      const result = coerce(input.value);
      if (!result.valid) {
        field.setHighlight(field.msg(`field.${kind}`), 'danger');
        return;
      }
      if (result.value !== '') input.value = String(result.value);
      field.clearHighlight();
    });
    return {
      ...elementValueAdapter(input),
      get: () => coerce(input.value).value,
      setReadonly: (readonly) => { input.readOnly = readonly; }
    };
  };
}

/** @type {FieldAdapterFactory} */
const checkboxAdapter = (field, options) => {
  const input = h('input', controlProps(field, options, {
    type: 'checkbox',
    required: options.required,
    disabled: options.disabled
  }));
  return {
    el: input,
    get: () => input.checked,
    set: (value) => { input.checked = Boolean(value); },
    focus: () => input.focus(),
    setDisabled: (disabled) => { input.disabled = disabled; }
  };
};

/** @type {FieldAdapterFactory} */
const selectAdapter = (field, options) => {
  const select = h('select', controlProps(field, options, {
    required: options.required,
    disabled: options.disabled
  }));
  for (const [value, label] of normalizeOptions(options.options)) {
    select.append(h('option', { value }, label));
  }
  return elementValueAdapter(select);
};

/** @type {FieldAdapterFactory} */
const optionListAdapter = (field, options) => {
  const root = h('div', {
    class: 'zx-field__option-list',
    role: 'radiogroup'
  });
  // The radios are grouped by the control's id, not by the field key: radios outside a <form>
  // share one group per name across the whole document, so the same fieldset mounted twice
  // would otherwise check one copy's option by clicking the other's.
  const name = field.controlId;
  const radios = normalizeOptions(options.options).map(([value, label], index) => {
    const input = h('input', {
      type: 'radio',
      name,
      value,
      required: Boolean(options.required) && index === 0,
      disabled: options.disabled
    });
    root.append(h('label', { class: 'zx-field__option' }, input, h('span', {}, label)));
    return input;
  });
  return {
    el: root,
    get: () => radios.find((radio) => radio.checked)?.value ?? '',
    set: (value) => {
      for (const radio of radios) radio.checked = String(value ?? '') === radio.value;
    },
    focus: () => (radios.find((radio) => radio.checked) ?? radios[0])?.focus(),
    setDisabled: (disabled) => {
      for (const radio of radios) radio.disabled = disabled;
      root.setAttribute('aria-disabled', String(disabled));
    }
  };
};

/** @type {FieldAdapterFactory} */
const htmlAdapter = (field, options) => {
  const el = h('div', controlProps(field, options, { class: 'zx-field__static', name: undefined }));
  let adopted = null;
  const set = (value) => {
    restoreAdopted(adopted);
    adopted = null;
    if (value && typeof value === 'object' && typeof value.nodeType === 'number') {
      adopted = { node: value, parent: value.parentNode, next: value.nextSibling };
      el.replaceChildren(value);
    } else {
      el.textContent = value == null ? '' : String(value);
    }
  };
  return {
    el,
    get: () => el.textContent,
    set,
    focus: () => {},
    setDisabled: (disabled) => { el.setAttribute('aria-disabled', String(disabled)); },
    destroy: () => restoreAdopted(adopted)
  };
};

/** @param {{node: Node, parent: Node|null, next: Node|null}|null} adopted @returns {void} */
function restoreAdopted(adopted) {
  if (!adopted) return;
  if (adopted.parent) adopted.parent.insertBefore(
    adopted.node,
    adopted.next?.parentNode === adopted.parent ? adopted.next : null
  );
  else adopted.node.remove();
}

/** @type {FieldAdapterFactory} */
const customAdapter = (field, options) => {
  if (typeof options.adapter !== 'function') throw new TypeError('Custom fields require options.adapter');
  return options.adapter(field, options);
};

/** @param {FieldOptions['options']} options @returns {Array<[string, string]>} */
function normalizeOptions(options) {
  if (Array.isArray(options)) return options.map((value) => [String(value), String(value)]);
  if (options && typeof options === 'object') {
    return Object.entries(options).map(([value, label]) => [value, String(label)]);
  }
  return [];
}

/** The field types drawn with native controls. @returns {Map<string, FieldAdapterFactory>} */
function nativeAdapters() {
  return new Map(/** @type {Array<[string, FieldAdapterFactory]>} */ ([
    ['text', textAdapter('input', 'text')],
    ['password', textAdapter('input', 'password')],
    ['textarea', textAdapter('textarea', 'text')],
    ['checkbox', checkboxAdapter],
    ['int', numericAdapter('int')],
    ['float', numericAdapter('float')],
    ['select', selectAdapter],
    ['optionlist', optionListAdapter],
    ['hidden', textAdapter('input', 'hidden')],
    ['html', htmlAdapter],
    ['custom', customAdapter]
  ]));
}

/**
 * Field value change event.
 * @event Field#change
 * @type {CustomEvent<{value: unknown}>}
 */

/**
 * Live edit before it is committed, from the types whose widget tells the two apart (`code`,
 * `slider`): every keystroke or drag step, where `change` follows only on commit.
 * @event Field#input
 * @type {CustomEvent<{value: unknown}>}
 */

/**
 * Field validation failure event.
 * @event Field#invalid
 * @type {CustomEvent<{message: string}>}
 */
