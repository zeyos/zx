import { Component } from '../../core/component.js';
import { h, restoreTarget, snapshotTarget } from '../../core/dom.js';
import { ICON_SIZE, icon } from '../../core/icons.js';
import { typeahead } from '../../core/keyboard.js';
import { afterMotion } from '../../core/motion.js';
import { position } from '../../core/position.js';
import { uid } from '../../core/util.js';
import { itemColor } from './color.js';
import { matchItems } from './filter.js';
import { canonicalLocale, localeItems, localeSelectOptions } from './locale.js';
import { countryItems, countrySelectOptions } from './country.js';
import { normalizeRegion } from '../flag/flag.js';
import {
  DEFAULT_STATUSES, STATUS_INDICATORS, STATUS_TONES, normalizePriorityLevel, priorityIcon, statusIcon
} from './glyphs.js';

/** @typedef {string|number|boolean|symbol|bigint|null|undefined} Primitive */
/** @typedef {Record<string, any>|Primitive} SelectItem */
/** @typedef {string|((item: SelectItem) => unknown)} SelectValueReader */
/** @typedef {string|((item: SelectItem) => string)} SelectLabelReader */
/** @typedef {{id: string|number, label: string, icon?: string|Node, description?: string, group?: string, invoke?: (detail: SelectActionDetail) => void}} SelectAction */
/**
 * @typedef {Object} SelectOptions
 * @property {SelectItem[]} [items=[]] Available values.
 * @property {SelectItem[]} [fixedItems=[]] Choices pinned above the list, kept through filtering and async loads.
 * @property {string|null} [fixedLabel=null] Optional heading above pinned choices.
 * @property {SelectValueReader} [valueKey='ID'] Item ID property or reader.
 * @property {SelectLabelReader} [labelKey='name'] Item label property or reader.
 * @property {((item: SelectItem) => Node|string)|null} [renderItem=null] Option renderer.
 * @property {((item: SelectItem) => string)|null} [renderValue=null] Selected-value renderer.
 * @property {((item: SelectItem) => Node|string|null)|null} [renderValueAdornment=null] Decorative content before the selected text.
 * @property {((label: string) => Node|string)|null} [renderNone=null] Clear-row renderer.
 * @property {string|null} [noneLabel=null] Clear-row label independent from the input placeholder.
 * @property {SelectAction[]} [actions=[]] Command rows that emit `action` without changing value.
 * @property {unknown} [value=null] Initially selected ID or item.
 * @property {boolean} [disabled=false] Whether interaction is disabled.
 * @property {string} [placeholder=''] Empty control text.
 * @property {string} [label=''] Accessible combobox name; falls back to the placeholder.
 * @property {boolean} [clearable=false] Whether selection may be cleared.
 * @property {false|'local'|SelectFilter} [filter=false] Filtering mode: no filtering (a read-only
 *   input that opens the list), `'local'` matching against `items`, or a function that returns the
 *   items for a query (see `SelectFilter`).
 * @property {Array<SelectValueReader>|null} [searchKeys=null] Fields searched by local filtering.
 * @property {number} [minQuery=0] Minimum async query length.
 * @property {number} [debounce=200] Async query delay in milliseconds.
 * @property {number} [listHeight=280] Maximum list height in pixels.
 * @property {SelectValueReader|null} [groupKey=null] Optional group reader.
 * @property {Record<string, string>|Record<string, Record<string, string>>} [msg] Localized messages.
 * @property {(event: CustomEvent<SelectChangeDetail>) => void} [onchange] Change listener.
 * @property {(event: CustomEvent<Record<string, never>>) => void} [onopen] Open listener.
 * @property {(event: CustomEvent<Record<string, never>>) => void} [onclose] Close listener.
 * @property {(event: CustomEvent<SelectQueryDetail>) => void} [onquery] Async-query listener.
 * @property {(event: CustomEvent<SelectLoadedDetail>) => void} [onloaded] Async-loaded listener.
 * @property {(event: CustomEvent<SelectActionDetail>) => void} [onaction] Preventable command-row listener.
 */
/**
 * @typedef {Object} EntitySelectOptions
 * @property {SelectItem[]} [recent=[]] Choices pinned above ordinary results.
 * @property {string|null} [recentLabel] Heading above recent choices, by default the `select.recent`
 *   message ("Recent"); null shows none.
 * @property {boolean|SelectAction} [create=false] Optional create command at the bottom.
 * @property {string|((item: SelectItem)=>unknown)} [iconKey='icon'] Item icon reader.
 * @property {string|((item: SelectItem)=>unknown)} [colorKey='color'] Optional icon colour reader: a CSS
 * colour or a token reference such as `var(--zx-color-tone-blue-fg)`. Without one the glyph is a
 * neutral tile in muted ink.
 * @property {string|((item: SelectItem)=>unknown)} [subtitleKey='description'] Secondary-text reader.
 * @property {((item: SelectItem, context:{selected:boolean})=>Node|string|null)|null} [renderIcon=null] Entity icon renderer.
 */
/** @typedef {{value: unknown, item: SelectItem|null}} SelectChangeDetail */
/** @typedef {{query: string}} SelectQueryDetail */
/** @typedef {{items: SelectItem[]}} SelectLoadedDetail */
/** @typedef {{id: string|number, action: SelectAction, query: string, select: Select}} SelectActionDetail */
/** @typedef {{item: SelectItem|null, clear: boolean, action: SelectAction|null, element: HTMLElement}} SelectOptionEntry */
/** @typedef {{silent?: boolean}} SelectSetOptions */
/**
 * An asynchronous filter: returns the items for a query, or a promise of them. The second argument
 * carries an `AbortSignal` that aborts as soon as the answer would be ignored — a newer query
 * starts, the list closes (or the Select is disabled), or the Select is destroyed — so the request
 * can be cancelled by passing the signal on, e.g. `fetch(url, { signal })`. A result that arrives
 * after its query was superseded is discarded whether or not the request honoured the signal, so
 * the rejection an aborted request ends in changes nothing.
 * @typedef {(query: string, context: {signal: AbortSignal}) => Promise<SelectItem[]>|SelectItem[]} SelectFilter
 */

// Internal factory configuration; ordinary Select instances keep their IDs unchanged.
const NORMALIZE_VALUE = Symbol('normalizeSelectValue');

const PRIORITY_KEYS = [
  'priority.lowest',
  'priority.low',
  'priority.normal',
  'priority.high',
  'priority.highest'
];
const PRIORITY_FALLBACKS = ['Lowest', 'Low', 'Medium', 'High', 'Highest'];

