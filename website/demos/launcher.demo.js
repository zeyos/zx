import { Launcher, button, h } from '../../src/index.js';
import { DEMO_APPLICATIONS, demoAppIcon } from '../demo-applications.js';

/** Applications the reader pinned, in their order; pinned tiles lead the grid. */
const PINNED = ['billing', 'contacts', 'calendar', 'projects'];

// Records the reader opened recently, and the application each belongs to.
const RECENT = [
  { app: 'accounts', id: 18, name: 'Nordwind GmbH', description: 'Customer · Berlin' },
  { app: 'billing', id: 1042, name: 'INV-1042', description: 'Nordwind GmbH · €1,428.00' },
  { app: 'projects', id: 7, name: 'Berlin office refit', description: 'Project · Active' },
  { app: 'contacts', id: 31, name: 'Marta Hoffmann', description: 'Nordwind GmbH' }
];

/**
 * One record as a launcher row, with the icon of the application it lives in.
 * @param {{app: string, id: number, name: string, description: string}} record
 * @param {string} group Heading the row is listed under.
 */
function recordItem(record, group) {
  return {
    id: `record:${record.app}:${record.id}`,
    label: record.name,
    description: record.description,
    keywords: [record.app],
    group,
    kind: 'record',
    icon: () => demoAppIcon(record.app, { size: 28 }),
    value: record
  };
}

/**
 * The launcher's root: every application as a tile — pinned ones first, the current one marked —
 * and, while the query is empty, the records opened recently.
 * @param {string} current Id of the application the reader is in.
 */
function launcherItems(current) {
  return [
    ...DEMO_APPLICATIONS.map((app) => ({
      id: app.id,
      label: app.label,
      group: 'Applications',
      groupOrder: 0,
      kind: 'application',
      icon: () => demoAppIcon(app.id, { size: 36, shape: 'circle' }),
      pinned: PINNED.includes(app.id) ? PINNED.indexOf(app.id) : undefined,
      current: app.id === current,
      value: app.id
    })),
    ...RECENT.map((record, itemOrder) => ({
      ...recordItem(record, 'Recent'), groupOrder: 1, itemOrder, when: 'empty'
    }))
  ];
}

/**
 * A source: called with the query and an abort signal whenever the query changes, and resolving
 * to rows grouped by the application they belong to. A server search has the same shape.
 */
function searchRecords(query, { signal }) {
  return new Promise((resolve, reject) => {
    const needle = query.toLowerCase();
    const timer = setTimeout(() => resolve(RECENT
      .filter((record) => `${record.name} ${record.description}`.toLowerCase().includes(needle))
      .map((record) => recordItem(record,
        DEMO_APPLICATIONS.find((app) => app.id === record.app)?.label ?? 'Records'))), 180);
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    }, { once: true });
  });
}

/**
 * The agents the "Open agent" page lists: what each is on, and what it is doing — drawn as its
 * face (`agent`), whose activity word also joins the row's name.
 */
const AGENTS = [
  { id: 'scout', name: 'Scout', task: 'Supplier audit', activity: 'working' },
  { id: 'ledger', name: 'Ledger', task: 'Invoice reconciliation', activity: 'blocked' },
  { id: 'atlas', name: 'Atlas', task: 'Route planning', activity: 'idle' },
  { id: 'quill', name: 'Quill', task: 'Release notes', activity: 'thinking' },
  { id: 'sentry', name: 'Sentry', task: 'Nightly checks', activity: 'idle' },
  { id: 'harbor', name: 'Harbor', task: 'Customer onboarding', activity: 'needs-you' },
  { id: 'tally', name: 'Tally', task: 'Stock count', activity: 'working' }
];

/** Models for the "Switch model" page; the current one carries `current` and says so in its hint. */
const MODELS = [
  { id: 'swift', name: 'Swift', description: 'Fastest replies' },
  { id: 'balanced', name: 'Balanced', description: 'The default for most tasks' },
  { id: 'thorough', name: 'Thorough', description: 'Slower, careful reasoning' }
];

/** Workflows live on a server: the "Run workflow" page searches them as you type. */
const WORKFLOWS = [
  { id: 'supplier-report', name: 'Weekly supplier report' },
  { id: 'release-notes', name: 'Release notes' },
  { id: 'reconcile', name: 'Invoice reconciliation' },
  { id: 'onboarding', name: 'Onboard a customer' },
  { id: 'backup-check', name: 'Nightly backup check' }
];

/**
 * A page loader: called with the page's query and an abort signal whenever the query changes.
 * Each workflow is itself a page, one level deeper, with the environments it can run on.
 */
