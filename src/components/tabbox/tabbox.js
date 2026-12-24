import { Component } from '../../core/component.js';
import { h } from '../../core/dom.js';
import { ICON_SIZE, icon } from '../../core/icons.js';
import { rovingStep } from '../../core/keyboard.js';
import { uid } from '../../core/util.js';
import { syncPanelStop } from '../../internal/focus-stops.js';

/** @typedef {Node|Component|(() => Node|Component)} TabContent */

/**
 * @typedef {Object} TabDefinition
 * @property {string} name Stable tab name.
 * @property {string} title Visible tab label.
 * @property {TabContent} content Panel content or a lazy content factory.
 * @property {string} [icon] Icon name passed to `icon()`, shown before the title.
 * @property {boolean} [closable=false] Whether the tab shows a close control and Delete closes it.
 * @property {boolean} [disabled=false] Whether the tab is unavailable.
 * @property {boolean} [hidden=false] Whether the tab is left out until `showTab()`, for a part that
 *   only some records have. It keeps its place among the others.
 */

/** @typedef {'divided'|'bracket'|'line'|'segmented'} TabboxVariant */

/** The variants whose selection the tab list draws once and slides: an underline, a pill. */
const INDICATOR_VARIANTS = new Set(['line', 'segmented']);

/**
 * Tab row appearances. All four are square-cornered; the boxed ones read the
 * `--zx-tabbox-radius` custom property if an application wants rounding back.
 */
const VARIANTS = new Set(['divided', 'bracket', 'line', 'segmented']);

/**
 * @typedef {Object} TabInsertOptions
 * @property {number} [index] Zero-based insertion index; omitted appends.
 */

/**
 * @typedef {Object} TabboxOptions
 * @property {TabDefinition[]} [tabs=[]] Initial tabs.
 * @property {string|null} [active=null] Initially active tab name, or the first tab that can be chosen.
 * @property {TabboxVariant} [variant='divided'] `divided` sets flat blocks on a muted track above
 *   a bordered panel; `bracket` outlines folder tabs that fuse into that panel; `line` underlines
 *   the active tab across a full-width rule; `segmented` renders a compact group that reads as one
 *   control, for a toolbar or card header.
 * @property {boolean} [keepAlive=true] Keep inactive panel elements mounted.
 * @property {string} [label] Accessible name of the tab list — what the tabs switch between
 *   ("Record sections"). A tab list needs one whenever the page has more than one, and screen
 *   readers announce it on entry.
 * @property {(event: CustomEvent<{name: string, previous: string|null}>) => void} [onchange] Change callback.
 * @property {(event: CustomEvent<{name: string}>) => void} [onclose] Close callback, fired when the
 *   user dismisses a closable tab.
 */

/**
 * @typedef {Object} TabRecord
 * @property {TabDefinition} definition Normalized definition.
 * @property {HTMLButtonElement} tab Tab element.
 * @property {HTMLElement} title Title element.
 * @property {HTMLElement} badge Badge element.
 * @property {HTMLElement} panel Tab panel.
 * @property {boolean} built Whether content has been mounted.
 */

/**
 * APG tabs with roving focus and manual activation.
 * @fires Tabbox#change
 * @fires Tabbox#close
 * @extends {Component<TabboxOptions>}
 */
export class Tabbox extends Component {
  static cssName = 'tabbox';

  /** @type {Readonly<TabboxOptions>} */
  static defaults = {
    tabs: [],
    active: null,
    variant: 'divided',
    keepAlive: true
  };

  /**
   * Creates or enhances a tabbox.
   * @param {Element|string|null} target Existing container, selector, or null.
   * @param {TabboxOptions} [options={}] Tabbox options.
   */
  constructor(target, options = {}) {
    super(target, options);
  }