/**
 * APG editable combobox with optional local or asynchronous filtering.
 *
 * @fires Select#change
 * @fires Select#open
 * @fires Select#close
 * @fires Select#query
 * @fires Select#loaded
 * @extends {Component<SelectOptions>}
 */
export class Select extends Component {
  static cssName = 'select';

  /** @type {SelectOptions} */
  static defaults = {
    items: [],
    fixedItems: [],
    fixedLabel: null,
    valueKey: 'ID',
    labelKey: 'name',
    renderItem: null,
    renderValue: null,
    renderValueAdornment: null,
    renderNone: null,
    noneLabel: null,
    actions: [],
    value: null,
    disabled: false,
    placeholder: '',
    label: '',
    clearable: false,
    filter: false,
    searchKeys: null,
    minQuery: 0,
    debounce: 200,
    listHeight: 280,
    groupKey: null
  };


  /** @returns {HTMLElement} */
  render() {
    // Instance state initialized here because render() runs inside the base
    // constructor, before class-field initializers would run (and clobber it).
    this._items = []; this._visibleItems = []; this._fixedItems = []; this._visibleFixed = []; this._actions = []; this._selected = null; this._optionEntries = []; this._activeIndex = -1; this._open = false; this._disabled = false; this._loading = false; this._requestSequence = 0; this._queryTimer = null; this._queryController = null; this._position = null; this._leaving = null; this._cancelRelease = null; this._createdRoot = false; this._root = null; this._snapshot = null; this._pointerModality = false;
    /** @private @type {(value: string) => string} */
    this._normalizeValue = this.options[NORMALIZE_VALUE] ?? ((value) => value);
    this._createdRoot = this.el === null;
    const root = /** @type {HTMLElement} */ (this.el ?? h('div'));
    this.el = root;
    this._root = root;
    this._snapshot = this._createdRoot ? null : snapshotTarget(root);

    const listId = uid('zx-select-list');
    const input = h('input', {
      ref: 'input',
      class: 'zx-select__input',
      type: 'text',
      role: 'combobox',
      ariaLabel: String(this.options.label || this.options.placeholder || this._message('select.label', 'Select')),
      autocomplete: 'off',
      spellcheck: false,
      ariaExpanded: 'false',
      ariaControls: listId,
      ariaAutocomplete: this.options.filter ? 'list' : 'none',
      placeholder: String(this.options.placeholder ?? ''),
      readOnly: !this.options.filter
    });
    const valueAdornment = h('span', {
      ref: 'valueAdornment',
      class: 'zx-select__value-adornment',
      ariaHidden: 'true',
      hidden: true
    });
    const clear = h('button', {
      ref: 'clear',
      class: 'zx-icon-btn zx-select__clear',
      type: 'button',
      tabIndex: -1,
      ariaLabel: this._message('select.clear', 'Clear selection'),
      hidden: true
    }, icon('x', { size: ICON_SIZE.dismiss }));
    const loading = h('span', {
      ref: 'loading',
      class: 'zx-select__loading',
      role: 'status',
      ariaLabel: this._message('select.loading', 'Loading'),
      hidden: true
    });
    const toggle = h('button', {
      ref: 'toggle',
      class: 'zx-select__toggle',
      type: 'button',
      tabIndex: -1,
      ariaLabel: this._message('select.toggle', 'Toggle options')
    }, icon('chevron-down', { size: ICON_SIZE.chevron }));
    const control = h('div', { ref: 'control', class: 'zx-select__control' },
      valueAdornment, input, clear, loading, toggle
    );
    const list = h('div', {
      ref: 'list',
      class: 'zx-select__list',
      id: listId,
      role: 'listbox'
    });
    list.style.maxBlockSize = `${Math.max(0, Number(this.options.listHeight) || 0)}px`;
    const panel = h('div', {
      ref: 'panel',
      class: 'zx-select__panel',
      popover: 'manual',
      // It grows out of the control and shrinks back into it (`styles/base.css`).
      dataset: { zxOverlay: 'anchored' }
    }, list);
    root.replaceChildren(control, panel);

    this._items = Array.isArray(this.options.items) ? this.options.items.slice() : [];
    this._visibleItems = this._items.slice();
    this._fixedItems = Array.isArray(this.options.fixedItems) ? this.options.fixedItems.slice() : [];
    this._visibleFixed = this._fixedItems.slice();
    this._actions = normalizeSelectActions(this.options.actions);
    this._disabled = Boolean(this.options.disabled);
    this._handleTypeahead = typeahead(
      () => this._optionEntries.filter((entry) => !entry.clear && !entry.action)
        .map((entry) => entry.element),
      (_option, index) => {
        if (!this._open) this.open();
        this._setActive(this._itemEntryIndex(index));
      }
    );

    this.listen(input, 'click', () => this.open());
    this.listen(input, 'input', () => this._onInput());
    this.listen(input, 'keydown', (event) => {
      if (!isModifierKey(/** @type {KeyboardEvent} */ (event))) root.removeAttribute('data-focus-origin');
      this._onKeydown(/** @type {KeyboardEvent} */ (event));
    });
    // A text input matches :focus-visible however it was focused, read-only or not, so a click on
    // a read-only Select would draw the keyboard ring. Track how the user last interacted and mark
    // a pointer focus; the ring then follows keyboard focus only, and returns on the first key.
    this.listen(input, 'focus', () => {
      if (this._pointerModality && /** @type {HTMLInputElement} */ (input).readOnly) {
        root.setAttribute('data-focus-origin', 'pointer');
      } else root.removeAttribute('data-focus-origin');
    });
    this.listen(input, 'blur', () => root.removeAttribute('data-focus-origin'));
    this.listen(document, 'keydown', (event) => {
      if (!isModifierKey(/** @type {KeyboardEvent} */ (event))) this._pointerModality = false;
    }, { capture: true });
    this.listen(toggle, 'click', () => {
      this.focus();
      if (this._open) this.close();
      else this.open();
    });
    this.listen(clear, 'click', () => {
      this.set(null);
      this.focus();
    });
    this.listen(panel, 'pointerdown', (event) => event.preventDefault());
    this.listen(panel, 'click', (event) => this._onOptionClick(event));
    this.listen(document, 'pointerdown', (event) => {
      this._pointerModality = true;
      if (this._open && !root.contains(/** @type {Node} */ (event.target))) this.close();
    }, { capture: true });

    this._renderOptions();
    this.set(this.options.value, { silent: true });
    this._syncDisabled();
    return root;
  }

  /** Selected item ID, or null. */
  get value() {
    return this._selected === null ? null : this._itemValue(this._selected);
  }

