/*
 * A pictogram for every component page.
 *
 * Each one is a schematic of the component — the outline of a field, the bars where its text
 * goes, one part in the accent colour — drawn on a 48 × 36 grid in a single line weight, so a page
 * of them reads as one set. The components overview shows them on its cards and the landing page
 * lays all of them out as a table.
 *
 * A pictogram is written in a small shape notation rather than as SVG markup, which keeps ninety
 * of them readable in one file and makes "nothing but these shapes and these paints" a property of
 * the format. Shapes are separated by `;`, and each starts with a letter for the shape and a
 * letter for the paint:
 *
 *   r<paint> x y width height [radius]   rectangle
 *   c<paint> cx cy radius                circle
 *   l<paint> x1 y1 x2 y2                 line
 *   p<paint> <path data>                 path
 *   *<paint> cx cy                       five-pointed star, ten units across
 *
 * and the paints are:
 *
 *   f  frame     surface fill inside a line: a field, a panel, a card
 *   s  stroke    a line and nothing else
 *   d  dashed    the same line, dashed
 *   m  muted     a filled bar or dot standing for secondary text
 *   i  ink       the same, for primary text
 *   a  accent    filled in the accent colour: the part the component is about
 *   A  accent    an accent line, unfilled
 *   w  contrast  filled in the surface colour, for a mark on an accent or ink shape
 *   W  contrast  a line in the surface colour, for the same
 *
 * The colours come from `--glyph-*` custom properties (`site.css`), so the pictograms follow the
 * theme and a band with colours of its own can restate them.
 *
 * `tests/unit/component-glyphs.test.js` holds this file to the documentation's registry: every
 * component page has a pictogram, in the group and under the title its demo module declares.
 */

/** The grid every pictogram is drawn on. */
export const GLYPH_VIEW = Object.freeze({ width: 48, height: 36 });

/**
 * The component pages by group, in the order the documentation lists the groups.
 * @type {ReadonlyArray<readonly [string, ReadonlyArray<string>]>}
 */
export const COMPONENT_GROUPS = Object.freeze([
  ['Core', ['elements', 'tokens', 'icons', 'kernel', 'prose']],
  ['Helpers', ['helpers', 'kbd', 'truncate']],
  ['Inputs', ['badge', 'button', 'check-button', 'checklist', 'copy', 'date-range', 'date-picker',
    'datebox', 'number-field', 'rating', 'search', 'select', 'slider', 'tag-picker', 'timebox',
    'toggle']],
  ['Layout', ['account-menu', 'app-icon', 'app-sidebar', 'aurora', 'avatar', 'breadcrumb', 'card',
    'dock', 'empty-state', 'groupbox', 'launcher', 'layout', 'loading', 'module-bar',
    'navigation-bar', 'panel', 'skeleton', 'split-view', 'stepper', 'tabbox', 'toolbar',
    'workspace-switcher']],
  ['Data', ['activity-item', 'activity-list', 'calendar', 'card-view', 'chart', 'data-filter',
    'entity-ref', 'file-item', 'file-list', 'filter', 'filter-panel', 'finder', 'grid',
    'kanban-view', 'list-toolbar', 'pagination', 'sort-control', 'stat-tile', 'table',
    'table-view', 'tree', 'view-settings']],
  ['Overlays', ['context-menu', 'dialog', 'dropdown', 'menu-button', 'message', 'modal', 'sheet',
    'sheet-stack', 'tooltip']],
  ['Forms', ['code-editor', 'field-upload', 'form', 'form-widgets', 'multi-value-editor',
    'questionnaire', 'value-list']],
  ['Agents', ['agent-thread', 'agent-avatar', 'approval-card', 'block-view', 'composer',
    'prompt-starters', 'run-status', 'run-trace', 'source-list', 'surface']]
]);

/**
 * Every component page's title and pictogram, keyed by page id.
 * @type {Readonly<Record<string, readonly [title: string, shapes: string]>>}
 */