  /** @returns {HTMLElement} */
  render() {
    const created = !this.el;
    const root = /** @type {HTMLElement} */ (this.el ?? h('section'));
    this.el = root;
    this._createdRoot = created;
    this._original = created ? null : snapshot(root);
    this._cleaned = false;
    /** @type {TabRecord[]} */
    this._tabs = [];
    /** @type {TabRecord|null} */
    this._active = null;
    this._keepAlive = Boolean(this.options.keepAlive);
    this._initializing = true;
    /** @type {ResizeObserver|null} Watches the list and its tabs while the selection slides. */
    this._indicatorObserver = null;
    /** @type {string|null} Where the indicator was last placed, `start|size`; null when not drawn. */
    this._indicatorPlaced = null;
    if (!VARIANTS.has(this.options.variant)) {
      throw new RangeError(`Unknown tabbox variant: ${this.options.variant}`);
    }
    root.dataset.variant = this.options.variant;

    const tablist = h('div', {
      class: 'zx-tabbox__tablist',
      ref: 'tablist',
      role: 'tablist',
      ariaOrientation: 'horizontal',
      ariaLabel: this.options.label || null
    });
    const panels = h('div', {
      class: 'zx-tabbox__panels',
      ref: 'panels'
    });
    root.replaceChildren(tablist, panels);

    if (!Array.isArray(this.options.tabs)) throw new TypeError('Tabbox tabs must be an array');
    for (const definition of this.options.tabs) this.addTab(definition);
    this._initializing = false;

    const requested = this.options.active === null ? null : this._find(this.options.active);
    const initial = requested && isAvailable(requested) ? requested : this._enabledTabs()[0];
    if (initial) this._applyActive(initial);

    this.listen(tablist, 'click', (event) => {
      const tab = event.target.closest?.('[role="tab"]');
      if (!tab || !tablist.contains(tab)) return;
      const record = this._recordForTab(tab);
      if (!record || record.definition.disabled) return;
      if (event.target.closest?.('.zx-tabbox__close')) {
        this._closeTab(record);
        return;
      }
      this._setFocused(record);
      this.openTab(record.definition.name);
    });
    this.listen(tablist, 'keydown', (event) => this._onKeydown(event));
    if (INDICATOR_VARIANTS.has(this.options.variant)) this._watchIndicator();
    return root;
  }

  /**
   * Adds a tab.
   * @param {TabDefinition} definition Tab definition.
   * @param {TabInsertOptions} [insert={}] Insertion options.
   * @returns {this}
   */
  addTab(definition, insert = {}) {
    if (!definition || typeof definition !== 'object' || Array.isArray(definition)) {
      throw new TypeError('Tab definition must be an object');
    }
    if (typeof definition.name !== 'string' || definition.name === '') {
      throw new TypeError('Tab name must be a non-empty string');
    }
    if (this._find(definition.name)) throw new RangeError(`Tab already exists: ${definition.name}`);
    if (!isTabContent(definition.content)) {
      throw new TypeError('Tab content must be a Node, Component, or function');
    }

    const normalized = {
      name: definition.name,
      title: String(definition.title ?? ''),
      content: definition.content,
      icon: definition.icon ? String(definition.icon) : null,
      closable: Boolean(definition.closable),
      disabled: Boolean(definition.disabled),
      hidden: Boolean(definition.hidden)
    };
    const tabId = uid('zx-tab');
    const panelId = uid('zx-tabpanel');
    const title = h('span', { class: 'zx-tabbox__title' }, normalized.title);
    const badge = h('span', {
      class: 'zx-tabbox__badge',
      hidden: true
    });
    const children = [];
    if (normalized.icon) {
      children.push(h('span', { class: 'zx-tabbox__icon', ariaHidden: 'true' },
        icon(normalized.icon, { size: 16 })));
    }
    children.push(title, badge);
    if (normalized.closable) {
      // Deliberately a span and not a nested <button>: the tab itself is a button, and buttons
      // cannot nest. The tablist click handler routes clicks that land in here to _closeTab(),
      // and it stays out of the accessibility tree because Delete is the keyboard equivalent.
      children.push(h('span', {
        class: 'zx-tabbox__close zx-icon-btn',
        ariaHidden: 'true',
        title: this._message('tabbox.close', 'Close')
      }, icon('x', { size: ICON_SIZE.dismiss })));
    }
    const tab = /** @type {HTMLButtonElement} */ (h('button', {
      class: 'zx-tabbox__tab',
      type: 'button',
      id: tabId,
      role: 'tab',
      tabindex: '-1',
      ariaControls: panelId,
      ariaSelected: 'false',
      ariaDisabled: normalized.disabled ? 'true' : null,
      hidden: normalized.hidden,
      dataset: { closable: normalized.closable ? 'true' : null }
    }, children));
    // A Tab stop only while it holds nothing that is one (`_syncPanelStop()`).
    const panel = h('div', {
      class: 'zx-tabbox__panel',
      id: panelId,
      role: 'tabpanel',
      ariaLabelledby: tabId,
      hidden: true,
      dataset: { zxFocus: 'region' }
    });
    /** @type {TabRecord} */
    const record = { definition: normalized, tab, title, badge, panel, built: false };
    const numericIndex = Number.isFinite(insert.index) ? Math.trunc(insert.index) : this._tabs.length;
    const index = Math.max(0, Math.min(this._tabs.length, numericIndex));
    const before = this._tabs[index] ?? null;
    this._tabs.splice(index, 0, record);
    this.refs.tablist.insertBefore(tab, before?.tab ?? null);
    if (this._keepAlive) this.refs.panels.insertBefore(panel, before?.panel ?? null);
    // A new tab moves the ones after it without resizing them: place the indicator again.
    this._indicatorObserver?.observe(tab);
    this._placeIndicator(false);

    if (!this._initializing && !this._active && isAvailable(record)) this._applyActive(record);
    return this;
  }