  /** @param {unknown} id Selected item ID. */
  set value(id) {
    this.set(id);
  }

  /**
   * Returns the selected item ID, or null: the same as reading `value`, under the `get()`/`set()`
   * pair the other value components share.
   * @returns {unknown}
   */
  get() {
    return this.value;
  }

  /** Selected item, or null. @returns {SelectItem|null} */
  get selected() {
    return this._selected;
  }

  /**
   * Selects an item or item ID. An ID none of the items carries selects nothing; a whole item
   * that is not among them — the current record of an async-filtered Select, whose results have
   * not been loaded — is selected as given.
   * @param {unknown} idOrItem Item ID, item, or null.
   * @param {SelectSetOptions} [options={}] Update behavior.
   * @returns {this}
   * @fires Select#change
   */
  set(idOrItem, { silent = false } = {}) {
    const previousValue = this.value;
    const candidate = typeof idOrItem === 'string' ? this._normalizeValue(idOrItem) : idOrItem;
    let item = candidate == null ? null : this._findItem(candidate);
    if (item === null && candidate !== null && typeof candidate === 'object'
      && this._itemValue(/** @type {SelectItem} */ (candidate)) != null) {
      item = /** @type {SelectItem} */ (candidate);
    }
    this._selected = item;
    this._syncInputValue();
    this._renderOptions();
    const nextValue = this.value;
    if (!silent && !Object.is(previousValue, nextValue)) {
      this.emit('change', { value: nextValue, item });
    }
    return this;
  }

  /**
   * Replaces the available items and preserves selection by ID when possible.
   * @param {SelectItem[]} items New items.
   * @returns {this}
   */
  setItems(items) {
    const selectedValue = this.value;
    const query = this._typedQuery();
    this._cancelQuery();
    this._setLoading(false);
    this._items = Array.isArray(items) ? items.slice() : [];
    this._visibleItems = this._items.slice();
    this._selected = selectedValue == null ? null : this._findItem(selectedValue);
    this._refreshAfterItemChange(query);
    return this;
  }

  /**
   * Replaces the pinned choices and preserves selection by ID when possible.
   * @param {SelectItem[]} items New fixed items.
   * @returns {this}
   */
  setFixedItems(items) {
    const selectedValue = this.value;
    const query = this._typedQuery();
    this._fixedItems = Array.isArray(items) ? items.slice() : [];
    this._visibleFixed = this._fixedItems.slice();
    this._selected = selectedValue == null ? null : this._findItem(selectedValue);
    this._refreshAfterItemChange(query);
    return this;
  }

  /**
   * What the reader has typed into the open list, or null when the input just shows the
   * selection (or the list is closed, or the Select does not filter).
   * @returns {string|null}
   */
  _typedQuery() {
    if (!this._open || !this.options.filter) return null;
    const query = /** @type {HTMLInputElement} */ (this.refs.input).value;
    return query === this._selectedLabel() ? null : query;
  }

  /**
   * Redraws after the items were replaced. A query the reader typed into the open list stays in
   * the input and narrows the new items — locally filtered items by matching, pinned choices
   * always — instead of the full list replacing what they typed.
   * @param {string|null} query Typed query from before the change (see `_typedQuery()`).
   * @returns {void}
   */
  _refreshAfterItemChange(query) {
    if (query !== null) {
      this._visibleFixed = this._matchFixed(query);
      if (this.options.filter === 'local') this._visibleItems = matchItems(this._items, query, this._searchKeys());
      this._syncValueAdornment();
      this.refs.clear.hidden = !this.options.clearable || this._selected === null;
      this._renderOptions();
      this._setActive(this._optionEntries.length > 0 ? 0 : -1);
    } else {
      this._syncInputValue();
      this._renderOptions();
    }
    this._position?.update();
  }

  /** The text the input shows for the selection: '' when nothing is selected. @returns {string} */
  _selectedLabel() {
    if (this._selected === null) return '';
    return typeof this.options.renderValue === 'function'
      ? String(this.options.renderValue(this._selected) ?? '') : this._itemLabel(this._selected);
  }

  /** Replaces command rows without changing the selected value. @param {SelectAction[]} actions @returns {this} */
  setActions(actions) {
    this._actions = normalizeSelectActions(actions);
    this._renderOptions();
    this._position?.update();
    return this;
  }

  /**
   * Restores the configured initial value.
   * @param {{silent?: boolean}} [options={}] Reset behavior.
   * @returns {this}
   */
  reset({ silent = false } = {}) {
    this.set(this.options.value, { silent });
    return this;
  }

  /** Opens the option panel. @returns {this} @fires Select#open */
  open() {
    return this._openPanel(true);
  }

  /** @param {boolean} selectText Whether to select the existing label. @returns {this} */
  _openPanel(selectText) {
    if (this._disabled || this._open) return this;
    this._open = true;
    this.el.setAttribute('data-state', 'open');
    this.refs.input.setAttribute('aria-expanded', 'true');
    this._renderOptions();
    // Opened again while leaving: the exit reverses from where it got to.
    this._releasePanel();
    this._position = position(this.refs.control, /** @type {HTMLElement} */ (this.refs.panel), {
      placement: 'bottom-start',
      flip: true,
      matchWidth: true
    });
    // Set the active option only after position() shows the popover — scrollIntoView
    // is a no-op while the panel is still hidden.
    this._setActive(this._selectedEntryIndex());
    if (this._activeIndex < 0 && this._optionEntries.length > 0) this._setActive(0);
    if (selectText && this.options.filter && this._selected !== null) {
      /** @type {HTMLInputElement} */ (this.refs.input).select();
    }
    if (typeof this.options.filter === 'function') this._scheduleAsyncQuery('');
    this.emit('open', {});
    return this;
  }

  /** Closes the option panel and restores the selected label. @returns {this} @fires Select#close */
  close() {
    if (!this._open) return this;
    this._open = false;
    this._cancelQuery();
    this._setLoading(false);
    // Hidden now; what positioning changed is restored once the exit is over.
    this._leaving = this._position;
    this._position = null;
    this._leaving?.hide();
    this._cancelRelease?.();
    this._cancelRelease = afterMotion(/** @type {HTMLElement} */ (this.refs.panel), () => this._releasePanel());
    this.el.setAttribute('data-state', 'closed');
    this.refs.input.setAttribute('aria-expanded', 'false');
    this.refs.input.removeAttribute('aria-activedescendant');
    this._activeIndex = -1;
    this._visibleItems = this._items.slice();
    this._visibleFixed = this._fixedItems.slice();
    this._syncInputValue();
    this.emit('close', {});
    return this;
  }

