// @ts-check
import { Component } from '../../core/component.js';
import { h } from '../../core/dom.js';
import { printf } from '../../core/i18n.js';
import { icon } from '../../core/icons.js';
import { uid } from '../../core/util.js';
import { appNavAgentWord, appNavIcon, isFolderDestination, isNavDestination } from '../../internal/app-rail.js';
import { Dialog } from '../dialog/dialog.js';
import { kbd } from '../kbd/kbd.js';
import { TreeView, isTreeTypeaheadKey } from '../tree/tree.js';
import { filterNavTree, markText, navTree } from './nav-filter.js';

/** @typedef {import('../../internal/app-rail.js').AppNavItem} AppNavItem */
/** @typedef {import('./nav-filter.js').NavTreeNode} NavTreeNode */

/** A tree with at most this many entries opens every folder: it fits the dialog, read whole. */
const WHOLE_TREE_ROWS = 40;

/**
 * @internal
 * @typedef {Object} NavBrowserOptions
 * @property {AppNavItem[]} [items=[]] What the browser shows: a section's or folder's children, or
 *   the whole navigation.
 * @property {string} [title=''] The dialog's title: the name of what it shows.
 * @property {string} [label=''] The search field's name.
 * @property {string} [placeholder=''] The search field's placeholder.
 * @property {string|number|null} [active=null] The current destination, selected and scrolled to.
 * @property {Array<string|number>} [expanded=[]] Folders open in the menu, open here too when the
 *   tree is too large to open whole (more than 40 entries).
 * @property {Element|null} [scope=null] Element whose nearest Zx theme scope owns the dialog.
 * @property {((item: AppNavItem, context: Record<string, any>) => Node|null)|null} [renderIcon=null]
 *   The menu's own icon renderer.
 * @property {Record<string, string>|Record<string, Record<string, string>>} [msg] Localized messages.
 * @property {(event: CustomEvent<{id: string|number|null}>) => void} [onclose] Close listener.
 */

/**
 * AppSidebar's navigation browser: a dialog with a search field over a tree of the menu. While the
 * field is empty the tree is the menu, its folders open as in the sidebar; typing filters it to the
 * destinations every word matches (in their label or a folder above), folders open and the matched
 * text marked. A folder that is somewhere to go is chosen by its row and opened by its twisty; any
 * other folder opens from anywhere on its row. Choosing a destination closes the dialog; `close` reports which one, once the dialog
 * has handed focus back to its opener. A browser serves one opening and destroys itself once its
 * exit is over. Internal: AppSidebar's `openSearch()` builds one per opening.
 * @fires NavBrowser#close
 * @extends {Component<NavBrowserOptions>}
 */
export class NavBrowser extends Component {
  /** @type {NavBrowserOptions} */
  static defaults = {
    items: [],
    title: '',
    label: '',
    placeholder: '',
    active: null,
    expanded: [],
    scope: null,
    renderIcon: null
  };