  /**
   * Removes a tab by name.
   * @param {string} name Tab name.
   * @returns {this}
   */
  removeTab(name) {
    this._removeTab(name, false);
    return this;
  }

  /**
   * Activates a tab unless it is disabled or hidden, or its change event is vetoed.
   * @param {string} name Tab name.
   * @returns {this}
   * @fires Tabbox#change
   */
  openTab(name) {
    const record = this._find(name);
    if (!record || !isAvailable(record) || record === this._active) return this;
    const previous = this._active?.definition.name ?? null;
    const event = this.emit('change', { name: record.definition.name, previous });
    if (event.defaultPrevented) return this;
    this._applyActive(record);
    return this;
  }

  /**
   * Alias of `openTab()`: it selects a tab. A hidden tab comes back with `showTab()`.
   * @param {string} name Tab name.
   * @returns {this}
   * @fires Tabbox#change
   */
  show(name) {
    return this.openTab(name);
  }

  /**
   * Returns the active tab name.
   * @returns {string|null}
   */
  getActive() {
    return this._active?.definition.name ?? null;
  }

  /**
   * Changes a tab title.
   * @param {string} name Tab name.
   * @param {string} title Next title.
   * @returns {this}
   */
  setTitle(name, title) {
    const record = this._require(name);
    record.definition.title = String(title ?? '');
    record.title.textContent = record.definition.title;
    return this;
  }

  /**
   * Sets or clears a tab badge.
   * @param {string} name Tab name.
   * @param {string|null} text Badge text, or null to remove it.
   * @returns {this}
   */
  setBadge(name, text) {
    const record = this._require(name);
    record.badge.textContent = text === null ? '' : String(text);
    record.badge.hidden = text === null;
    return this;
  }

  /**
   * Enables a tab.
   * @param {string} name Tab name.
   * @returns {this}
   */
  enableTab(name) {
    const record = this._require(name);
    if (!record.definition.disabled) return this;
    record.definition.disabled = false;
    record.tab.removeAttribute('aria-disabled');
    if (!this._active && isAvailable(record)) this._applyActive(record);
    return this;
  }

  /**
   * Disables a tab, moving selection when it is active.
   * @param {string} name Tab name.
   * @returns {this}
   * @fires Tabbox#change
   */
  disableTab(name) {
    const record = this._require(name);
    if (record.definition.disabled) return this;
    return this._withdraw(record, () => {
      record.definition.disabled = true;
      record.tab.setAttribute('aria-disabled', 'true');
    });
  }

  /**
   * Brings a hidden tab back to its place, with its badge and its content as they were. It does not
   * select it, unless no tab is selected.
   * @param {string} name Tab name.
   * @returns {this}
   */
  showTab(name) {
    const record = this._require(name);
    if (!record.definition.hidden) return this;
    record.definition.hidden = false;
    record.tab.hidden = false;
    if (!this._active && isAvailable(record)) this._applyActive(record);
    this._placeIndicator(false);
    return this;
  }