  /** Enables user interaction. @returns {this} */
  enable() {
    this._disabled = false;
    this._syncDisabled();
    return this;
  }

  /** Disables user interaction and closes the panel. @returns {this} */
  disable() {
    this.close();
    this._disabled = true;
    this._syncDisabled();
    return this;
  }

  /** Moves focus to the combobox input. @returns {this} */
  focus() {
    /** @type {HTMLInputElement} */ (this.refs.input).focus();
    return this;
  }

  /**
   * Creates a locale Select with native/localized names, pinned choices, and optional flags.
   * Values are canonical BCP 47 tags; initial values and `set()` accept underscores and any case.
   * @param {Element|string|null} target Component target.
   * @param {import('./locale.js').LocaleSelectOptions & SelectOptions} [options={}] Locale options
   *   and Select overrides other than items, readers, and renderers.
   * @returns {Select}
   */
  static locale(target, options = {}) {
    const select = new Select(target, {
      ...localeSelectOptions(options),
      [NORMALIZE_VALUE]: (value) => canonicalLocale(value) ?? value
    });
    select.el.setAttribute('data-preset', 'locale');
    return select;
  }

  /**
   * Builds locale items without the DOM, for lists and summaries using the same names.
   * @param {Array<string|import('./locale.js').LocaleItem>} locales Locale tags or specifications.
   * @param {Pick<import('./locale.js').LocaleSelectOptions, 'displayLocale'|'display'|'flagRegions'|'sort'>} [options={}] Naming options.
   * @returns {ReturnType<typeof localeItems>}
   */
  static localeItems(locales, options = {}) {
    return localeItems(locales, options);
  }

  /**
   * Creates a country Select with localized names, pinned choices, and optional flags. Search
   * includes the English name, ISO code, and descriptions; initial values and `set()` accept either case.
   * @param {Element|string|null} target Component target.
   * @param {import('./country.js').CountrySelectOptions & SelectOptions} [options={}] Country options
   *   and Select overrides other than items, readers, and renderers.
   * @returns {Select}
   */
  static country(target, options = {}) {
    const select = new Select(target, {
      ...countrySelectOptions(options),
      [NORMALIZE_VALUE]: (value) => normalizeRegion(value) ?? value
    });
    select.el.setAttribute('data-preset', 'country');
    return select;
  }

  /**
   * Builds country items without the DOM, defaulting to the ISO country catalogue.
   * @param {Array<string|import('./country.js').CountryItem>} [countries] Country codes or specifications.
   * @param {Pick<import('./country.js').CountrySelectOptions, 'displayLocale'|'showCode'|'sort'>} [options={}] Naming options.
   * @returns {ReturnType<typeof countryItems>}
   */
  static countryItems(countries, options = {}) {
    return countryItems(countries, options);
  }

  /**
   * Creates the five-level priority preset: values 0 (lowest) to 4 (highest), each drawn as grey
   * signal bars filled to its level, except the highest, which is the one coloured level — a
   * danger square with an exclamation mark. A "No priority" row (value null, a row of dashes)
   * heads the list and labels the empty control; `clearable: false` removes it.
   * @param {Element|string|null} target Component target.
   * @param {SelectOptions} [options={}] Select overrides other than items and renderers.
   *   `clearable` defaults to true here; `noneLabel` and `placeholder` default to the
   *   `priority.none` message ("No priority").
   * @returns {Select}
   */
  static priority(target, options = {}) {
    const requestedValue = options.value ?? null;
    const clearable = options.clearable ?? true;
    /** @type {Select|null} */
    let select = null;
    // The constructor renders the list once before `select` is assigned; the label is settled by
    // the setItems() below, which renders it again.
    const noneLabel = () => options.noneLabel
      ?? (select ? select._message('priority.none', 'No priority') : 'No priority');
    // The requested value is the configured one, so reset() returns to it; it is applied below,
    // once the items exist.
    select = new Select(target, {
      ...options,
      clearable,
      value: requestedValue,
      items: [],
      renderItem(item) {
        return priorityContent(item, true);
      },
      renderNone: options.renderNone ?? (() => priorityContent({ level: null, name: noneLabel() }, true)),
      renderValueAdornment(item) { return priorityIndicator(item.level); }
    });
    if (clearable && !options.placeholder) {
      /** @type {HTMLInputElement} */ (select.refs.input).placeholder = noneLabel();
    }
    const preset = select;
    select.setItems(PRIORITY_KEYS.map((key, level) => {
      let name = level === 2 ? preset.msg('priority.medium') : key;
      if (name === 'priority.medium') name = preset._message(key, PRIORITY_FALLBACKS[level]);
      else if (level !== 2) name = preset._message(key, PRIORITY_FALLBACKS[level]);
      return { ID: level, name, level };
    }));
    select.set(requestedValue, { silent: true });
    return select;
  }

  /**
   * Creates a status picker with shape- and color-distinct workflow indicators.
   * @param {Element|string|null} target Component target.
   * @param {SelectOptions & {items?: Array<Record<string, any>>}} [options={}] Select overrides and status items.
   * @returns {Select}
   */
  static status(target, options = {}) {
    const { items = null, value = null, ...rest } = options;
    // The requested value is the configured one, so reset() returns to it; it is applied below,
    // once the items exist.
    const select = new Select(target, {
      ...rest,
      value,
      items: [],
      renderItem(item) { return statusContent(item); },
      renderValueAdornment(item) { return statusIndicator(item); }
    });
    const statuses = Array.isArray(items) ? items.map(normalizeStatusItem).filter(Boolean)
      : DEFAULT_STATUSES.map(([ID, key, fallback, indicator, tone], index) => ({
        ID,
        name: select._message(key, fallback),
        indicator,
        tone,
        shortcut: String(index + 1)
      }));
    select.setItems(statuses);
    select.set(value, { silent: true });
    return select;
  }

