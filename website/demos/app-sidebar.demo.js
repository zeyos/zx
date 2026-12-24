import { AccountMenu, AppSidebar, MenuButton, button, h } from '../../src/index.js';
import { demoAppIcon } from '../demo-applications.js';
// The outline set the layout gallery uses, registered under Font Awesome names (envelope, building…).
import '../layouts/layout-icons.js';

// The home module is the workspace itself rather than an application in the catalogue.
function moduleVisual(name, size = 24, shape = 'tile') {
  return demoAppIcon(name, name === 'main'
    ? { size, shape, icon: 'heart', color: '#007a55' }
    : { size, shape });
}

// A team of agents as navigation destinations: each item carries `agent`, the AgentAvatar
// options the row draws in place of an icon, its activity included.
function agentItems() {
  return [
    { id: 'inbox', label: 'Inbox', icon: 'envelope', badge: 3 },
    { section: true, label: 'Agents', children: [
      { id: 'agt-orbit', label: 'Orbit', agent: { seed: 'agt-orbit', tone: 'violet', activity: 'working' } },
      { id: 'agt-ledger', label: 'Ledger', agent: { seed: 'agt-ledger', tone: 'green', activity: 'needs-you' }, badge: 1 },
      { id: 'agt-fathom', label: 'Fathom', agent: { seed: 'agt-fathom', tone: 'teal', activity: 'thinking' } },
      { id: 'agt-quill', label: 'Quill', agent: { seed: 'agt-quill', tone: 'pink', activity: 'offline' } }
    ] }
  ];
}

// A navigation tree sized like a real one: counts on several destinations, a three-digit count
// that cannot fit a rail target, a label long enough to need a second line in a 280px sidebar,
// and one branch three levels deep. Those are the cases a nav has to survive rather than edge
// cases to design around — the third level indents inline when the sidebar is expanded and opens
// a second flyout beside the first when it is minimized.
function applicationItems() {
  return [
    { id: 'main', module: 'main', label: 'Mindlog', href: '#main' },
    { id: 'accounts', module: 'accounts', label: 'Accounts', badge: 4, children: [
      { id: 'customers', module: 'accounts', label: 'Customers', href: '#customers' },
      { id: 'contacts', module: 'accounts', label: 'Contacts', href: '#contacts', badge: 4 },
      { id: 'suppliers', module: 'accounts', label: 'Suppliers', href: '#suppliers' }
    ] },
    { id: 'billing', module: 'billing', label: 'Belege & Rechnungen', badge: 128, children: [
      { id: 'invoices', module: 'billing', label: 'Rechnungsausgang', href: '#invoices', badge: 12 },
      { id: 'transactions', module: 'billing', label: 'Transaktionen', href: '#transactions' }
    ] },
    { id: 'calendar', module: 'calendar', label: 'Calendar', href: '#calendar', badge: 2 },
    { id: 'documents', module: 'documents', label: 'Dokumentenverwaltung', href: '#documents' },
    { id: 'projects', module: 'projects', label: 'Projects', children: [
      { id: 'project-list', module: 'projects', label: 'All projects', href: '#projects' },
      { id: 'tasks', module: 'tasks', label: 'Tasks', badge: 9, children: [
        { id: 'tasks-mine', module: 'tasks', label: 'My tasks', href: '#tasks-mine', badge: 5 },
        { id: 'tasks-team', module: 'tasks', label: 'Team tasks', href: '#tasks-team', badge: 4 },
        { id: 'tasks-archive', module: 'tasks', label: 'Archive', href: '#tasks-archive' }
      ] }
    ] }
  ];
}

// A settings column: a short tree the page lays out itself, so it never minimizes.
function settingsItems() {
  return [
    { id: 'profile', label: 'Profile', icon: 'eye', href: '#profile' },
    { id: 'security', label: 'Security', icon: 'lock', href: '#security' },
    { id: 'workspace', label: 'Workspace', icon: 'gear', children: [
      { id: 'members', label: 'Members', href: '#members' },
      { id: 'billing-settings', label: 'Billing', href: '#billing-settings' }
    ] }
  ];
}

