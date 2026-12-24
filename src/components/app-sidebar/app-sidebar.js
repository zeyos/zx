import { Component } from '../../core/component.js';
import { h, restoreTarget, snapshotTarget } from '../../core/dom.js';
import { printf } from '../../core/i18n.js';
import { ICON_SIZE, icon } from '../../core/icons.js';
import { uid } from '../../core/util.js';
import { renderRowActions, rowActionMenu, setRowActionsTabbable } from '../../internal/row-actions.js';
import {
  AppRailPresenter as MinimizedPresenter, appNavAgentWord, appNavIcon, appNavName, isFolderDestination, isNavDestination,
  normalizeAppItems, pressedState, syncPressed, writePressed
} from '../../internal/app-rail.js';
import { ModuleBar, liftSections, moduleOf } from '../module-bar/module-bar.js';
import { Tooltip } from '../tooltip/tooltip.js';
import { NavBrowser } from './nav-browser.js';

/** How long a drag rests on a closed folder or section before it opens, in milliseconds. */
const SPRING_DELAY = 700;

/** How far past the marked row a drag may stray, into the gap between two rows, and keep it marked. */
const DROP_SLACK = 4;

/** The modules layout's presentations, widest first. */
const PRESENTATIONS = Object.freeze(['expanded', 'compact', 'collapsed']);

/** @typedef {import('../../internal/app-rail.js').AppNavItem} AppNavItem */
/** @typedef {import('../../internal/app-rail.js').AppNavInput} AppNavInput */
/** @typedef {import('../../internal/app-rail.js').AppNavSelectDetail} AppNavSelectDetail */
/** @typedef {{item: AppNavItem, id: string|number, event: DragEvent}} AppNavDropDetail */
/** @typedef {import('../module-bar/module-bar.js').ModuleItem} ModuleItem */
/** @typedef {import('../module-bar/module-bar.js').ModuleInput} ModuleInput */
/**
 * A module in the modules layout: a `ModuleItem` whose panel may carry content of its own: a `header`
 * above its menu, `content` below it, and a `footer` that stays at the bottom of the panel while the
 * rest scrolls. A footer alone gives a module no panel.
 * @typedef {ModuleItem & {header?: Node|{toElement: () => Node|null}, content?: Node|{toElement: () => Node|null}, footer?: Node|{toElement: () => Node|null}}} AppSidebarModule
 */
/**
 * A module of the modules layout as an application writes it: its menu may hold section headings
 * without an `id`.
 * @typedef {ModuleInput & {header?: Node|{toElement: () => Node|null}, content?: Node|{toElement: () => Node|null}, footer?: Node|{toElement: () => Node|null}}} AppSidebarModuleInput
 */
/**
 * A heading over modules of the modules layout, as an application writes it: an item that says
 * `section`, with the modules it heads as its `children`. Its `id` may be left out.
 * @typedef {Object} AppSidebarModuleSectionInput
 * @property {boolean} section Makes the item a heading over its `children`.
 * @property {string} label The heading.
 * @property {string|number} [id] Identifier; generated when left out.
 * @property {boolean|{label?: string, placeholder?: string}} [search] While the strip prints the
 *   modules' names, a search button in the heading that opens the navigation search over these
 *   modules and their menus.
 * @property {Array<AppSidebarModuleInput|AppSidebarModuleSectionInput>} [children] The modules under the heading.
 */
/**
 * Presentation of the module strip in the modules layout.
 * @typedef {Object} AppSidebarModuleBarOptions
 * @property {'tint'|'solid'|'plain'} [appearance='tint'] Tile treatment.
 * @property {'auto'|'beside'|'below'|'hidden'} [labels='auto'] Module names on the strip: `'auto'`
 *   prints them beside the tiles while expanded and leaves the icons alone while collapsed;
 *   `'hidden'` keeps the icon strip beside the panel; `'below'` prints them under the tiles.
 * @property {'auto'|'always'|'never'} [allModules='auto'] The "All modules" button.
 * @property {string|null} [label=null] Strip accessible label; omitted resolves `moduleBar.label`.
 */
/**
 * @typedef {Object} AppSidebarOptions
 * @property {AppNavInput[]|Array<AppSidebarModuleInput|AppSidebarModuleSectionInput>} [items=[]]
 *   Application navigation tree; in the modules layout its top level is the modules and the
 *   sections that head them. A section may leave out `id`.
 * @property {string|number|null} [active=null] Active item id.
 * @property {Array<string|number>} [expanded=[]] Initially expanded branch ids.
 * @property {boolean} [collapsed=false] Whether the minimized presentation is shown.
 * @property {boolean} [collapsible=true] Whether vertical navigation exposes a mode toggle.
 * @property {'vertical'|'horizontal'} [orientation='vertical'] Navigation flow; horizontal is always minimized.
 * @property {'left'|'right'|'top'|'bottom'} [side='left'] Workspace edge occupied by navigation.
 * @property {'tree'|'modules'} [layout='tree'] `'modules'` draws the top level as a module strip
 *   beside a panel showing one module's menu; minimized, the strip remains and menus open as flyouts.
 * @property {string|number|null} [module=null] Modules layout: the module the panel shows first.
 *   Defaults to the module containing `active` — no panel when that is a destination, a module
 *   without a menu, header or content — else the first module with a panel.
 * @property {AppSidebarModuleBarOptions} [moduleBar={}] Modules layout: strip presentation.
 * @property {'expanded'|'compact'|'collapsed'|null} [presentation=null] Modules layout: how much
 *   of the navigation shows — both menus expanded (module names beside the side menu), the module
 *   menu collapsed to icons beside the side menu, or both collapsed to the icon strip. Defaults
 *   to `collapsed` ? `'collapsed'` : `'expanded'`.
 * @property {Array<'expanded'|'compact'|'collapsed'>} [presentations=['expanded','compact','collapsed']]
 *   Modules layout: the presentations offered, widest first.
 * @property {boolean} [presentationSwitch=true] Modules layout: whether the strip's foot carries the
 *   switch between presentations. Turn it off when the choice lives elsewhere — an account menu,
 *   through `presentationChoice()`.
 * @property {string|null} [label] Navigation accessible label, by default the `appSidebar.label`
 *   message ("Applications"). Null leaves the navigation unnamed.
 * @property {string|null} [moreLabel=null] Name of a destination's overflow menu when its `actions`
 *   fold; every action name is followed by the destination's label. Null reads the `appSidebar.more`
 *   message ("More actions").
 * @property {Node|string|number|{toElement: () => Node|null}|null} [header=null] Expanded header content;
 *   in the modules layout, content above every module's menu.
 * @property {Node|string|number|{toElement: () => Node|null}|null} [footer=null] Expanded sticky footer content.
 * @property {Node|string|number|{toElement: () => Node|null}|null} [railHeader=null] Minimized leading content;
 *   in the modules layout, the strip's leading content in both states.
 * @property {Node|string|number|{toElement: () => Node|null}|null} [railFooter=null] Minimized trailing content;
 *   in the modules layout, the strip's trailing content in both states.
 * @property {number} [openDelay=80] Minimized flyout hover-open delay.
 * @property {number} [closeDelay=160] Minimized flyout crossing grace.
 * @property {(item: AppNavItem, context: Record<string, any>) => Node|null} [renderIcon] Optional host icon renderer.
 * @property {((item: AppNavItem, event: DragEvent) => boolean)|null} [droppable=null] Whether a row of
 *   the expanded menu takes what is being dragged over it. Asked for every `dragenter` and `dragover`
 *   on a row, several times a second, so that it can read the modifier keys and set
 *   `event.dataTransfer.dropEffect`; until the drop a browser shows a page only the types of what is
 *   dragged (`event.dataTransfer.types`). It is also asked about the rows inside a closed folder or
 *   section the drag rests on, which opens when one of them, or the folder itself, would take it.
 *   Sections and disabled items take no drop. Without it the menu listens to no drag.
 * @property {(event: CustomEvent<AppNavSelectDetail>) => void} [onselect] Preventable action listener.
 * @property {(event: CustomEvent<AppNavDropDetail>) => void} [onitemdrop] Listener for a drop on a row `droppable` accepted.
 * @property {(event: CustomEvent<{item: AppNavItem|null, id: string|number|null, expanded: boolean|null, ids: Array<string|number>}>) => void} [onbranchchange] Branch-state listener.
 * @property {(event: CustomEvent<{item: AppNavItem|null, id: string|number|null, collapsed: boolean|null, ids: Array<string|number>}>) => void} [onsectionchange] Section-state listener.
 * @property {(event: CustomEvent<{collapsed: boolean}>) => void} [oncollapsechange] Presentation-state listener.
 * @property {(event: CustomEvent<{item: AppNavItem, id: string|number, open: boolean}>) => void} [onflyoutchange] Minimized flyout-state listener.
 * @property {(event: CustomEvent<{item: AppNavItem, id: string|number, previous: string|number|null}>) => void} [onmodulechange] Preventable module-switch listener.
 * @property {(event: CustomEvent<{presentation: 'expanded'|'compact'|'collapsed', previous: 'expanded'|'compact'|'collapsed'}>) => void} [onpresentationchange] Presentation listener.
 */

/**
 * One application navigation component. Vertical expanded descendants render inline; minimized
 * vertical and horizontal descendants use pointer-, focus-, and keyboard-accessible flyouts. The
 * modules layout puts a `ModuleBar` of the top level beside a panel with the current module's menu.
 * @fires AppSidebar#select
 * @fires AppSidebar#itemdrop
 * @fires AppSidebar#branchchange
 * @fires AppSidebar#sectionchange
 * @fires AppSidebar#collapsechange
 * @fires AppSidebar#flyoutchange
 * @fires AppSidebar#modulechange
 * @fires AppSidebar#presentationchange
 * @extends {Component<AppSidebarOptions>}
 */
export class AppSidebar extends Component {
  static cssName = 'app-sidebar';

  /** @type {Readonly<AppSidebarOptions>} */
  static defaults = {
    items: [],
    active: null,
    expanded: [],
    collapsed: false,
    collapsible: true,
    orientation: 'vertical',
    side: 'left',
    layout: 'tree',
    module: null,
    moduleBar: {},
    presentation: null,
    presentations: ['expanded', 'compact', 'collapsed'],
    presentationSwitch: true,
    // Undefined rather than null, which leaves the navigation unnamed.
    label: undefined,
    moreLabel: null,
    header: null,
    footer: null,
    railHeader: null,
    railFooter: null,
    openDelay: 80,
    closeDelay: 160,
    renderIcon: null,
    droppable: null
  };

  /**
   * Creates or enhances an application-navigation host.
   * @param {Element|string|null} [target=null] Navigation target.
   * @param {AppSidebarOptions} [options={}] Navigation options.
   */
  constructor(target = null, options = {}) {
    super(target, options);
    this._rail = null;
    this._railExpandButton = null;
    this._renderMode();
  }