  /** @returns {HTMLElement} */
  render() {
    const { items, title, label, placeholder } = this.options;
    this._nodes = navTree(items ?? []);
    this._tree = /** @type {TreeView|null} */ (null);
    this._choice = /** @type {string|number|null} */ (null);
    this._words = /** @type {string[]} */ ([]);
    this._active = findId(this._nodes, this.options.active);
    // What is open while browsing. A tree small enough to read whole opens whole, which is the
    // point of the browser; a larger one opens as the menu is, and down to the current entry.
    this._browsing = new Set(/** @type {Array<string|number>} */ (countRows(this._nodes) <= WHOLE_TREE_ROWS
      ? folderIds(this._nodes)
      : (this.options.expanded ?? []).map((id) => findId(this._nodes, id)).filter((id) => id !== null)));
    for (const id of ancestorIds(this._nodes, this._active)) this._browsing.add(id);
    // The folders open in the tree now shown: the browsing state, or a query's own.
    this._open = this._browsing;
    this._treeId = uid('zx-app-sidebar-browser-tree');

    const input = /** @type {HTMLInputElement} */ (h('input', {
      ref: 'input',
      class: 'zx-app-sidebar__browser-input',
      type: 'search',
      placeholder,
      ariaLabel: label || placeholder,
      ariaControls: this._treeId,
      autocomplete: 'off',
      spellcheck: false,
      autofocus: true
    }));
    const root = /** @type {HTMLElement} */ (h('div', { class: 'zx-app-sidebar__browser' },
      h('div', { class: 'zx-app-sidebar__browser-search' }, icon('search'), input),
      h('div', { ref: 'body', class: 'zx-app-sidebar__browser-body' },
        h('p', { ref: 'empty', class: 'zx-app-sidebar__browser-empty', hidden: true })),
      h('div', { class: 'zx-app-sidebar__browser-footer' },
        h('span', { ref: 'status', class: 'zx-app-sidebar__browser-status', role: 'status' }),
        h('span', { class: 'zx-app-sidebar__browser-hints', ariaHidden: 'true' },
          h('span', {}, kbd(['↑↓']), this._message('appSidebar.searchHintMove', 'Move')),
          h('span', {}, kbd(['←→']), this._message('appSidebar.searchHintFold', 'Open or close')),
          h('span', {}, kbd('Enter'), this._message('appSidebar.searchHintGo', 'Go')),
          h('span', {}, kbd('Escape'), this._message('appSidebar.searchHintClose', 'Close'))))));
    this.el = root;

    // A press on the backdrop closes it, as it would a launcher: `lightDismiss` is Modal's option,
    // which Dialog inherits.
    this._dialog = new Dialog(null, /** @type {import('../dialog/dialog.js').DialogOptions} */ ({
      title,
      size: 560,
      content: root,
      scope: this.options.scope,
      lightDismiss: true
    }));
    this._dialog.el.classList.add('zx-app-sidebar__browser-dialog');
    // A browser serves one opening: it reports how it closed, and goes once its exit is over.
    this._dialog.on('close', () => this.emit('close', { id: this._choice }));
    this._dialog.on('closed', () => this.destroy());

    this.listen(input, 'input', () => this._show());
    this.listen(input, 'keydown', (event) => this._onFieldKey(/** @type {KeyboardEvent} */ (event)));
    // Captured before the tree sees it: typing on a row goes to the field rather than the tree's
    // type-ahead, and the arrow up from the first row climbs back to the field.
    this.listen(this.refs.body, 'keydown', (event) => this._onTreeKey(/** @type {KeyboardEvent} */ (event)), { capture: true });
    this._show();
    return root;
  }

  /**
   * Opens the dialog, focus in the search field and the current entry in view.
   * @returns {this}
   */
  open() {
    this._dialog.open();
    if (this._active !== null) this._rowOf(this._active)?.scrollIntoView({ block: 'nearest' });
    return this;
  }

  /**
   * Closes the dialog without choosing.
   * @returns {this}
   */
  close() {
    this._dialog.close();
    return this;
  }

  /** @returns {boolean} Whether the dialog is open. */
  isOpen() {
    return this._dialog.isOpen();
  }

  /** Destroys the tree and the dialog. @returns {void} */
  destroy() {
    this._tree?.destroy();
    this._tree = null;
    this._dialog?.destroy();
    super.destroy();
  }