  /**
   * Creates a rich entity picker with optional Recent choices and a create command.
   * @param {Element|string|null} target Component target.
   * @param {SelectOptions & EntitySelectOptions} [options={}] Entity-preset options.
   * @returns {Select}
   */
  static entity(target, options = {}) {
    const {
      recent = [], recentLabel = message('select.recent', options), create = false, iconKey = 'icon',
      colorKey = 'color', subtitleKey = 'description', renderIcon = null,
      fixedItems = [], actions = [], renderItem = null, renderValueAdornment = null,
      ...rest
    } = options;
    const visual = (item, selected = false) => {
      if (typeof renderIcon === 'function') return renderIcon(item, { selected });
      const value = readSelectItem(item, iconKey);
      if (value && typeof value === 'object' && typeof value.nodeType === 'number') return value.cloneNode(true);
      if (typeof value !== 'string' || !value) return null;
      const color = itemColor(readSelectItem(item, colorKey));
      return h('span', {
        class: 'zx-select__entity-glyph',
        style: color ? { '--zx-select-entity-color': color } : null,
        ariaHidden: 'true'
      }, icon(value, { size: 14 }));
    };
    const createAction = create ? normalizeEntityCreateAction(create, options) : null;
    const select = new Select(target, {
      ...rest,
      fixedItems: [...(Array.isArray(recent) ? recent : []), ...(Array.isArray(fixedItems) ? fixedItems : [])],
      fixedLabel: Array.isArray(recent) && recent.length ? recentLabel : rest.fixedLabel ?? null,
      actions: [...(Array.isArray(actions) ? actions : []), ...(createAction ? [createAction] : [])],
      renderItem: renderItem ?? ((item) => {
        const decoration = visual(item, false);
        const subtitle = readSelectItem(item, subtitleKey);
        const copy = h('span', { class: 'zx-select__entity-copy' },
          h('span', { class: 'zx-select__entity-label' }, String(readSelectItem(item, rest.labelKey ?? 'name') ?? '')),
          subtitle == null || subtitle === ''
            ? null : h('span', { class: 'zx-select__entity-subtitle' }, String(subtitle)));
        return h('span', { class: 'zx-select__entity' },
          decoration ? h('span', { class: 'zx-select__entity-icon', ariaHidden: 'true' }, decoration) : null,
          copy);
      }),
      renderValueAdornment: renderValueAdornment ?? ((item) => visual(item, true))
    });
    select.el.dataset.preset = 'entity';
    return select;
  }

  /**
   * Creates the record-permission picker: the fixed Private and Public choices above the groups a
   * record can be shared with. The value is the tri-state a record field stores — `false` for
   * private, `true` for public, or a group ID — so the control binds straight to that field.
   *
   * @param {Element|string|null} target Component target.
   * @param {SelectOptions & {groups?: SelectItem[]|SelectFilter}} [options={}]
   *   Select overrides other than the fixed choices; `groups` holds the shareable groups, either as
   *   an array (filtered locally) or as a loader function (queried remotely, and handed the same
   *   `{signal}` as any `filter` function).
   * @returns {Select}
   */
  static permission(target, options = {}) {
    const {
      groups = [], value = true, valueKey = 'ID', labelKey = 'name', filter = 'local', ...rest
    } = options;
    const loader = typeof groups === 'function' ? groups : null;
    const shareable = loader ? [] : groups;
    const choices = [{ ID: false, name: 'Private' }, { ID: true, name: 'Public' }];
    const select = new Select(target, {
      // An async group loader is the data source and cannot be disconnected by an incidental
      // `filter` override. Array-backed groups still honor local/disabled filtering.
      filter: loader ?? filter,
      ...rest,
      // The requested value is the configured one, so reset() returns to it; it is applied
      // below, once the fixed choices exist.
      value,
      items: shareable,
      fixedItems: [],
      // The two choices carry their own ID and label, so a caller's group readers stay untouched.
      valueKey: (item) => choices.includes(item) ? item.ID : readItem(item, valueKey),
      labelKey: (item) => choices.includes(item) ?
        item.name : String(readItem(item, labelKey) ?? '')
    });
    choices[0].name = select._message('permission.private', 'Private');
    choices[1].name = select._message('permission.public', 'Public');
    select.setFixedItems(choices);
    select.set(value, { silent: true });
    return select;
  }

  /**
   * Finishes a close once the panel's exit is over — or at once, when it opens again or the select
   * goes away. Does nothing when no close is pending.
   * @returns {void}
   */
  _releasePanel() {
    this._cancelRelease?.();
    this._cancelRelease = null;
    const leaving = this._leaving;
    this._leaving = null;
    leaving?.destroy();
  }

  /** Cleans up the panel, pending async work, and enhanced target contents. @returns {void} */
  destroy() {
    this._cancelQuery();
    this._position?.destroy();
    this._position = null;
    this._releasePanel();
    const root = /** @type {HTMLElement} */ (this.el);
    if (!this._createdRoot && root) restoreTarget(root, this._snapshot);
    super.destroy();
  }