export const COMPONENT_GLYPHS = Object.freeze({
  /* Core */
  elements: ['Custom elements', 'ps M16 10l-8 8 8 8; ps M32 10l8 8-8 8; lA 27 8 21 28'],
  tokens: ['Design tokens', 'ca 10 13 5; ci 24 13 5; cm 38 13 5; rm 6 24 36 2 1; rm 6 29 22 2 1'],
  icons: ['Icons', 'cs 11 12 4; rs 20 8 8 8 2; pA M33 16l4-8 4 8z; rs 7 22 8 8 2; ca 24 26 4; cs 37 26 4'],
  kernel: ['Kernel', 'rf 6 6 36 24 4; ca 24 18 5; ls 24 6 24 13; ls 24 23 24 30; ls 6 18 19 18; ls 29 18 42 18'],
  prose: ['Prose', 'ri 8 7 20 3 1; rm 8 14 32 2 1; rm 8 19 32 2 1; rm 8 24 26 2 1; rm 8 29 30 2 1'],

  /* Helpers */
  helpers: ['Helper functions', 'ps M15 7c-4 0-4 3-4 5v3c0 2-1 3-3 3 2 0 3 1 3 3v3c0 2 0 5 4 5; '
    + 'ps M33 7c4 0 4 3 4 5v3c0 2 1 3 3 3-2 0-3 1-3 3v3c0 2 0 5-4 5; ca 19 18 1.6; ca 24 18 1.6; ca 29 18 1.6'],
  kbd: ['Kbd', 'rf 6 10 16 16 3; rf 26 10 16 16 3; ri 11 17 6 2 1; pA M31 19.5l3-3 3 3'],
  truncate: ['Truncate', 'ri 5 16.5 22 3 1; ca 32 18 1.6; ca 37 18 1.6; ca 42 18 1.6'],

  /* Inputs */
  badge: ['Badge', 'rA 10 12 28 12 6; ca 17 18 2; ra 22 17 11 2 1'],
  button: ['Button', 'ra 8 11 32 14 4; rw 16 17 16 2 1'],
  'check-button': ['CheckButton', 'rf 6 10 36 16 4; pA M12 18l3 3 5-6; rm 24 17 13 2 1'],
  checklist: ['Checklist', 'ra 7 6 6 6 1.5; rm 17 8 22 2 1; ra 7 15 6 6 1.5; rm 17 17 18 2 1; '
    + 'rs 7 24 6 6 1.5; rm 17 26 24 2 1'],
  copy: ['Copy', 'rs 17 5 18 20 3; rf 11 11 18 20 3; pA M15.5 21l3 3 5-6'],
  'date-range': ['Date range', 'rf 3 11 18 14 3; rf 27 11 18 14 3; ls 22.5 18 25.5 18; ra 7 17 10 2 1; ra 31 17 10 2 1'],
  'date-picker': ['Date/Time picker', 'rf 7 5 34 26 3; ls 7 12 41 12; cm 14 17.5 1.5; cm 21 17.5 1.5; '
    + 'cm 28 17.5 1.5; cm 35 17.5 1.5; cm 14 24.5 1.5; ca 21 24.5 3; cm 28 24.5 1.5; cm 35 24.5 1.5'],
  datebox: ['Datebox', 'rf 4 10 40 16 3; rm 9 17 16 2 1; rA 30 13.5 9 9 2; lA 30 17 39 17'],
  'number-field': ['Number field', 'rf 5 10 38 16 3; ri 10 17 10 2 1; ls 32 10 32 26; '
    + 'pA M35 16l2.5-2.5 2.5 2.5; ps M35 20l2.5 2.5 2.5-2.5'],
  rating: ['Rating', '*a 11 18; *a 24 18; *s 37 18'],
  search: ['Search', 'rf 5 10 38 16 8; cA 14 17.5 3.5; lA 16.6 20.1 19 22.5; rm 23 17 14 2 1'],
  select: ['Select', 'rf 5 4 38 11 3; rm 9 8.5 16 2 1; ps M33 8l2.5 2.5 2.5-2.5; rf 5 18 38 14 3; '
    + 'ra 8 21 32 4 1.5; rm 9 27.5 20 2 1'],
  slider: ['Slider', 'rm 6 17 36 2 1; ra 6 17 20 2 1; ca 26 18 5; cw 26 18 2'],
  'tag-picker': ['Tag picker', 'rf 4 10 40 16 3; ra 8 14 12 8 4; ra 22 14 9 8 4; rm 34 17 6 2 1'],
  timebox: ['Timebox', 'rf 4 10 40 16 3; rm 9 17 14 2 1; cA 34 18 5; pA M34 15v3l2 1.5'],
  toggle: ['Toggle', 'ra 12 11 24 14 7; cw 29 18 5'],

  /* Layout */
  'account-menu': ['AccountMenu', 'cf 11 10 6; ca 11 10 2.5; rf 16 14 28 18 3; rm 20 19 14 2 1; rm 20 24.5 18 2 1'],
  'app-icon': ['AppIcon', 'ra 13 7 22 22 6; cw 24 18 4'],
  'app-sidebar': ['AppSidebar', 'rf 4 5 40 26 3; ls 17 5 17 31; ra 7 10 7 2 1; rm 7 15 7 2 1; '
    + 'rm 7 20 7 2 1; rm 21 10 18 2 1; rm 21 15 12 2 1'],
  aurora: ['Aurora', 'ca 17 16 9; cm 31 21 9; cA 27 12 6'],
  avatar: ['Avatar', 'cf 24 18 12; cm 24 15 4; pm M16.5 26.5a7.5 5 0 0 1 15 0z; ca 34 27 3'],
  breadcrumb: ['Breadcrumb', 'rm 3 17 9 2 1; ps M15 15l3 3-3 3; rm 21 17 9 2 1; ps M33 15l3 3-3 3; ra 39 17 6 2 1'],
  card: ['Card', 'rf 8 4 32 28 3; ra 8 4 32 12 3; ri 12 20 16 2.5 1; rm 12 25.5 22 2 1'],
  dock: ['Dock', 'rf 4 5 40 26 3; ls 4 21 44 21; ra 8 25 8 2 1; rm 19 25 8 2 1; rm 8 10 20 2 1; rm 8 15 12 2 1'],
  'empty-state': ['EmptyState', 'cd 24 12 7; rm 14 24 20 2 1; ra 18 29 12 3 1.5'],
  groupbox: ['Groupbox', 'rf 5 6 38 24 3; pA M10 10.5l2.5 2.5 2.5-2.5; ri 19 10.5 14 2.5 1; ls 5 17 43 17; '
    + 'rm 10 21 26 2 1; rm 10 25.5 18 2 1'],
  launcher: ['Launcher', 'rf 5 4 38 28 4; rm 9 8.5 20 2 1; ls 5 14 43 14; ca 13 23 3.5; cm 24 23 3.5; cm 35 23 3.5'],
  layout: ['Layout', 'rf 5 5 38 8 2; rf 5 16 17 15 2; ra 26 16 17 15 2'],
  loading: ['Loading', 'cs 24 18 9; pA M24 9a9 9 0 0 1 9 9'],
  'module-bar': ['ModuleBar', 'rf 4 5 40 26 3; ls 14 5 14 31; ra 7 8 4 4 1; rm 7 14 4 4 1; rm 7 20 4 4 1; '
    + 'rm 18 10 20 2 1; rm 18 15 14 2 1'],
  'navigation-bar': ['Navigation bar', 'rf 3 11 42 14 3; ca 9 18 2.5; ri 15 17 7 2 1; rm 25 17 7 2 1; rm 35 17 6 2 1'],
  panel: ['Panel', 'rf 6 5 36 26 3; ls 6 13 42 13; ri 10 8 14 2.5 1; rm 10 18 26 2 1; rm 10 23 20 2 1'],
  skeleton: ['Skeleton', 'cm 11 11 5; rm 20 8 22 3 1.5; rm 20 14 14 3 1.5; rm 6 22 36 3 1.5; rm 6 28 24 3 1.5'],
  'split-view': ['Split view', 'rf 4 5 40 26 3; ls 20 5 20 31; ra 19 14 2 8 1; rm 8 10 8 2 1; rm 8 15 6 2 1; '
    + 'rm 25 10 14 2 1; rm 25 15 10 2 1'],
  stepper: ['Stepper', 'ca 9 18 4; lA 13 18 20 18; ca 24 18 4; ls 28 18 35 18; cs 39 18 4'],
  tabbox: ['Tabbox', 'ri 6 7 9 2.5 1; rm 19 7 9 2.5 1; rm 32 7 9 2.5 1; ra 6 12.5 9 2 1; ls 6 15 42 15; '
    + 'rm 6 21 30 2 1; rm 6 26 22 2 1'],
  toolbar: ['Toolbar', 'rf 3 11 42 14 3; rm 7 15 6 6 1.5; rm 16 15 6 6 1.5; ls 26 14 26 22; ra 30 15 11 6 1.5'],
  'workspace-switcher': ['Workspace switcher', 'rf 4 10 40 16 4; ra 8 13 10 10 3; rm 22 17 10 2 1; '
    + 'ps M36 16l2-2 2 2; ps M36 20l2 2 2-2'],

  /* Data */
  'activity-item': ['Activity item', 'cf 11 13 5; ca 11 13 2; ri 20 9 16 2 1; rm 20 14.5 22 2 1; rm 20 20 12 2 1'],
  'activity-list': ['Activity list', 'ls 10 6 10 30; ca 10 8 3; cf 10 18 3; cf 10 28 3; ri 18 7 18 2 1; '
    + 'rm 18 17 22 2 1; rm 18 27 14 2 1'],
  calendar: ['Calendar', 'rf 4 5 40 26 3; ls 4 12 44 12; ls 17.3 5 17.3 31; ls 30.7 5 30.7 31; '
    + 'ra 6 15 9.3 6 1.5; rm 19.3 20 9.4 8 1.5; rm 32.7 14 9.3 4 1.5'],
  'card-view': ['Card view', 'rf 5 5 17 11 2; rf 26 5 17 11 2; rf 5 20 17 11 2; rf 26 20 17 11 2; '
    + 'ra 8 8 7 2 1; rm 29 8 7 2 1; rm 8 23 7 2 1; rm 29 23 7 2 1'],
  chart: ['Chart', 'ls 5 30 43 30; rm 8 19 6 11 1; ra 18 9 6 21 1; rm 28 15 6 15 1; rm 38 23 4 7 1'],
  'data-filter': ['DataFilter', 'pA M5 7h12l-4.5 5.5V18l-3 1.5V12.5z; ra 21 8 22 7 3.5; rf 5 23 16 7 3.5; rf 24 23 12 7 3.5'],
  'entity-ref': ['Entity reference', 'rf 5 11 38 14 7; ca 13 18 4; ri 21 17 16 2 1'],
  'file-item': ['File item', 'ps M9 6h9l5 5v19H9z; pA M18 6v5h5; ri 28 14 14 2 1; rm 28 20 10 2 1'],
  'file-list': ['File list', 'rs 6 4 6 7 1; rm 16 6.5 24 2 1; rs 6 14.5 6 7 1; rm 16 17 18 2 1; '
    + 'ra 6 25 6 7 1; rm 16 27.5 22 2 1'],
  filter: ['Filter', 'rf 4 6 12 9 2; rf 18 6 8 9 2; rf 28 6 16 9 2; rf 4 20 12 9 2; rf 18 20 8 9 2; ra 28 20 16 9 2'],
  'filter-panel': ['FilterPanel', 'rf 8 4 32 28 3; ri 12 8.5 12 2 1; ra 12 13.5 4 4 1; rm 19 14.5 14 2 1; '
    + 'rs 12 20 4 4 1; rm 19 21 10 2 1; rm 12 27 24 1.5 .75; ca 26 27.7 2'],
  finder: ['Finder', 'rf 4 5 40 26 3; ls 17.3 5 17.3 31; ls 30.7 5 30.7 31; rm 7 9 7 2 1; '
    + 'ra 6 13 9.3 4 1.5; rm 7 20 7 2 1; rm 20.3 9 7 2 1; ra 19.3 13 9.4 4 1.5; rm 33.7 9 7 2 1'],
  grid: ['Grid', 'rf 4 5 40 26 3; ls 4 13.7 44 13.7; ls 4 22.3 44 22.3; ls 17.3 5 17.3 31; '
    + 'ls 30.7 5 30.7 31; rA 17.3 13.7 13.4 8.6 0'],
  'kanban-view': ['Kanban view', 'rf 4 5 11 12 2; rf 4 19 11 8 2; rf 18.5 5 11 8 2; ra 18.5 15 11 10 2; rf 33 5 11 14 2'],
  'list-toolbar': ['List toolbar', 'rf 3 12 20 12 3; cs 8.5 17.5 2; rm 13 17 7 2 1; rf 25 12 8 12 3; ra 35 12 10 12 3'],
  pagination: ['Pagination', 'ps M9 15l-3 3 3 3; rf 13 12 6 12 2; ra 21 12 6 12 2; rf 29 12 6 12 2; ps M39 15l3 3-3 3'],
  'sort-control': ['Sort Control', 'rf 4 11 26 14 3; rm 8 17 14 2 1; rf 33 11 11 14 3; pA M38.5 14.5v7; pA M36 17l2.5-2.5L41 17'],
  'stat-tile': ['Stat Tile', 'rf 5 5 38 26 3; rm 9 9.5 12 2 1; ri 9 14.5 14 5 1; pA M9 27l6-3 5 2 6-6 5 3 4-5'],
  table: ['Table', 'rf 4 5 40 26 3; ra 4 5 40 7 3; ls 4 18.5 44 18.5; ls 4 25 44 25; ls 18 12 18 31; ls 31 12 31 31'],
  'table-view': ['Table view', 'rm 5 5 16 3 1.5; ra 35 4 8 5 2; rf 4 12 40 20 3; ls 4 18.5 44 18.5; '
    + 'ls 4 25 44 25; ls 18 12 18 32'],
  tree: ['Tree view', 'pA M5 7.5l2.5 2.5L10 7.5; ri 14 8 16 2 1; ls 8 13 8 28; ls 8 16 14 16; ls 8 22 14 22; '
    + 'ls 8 28 14 28; rm 17 15 16 2 1; ra 17 21 12 2 1; rm 17 27 20 2 1'],
  'view-settings': ['View settings', 'rf 6 4 36 28 3; rm 10 9.5 12 2 1; ra 29 8 9 5 2.5; rm 10 17 14 2 1; '
    + 'rm 29 15.5 9 5 2.5; rm 10 24.5 10 2 1; ra 29 23 9 5 2.5'],

  /* Overlays */
  'context-menu': ['Context menu', 'pi M6 4l9 4-3.6 1.3L10 13z; rf 14 11 28 21 3; rm 18 15.5 16 2 1; '
    + 'ra 17 20 22 4.5 1.5; rm 18 27.5 12 2 1'],
  dialog: ['Dialog', 'rf 6 5 36 26 4; ri 11 10 16 2.5 1; rm 11 16 26 2 1; rs 18 22 9 5 2; ra 29 22 9 5 2'],
  dropdown: ['Dropdown', 'ra 6 5 16 8 3; rf 6 15 30 17 3; rm 10 19.5 18 2 1; rm 10 24 14 2 1; rm 10 28.5 20 2 1'],
  'menu-button': ['Menu button', 'rf 6 4 26 9 3; rm 10 7.5 10 2 1; ps M25 7.5l2 2 2-2; rf 6 16 30 16 3; '
    + 'ra 9 19 24 4.5 1.5; rm 10 27 14 2 1'],
  message: ['Message', 'rf 5 10 38 16 4; ca 12 18 3; ri 19 15 16 2 1; rm 19 20 20 2 1'],
  modal: ['Modal', 'rd 3 4 42 28 3; rf 11 9 26 18 3; ri 15 13.5 12 2 1; rm 15 18 16 2 1; ra 27 21.5 7 3 1.5'],
  sheet: ['Sheet', 'rd 3 5 42 26 3; rf 26 5 19 26 3; ra 30 10 10 2 1; rm 30 15 11 2 1; rm 30 20 8 2 1'],
  'sheet-stack': ['SheetStack', 'rd 3 5 42 26 3; rf 19 5 26 26 3; rf 28 5 17 26 3; ra 32 10 9 2 1; rm 32 15 9 2 1'],
  tooltip: ['Tooltip', 'ri 10 5 28 11 3; pi M21 16h6l-3 3.5z; rw 15 9.5 18 2 1; rf 14 23 20 8 3'],

  /* Forms */
  'code-editor': ['Code editor', 'rf 4 5 40 26 3; ls 13 5 13 31; rm 7 10 3 2 1; rm 7 15 3 2 1; rm 7 20 3 2 1; '
    + 'rm 7 25 3 2 1; ra 16 10 10 2 1; rm 28 10 10 2 1; rm 19 15 16 2 1; rm 19 20 10 2 1; ra 16 25 6 2 1'],
  'field-upload': ['Field upload', 'rd 6 5 36 26 4; pA M24 22V11; pA M19.5 15.5L24 11l4.5 4.5; rm 16 26 16 2 1'],
  form: ['Form system', 'rm 6 4 12 2 1; rf 6 8 36 7 2; rm 6 18.5 10 2 1; rf 6 22.5 22 7 2; ra 32 22.5 10 7 2'],
  'form-widgets': ['Form widgets', 'ra 6 5 7 7 2; rm 17 7.5 18 2 1; cs 9.5 19 3.5; ca 9.5 19 1.5; rm 17 18 14 2 1; '
    + 'rm 6 28 36 2 1; ca 26 29 3'],
  'multi-value-editor': ['Multi-value editor', 'rf 5 5 30 7 2; ps M38 6.5l4 4m0-4l-4 4; rf 5 15 30 7 2; '
    + 'ps M38 16.5l4 4m0-4l-4 4; pA M9 28.5h6M12 25.5v6; ra 19 27.5 12 2 1'],
  questionnaire: ['Questionnaire', 'ra 6 5 14 2 1; rm 22 5 20 2 1; ri 6 11 26 2.5 1; rf 6 17 36 6 2; rA 6 25.5 36 6 2'],
  'value-list': ['Value list', 'rm 6 6 10 2 1; ri 22 6 18 2 1; rm 6 13 12 2 1; ri 22 13 12 2 1; '
    + 'rm 6 20 8 2 1; ri 22 20 20 2 1; rm 6 27 11 2 1; ra 22 27 10 2 1'],

  /* Agents */
  'agent-thread': ['Agent thread', 'rf 5 5 26 9 4; ra 17 16 26 9 4; rm 5 28 18 3 1.5'],
  'agent-avatar': ['AgentAvatar', 'cA 24 18 12; cf 24 18 8.5; ci 20.8 17 1.4; ci 27.2 17 1.4; ps M21.5 21.5q2.5 1.8 5 0'],
  'approval-card': ['Approval card', 'rf 5 5 38 26 4; ri 9 10 18 2.5 1; rm 9 15.5 26 2 1; ra 9 22 13 5 2; rs 25 22 13 5 2'],
  'block-view': ['Block view', 'ri 6 5 18 2.5 1; rm 6 10.5 34 2 1; rf 6 15.5 36 9 2; ra 9 19 10 2 1; '
    + 'rm 6 28 30 2 1'],
  composer: ['Composer', 'rf 4 8 40 20 4; rm 9 13 20 2 1; rm 9 18 12 2 1; ca 36 21 4; pW M36 23v-4m-1.8 1.7L36 19l1.8 1.7'],
  'prompt-starters': ['Prompt starters', 'rf 4 6 19 10 3; rf 25 6 19 10 3; rf 4 20 19 10 3; rA 25 20 19 10 3; '
    + 'rm 8 10 10 2 1; rm 29 10 9 2 1; rm 8 24 8 2 1; ra 29 24 10 2 1'],
  'run-status': ['Run status', 'rf 5 11 38 14 7; cs 13 18 3.5; pA M13 14.5a3.5 3.5 0 0 1 3.5 3.5; ri 21 17 16 2 1'],
  'run-trace': ['Run trace', 'ls 8 10 8 26; ca 8 8 2.5; ri 14 7 18 2 1; ca 8 18 2.5; rm 14 17 22 2 1; '
    + 'cf 8 28 2.5; rm 14 27 14 2 1'],
  'source-list': ['Source list', 'ra 5 5 8 8 2; rm 17 8 24 2 1; rf 5 15 8 8 2; rm 17 18 18 2 1; rf 5 25 8 8 2; rm 17 28 20 2 1'],
  surface: ['Surface', 'rf 5 4 38 28 4; ri 9 8.5 14 2.5 1; rm 9 17 6 8 1; ra 17 13 6 12 1; rm 25 19 6 6 1; '
    + 'rs 33 14 6 11 2; rm 9 27.5 16 2 1']
});

