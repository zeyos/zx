import { Component } from '../../core/component.js';
import { h, resolveElement } from '../../core/dom.js';
import { uid } from '../../core/util.js';
import { icon } from '../../core/icons.js';
import { rovingTabindex, typeahead } from '../../core/keyboard.js';
import {
  applyCheckedState,
  isMenuItem,
  MENU_ITEM_SELECTOR,
  nextCheckedState,
  renderMenuEntries
} from '../../internal/menu-items.js';
import { Dropdown } from '../dropdown/dropdown.js';

/** @typedef {import('../../internal/menu-items.js').MenuItem} MenuItem */
/** @typedef {import('../../internal/menu-items.js').MenuEntry} MenuButtonItem */
/**
 * @typedef {Object} MenuButtonOptions
 * @property {string} [label=''] Trigger label.
 * @property {string|null} [icon=null] Trigger icon name.
 * @property {'default'|'primary'|'danger'|'ghost'} [kind='default'] Trigger button kind.
 * @property {boolean} [styled=true] Whether the trigger looks like a button of the library. `false`,
 *   for an existing button that has a look of its own — a segment of a chip, a table heading — adds
 *   the menu and its semantics only: no button classes, no kind, no size.
 * @property {MenuButtonItem[]} [items=[]] Menu items and separators.
 * @property {'bottom-start'|'bottom-end'|'top-start'|'top-end'|'bottom'|'top'|'right-start'|'right-end'|'left-start'|'left-end'|'right'|'left'} [placement='bottom-start'] Menu placement.
 * @property {(event: CustomEvent<MenuButtonSelectDetail>) => void} [onselect] Select event listener.
 * @property {(event: CustomEvent<Record<string, never>>) => void} [onopen] Open event listener.
 * @property {(event: CustomEvent<Record<string, never>>) => void} [onclose] Close event listener.
 */

/**
 * @typedef {Object} MenuButtonSelectDetail
 * @property {unknown} value The chosen item's value.
 * @property {MenuItem} item The chosen item, as the application gave it.
 * @property {boolean} [checked] For a `menuitemcheckbox` or `menuitemradio`, the state choosing it
 *   gives the item: a checkbox toggles, a radio is checked. Absent for a plain item.
 */

/**
 * @typedef {Object} MenuButtonOpenOptions
 * @property {boolean|HTMLElement} [returnFocus=true] Where focus goes when this opening ends with a
 *   selection or Escape: `true` is the trigger, an element is that element (the trigger again if
 *   it has left the document), and `false` leaves focus alone.
 */

/**
 * APG menu-button trigger backed by an anchored Dropdown.
 *
 * Choosing an item closes the menu and puts focus back on the trigger before the `select` event
 * and the item's `onselect` run, so whatever they open — a dialog, a sheet — records the trigger
 * as the place to return to, and focus they move themselves stays where they put it.
 *
 * Choosing a `menuitemcheckbox` toggles its `aria-checked`, and choosing a `menuitemradio` checks
 * it and unchecks the other radio items of its section (between separators or headings); the new
 * state arrives as `detail.checked`. A `select` listener that prevents the event keeps the state as
 * it was, and one that calls `setItems()` renders the state it wants instead.
 * @fires MenuButton#select
 * @fires MenuButton#open
 * @fires MenuButton#close
 * @extends {Component<MenuButtonOptions>}
 */
export class MenuButton extends Component {
  static cssName = 'menu-button';

  /** @type {Readonly<MenuButtonOptions>} */
  static defaults = {
    label: '',
    icon: null,
    kind: 'default',
    styled: true,
    items: [],
    placement: 'bottom-start'
  };

  /** @type {Dropdown} */
  #dropdown;
  /** @type {HTMLElement} */
  #panel;
  /** @type {ReturnType<typeof rovingTabindex>} */
  #roving;
  /** @type {(event: KeyboardEvent|string) => void} */
  #typeahead;
  /** @type {MenuButtonItem[]} */
  #items = [];
  /** @type {{attributes: Array<[string, string]>, children: Node[]}|null} */
  #original = null;
  /** @type {boolean|HTMLElement} Focus destination for the current opening. */
  #returnFocus = true;
  /** @type {string|null} The glyph `setLabel()` draws beside the words. */
  #icon = null;
  #created = false;
  #destroyed = false;