  /** @param {KeyboardEvent} event @returns {void} */
  _onKeydown(event) {
    if (this._disabled) return;
    // Keys that confirm or steer an IME composition (Enter, arrows) belong to the IME.
    if (event.isComposing || event.keyCode === 229) return;
    if (this._open && isPrintable(event)) {
      const shortcut = this._optionEntries.findIndex((entry) => !entry.clear && !entry.action
        && String((/** @type {Record<string, any>|null} */ (entry.item))?.shortcut ?? '') === event.key);
      if (shortcut >= 0) {
        event.preventDefault();
        this._setActive(shortcut);
        this._chooseEntry(this._optionEntries[shortcut]);
        return;
      }
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!this._open) this.open();
      else this._moveActive(1);
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!this._open) {
        this.open();
        this._setActive(this._optionEntries.length - 1);
      } else this._moveActive(-1);
      return;
    }
    // Home and End move the caret through a query the reader typed; they move through the options
    // of a read-only input, an empty one, or one that still just shows the selection.
    const listKeys = this._open && !this._typedQuery();
    if (event.key === 'Home' && listKeys) {
      event.preventDefault();
      this._setActive(0);
      return;
    }
    if (event.key === 'End' && listKeys) {
      event.preventDefault();
      this._setActive(this._optionEntries.length - 1);
      return;
    }
    if (event.key === 'Enter' && this._open) {
      event.preventDefault();
      this._chooseEntry(this._optionEntries[this._activeIndex]);
      return;
    }
    if (event.key === 'Escape' && this._open) {
      event.preventDefault();
      this.close();
      return;
    }
    if (event.key === 'Tab' && this._open) {
      this.close();
      return;
    }
    if (!this.options.filter && isPrintable(event)) this._handleTypeahead(event);
  }

  /** @returns {void} */
  _onInput() {
    if (!this.options.filter) return;
    const query = /** @type {HTMLInputElement} */ (this.refs.input).value;
    this._syncValueAdornment();
    if (!this._open) this._openPanel(false);
    if (this.options.filter === 'local') {
      this._visibleFixed = this._matchFixed(query);
      this._visibleItems = matchItems(this._items, query, this._searchKeys());
      this._renderOptions();
      this._setActive(this._optionEntries.length > 0 ? 0 : -1);
      this._position?.update();
    } else if (typeof this.options.filter === 'function') {
      this._scheduleAsyncQuery(query);
    }
  }

  /** @param {Event} event @returns {void} */
  _onOptionClick(event) {
    const option = /** @type {Element|null} */ (event.target)?.closest?.('[role="option"]');
    if (!option || !this.refs.panel.contains(option)) return;
    this._chooseEntry(this._optionEntries[Number(option.getAttribute('data-index'))]);
  }

  /** @param {SelectOptionEntry|undefined} entry @returns {void} */
  _chooseEntry(entry) {
    if (!entry) return;
    if (entry.action) {
      const detail = {
        id: entry.action.id,
        action: entry.action,
        query: /** @type {HTMLInputElement} */ (this.refs.input).value,
        select: this
      };
      const action = this.emit('action', detail);
      if (!action.defaultPrevented) entry.action.invoke?.(detail);
      this.close();
      this.focus();
      return;
    }
    this.set(entry.clear ? null : entry.item);
    this.close();
    this.focus();
  }

  /** @param {number} delta @returns {void} */
  _moveActive(delta) {
    const length = this._optionEntries.length;
    if (length === 0) return;
    this._setActive((this._activeIndex + delta + length) % length);
  }

  /** @param {number} index @returns {void} */
  _setActive(index) {
    this._activeIndex = index >= 0 && index < this._optionEntries.length ? index : -1;
    this._optionEntries.forEach((entry, entryIndex) => {
      if (entryIndex === this._activeIndex) entry.element.setAttribute('data-active', 'true');
      else entry.element.removeAttribute('data-active');
    });
    const active = this._optionEntries[this._activeIndex]?.element;
    if (active) {
      this.refs.input.setAttribute('aria-activedescendant', active.id);
      active.scrollIntoView?.({ block: 'nearest' });
    } else {
      this.refs.input.removeAttribute('aria-activedescendant');
    }
  }

  /** @returns {void} */
  _renderOptions() {
    const list = this.refs.list;
    if (!list) return;
    list.replaceChildren();
    this._optionEntries = [];
    let lastGroup = Symbol('initial-group');
    const fixed = this._uniqueItems(this._visibleFixed);
    const items = this._uniqueItems(this._visibleItems, fixed);

    if (this.options.clearable) {
      this._appendOption(null, true, this.options.noneLabel
        ?? this._message('select.none', 'No selection'));
    }
    if (fixed.length > 0 && this.options.fixedLabel) {
      list.append(h('div', { class: 'zx-select__group', role: 'presentation' }, String(this.options.fixedLabel)));
    }
    for (const item of fixed) this._appendOption(item, false);
    // A group heading already divides the two sections, and a rule right above one reads as a slip.
    if (fixed.length > 0 && items.length > 0 && !this.options.groupKey) {
      list.append(h('div', { class: 'zx-select__separator', role: 'presentation' }));
    }
    for (const item of items) {
      if (this.options.groupKey) {
        const group = this._read(item, this.options.groupKey);
        if (!Object.is(group, lastGroup)) {
          list.append(h('div', {
            class: 'zx-select__group',
            role: 'presentation'
          }, String(group ?? '')));
          lastGroup = group;
        }
      }
      this._appendOption(item, false);
    }
    if (this._actions.length > 0) {
      if (fixed.length > 0 || items.length > 0 || this.options.clearable) {
        list.append(h('div', { class: 'zx-select__separator', role: 'presentation' }));
      }
      let actionGroup = Symbol('initial-action-group');
      for (const action of this._actions) {
        if (action.group && action.group !== actionGroup) {
          list.append(h('div', {
            class: 'zx-select__group',
            role: 'presentation'
          }, action.group));
          actionGroup = action.group;
        }
        this._appendAction(action);
      }
    }
    if (items.length === 0 && fixed.length === 0
      && this._actions.length === 0 && !this._loading) {
      list.append(h('div', {
        class: 'zx-select__empty',
        role: 'status'
      }, this._message('select.empty', 'No matches')));
    }
    this._setActive(-1);
  }

  /** @param {SelectItem|null} item @param {boolean} clear @param {string} [label] @returns {void} */
  _appendOption(item, clear, label) {
    const selected = clear ? this._selected === null :
      this._selected !== null && Object.is(this._itemValue(item), this.value);
    const index = this._optionEntries.length;
    const content = clear && typeof this.options.renderNone === 'function'
      ? normalizeRenderedContent(this.options.renderNone(String(label ?? '')))
      : clear ? String(label ?? '') : this._renderItem(item);
    const option = h('div', {
      class: 'zx-select__option',
      id: uid('zx-select-option'),
      role: 'option',
      ariaSelected: String(selected),
      dataset: { index }
    }, h('span', { class: 'zx-select__option-content' }, content));
    if (selected) option.append(icon('check', { size: ICON_SIZE.check }));
    this.refs.list.append(option);
    this._optionEntries.push({ item, clear, action: null, element: option });
  }

  /** @param {SelectAction} action @returns {void} */
  _appendAction(action) {
    const index = this._optionEntries.length;
    const visual = selectActionIcon(action.icon);
    const option = h('div', {
      class: 'zx-select__option zx-select__action',
      id: uid('zx-select-option'),
      role: 'option',
      ariaSelected: 'false',
      dataset: { index, kind: 'action' }
    }, h('span', { class: 'zx-select__option-content zx-select__action-content' },
      visual ? h('span', { class: 'zx-select__action-icon', ariaHidden: 'true' }, visual) : null,
      h('span', { class: 'zx-select__action-copy' },
        h('span', { class: 'zx-select__action-label' }, action.label),
        action.description ? h('span', { class: 'zx-select__action-description' }, action.description) : null)));
    this.refs.list.append(option);
    this._optionEntries.push({ item: null, clear: false, action, element: option });
  }

  /** @param {SelectItem|null} item @returns {Node|string} */
  _renderItem(item) {
    if (typeof this.options.renderItem === 'function') {
      const rendered = this.options.renderItem(item);
      return normalizeRenderedContent(rendered);
    }
    return this._itemLabel(item);
  }

  /** @param {string} query @returns {void} */
  _scheduleAsyncQuery(query) {
    if (this._queryTimer !== null) clearTimeout(this._queryTimer);
    this._requestSequence += 1;
    const sequence = this._requestSequence;
    this._abortQuery();
    // An abort listener of the application's that started another query has superseded this one.
    if (sequence !== this._requestSequence) return;
    this._visibleFixed = this._matchFixed(query);
    if (query.length < Math.max(0, Number(this.options.minQuery) || 0)) {
      this._setLoading(false);
      this._visibleItems = [];
      this._renderOptions();
      return;
    }
    this._setLoading(true);
    this._renderOptions();
    this._position?.update();
    const delay = Math.max(0, Number(this.options.debounce) || 0);
    this._queryTimer = setTimeout(() => {
      this._queryTimer = null;
      this._runAsyncQuery(query, sequence);
    }, delay);
  }

  /** @param {string} query @param {number} sequence @returns {Promise<void>} */
  async _runAsyncQuery(query, sequence) {
    if (sequence !== this._requestSequence || typeof this.options.filter !== 'function') return;
    // The controller is in place before `query` is reported, so a listener that closes or destroys
    // the Select aborts it; and a query it superseded or cancelled never starts.
    const controller = new AbortController();
    this._queryController = controller;
    this.emit('query', { query });
    if (sequence !== this._requestSequence || controller.signal.aborted) {
      if (this._queryController === controller) this._queryController = null;
      return;
    }
    try {
      const result = await this.options.filter(query, { signal: controller.signal });
      if (sequence !== this._requestSequence || !this._open) return;
      this._items = Array.isArray(result) ? result.slice() : [];
      this._visibleItems = this._items.slice();
      this._setLoading(false);
      this._renderOptions();
      this._setActive(this._optionEntries.length > 0 ? 0 : -1);
      this._position?.update();
      this.emit('loaded', { items: this._items.slice() });
    } catch {
      if (sequence !== this._requestSequence || !this._open) return;
      this._items = [];
      this._visibleItems = [];
      this._setLoading(false);
      this._renderOptions();
      this._position?.update();
    } finally {
      // A settled request has nothing left to cancel.
      if (this._queryController === controller) this._queryController = null;
    }
  }

  /** @returns {void} */
  _cancelQuery() {
    if (this._queryTimer !== null) clearTimeout(this._queryTimer);
    this._queryTimer = null;
    this._requestSequence += 1;
    this._abortQuery();
  }

  /**
   * Aborts the signal handed to the filter for the request in flight. Callers move the sequence on
   * first, so whatever the aborted request resolves or rejects with is already stale.
   * @returns {void}
   */
  _abortQuery() {
    const controller = this._queryController;
    this._queryController = null;
    controller?.abort();
  }

  /** @param {boolean} loading @returns {void} */
  _setLoading(loading) {
    this._loading = loading;
    this.refs.loading.hidden = !loading;
    this.refs.input.setAttribute('aria-busy', String(loading));
    this.refs.list.setAttribute('aria-busy', String(loading));
    if (loading) this._root?.setAttribute('data-loading', 'true');
    else this._root?.removeAttribute('data-loading');
  }

  /** @returns {void} */
  _syncInputValue() {
    if (!this.refs.input) return;
    const input = /** @type {HTMLInputElement} */ (this.refs.input);
    input.value = this._selected === null ? '' :
      (typeof this.options.renderValue === 'function' ?
        String(this.options.renderValue(this._selected) ?? '') : this._itemLabel(this._selected));
    this._syncValueAdornment();
    this.refs.clear.hidden = !this.options.clearable || this._selected === null;
  }

  /** @returns {void} */
  _syncValueAdornment() {
    const host = this.refs.valueAdornment;
    if (!host) return;
    const selectedLabel = this._selected === null ? '' :
      (typeof this.options.renderValue === 'function'
        ? String(this.options.renderValue(this._selected) ?? '') : this._itemLabel(this._selected));
    const query = String((/** @type {HTMLInputElement} */ (this.refs.input))?.value ?? '');
    if (this._selected === null || typeof this.options.renderValueAdornment !== 'function'
      || Boolean(this.options.filter && query !== selectedLabel)) {
      host.replaceChildren();
      host.hidden = true;
      return;
    }
    const rendered = this.options.renderValueAdornment(this._selected);
    const content = normalizeRenderedContent(rendered);
    host.replaceChildren(content instanceof Node ? content : document.createTextNode(content));
    host.hidden = rendered == null || (typeof content === 'string' && content === '');
  }

  /** @returns {void} */
  _syncDisabled() {
    const input = /** @type {HTMLInputElement} */ (this.refs.input);
    const clear = /** @type {HTMLButtonElement} */ (this.refs.clear);
    const toggle = /** @type {HTMLButtonElement} */ (this.refs.toggle);
    input.disabled = this._disabled;
    clear.disabled = this._disabled;
    toggle.disabled = this._disabled;
    this._root?.setAttribute('aria-disabled', String(this._disabled));
  }

  /** @param {unknown} candidate @returns {SelectItem|null} */
  _findItem(candidate) {
    // Fixed choices are searched too: an async filter replaces the item list on every query, so a
    // pinned value would otherwise stop resolving the moment the first result arrived.
    const pool = this._fixedItems.length === 0 ? this._items : [...this._fixedItems, ...this._items];
    const direct = pool.find((item) => item === candidate);
    if (direct !== undefined) return direct;
    const value = candidate !== null && typeof candidate === 'object' ?
      this._itemValue(/** @type {SelectItem} */ (candidate)) : candidate;
    return pool.find((item) => Object.is(this._itemValue(item), value)) ?? null;
  }

  /** @param {SelectItem|null} item @returns {unknown} */
  _itemValue(item) {
    return this._read(item, this.options.valueKey);
  }

  /** @param {SelectItem|null} item @returns {string} */
  _itemLabel(item) {
    const value = this._read(item, this.options.labelKey);
    return String(value ?? '');
  }

  /** @param {SelectItem|null} item @param {SelectValueReader|SelectLabelReader} reader @returns {unknown} */
  _read(item, reader) {
    return readItem(item, reader);
  }

  /** @returns {Array<SelectValueReader|SelectLabelReader>} */
  _searchKeys() {
    return this.options.searchKeys ?? [this.options.labelKey];
  }

  /**
   * Narrows the pinned choices. They are always matched here and never handed to a filter
   * function: a fixed choice belongs to the control, not to whatever the remote source returns.
   * @param {string} query Search text.
   * @returns {SelectItem[]}
   */
  _matchFixed(query) {
    return matchItems(this._fixedItems, query, this._searchKeys());
  }

  /** De-duplicates choices by public value while preserving caller order. @param {SelectItem[]} items @param {SelectItem[]} [excluded=[]] @returns {SelectItem[]} */
  _uniqueItems(items, excluded = []) {
    const values = excluded.map((item) => this._itemValue(item));
    return items.filter((item) => {
      const value = this._itemValue(item);
      if (values.some((candidate) => Object.is(candidate, value))) return false;
      values.push(value);
      return true;
    });
  }

  /** @returns {number} */
  _selectedEntryIndex() {
    if (this._selected === null) return this.options.clearable ? 0 : -1;
    return this._optionEntries.findIndex((entry) =>
      !entry.clear && Object.is(this._itemValue(entry.item), this.value)
    );
  }

  /** @param {number} itemIndex @returns {number} */
  _itemEntryIndex(itemIndex) {
    return itemIndex + (this.options.clearable ? 1 : 0);
  }

  /** @param {string} key @param {string} fallback @returns {string} */
  _message(key, fallback) {
    const message = this.msg(key);
    return message === key ? fallback : message;
  }
}