  /** @returns {HTMLElement} */
  render() {
    this._createdRoot = this.el === null;
    // A plain box: the <nav> inside is the landmark. An <aside> here would add an unnamed
    // complementary landmark around every navigation column.
    const root = /** @type {HTMLElement} */ (this.el ?? h('div'));
    this.el = root;
    this._original = this._createdRoot ? null : snapshotTarget(root);
    this._modules = this.options.layout === 'modules';
    this._items = this._readItems(this.options.items);
    this._active = this.options.active;
    this._expanded = new Set(Array.isArray(this.options.expanded)
      ? this.options.expanded.map(String) : []);
    this._collapsed = Boolean(this.options.collapsed);
    this._orientation = this.options.orientation === 'horizontal' ? 'horizontal' : 'vertical';
    this._side = normalizeSide(this._orientation, this.options.side);
    /** @type {Set<string>} The sections that are closed, by id. */
    this._closedSections = new Set();
    /** @type {Map<string, AppNavItem>} The sections that fold, by id, in navigation order. */
    this._sections = new Map();
    this._reconcileSections();
    this._moduleLabels = this.options.moduleBar?.labels ?? 'auto';
    this._compact = false;
    this._presentationGroup = null;
    this._stripTooltips = [];
    if (this._modules && PRESENTATIONS.includes(this.options.presentation)) {
      this._collapsed = this.options.presentation === 'collapsed';
      this._compact = this.options.presentation === 'compact';
    }
    this._shownId = this._modules ? this._resolveShown(this.options.module) : null;
    this._modeAbort = null;
    /** @type {Map<string, import('../../internal/row-actions.js').RowActionStrip>} Destinations' actions, by id. */
    this._strips = new Map();
    /** @type {import('../context-menu/context-menu.js').ContextMenu|null} */
    this._rowMenu = null;
    /** @type {HTMLElement|null} The list the row menu is attached to. */
    this._rowMenuList = null;
    /** @type {NavBrowser|null} The open navigation search, if any. */
    this._browser = null;
    /** @type {string|null} The row a drag would drop on, by id. */
    this._dropId = null;
    /** @type {EventTarget|null} What the drag entered last: leaving that leaves the menu. */
    this._dragTarget = null;
    /** @type {{key: string, timer: ReturnType<typeof setTimeout>|undefined}|null} The closed folder or section the drag rests on. */
    this._spring = null;
    root.replaceChildren();
    return root;
  }

  /**
   * Replaces the navigation tree in the active presentation. Open folders and closed sections stay
   * as they are; a collapsible section that is new takes its `collapsed`.
   * @param {AppNavInput[]|Array<AppSidebarModuleInput|AppSidebarModuleSectionInput>} items
   * @returns {this}
   */
  setItems(items) {
    this._items = this._readItems(items);
    this._reconcileExpanded();
    this._reconcileSections();
    if (this._modules) {
      this._shownId = this._resolveShown(this._shownId);
      this._rail?.setItems(this._items);
      this._syncPanel();
    } else if (this._rail) {
      this._rail.setItems(this._items);
      this._decorateRail();
    } else this._renderTree();
    return this;
  }

  /**
   * Normalizes the items. A module is no folder: its tile shows its panel, so `destination` says
   * nothing there.
   * @param {unknown} items Items as the application wrote them.
   * @returns {AppNavItem[]}
   */
  _readItems(items) {
    const normalized = normalizeAppItems(items);
    if (this._modules) for (const module of liftSections(normalized)) delete module.destination;
    return normalized;
  }

  /**
   * Returns a copy of the normalized items. A leaf has no `children` property, as it was written,
   * rather than the empty list normalization gives it.
   * @returns {AppNavItem[]}
   */
  getItems() {
    return copyItems(this._items);
  }

  /**
   * Sets the active id without routing. In the modules layout the panel follows the active route
   * into its module; while the route is a destination module — one without a menu, header or
   * content — there is no panel, and the strip stands alone.
   * @param {string|number|null} id
   * @returns {this}
   */
  setActive(id) {
    this._active = id;
    if (this._rail) this._rail.setActive(id);
    if (this._modules) {
      const owner = moduleOf(this._moduleList(), id);
      const shown = owner ? (isPanelModule(owner) ? owner.id : null) : this._shownId;
      if (String(shown) !== String(this._shownId)) {
        this._shownId = shown;
        this._syncPanel();
        return this;
      }
    }
    if (this.refs.list) this._syncActive();
    return this;
  }

  /**
   * Updates one badge — a module's, or any destination's — without rebuilding the navigation.
   * @param {string|number} id Item id.
   * @param {string|number|null} badge New badge; null removes it.
   * @returns {this}
   */
  setBadge(id, badge) {
    const item = findItem(this._items, id);
    if (!item) return this;
    if (badge == null || badge === '') delete item.badge;
    else item.badge = badge;
    if (this._rail instanceof ModuleBar) this._rail.setBadge(id, badge);
    else if (this._rail) {
      this._rail.setItems(this._items);
      this._decorateRail();
    }
    if (this.refs.list) this._renderTree();
    return this;
  }

  /**
   * Switches one row on or off in place, in whichever presentation shows. Read for the rows
   * `pressed` is for: without an `href`, and not a plain folder, a section or a module.
   * @param {string|number} id Item id.
   * @param {boolean|null} pressed New state; null makes the row a plain action again.
   * @returns {this}
   */
  setPressed(id, pressed) {
    const item = findItem(this._items, id);
    if (!item) return this;
    writePressed(item, pressed);
    this._rail?.setPressed(id, pressed);
    const control = this.refs.list ? controlFor(this.refs.list, 'data-app-nav-id', String(id)) : null;
    if (control) syncPressed(control, item);
    return this;
  }

  /**
   * Modules layout: shows a module's menu in the panel. Fires a preventable `modulechange` unless silent.
   * @param {string|number} id Module id.
   * @param {{silent?: boolean}} [options={}]
   * @returns {this}
   */
  setModule(id, { silent = false } = {}) {
    this._showModule(id, { silent });
    return this;
  }

  /**
   * Modules layout: the module whose menu the panel shows, or null when there is no panel because
   * a destination module is active.
   * @returns {string|number|null}
   */
  getModule() {
    return this._shownId;
  }

  /**
   * Modules layout: whether the strip prints module names — `'auto'` (beside the tiles while
   * expanded, none while collapsed), `'beside'`, `'below'`, or `'hidden'`. A narrow drawer that
   * has no room for a labelled strip beside the panel sets `'hidden'`.
   * @param {'auto'|'beside'|'below'|'hidden'} labels
   * @returns {this}
   */
  setModuleLabels(labels) {
    this._moduleLabels = labels;
    if (this._rail instanceof ModuleBar) this._rail.setLabels(this._stripLabels());
    this._syncPresentationSwitch();
    return this;
  }

  /**
   * How much of the navigation shows: `'expanded'` (in the modules layout, both menus),
   * `'compact'` (the module menu collapsed to icons beside the side menu), or `'collapsed'`.
   * @returns {'expanded'|'compact'|'collapsed'}
   */
  getPresentation() {
    if (this.isCollapsed()) return 'collapsed';
    return this._modules && this._stripLabels() === 'hidden' ? 'compact' : 'expanded';
  }

  /**
   * Shows the navigation as `'expanded'`, `'compact'` (modules layout), or `'collapsed'`.
   * @param {'expanded'|'compact'|'collapsed'} presentation
   * @param {{silent?: boolean}} [options={}]
   * @returns {this}
   */
  setPresentation(presentation, { silent = false } = {}) {
    if (!PRESENTATIONS.includes(presentation)) return this;
    return this._present(presentation === 'collapsed',
      presentation === 'collapsed' ? this._compact : this._modules && presentation === 'compact', { silent });
  }

  /** Moves to the next presentation the strip's switch offers, wrapping (Mod+B in an application). @returns {this} */
  togglePresentation() {
    return this.setPresentation(this._nextPresentation());
  }

  /** Replaces expanded branch ids. @param {Array<string|number>} ids @param {{silent?: boolean}} [options={}] @returns {this} */
  setExpanded(ids, { silent = false } = {}) {
    this._expanded = new Set(Array.isArray(ids) ? ids.map(String) : []);
    this._reconcileExpanded();
    if (this.refs.list) this._renderTree();
    if (!silent) this.emit('branchchange', {
      item: null,
      id: null,
      expanded: null,
      ids: this.getExpanded()
    });
    return this;
  }

  /** Returns expanded branch ids in navigation order. @returns {Array<string|number>} */
  getExpanded() {
    const ordered = [];
    walkItems(this._items, (item) => {
      if (this._expanded.has(String(item.id))) ordered.push(item.id);
    });
    return ordered;
  }

  /** Toggles one inline branch. @param {string|number} id @param {{silent?: boolean}} [options={}] @returns {this} */
  toggleBranch(id, { silent = false } = {}) {
    const item = findItem(this._items, id);
    if (!item?.children?.length || item.section) return this;
    const key = String(id);
    const expanded = !this._expanded.has(key);
    if (expanded) this._expanded.add(key);
    else this._expanded.delete(key);
    if (this.refs.list) {
      this._renderTree();
      if (expanded) this._markBranchMotion(key);
    }
    if (!silent) this.emit('branchchange', {
      item,
      id: item.id,
      expanded,
      ids: this.getExpanded()
    });
    return this;
  }

  /**
   * Opens or closes one collapsible section — a section item with `collapsible: true` and
   * children, in a menu. Anything else is ignored, a section that heads modules on the strip
   * included.
   * @param {string|number} id Section id.
   * @param {{silent?: boolean}} [options={}] `silent` skips `sectionchange`.
   * @returns {this}
   * @fires AppSidebar#sectionchange
   */
  toggleSection(id, { silent = false } = {}) {
    const key = String(id);
    const item = this._sections.get(key);
    if (!item) return this;
    const collapsed = !this._closedSections.has(key);
    if (collapsed) this._closedSections.add(key);
    else this._closedSections.delete(key);
    if (this.refs.list) {
      this._renderTree();
      if (!collapsed) this._markSectionMotion(key);
    }
    if (!silent) this.emit('sectionchange', {
      item,
      id: item.id,
      collapsed,
      ids: this.getCollapsedSections()
    });
    return this;
  }

  /**
   * Replaces the set of closed sections: the collapsible sections named are closed, every other
   * one is open.
   * @param {Array<string|number>} ids Section ids.
   * @param {{silent?: boolean}} [options={}] `silent` skips `sectionchange`.
   * @returns {this}
   * @fires AppSidebar#sectionchange
   */
  setCollapsedSections(ids, { silent = false } = {}) {
    const wanted = new Set(Array.isArray(ids) ? ids.map(String) : []);
    this._closedSections = new Set([...this._sections.keys()].filter((key) => wanted.has(key)));
    if (this.refs.list) this._renderTree();
    if (!silent) this.emit('sectionchange', {
      item: null,
      id: null,
      collapsed: null,
      ids: this.getCollapsedSections()
    });
    return this;
  }

  /** Returns the closed sections' ids in navigation order. @returns {Array<string|number>} */
  getCollapsedSections() {
    return [...this._sections].filter(([key]) => this._closedSections.has(key)).map(([, item]) => item.id);
  }

  /** Shows the expanded vertical presentation. @param {{silent?: boolean}} [options={}] @returns {this} */
  expand(options = {}) {
    return this.setCollapsed(false, options);
  }

  /** Shows the minimized presentation. @param {{silent?: boolean}} [options={}] @returns {this} */
  collapse(options = {}) {
    return this.setCollapsed(true, options);
  }

  /** Sets the saved vertical expanded/minimized state. @param {boolean} collapsed @param {{silent?: boolean}} [options={}] @returns {this} */
  setCollapsed(collapsed, { silent = false } = {}) {
    return this._present(Boolean(collapsed), this._compact, { silent });
  }