  /**
   * Hides a tab, moving selection when it is active. Its content stays, and `showTab()` brings it
   * back.
   * @param {string} name Tab name.
   * @returns {this}
   * @fires Tabbox#change
   */
  hideTab(name) {
    const record = this._require(name);
    if (record.definition.hidden) return this;
    return this._withdraw(record, () => {
      record.definition.hidden = true;
      record.tab.hidden = true;
      this._placeIndicator(false);
    });
  }

  /**
   * Takes a tab out of what can be chosen: selection moves to the first other tab unless `change` is
   * vetoed, in which case nothing happens, and the Tab stop and focus follow.
   * @param {TabRecord} record Tab to take out.
   * @param {() => void} apply Marks it.
   * @returns {this}
   */
  _withdraw(record, apply) {
    const held = record.tab.contains(document.activeElement);
    const wasStop = record.tab.tabIndex === 0;
    if (record === this._active) {
      const replacement = this._enabledTabs().find((item) => item !== record) ?? null;
      if (replacement) {
        this.openTab(replacement.definition.name);
        if (this._active === record) return this;
      } else {
        record.tab.setAttribute('aria-selected', 'false');
        record.tab.tabIndex = -1;
        record.panel.hidden = true;
        if (!this._keepAlive) record.panel.remove();
        this._active = null;
      }
    }
    apply();
    record.tab.tabIndex = -1;
    if (held || wasStop) {
      const replacement = this._active ?? this._enabledTabs()[0];
      if (replacement) this._setFocused(replacement, held);
    }
    return this;
  }

  /**
   * Disconnects the indicator's resize observer and restores an enhanced target or removes an owned
   * root.
   * @returns {void}
   */
  destroy() {
    if (this._cleaned) return;
    this._cleaned = true;
    this._indicatorObserver?.disconnect();
    this._indicatorObserver = null;
    super.destroy();
    if (!this._createdRoot && this._original) restore(this.el, this._original);
  }