/** @param {SelectItem} item @param {unknown} reader @returns {unknown} */
function readSelectItem(item, reader) {
  if (typeof reader === 'function') return reader(item);
  if (item !== null && typeof item === 'object' && typeof reader === 'string') return item[reader];
  return null;
}

/**
 * Resolves a message for a preset, which hands text to the constructor before an instance exists.
 * `msg()` reads the `msg` option off whatever object borrows it, so the preset's own option counts.
 * @param {string} key Message key.
 * @param {SelectOptions} options Options the preset was given.
 * @returns {string}
 */
function message(key, options) {
  return Component.prototype.msg.call({ options }, key);
}

/** @param {boolean|SelectAction} value @param {SelectOptions} options @returns {SelectAction} */
function normalizeEntityCreateAction(value, options) {
  const descriptor = value === true ? {} : value;
  return {
    id: descriptor.id ?? 'create', label: descriptor.label ?? message('select.create', options),
    description: descriptor.description, group: descriptor.group ?? message('select.createGroup', options),
    icon: descriptor.icon ?? 'plus', invoke: descriptor.invoke
  };
}

/** @param {unknown} value @returns {boolean} */

/** @param {unknown} rendered @returns {Node|string} */
function normalizeRenderedContent(rendered) {
  return rendered && typeof rendered === 'object' && 'nodeType' in rendered
    ? /** @type {Node} */ (rendered) : String(rendered ?? '');
}