// A section of folders nested three deep. `search: true` puts a search button in the section's
// heading: it opens the folders as a tree in a dialog, filtered as you type.
function folderItems() {
  return [
    { id: 'recent', label: 'Recent', icon: 'mail', badge: 3 },
    { section: true, id: 'folders', label: 'Folders', search: true, children: [
      { id: 'clients', label: 'Clients', icon: 'folder', children: [
        { id: 'northwind', label: 'Northwind GmbH', icon: 'folder', children: [
          { id: 'nw-contract', label: 'Framework contract 2026', icon: 'file' },
          { id: 'nw-offers', label: 'Offers', icon: 'folder', children: [
            { id: 'nw-offer-q3', label: 'Workspace renewal offer', icon: 'file' },
            { id: 'nw-offer-q4', label: 'Analytics add-on offer', icon: 'file' }
          ] }
        ] },
        { id: 'contoso', label: 'Contoso Ltd.', icon: 'folder', children: [
          { id: 'ct-rollout', label: 'Service rollout plan', icon: 'file' },
          { id: 'ct-minutes', label: 'Kick-off minutes', icon: 'file' }
        ] }
      ] },
      { id: 'internal', label: 'Internal', icon: 'folder', children: [
        { id: 'handbook', label: 'Employee handbook', icon: 'book' },
        { id: 'travel', label: 'Travel policy', icon: 'file' }
      ] },
      { id: 'templates', label: 'Templates', icon: 'folder', children: [
        { id: 'tpl-offer', label: 'Offer template', icon: 'file' },
        { id: 'tpl-invoice', label: 'Invoice template', icon: 'file' }
      ] }
    ] }
  ];
}

// Folders that are somewhere to go as well as something to open: `destination: true`. The counts are
// the documents filed in each, and change when one is dropped there.
function filingFolders() {
  return [
    { id: 'recent', label: 'Recent', icon: 'mail' },
    { section: true, id: 'filing', label: 'Folders', search: true, children: [
      { id: 'clients', label: 'Clients', icon: 'folder', destination: true, badge: 2, children: [
        { id: 'northwind', label: 'Northwind GmbH', icon: 'folder', badge: 5 },
        { id: 'contoso', label: 'Contoso Ltd.', icon: 'folder', badge: 3 }
      ] },
      { id: 'internal', label: 'Internal', icon: 'folder', destination: true, badge: 8, children: [
        { id: 'policies', label: 'Policies', icon: 'folder', badge: 4 }
      ] }
    ] }
  ];
}

// Rows that switch something on rather than going somewhere: `pressed` says whether they are on.
// `keywords` find a row in the navigation search by words its label does not say.
function taskViews() {
  return [
    { id: 'all', label: 'All tasks', icon: 'list-check', badge: 24 },
    { id: 'board', label: 'Board', icon: 'diagram-project' },
    { section: true, id: 'filters', label: 'Show only', search: true, children: [
      { id: 'mine', label: 'Assigned to me', icon: 'users', pressed: true, keywords: ['my', 'own'] },
      { id: 'late', label: 'Overdue', icon: 'clock', pressed: false, keywords: ['late', 'missed'] },
      { id: 'flagged', label: 'Flagged', icon: 'star', pressed: false, keywords: ['important', 'starred'] }
    ] }
  ];
}

// Sections whose headings fold their rows away: `collapsible: true` makes a heading a button,
// and `collapsed: true` starts the section closed. Each has an `id`, which is how
// `toggleSection()` and the `sectionchange` event name it.
function workspaceItems() {
  return [
    { id: 'home', label: 'Home', icon: 'house' },
    { section: true, id: 'records', label: 'Records', collapsible: true, children: [
      { id: 'companies', label: 'Companies', icon: 'building' },
      { id: 'people', label: 'People', icon: 'users' },
      { id: 'deals', label: 'Deals', icon: 'handshake', badge: 4 }
    ] },
    { section: true, id: 'lists', label: 'Lists', collapsible: true, children: [
      { id: 'pipeline', label: 'Enterprise pipeline' },
      { id: 'renewals', label: 'Renewals Q4' }
    ] },
    { section: true, id: 'archive', label: 'Archive', collapsible: true, collapsed: true, children: [
      { id: 'closed-2025', label: 'Closed 2025' },
      { id: 'closed-2024', label: 'Closed 2024' }
    ] }
  ];
}