  /**
   * Shows the tree for the field's query: the menu while it is empty, the matches while it is not.
   * The tree is rebuilt, which keeps its open folders exactly those of the state it shows.
   * @returns {void}
   */
  _show() {
    const query = /** @type {HTMLInputElement} */ (this.refs.input).value;
    const result = filterNavTree(this._nodes, query);
    const filtering = result.words.length > 0;
    this._words = result.words;
    this._tree?.destroy();
    this._tree = null;
    const empty = /** @type {HTMLElement} */ (this.refs.empty);
    empty.hidden = !filtering || result.count > 0;
    empty.textContent = empty.hidden ? '' : this._message('appSidebar.searchEmpty', 'Nothing matches “%1”', query.trim());
    /** @type {HTMLElement} */ (this.refs.status).textContent = filtering
      ? this.msgPlural('appSidebar.searchResults', result.count, String(result.count))
      : '';
    // A query's folders start open and are the person's to close; the empty field has its own.
    const open = filtering ? new Set(result.open) : this._browsing;
    this._open = open;
    if (filtering && result.count === 0) return;
    // The tree opens the folders above the selection it is built with. While browsing, one the
    // person closed stays closed — the empty field brings the tree back as it was left — so the
    // selection is then set on the finished tree, which opens nothing.
    const shown = filtering || ancestorIds(this._nodes, this._active).every((id) => open.has(id));
    const tree = new TreeView(null, {
      items: result.items,
      valueKey: 'id',
      labelKey: 'label',
      icons: false,
      activation: 'single',
      branches: (node) => (isFolderDestination(/** @type {NavTreeNode} */ (node).item) ? 'navigate' : 'toggle'),
      // A dialog or a phone is narrower than the page: the step follows the tree's width.
      indent: 'auto',
      selection: 'single',
      selected: this._active === null || !shown ? [] : [this._active],
      expanded: [...open],
      label: this.options.title,
      renderLabel: (node) => this._label(/** @type {NavTreeNode} */ (node))
    });
    tree.el.id = this._treeId;
    tree.on('activate', (event) => {
      const { node } = /** @type {CustomEvent<{node: NavTreeNode}>} */ (event).detail;
      if (isNavDestination(node.item) && !node.disabled) this._choose(node.id);
    });
    if (!shown) tree.setSelection([this._active]);
    // Folders opened and closed while browsing are the browsing state the empty field returns to;
    // those closed among the matches hide what Enter in the field would otherwise go to.
    tree.on('expand', (event) => open.add(/** @type {CustomEvent} */ (event).detail.id));
    tree.on('collapse', (event) => open.delete(/** @type {CustomEvent} */ (event).detail.id));
    this.refs.body.append(tree.el);
    this._tree = tree;
  }

  /**
   * A row's label: the item's icon or agent, as in the menu, and its text with the matches marked.
   * @param {NavTreeNode} node
   * @returns {DocumentFragment}
   */
  _label(node) {
    const visual = appNavIcon(node.item, this.options.renderIcon, {
      orientation: 'vertical', collapsed: false, side: 'left', level: 1, location: 'browser'
    });
    const word = appNavAgentWord(visual);
    const text = markText(node.label, this._words).map((run) => (run.match
      ? h('mark', { class: 'zx-app-sidebar__browser-match' }, run.text)
      : document.createTextNode(run.text)));
    const label = document.createDocumentFragment();
    if (visual) label.append(h('span', { class: 'zx-app-sidebar__browser-icon', ariaHidden: 'true' }, visual));
    label.append(h('span', { class: 'zx-app-sidebar__browser-text' }, text,
      word ? h('span', { class: 'zx-app-sidebar__browser-word' }, `, ${word}`) : null));
    return label;
  }

  /** @param {KeyboardEvent} event @returns {void} */
  _onFieldKey(event) {
    if (event.isComposing) return;
    if (event.key === 'Escape') {
      // Escape closes from the field too; it never only clears it.
      event.preventDefault();
      this._dialog.close();
    } else if (event.key === 'ArrowDown' && this._tree) {
      event.preventDefault();
      const first = /** @type {NavTreeNode|undefined} */ (this._tree.getItems()[0]);
      if (first) this._tree.focusNode(first.id);
    } else if (event.key === 'Enter' && this._tree) {
      // With or without a query: the first destination the tree shows.
      event.preventDefault();
      const first = firstDestination(/** @type {NavTreeNode[]} */ (this._tree.getItems()), this._open);
      if (first) this._choose(first.id);
    }
  }