  /**
   * Applies a collapsed state and, in the modules layout, whether the module menu is collapsed
   * beside an expanded side menu; reports what changed.
   * @param {boolean} collapsed
   * @param {boolean} compact
   * @param {{silent?: boolean}} options
   * @returns {this}
   */
  _present(collapsed, compact, { silent = false }) {
    const previous = { collapsed: this.isCollapsed(), presentation: this.getPresentation() };
    const active = document.activeElement;
    const outgoingOwnedFocus = Boolean(active
      && (this.el.contains(active) || this._rail?._containsNode(active)));
    this._collapsed = collapsed;
    this._compact = Boolean(compact);
    const next = this.isCollapsed();
    if (previous.collapsed !== next) {
      this._renderMode();
      if (outgoingOwnedFocus) {
        // The switch's choice when there is a switch; otherwise the strip's own Tab stop, so focus
        // never falls to the page when the choice was made from a menu or a shortcut.
        const control = next ? this._railExpandButton : this.refs.collapse;
        if (control?.isConnected) control.focus();
        else this.focus();
      }
    } else if (this._rail instanceof ModuleBar) {
      // Only the strip's names change; the side menu and focus inside it stay as they are.
      this._rail.setLabels(this._stripLabels());
      this._syncPresentationSwitch();
    }
    const presentation = this.getPresentation();
    if (!silent) {
      if (previous.collapsed !== next) this.emit('collapsechange', { collapsed: next });
      if (previous.presentation !== presentation) {
        this.emit('presentationchange', { presentation, previous: previous.presentation });
      }
    }
    return this;
  }

  /** Reports the effective presentation state; horizontal navigation is always minimized. @returns {boolean} */
  isCollapsed() {
    return this._orientation === 'horizontal' || this._collapsed;
  }

  /**
   * Changes navigation flow/edge without replacing state.
   * @param {{orientation?: 'vertical'|'horizontal', side?: 'left'|'right'|'top'|'bottom'}} layout
   * @param {{silent?: boolean}} [options]
   * @returns {this}
   */
  setLayout(layout = {}, { silent = false } = {}) {
    const orientation = layout.orientation === 'horizontal' ? 'horizontal'
      : layout.orientation === 'vertical' ? 'vertical' : this._orientation;
    const side = normalizeSide(orientation, layout.side ?? this._side);
    if (orientation === this._orientation && side === this._side) return this;
    const previous = this.isCollapsed();
    const active = document.activeElement;
    const outgoingOwnedFocus = Boolean(active
      && (this.el.contains(active) || this._rail?._containsNode(active)));
    const focusedId = outgoingOwnedFocus && active instanceof Element
      ? active.closest('[data-app-nav-id]')?.getAttribute('data-app-nav-id') ?? null : null;
    const focusedSection = outgoingOwnedFocus && active instanceof Element
      ? active.closest('[data-app-nav-section]')?.getAttribute('data-app-nav-section') ?? null : null;
    this._orientation = orientation;
    this._side = side;
    this._renderMode();
    const next = this.isCollapsed();
    if (outgoingOwnedFocus) {
      const replacement = focusedSection !== null ? sectionToggle(this.el, focusedSection)
        : focusedId === null ? null
          : [...this.el.querySelectorAll('[data-app-nav-id]')]
            .find((control) => control.getAttribute('data-app-nav-id') === focusedId) ?? null;
      if (replacement instanceof HTMLElement) replacement.focus();
      else if (next) this.focus();
      else if (this.refs.collapse instanceof HTMLElement && !this.refs.collapse.hidden) {
        this.refs.collapse.focus();
      } else visibleTreeControls(this.refs.list)[0]?.focus();
    }
    if (previous !== next && !silent) this.emit('collapsechange', { collapsed: next });
    return this;
  }

  /** Opens a minimized descendant flyout. @param {string|number} id @param {{focus?: boolean}} [options={}] @returns {this} */
  openFlyout(id, options = {}) {
    this._rail?.openFlyout(id, options);
    return this;
  }

  /** Closes a minimized descendant flyout. @param {string|number} id @returns {this} */
  closeFlyout(id) {
    this._rail?.closeFlyout(id);
    return this;
  }

  /** Closes every minimized flyout. @returns {this} */
  closeAllFlyouts() {
    this._rail?.closeAllFlyouts();
    return this;
  }

  /** Reports whether a minimized flyout is open. @param {string|number} id @returns {boolean} */
  isFlyoutOpen(id) {
    return this._rail?.isFlyoutOpen(id) ?? false;
  }

  /** Focuses the first navigation action: the module strip's Tab stop in the modules layout. @returns {this} */
  focus() {
    if (this._rail) this._rail.focus();
    else visibleTreeControls(this.refs.list)[0]?.focus();
    return this;
  }

  /**
   * Opens the navigation search: a dialog with a search field over a tree of a section's or
   * folder's children when `id` names one, or of the whole navigation (in the modules layout, the
   * modules as folders). While the field is empty the tree is the menu with the current destination
   * selected — every folder open when it holds 40 entries or fewer, otherwise the folders open
   * here and those above the current destination; typing filters it to the destinations every
   * word matches, in their label or a folder above, with those folders open and the matches
   * marked. Choosing a destination closes the dialog, which hands focus back to whatever opened
   * it, then does what a click on that destination does (`activate()`) and opens its folders in
   * the menu (`reveal()`); a module that has a panel but no menu shows its panel, as its tile does. The dialog is built from the current items on every opening and binds
   * no keyboard shortcut — this works in every presentation, the minimized rail included.
   * @param {string|number|null} [id] A section or folder to search within; omitted, everything.
   * @returns {this}
   */
  openSearch(id = null) {
    // Only something that holds entries is a scope: an id that names a destination, or nothing,
    // searches everything.
    const named = id == null ? null : findItem(this._items, id);
    const scope = named?.children?.length ? named : null;
    const items = scope ? scope.children ?? [] : this._items;
    const config = scope?.search && typeof scope.search === 'object' ? scope.search : {};
    const name = scope ? scope.label : String(this.options.label ?? this.msg('appSidebar.label'));
    this._browser?.destroy();
    // The section whose button opened it, if one did.
    const opener = document.activeElement instanceof Element && this.el.contains(document.activeElement)
      ? document.activeElement.closest('[data-app-nav-search]')?.getAttribute('data-app-nav-search') ?? null
      : null;
    const browser = new NavBrowser(null, {
      items,
      title: name,
      label: String(config.label ?? this._message('appSidebar.searchSection', 'Search %1', name)),
      placeholder: String(config.placeholder ?? this._message('appSidebar.searchPlaceholder', 'Search %1…', name)),
      active: this._active,
      expanded: this.getExpanded(),
      scope: this.el,
      renderIcon: this.options.renderIcon,
      ...(this.options.msg ? { msg: this.options.msg } : {})
    });
    this._browser = browser;
    // `close` comes once the dialog has handed focus back, so a destination that moves focus or
    // navigates does so last.
    browser.on('close', (event) => {
      const chosen = /** @type {CustomEvent<{id: string|number|null}>} */ (event).detail.id;
      if (this._browser === browser) this._browser = null;
      // The dialog gives focus back to the button that opened it; when a redraw replaced that
      // button, focus is left behind in the closed dialog and goes to the one that replaced it.
      if (opener !== null && !this.el.contains(document.activeElement)) {
        visibleTreeControl(searchButton(this.el, opener))?.focus();
      }
      if (chosen == null) return;
      // A module with a panel is not a destination: choosing it shows its panel, as its tile does,
      // through the cancelable `modulechange`.
      const module = this._modules
        ? this._moduleList().find((item) => String(item.id) === String(chosen)) ?? null : null;
      if (module && isPanelModule(module)) {
        this._showModule(module.id);
        return;
      }
      this.activate(chosen, { event });
      this.reveal(chosen);
    });
    browser.open();
    return this;
  }

  /**
   * Does what a click on a destination in the menu does: fires the cancelable `select` event and,
   * unless it is prevented, follows the destination's `href` — in a new browsing context when it
   * names a `target` other than `_self` — or calls its `invoke()`. A folder only opens in the menu,
   * so it is not a destination here unless it is one there (`destination`); nor is a section, a
   * disabled item, or an unknown id.
   * @param {string|number} id Destination id.
   * @param {{event?: Event}} [options={}] The event that led to it, passed on in `select`'s detail;
   *   omitted, an `activate` event stands in.
   * @returns {boolean} Whether the destination was activated, unprevented.
   * @fires AppSidebar#select
   */
  activate(id, { event } = {}) {
    const item = findItem(this._items, id);
    if (!item || item.disabled || !isNavDestination(item)) return false;
    const cause = event ?? new CustomEvent('activate', { cancelable: true });
    const selected = this.emit('select', {
      item,
      id: item.id,
      value: item.value ?? item.id,
      href: item.href ?? null,
      event: cause
    });
    if (selected.defaultPrevented) return false;
    if (item.href) {
      // `href` was made safe when the items were read, as for the rendered link.
      if (item.target && item.target !== '_self') globalThis.open?.(item.href, item.target, 'noopener');
      else globalThis.location?.assign(item.href);
    } else item.invoke?.(cause);
    return true;
  }

  /**
   * Brings a destination into view in the menu: opens every folder and closed section above it,
   * shows the module panel that holds it in the modules layout, scrolls its row into view and,
   * when asked, focuses it. The
   * active destination is left alone — the application's own navigation sets that. In the minimized
   * rail only the saved state changes: the expanded folders and the closed sections.
   * @param {string|number} id Item id.
   * @param {{focus?: boolean, silent?: boolean}} [options={}] `focus` moves focus to its row;
   *   `silent` opens its folders and sections without `branchchange` or `sectionchange`.
   * @returns {this}
   * @fires AppSidebar#branchchange
   * @fires AppSidebar#sectionchange
   */
  reveal(id, { focus = false, silent = false } = {}) {
    const chain = ancestorsOf(this._items, id);
    if (!chain) return this;
    if (this._modules) {
      const owner = moduleOf(this._moduleList(), id);
      if (owner && isPanelModule(owner) && String(owner.id) !== String(this._shownId)) {
        this._shownId = owner.id;
        this._syncPanel();
      }
    }
    let opened = false;
    let unfolded = false;
    for (const item of chain) {
      const key = String(item.id);
      if (item.section) {
        if (this._closedSections.delete(key)) unfolded = true;
        continue;
      }
      if (!item.children?.length || this._expanded.has(key)) continue;
      this._expanded.add(key);
      opened = true;
    }
    if (opened || unfolded) {
      this._reconcileExpanded();
      if (this.refs.list) this._renderTree();
      if (opened && !silent) this.emit('branchchange', { item: null, id: null, expanded: null, ids: this.getExpanded() });
      if (unfolded && !silent) {
        this.emit('sectionchange', { item: null, id: null, collapsed: null, ids: this.getCollapsedSections() });
      }
    }
    const control = controlFor(this.refs.list, 'data-app-nav-id', String(id));
    control?.scrollIntoView?.({ block: 'nearest' });
    if (focus) control?.focus();
    return this;
  }

  /** Destroys flyouts and restores/removes the host. @returns {void} */
  destroy() {
    const original = this._original;
    this._browser?.destroy();
    this._browser = null;
    this._modeAbort?.abort();
    this._modeAbort = null;
    this._endDrag();
    for (const tooltip of this._stripTooltips.splice(0)) tooltip.destroy();
    this._dropRowActions({ menu: true });
    this._rail?.destroy();
    this._rail = null;
    super.destroy();
    if (!this._createdRoot && original) restoreTarget(this.el, original);
  }