// The modules layout: the top level is the modules, each with a tone and its own menu, under the
// headings that group them — `search: true` puts a search of the group into its heading. Sections
// group a menu without nesting it; a module's header, content and footer are its own panel content.
function suiteModules({ compose, history, invite }) {
  return [
    { id: 'home', label: 'Home', icon: 'house', tone: 'slate', href: '#home' },
    { section: true, label: 'Communication', children: [
      { id: 'mail', label: 'Mail', icon: 'envelope', tone: 'blue', badge: 7, header: compose, children: [
        { id: 'inbox', label: 'Inbox', icon: 'inbox', href: '#inbox', badge: 7 },
        { id: 'sent', label: 'Sent', icon: 'paper-plane', href: '#sent' },
        { section: true, label: 'Labels', children: [
          { id: 'label-clients', label: 'Clients', href: '#clients' },
          { id: 'label-billing', label: 'Billing', href: '#label-billing' }
        ] }
      ] },
      { id: 'assistant', label: 'Assistant', icon: 'robot', tone: 'violet', content: history }
    ] },
    { section: true, id: 'business', label: 'Business', search: true, children: [
      { id: 'crm', label: 'Customers', icon: 'building', tone: 'pink', keywords: ['crm', 'clients'], footer: invite, children: [
        { id: 'notifications', label: 'Notifications', icon: 'bell', href: '#notifications', badge: 3 },
        { section: true, label: 'Records', children: [
          { id: 'companies', label: 'Companies', icon: 'building', href: '#companies' },
          { id: 'people', label: 'People', icon: 'users', href: '#people' },
          { id: 'deals', label: 'Deals', icon: 'handshake', href: '#deals' }
        ] },
        { section: true, label: 'Lists', children: [
          { id: 'pipeline', label: 'Enterprise pipeline', href: '#pipeline' },
          { id: 'renewals', label: 'Renewals Q4', href: '#renewals' }
        ] }
      ] },
      { id: 'inventory', label: 'Inventory', icon: 'box', tone: 'teal', href: '#inventory' }
    ] }
  ];
}

// A project list: destinations the reader acts on as well as opens. Each carries its own actions,
// shown while the row is pointed at, focused or current; the third folds into a menu.
function projectItems(log) {
  const actions = [
    { icon: 'plus', label: 'New task', onSelect: (item) => log(`new task in ${item.label}`) },
    { icon: 'star', label: 'Add to favorites', onSelect: (item) => log(`favorite ${item.label}`) },
    { icon: 'trash', label: 'Archive', danger: true, onSelect: (item) => log(`archive ${item.label}`) }
  ];
  return [
    { id: 'website', label: 'Website relaunch', icon: 'folder', href: '#website', badge: 12, actions },
    { id: 'payroll', label: 'Payroll migration', icon: 'folder', href: '#payroll', actions },
    { id: 'audit', label: 'Security audit', icon: 'folder', href: '#audit', actions: actions.slice(0, 1) }
  ];
}

function renderModuleIcon(item, context = {}) {
  return moduleVisual(item.module ?? item.id, 24, context.location === 'root' ? 'circle' : 'tile');
}