function searchWorkflows(query, { signal }) {
  return new Promise((resolve, reject) => {
    const needle = query.toLowerCase();
    const timer = setTimeout(() => resolve(WORKFLOWS
      .filter((workflow) => workflow.name.toLowerCase().includes(needle))
      .map((workflow) => ({
        id: workflow.id,
        label: workflow.name,
        items: [
          { id: `${workflow.id}:staging`, label: 'Run on staging', value: { workflow: workflow.id, on: 'staging' } },
          { id: `${workflow.id}:production`, label: 'Run on production', value: { workflow: workflow.id, on: 'production' } }
        ]
      }))), 400);
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    }, { once: true });
  });
}

/**
 * The palette's root: commands with key caps, and the three that open pages. A page is any item
 * with `items` — an array, or a loader like `searchWorkflows`. `groupOrder` and `itemOrder` keep
 * the order written here instead of the alphabetical one.
 * @param {string} currentModel Id of the model in use.
 */
function paletteItems(currentModel) {
  const model = MODELS.find((entry) => entry.id === currentModel);
  const groups = ['Commands', 'View'];
  return [
    { id: 'new-task', label: 'New task', icon: 'plus', group: 'Commands', shortcut: ['N'], keys: 'N' },
    {
      id: 'agents', label: 'Open agent', icon: 'folder-open', group: 'Commands', placeholder: 'Search agents',
      items: AGENTS.map((agent) => ({
        id: agent.id, label: agent.name, description: agent.task, keywords: [agent.task],
        agent: { seed: `agt-${agent.id}`, activity: agent.activity }
      }))
    },
    {
      id: 'workflows', label: 'Run workflow', icon: 'reload', group: 'Commands', placeholder: 'Search workflows',
      items: searchWorkflows
    },
    {
      id: 'model', label: 'Switch model', icon: 'gear', group: 'Commands', hint: model?.name,
      items: MODELS.map((entry) => ({
        id: entry.id, label: entry.name, description: entry.description,
        current: entry.id === currentModel, hint: entry.id === currentModel ? 'Current' : null
      }))
    },
    { id: 'panel', label: 'Toggle panel', icon: 'square', group: 'View', shortcut: ['Ctrl', 'J'], keys: 'Control+J' },
    { id: 'help', label: 'Keyboard shortcuts', icon: 'info', group: 'View', shortcut: ['?'] }
  ].map((item, itemOrder) => ({ ...item, groupOrder: groups.indexOf(item.group), itemOrder }));
}

export default {
  title: 'Launcher',
  group: 'Layout',
  blurb: 'A full application launcher with app tiles, current and pinned state, recent records, grouped asynchronous search, and application-owned routing.',
  examples: [
    {
      title: 'Application launcher',
      blurb: 'Press the button or Cmd/Ctrl+K. Applications are tiles, pinned ones first and the current one marked; recent records show while the query is empty, and typing searches records through an abortable source, grouped by application. Routing stays with the application: select hands back the item.',
      render: ({ cleanup, log }) => {
        const launcher = new Launcher(null, {
          items: launcherItems('billing'),
          sources: [{ id: 'records', minQuery: 1, when: 'query', order: 'source', load: searchRecords }],
          placeholder: 'Search applications and records',
          onselect: ({ detail }) => log(`select ${detail.source ?? 'local'}:${detail.item.id}`),
          onerror: ({ detail }) => log(`source error: ${detail.source.id}`)
        });
        cleanup(() => launcher.destroy());
        return h('div', { class: 'demo-row' },
          button({ label: 'Open launcher', kind: 'primary', onclick: () => launcher.open() }),
          h('span', { class: 'demo-caption' }, 'Shortcut: Cmd/Ctrl+K'));
      }
    },
    {
      title: 'Command palette with pages',
      blurb: 'An item with items opens a page: the query clears, a chip names the page, and Backspace '
        + 'on the empty query, ArrowLeft, or the chip\'s × goes back. "Run workflow" loads its page '
        + 'as you type and nests a page per workflow. Rows show a hint and key caps; open({ page }) '
        + 'opens straight into one.',
      render: ({ cleanup, log }) => {
        let model = 'balanced';
        const launcher = new Launcher(null, {
          items: paletteItems(model),
          label: 'Commands',
          placeholder: 'Type a command',
          shortcut: false,
          onpage: ({ detail }) => log(`page ${detail.path.map((page) => page.label).join(' › ') || 'root'}`),
          onselect: ({ detail }) => {
            log(`select ${detail.page ? `${detail.page.label} › ` : ''}${detail.item.label}`);
            if (detail.page?.id === 'model') {
              model = String(detail.item.id);
              launcher.setItems(paletteItems(model));
            }
          }
        });
        cleanup(() => launcher.destroy());
        return h('div', { class: 'demo-row' },
          button({ label: 'Open command palette', onclick: () => launcher.open() }),
          button({ label: 'Switch model…', kind: 'ghost', onclick: () => launcher.open({ page: 'model' }) }));
      }
    }
  ]
};