  /** Mounts exactly one expanded tree or minimized flyout presentation. @returns {void} */
  _renderMode() {
    this._modeAbort?.abort();
    this._modeAbort = new AbortController();
    this._endDrag();
    this._dropRowActions({ menu: true });
    for (const tooltip of this._stripTooltips.splice(0)) tooltip.destroy();
    this._presentationGroup = null;
    this._rail?.destroy();
    this._rail = null;
    this._railExpandButton = null;
    for (const key of ['expanded', 'list', 'collapse', 'rail', 'panelTitle', 'panelLead', 'panelContent', 'panelNav', 'panelFooter']) {
      delete this.refs[key];
    }
    this.el.replaceChildren();
    this.el.dataset.orientation = this._orientation;
    this.el.dataset.side = this._side;
    this.el.dataset.collapsed = String(this.isCollapsed());
    this.el.dataset.layout = this._modules ? 'modules' : 'tree';
    if (this._modules) this._renderModules();
    else if (this.isCollapsed()) this._renderRail();
    else this._renderExpanded();
  }

  /** @returns {string|null} The navigation's name: unset reads the catalogue, and null is no name. */
  _navigationLabel() {
    const { label = this.msg('appSidebar.label') } = this.options;
    return label;
  }

  /** @returns {void} */
  _renderExpanded() {
    const headerContent = h('div', { class: 'zx-app-sidebar__header-content' });
    appendSlot(headerContent, this.options.header);
    const collapseButton = this._collapseButton();
    const footer = h('footer', { class: 'zx-app-sidebar__footer' });
    appendSlot(footer, this.options.footer);
    footer.hidden = !footer.hasChildNodes();
    const list = h('ul', { class: 'zx-app-sidebar__list' });
    const expanded = h('div', { class: 'zx-app-sidebar__expanded' },
      h('header', { class: 'zx-app-sidebar__header' }, headerContent, collapseButton),
      h('nav', { class: 'zx-app-sidebar__nav', ariaLabel: this._navigationLabel() }, list),
      footer);
    this.refs.expanded = expanded;
    this.refs.list = list;
    this.refs.collapse = collapseButton;
    this.el.append(expanded);
    this._listenTree(list);
    this._renderTree();
  }

  /** @returns {HTMLButtonElement} The minimize control of an expanded presentation. */
  _collapseButton() {
    const button = /** @type {HTMLButtonElement} */ (h('button', {
      class: 'zx-app-sidebar__collapse zx-icon-btn',
      type: 'button',
      ariaLabel: this._message('appSidebar.minimize', 'Minimize application sidebar')
    }, icon(this._side === 'right' ? 'chevron-right' : 'chevron-left', { size: ICON_SIZE.chevron })));
    button.hidden = !this.options.collapsible;
    this._listenMode(button, 'click', () => this.collapse());
    return button;
  }

  /** @returns {HTMLButtonElement} The expand control at the head of a minimized vertical rail. */
  _expandButton() {
    const button = /** @type {HTMLButtonElement} */ (h('button', {
      class: 'zx-app-sidebar__rail-toggle zx-icon-btn',
      type: 'button',
      ariaLabel: this._message('appSidebar.expand', 'Expand application sidebar')
    }, icon(this._side === 'right' ? 'chevron-left' : 'chevron-right', { size: ICON_SIZE.chevron })));
    this._railExpandButton = button;
    this._listenMode(button, 'click', () => this.expand());
    return button;
  }

  /** @param {HTMLElement} list @returns {void} */
  _listenTree(list) {
    this._listenMode(list, 'click', (event) => this._onTreeClick(event));
    this._listenMode(list, 'keydown', (event) => this._onTreeKeydown(/** @type {KeyboardEvent} */ (event)));
    // The actions of the row holding focus are Tab stops; every other row's wait for the pointer.
    this._listenMode(list, 'focusin', (event) => this._syncActionStops(event.target));
    if (typeof this.options.droppable !== 'function') return;
    for (const type of ['dragenter', 'dragover']) {
      this._listenMode(list, type, (event) => this._onDrag(/** @type {DragEvent} */ (event)));
    }
    this._listenMode(list, 'dragleave', (event) => {
      // Entering the next element comes before leaving the last one, so leaving what was entered last
      // leaves the menu. `relatedTarget` would say as much, but is null in Safari.
      if (event.target === this._dragTarget) this._endDrag();
    });
    this._listenMode(list, 'drop', (event) => this._onDrop(/** @type {DragEvent} */ (event)));
  }

  /**
   * A drag over the menu: marks the row that would take it, and starts the wait on a closed folder
   * or section.
   * @param {DragEvent} event `dragenter` or `dragover`.
   * @returns {void}
   */
  _onDrag(event) {
    if (event.type === 'dragenter') this._dragTarget = event.target;
    const target = /** @type {Node|null} */ (event.target);
    // Firefox reports text nodes.
    const element = target instanceof Element ? target : target?.parentElement ?? null;
    const heading = element?.closest('.zx-app-sidebar__section-header') ?? null;
    const part = element?.closest('.zx-app-sidebar__item, .zx-app-sidebar__line') ?? null;
    let control = heading ? null : rowControl(part?.closest('.zx-app-sidebar__row'));
    if (!heading && !control && this._dropId !== null) {
      // In the gap between two rows the last one keeps the mark, and gets the drop.
      const last = controlFor(this.refs.list, 'data-app-nav-id', this._dropId);
      const box = last?.getBoundingClientRect();
      if (box && event.clientY >= box.top - DROP_SLACK && event.clientY <= box.bottom + DROP_SLACK) control = last;
    }
    const id = control?.getAttribute('data-app-nav-id') ?? null;
    const item = id === null ? null : findItem(this._items, id);
    const sectionId = heading?.querySelector('[data-app-nav-section]')?.getAttribute('data-app-nav-section') ?? null;
    const section = sectionId === null ? null : this._sections.get(sectionId) ?? null;
    // Asked of the rows inside first, so that the row's own answer has the last word on `dropEffect`.
    this._awaitOpening(item, section, event);
    const takes = item !== null && this._takesDrop(item, event);
    if (takes) event.preventDefault();
    this._markDrop(takes ? id : null);
  }

  /**
   * The drop itself goes to the row that is marked; anything else is the browser's, or a handler's
   * further out.
   * @param {DragEvent} event
   * @returns {void}
   */
  _onDrop(event) {
    const item = this._dropId === null ? null : findItem(this._items, this._dropId);
    this._endDrag();
    if (!item) return;
    event.preventDefault();
    this.emit('itemdrop', { item, id: item.id, event });
  }

  /**
   * @param {AppNavItem} item
   * @param {DragEvent} event
   * @returns {boolean} Whether a row takes what is dragged.
   */
  _takesDrop(item, event) {
    return !item.section && !item.disabled && Boolean(this.options.droppable?.(item, event));
  }

  /**
   * Opens a closed folder or section once the drag has rested on it, if it or anything inside would
   * take the drop. The question is asked once, when the rest begins; moving within the row does not
   * start it again.
   * @param {AppNavItem|null} item The row the drag is over.
   * @param {AppNavItem|null} section The collapsible section whose heading it is over.
   * @param {DragEvent} event
   * @returns {void}
   */
  _awaitOpening(item, section, event) {
    const key = section ? `section:${section.id}` : `item:${item?.id}`;
    const closed = section ? this._closedSections.has(String(section.id))
      : Boolean(item?.children?.length && !item.disabled && !this._expanded.has(String(item.id)));
    if (closed && this._spring?.key === key) return;
    clearTimeout(this._spring?.timer);
    this._spring = null;
    const owner = section ?? item;
    if (!closed || !owner) return;
    /** @param {AppNavItem} entry @returns {boolean} */
    const takes = (entry) => this._takesDrop(entry, event)
      || (!entry.disabled && (entry.children ?? []).some(takes));
    this._spring = { key, timer: undefined };
    if (!takes(owner)) return;
    this._spring.timer = setTimeout(() => {
      this._spring = null;
      if (section) this.toggleSection(owner.id);
      else this.toggleBranch(owner.id);
    }, SPRING_DELAY);
  }

  /** Moves the mark of the row that would take the drop. @param {string|null} id @returns {void} */
  _markDrop(id) {
    const marked = /** @type {HTMLElement|null} */ (this.refs.list?.querySelector('[data-state="dropping"]') ?? null);
    const control = id === null ? null : controlFor(this.refs.list, 'data-app-nav-id', id);
    this._dropId = control ? id : null;
    if (marked === control) return;
    delete marked?.dataset.state;
    if (control) control.dataset.state = 'dropping';
  }

  /** Forgets the drag: the mark, and the wait on a closed folder. @returns {void} */
  _endDrag() {
    clearTimeout(this._spring?.timer);
    this._spring = null;
    this._dragTarget = null;
    this._markDrop(null);
  }

  /** @returns {void} */
  _renderRail() {
    const railHost = h('nav', { class: 'zx-app-sidebar__rail' });
    this.el.append(railHost);
    this.refs.rail = railHost;
    const showToggle = this._orientation === 'vertical' && Boolean(this.options.collapsible);
    const railHeader = h('div', { class: 'zx-app-sidebar__rail-header' });
    if (showToggle) railHeader.append(this._expandButton());
    appendSlot(railHeader, this.options.railHeader);
    this._rail = new MinimizedPresenter(railHost, {
      items: this._items,
      active: this._active,
      orientation: this._orientation,
      side: this._side,
      label: this._navigationLabel(),
      header: railHeader.hasChildNodes() ? railHeader : null,
      footer: this.options.railFooter,
      openDelay: this.options.openDelay,
      closeDelay: this.options.closeDelay,
      renderIcon: this.options.renderIcon,
      onselect: (event) => {
        const selected = this.emit('select', event.detail);
        if (selected.defaultPrevented) event.preventDefault();
      },
      onflyoutchange: (event) => this.emit('flyoutchange', event.detail)
    });
    this._listenMode(railHost, 'zx-select', (event) => event.stopPropagation());
    this._listenMode(railHost, 'zx-flyoutchange', (event) => event.stopPropagation());
    this._decorateRail();
  }

  /**
   * The modules layout. Expanded, the strip leaves module menus to the panel beside it; minimized
   * or horizontal, the strip is the whole navigation and menus open as flyouts.
   * @returns {void}
   */
  _renderModules() {
    const expanded = !this.isCollapsed();
    const stripHeader = h('div', { class: 'zx-app-sidebar__rail-header' });
    appendSlot(stripHeader, this.options.railHeader);
    // One control for both levels, at the foot of the strip above whatever the strip ends with:
    // expanded, the module names and the panel; collapsed, the icons alone.
    const stripFoot = h('div', { class: 'zx-app-sidebar__strip-foot' });
    if (this._orientation === 'vertical' && this.options.collapsible && this.options.presentationSwitch !== false) {
      stripFoot.append(this._presentationSwitch(expanded));
    }
    appendSlot(stripFoot, this.options.railFooter);
    const host = h('nav', { class: 'zx-app-sidebar__strip' });
    const panelId = expanded ? uid('zx-app-sidebar-panel') : null;
    const container = expanded ? h('div', { class: 'zx-app-sidebar__modules' }, host) : host;
    this.el.append(container);
    this.refs.rail = host;
    const presentation = this.options.moduleBar && typeof this.options.moduleBar === 'object'
      ? this.options.moduleBar : {};
    /** @type {Record<string, any>} */
    const barOptions = {
      items: this._items,
      active: this._active,
      orientation: this._orientation,
      side: this._side,
      menus: expanded ? 'none' : 'flyout',
      expanded: expanded ? this._shownId : null,
      controls: panelId,
      header: stripHeader.hasChildNodes() ? stripHeader : null,
      footer: stripFoot.hasChildNodes() ? stripFoot : null,
      openDelay: this.options.openDelay,
      closeDelay: this.options.closeDelay,
      renderIcon: this.options.renderIcon,
      ...(this.options.msg ? { msg: this.options.msg } : {}),
      onselect: (event) => this._onModuleSelect(event, expanded),
      onsearch: (event) => this.openSearch(event.detail.id),
      onflyoutchange: (event) => this.emit('flyoutchange', event.detail)
    };
    for (const key of ['appearance', 'allModules', 'label']) {
      if (presentation[key] != null) barOptions[key] = presentation[key];
    }
    barOptions.labels = this._stripLabels();
    this._rail = new ModuleBar(host, barOptions);
    for (const type of ['zx-select', 'zx-flyoutchange', 'zx-overflowchange', 'zx-allmodules', 'zx-search']) {
      this._listenMode(host, type, (event) => event.stopPropagation());
    }
    if (!expanded) return;
    this._listenMode(host, 'keydown', (event) => this._onStripKeydown(/** @type {KeyboardEvent} */ (event)));
    container.append(this._renderPanel(/** @type {string} */ (panelId)));
  }