  /**
   * Creates or enhances a menu trigger button. An existing button keeps its content unless `label`
   * is given.
   * @param {HTMLButtonElement|string|null} target Existing button, selector, or null to create one.
   * @param {MenuButtonOptions} [options={}] Menu-button options.
   */
  constructor(target = null, options = {}) {
    const existing = target === null ? null : resolveElement(target);
    if (target !== null && (!existing || existing.tagName !== 'BUTTON')) {
      throw new TypeError('MenuButton target must resolve to a button');
    }
    const original = existing ? {
      attributes: Array.from(existing.attributes, (attribute) => [attribute.name, attribute.value]),
      children: Array.from(existing.childNodes)
    } : null;
    const hasExplicitLabel = Object.hasOwn(options, 'label');
    super(target, options);
    this.#created = existing === null;
    this.#original = original;
    this.#icon = this.options.icon;

    this.el.setAttribute('type', 'button');
    if (existing && this.options.styled === false) this.el.classList.remove('zx-menu-button');
    else {
      this.el.classList.add('zx-btn');
      this.el.setAttribute('data-kind', String(this.options.kind));
      this.el.setAttribute('data-size', 'md');
    }

    this.#dropdown = new Dropdown(this.el, {
      openOn: 'manual',
      placement: this.options.placement,
      content: null
    });
    this.#panel = this.#dropdown.getPanel();
    // Escape reaches the menu through the overlay stack, which offers it only to the topmost layer;
    // the menu decides where focus goes. Items are reached with the arrow keys, not Tab.
    this.#dropdown._configure({ onEscape: () => this.#dismiss(), tabReach: false });
    this.#panel.classList.add('zx-menu-button__menu');
    this.#panel.setAttribute('role', 'menu');
    // The menu is named by its trigger, as the APG menu-button pattern has it. An id given here to
    // an enhanced trigger goes again on destroy(), with the rest of the attributes it gained.
    if (!this.el.id) this.el.id = uid('zx-menu-button');
    this.#panel.setAttribute('aria-labelledby', this.el.id);
    this.el.setAttribute('aria-haspopup', 'menu');
    if (existing && hasExplicitLabel) this.setLabel(this.options.label);

    this.setItems(this.options.items);
    this.#roving = rovingTabindex(this.#panel, MENU_ITEM_SELECTOR);
    this.#typeahead = typeahead(
      () => this.#menuItems(),
      (item) => item.focus()
    );

    this.#dropdown.on('open', () => this.emit('open'));
    this.#dropdown.on('close', () => {
      this.#returnFocus = true;
      this.emit('close');
    });
    this.listen(this.el, 'click', () => {
      if (this.isOpen()) this.close();
      else {
        this.open();
        this.#focusFirstItem();
      }
    });
    this.listen(this.el, 'keydown', (event) => this.#onTriggerKeydown(event));
    this.listen(this.#panel, 'click', (event) => {
      const item = event.target.closest?.(MENU_ITEM_SELECTOR);
      if (item && this.#panel.contains(item)) this.#selectElement(item, event);
    });
    this.listen(this.#panel, 'keydown', (event) => this.#onMenuKeydown(event));
    // A choice row runs across, not down: Left and Right move within it, Up and Down leave it.
    // Capture, so the menu's own roving focus never sees the keys this takes.
    this.listen(this.#panel, 'keydown', (event) => this.#onChoiceKeydown(event), { capture: true });
  }

  /**
   * Creates a trigger when no target was provided.
   * @returns {HTMLButtonElement}
   */
  render() {
    if (this.el) return /** @type {HTMLButtonElement} */ (this.el);
    return /** @type {HTMLButtonElement} */ (h('button', {
      class: 'zx-btn',
      type: 'button',
      'data-kind': this.options.kind,
      'data-size': 'md'
    }, triggerContent(this.options.label, this.options.icon)));
  }

  /**
   * Replaces menu items and separators.
   * @param {MenuButtonItem[]} items Menu definitions.
   * @returns {this}
   */
  setItems(items) {
    this.#items = Array.isArray(items) ? items.slice() : [];
    this.#panel.replaceChildren(...renderMenuEntries(this.#items, 'menu-button', { choices: true }));
    return this;
  }

  /**
   * Opens the menu.
   * @param {MenuButtonOpenOptions} [options={}] Where focus returns when this opening ends; ignored
   *   while the menu is already open.
   * @returns {this}
   */
  open(options = {}) {
    if (!this.isOpen()) this.#returnFocus = options?.returnFocus ?? true;
    this.#dropdown.open();
    return this;
  }

  /**
   * Closes the menu.
   * @returns {this}
   */
  close() {
    this.#dropdown.close();
    return this;
  }

  /**
   * Opens the menu when it is closed, and closes it when it is open. Opening this way moves no
   * focus; `focusFirst()` opens with focus on the first item.
   * @returns {this}
   */
  toggle() {
    return this.isOpen() ? this.close() : this.open();
  }

  /**
   * Reports whether the menu is open.
   * @returns {boolean}
   */
  isOpen() {
    return this.#dropdown.isOpen();
  }

  /** Returns the trigger button. @returns {HTMLElement} */
  getTrigger() {
    return /** @type {HTMLElement} */ (this.el);
  }

  /** Returns the owned menu panel. @returns {HTMLElement} */
  getPanel() {
    return this.#panel;
  }

  /**
   * Opens the menu and focuses its first enabled item.
   * @param {MenuButtonOpenOptions} [options={}] Passed to `open()`.
   * @returns {this}
   */
  focusFirst(options = {}) {
    this.open(options);
    this.#focusFirstItem();
    return this;
  }

  /**
   * Opens the menu and focuses its last enabled item.
   * @param {MenuButtonOpenOptions} [options={}] Passed to `open()`.
   * @returns {this}
   */
  focusLast(options = {}) {
    this.open(options);
    this.#roving.focusLast();
    return this;
  }

  /**
   * Sets the visible trigger label.
   * @param {string} label Trigger label.
   * @returns {this}
   */
  setLabel(label) {
    this.el.replaceChildren(...triggerContent(label, this.#icon));
    return this;
  }

  /**
   * Changes the trigger's icon, for a menu whose glyph shows what is chosen. The label is not touched.
   * @param {string|null} name Icon name; null takes the icon away.
   * @returns {this}
   */
  setIcon(name) {
    this.#icon = name || null;
    const shown = this.el.querySelector(':scope > .zx-btn__icon, :scope > .zx-icon');
    const next = this.#icon ? h('span', { class: 'zx-btn__icon' }, icon(this.#icon)) : null;
    if (shown && next) shown.replaceWith(next);
    else if (shown) shown.remove();
    else if (next) this.el.prepend(next);
    return this;
  }

  /**
   * Destroys the menu, dropdown panel, and trigger enhancements.
   * @returns {void}
   */
  destroy() {
    if (this.#destroyed) return;
    this.#destroyed = true;
    this.#roving.destroy();
    this.#dropdown.destroy();
    super.destroy();
    if (!this.#created && this.#original) {
      for (const attribute of Array.from(this.el.attributes)) this.el.removeAttribute(attribute.name);
      for (const [name, value] of this.#original.attributes) this.el.setAttribute(name, value);
      this.el.replaceChildren(...this.#original.children);
    }
  }

  /** @param {KeyboardEvent} event @returns {void} */
  #onTriggerKeydown(event) {
    if (!['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    this.open();
    if (event.key === 'ArrowUp') this.#roving.focusLast();
    else this.#focusFirstItem();
  }

  /** @param {KeyboardEvent} event @returns {void} */
  #onMenuKeydown(event) {
    if (event.key === 'Tab') {
      // Let the browser continue sequential navigation from the trigger's document position.
      // Focus first: close callbacks may deliberately move it elsewhere, and their choice wins.
      /** @type {HTMLElement} */ (this.el).focus();
      this.close();
      if (document.activeElement !== this.el) event.preventDefault();
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      const item = event.target.closest?.(MENU_ITEM_SELECTOR);
      if (!item || !this.#panel.contains(item)) return;
      if (event.key === 'Enter' && item.tagName === 'A') return;
      event.preventDefault();
      /** @type {HTMLElement} */ (item).click();
      return;
    }
    this.#typeahead(event);
  }

  /**
   * Escape, as the overlay stack routes it here: closes the menu, and returns focus when the menu
   * held it (or it had already fallen to the body).
   * @returns {void}
   */
  #dismiss() {
    const active = document.activeElement;
    const reclaim = !active || active === document.body || this.#panel.contains(active);
    const target = this.#returnTarget();
    this.close();
    if (reclaim) target?.focus();
  }

  /** Focuses the first item, or, when that is a choice row, its checked option. @returns {void} */
  #focusFirstItem() {
    this.#roving.focusFirst();
    const first = this.#menuItems()[0];
    const checked = first?.hasAttribute('data-menu-option')
      ? first.parentElement?.querySelector('[aria-checked="true"]') : null;
    if (checked instanceof HTMLElement) checked.focus();
  }

  /** @param {KeyboardEvent} event @returns {void} */
  #onChoiceKeydown(event) {
    const option = /** @type {Element|null} */ (event.target)?.closest?.('[data-menu-option]');
    if (!(option instanceof HTMLElement) || !this.#panel.contains(option)) {
      // Arriving at a choice row from another item lands on its checked option, not its nearest.
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      const items = this.#menuItems();
      const index = items.indexOf(/** @type {HTMLElement} */ (event.target));
      if (index < 0) return;
      const next = items[(index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length];
      const row = next?.hasAttribute('data-menu-option') ? next.parentElement : null;
      if (!row) return;
      event.preventDefault();
      event.stopPropagation();
      /** @type {HTMLElement} */ (row.querySelector('[aria-checked="true"]') ?? next).focus();
      return;
    }
    const row = /** @type {HTMLElement[]} */ ([...(option.parentElement?.children ?? [])]);
    const items = this.#menuItems();
    let target = null;
    if (event.key === 'ArrowLeft') target = row[(row.indexOf(option) - 1 + row.length) % row.length];
    else if (event.key === 'ArrowRight') target = row[(row.indexOf(option) + 1) % row.length];
    else if (event.key === 'ArrowDown') target = items[(items.indexOf(row.at(-1)) + 1) % items.length];
    else if (event.key === 'ArrowUp') target = items[(items.indexOf(row[0]) - 1 + items.length) % items.length];
    else return;
    event.preventDefault();
    event.stopPropagation();
    // Into another choice row, focus lands on its checked option.
    const checked = target?.closest('[role="group"]')?.querySelector('[data-menu-option][aria-checked="true"]');
    const next = event.key === 'ArrowDown' || event.key === 'ArrowUp' ? /** @type {HTMLElement} */ (checked ?? target) : target;
    next?.focus();
  }

  /** @param {HTMLElement} element @param {Record<string, any>} entry @param {Event|null} event @returns {void} */
  #selectChoice(element, entry, event) {
    const option = entry.options?.[Number(element.getAttribute('data-menu-option'))];
    if (!option || option.disabled) {
      event?.preventDefault();
      return;
    }
    // A setting changes in place and the menu stays open, so its effect shows.
    for (const sibling of element.parentElement?.children ?? []) {
      sibling.setAttribute('aria-checked', String(sibling === element));
    }
    element.focus();
    entry.onselect?.(option.value, entry, this);
    // A handler that closed the menu leaves focus on a hidden option: it goes where a close sends it.
    if (!this.isOpen() && (element.contains(document.activeElement) || document.activeElement === document.body)) {
      this.#returnTarget()?.focus();
    }
  }

  /** @param {Element} element @param {Event|null} [event=null] @returns {void} */
  #selectElement(element, event = null) {
    const index = Number(element.getAttribute('data-menu-item'));
    const item = this.#items[index];
    if (item && typeof item === 'object' && item.type === 'choice') {
      this.#selectChoice(/** @type {HTMLElement} */ (element), item, event);
      return;
    }
    if (!isMenuItem(item) || item.disabled) {
      event?.preventDefault();
      return;
    }
    /*
     * Focus goes back first, as the APG pattern has it, and only if it is still the menu's to give:
     * inside the panel, or already lost to the body. A dialog opened by a listener below then
     * records the trigger as its opener rather than an item that is about to be hidden, and focus
     * a listener moves on purpose is left where it was put.
     */
    const target = this.#returnTarget();
    const active = document.activeElement;
    const reclaim = Boolean(target) && (!active || active === document.body || this.#panel.contains(active));
    if (reclaim) target?.focus();
    const entries = this.#items;
    const checked = nextCheckedState(item, element.getAttribute('aria-checked') === 'true');
    const selected = this.emit('select', checked === undefined
      ? { value: item.value, item }
      : { value: item.value, item, checked });
    if (selected.defaultPrevented) {
      event?.preventDefault();
      // The menu stays open, so focus returns to the item, unless a listener has moved it again.
      if (reclaim && document.activeElement === target && element instanceof HTMLElement) element.focus();
      return;
    }
    // A listener that replaced the items has rendered the state it wants already.
    if (checked !== undefined && this.#items === entries) applyCheckedState(this.#panel, entries, index, checked);
    try {
      item.onselect?.(item.value, item, this);
    } finally {
      this.close();
    }
  }

  /**
   * The element focus returns to when the current opening ends, or null when it should stay put.
   * @returns {HTMLElement|null}
   */
  #returnTarget() {
    const target = this.#returnFocus;
    if (target === false) return null;
    if (target instanceof HTMLElement && target.isConnected) return target;
    return /** @type {HTMLElement} */ (this.el);
  }

  /** @returns {HTMLElement[]} */
  #menuItems() {
    return Array.from(this.#panel.querySelectorAll(MENU_ITEM_SELECTOR));
  }
}

/**
 * Fired when an enabled item is activated. Preventing it keeps the menu open and a checkbox or
 * radio item's state unchanged.
 * @event MenuButton#select
 * @type {CustomEvent<MenuButtonSelectDetail>}
 */

/**
 * Fired when the menu opens.
 * @event MenuButton#open
 * @type {CustomEvent<Record<string, never>>}
 */

/**
 * Fired when the menu closes.
 * @event MenuButton#close
 * @type {CustomEvent<Record<string, never>>}
 */

/** @param {string} label @param {string|null} iconName @returns {Node[]} */
function triggerContent(label, iconName) {
  const children = [];
  if (iconName) children.push(h('span', { class: 'zx-btn__icon' }, icon(iconName)));
  children.push(h('span', { class: 'zx-btn__label' }, String(label ?? '')));
  return children;
}
