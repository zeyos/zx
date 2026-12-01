import {
  Aurora, Datebox, Message, Select, Table, Toggle, button, h, icon
} from '../src/index.js';
import { COMPONENT_GLYPHS, COMPONENT_GROUPS, componentGlyph } from './component-glyphs.js';

document.querySelectorAll('[data-feature-icon]').forEach((host) => {
  host.append(icon(host.dataset.featureIcon, { size: 18 }));
});

// The hero's ambient light is the shipped component, not a bespoke gradient: Aurora enhances
// the band in place, paints behind its existing children, and owns none of them. The palette
// is the default accent plus the three module hues the launcher already uses; the drift is still
// for readers who ask for reduced motion.
new Aurora('#hero', {
  preset: 'confluence',
  colors: ['#21cc75', '#2b7fff', '#9a67ff', '#ffb900'],
  intensity: 'vivid',
  motion: 'drift'
});

const toggleOutput = document.querySelector('#toggle-output');
const toggle = new Toggle(null, {
  label: 'Enable invoice workflow',
  checked: true,
  onchange: (event) => {
    toggleOutput.textContent = event.detail.checked
      ? 'Workflow is enabled.'
      : 'Workflow is paused.';
  }
});
document.querySelector('#showcase-toggle').append(toggle.toElement());

const statuses = [
  { ID: 'open', name: 'Open' },
  { ID: 'paid', name: 'Paid' },
  { ID: 'overdue', name: 'Overdue' },
  { ID: 'draft', name: 'Draft' }
];
const selectOutput = document.querySelector('#select-output');
const select = new Select(null, {
  items: statuses,
  value: 'open',
  filter: 'local',
  placeholder: 'Find a status',
  onchange: (event) => {
    selectOutput.textContent = 'Selected: ' + (event.detail.item?.name ?? 'None');
  }
});
document.querySelector('#showcase-select').append(select.toElement());

const dateOutput = document.querySelector('#date-output');
const datebox = new Datebox(null, {
  value: new Date(2026, 6, 20),
  onchange: (event) => {
    dateOutput.textContent = event.detail.date
      ? 'Invoice date: ' + event.detail.date.toLocaleDateString()
      : 'Choose an invoice date.';
  }
});
document.querySelector('#showcase-date').append(datebox.toElement());

const toastButton = button({
  label: 'Show toast',
  kind: 'primary',
  icon: 'success',
  onclick: () => Message.success('Invoice saved successfully.')
});
document.querySelector('#showcase-message').append(toastButton);

const table = new Table(null, {
  columns: [
    { id: 'number', label: 'Number', sortable: true, width: '1fr' },
    { id: 'customer', label: 'Customer', sortable: true, width: '2fr' },
    { id: 'amount', label: 'Amount', type: 'currency', currency: 'EUR', sortable: true, width: '1fr' },
    { id: 'status', label: 'Status', sortable: true, width: '1fr' }
  ],
  data: [
    { ID: 1, number: 'INV-26041', customer: 'Alpine Works', amount: 4820, status: 'Open' },
    { ID: 2, number: 'INV-26038', customer: 'Northstar GmbH', amount: 1290.5, status: 'Paid' },
    { ID: 3, number: 'INV-26035', customer: 'Atelier West', amount: 760, status: 'Draft' },
    { ID: 4, number: 'INV-26029', customer: 'Danube Systems', amount: 9350, status: 'Overdue' }
  ],
  rowId: 'ID',
  sortMode: 'local',
  sort: { id: 'number', dir: 'desc' },
  stickyHeader: true
});
document.querySelector('#showcase-table').append(table.toElement());

/* ------------------------------------------------------------ component table -- */

// Every component page as a tile — its pictogram and its name — by group. The catalogue is the
// one the documentation's overview draws from, so the two cannot list different components.
const componentTable = document.querySelector('[data-component-table]');
if (componentTable) {
  const total = COMPONENT_GROUPS.reduce((count, [, ids]) => count + ids.length, 0);
  for (const node of document.querySelectorAll('[data-component-count]')) node.textContent = String(total);
  componentTable.replaceChildren(...COMPONENT_GROUPS.map(([group, ids]) => {
    const id = `component-table-${group.toLowerCase()}`;
    return h('section', { class: 'component-table__group', 'aria-labelledby': id },
      h('h3', { class: 'component-table__label', id },
        group, h('span', { class: 'component-table__tally' }, String(ids.length))),
      h('ul', { class: 'component-table__tiles' }, ids.map((page) => h('li', null,
        h('a', { class: 'component-tile', href: `docs.html#components/${page}` },
          componentGlyph(page, { width: 56 }),
          h('span', { class: 'component-tile__name' }, COMPONENT_GLYPHS[page][0]))))));
  }));
}

/* --------------------------------------------------------------- hero layout -- */

/** The width every layout preview renders at before it is scaled to its frame. */
const HERO_APP_SIZE = 1440;
/**
 * The smallest scale the hero layout is shown at. Below it a narrow window shows the layout's
 * leading columns at a size that can still be read, instead of the whole of it as a smudge.
 */
const HERO_APP_MIN_SCALE = 0.42;

/**
 * Runs a real layout in the hero: the module the Showcase opens, mounted in preview mode — its
 * first state, with no timers and nothing to operate — and scaled to the frame. A layout that
 * fails to load takes the figure away rather than leaving an empty window.
 * @param {HTMLElement} frame The window the layout is shown in.
 * @returns {Promise<void>}
 */
async function mountHeroApp(frame) {
  const canvas = /** @type {HTMLElement} */ (frame.querySelector('.hero-app__canvas'));
  const fit = () => frame.style.setProperty('--hero-app-scale',
    String(Math.max(frame.clientWidth / HERO_APP_SIZE, HERO_APP_MIN_SCALE)));
  new ResizeObserver(fit).observe(frame);
  fit();
  try {
    const { default: layout } = await import('./layouts/issue-tracker.layout.js');
    // A component created with no target puts its popup on <body>; a preview's never open, so
    // whatever the mount leaves there moves into the canvas with the rest of it.
    const before = new Set(document.body.children);
    layout.mount(canvas, { preview: true, signal: new AbortController().signal, cleanup: () => {} });
    for (const node of [...document.body.children]) {
      if (!before.has(node)) canvas.append(node);
    }
    frame.dataset.state = 'ready';
  } catch (error) {
    console.error('The hero layout failed to render.', error);
    const figure = frame.closest('.hero-app');
    if (figure) figure.hidden = true;
  }
}

const heroApp = document.querySelector('[data-hero-app]');
if (heroApp) void mountHeroApp(/** @type {HTMLElement} */ (heroApp));