  /**
   * The modules layout's switch between its presentations: an APG radio group of one small
   * pictogram per presentation — both menus, the side menu beside module icons, the icons alone.
   * Its checked option is also the collapse control while expanded and the expand control while
   * collapsed, so focus lands on the checked option of its successor across a re-render.
   * @param {boolean} expanded Whether the side menu shows.
   * @returns {HTMLElement}
   */
  _presentationSwitch(expanded) {
    const labels = this._presentationLabels();
    const group = h('div', {
      class: 'zx-app-sidebar__presentation',
      role: 'radiogroup',
      ariaLabel: this._message('appSidebar.presentation', 'Navigation layout')
    });
    for (const name of this._presentationCycle()) {
      const option = /** @type {HTMLButtonElement} */ (h('button', {
        class: 'zx-app-sidebar__presentation-option',
        type: 'button',
        role: 'radio',
        ariaLabel: labels[name],
        dataset: { presentation: name }
      }, presentationGlyph(name)));
      group.append(option);
      this._stripTooltips.push(new Tooltip(option, {
        content: labels[name],
        placement: this._side === 'right' ? 'left' : 'right',
        delay: 450
      }));
    }
    this._listenMode(group, 'click', (event) => {
      const option = /** @type {Element} */ (event.target).closest?.('.zx-app-sidebar__presentation-option');
      if (option instanceof HTMLElement) this.setPresentation(/** @type {any} */ (option.dataset.presentation));
    });
    this._listenMode(group, 'keydown', (event) => this._onPresentationKeydown(/** @type {KeyboardEvent} */ (event)));
    this._presentationGroup = group;
    this._syncPresentationSwitch();
    const checked = /** @type {HTMLElement|null} */ (group.querySelector('[aria-checked="true"]'));
    if (expanded) this.refs.collapse = checked ?? group;
    else this._railExpandButton = checked ?? group;
    return group;
  }

  /**
   * The choice between presentations as a menu entry, for an account or settings menu that holds
   * it instead of the strip: `account.setItems([sidebar.presentationChoice(), …])`. It reads the
   * current presentation when called, so rebuild it after `presentationchange`.
   * @param {{label?: string}} [options={}] Row label; omitted resolves `appSidebar.presentation`.
   * @returns {import('../../internal/menu-items.js').MenuChoice}
   */
  presentationChoice({ label } = {}) {
    const labels = this._presentationLabels();
    return {
      type: 'choice',
      label: label ?? this._message('appSidebar.presentation', 'Navigation layout'),
      value: this.getPresentation(),
      options: this._presentationCycle().map((name) => ({
        value: name, label: labels[name], glyph: () => presentationGlyph(name)
      })),
      onselect: (value) => this.setPresentation(/** @type {any} */ (value))
    };
  }

  /** @returns {Record<'expanded'|'compact'|'collapsed', string>} */
  _presentationLabels() {
    return {
      expanded: this._message('appSidebar.presentationExpanded', 'Both menus expanded'),
      compact: this._message('appSidebar.presentationCompact', 'Module menu collapsed'),
      collapsed: this._message('appSidebar.presentationCollapsed', 'Both menus collapsed')
    };
  }

  /** Arrow keys move through the presentations and choose as they go, as in any radio group. @param {KeyboardEvent} event @returns {void} */
  _onPresentationKeydown(event) {
    const options = /** @type {HTMLElement[]} */ ([...(this._presentationGroup?.querySelectorAll('.zx-app-sidebar__presentation-option') ?? [])]);
    const index = options.indexOf(/** @type {HTMLElement} */ (event.target));
    if (index < 0 || event.altKey || event.ctrlKey || event.metaKey) return;
    let next;
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') next = options[(index + 1) % options.length];
    else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') next = options[(index - 1 + options.length) % options.length];
    else if (event.key === 'Home') next = options[0];
    else if (event.key === 'End') next = options.at(-1);
    else return;
    event.preventDefault();
    const name = next.dataset.presentation;
    next.focus();
    this.setPresentation(/** @type {any} */ (name));
    // A change across collapsed re-renders the strip: focus goes to the new switch's choice.
    const replacement = this._presentationGroup?.querySelector(`.zx-app-sidebar__presentation-option[data-presentation="${name}"]`);
    if (replacement instanceof HTMLElement && replacement !== document.activeElement) replacement.focus();
  }

  /** Checks the current presentation's option and makes it the group's one Tab stop. @returns {void} */
  _syncPresentationSwitch() {
    const group = this._presentationGroup;
    if (!group) return;
    const current = this.getPresentation();
    for (const option of /** @type {HTMLElement[]} */ ([...group.querySelectorAll('.zx-app-sidebar__presentation-option')])) {
      const checked = option.dataset.presentation === current;
      option.setAttribute('aria-checked', String(checked));
      option.tabIndex = checked ? 0 : -1;
    }
    if (!group.querySelector('[aria-checked="true"]')) {
      const first = /** @type {HTMLElement|null} */ (group.querySelector('.zx-app-sidebar__presentation-option'));
      if (first) first.tabIndex = 0;
    }
  }

  /** @returns {Array<'expanded'|'compact'|'collapsed'>} The presentations the switch offers, widest first. */
  _presentationCycle() {
    const requested = Array.isArray(this.options.presentations) ? this.options.presentations : PRESENTATIONS;
    // A strip that never names its modules has no 'expanded' apart from 'compact', and one that
    // always names them under the tiles no 'compact' apart from 'expanded': offer only the one.
    const same = this._moduleLabels === 'hidden' ? 'expanded' : this._moduleLabels === 'below' ? 'compact' : null;
    const cycle = [...new Set(requested)].filter((name) => PRESENTATIONS.includes(name)
      && (name !== 'compact' || this._modules) && name !== same);
    return cycle.length >= 2 ? cycle : ['expanded', 'collapsed'];
  }

  /** @returns {'expanded'|'compact'|'collapsed'} */
  _nextPresentation() {
    const cycle = this._presentationCycle();
    const index = cycle.indexOf(this.getPresentation());
    return cycle[(index + 1) % cycle.length];
  }

  /**
   * What the strip prints for the current state: `'auto'` names the modules beside their tiles
   * while expanded and leaves the icons alone while collapsed.
   * @returns {'hidden'|'below'|'beside'}
   */
  _stripLabels() {
    const labels = this._moduleLabels;
    if (labels === 'below') return 'below';
    if (this.isCollapsed() || this._compact) return 'hidden';
    return labels === 'hidden' ? 'hidden' : 'beside';
  }

  /** @returns {AppSidebarModule[]} The modules, read through any sections that group them. */
  _moduleList() {
    return /** @type {AppSidebarModule[]} */ (liftSections(this._items));
  }

  /** @param {string} panelId @returns {HTMLElement} */
  _renderPanel(panelId) {
    const titleId = uid('zx-app-sidebar-module');
    const title = h('div', { class: 'zx-app-sidebar__panel-title', id: titleId });
    const lead = h('div', { class: 'zx-app-sidebar__panel-lead' });
    const list = h('ul', { class: 'zx-app-sidebar__list' });
    const nav = h('nav', { class: 'zx-app-sidebar__nav', ariaLabelledby: titleId }, list);
    const content = h('div', { class: 'zx-app-sidebar__panel-content' });
    const footer = h('footer', { class: 'zx-app-sidebar__footer' });
    appendSlot(footer, this.options.footer);
    footer.hidden = !footer.hasChildNodes();
    const panelFooter = h('div', { class: 'zx-app-sidebar__panel-footer' });
    const panel = h('div', { class: 'zx-app-sidebar__panel', id: panelId },
      h('header', { class: 'zx-app-sidebar__header' },
        h('div', { class: 'zx-app-sidebar__header-content' }, title)),
      h('div', { class: 'zx-app-sidebar__panel-body' }, lead, nav, content),
      panelFooter, footer);
    Object.assign(this.refs, {
      expanded: panel, list,
      panelTitle: title, panelLead: lead, panelContent: content, panelNav: nav, panelFooter
    });
    this._listenTree(list);
    this._renderPanelContent();
    return panel;
  }

  /**
   * Brings the strip and the panel beside it to the module shown. Without one the panel is hidden,
   * and focus it held goes to the active module's tile.
   * @returns {void}
   */
  _syncPanel() {
    const strip = this._rail instanceof ModuleBar && !this.isCollapsed() ? this._rail : null;
    strip?.setExpanded(this._shownId);
    if (!this.refs.list) return;
    const held = this._shownId === null && this.refs.expanded?.contains(document.activeElement);
    this._renderPanelContent();
    if (held) this._focusTile(moduleOf(this._moduleList(), this._active)?.id);
  }

  /** Moves focus to a module's tile on the strip. @param {string|number|null|undefined} id @returns {boolean} Whether there is one. */
  _focusTile(id) {
    const tile = this._rail instanceof ModuleBar ? this._rail._tiles().find((control) =>
      control.getAttribute('data-app-nav-value-id') === String(id)) : null;
    tile?.focus();
    return Boolean(tile);
  }

  /** Puts the shown module's title, header, menu, content, and footer into the panel. @returns {void} */
  _renderPanelContent() {
    const module = this._shownModule();
    const { expanded, panelTitle, panelLead, panelContent, panelNav, panelFooter } = this.refs;
    if (!panelTitle) return;
    if (expanded) expanded.hidden = module === null;
    panelTitle.textContent = module?.label ?? '';
    // Slot nodes already in place stay put, so a menu refresh never takes focus out of them.
    placeSlots(panelLead, [this.options.header, module?.header]);
    placeSlots(panelContent, [module?.content]);
    placeSlots(panelFooter, [module?.footer]);
    /** @type {HTMLElement} */ (panelNav).hidden = !(module?.children?.length);
    this._renderTree();
  }