/** What a page without a pictogram of its own draws: a plain component frame. */
const FALLBACK_SHAPES = 'rf 8 7 32 22 4; rm 13 13 14 2 1; rm 13 18 22 2 1; ra 13 23 10 2 1';

/**
 * A five-pointed star ten units across.
 * @param {number} cx @param {number} cy Its centre.
 * @returns {string} Path data.
 */
function starPath(cx, cy) {
  const points = Array.from({ length: 10 }, (_, index) => {
    const radius = index % 2 === 0 ? 5 : 2.2;
    const angle = (index * 36 - 90) * Math.PI / 180;
    return `${(cx + radius * Math.cos(angle)).toFixed(2)} ${(cy + radius * Math.sin(angle)).toFixed(2)}`;
  });
  return `M${points.join('L')}z`;
}

const PAINTS = new Set(['f', 's', 'd', 'm', 'i', 'a', 'A', 'w', 'W']);

/**
 * One shape of a pictogram, ready to become an SVG element.
 * @typedef {Object} GlyphShape
 * @property {'rect' | 'circle' | 'line' | 'path'} tag
 * @property {string} paint One of the paint letters.
 * @property {Record<string, string>} attributes Geometry attributes.
 */

/**
 * Reads the shape notation. It is pure, so the unit test can hold every pictogram to the format
 * without a DOM.
 * @param {string} shapes A pictogram in the notation described at the top of this file.
 * @returns {GlyphShape[]}
 * @throws {SyntaxError} When a shape is not one the notation defines.
 */