  /** @param {KeyboardEvent} event @returns {void} */
  _onTreeKey(event) {
    const row = /** @type {Element|null} */ (event.target instanceof Element ? event.target.closest('[role="treeitem"]') : null);
    if (!row) return;
    const input = /** @type {HTMLInputElement} */ (this.refs.input);
    if (isTreeTypeaheadKey(event)) {
      // The character lands in the field, which now has focus; the tree never sees the key.
      event.stopPropagation();
      input.focus();
    } else if (event.key === 'ArrowUp' && row === this._tree?.el.querySelector('[role="treeitem"]')) {
      event.preventDefault();
      event.stopPropagation();
      input.focus();
    }
  }

  /** @param {string|number} id @returns {void} */
  _choose(id) {
    this._choice = id;
    this._dialog.close();
  }

  /**
   * The row of an entry while browsing: rows stand in the order of the open tree.
   * @param {string|number} id
   * @returns {HTMLElement|null}
   */
  _rowOf(id) {
    if (!this._tree) return null;
    const index = flatten(/** @type {NavTreeNode[]} */ (this._tree.getItems()), this._browsing)
      .findIndex((node) => node.id === id);
    return index < 0 ? null : /** @type {HTMLElement|null} */ (this._tree.el.querySelectorAll('[role="treeitem"]')[index] ?? null);
  }

  /**
   * Resolves a message through the host translator, falling back to the built-in English text.
   * @param {string} key Message key.
   * @param {string} fallback Built-in text, with `%1`-style placeholders.
   * @param {...unknown} args Interpolation values.
   * @returns {string}
   */
  _message(key, fallback, ...args) {
    const message = this.msg(key, ...args);
    return message === key ? printf(fallback, args) : message;
  }
}

/**
 * The id of the node matching a menu id, compared as text: the menu reads ids as strings or
 * numbers, and TreeView compares them exactly.
 * @param {NavTreeNode[]} nodes
 * @param {unknown} id
 * @returns {string|number|null}
 */
function findId(nodes, id) {
  if (id == null) return null;
  const key = String(id);
  for (const node of nodes) {
    if (String(node.id) === key) return node.id;
    const below = findId(node.children ?? [], id);
    if (below !== null) return below;
  }
  return null;
}

/**
 * The ids of the folders above an entry, outermost first.
 * @param {NavTreeNode[]} nodes
 * @param {string|number|null} id
 * @returns {Array<string|number>}
 */
function ancestorIds(nodes, id) {
  if (id === null) return [];
  for (const node of nodes) {
    if (node.id === id) return [];
    if (!node.children) continue;
    if (findId(node.children, id) !== null) return [node.id, ...ancestorIds(node.children, id)];
  }
  return [];
}

/** @param {NavTreeNode[]} nodes @returns {number} How many entries the tree holds, folders included. */
function countRows(nodes) {
  return nodes.reduce((total, node) => total + 1 + countRows(node.children ?? []), 0);
}

/** @param {NavTreeNode[]} nodes @returns {Array<string|number>} Every folder's id. */
function folderIds(nodes) {
  return nodes.flatMap((node) => (node.children ? [node.id, ...folderIds(node.children)] : []));
}

/**
 * The first destination the tree shows, top to bottom: one inside a closed folder is not shown, and
 * a folder a query kept only for what it holds is not what was looked for.
 * @param {NavTreeNode[]} nodes
 * @param {Set<string|number>} open The folders that are open.
 * @returns {NavTreeNode|null}
 */
function firstDestination(nodes, open) {
  for (const node of nodes) {
    if (isNavDestination(node.item) && !node.disabled && !node.context) return node;
    if (!node.children || !open.has(node.id)) continue;
    const below = firstDestination(node.children, open);
    if (below) return below;
  }
  return null;
}

/**
 * The rows a tree shows, top to bottom, for a set of open folders.
 * @param {NavTreeNode[]} nodes
 * @param {Set<string|number>} open
 * @returns {NavTreeNode[]}
 */
function flatten(nodes, open) {
  return nodes.flatMap((node) => [node, ...(node.children && open.has(node.id) ? flatten(node.children, open) : [])]);
}