  /**
   * Shows a module's panel. Returns false when there is no such panel module or a listener
   * prevented the switch.
   * @param {string|number} id Module id.
   * @param {{silent?: boolean}} [options={}]
   * @returns {boolean}
   */
  _showModule(id, { silent = false } = {}) {
    if (!this._modules) return false;
    const module = this._moduleList().find((item) => String(item.id) === String(id));
    if (!module || !isPanelModule(module) || module.disabled) return false;
    if (String(module.id) === String(this._shownId)) return true;
    const previous = this._shownId;
    if (!silent && this.emit('modulechange', { item: module, id: module.id, previous }).defaultPrevented) return false;
    this._shownId = module.id;
    this._syncPanel();
    if (this.refs.list) {
      // Only the panel that just changed animates; a re-render for any other reason does not, and
      // a panel that was not there comes in as a whole.
      const body = this.refs.expanded?.querySelector('.zx-app-sidebar__panel-body');
      if (body instanceof HTMLElement) delete body.dataset.moduleMotion;
      if (body instanceof HTMLElement && previous !== null) {
        void body.offsetWidth;
        body.dataset.moduleMotion = 'enter';
      }
    }
    return true;
  }

  /** @param {CustomEvent<AppNavSelectDetail>} event @param {boolean} expanded @returns {void} */
  _onModuleSelect(event, expanded) {
    const module = this._moduleList().find((item) => String(item.id) === String(event.detail.id));
    if (module && isPanelModule(module)) {
      // A module with a panel is not a destination: choosing it shows the panel.
      event.preventDefault();
      const shown = this._showModule(module.id);
      if (shown && !expanded && this._orientation === 'vertical') {
        this.expand();
        visibleTreeControls(this.refs.list)[0]?.focus();
      }
      return;
    }
    const selected = this.emit('select', event.detail);
    if (selected.defaultPrevented) event.preventDefault();
  }