  /** @param {KeyboardEvent} event @returns {void} */
  _onKeydown(event) {
    const tab = event.target.closest?.('[role="tab"]');
    if (!tab || !this.refs.tablist.contains(tab)) return;
    const current = this._recordForTab(tab);
    if (!current) return;
    if (event.key === 'Tab' && !event.shiftKey) {
      // The panel's content may have changed since it was shown; settle its stop before Tab moves.
      this._syncPanelStop();
      return;
    }
    const enabled = this._enabledTabs();
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      // The arrows follow the visual order, which `dir="rtl"` reverses.
      const step = rovingStep(event.key, 'horizontal', isRightToLeft(this.refs.tablist));
      const offset = step === 'next' ? 1 : -1;
      const index = enabled.indexOf(current);
      const next = enabled[(index + offset + enabled.length) % enabled.length];
      if (next) this._setFocused(next);
      return;
    }
    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      const next = event.key === 'Home' ? enabled[0] : enabled[enabled.length - 1];
      if (next) this._setFocused(next);
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.openTab(current.definition.name);
      return;
    }
    if (event.key === 'Delete' && current.definition.closable) {
      event.preventDefault();
      this._closeTab(current);
    }
  }

  /**
   * Closes a tab on a user gesture, keeping roving focus inside the tablist.
   * @param {TabRecord} record Tab to close.
   * @returns {void}
   * @fires Tabbox#close
   */
  _closeTab(record) {
    const index = this._tabs.indexOf(record);
    // Clicking the close control focuses its tab first in most browsers, so the element about to
    // be removed holds the focus; left alone, focus would fall back to <body>.
    const held = record.tab.contains(document.activeElement);
    if (!this._removeTab(record.definition.name, true)) return;
    const remaining = this._tabs[Math.min(index, this._tabs.length - 1)] ?? this._tabs[index - 1];
    const focusTarget = remaining && isAvailable(remaining) ? remaining : this._active;
    // Roving tabindex has to move even for a mouse close, or Tab has no entry point left.
    if (focusTarget) this._setFocused(focusTarget, held);
  }

  /** @param {string} name @param {boolean} emitClose @returns {boolean} */
  _removeTab(name, emitClose) {
    const record = this._find(name);
    if (!record) return false;
    const index = this._tabs.indexOf(record);
    const held = record.tab.contains(document.activeElement);
    const wasStop = record.tab.tabIndex === 0;
    const remaining = this._tabs.filter((item) => item !== record);
    const enabled = remaining.filter(isAvailable);
    const replacement = enabled.find((item) => this._tabs.indexOf(item) > index) ?? enabled.at(-1) ?? null;
    if (record === this._active && replacement) {
      const event = this.emit('change', {
        name: replacement.definition.name,
        previous: record.definition.name
      });
      if (event.defaultPrevented) return false;
    }

    this._tabs.splice(index, 1);
    this._indicatorObserver?.unobserve(record.tab);
    record.tab.remove();
    record.panel.remove();
    if (record === this._active) {
      this._active = null;
      if (replacement) this._applyActive(replacement);
    }
    if ((held || wasStop) && replacement) this._setFocused(replacement, held);
    this._placeIndicator(false);
    if (emitClose) this.emit('close', { name: record.definition.name });
    return true;
  }

  /** @param {TabRecord} record @returns {void} */
  _applyActive(record) {
    this._ensureContent(record);
    const previous = this._active;
    if (previous && previous !== record) {
      previous.tab.setAttribute('aria-selected', 'false');
      previous.panel.hidden = true;
      if (!this._keepAlive) previous.panel.remove();
    }
    this._active = record;
    record.tab.setAttribute('aria-selected', 'true');
    record.panel.hidden = false;
    if (record.panel.parentNode !== this.refs.panels) this.refs.panels.append(record.panel);
    this._syncPanelStop();
    this._setFocused(record, false);
    // A change of selection is the one change the indicator slides for.
    this._placeIndicator(true);
  }

  /**
   * Starts drawing the selection on the tab list (`line`, `segmented`): a ResizeObserver on the
   * list and every tab re-places it, without sliding, whenever a size changes — a resize, a font,
   * a title, a badge — at most once a frame. Without ResizeObserver the tabs keep drawing
   * themselves.
   * @returns {void}
   */
  _watchIndicator() {
    if (typeof ResizeObserver !== 'function') return;
    this._indicatorObserver = new ResizeObserver(() => this._placeIndicator(false));
    this._indicatorObserver.observe(this.refs.tablist);
    for (const record of this._tabs) this._indicatorObserver.observe(record.tab);
  }

  /**
   * Moves the indicator to the selected tab, measured from layout offsets — which an ancestor's
   * transform, such as a dialog's entrance scale, does not touch. It slides only when asked and
   * when it was already drawn; otherwise it lands. Nothing is drawn without a selected tab, and a
   * list with no size yet (mounted hidden) waits for one.
   * @param {boolean} slide Whether this placement follows a change of selection.
   * @returns {void}
   */
  _placeIndicator(slide) {
    if (!this._indicatorObserver || this._initializing) return;
    const list = /** @type {HTMLElement} */ (this.refs.tablist);
    const tab = this._active?.tab;
    if (!tab?.isConnected) {
      delete list.dataset.indicator;
      this._indicatorPlaced = null;
      return;
    }
    if (!list.clientWidth || !tab.offsetWidth) return;
    const { start, size } = tabIndicator(
      { offset: tab.offsetLeft, size: tab.offsetWidth },
      { size: list.clientWidth, rtl: isRightToLeft(list) }
    );
    const placed = `${start}|${size}`;
    if (placed === this._indicatorPlaced) return;
    list.dataset.indicator = slide && this._indicatorPlaced !== null ? 'slide' : 'still';
    list.style.setProperty('--zx-tabbox-indicator-start', `${start}px`);
    list.style.setProperty('--zx-tabbox-indicator-size', `${size}px`);
    this._indicatorPlaced = placed;
  }

  /**
   * Makes the active panel a Tab stop only while nothing inside it is one: Tab from the tab goes
   * to the panel's first control when it has one, and onto the panel itself when it holds only
   * text to read or scroll.
   * @returns {void}
   */
  _syncPanelStop() {
    if (this._active) syncPanelStop(this._active.panel);
  }

  /** @param {TabRecord} record @returns {void} */
  _ensureContent(record) {
    if (record.built) return;
    const content = typeof record.definition.content === 'function' ?
      record.definition.content() : record.definition.content;
    const node = content instanceof Component ? content.toElement() : content;
    if (!node || typeof node.nodeType !== 'number') {
      throw new TypeError(`Tab content factory for ${record.definition.name} must return a Node or Component`);
    }
    record.panel.append(node);
    record.built = true;
  }

  /** @param {TabRecord} record @param {boolean} [focus=true] @returns {void} */
  _setFocused(record, focus = true) {
    for (const item of this._tabs) item.tab.tabIndex = item === record ? 0 : -1;
    if (focus) record.tab.focus();
  }

  /** @returns {TabRecord[]} The tabs that can be chosen: neither disabled nor hidden. */
  _enabledTabs() {
    return this._tabs.filter(isAvailable);
  }

  /** @param {string} name @returns {TabRecord|null} */
  _find(name) {
    return this._tabs.find((record) => record.definition.name === name) ?? null;
  }

  /** @param {string} name @returns {TabRecord} */
  _require(name) {
    const record = this._find(name);
    if (!record) throw new RangeError(`Unknown tab: ${name}`);
    return record;
  }

  /** @param {Element} tab @returns {TabRecord|null} */
  _recordForTab(tab) {
    return this._tabs.find((record) => record.tab === tab) ?? null;
  }

  /**
   * Resolves a message through the host translator, falling back to the built-in English text.
   * @param {string} key Message key.
   * @param {string} fallback English default.
   * @returns {string}
   */
  _message(key, fallback) {
    const message = this.msg(key);
    return message === key ? fallback : message;
  }
}