export function parseGlyph(shapes) {
  return shapes.split(';').map((part) => part.trim()).filter(Boolean).map((part) => {
    const [head, ...rest] = part.split(/\s+/);
    const kind = head[0];
    const paint = head.slice(1);
    if (!PAINTS.has(paint)) throw new SyntaxError(`Unknown paint "${paint}" in "${part}"`);
    const numbers = rest.map(Number);
    const numeric = (count, optional = 0) => {
      if (numbers.length < count || numbers.length > count + optional || numbers.some(Number.isNaN)) {
        throw new SyntaxError(`"${part}" takes ${count} numbers${optional ? `, or ${count + optional}` : ''}`);
      }
      return rest;
    };
    if (kind === 'r') {
      const [x, y, width, height, rx = '0'] = numeric(4, 1);
      return { tag: 'rect', paint, attributes: { x, y, width, height, rx } };
    }
    if (kind === 'c') {
      const [cx, cy, r] = numeric(3);
      return { tag: 'circle', paint, attributes: { cx, cy, r } };
    }
    if (kind === 'l') {
      const [x1, y1, x2, y2] = numeric(4);
      return { tag: 'line', paint, attributes: { x1, y1, x2, y2 } };
    }
    if (kind === '*') {
      const [cx, cy] = numeric(2).map(Number);
      return { tag: 'path', paint, attributes: { d: starPath(cx, cy) } };
    }
    if (kind === 'p' && rest.length) {
      return { tag: 'path', paint, attributes: { d: rest.join(' ') } };
    }
    throw new SyntaxError(`Unknown shape in "${part}"`);
  });
}

/**
 * Draws a component page's pictogram. It is decorative — the name beside it says what it shows —
 * so it is hidden from assistive technology.
 * @param {string} id Component page id, the `website/demos/<id>.demo.js` basename.
 * @param {{width?: number}} [options] `width` in pixels; the height follows the 4:3 grid.
 * @returns {SVGSVGElement}
 */
export function componentGlyph(id, options = {}) {
  const namespace = 'http://www.w3.org/2000/svg';
  const width = options.width ?? GLYPH_VIEW.width;
  const svg = document.createElementNS(namespace, 'svg');
  svg.setAttribute('class', 'component-glyph');
  svg.setAttribute('viewBox', `0 0 ${GLYPH_VIEW.width} ${GLYPH_VIEW.height}`);
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(width * GLYPH_VIEW.height / GLYPH_VIEW.width));
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  for (const shape of parseGlyph(COMPONENT_GLYPHS[id]?.[1] ?? FALLBACK_SHAPES)) {
    const node = document.createElementNS(namespace, shape.tag);
    node.dataset.paint = shape.paint;
    for (const [name, value] of Object.entries(shape.attributes)) node.setAttribute(name, value);
    svg.append(node);
  }
  return svg;
}