export default {
  title: 'AppSidebar',
  group: 'Layout',
  blurb: 'One application-navigation component with an expanded vertical tree, a minimized '
    + 'vertical rail, and horizontal rail layouts. Only the expanded vertical state reveals '
    + 'children inline; every rail state presents descendants in hover-, focus-, and '
    + 'keyboard-accessible flyouts.',
  examples: [
    {
      title: 'Modules layout',
      blurb: 'layout: \u2019modules\u2019 draws the top level as a ModuleBar beside a panel with one '
        + 'module\u2019s menu. Choosing a module shows its menu (a preventable modulechange); a module '
        + 'without a panel is a destination. The arrow toward the panel moves into the menu, and '
        + 'Left Arrow on a top-level row comes back to the module. Sections group a menu without '
        + 'nesting it, and sections of modules head them on the strip; the search in a heading looks '
        + 'through the modules under it and their menus. A module\u2019s footer stays at the bottom of '
        + 'its panel while the menu scrolls. Three presentations — both '
        + 'menus expanded, the module menu collapsed to icons beside the side menu, and both '
        + 'collapsed, where each menu opens beside its module — are chosen with a three-way switch '
        + 'at the foot of the strip, or, as here, in the account menu: presentationSwitch: false '
        + 'takes it off the strip and presentationChoice() hands it to the menu as a choice row. The account follows: name and role while the modules are '
        + 'named, the avatar alone on icons.',
      render: ({ cleanup, log }) => {
        const compose = button({ label: 'Compose', kind: 'primary' });
        const invite = button({ label: 'Import contacts', icon: 'plus', size: 'sm', onclick: () => log('import') });
        const history = h('ol', { style: 'margin: 0; padding-inline: var(--zx-space-3); display: grid; gap: var(--zx-space-2); color: var(--zx-color-text-muted)' },
          ['Quarterly report outline', 'Supplier email draft', 'Onboarding checklist'].map((title) => h('li', {}, title)));
        const account = new AccountMenu(null, {
          account: { name: 'Ada Lovelace', secondary: 'ada@example.test' },
          items: [{ label: 'Settings', value: 'settings' }, '-', { label: 'Sign out', value: 'logout', danger: true }],
          placement: 'top-start'
        });
        const sidebar = new AppSidebar(null, {
          layout: 'modules',
          label: 'ACME',
          items: suiteModules({ compose, history, invite }),
          active: 'companies',
          railFooter: account,
          presentationSwitch: false,
          onselect: (event) => { event.preventDefault(); log(`select ${event.detail.id}`); sidebar.setActive(event.detail.id); },
          onmodulechange: ({ detail }) => log(`module ${detail.id}`),
          onpresentationchange: ({ detail }) => {
            account.setCompact(detail.presentation !== 'expanded');
            account.setItems(accountItems());
            log(`presentation ${detail.presentation}`);
          }
        });
        // The layout choice, read fresh each time, ahead of the account's own actions. Choosing
        // a layout closes the menu: the strip it sits on is redrawn.
        const accountItems = () => [
          { ...sidebar.presentationChoice({ label: 'Layout' }), onselect: (value, entry, menu) => { menu.close(); sidebar.setPresentation(value); } },
          '-',
          { label: 'Settings', value: 'settings' },
          { label: 'Sign out', value: 'logout', danger: true }
        ];
        account.setItems(accountItems());
        cleanup(() => { sidebar.destroy(); account.destroy(); });
        return h('div', { style: 'display: flex; inline-size: 100%; block-size: 460px' }, sidebar.toElement(),
          h('div', { class: 'demo-card', style: 'flex: 1; display: grid; place-items: center' }, 'Application workspace'));
      }
    },
    {
      title: 'Expanded and minimized vertical states',
      blurb: 'Use the header control to minimize the same component. Its active route and open '
        + 'branch state survive the transition. The module-colored icon renderer is injected by '
        + 'the application, so Zx remains product-agnostic. The active route is a neutral fill '
        + 'with a heavier label — where you are, not something you picked — labels wrap to a second line instead of '
        + 'truncating, and a count that cannot fit a minimized target becomes a dot while the '
        + 'number stays in the item’s accessible name. The rail presents those same rows in a '
        + 'flyout — same icon gutter, same fill — so minimizing changes the width '
        + 'and not the vocabulary.',
      render: ({ cleanup, log }) => {
        const account = new AccountMenu(null, {
          account: { name: 'Ada Lovelace', secondary: 'ada@example.test' },
          items: [{ label: 'Settings', value: 'settings' }, '-', { label: 'Sign out', value: 'logout', danger: true }],
          placement: 'right-end'
        });
        const compactAccount = new AccountMenu(null, {
          compact: true,
          account: { name: 'Ada Lovelace', secondary: 'ada@example.test' },
          items: [{ label: 'Settings', value: 'settings' }, '-', { label: 'Sign out', value: 'logout', danger: true }],
          placement: 'right-end'
        });
        const sidebar = new AppSidebar(null, {
          header: h('strong', {}, 'Applications'),
          footer: account,
          railFooter: compactAccount,
          items: applicationItems(),
          active: 'contacts',
          expanded: ['accounts'],
          renderIcon: renderModuleIcon,
          onselect: (event) => { event.preventDefault(); log(`select ${event.detail.id}`); },
          oncollapsechange: ({ detail }) => log(detail.collapsed ? 'minimized' : 'expanded')
        });
        cleanup(() => { sidebar.destroy(); account.destroy(); compactAccount.destroy(); });
        return h('div', { style: 'block-size: 520px; display: flex' }, sidebar.toElement(),
          h('div', { class: 'demo-card', style: 'flex: 1; display: grid; place-items: center' }, 'Application workspace'));
      }
    },
    {
      title: 'Horizontal rail with descendant flyouts',
      blurb: 'Horizontal navigation is always minimized. Hover or focus Accounts, Belege & '
        + 'Rechnungen, or Projects to open its child destinations; Down Arrow moves keyboard '
        + 'focus into a top rail flyout. Projects › Tasks carries a third level, which opens a '
        + 'second flyout beside the first — Right Arrow moves into it, Left Arrow or Escape back '
        + 'out. A rail item whose flyout holds the active route takes the full text colour.',
      render: ({ cleanup, log }) => {
        const sidebar = new AppSidebar(null, {
          items: applicationItems(),
          orientation: 'horizontal',
          side: 'top',
          active: 'calendar',
          renderIcon: renderModuleIcon,
          onselect: (event) => { event.preventDefault(); log(`select ${event.detail.id}`); }
        });
        cleanup(() => sidebar.destroy());
        return h('div', { style: 'display: grid; gap: var(--zx-space-3)' }, sidebar.toElement(),
          h('div', { class: 'demo-card', style: 'min-block-size: 180px' }, 'Horizontal workspace'));
      }
    },
    {
      title: 'Row actions',
      blurb: 'actions on a destination gives its row its own commands, revealed while the row is '
        + 'pointed at, focused or current. Two show as icon buttons; past two, the first stays and '
        + 'the rest fold into a menu. Tab from a destination reaches its actions, a right-click or '
        + 'Shift+F10 lists them all, and each is named after its row (\u201cNew task: Payroll migration\u201d).',
      layout: 'stack',
      render: ({ cleanup, log }) => {
        const sidebar = new AppSidebar(null, {
          label: 'Projects',
          header: h('strong', {}, 'Projects'),
          collapsible: false,
          items: projectItems(log),
          active: 'website',
          onselect: (event) => { event.preventDefault(); log(`select ${event.detail.id}`); }
        });
        cleanup(() => sidebar.destroy());
        return h('div', { style: 'block-size: 220px; display: flex' }, sidebar.toElement(),
          h('div', { class: 'demo-card', style: 'flex: 1; display: grid; place-items: center' }, 'Project'));
      }
    },
    {
      title: 'Folders and search',
      blurb: 'search: true on a section puts a search button in its heading. It opens the section as a '
        + 'tree in a dialog, the current document selected. Typing filters the tree to the documents '
        + 'every word matches — in their name or a folder above — with the matches marked. Choosing one '
        + 'does what clicking it in the menu does, the same select event, and opens its folders here. '
        + 'openSearch() opens it from anywhere.',
      layout: 'stack',
      render: ({ cleanup, log }) => {
        const sidebar = new AppSidebar(null, {
          label: 'Documents',
          header: h('strong', {}, 'Documents'),
          collapsible: false,
          items: folderItems(),
          active: 'recent',
          onselect: (event) => {
            event.preventDefault();
            sidebar.setActive(event.detail.id);
            log(`select ${event.detail.id}`);
          },
          onbranchchange: (event) => log(`branchchange ${event.detail.ids.join(', ') || '(none)'}`)
        });
        cleanup(() => sidebar.destroy());
        const searchAll = button({ label: 'Search everything', icon: 'search', onclick: () => sidebar.openSearch() });
        return h('div', { style: 'block-size: 360px; display: flex; gap: var(--zx-space-4)' }, sidebar.toElement(),
          h('div', { class: 'demo-card', style: 'flex: 1; display: grid; place-items: center; align-content: center; gap: var(--zx-space-3)' },
            h('span', {}, 'Document'), searchAll));
      }
    },
    {
      title: 'Folders to go to, and to drop on',
      blurb: 'destination: true makes a folder somewhere to go: its row opens the folder\u2019s own page, '
        + 'and the button at its end opens and closes what it holds. droppable says which rows take '
        + 'what is dragged over them; the one that would take the drop is marked, itemdrop hands it '
        + 'over, and a closed folder opens when the drag rests on it. Dragging must not be the only '
        + 'way, so each document also has a \u201cMove to\u201d menu.',
      layout: 'stack',
      render: ({ cleanup, log }) => {
        const counts = { clients: 2, northwind: 5, contoso: 3, internal: 8, policies: 4 };
        const names = { clients: 'Clients', northwind: 'Northwind GmbH', contoso: 'Contoso Ltd.', internal: 'Internal', policies: 'Policies' };
        const rows = new Map();
        const file = (name, folder) => {
          rows.get(name)?.remove();
          counts[folder] += 1;
          sidebar.setBadge(folder, counts[folder]);
          log(`${name} \u2192 ${names[folder]}`);
        };
        const sidebar = new AppSidebar(null, {
          label: 'Documents',
          header: h('strong', {}, 'Documents'),
          collapsible: false,
          items: filingFolders(),
          active: 'recent',
          expanded: ['clients'],
          droppable: (item, event) => item.id in counts && event.dataTransfer.types.includes('text/plain'),
          onitemdrop: ({ detail }) => file(detail.event.dataTransfer.getData('text/plain'), detail.id),
          onselect: (event) => {
            event.preventDefault();
            sidebar.setActive(event.detail.id);
            log(`select ${event.detail.id}`);
          }
        });
        const menus = ['Framework contract.pdf', 'Travel policy.pdf', 'Offer 2026-114.pdf'].map((name) => {
          const menu = new MenuButton(null, {
            label: 'Move to',
            size: 'sm',
            items: Object.entries(names).map(([value, label]) => ({ label, value })),
            onselect: ({ detail }) => file(name, detail.value)
          });
          rows.set(name, h('li', {
            draggable: 'true',
            class: 'demo-card',
            style: 'display: flex; align-items: center; justify-content: space-between; gap: var(--zx-space-3); cursor: grab',
            ondragstart: (event) => event.dataTransfer.setData('text/plain', name)
          }, name, menu.toElement()));
          return menu;
        });
        cleanup(() => { menus.forEach((menu) => menu.destroy()); sidebar.destroy(); });
        return h('div', { style: 'min-block-size: 300px; display: flex; gap: var(--zx-space-4)' }, sidebar.toElement(),
          h('ul', { style: 'flex: 1; min-inline-size: 0; display: grid; align-content: start; gap: var(--zx-space-2); margin: 0; padding: 0; list-style: none' },
            [...rows.values()]));
      }
    },
    {
      title: 'Rows that switch something on',
      blurb: 'pressed on a row without a link makes it a toggle: a button with aria-pressed and the '
        + 'selected fill, beside the neutral fill of the current page. Several can be on at once. The '
        + 'application decides: here every choice of a filter calls setPressed(), which changes the row '
        + 'in place. Search the section for \u201cstarred\u201d: keywords find a row its label does not name.',
      layout: 'stack',
      render: ({ cleanup, log }) => {
        const on = { mine: true, late: false, flagged: false };
        const sidebar = new AppSidebar(null, {
          label: 'Tasks',
          header: h('strong', {}, 'Tasks'),
          collapsible: false,
          items: taskViews(),
          active: 'all',
          onselect: ({ detail }) => {
            if (detail.id in on) {
              on[detail.id] = !on[detail.id];
              sidebar.setPressed(detail.id, on[detail.id]);
            } else sidebar.setActive(detail.id);
            log(`${detail.id}: ${Object.keys(on).filter((id) => on[id]).join(', ') || 'no filter'}`);
          }
        });
        cleanup(() => sidebar.destroy());
        return h('div', { style: 'block-size: 300px; display: flex; gap: var(--zx-space-4)' }, sidebar.toElement(),
          h('div', { class: 'demo-card', style: 'flex: 1; display: grid; place-items: center' }, 'Tasks'));
      }
    },
    {
      title: 'Sections that fold',
      blurb: 'collapsible: true on a section makes its heading a button that folds its rows away; '
        + 'collapsed: true starts it closed. The arrow keys pass through the headings: Right opens '
        + 'one, Left closes it. A closed section over the current page keeps its label in the full '
        + 'text colour. sectionchange reports the closed sections, for an application that '
        + 'remembers them.',
      layout: 'stack',
      render: ({ cleanup, log }) => {
        const sidebar = new AppSidebar(null, {
          label: 'Workspace',
          header: h('strong', {}, 'Workspace'),
          collapsible: false,
          items: workspaceItems(),
          active: 'deals',
          onselect: (event) => {
            event.preventDefault();
            sidebar.setActive(event.detail.id);
            log(`select ${event.detail.id}`);
          },
          onsectionchange: (event) => log(`sectionchange closed: ${event.detail.ids.join(', ') || '(none)'}`)
        });
        cleanup(() => sidebar.destroy());
        const reveal = button({ label: 'Reveal Closed 2024', onclick: () => sidebar.reveal('closed-2024', { focus: true }) });
        return h('div', { style: 'block-size: 400px; display: flex; gap: var(--zx-space-4)' }, sidebar.toElement(),
          h('div', { class: 'demo-card', style: 'flex: 1; display: grid; place-items: center; align-content: center; gap: var(--zx-space-3)' },
            h('span', {}, 'Workspace'), reveal));
      }
    },
    {
      title: 'Agents as destinations',
      blurb: 'agent on an item draws an AgentAvatar in place of its icon — expanded and minimized, '
        + 'in rows and flyouts — sized by the slot. It shows the agent at rest: its activity is the '
        + 'face and the dot, never motion, and its word joins the control\'s accessible name '
        + '("Ledger, Needs you"). Redraw with setItems() when an activity changes.',
      layout: 'stack',
      render: ({ cleanup, log }) => {
        const expanded = new AppSidebar(null, {
          label: 'Agents', items: agentItems(), active: 'agt-orbit', collapsible: false,
          onselect: (event) => { event.preventDefault(); log(`select ${event.detail.id}`); }
        });
        const minimized = new AppSidebar(null, {
          label: 'Agents, minimized', items: agentItems(), active: 'agt-orbit', collapsed: true,
          onselect: (event) => { event.preventDefault(); log(`select ${event.detail.id}`); }
        });
        cleanup(() => [expanded, minimized].forEach((sidebar) => sidebar.destroy()));
        return h('div', { style: 'block-size: 320px; display: flex; gap: var(--zx-space-4)' },
          expanded.toElement(), minimized.toElement(),
          h('div', { class: 'demo-card', style: 'flex: 1; display: grid; place-items: center' }, 'Conversation'));
      }
    },
    {
      title: 'A column that does not minimize',
      blurb: 'collapsible: false removes the minimize control, for a navigation column the page '
        + 'lays out itself. getItems() hands the tree back as it was written: a destination '
        + 'without descendants has no children property.',
      layout: 'stack',
      render: ({ cleanup, log }) => {
        const sidebar = new AppSidebar(null, {
          label: 'Settings',
          header: h('strong', {}, 'Settings'),
          collapsible: false,
          items: settingsItems(),
          active: 'profile',
          expanded: ['workspace'],
          onselect: (event) => { event.preventDefault(); log(`select ${event.detail.id}`); }
        });
        cleanup(() => sidebar.destroy());
        const branches = sidebar.getItems().filter((item) => item.children).map((item) => item.id);
        log(`items with children: ${branches.join(', ')}`);
        return h('div', { style: 'block-size: 320px; display: flex' }, sidebar.toElement(),
          h('div', { class: 'demo-card', style: 'flex: 1; display: grid; place-items: center' }, 'Settings page'));
      }
    }
  ]
};