/**
 * Fired before the active tab changes. Calling `preventDefault()` vetoes the switch.
 * @event Tabbox#change
 * @type {CustomEvent<{name: string, previous: string|null}>}
 */

/**
 * Fired after the user removes a closable tab, through its close control or Delete.
 * `removeTab()` is silent.
 * @event Tabbox#close
 * @type {CustomEvent<{name: string}>}
 */

/**
 * Where a tab list's selection indicator goes: the selected tab's distance from the list's
 * inline-start padding edge, and its width. Layout offsets are measured from the left padding edge
 * whatever the direction, and do not move when the list scrolls, so in a right-to-left list the
 * start is counted back from the padding box's right edge.
 * @param {{offset: number, size: number}} tab The selected tab's `offsetLeft` and `offsetWidth`.
 * @param {{size: number, rtl: boolean}} list The list's `clientWidth` and direction.
 * @returns {{start: number, size: number}} Pixels.
 */
export function tabIndicator(tab, list) {
  const start = list.rtl ? list.size - tab.offset - tab.size : tab.offset;
  return { start, size: tab.size };
}

/**
 * Whether an element is laid out right to left, as its computed `direction` says.
 * @param {Element} element Element to ask.
 * @returns {boolean}
 */
function isRightToLeft(element) {
  return globalThis.getComputedStyle?.(element)?.direction === 'rtl';
}

/** @param {TabRecord} record @returns {boolean} Whether a tab can be chosen. */
function isAvailable(record) {
  return !record.definition.disabled && !record.definition.hidden;
}

/** @param {unknown} content @returns {content is TabContent} */
function isTabContent(content) {
  if (typeof content === 'function' || content instanceof Component) return true;
  return Boolean(content && typeof content === 'object' && typeof content.nodeType === 'number');
}

/** @param {Element} element @returns {{attributes: Array<[string, string]>, children: Node[]}} */
function snapshot(element) {
  return {
    attributes: Array.from(element.attributes, (attribute) => [attribute.name, attribute.value]),
    children: Array.from(element.childNodes)
  };
}

/**
 * @param {Element} element
 * @param {{attributes: Array<[string, string]>, children: Node[]}} original
 * @returns {void}
 */
function restore(element, original) {
  for (const attribute of Array.from(element.attributes)) element.removeAttribute(attribute.name);
  for (const [name, value] of original.attributes) element.setAttribute(name, value);
  element.replaceChildren(...original.children);
}