  /** The arrow toward the panel shows a module's menu and moves into it. @param {KeyboardEvent} event @returns {void} */
  _onStripKeydown(event) {
    const into = this._side === 'right' ? 'ArrowLeft' : 'ArrowRight';
    if (event.key !== into || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const control = /** @type {Element} */ (event.target).closest?.('.zx-module-bar__item[data-app-nav-value-id]');
    if (!control) return;
    const module = this._moduleList().find((item) => String(item.id) === control.getAttribute('data-app-nav-value-id'));
    if (!module || !isPanelModule(module) || !this._showModule(module.id)) return;
    event.preventDefault();
    const target = visibleTreeControls(this.refs.list)[0]
      ?? this.refs.expanded?.querySelector('.zx-app-sidebar__panel-body :is(a[href], button, input, select, textarea, [tabindex="0"])');
    if (target instanceof HTMLElement) target.focus();
  }

  /** @returns {AppSidebarModule|null} */
  _shownModule() {
    return this._moduleList().find((item) => String(item.id) === String(this._shownId)) ?? null;
  }

  /**
   * The module whose panel to start with: `preferred`, else the one holding the active route — none
   * when that is a destination — else the first that has a panel.
   * @param {string|number|null|undefined} preferred
   * @returns {string|number|null}
   */
  _resolveShown(preferred) {
    const panel = (id) => {
      if (id == null) return null;
      const module = this._moduleList().find((item) => String(item.id) === String(id));
      return module && isPanelModule(module) ? module : null;
    };
    const wanted = panel(preferred);
    if (wanted) return wanted.id;
    const owner = moduleOf(this._moduleList(), this._active);
    if (owner) return isPanelModule(owner) ? owner.id : null;
    return this._moduleList().find(isPanelModule)?.id ?? null;
  }

  /** @returns {AppNavItem[]} The items the tree draws: the shown module's menu in the modules layout. */
  _treeItems() {
    if (!this._modules) return this._items;
    return this._shownModule()?.children ?? [];
  }

  /**
   * Keeps a minimized rail's counts readable and audible.
   *
   * A rail destination is icon-only, so its accessible name is the label alone and the badge the
   * expanded tree showed as text is announced by nothing. Here the figure is folded back into the
   * name, and `data-zx-badge` tells the stylesheet whether the count still fits the target or has
   * to be drawn as a dot. Presentation only: no item, option, event, or listener is touched.
   * @returns {void}
   */
  _decorateRail() {
    const rail = this.refs.rail;
    if (!rail) return;
    for (const control of rail.querySelectorAll('.zx-app-rail__item[data-app-nav-value-id]')) {
      const badge = control.querySelector(':scope > .zx-app-rail__item-badge');
      if (!badge) continue;
      const item = findItem(this._items, control.getAttribute('data-app-nav-value-id'));
      if (!item || item.badge == null) continue;
      const count = String(item.badge);
      badge.dataset.zxBadge = count.length > 2 ? 'dot' : 'count';
      const name = appNavName(item, control.querySelector(':scope > .zx-app-rail__item-icon > .zx-agent-avatar'));
      control.setAttribute('aria-label', this._message('appSidebar.itemBadge', '%1 (%2)', name, count));
    }
  }

  /** @param {EventTarget} target @param {string} type @param {EventListener} listener @returns {void} */
  _listenMode(target, type, listener) {
    this.listen(target, type, listener, { signal: this._modeAbort.signal });
  }

  /** @returns {void} */
  _renderTree() {
    if (!this.refs.list) return;
    const active = /** @type {Element|null} */ (document.activeElement);
    const inside = Boolean(active && this.refs.list.contains(active));
    // Focus on a section's search button, where the navigation search hands it back, comes back to
    // that button; focus on a row's action comes back to the row's own control.
    const search = inside ? active?.closest('[data-app-nav-search]')?.getAttribute('data-app-nav-search') ?? null : null;
    // Focus on a folder's own toggle comes back to that toggle.
    const toggle = inside ? active?.closest('[data-app-nav-toggle]')?.getAttribute('data-app-nav-toggle') ?? null : null;
    // Focus on a section's heading button comes back to that button.
    const section = inside ? active?.closest('[data-app-nav-section]')?.getAttribute('data-app-nav-section') ?? null : null;
    const owner = inside ? active?.closest('[data-app-nav-id], [data-app-nav-section]')
      ?? rowControl(active?.closest('.zx-app-sidebar__row') ?? null) : null;
    const focused = search === null && section === null && toggle === null
      ? owner?.getAttribute('data-app-nav-id') ?? null : null;
    // A row that is gone hands focus to the one that takes its place, or to the last; a heading that
    // is gone — its section left, or no longer folds — to the top of the menu.
    const place = section !== null ? 0
      : Math.max(0, visibleTreeControls(this.refs.list).findIndex((control) => control === owner));
    this._dropRowActions({ menu: this._rowMenuList !== this.refs.list });
    this.refs.list.replaceChildren(...this._treeItems().map((item) => this._treeRow(item, 1)));
    if (this._strips.size > 0 && !this._rowMenu) {
      this._rowMenuList = this.refs.list;
      this._rowMenu = rowActionMenu(this.refs.list, '.zx-app-sidebar__line', (line) => {
        const id = rowControl(line.parentElement)?.getAttribute('data-app-nav-id') ?? null;
        const strip = id === null ? null : this._strips.get(id);
        const item = strip ? findItem(this._items, id) : null;
        return strip && item ? { actions: strip.actions, subject: item } : null;
      });
    }
    this._syncActive();
    if (this._dropId !== null) this._markDrop(this._dropId);
    /** @type {HTMLElement|null} */
    let held;
    if (focused !== null) held = controlFor(this.refs.list, 'data-app-nav-id', focused);
    else if (toggle !== null) {
      held = controlFor(this.refs.list, 'data-app-nav-toggle', toggle)
        ?? controlFor(this.refs.list, 'data-app-nav-id', toggle);
    } else if (search !== null) held = searchButton(this.refs.list, search);
    else if (section !== null) held = sectionToggle(this.refs.list, section);
    else return;
    const controls = visibleTreeControls(this.refs.list);
    // A control that is there but hidden hands focus to what hides it: a folder, or a section's heading.
    (visibleTreeControl(held) ?? controls[Math.min(place, controls.length - 1)])?.focus();
  }

  /** @param {AppNavItem} item @param {number} level @returns {HTMLElement} */
  _treeRow(item, level) {
    if (item.section) return this._sectionRow(item, level);
    const children = item.children ?? [];
    const hasChildren = children.length > 0;
    const key = String(item.id);
    const expanded = hasChildren && this._expanded.has(key);
    const childId = hasChildren ? uid('zx-app-sidebar-branch') : null;
    const visual = appNavIcon(item, this.options.renderIcon, {
      orientation: this._orientation,
      collapsed: false,
      side: this._side,
      level,
      location: level === 1 ? 'root' : 'inline'
    });
    const leads = isFolderDestination(item);
    const control = navControl(item, hasChildren && !leads, expanded, leads ? null : childId, visual);
    const toggle = leads ? this._folderToggle(item, expanded, childId) : null;
    const strip = this._renderRowActions(item);
    const row = h('li', {
      class: 'zx-app-sidebar__row',
      dataset: { level }
    }, strip || toggle ? controlLine(control, toggle, strip?.element ?? null) : control);
    if (hasChildren) {
      row.append(h('ul', {
        class: 'zx-app-sidebar__sublist',
        id: childId,
        hidden: !expanded
      }, children.map((child) => this._treeRow(child, level + 1))));
    }
    return row;
  }

  /**
   * The button that opens and closes a folder whose own control goes somewhere. The tree's click and
   * key handlers run it (`data-app-nav-toggle`), so a redraw adds no listener.
   * @param {AppNavItem} item Folder.
   * @param {boolean} expanded Whether it is open.
   * @param {string|null} controls The id of its list.
   * @returns {HTMLElement}
   */
  _folderToggle(item, expanded, controls) {
    return /** @type {HTMLElement} */ (h('button', {
      type: 'button',
      class: 'zx-app-sidebar__toggle',
      ariaLabel: this._message('appRail.subNavigation', '%1 sub-navigation', item.label),
      ariaExpanded: String(expanded),
      ariaControls: controls,
      disabled: Boolean(item.disabled),
      dataset: { appNavToggle: String(item.id) }
    }, icon(expanded ? 'chevron-down' : 'chevron-right', { size: ICON_SIZE.chevron })));
  }

  /**
   * A section: a heading over rows that stay at its own level. It names its list, so a screen
   * reader hears "Records, list, 3 items" rather than a heading floating above unrelated rows. A
   * collapsible section's heading is a disclosure button over that list; the tree's click and key
   * handlers run it (`data-app-nav-section`), so a redraw adds no listener.
   * @param {AppNavItem} item Section.
   * @param {number} level Level its rows take.
   * @returns {HTMLElement}
   */
  _sectionRow(item, level) {
    const labelId = uid('zx-app-sidebar-section');
    const collapsible = isCollapsibleSection(item);
    const closed = collapsible && this._closedSections.has(String(item.id));
    const listId = collapsible ? uid('zx-app-sidebar-section-list') : null;
    const label = h('span', { class: 'zx-app-sidebar__section-label', id: labelId }, item.label);
    const header = h('div', { class: 'zx-app-sidebar__section-header' }, collapsible
      ? h('button', {
        type: 'button',
        class: 'zx-app-sidebar__section-toggle',
        ariaExpanded: String(!closed),
        ariaControls: listId,
        dataset: { appNavSection: String(item.id) }
      }, label, h('span', { class: 'zx-app-sidebar__section-disclosure', ariaHidden: 'true' },
        icon(closed ? 'chevron-right' : 'chevron-down', { size: ICON_SIZE.chevron })))
      : label);
    if (item.actions || item.search) {
      const actions = h('span', { class: 'zx-app-sidebar__section-actions' });
      // The search comes first: application actions keep the trailing edge.
      if (item.search) actions.append(this._searchButton(item));
      appendSlot(actions, item.actions);
      header.append(actions);
    }
    return h('li', { class: 'zx-app-sidebar__section' }, header,
      h('ul', { class: 'zx-app-sidebar__section-list', id: listId, ariaLabelledby: labelId, hidden: closed },
        (item.children ?? []).map((child) => this._treeRow(child, level))));
  }

  /**
   * A section's navigation search button. The tree's click handler opens the search
   * (`data-app-nav-search`), so a redraw adds no listener.
   * @param {AppNavItem} item Section.
   * @returns {HTMLButtonElement}
   */
  _searchButton(item) {
    const config = typeof item.search === 'object' && item.search ? item.search : {};
    const label = String(config.label ?? this._message('appSidebar.searchSection', 'Search %1', item.label));
    return /** @type {HTMLButtonElement} */ (h('button', {
      type: 'button',
      class: 'zx-app-sidebar__action zx-app-sidebar__section-search',
      ariaLabel: label,
      title: label,
      dataset: { appNavSearch: String(item.id) }
    }, icon('search')));
  }

  /**
   * Builds a destination's action strip, when it lists actions.
   * @param {AppNavItem} item Destination.
   * @returns {import('../../internal/row-actions.js').RowActionStrip|null}
   */
  _renderRowActions(item) {
    const entries = Array.isArray(item.actions) ? item.actions
      : item.actions && typeof item.actions === 'object' && 'nodeType' in item.actions ? [item.actions] : [];
    if (entries.length === 0) return null;
    const strip = renderRowActions(entries, {
      block: 'app-sidebar',
      name: item.label,
      moreLabel: String(this.options.moreLabel ?? this.msg('appSidebar.more')),
      run: (action) => action.onSelect(item)
    });
    if (strip) this._strips.set(String(item.id), strip);
    return strip;
  }

  /**
   * Makes the actions of the row holding focus Tab stops, and every other row's not.
   * @param {EventTarget|null} target What took focus.
   * @returns {void}
   */
  _syncActionStops(target) {
    const line = /** @type {Element|null} */ (target)?.closest?.('.zx-app-sidebar__line') ?? null;
    for (const strip of this._strips.values()) {
      setRowActionsTabbable(strip.element, Boolean(line?.contains(strip.element)));
    }
  }

  /**
   * Destroys the destinations' action strips, and with `menu` the row menu bound to the list.
   * @param {{menu?: boolean}} [options={}]
   * @returns {void}
   */
  _dropRowActions({ menu = false } = {}) {
    for (const strip of this._strips?.values() ?? []) strip.destroy();
    this._strips?.clear();
    if (menu) {
      this._rowMenu?.destroy();
      this._rowMenu = null;
      this._rowMenuList = null;
    }
  }

  /** @param {Event} event @returns {void} */
  _onTreeClick(event) {
    const searchControl = /** @type {HTMLElement|null} */ (/** @type {Element|null} */ (event.target)
      ?.closest?.('[data-app-nav-search]') ?? null);
    if (searchControl && this.refs.list.contains(searchControl)) {
      this.openSearch(searchControl.dataset.appNavSearch ?? null);
      return;
    }
    const sectionControl = /** @type {HTMLElement|null} */ (/** @type {Element|null} */ (event.target)
      ?.closest?.('[data-app-nav-section]') ?? null);
    if (sectionControl && this.refs.list.contains(sectionControl)) {
      this.toggleSection(sectionControl.dataset.appNavSection ?? '');
      return;
    }
    const folderToggle = /** @type {HTMLElement|null} */ (/** @type {Element|null} */ (event.target)
      ?.closest?.('[data-app-nav-toggle]') ?? null);
    if (folderToggle && this.refs.list.contains(folderToggle)) {
      this.toggleBranch(folderToggle.dataset.appNavToggle ?? '');
      return;
    }
    const actionControl = /** @type {HTMLElement|null} */ (/** @type {Element|null} */ (event.target)
      ?.closest?.('.zx-app-sidebar__actions [data-row-action]') ?? null);
    if (actionControl && this.refs.list.contains(actionControl)) {
      const id = rowControl(actionControl.closest('.zx-app-sidebar__row'))?.getAttribute('data-app-nav-id') ?? null;
      const action = id === null ? null : this._strips.get(id)?.actions[Number(actionControl.dataset.rowAction)];
      const item = action ? findItem(this._items, id) : null;
      if (action && item && !action.disabled) action.onSelect(item);
      return;
    }
    const control = /** @type {Element|null} */ (event.target)?.closest?.('[data-app-nav-id]');
    if (!control || !this.refs.list.contains(control)) return;
    const item = findItem(this._items, control.getAttribute('data-app-nav-id'));
    if (!item || item.disabled) {
      event.preventDefault();
      return;
    }
    if (isNavDestination(item)) this._select(item, event);
    else this.toggleBranch(item.id);
  }

  /** @param {KeyboardEvent} event @returns {void} */
  _onTreeKeydown(event) {
    const toggle = /** @type {Element|null} */ (event.target)?.closest?.('[data-app-nav-toggle]');
    // On a folder's own toggle the arrows act as on its row.
    const current = toggle ? rowControl(toggle.closest('.zx-app-sidebar__row'))
      : /** @type {Element|null} */ (event.target)?.closest?.('[data-app-nav-id], [data-app-nav-section]');
    if (!(current instanceof HTMLElement)) return;
    const sectionId = current.getAttribute('data-app-nav-section');
    const item = sectionId === null ? findItem(this._items, current.getAttribute('data-app-nav-id')) : null;
    const controls = visibleTreeControls(this.refs.list);
    const index = controls.indexOf(current);
    // A section's heading: the arrows open and close it, and the open one's lead into its rows.
    if (sectionId !== null && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) {
      const open = current.getAttribute('aria-expanded') === 'true';
      if (event.key === 'ArrowRight' && open) {
        event.preventDefault();
        visibleTreeControls(current.closest('.zx-app-sidebar__section')
          ?.querySelector(':scope > .zx-app-sidebar__section-list'))[0]?.focus();
        return;
      }
      if ((event.key === 'ArrowLeft') === open) {
        event.preventDefault();
        this.toggleSection(sectionId);
        return;
      }
    }
    if (event.key === 'ArrowRight' && item?.children?.length) {
      event.preventDefault();
      if (item.disabled) return;
      if (!this._expanded.has(String(item.id))) this.toggleBranch(item.id);
      else visibleTreeControls(current.closest('.zx-app-sidebar__row')?.querySelector(':scope > .zx-app-sidebar__sublist'))[0]?.focus();
      return;
    }
    if (event.key === 'ArrowLeft') {
      if (item?.children?.length && this._expanded.has(String(item.id))) {
        event.preventDefault();
        this.toggleBranch(item.id);
        return;
      }
      const parentList = current.closest('.zx-app-sidebar__sublist');
      const parentControl = rowControl(parentList?.parentElement ?? null);
      if (parentControl instanceof HTMLElement) {
        event.preventDefault();
        parentControl.focus();
        return;
      }
      // A top-level row of a module's menu: back out to that module's tile on the strip.
      if (this._modules && this._side === 'left' && this._rail instanceof ModuleBar) {
        if (this._focusTile(this._shownId)) event.preventDefault();
      }
      return;
    }
    let nextIndex;
    if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = controls.length - 1;
    else if (event.key === 'ArrowDown') nextIndex = Math.min(controls.length - 1, index + 1);
    else if (event.key === 'ArrowUp') nextIndex = Math.max(0, index - 1);
    else return;
    event.preventDefault();
    controls[nextIndex]?.focus();
  }

  /** @param {AppNavItem} item @param {Event} event @returns {void} */
  _select(item, event) {
    if (item.disabled) {
      event.preventDefault();
      return;
    }
    const selected = this.emit('select', {
      item,
      id: item.id,
      value: item.value ?? item.id,
      href: item.href ?? null,
      event
    });
    if (selected.defaultPrevented) event.preventDefault();
    else if (!item.href) {
      event.preventDefault();
      item.invoke?.(event);
    }
  }

  /** @returns {void} */
  _syncActive() {
    if (!this.refs.list) return;
    const activeId = this._active == null ? null : String(this._active);
    for (const control of this.refs.list.querySelectorAll('[data-app-nav-id]')) {
      const item = findItem(this._items, control.getAttribute('data-app-nav-id'));
      const direct = activeId !== null && control.getAttribute('data-app-nav-id') === activeId;
      const descendant = activeId !== null && item
        ? containsItemId(item.children ?? [], activeId) : false;
      if (direct) control.setAttribute('aria-current', 'page');
      else control.removeAttribute('aria-current');
      if (descendant) control.dataset.activeDescendant = 'true';
      else delete control.dataset.activeDescendant;
    }
    // A closed section over the active route says so, as a closed folder does.
    for (const toggle of /** @type {NodeListOf<HTMLElement>} */ (this.refs.list.querySelectorAll('[data-app-nav-section]'))) {
      const item = activeId === null ? null : this._sections.get(toggle.getAttribute('data-app-nav-section') ?? '');
      if (item && containsItemId(item.children ?? [], activeId)) toggle.dataset.activeDescendant = 'true';
      else delete toggle.dataset.activeDescendant;
    }
  }

  /**
   * Flags the sublist a branch toggle just opened so the stylesheet can animate that one branch.
   *
   * `_renderTree()` rebuilds every row on every toggle, so a transition declared on the sublist
   * alone would replay on branches that never moved. The attribute is written after the rebuild
   * and disappears with the element on the next one, which is why it needs no teardown.
   * @param {string} key Branch id as a string.
   * @returns {void}
   */
  _markBranchMotion(key) {
    if (!this.refs.list) return;
    const control = controlFor(this.refs.list, 'data-app-nav-id', key);
    const sublist = control?.closest('.zx-app-sidebar__row')?.querySelector(':scope > .zx-app-sidebar__sublist');
    if (sublist instanceof HTMLElement) sublist.dataset.branchMotion = 'expand';
  }

  /**
   * Flags the list a section just opened, as `_markBranchMotion()` does for a folder's.
   * @param {string} key Section id as a string.
   * @returns {void}
   */
  _markSectionMotion(key) {
    const list = sectionToggle(this.refs.list, key)?.closest('.zx-app-sidebar__section')
      ?.querySelector(':scope > .zx-app-sidebar__section-list');
    if (list instanceof HTMLElement) list.dataset.branchMotion = 'expand';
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

  /** @returns {void} */
  _reconcileExpanded() {
    const branchIds = new Set();
    walkItems(this._items, (item) => {
      if (item.children?.length && !item.section) branchIds.add(String(item.id));
    });
    for (const id of this._expanded) if (!branchIds.has(id)) this._expanded.delete(id);
  }

  /**
   * Reads the sections that fold from the items, and keeps the closed ones to them. A section seen
   * for the first time takes its `collapsed`; one already known keeps the state it was left in.
   * In the modules layout the sections that head modules on the strip are not among them: only a
   * menu's sections fold.
   * @returns {void}
   */
  _reconcileSections() {
    /** @type {Map<string, AppNavItem>} */
    const sections = new Map();
    /** @param {AppNavItem[]} items @param {boolean} strip Whether these are the strip's modules. */
    const read = (items, strip) => {
      for (const item of items) {
        if (!item.section) {
          read(item.children ?? [], false);
          continue;
        }
        const key = String(item.id);
        if (!strip && isCollapsibleSection(item) && !sections.has(key)) {
          sections.set(key, item);
          if (!this._sections.has(key) && item.collapsed === true) this._closedSections.add(key);
        }
        // A section's rows stay at its own level, so the modules under a heading are still the strip's.
        read(item.children ?? [], strip);
      }
    };
    read(this._items, Boolean(this._modules));
    for (const key of this._closedSections) if (!sections.has(key)) this._closedSections.delete(key);
    this._sections = sections;
  }
}

/**
 * The pictogram of a presentation: a small window with its navigation drawn in it — the module
 * strip, wide when it is named, and the side menu when it shows. Built from boxes in the text
 * colour, so it follows the theme and forced colours and needs no icon set. Decorative.
 * @param {'expanded'|'compact'|'collapsed'} presentation
 * @returns {HTMLElement}
 */
export function presentationGlyph(presentation) {
  return /** @type {HTMLElement} */ (h('span', {
    class: 'zx-app-sidebar__presentation-glyph',
    ariaHidden: 'true',
    dataset: { presentation }
  }, h('span', { class: 'zx-app-sidebar__presentation-strip' }),
  h('span', { class: 'zx-app-sidebar__presentation-panel' })));
}

/**
 * Whether a module shows a panel — a menu, a header, or content of its own — rather than being a
 * destination itself.
 * @param {AppSidebarModule} module Top-level item.
 * @returns {boolean}
 */
function isPanelModule(module) {
  return Boolean(module.children?.length || module.header || module.content);
}

/** @param {AppNavItem} item @param {boolean} disclosure @param {boolean} expanded @param {string|null} controls @param {Node|null} visual @returns {HTMLElement} */
function navControl(item, disclosure, expanded, controls, visual) {
  const tag = item.href && !disclosure ? 'a' : 'button';
  return /** @type {HTMLElement} */ (h(tag, {
    class: 'zx-app-sidebar__item',
    type: tag === 'button' ? 'button' : null,
    href: tag === 'a' ? item.href : null,
    target: tag === 'a' ? item.target ?? null : null,
    ariaLabel: appNavAgentWord(visual) ? appNavName(item, visual, true) : null,
    ariaDisabled: item.disabled ? 'true' : null,
    ariaExpanded: disclosure ? String(expanded) : null,
    ariaControls: controls,
    ariaPressed: pressedState(item),
    dataset: { appNavId: String(item.id) }
  },
  visual ? h('span', { class: 'zx-app-sidebar__item-icon', ariaHidden: 'true' }, visual) : null,
  h('span', { class: 'zx-app-sidebar__item-label' }, item.label),
  item.badge != null ? h('span', { class: 'zx-app-sidebar__item-badge' }, String(item.badge)) : null,
  disclosure ? h('span', { class: 'zx-app-sidebar__item-disclosure', ariaHidden: 'true' },
    icon(expanded ? 'chevron-down' : 'chevron-right', { size: ICON_SIZE.chevron })) : null));
}

/**
 * A row's own control: the row's first child, or the first child of its action line.
 * @param {Element|null|undefined} row `li.zx-app-sidebar__row`.
 * @returns {HTMLElement|null}
 */
function rowControl(row) {
  return /** @type {HTMLElement|null} */ (row?.querySelector(
    ':scope > [data-app-nav-id], :scope > .zx-app-sidebar__line > [data-app-nav-id]') ?? null);
}

/**
 * A row with more than its control: the control, the toggle of a folder that is somewhere to go, and
 * the action strip on one line. With a strip the line is the reveal host — the row's sub-list sits
 * outside it, so pointing at a child never shows the parent's actions. The line tells the stylesheet
 * how many actions to keep room for.
 * @param {HTMLElement} control Destination control.
 * @param {HTMLElement|null} toggle The folder's toggle.
 * @param {HTMLElement|null} strip Action strip.
 * @returns {HTMLElement}
 */
function controlLine(control, toggle, strip) {
  return /** @type {HTMLElement} */ (h('div', {
    class: 'zx-app-sidebar__line',
    'data-zx-reveal-host': strip ? '' : null,
    style: { '--zx-app-sidebar-actions': String(strip?.childElementCount ?? 0) }
  }, control, toggle, strip));
}

/** A folder's or a section's list while it is closed. */
const HIDDEN_LIST = '.zx-app-sidebar__sublist[hidden], .zx-app-sidebar__section-list[hidden]';

/**
 * Whether a section's heading opens and closes it: `collapsible`, with rows to fold.
 * @param {AppNavItem} item Navigation item.
 * @returns {boolean}
 */
function isCollapsibleSection(item) {
  return item.section === true && item.collapsible === true && (item.children?.length ?? 0) > 0;
}

/**
 * The control that carries an id in one of the tree's attributes.
 * @param {Element|null|undefined} root The tree, or the sidebar.
 * @param {string} attribute `data-app-nav-id`, `data-app-nav-toggle`, `data-app-nav-section` or `data-app-nav-search`.
 * @param {string} id Item id as a string.
 * @returns {HTMLElement|null}
 */
function controlFor(root, attribute, id) {
  return /** @type {HTMLElement|null} */ ([...(root?.querySelectorAll(`[${attribute}]`) ?? [])]
    .find((control) => control.getAttribute(attribute) === id) ?? null);
}

/**
 * A collapsible section's heading button.
 * @param {Element|null|undefined} root The tree.
 * @param {string} id Section id as a string.
 * @returns {HTMLElement|null}
 */
function sectionToggle(root, id) {
  return controlFor(root, 'data-app-nav-section', id);
}

/**
 * A section's navigation search button.
 * @param {Element|null|undefined} root The tree, or the sidebar.
 * @param {string} id Section id as a string.
 * @returns {HTMLElement|null}
 */
function searchButton(root, id) {
  return controlFor(root, 'data-app-nav-search', id);
}

/**
 * The controls the arrow keys move through: the rows, and the collapsible sections' headings.
 * @param {Element|null|undefined} root
 * @returns {HTMLElement[]}
 */
function visibleTreeControls(root) {
  if (!root) return [];
  return /** @type {HTMLElement[]} */ ([...root.querySelectorAll('[data-app-nav-id], [data-app-nav-section]')]
    .filter((control) => !control.closest(HIDDEN_LIST)));
}

/**
 * Returns a control, or its nearest owning disclosure — a folder's row, a section's heading —
 * when it is inside a closed one.
 * @param {Element|null} control
 * @returns {HTMLElement|null}
 */
function visibleTreeControl(control) {
  let candidate = /** @type {HTMLElement|null} */ (control);
  while (candidate) {
    const hiddenList = candidate.closest(HIDDEN_LIST);
    if (!hiddenList) return candidate;
    candidate = hiddenList.matches('.zx-app-sidebar__section-list')
      ? hiddenList.parentElement?.querySelector(':scope > .zx-app-sidebar__section-header > [data-app-nav-section]') ?? null
      : rowControl(hiddenList.parentElement);
  }
  return null;
}

/** @param {AppNavItem[]} items @param {string|number|null} id @returns {AppNavItem|null} */
function findItem(items, id) {
  for (const item of items) {
    if (String(item.id) === String(id)) return item;
    const child = findItem(item.children ?? [], id);
    if (child) return child;
  }
  return null;
}

/**
 * The items above one, outermost first; null when it is not in the tree.
 * @param {AppNavItem[]} items
 * @param {string|number} id
 * @returns {AppNavItem[]|null}
 */
function ancestorsOf(items, id) {
  for (const item of items) {
    if (String(item.id) === String(id)) return [];
    const below = ancestorsOf(item.children ?? [], id);
    if (below) return [item, ...below];
  }
  return null;
}

/** @param {AppNavItem[]} items @param {(item: AppNavItem) => void} visit @returns {void} */
function walkItems(items, visit) {
  for (const item of items) {
    visit(item);
    walkItems(item.children ?? [], visit);
  }
}

/** @param {AppNavItem[]} items @param {string} id @returns {boolean} */
function containsItemId(items, id) {
  return items.some((item) => String(item.id) === id || containsItemId(item.children ?? [], id));
}

/** @param {Element} target @param {unknown} content @returns {void} */
function appendSlot(target, content) {
  if (content == null) return;
  if (typeof content === 'string' || typeof content === 'number') {
    target.append(document.createTextNode(String(content)));
  } else if (typeof content === 'object' && typeof content.toElement === 'function') {
    const element = content.toElement();
    if (element) target.append(element);
  } else if (typeof content === 'object' && typeof content.nodeType === 'number') target.append(content);
}

/**
 * Fills a slot region with its contents unless exactly those nodes are already there, and hides
 * the region while it is empty.
 * @param {HTMLElement} target Slot region.
 * @param {unknown[]} contents Slot values, as `appendSlot()` takes them.
 * @returns {void}
 */
function placeSlots(target, contents) {
  const staging = document.createDocumentFragment();
  const nodes = contents.flatMap((content) => {
    if (content == null) return [];
    if (typeof content === 'object' && typeof content.toElement === 'function') {
      const element = content.toElement();
      return element ? [element] : [];
    }
    if (typeof content === 'object' && typeof content.nodeType === 'number') return [content];
    appendSlot(staging, content);
    return [...staging.childNodes];
  });
  const current = [...target.childNodes];
  if (nodes.length !== current.length || nodes.some((node, index) => node !== current[index])) {
    target.replaceChildren(...nodes);
  }
  target.hidden = !target.hasChildNodes();
}

/** @param {'vertical'|'horizontal'} orientation @param {unknown} side @returns {'left'|'right'|'top'|'bottom'} */
function normalizeSide(orientation, side) {
  if (orientation === 'horizontal') return side === 'bottom' ? 'bottom' : 'top';
  return side === 'right' ? 'right' : 'left';
}

/** Fired when a destination/action is activated. @event AppSidebar#select @type {CustomEvent<AppNavSelectDetail>} */
/** Fired when something is dropped on a row that `droppable` accepted; `event` is the native drop. @event AppSidebar#itemdrop @type {CustomEvent<AppNavDropDetail>} */
/** Fired when an inline branch changes. @event AppSidebar#branchchange @type {CustomEvent<{item: AppNavItem|null, id: string|number|null, expanded: boolean|null, ids: Array<string|number>}>} */
/** Fired when a collapsible section opens or closes; `ids` are the closed sections. @event AppSidebar#sectionchange @type {CustomEvent<{item: AppNavItem|null, id: string|number|null, collapsed: boolean|null, ids: Array<string|number>}>} */
/**
 * Copies a navigation tree, leaving out the empty `children` lists normalization adds to leaves.
 * @param {AppNavItem[]} items Normalized items.
 * @returns {AppNavItem[]}
 */
function copyItems(items) {
  return items.map((item) => {
    const { children, ...rest } = item;
    return children?.length ? { ...rest, children: copyItems(children) } : rest;
  });
}

/** Fired when expanded/minimized presentation changes. @event AppSidebar#collapsechange @type {CustomEvent<{collapsed: boolean}>} */
/** Fired when a minimized flyout changes. @event AppSidebar#flyoutchange @type {CustomEvent<{item: AppNavItem, id: string|number, open: boolean}>} */
/** Fired when how much of the navigation shows changes. @event AppSidebar#presentationchange @type {CustomEvent<{presentation: 'expanded'|'compact'|'collapsed', previous: 'expanded'|'compact'|'collapsed'}>} */
/** Fired before the modules layout's panel switches to another module; preventable. @event AppSidebar#modulechange @type {CustomEvent<{item: AppNavItem, id: string|number, previous: string|number|null}>} */