/** @param {unknown} actions @returns {SelectAction[]} */
function normalizeSelectActions(actions) {
  if (!Array.isArray(actions)) return [];
  return actions.filter((action) => action && typeof action === 'object'
    && action.id != null && action.label != null).map((action) => ({
    ...action,
    label: String(action.label),
    description: action.description == null ? undefined : String(action.description),
    group: action.group == null ? undefined : String(action.group)
  }));
}

/** @param {unknown} visual @returns {Node|null} */
function selectActionIcon(visual) {
  if (typeof visual === 'string') return icon(visual);
  if (visual instanceof Node) return visual.cloneNode(true);
  return null;
}

/** @param {Record<string, any>} item @param {boolean} label @returns {Node} */
function priorityContent(item, label) {
  return h('span', { class: 'zx-select__priority' },
    priorityIndicator(item.level),
    label ? h('span', {}, String(item.name)) : null);
}

/**
 * The priority glyph `priorityIcon()` draws, carrying the Select's own class as well so styles
 * written against it keep applying.
 * @param {unknown} level Priority level 0–4, or null for none.
 * @returns {Node}
 */
function priorityIndicator(level) {
  const glyph = priorityIcon(/** @type {number|null} */ (normalizePriorityLevel(level)));
  glyph.classList.add('zx-select__priority-icon');
  return glyph;
}

/** @param {unknown} input @returns {Record<string, any>|null} */
function normalizeStatusItem(input) {
  if (!input || typeof input !== 'object' || input.ID == null || input.name == null) return null;
  return {
    ...input,
    name: String(input.name),
    indicator: STATUS_INDICATORS.includes(String(input.indicator)) ? String(input.indicator) : 'ring',
    tone: STATUS_TONES.includes(String(input.tone)) ? String(input.tone) : 'muted',
    description: input.description == null ? '' : String(input.description),
    shortcut: input.shortcut == null ? '' : String(input.shortcut)
  };
}

/** @param {Record<string, any>} item @returns {Node} */
function statusContent(item) {
  return h('span', { class: 'zx-select__status' },
    statusIndicator(item),
    h('span', { class: 'zx-select__status-copy' },
      h('span', { class: 'zx-select__status-label' }, String(item.name)),
      item.description ? h('span', { class: 'zx-select__status-description' }, item.description) : null),
    item.shortcut ? h('kbd', { class: 'zx-select__status-shortcut' }, item.shortcut) : null);
}

/**
 * The status glyph `statusIcon()` draws for a settled status item, carrying the Select's own class
 * as well so styles written against it keep applying.
 * @param {Record<string, any>} item Normalized status item.
 * @returns {Node}
 */
function statusIndicator(item) {
  const glyph = statusIcon({ indicator: item.indicator ?? 'ring', tone: item.tone ?? 'muted' });
  glyph.classList.add('zx-select__status-indicator');
  return glyph;
}

/** Change emitted when the selected value changes. @event Select#change @type {CustomEvent<SelectChangeDetail>} */
/** Panel-open notification. @event Select#open @type {CustomEvent<Record<string, never>>} */
/** Panel-close notification. @event Select#close @type {CustomEvent<Record<string, never>>} */
/** Async-query start notification. @event Select#query @type {CustomEvent<SelectQueryDetail>} */
/** Async results notification. @event Select#loaded @type {CustomEvent<SelectLoadedDetail>} */
/** Command-row activation; preventing it suppresses the action callback. @event Select#action @type {CustomEvent<SelectActionDetail>} */

/**
 * Reads a value off an item through a property name or a reader function.
 * @param {SelectItem|null} item Item to read.
 * @param {SelectValueReader|SelectLabelReader} reader Property name or reader.
 * @returns {unknown}
 */
function readItem(item, reader) {
  if (typeof reader === 'function') return reader(item);
  if (item === null || typeof item !== 'object') return item;
  return item[reader];
}

/**
 * Reports a key press that says nothing about how the user is moving focus: a lone modifier, or a
 * shortcut chord the page or the browser handles.
 * @param {KeyboardEvent} event Key event.
 * @returns {boolean}
 */
function isModifierKey(event) {
  return ['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(event.key)
    || event.ctrlKey || event.metaKey;
}

/** @param {KeyboardEvent} event @returns {boolean} */
function isPrintable(event) {
  return event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey;
}
