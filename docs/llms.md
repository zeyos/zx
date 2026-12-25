# Xenon Design System (Zx) — agent reference

> Xenon is a dependency-free design system for browser applications; Zx is its product-agnostic
> vanilla-JavaScript implementation. ES2022 modules, WAI-ARIA-accessible native controls, semantic `--zx-*` design
> tokens (light/dark, one token-driven geometry), and lifecycle-safe components. Zero runtime dependencies.
> This file is the single, complete reference a coding agent needs to build UI with Zx. Read
> "Choosing what to build with" first: it maps every screen to a layout to start from, every job to
> its component, and lists the theme settings to decide. Each
> component below is wrapped in `<!-- doc:<name> -->` markers so tools can extract a single
> component's section (`website/docs.html` renders them as each component's Reference tab).
> A smaller first read is `docs/llms-small.txt` (under 8k tokens), and each section is also its own
> file, `docs/components/<name>.md`.

## Optional integration requirements

Zx has no package runtime dependencies and its source modules import no external runtime packages.
Optional integrations still need application-provided assets or clients. `Chart` draws through an
adapter: the built-in `SvgChartAdapter` draws bar, line, pie and doughnut charts as SVG with nothing
else loaded, and `Surface` draws its `chart` nodes with it by default; `ChartJsAdapter` draws any
Chart.js 4 type with a Chart.js the host supplies. Chart.js 4.5.1 is pinned as a development
dependency and copied to the documentation site's self-hosted vendor assets during its build; it is
not bundled into Zx.
Core icons use bundled SVG by default. Opting into Font Awesome requires host-loaded CSS or a kit.

## Mental model

Every visual component is an ES class extending `Component`, instantiated identically:

```js
import { Table, Dialog, Toggle } from '/assets/zx.esm.js'; // or window.zx.* from zx.global.js
const t = new Table(target, options);
```

- **`target`** — an `Element`, a selector string, or `null`. `null` means the component creates and
  **owns** its root element; retrieve it with `t.toElement()` (or `t.el`) and insert it. A non-null
  target is *enhanced in place* and restored on `destroy()`.
- **Options** — a plain object; each component declares `static defaults`. Never mutate the passed
  object. An option passed as `undefined` is an option not passed: it keeps the declared default,
  at the top level and inside `msg`, so a wrapper can forward `{ label: props.label }` without
  filtering unset props. `null` is a value and overrides the default. The merged options are
  frozen; change a live component through its methods (see "Using Zx from a framework").
- **Value/data** — set via constructor options and mutated via methods (`set`, `setData`, …);
  read via getters/methods (`.value`, `getValues()`, …).

## Events & lifecycle

- Subscribe with `t.on('change', fn)` (alias `addEvent`), `t.once(...)`, or an `on<type>` function
  **option** (`onchange`, `onrowclick`, …). Handlers receive a `CustomEvent`; read `event.detail`
  (always an object, e.g. `{ value, item }`).
- Every `emit` also dispatches a **bubbling, composed** `zx-<type>` `CustomEvent` on `t.el`, so
  `t.el.addEventListener('zx-change', …)` and event delegation work.
- Mutation boundaries may opt into honoring cancellation of that mirrored DOM event; Kanban's
  `zx-recordmove` does, so delegated hosts can veto a move without a component reference.
- `t.destroy()` aborts all listeners (one AbortController), unregisters the element, and removes an
  owned root. `Component.from(el)` returns the component for a root element (replaces the legacy
  `el.retrieve('com')`).

## Entry points

- ESM: `import { … } from '/assets/zx.esm.js'` (or `../src/index.js` in-repo, no build).
- Granular: `import { Slider } from '@zeyos/zx/src/components/slider/slider.js'` — one component
  rather than the whole library, for consumers running a bundler. Named imports from the package
  entry cost about the same, because a bundler drops what the application does not use. Measured with
  esbuild 0.28.1 (`--bundle --minify --format=esm --target=es2022`): `Slider` and `Toggle` from their
  own files bundle to about 51 kB (15 kB gzip), against about 56 kB (17 kB gzip) from the package
  entry; `button()` alone is 19 kB against 20 kB. The exception is `Field` and what draws fields
  (`Form`, `Fieldset`, `Questionnaire`, `ApprovalCard`, `Surface`): from the entry they bring every
  field type along, so `Form` alone is about 270 kB (73 kB gzip). The whole library is about 1.4 MB
  minified. Import `dist/zx.esm.js` (what `@zeyos/zx` resolves to), not `dist/zx.esm.min.js`: a bundler
  given the minified file keeps most of it (about 1 MB for one `button()`). The core modules
  are importable the same way — `setTranslator` from `@zeyos/zx/src/core/i18n.js`, `registerIcons`
  and `icon` from `@zeyos/zx/src/core/icons.js` — and they are the module instances the
  per-component files import, so a translator or a glyph registered there reaches every component
  imported granularly. `zx-css` does the same for the stylesheet.
- Global: `<script src="/assets/zx.global.js">` → `window.zx.*`.
- Styles: load `/assets/zx.css` once, or one of the stylesheets below.
- Build bundles with `npm run build` (esbuild). No build is needed to develop against `src/`.

Use one entry family for component instances and their registrations: source modules share the
source `Field` registry, while each distribution bundle contains its own classes and registry.
An adapter registered through a distribution bundle does not register a separately imported source
`Field`; import the related components from the same entry family.

### Stylesheets

| Load | It holds | Choose it when |
| --- | --- | --- |
| `@zeyos/zx/zx.css`, `zx.min.css` | the whole library | the default |
| a file written by `zx-css` | the core sheet and the components named, with what they depend on | an application uses a few components |
| `@zeyos/zx/zx.layered.css` | the whole library in `@layer zx` | the application's own CSS should win without specificity work |
| `@zeyos/zx/zx.core.css`, `zx.core.min.css` | tokens, base rules, icons, reading type | composing stylesheets by hand |
| `@zeyos/zx/src/components/select/select.css` | one component's own rules | composing stylesheets by hand |

**`zx-css`** ships with the package and runs on Node alone:

```sh
npx zx-css select table --out public/zx.css   # one stylesheet for these components
npx zx-css select table --out public/zx.css --min --layer
npx zx-css select table --list                # the files it contains, in order
```

The file starts with the core sheet, then every stylesheet the components reach, in `zx.css` order,
each once. A component reaches another by importing it, and by naming a `zx-<block>` class in the
source of any module it imports, because a component may draw another's markup without importing it.
A name is the file name of a stylesheet under `src/components/`: `select`, `progress-bar`,
`button` for `button()`, `layout` for `stack()` and `grid()`. An unknown name fails and lists the
known ones. Name what the page draws by hand as well: a `Form` that uses `type: 'zxselect'` needs
`form select`, because a field type is registered at run time, not imported — "Field widget types"
lists the name for every type. The print rules are not part of a subset: a page that prints loads
`@zeyos/zx/styles/print.css` after it.

**The layered build** puts the whole library in `@layer zx`, and an unlayered rule beats any layered
one whatever its specificity, so `button { padding: 0 }` overrides `.zx-btn[data-size="sm"]` with no
`!important`. The trade-off is that this holds for every unlayered rule on the page, not just the
application's: a reset or a third-party stylesheet that is not in a layer overrides Zx just as
easily. Choose `zx.layered.css` (or `zx-css --layer`) when the application controls the CSS on its
pages, and stay on `zx.css` when it does not. `!important` turns the other way round: one inside the
layer beats an unlayered one.

## Choosing what to build with

Three decisions come before any code: which **layout** the screen is, which **component** does
each job, and which **theme settings** the application pins. The library already answers most of
them. A screen that invents its own shell, table, menu, or colour is the exception to justify,
never the default — it costs the accessibility, keyboard map, theming, and print behaviour the
standard parts already have.

### Start from a layout, not a blank page

Every layout in the gallery (<https://zx.zeyos.com/layouts>, `layouts.html#<id>` opens one,
`layout.html#<id>` shows it alone) is a complete, working screen on one shared application shell,
and its source is public: `https://zx.zeyos.com/layouts/<id>.layout.js` with `<id>.layout.css`
(in the repository, `website/layouts/`). Open the closest one, keep its anatomy — the columns,
the pane headers, the toolbar, the drawers, the states, the keyboard map — and change the data,
the fields, and the copy.

The helpers a layout imports are public too, and meant to be copied beside application code
(they are documentation-site modules, not package exports; import them relatively):

- `layouts/kit.js` + `kit.css` — the shell: `.shell` and its columns, `paneHeader()`,
  `propList()`, `.list-row`, `.surface`, `suiteNav()` (module strip + module menu, with a
  `workspace` switcher), `adaptiveShell()` (every column stays reachable at any width),
  `shortcuts()` and `shortcutSheet()` (`?`), `toast()`, `loadChartJs()`.
- `layouts/overview.js` + `overview.css` — `createOverview()`: one toolbar over one record set
  shown as table, list, cards, gallery, or board; search; filters as editable chips with a Filters
  drawer; a View settings drawer; grouping, sorting, paging, selection and bulk actions; a base
  filter for tabs and scopes; split empty states. The record collection, CRM, and issue tracker
  are all this one composition.

Which layout a screen is:

| The screen | Start from | Not from |
| --- | --- | --- |
| A list of records of one type (companies, tickets, orders, files) | **Record collection** (`record-collection`) — the toolbar, chips, drawers and pager come with it | a bare `Table` under a heading |
| A list beside the record being edited | **Master–detail** (`master-detail`) | two unrelated panes |
| One record on its own page | **Record page** (`record-page`) | a form |
| Figures, charts, a period switch | **Dashboard** (`dashboard`) | cards of big numbers |
| Settings in sections | **Settings workspace** (`settings-workspace`) | one long form |
| Creating something in steps | **Record wizard** (`record-wizard`, vertical steps) or **Checkout wizard** (`checkout-wizard`, horizontal) | tabs |
| Conversations, triage | **Inbox** (`inbox`) or the **Mail** template | — |
| An assistant | **Agent chat** (`agent-chat`, one run with tools and approvals) or the **AI chat** template | a chat bubble list |
| Empty, loading, error, offline, confirmation | **System states** (`system-states`) — every screen needs these; copy them | ad-hoc messages |
| A whole application | the closest **template** below; they share one shell | a new shell |

Templates — complete applications with navigation, lists, records, and editors together:

| id | Screen | Use it for |
| --- | --- | --- |
| `mail` | Mail | a keyboard-first inbox: split streams, one-key triage, snooze, inline reply |
| `issue-tracker` | Issue tracker | work items grouped by status or on a board, chips, sub-items, activity, properties edited in place |
| `wiki` | Knowledge base | nested pages in spaces, a reading column with a live outline, comments, Markdown editing |
| `ai-chat` | AI chat | chat with an assistant: tool steps, sources, artifacts with versions, per-chat settings |
| `agent-workspace` | Agent workspace | a team of agents: roster with presence, plans and logs, approvals, a palette, a terminal |
| `invoice-editor` | Invoice editor | a document edited beside its live page, totals per rate, a send step that locks it |
| `item-inventory` | Item & inventory | one master-data record: levels per location, linked documents, tabbed settings, a log |
| `workflows` | Workflows | recurring processes as step flows: built, run, measured |
| `infrastructure` | Infrastructure | monitoring: health, alerts, traffic, drill-down to the unit |
| `crm` | CRM | companies, people, deals: editable collections with saved views, record pages, a stage board |

Patterns — single screens that recur in every application:

| id | Screen | What it shows |
| --- | --- | --- |
| `master-detail` | Master–detail | a filterable list beside the record being edited; save, revert, unsaved-change checks |
| `record-collection` | Record collection | one record type as table, list, cards, gallery, and board under one toolbar; filter chips and drawers |
| `dashboard` | Dashboard | figures, a chart, tabbed detail, one period switch redrawing all of it |
| `inbox` | Inbox | three panes: folders, conversations, the open thread with a reply |
| `record-page` | Record page | one record: summary header, tabs for lines, files and history, editable details |
| `agent-chat` | Agent chat | one agent run: plan, tool calls, an approval that holds it, a streamed answer with sources |
| `agent-canvas` | Agent canvas | every answer a `surface/1` document — figures and a chart, a review, forms, a questionnaire — with its JSON, versions and reply in a panel |
| `record-wizard` | Record wizard | creation in validated vertical steps with a running total and a review |
| `checkout-wizard` | Checkout wizard | a focused horizontal flow beside a live summary |
| `settings-workspace` | Settings workspace | personal settings in sections, saved together |
| `system-states` | System states | every empty, loading, error, and confirmation state, with an offline switch |
| `zeyos-invoices` | Invoices | a table and a form generated from a live schema, beside the module navigation |

Every application shares one shell: `AppSidebar` (or `ModuleBar` for the module level) with
`AccountMenu`, a `WorkspaceSwitcher` where users have several workspaces, a `Launcher` as the
command palette, `?` for the shortcut sheet, and `data-zx-theme` honoured throughout. Do not design
a second navigation.

### The component for the job

| Job | Use | Rather than |
| --- | --- | --- |
| Records the user scans, sorts, selects | `Table`; `TableView` when the same records also appear as cards or a board | a styled `<table>`, a list of `<div>`s |
| Records as cards or a gallery | `CardView` (`keyboard: 'roving'`, `groupBy`, `collapsibleGroups`) | `Card`s in a CSS grid |
| Records by stage, dragged between columns | `KanbanView` | — |
| One record set, several presentations, one state | `RecordView` family + `ListToolbar` + `ViewSettings` + `Pagination` — `createOverview()` wires them | three components with three states |
| The bar above a record view | `ListToolbar` (search, live count, view switch, badged tools) | a row of buttons |
| Sorting outside a header | `SortControl` | two selects |
| Paging | `Pagination` (`paginationRange()` for the numbers) | — |
| Filters, quick and client-side | `DataFilter` | — |
| Filters typed from a server's field metadata | `FilterPanel` (`mode: 'draft'|'live'`) | — |
| Filters the user composes, nested, serialisable | `Filter` (an AST; `parseFilterAst()`/`stringifyFilterAst()`) | — |
| A spreadsheet-like editable grid (lines, positions) | `Grid` (`Grid.BillingItems()`) | `Table` with `editMode` — that is for occasional cell edits |
| A tree | `TreeView` (one column) or `Finder` (Miller columns) | nested `<ul>`s |
| Events over time | `Calendar` (agenda, day, week, month, year) | — |
| One number with context | `StatTile` (delta, sparkline, loading; plain and one leading for a record's figures) | a card with a big figure |
| A chart | `Chart` with `SvgChartAdapter` (bar, line, pie, doughnut; no dependency), or `ChartJsAdapter` for other types (Chart.js injected, never bundled) | a hand-drawn SVG |
| A linked record inline | `EntityRef` | a link |
| Files | `FileItem` / `FileList`; uploading: `FieldUpload` | — |
| History, comments, a feed | `ActivityItem` / `ActivityList` | — |
| Choose one of many | `Select` (`filter: 'local'` or async for long lists; `Select.entity()` for records; `Select.priority()` / `Select.status()` presets); native radios for a handful of visible options | a custom dropdown |
| Choose many | `TagPicker` (identity, colour, icons), `Checklist` (a plain list) | — |
| On or off | `Toggle` (takes effect at once), `CheckButton` (a mode in a toolbar), a native checkbox inside a form | — |
| Search | `Search` | an input with an icon |
| Number, date, time, range | `NumberField`, `Datebox` / `DateTimeBox`, `Timebox`, `DateRangeBox`, `Slider`, `Rating` | plain inputs |
| A form | `Form` → `Fieldset` → `Field` (the type registry); `Questionnaire` for one question at a time | hand-laid inputs |
| Structured text, code | `CodeEditor` | a textarea |
| Repeating values | `ValueList`, `MultiValueEditor` | — |
| Confirm, alert, prompt | `Dialog.confirm()` / `Dialog.alert()` / `Dialog.prompt()` (Promises) | `window.confirm` |
| A task in a window | `Dialog` (header, footer, buttons); `Modal` is the bare surface | — |
| Edit without leaving the list | `Sheet` (`side: 'end'`); drill-down: `SheetStack`; a persistent pane: `Dock` | a dialog |
| Transient status | `Message.success()` / `.info()` / `.warning()` / `.error()` (toasts); inline `Message` for a region | an alert bar built by hand |
| Actions on a thing | `MenuButton`; `ContextMenu` (right-click and Shift+F10; one instance per table via `selector`) | a floating `<div>` |
| Anchored content, hints | `Dropdown`; `tooltip()` / `describe()` | `title` attributes alone |
| A row of actions | `Toolbar` (overflow menu, one Tab stop) | a flex row of buttons |
| Navigation | `AppSidebar` (tree, sections, `layout: 'modules'`), `ModuleBar`, `NavigationBar`, `Tabbox` (in-page), `Breadcrumb` (where am I), `Stepper` (a sequence) | — |
| Commands by keyboard | `Launcher` | — |
| Account and workspace | `AccountMenu`, `WorkspaceSwitcher` | — |
| Grouping content | `Card`, `Panel` (actions in the header or footer), `Groupbox`, `MasterPanel`, `SplitView`, `stack()` / `grid()` / `aspect()` | ad-hoc wrappers |
| Identity and status marks | `Avatar`, `AppIcon`, `badge()` (`kind` says how it is doing, `tone` what it is) | coloured spans |
| Nothing yet, loading, failed | `emptyState()`, `skeleton()` / `skeletonText()` / `skeletonTable()`, `InlineLoading`, `spinner()`, `ProgressBar` | a blank area |
| Ambient colour behind a hero, a login, a launcher | `Aurora` | CSS gradients |
| Icons | `icon(name)` — the bundled set or Font Awesome, whichever the application opted into | inline SVG |

### Theming decisions

Decide these once per application, in this order, and express each as the attribute or token
the library already reads — never as component CSS:

1. **Theme** — `data-zx-theme="auto"` unless the product pins `light` or `dark`. Both must work; a
   region may differ from the page.
2. **Accent** — a preset (`data-zx-preset="zx|zeyos|ocean|violet|rose|slate|folio"`) or a five-stop
   `--zx-accent-300…700` ramp built in the theme studio (<https://zx.zeyos.com/theme.html>), which
   exports the CSS. Never a one-off colour on a button.
3. **Geometry** — the rhythm is three tokens on `:root` (or on a dense region): `--zx-space-unit`,
   `--zx-control-height`, `--zx-radius`. Dense data tools sit around 3.5px / 28px; comfortable
   products around 4.5px / 32–34px. Never a per-component size. Data rows follow the control
   height through `--zx-row-height`; set it only to make rows tighter or more relaxed than that.
4. **Material** — how surfaces answer light, exported from the studio as token overrides (there
   is no attribute). `Glass` (the default: a thin lit pane), `Deep glass` (a thick one), `Frost`
   (milk glass for reading surfaces), `Smoke` (tinted glass that darkens the scene; dark-first
   products), `Paper`, `Satin` and `Enamel` (opaque: matte, brushed or glazed; no blur, so they
   render cheaply and never depend on what is behind them), or `Flat`. `Aurora` supplies the light glass responds to. Reduced-transparency,
   high-contrast, forced-colour and unsupported-filter environments fall back to solid surfaces on
   their own.
5. **Motion** — `data-zx-motion="reduced"` is the only switch; own transitions use `--zx-dur-*`
   (`fast`, `base`, `slow`), `--zx-ease`, `--zx-ease-enter`, `--zx-ease-spring`, `--zx-ease-drawer`;
   whatever animates in animates out, one duration step shorter.
6. **Colour roles** — `--zx-color-tone-*` for categories (tags, modules, avatars),
   `--zx-color-danger|warning|success|info` for status, `--zx-color-bg-current` for "you are here"
   and `--zx-color-bg-selected` for "what you picked", `--zx-color-bg-chrome` for navigation and
   inspector columns. A module's colour is its `tone` on `ModuleBar`. A product's own colour is a
   role overridden once on `:root`, `light-dark(<light>, <dark>)` where the appearances differ —
   never per theme attribute (see **Override once**).
7. **Type** — two registers. Interface type is `--zx-font-sans`, `--zx-font-mono` and
   `--zx-text-base` (every `--zx-text-*` step derives from it). Reading type is a second, separate
   decision for authored content in `.zx-prose`: `--zx-font-prose` (a serif here leaves the
   interface alone), `--zx-prose-size`, `--zx-prose-measure`.
8. **Content** — wrap authored text (a document, notes, a message body, an assistant's answer) in
   `.zx-prose`; set emphasis apart with `.zx-callout` (neutral unless it is a status or a
   category). Never style headings and paragraphs per screen.
9. **Fields** — `data-zx-fields="quiet"` on property panels (no border or fill until hovered or
   focused).
10. **Print** — works without work; keep status badges, hide chrome. Nothing to add.
11. **Markup-first pages** — `defineElements()` for `<zx-*>` custom elements where templates are
    authored as HTML.

### Never

- No raw colours (`#hex`, `rgb()`, named), no tier-1 tokens (`--zx-gray-*`, `--zx-emerald-*`,
  `--zx-tone-*`), no hard-coded sizes the geometry tokens cover.
- No application CSS on component internals (`.zx-<component>__<part>` selectors); override a
  token, or use a published hook.
- No hand-built dropdowns, menus, dialogs, tooltips, tables, date pickers, or toasts.
- No `innerHTML` with data; `h()` and text nodes.
- No state classes; state is ARIA and `data-state`, which the stylesheets already match.
- No second shell, second navigation, or second keyboard convention inside one application.

## Theming

Load `zx.css`, then set the theme on any ancestor (usually `<html>`):

```html
<html data-zx-theme="dark">
```

Themes: `light` | `dark` | `auto` (follows OS).

**One geometry.** Spacing steps are multiples of one unit
(`--zx-space-unit`, 4px: `--zx-space-1…8` = 4/8/12/16/20/24/32/40px), radius steps are fractions of
one base (`--zx-radius`, 4px: `-sm/-md/-lg/-xl` = 2/3/4/6px; `-full` only for shapes whose roundness
is the meaning — status pills, avatars, toggles; a tag takes `-md`; `-panel` is the corner of a panel that holds rounded
items, a menu or a listbox, concentric with them: the item corner plus the inset between them, 6px
at the default and square when the base is 0), and controls are `--zx-control-height` (30px) tall.
A data row — a table row, a single-line list row — is `--zx-row-height`, derived from the control
height (36px at the default), so every list on a screen shares one rhythm and a tighter product is
still one decision. Type is one base: `--zx-text-base` (14px) with every `--zx-text-*` step derived
from it (12 / 13 / 14 / 16 / 18 / 24 / 30px at the default), so changing the base keeps the
hierarchy; setting `--zx-text-md` alone still moves only the control size.
To tighten or loosen an application, override those tokens on `:root` or on any region. The
geometry and material tokens (control size, radius, spacing, blur and glass filters, durations,
easings, the type scale) are declared on `:root` only, never on a `[data-zx-theme]` element, so an
override on `:root` reaches nested light and dark regions alike — and colours work the same way
(see **Override once**):

```css
:root { --zx-space-unit: 3.5px; --zx-control-height: 28px; }
```

**Fields on touch screens.** A phone browser zooms the page into a field whose text is smaller than
16px and does not zoom back out. So on a touch screen (`pointer: coarse`) `--zx-input-font-size` is
16px, or the control size where that is larger, and every text input, text area and native select reads
it, those inside components included; buttons, labels and rows keep their size. Elsewhere it is not set
and a field has the control size. Set it on `:root` to choose a size of your own for all devices, or to
`initial` to have the control size on touch screens too. A field with its own `font-size` in your CSS
takes it as `font-size: var(--zx-input-font-size, <your size>)`.

**Override once.** Every colour role is declared once, on `:root`; a theme element sets only
`color-scheme`, which picks the half of each `light-dark()` pair it reads. So a colour override
belongs on `:root` as well, written as `light-dark(<light>, <dark>)` where the two appearances
differ, and it reaches light, dark, auto and every nested region alike — together with everything
derived from it (hover, current, the glass and overlay tiers, and the tone tints follow
`--zx-color-text` and `--zx-color-bg-surface`) and every material the theme studio exports:

```css
:root {
  --zx-color-bg-page: light-dark(#f7f8fa, #14161b);
  --zx-color-text-muted: light-dark(#5b6170, #a3a9b6);
}
```

A value without `light-dark()` applies to both appearances. The accent is a ramp, not a role: set
`--zx-accent-300…700` (or use a preset) and each appearance takes its own stop. A nested
`data-zx-preset` region restates the roles that read that ramp (`--zx-color-accent*`,
`--zx-color-bg-selected`, `--zx-color-ring`, `--zx-focus-ring`, `--zx-color-overlay-selected`, the
overlay images), so an override of one of those meant to reach such a region too is written
`:root, [data-zx-preset] { … }`. Never register a colour role with `@property`: a registered colour
resolves where it is declared and stops following the region. Script that needs a role's value
reads a probe element's computed `color`, not the property's text, which may be a `light-dark()`
pair that a canvas cannot parse. `light-dark()` needs a 2024 browser; older ones read Xenon's own
per-theme fallback, where a `:root` override stops at a nested theme region, so an application that
supports them puts its own `light-dark()` overrides inside `@supports (color: light-dark(#000,
#fff))`.

**Accent presets.** A second, orthogonal attribute picks the accent ramp:
`data-zx-preset="zx" | "zeyos" | "ocean" | "violet" | "rose" | "slate" | "folio"` (`zx` is the default and
need not be set). A preset repoints five tier-1 tokens — `--zx-accent-300` … `--zx-accent-700` —
and the semantic tier takes its own stop per polarity (600/700 on light surfaces, 300/400/500 on
dark), so one five-line block rethemes light, dark, and auto together. Status colours are not part
of a preset. Define your own the same way, or build one at `/theme.html` (the theme studio, which
renders every component family live and exports the CSS):

```css
:root {
  --zx-accent-300: #c4b4ff; --zx-accent-400: #a684ff; --zx-accent-500: #8e51ff;
  --zx-accent-600: #7f22fe; --zx-accent-700: #7008e7;
}
```

Keep the 600 stop at 4.5:1 or better against white and the 400 stop at 4.5:1 against the dark page
— that is what makes `--zx-color-on-accent` legible without being restated per theme.

The theme studio treats those stable IDs as complete recipes: selecting a preset also changes its
spacing unit, neutral tint, radius, control height, base text size, font stack, and material strength.
Its **Material** control is CSS-first: eight materials, each a set of token overrides (there is no
attribute), composed from six per-theme *ingredients* the stylesheet declares —
`--zx-color-glass-rim` and `-ring` (the lit top edge and the hairline inner ring), `-lift` (white
laid on a pane from its top edge, which makes it read as lit rather than tinted), `-shade` (the
pane's own body: a veil over the scene, white in light and black in dark, that bounds what the
scene can do to text contrast), `-edge` (the cut outer line a pane needs against a dark scene) and
`-tint` (smoked glass) — plus `--zx-glass-grain`, a faint grey tooth. One recipe therefore
serves light and dark alike. **Glass**, the stylesheet default, is a thin lit pane: its light sits
on the edge, never as a wash on its face, and the filter saturates so colour behind survives the
blur. **Deep glass** is a thick pane — a double rim with an inner glow, one narrow specular band,
more refraction, a fine grain. **Frost** is milk glass: heavy diffusion, almost no reflection, text
as on paper. **Smoke** is tinted glass that darkens what is behind it (sunglass glass in dark).
**Paper** is opaque and matte, depth from a contact shadow and a modest cast; **Satin** is opaque
and brushed, a soft sheen across raised surfaces and a bright rim on controls; **Enamel** is an
opaque body under a glossy coat, a narrow highlight along the top edge and a darker foot, for
terminals and consoles where text backing must be certain. None of the three filters anything,
so they render cheaply and survive every fallback unchanged. **Flat** is the opaque semantic
surfaces. Aurora is
the independent ambient canvas layer; material is how surfaces respond to that light. The shared
recipe applies to AppIcons, ordinary controls, persistent chrome, raised cards, and every transient
overlay: Dropdown, ContextMenu, MenuButton, AccountMenu, AppRail flyouts, Select, TagPicker, date
pickers, tooltips, column menus, and toasts use `--zx-color-overlay-surface`; Launcher, Modal,
Dialog, and overlay Sheets use the calmer `--zx-color-overlay-panel`. The modal backdrop is a
separate material token so it does not erase the light the panel should refract. A docked Sheet is
layout rather than an overlay and becomes opaque, as do dense data surfaces. Reduced-transparency,
increased-contrast, forced-colour, and unsupported-filter environments restore solid surfaces.
Top-layer components remain DOM children of their nearest Zx theme scope, so a theme or material
set on an application region continues to inherit through its menus, dialogs, tooltips, and toasts.

Define a product theme as an accent ramp (a preset) plus **semantic** token overrides, each declared
once on `:root` as above — not under a `[data-zx-theme="name"]` selector, which would stop at the
first nested region:
`--zx-color-bg-page/surface/raised/control/muted/hover/selected`, `--zx-color-bg-current` (the
neutral "you are here" fill of the current nav item, row, tab, or pressed toggle — never the
accent), `--zx-color-bg-chrome` (navigation and inspector columns, one tone off the canvas),
`--zx-color-text-chrome` (navigation labels at rest, one ink step under the content and above 7:1;
hover, focus and the current item take the full text colour), `--zx-color-border-chrome` (the line
where a chrome column meets the canvas: none in light, where the tone step separates them; a
hairline in dark, under `prefers-contrast: more`, and in forced colours),
`--zx-color-glass-chrome/surface`,
`--zx-color-overlay-surface/panel/backdrop/border/hover/selected/divider/scrim`,
`--zx-overlay-surface-image/toast-image/panel-image`,
`--zx-color-border(-subtle/-strong/-control)` (subtle for row and grid dividers),
`--zx-color-text(-muted/-subtle/-placeholder)` (subtle for icons and non-essential meta),
`--zx-color-accent(-hover/-subtle)/on-accent`, `--zx-color-accent-solid(-hover/-active)` with
`--zx-color-on-accent-solid` (the one filled primary button per screen),
`--zx-color-danger/warning/success/info(+ -bg)`, the categorical tone palette
`--zx-color-tone-{blue,teal,green,amber,orange,red,pink,violet,slate}-bg/-fg` (tags, chips, icon
tiles, avatars — neither the accent nor a status) and `-solid` (a solid identity fill, such as a
module tile, that the white icon glyph reads on at 3:1 in both themes), the chart series
`--zx-color-chart-1…8`,
`--zx-color-ring` with `--zx-focus-ring` (keyboard focus; see **Focus** below),
`--zx-control-height/-radius`, `--zx-input-font-size` (fields; 16px on touch screens),
`--zx-space-*`, `--zx-radius-*`, `--zx-text-*` (`-3xl` for document titles), `--zx-weight-medium/-semibold`, `--zx-tracking-tight/-title`. Never
use tier-1 palette tokens (`--zx-gray-*`, `--zx-green-*`, `--zx-emerald-*`, `--zx-tone-*`) or raw
color literals in application/component CSS. Prefer the least-specific override that works (global
token → then, if needed, a component style).

**Focus.** Keyboard focus is one quiet line: `--zx-focus-ring` is a single 2px spread shadow in
`--zx-color-ring` (the accent, at the stop each theme reads as text), opaque, so it clears the 3:1
a focus indicator needs against everything it sits on — the page, the chrome, a card, a raised
panel, a current row and a selected row — in both themes, under every preset and tint, and for any
custom ramp that keeps the promise above. Being one shadow, it works both ways round:
`box-shadow: var(--zx-focus-ring)` draws it around a control, `box-shadow: inset
var(--zx-focus-ring)` inside a row, a tab, or a cell. Combine it by listing it after the
element's own shadows (`var(--zx-focus-ring), var(--zx-drag-shadow)`), with any `inset` layer
first, since `inset` belongs to one shadow of a list rather than to the list. Where the focused
element is itself an accent fill — a primary button, a chosen day — the ring would only make it
look larger, so lead with a 1px line in the fill's ink: `box-shadow: inset 0 0 0 1px
var(--zx-color-on-accent-solid), var(--zx-focus-ring)` (`--zx-color-on-accent` on a
`--zx-color-accent` fill). Leave the outline transparent rather than removing it: forced colours
drop every shadow and paint that outline in the system highlight instead. A product that restyles
the ring keeps it one shadow, at least 2px, and at 3:1; to recolour it, set `--zx-color-ring`.
The ring marks controls only: an element that takes focus without being one carries
`data-zx-focus` (see **Focus targets** in the tokens reference).

**Print.** `zx.css` imports `styles/print.css` last. It releases sticky headers and scroll
containers, drops fills, shadows, zebra striping and focus rings, hides overlays and navigation
chrome, repeats table headers across pages, keeps cards and rows from breaking, and prints link
URLs in prose but never inside a table cell or on a button. Status badges keep their colour,
because there it carries meaning beside the word. An application that pins `data-zx-theme="dark"`
still prints the dark token set; `auto` resolves to light under `@media print` and is unaffected.

**Motion.** Motion is a setting, beside the theme: put `data-zx-motion="reduced"` on `<html>` (or
on any region) to stop movement inside it. There, every `--zx-dur-*` token is `0ms` and a base rule
collapses CSS animations and transitions to their end state — menus still open, toasts still leave,
a spinner stops turning. The operating system's reduced-motion preference does the same for the
whole page. There is no value that turns motion back on: someone who asked their system for less
motion gets less, whatever an application or region says. Apply the attribute before first paint
(the documentation site stores it with the theme). Code that animates in script asks
`prefersReducedMotion(element?)` — true under the system preference or inside a reduced region,
across shadow roots — and subscribes with `watchMotion(element, (reduced) => …, {signal, immediate})`,
which returns a disposer; Chart already does. Name motion with the tokens rather than inventing
it. Three durations: `--zx-dur-fast` (120ms) for colour, state changes and every opacity fade;
`--zx-dur-base` (180ms) for the entrance of a small surface — a menu, a tooltip, a toast;
`--zx-dur-slow` (280ms) for the entrance of a large surface — a dialog, a sheet, a stack — and for
layout motion. Whatever animates in animates out, one step shorter (`slow` → `base`, `base` →
`fast`) on `--zx-ease`; an entrance fades on `fast` and moves on its own step, so it is visible at
once and settles after. The curves: `--zx-ease` for state changes, fades and exits;
`--zx-ease-enter` for the transform of anything entering or moving (the same body with a gentle
first frame, so movement never jumps); `--zx-ease-spring` (a small overshoot) for things that pop
in; `--zx-ease-drawer` (a decisive ease-out) for panels that slide, as Sheet does. Layout properties
(heights, grid rows) animate only on a single bounded element — a disclosure, a message stack. A held compact
control shrinks to `--zx-press-scale` (`.97`, `1` under reduced motion) and eases back. Lift an item
being dragged with `--zx-drag-shadow`, as KanbanView's drag preview and keyboard-grabbed card do.

## Requests — `Http`

Zx ships a minimal `Http` client for ad-hoc requests that sit outside an application's own data
layer. `Http.request(path, options)` accepts a caller `signal` and multipart `paramName` (default
`'files'`). Caller cancellation aborts the request; the client's timeout rejects with
`TimeoutError`. Envelopes with `error: false`, `0`, `null`, or no error return `result`; string and
object errors reject.

## Using Zx from a framework

The class API is imperative: `new Component(target, options)` builds DOM, methods change it, and
`destroy()` takes it away. A framework component wraps that in its mount and unmount hooks. The
`<zx-*>` elements (next section) are the alternative where a framework should render a tag and
set properties instead.

**Mount and unmount.** Create the component when the host element exists and destroy it when the
host goes away. Nothing else is needed for cleanup: `destroy()` aborts every listener, removes a
root the component created, and restores a target it enhanced.

```jsx
// React
import { useEffect, useRef } from 'react';
import { Toggle } from '@zeyos/zx';

export function ZxToggle({ checked, label, onChange }) {
  const host = useRef(null);
  const toggle = useRef(null);
  const handler = useRef(onChange);
  handler.current = onChange;

  useEffect(() => {
    const instance = new Toggle(null, { checked, label });
    instance.on('change', (event) => handler.current?.(event.detail.checked));
    host.current.append(instance.toElement());
    toggle.current = instance;
    return () => { instance.destroy(); toggle.current = null; };
  }, []);

  // Props that arrive later go through setters.
  // `silent` keeps the write from coming back as a `change` event.
  useEffect(() => {
    toggle.current?.set(Boolean(checked), { silent: true });
  }, [checked]);
  useEffect(() => {
    toggle.current?.setLabel(label ?? null);
  }, [label]);

  return <span ref={host} />;
}
```

```vue
<!-- Vue -->
<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Toggle } from '@zeyos/zx';

const props = defineProps({ modelValue: Boolean, label: String });
const emit = defineEmits(['update:modelValue']);
const host = ref(null);
let toggle = null;

onMounted(() => {
  toggle = new Toggle(null, { checked: props.modelValue, label: props.label });
  toggle.on('change', (event) => emit('update:modelValue', event.detail.checked));
  host.value.append(toggle.toElement());
});
watch(() => props.modelValue, (value) => toggle?.set(Boolean(value), { silent: true }));
watch(() => props.label, (value) => toggle?.setLabel(value ?? null));
onBeforeUnmount(() => { toggle?.destroy(); toggle = null; });
</script>

<template><span ref="host" /></template>
```

- **Target `null`, then append.** The component owns its root and `destroy()` removes it, so the
  framework's own element is left exactly as it rendered it. Passing the framework's element as the
  target enhances it in place — Zx then writes classes, attributes and children the framework did
  not render, and puts them back on `destroy()`. A Groupbox given anything but a `<details>`
  replaces that element in the document with one until it is destroyed, so give it `null`.
- **Unset props.** `{ label: props.label }` with the prop unset passes `undefined`, which keeps
  the default. Pass `null` to mean "none".
- **Events.** Subscribe with `on()` or an `on<type>` option; both end with `destroy()`. Read the
  current callback from a ref, as above, instead of re-creating the component when a callback's
  identity changes.

**The effect runs twice in development.** React's StrictMode mounts, unmounts, and mounts again;
a component created in the first mount and not destroyed in its cleanup is a second set of DOM and
listeners beside the first. Returning `destroy()` from the effect is the whole fix, and it is safe
to call more than once. Where a component enhances an existing element and the code cannot be sure
the previous one is gone, `Component.from(element)` returns the component registered on a root
element, or null: `Component.from(element)?.destroy()` before constructing. Floating toasts
outlive the code that showed them; a view that unmounts its themed shell while toasts are on
screen calls `Message.disposeRegion(shell)` in the same cleanup.

**Framework content inside a component.** Options such as a Dialog's, Sheet's, Modal's, Panel's or
Card's `content`, and a Panel's or Card's `footer`, take a DOM node. Create an element, hand it to
the component, and let the framework render into it through a portal, so the content stays part
of the framework's tree (context, events, updates) while Zx decides where it sits:

```jsx
// React
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Dialog } from '@zeyos/zx';

export function ZxDialog({ open, title, onClose, children }) {
  const [body] = useState(() => document.createElement('div'));
  const [dialog, setDialog] = useState(null);
  const closed = useRef(onClose);
  closed.current = onClose;

  useEffect(() => {
    const instance = new Dialog(null, { title, content: body });
    instance.on('close', () => closed.current?.());
    setDialog(instance);
    return () => instance.destroy();
  }, []);

  useEffect(() => { dialog?.setTitle(title ?? ''); }, [dialog, title]);
  useEffect(() => {
    if (!dialog || dialog.isOpen() === Boolean(open)) return;
    if (open) dialog.open(); else dialog.close();
  }, [dialog, open]);

  return createPortal(children, body);
}
```

In Vue the same element is the target of `<Teleport :to="body">`. Do not let the framework render
into an element the component fills itself (a table body, a select's list): the next render of
either side removes the other's nodes. Cell and item renderers (`render`, `renderCard`, …) return
nodes; build those with the framework only if it can render into a detached element you create.

**Controlled wrappers.** A wrapper that owns the value writes it down with a setter and hears it
back through an event, and the two must not chase each other:

- Write with `{ silent: true }` where the setter takes it — `set(value, { silent })` on Toggle,
  CheckButton, Select and the other value controls, `Table#setSort(id, dir, { silent })`,
  `Table#setExpanded(ids, { silent })` — so the write raises no event. Check the method's
  signature: not every setter emits, and not every one that does takes `silent`.
- Compare before writing an open state: `if (dialog.isOpen() !== open)`. `open()` and `close()`
  emit, and `close` after a programmatic `close()` would otherwise be reported back as the user's.
- Which options have a setter is stated per option: the documentation's Options tables carry a
  **Change** column, generated into `docs/api.json` as `update: { methods: ['setTitle()'] }` or
  `update: { rebuild: true }`. `rebuild` means the option is read at construction — destroy the
  component and create it again with the new options (in React, a `key` made of those options does
  it). An option with neither is not stated: look for a method under another name before
  rebuilding.

**Groupbox reports `open` and `close` later.** Groupbox is a native `<details>`; its events come
from the element's `toggle` event, which the browser dispatches in a later task, after the click
that changed the state. Between the two, `isOpen()` already reports the new state and the wrapper's
`open` prop still holds the old one. A wrapper that writes its prop back on every render —
`open ? box.open() : box.close()` — therefore reverts the reader's click whenever anything
re-renders in that gap, and then receives no event at all, because the state is back where it was.
Write `open` only when the prop itself changes, and take the state from the event:

```jsx
useEffect(() => {                      // runs when the prop changes, not on every render
  if (box.current && box.current.isOpen() !== open) {
    if (open) box.current.open(); else box.current.close();
  }
}, [open]);
// constructed with: onopen: () => setOpen(true), onclose: () => setOpen(false)
```

A programmatic `open()` or `close()` is reported the same way, one task later, and has no
`silent` form; setting the state to what it already is reports nothing.

**Chart creates its engine when it can be measured.** `new Chart(...)` followed by
`chart.getInstance()` in the same effect returns the engine only if the chart is already in the
document and laid out; a chart appended later creates it then. Listen for `ready` (the `onready`
option) to reach the engine, or call `getInstance()` after appending, which creates it on the
spot. `setLoading(true)` and `setError()` destroy the engine and a later `setData()`,
`setLoading(false)` or `clearError()` creates a new one and fires `ready` again, so never keep the
instance across them. Theme changes reach the engine without a call.

**Testing under jsdom.** The components construct, open, close and destroy in a DOM without
layout or top layer:

- Modal, Dialog, Sheet and Launcher fall back to the `open` attribute where `showModal()` or
  `showPopover()` is missing. `open()`, `close(result)`, `isOpen()`, Escape, `cancel`, the `open`
  and `close` events and `destroy()` behave as in a browser. There is no top layer, no inert
  page, no backdrop, and no `aria-modal` in the fallback, so a test cannot assert focus
  containment or that the rest of the page is unreachable — use a browser for those. `close` is
  reported asynchronously, as in a browser: `await` a tick before asserting on it.
- `Table` with `virtual: true` works without `ResizeObserver`: it draws for an assumed row height
  (36px) and viewport. Stepper keeps every connector, and Chart creates its engine as soon as it
  has data, since nothing will ever report a size.
- Everything measured is zero, so assertions on geometry (pinned-column offsets, a wrapped
  stepper, an overflow menu) belong in a browser test.

## Custom elements

`defineElements()` (not auto-called) registers light-DOM `<zx-*>` wrappers with attribute↔option
reflection and ElementInternals form association: `<zx-toggle>`, `<zx-check-button>`, `<zx-select>`,
`<zx-checklist>`, `<zx-datebox>`, `<zx-timebox>`, `<zx-search>`, `<zx-groupbox>`, `<zx-tabbox>`,
`<zx-table>`, `<zx-dialog>`. The agent kit and the data views are elements too, with forwarded
methods and events under their plain names: `<zx-agent-thread>`, `<zx-composer>`, `<zx-block-view>`,
`<zx-run-trace>`, `<zx-approval-card>`, `<zx-source-list>`, `<zx-run-status>`, `<zx-card-view>`,
`<zx-kanban-view>`, `<zx-tree>`, `<zx-chart>`.

---

# Components

Each component is `new Component(target, options)`. Events are the component-level names (also
dispatched as bubbling `zx-<name>` on the root). Detail is always an object.

<!-- doc:prose -->
### Prose — `.zx-prose` and `.zx-callout`

The reading register: a class, not a component, that sets authored content — a document, a
record's notes, a message body, an assistant's answer — in the reading tokens rather than the
interface ones. Write plain HTML inside it: `h1`–`h4`, `p`, `ul`/`ol`, `blockquote`, `hr`, links,
inline `code`, `pre`, `kbd`, `mark`, tables, `figure`/`figcaption`, `img`.

- **Tokens** — `--zx-font-prose` (the interface stack by default; a serif here leaves the interface
  alone), `--zx-prose-size` (16px, `--zx-text-lg`), `--zx-prose-leading` (1.7), `--zx-prose-measure`
  (62ch, the reading width). Headings scale with the reading size and read `--zx-weight-title`.
- **Attributes** — `data-size="sm"` sets prose at the interface size, for comments, previews, and
  panels; `data-zx-measure="full"` drops the measure where the column already sets the width.
- **Rhythm** — one gap between blocks, more above a heading and less below it; links in the body
  colour over a quiet underline, accent on hover; tables without a frame, a muted header over
  hairline rows, `data-align="end"` cells in tabular figures.
- **Content colour** — a bare `mark` highlights in the amber tone; `mark[data-tone]` in any of the
  nine tones; a bare `span[data-tone]` colours its text, and `data-fill` highlights it as well.
- **Callout** — `.zx-callout` with an optional `.zx-callout__icon` and a `.zx-callout__body`
  (`.zx-callout__title` for a bold first line): a tinted fill, no frame, at the interface size.
  Neutral by default, because most callouts are emphasis; `data-kind="info|success|warning|danger"`
  makes it a status and `data-tone` a category. Works inside or outside prose.
- **Specificity** — every rule is `.zx-prose` plus `:where()`, and the stylesheet loads before the
  components, so a badge, an entity reference, or a table placed in prose keeps its own styles,
  while an application's bare element reset cannot undo the rhythm.
- **Section links** — `proseAnchors(root, options)` ends every `h2`–`h4` with an `id` inside a
  `.zx-prose` under `root` with a small link to itself (`a.zx-prose__anchor`, "Copy link to …").
  It shows while the heading is pointed at or the link has focus (and always on a touch screen or
  under a contrast preference). A click copies the address with the section's hash — the current
  address by default, `href(id)` to build another — and confirms with a tick and a polite "Link
  copied"; it never changes the location, and a middle or modified click is left to the browser.
  Options: `selector`, `label` (`%1` is the heading), `title`, `feedback`, `feedbackDuration`,
  `href`, `oncopy(url, copied)`. It returns `{refresh(), destroy()}`: call `refresh()` after
  re-rendering the content. Headings without an id are skipped — give the ones worth linking a
  stable id. `sectionHref(base, id)` builds the address.
<!-- /doc -->

<!-- doc:kbd -->
### Kbd — `kbd(keys, options)`

A factory (not a class) returning keycaps: one `<kbd class="zx-kbd">` holding a nested
`<kbd class="zx-kbd__key">` per key, which is how HTML marks up a combination. Button shortcuts,
the launcher's hints, and shortcut references all use it, so a key looks the same everywhere.

- **Signature** — `kbd(keys, { size, tone })` → `HTMLElement`. `keys` is a chord written like
  `aria-keyshortcuts` (`'Mod+Shift+K'`; a literal plus as `'Mod++'`) or an array of keys for a
  sequence (`['g', 'i']`). `size: 'md'|'sm'` (`sm` inside buttons and menu rows); `tone:
  'neutral'|'inherit'` (`inherit` draws the caps in the surrounding ink, for a solid button or a
  dark toast). `keyLabels(keys, { apple })` returns the labels without building DOM.
- **Labels** — `Mod` is ⌘ on Apple platforms and Ctrl elsewhere; `Alt`, `Shift`, `Ctrl`,
  `Backspace`, `Delete`, `Tab` become ⌥ ⇧ ⌃ ⌫ ⌦ ⇥ on Apple platforms and words elsewhere; `Enter`,
  `Escape` and the arrows become ↵, Esc, ↑ ↓ ← →; single letters are upper-cased.
- **Look** — a surface fill, one hairline and a 1px foot, the label at the small size and medium
  weight, centred on its capital height; a single key is square. Retint it with `--zx-kbd-ink`,
  `--zx-kbd-fill` and `--zx-kbd-line` on any ancestor.
- **Accessibility** — the caps are presentation. Announce a control's shortcut with
  `aria-keyshortcuts` on the control and mark a hint that repeats it `aria-hidden`.
<!-- /doc -->

<!-- doc:button -->
### Button — `button(options)` / `buttonGroup(buttons)`

Factories (not classes) returning elements, used both standalone and as the
`buttons: [{ label, kind, action|onclick }]` descriptors Dialog, Modal, Panel, and MasterPanel
accept.

- **`button(options)`** → `HTMLButtonElement`. Options: `label`, `icon` (an icon name), `kind:
  'default'|'primary'|'danger'|'ghost'`, `size: 'md'|'sm'`, `disabled`, `title`, `onclick`.
- **Shortcut hints** — `shortcut: {label:'N', keys:'N'}` adds a visible key hint, hover text and
  `aria-keyshortcuts`. The host binds the action and owns editing/modality/permission guards;
  a hint never installs a global handler. A string, `shortcut: 'N'`, is the visible hint and hover
  text alone. Dialog and Sheet footer descriptors accept it too.
- **`setButtonLabel(element, label, { icon })`** changes the words, and with `icon` the glyph, of a
  button in place: focus, listeners, the shortcut hint and a busy state stay. An icon-only button stays
  icon-only and takes the label as its accessible name and tooltip. Leave `icon` out to keep the glyph;
  `null` removes it. It works on any `.zx-btn`; a MenuButton has `setLabel()` and `setIcon()`.
- **`truncate: true`** keeps a button within its container: a label that does not fit ends in an
  ellipsis and is the tooltip while it is cut. A `title` or shortcut hint of its own stays.
- **`buttonGroup([button(…), …])`** → a container that joins the buttons into one control.
- **Press** — a held button shrinks to `--zx-press-scale` (`.97`) over `--zx-dur-fast` and eases
  back; a disabled one does not move, and under reduced motion the scale is `1`. Icon buttons,
  CheckButton and ModuleBar tiles press the same way. Set `--zx-press-scale: 1` on a button
  stretched across its container.
- **Appearance** — `primary` is the screen's one solid accent and reads the
  `--zx-color-accent-solid*` roles, so in dark it keeps the deep stop with white ink rather than a
  bright slab. A `ghost` button's icon is drawn in `--zx-color-text-subtle` until hovered. A button
  with `aria-pressed="true"` (a Toolbar item with `active`, a view toggle) is a mode, not a pick:
  it stays neutral, never the accent, and is drawn with a stronger fill plus a frame in
  `--zx-color-text-subtle` (3:1 against its neighbours in both themes), so a pressed segment of a
  `buttonGroup` is told apart without relying on the fill alone.
<!-- /doc -->

<!-- doc:badge -->
### Badge — `badge(options)` / `badgeGroup(badges)`

Factories (not classes) returning a chip: a small, non-interactive `<span>` carrying a semantic
colour — a status — or, with `tone`, a categorical one — a tag — used for stages, counts, labels,
and record-header metadata. A badge with no label but a `title` is named for assistive technology
through `role="img"`; everything else is plain text and needs no ARIA.

- **Options** — `label`, `icon` (an icon name, rendered before the label), `kind:
  'neutral'|'accent'|'success'|'warning'|'danger'|'info'`, `tone:
  'blue'|'teal'|'green'|'amber'|'orange'|'red'|'pink'|'violet'|'slate'|null`, `variant:
  'soft'|'solid'|'outline'`, `size: 'md'|'sm'`, `dot` (a leading status dot instead of an icon),
  `title`.
- **`kind` vs `tone`** — `kind` says how something is doing (status); `tone` says what it is (a
  project, a label, a module) and draws from the `--zx-color-tone-*` palette, which is neither the
  accent nor the status set, so a project tagged red never reads as an error. When `tone` is set it
  decides the colour and `kind` is ignored for it; every `variant` still applies (soft: tinted,
  borderless; solid: filled with the tone's ink; outline). The badge carries `data-tone`. Badges
  are sentence case. `data-kind`, `data-tone`, `data-variant` and `data-size` belong to the badge: any
  `data-tone`, a word like `success` included, turns a status pill into a tag, so mark a state of the
  application with an attribute of its own.
- **Two shapes, one construction** — a status is a pill (`--zx-radius-full`); give a workflow state
  `dot: true`, a 6px dot centred in the pill's round end. A tag (any badge with a `tone`) has small
  corners (`--zx-radius-md`). Both are one fill and no line, 12px at weight 500 at either size,
  and their height follows the row they sit in: about five ninths of `--zx-row-height` for `md`
  and half of it for `sm` (20px and 18px in the default row), never below a line of their own text,
  so a chip follows the row height setting without making a row taller. `TagPicker` builds its tags with
  `badge()`, so a label reads the same in a list row, a record header and the field that edits it.
- **Neutral and small** — the neutral soft fill is a wash of the text colour, not an opaque surface
  step, so it stays visible on raised surfaces in the dark theme. `size: 'sm'` fits table cells
  and board cards; it is shorter and tighter, never smaller type. Under `prefers-contrast: more` a
  soft badge gets its edge back, and under forced colours every badge does.
- **Methods** — none. `badge(options)` → `HTMLSpanElement`, `badgeGroup([badge(…), …])` → a wrapping
  inline row with its own spacing; you own both elements.
- **Events** — none; a badge is not interactive.
<!-- /doc -->

<!-- doc:toolbar -->
### Toolbar — APG toolbar

A single non-wrapping row of controls that is one tab stop: arrows move between the controls, and
what no longer fits collapses into a trailing overflow menu. Items are `button()` descriptors,
ready-made Elements, or `'-'` for a separator; a `ResizeObserver` remeasures the row, hides the
items that overflow — removing them from the tab order and the roving group — and mirrors them into
a `MenuButton`, where choosing one activates the original control.

- **Options** — `items: [Element | '-' | {name, label, icon, kind, size, disabled, title, active,
  onclick}]`, `align: 'start'|'end'|'between'`, `label` (accessible name, by default the `toolbar.label` message),
  `overflow` (default `true`), `overflowLabel` (by default the `toolbar.more` message), `dense`; `null` gives either
  no name. `active` renders the item as a pressed toggle (`aria-pressed`).
- **Methods** — `setItems()`, `getItem(name)`, `enable(name)`, `disable(name)`,
  `setActive(name, active?)`, `destroy()`.
- **Events** — `action {name, item}`, emitted for descriptor-built items in addition to their own
  `onclick`, from the row and from the overflow menu alike.
- **Keyboard** — Tab reaches the toolbar once; ArrowLeft/ArrowRight move between controls and wrap,
  in visual order under `dir="rtl"`; Home/End jump to the first and last control. A text field, select,
  or contenteditable item keeps its own keys: Home/End and the arrows move its caret, and an arrow
  moves on to the neighbouring control only once the caret is at that edge of the text.
- **Pressed items** — an item with `active` renders `aria-pressed="true"` and takes Button's
  neutral pressed fill and frame, never the accent.
<!-- /doc -->

<!-- doc:empty-state -->
### EmptyState — `emptyState(options)`

A factory (not a class) returning the placeholder shown where a list, table, or panel has no content
yet: an optional decorative icon, a headline, a sentence, and optional actions. The headline is a
paragraph rather than a heading, so dropping one into a Table's empty slot or a Panel body never
disturbs the page's heading outline.

- **Options** — `icon` (an icon name, `null` for none; default `'folder-open'`), `agent`
  (`{seed?, name?, tone?, body?, eyes?, material?}` or `true`: an agent's AgentAvatar face, at rest,
  in place of the icon — an empty conversation, an agent with nothing to do yet), `title`,
  `description`, `actions: [Element | buttonOptions]`, `size: 'md'|'sm'`, `align: 'center'|'start'`.
- **Methods** — none. `emptyState(options)` → `HTMLDivElement`, which you own and place yourself.
- **Events** — none; action buttons carry their own `onclick`.
<!-- /doc -->

<!-- doc:loading -->
### Spinner / ProgressBar / InlineLoading

Three shapes of "wait". A **spinner** when the duration is unknown and there is nothing to say
about progress; a **progress bar** when the completed share is known; **inline loading** when the
wait resolves into its own outcome in the place it started. `spinner()` is a factory returning an
element — there is no state to update and nothing to destroy — while the other two are components.

#### spinner()

- **Signature** — `spinner({size, label, showLabel, kind})` → `HTMLSpanElement`.
- **Options** — `size: 'sm'|'md'|'lg'` (16px, 24px, 40px), `label: ''`, `showLabel: false`,
  `kind: 'accent'|'current'` — `current` draws the ring in `currentColor`, which is what a ring
  inside a button or a badge needs.
- **Accessibility** — a `label` makes the element `role="status"` and keeps the text in the
  accessibility tree even when `showLabel` is false; without a label the ring is `aria-hidden`,
  which is correct whenever a nearby element already announces the wait.

#### ProgressBar

- **Options** — `value: 0`, `max: 100`, `label: ''`, `helperText: ''`,
  `status: 'active'|'success'|'error'`, `indeterminate: false`, `size: 'md'|'sm'`,
  `hideLabel: false`, `showValue: true`, `formatValue: (value, max) => string`.
- **Methods** — `get()`, `set(value, {silent})` (clamped to `[0, max]`), `percent()`, `setMax()`,
  `setStatus(status, helperText?)`, `setLabel()`, `setHelperText()`, `setIndeterminate(flag)`.
- **Events** — `change {value, percent}`, `complete {value}` once the value reaches `max`.
- **Behaviour** — `status` is a display concern only: a run that failed at 100% still reads 100%.
  An indeterminate bar drops `aria-valuenow` rather than reporting a number it does not have, and
  under reduced motion its travelling band becomes a static muted track — visibly busy, never a
  wrong number.
- **Accessibility** — the track is `role="progressbar"` with `aria-valuemin`, `aria-valuemax`,
  `aria-valuenow`, and `aria-valuetext`, labelled by the visible label (kept for assistive
  technology when `hideLabel` is set).

#### InlineLoading

- **Options** — `status: 'inactive'|'active'|'success'|'error'`, `description: ''`,
  `size: 'sm'|'md'`, `live: true`.
- **Methods** — `get()`, `getDescription()`, `set(status, description?, {silent})`,
  `setDescription()`.
- **Events** — `statuschange {status, description}`.
- **Accessibility** — the whole element is one polite live region (`role="status"`), so the
  outcome is announced without the focus moving off the control that started the work. Use
  `Message` instead when the outcome deserves a dismissible notification rather than a line of
  text that stays put.
<!-- /doc -->

<!-- doc:skeleton -->
### Skeleton

Placeholders shaped like the content that is coming, so the layout does not jump when it arrives.
That is the whole reason to prefer them over a spinner, and the reason they only pay off where the
shape is genuinely known. All three are factories returning elements.

- **Factories** — `skeleton({width, height, radius})` → one block; `skeletonText({lines, width,
  heading, lastLineWidth})` → a stack of lines; `skeletonTable({rows, columns, header})` → the
  grid a table will fill.
- **skeleton options** — `width: '100%'`, `height: '1rem'` (a number is read as pixels),
  `radius: 'sm'|'md'|'full'`. Equal sides plus `radius: 'full'` gives the circle an avatar or icon
  placeholder needs.
- **skeletonText options** — `lines: 3` (1–20), `width: '100%'`, `heading: false` (draws the first
  line taller), `lastLineWidth: '60%'` — the short final line is what makes the block read as
  prose rather than as a filled rectangle.
- **skeletonTable options** — `rows: 5` (1–50), `columns: 4` (1–20), `header: true`. Rendered as
  plain elements, not a `<table>`: there is no data to expose, and a table whose cells are all
  empty is worse for assistive technology than no table at all.
- **Accessibility** — every skeleton is `aria-hidden`, because a screen reader gains nothing from
  an announced grey box. Set `aria-busy="true"` on the region being filled and remove it together
  with the placeholder.
- **Behaviour** — the pulse is wrapped in `prefers-reduced-motion: no-preference`; without motion
  a legible static block stays behind.
<!-- /doc -->

<!-- doc:check-button -->
### CheckButton

Two-state pressed button on a native `<button aria-pressed>`. The check indicator has a glyph in
both states — an empty box when off, a check when on — so an unpressed or disabled button still
reads as a two-state control. Pressed, the button goes neutral (the `--zx-color-bg-current` fill,
a stronger border, the text colour); only the check glyph, the mark, keeps the accent.

- **Options** — `label: '' | [onLabel, offLabel]`, `checked: false`, `icon: true`,
  `disabled: false`. Prefer one label: the pressed state is announced already, and a name that
  changes with it is read twice over, which the APG toggle-button pattern advises against; an
  on/off setting reads better as a Toggle.
- **Methods** — `get()`, `set(checked, {silent})`, `toggle()`, `setLabel()`, `enable()`/`disable()`.
- **Events** — `change {checked}`, fired only on a real state change.
- **Keyboard** — Space/Enter.
<!-- /doc -->

<!-- doc:toggle -->
### Toggle

Switch (`role="switch"`, `aria-checked`).

- **Options** — `checked: false`, `value: true`, `label: null`, `hideLabel: false`,
  `disabled: false`.
- **Label** — start-aligned and wrapping like text within the available width, the track level
  with its first line. It is the switch's accessible name. `hideLabel: true` keeps it for assistive
  technology only: no visible text, and the label becomes the switch's `aria-label` — for a switch
  whose meaning the layout already shows, such as a table cell under a column header. With no
  label at all, name the switch from outside: a Field or `<label for>` around it, or
  `aria-labelledby` on the element.
- **Methods** — `get()`, `set(checked, {silent})`, `toggle()`, `getValue()` (returns
  `options.value` when on, `false` when off), `setLabel(label)` (null removes it),
  `enable()`/`disable()`.
- **Events** — `change {checked, value}`.
- **Motion** — the thumb slides on `--zx-dur-base` with `--zx-ease-enter`, to the track's inline
  end in either writing direction.
- **Keyboard** — Space/Enter.
<!-- /doc -->

<!-- doc:search -->
### Search

Search input with embedded search and clear buttons (`role="search"`).

- **Options** — `placeholder`, `value`, `clearable: true`, `debounce: 250`.
- **Methods** — `get()`, `set(value, {silent})`, `focus()`, `clear()`.
- **Events** — `input {value}` (debounced), `submit {value}` (Enter or the button), `clear`.
<!-- /doc -->

<!-- doc:launcher -->
### Launcher — application and record search

A native-dialog launcher for applications, recent records, commands, and grouped remote results.
Zx owns ranking, focus, request cancellation, and presentation; the application owns the catalogue,
permissions, recent-history/cache policy, and the route or command ultimately invoked.

- **Constructor** — `new Launcher(null, options)` owns a top-layer dialog in the opener's nearest
  Zx theme scope — never inside another open dialog, which it stacks above in the top layer. Open,
  it is a modal on the shared overlay stack: Esc and presses inside it reach no popup left open
  behind it, and toasts move into it while it is open;
  `new Launcher(existingDialog, options)` enhances and later restores an existing `<dialog>`.
- **Options** — `items`, abortable `sources: [{id, label?, minQuery?, when?, order?, load(query, {signal})}]`,
  `query`, `debounce: 250`, `minQuery: 0`, `maxResults: 100`, `placeholder`, `label`, `emptyText`,
  `loadingText`, `closeLabel` and `resultsLabel` (accessible names; the message catalogue's by
  default), `shortcut: 'mod+k'|false`, visible `hints` labels `{move, open, back, close}` (or
  `false`), `scope` to explicitly select an element whose nearest Zx theme scope owns the launcher,
  and `lightDismiss: false` — `true` closes it on a press that starts and ends on the backdrop,
  outside the panel, as Escape does (a selection dragged out of the field does not count).
- **Items** — `{id, label, description?, keywords?, group?, icon?, badge?, hint?, shortcut?, keys?,
  value?, href?, target?, invoke?, pinned?, disabled?, kind?, current?, when?, groupOrder?,
  itemOrder?, items?, placeholder?, order?, agent?}`. `icon` accepts a bundled icon name, Node, or
  factory. `agent` (AgentAvatar options, or `true`) draws the item as the agent's still face
  instead — a tile's size for an `application` — with its activity's word, visually hidden, after
  the label in the option's name. Links stay native so modified and middle clicks work;
  non-link commands may provide an application-owned `invoke` callback. Malformed and executable
  URL schemes are stripped; a descriptor whose link was stripped and that has neither a callback
  nor a page is disabled. One written without a link or callback stays enabled and is reported by
  `select` alone. `hint` is muted
  text at the end of the row (a current value, a project); `shortcut: ['⌘', 'K']` (or Button's
  `{label, keys}`) draws key caps for display only, and `keys: 'Meta+K'` adds `aria-keyshortcuts`.
- **Pages** — an item with `items` opens a page instead of being selected: an array, or a loader
  `(query, {signal}) => items | Promise<items>` that runs when the page opens and, debounced, as
  its query changes (the loading and empty states show meanwhile; `order: 'source'` keeps the
  loader's order instead of ranking it). Opening a page clears the query, shows a scope chip with
  the item's label before the input — part of the combobox's name, `Search <label>` — and adds
  "⌫ Back" to the footer; `placeholder` sets the page's placeholder. Page rows show a chevron.
  Backspace on an empty query, ArrowLeft on an empty query, or the chip's × goes back one page,
  restoring the query and highlighted row beneath; Escape closes from any page, and the next
  opening starts on the root. Pages nest. `open({page})` opens straight into a page — a local page
  id (at any depth of array pages, the path becoming the back stack) or a page item. A polite
  status line announces each change ("Agents, 7 results").
- **Navigation trees** — `appNavLauncherItems(items, {active, separator})` turns AppSidebar items (or
  any subtree) into Launcher items: folders as pages, a folder with `destination: true` as the first
  entry of its own page, destinations with their folder path and `keywords`, the nav id as `value` for
  `AppSidebar.activate()` — for an application that puts its navigation in its own Launcher.
- **Methods** — `open({page}?)`, `close()`, `toggle()`, `isOpen()`, `focus()`, `setQuery()`,
  `getQuery()`, `back()`, `getPage()`, `setItems()` (the root's items), `setCurrent()`,
  `setSources()`, `destroy()`.
- **Events** — cancelable `select {item, value, source, query, page}`, `query {query}`,
  `page {page, path}` (after every page change; `page` is null on the root), `open`, `close`, and
  `error {source, error, page}` (a failing page loader reports as source `page:<id>`). Preventing
  `select` suppresses the supplied link or callback.
- **Ranking** — local results are case/diacritic-insensitive and deterministic: exact label,
  label prefix, word prefix, label substring, identifier substring, then acronym prefix. Pinned
  items retain an explicit order ahead of otherwise equal results. A new async query aborts and
  ignores stale source work.
- **Motion** — summoned and typed into at once, it enters on `--zx-dur-base` (a fade and a slight
  scale, no travel) and leaves on `--zx-dur-fast` where `overlay` is supported. Closed on a page, it
  unwinds to the root at once — `getPage()` and the `page` event — but leaves still showing the page,
  and draws the root after the exit.
- **Keyboard** — Cmd+K on macOS or Ctrl+K elsewhere opens by default; the shortcut is ignored in
  editable controls, composition, and modal contexts. Application tiles use spatial arrow-key
  movement; Up/Down may continue into record groups. Home/End, Page Up/Down, and Enter operate the
  single listbox selection model; Escape closes and restores focus. Enter, or ArrowRight with the
  caret at the end of the query, opens a page row; Backspace or ArrowLeft on an empty query goes
  back. `aria-current` marks the active destination independently from the keyboard's
  `aria-selected` option.
- **Appearance** — group labels are sentence-case captions. The application you are in
  (`aria-current="page"`) takes the neutral `--zx-color-bg-current` fill and a semibold label; the
  highlighted row is the lighter hover step. Neither uses the accent.
<!-- /doc -->

<!-- doc:app-icon -->
### AppIcon — application identity

A fixed-size, product-agnostic application identity. It keeps glyph geometry stable in launchers,
sidebars, entity results, and recent-item rows while identity colour and material remain explicit
options rather than application globals.

- **Options** — `icon` (bundled name, Node, or lazy renderer), `color` (any CSS colour) or `tone`
  (one of the nine categorical tones, drawn with its `--zx-color-tone-<tone>-solid` fill; `color`
  wins when both are given), `size: 36`,
  `iconSize: '52%'`, `label`, `badge`, `selected: false`, `shape: 'tile'|'circle'`,
  `glass: false|'subtle'|'strong'`, and
  additional `class` names.
- **Methods** — `set(partialOptions)` updates the existing root; `destroy()` restores an enhanced
  target. `appIcon(options)` is the element-returning convenience factory.
- **Shape and material** — core `AppIcon` keeps the backward-compatible `tile` default. Application
  launchers and rails use `circle`; entity rows, recent records, badges, and tables use `tile`.
  Subtle glass uses a quiet colour bloom, rim, reflection, and shadow without per-icon backdrop
  blur; strong glass increases those material cues without changing geometry.
  `prefers-reduced-transparency` receives a solid surface. Glyphs remain crisp white and
  geometrically centred in either built-in SVG or Font Awesome form. Enabled interactive hosts
  respond through rim, light, and shadow without translating the icon; decorative and disabled
  identities do not imply clickability.
- **Accessibility** — on an owned identity surface, a non-empty `label` gives the root
  `role="img"`; otherwise it is decorative. When AppIcon enhances a button or link, it preserves
  that control's native role and uses `label` only as its accessible name. The badge is visual
  supplementary status, so include its meaning in `label` when it matters.
<!-- /doc -->

<!-- doc:avatar -->
### Avatar

A fixed-geometry user image with a deterministic fallback: initials on a tint from the categorical
tone palette, picked by a stable hash of the name. Image loading or failure never changes layout,
and the component is decorative by default so adjacent identity text is not announced twice.

- **Options** — `src`, `name`, `initials`, `label`, `size: 'sm'|'md'|'lg'|<pixels>` (24 / 32 /
  40px at the default spacing unit), `shape: 'circle'|'rounded'|'square'`, `tone:
  'blue'|'teal'|'green'|'amber'|'orange'|'red'|'pink'|'violet'|'slate'|null`, `status:
  'online'|'away'|'busy'|'offline'|null`, `statusLabel`, `activity:
  'idle'|'thinking'|'working'|'needs-you'|'blocked'|'offline'|null`, `activityLabel`, `badge`, `animate: false`, and `phase: null|number`.
- **Badge** — `badge: {icon, kind?, label?}` puts a small solid disc with a glyph at the lower end
  corner, for what the person did in a history: approved, uploaded, met. `kind` is Badge's
  (`neutral`, `accent`, `success`, `warning`, `danger`, `info`). It is cut out of the picture, so it
  reads on any background, and takes the place of the status or activity dot, whose word stays in the
  accessible name. `label` joins that name and is the tooltip; beside a decorative avatar the text
  next to it says what happened. `set({badge: null})` takes it away.
- **Fallback** — no ring; the `--zx-color-tone-*-bg` fill with its `-fg` ink, initials at 0.4× the
  size (never under 10px), weight 600, one initial below 24px (beside a
  `badge`, below 32px). `tone: null` derives the tone with
  `avatarTone(name)` (exported from the module): FNV-1a over the trimmed, NFC-normalised,
  lower-cased name, mapped onto the eight chromatic tones, so a person keeps their colour on every
  screen. `slate`, the neutral, is reserved for an avatar with no name and can be set explicitly.
  The root carries `data-tone`. `avatarInitials(name, limit = 2)` returns the initials.
- **Agent activity** — `activity` draws what an agent is doing as a dot whose shape differs as
  well as its tone: solid success (working), solid info (thinking), solid warning (needs you), a
  danger square (blocked), a hollow ring (idle), and a dashed ring (offline). Its word ("Needs
  you", or `activityLabel`) joins the accessible name and the dot's tooltip, and the root carries
  `data-activity`. When both are given, `activity` wins over `status`. `animate: true` moves the
  avatar with its activity — idle breathes, thinking sways, working bobs, needs-you leans and
  blinks — in the one `requestAnimationFrame` loop every animated avatar on the page shares: only
  on screen, never while the page is hidden, and back at rest under reduced motion (the system's
  or a `data-zx-motion="reduced"` region). While it is on, the loop owns the root's `transform`. `phase` sets where in its activity's cycle the avatar moves, as a fraction from 0 up to 1
  (whole turns wrap): two avatars of one agent on the same screen — a roster and an inspector —
  at `phase: 0` and `phase: 0.5` move half a cycle apart. `null` derives the phase from the name
  (or the initials), so avatars of the same agent without a phase move in step.
- **Methods** — `set(values)` (any option above, `phase` included, applied while the avatar moves), `setStatus(status, label?)`,
  `setActivity(activity, label?)`, `getActivity()`, `hasImage()`, `destroy()`.
- **Accessibility** — set `label` only when the avatar stands alone. Presence is supplementary
  status, not the account's accessible name; supply `statusLabel` when it conveys information.
<!-- /doc -->

<!-- doc:agent-avatar -->
### AgentAvatar

A generated face for an agent that has no picture: a coloured geometric silhouette with a face —
eyes, a mouth, sometimes a blush — that takes the agent's activity. Everything about it is derived
from a seed, so the same agent has the same face on every screen; it is decorative by default, like
Avatar.

- **Options** — `seed` (the agent's stable id; `null` uses `name`, but a rename then changes the
  face), `name`, `tone` (the Avatar tones, or `null` to derive it), `body`, `eyes`, `mouth` and
  `cheeks` (fix one trait instead of deriving it), `spacing: 0|1|2` (the eye spacing),
  `material: 'flat'|'soft'`, `size: 'sm'|'md'|'lg'|<pixels>` (24 / 32 / 40px at the default
  spacing unit), `label`, `activity: 'idle'|'thinking'|'working'|'needs-you'|'blocked'|'offline'|null`,
  `activityLabel`, `expression: null|'calm'|'happy'|'listening'|'thinking'|'focused'|'alert'|'worried'|'asleep'`,
  `indicator: true`, `badge` (as on Avatar, in the place of the activity dot), `animate: false`, and
  `phase: null|number`.
- **Silhouettes** — fourteen, filled with the tone's `-solid`: circle, squircle, hexagon,
  triangle, drop, tilted pill, clover, dome, wedge, pentagon, trapezoid, cross, diamond and
  octagon; polygons round their corners.
- **Face** — six eye shapes (`AGENT_EYES`): `round`, `oval` and `square` are white with dark pupils
  that look where the agent looks; `dot`, `capsule` and `pixel` are their solid siblings, in that
  order. Three mouths (`AGENT_MOUTHS`): `smile`, `grin` (open) and `cat`; `mouth: 'none'` is never
  derived and draws eyes only. `cheeks: true` adds a soft blush — the pink and red tones lifted
  toward the eye white, fading out at the edge — while the face is calm, happy or listening: below
  and outside the eyes, or beside the mouth on the pill, wedge, diamond, triangle and cross, which
  have no room there. On the tilted pill the features of a face with a mouth lean with it. The
  features are drawn in `--zx-color-agent-eye` and `--zx-color-agent-pupil`, which keep their colour
  in both themes.
- **Material** — `material: 'soft'` paints the body with a quiet vertical ramp: 10% toward the eye
  white at the top, the plain tone from 25% to 55% — across the eyes, which keep their flat-fill
  contrast — and 14% toward the pupil ink at the foot. It is an application-wide choice, not a
  trait. A soft avatar is drawn flat below 28px, when offline, in print and in forced colours; the
  root carries `data-material`.
- **Traits** — `agentTraits(seed, overrides?)` returns `{tone, body, eyes, spacing, mouth, cheeks}`.
  The tone is `avatarTone(seed)`, so the face matches an initials Avatar keyed the same way; each
  other trait hashes the same normalised key with its own salt. The tables `AGENT_BODIES`,
  `AGENT_EYES` and `AGENT_MOUTHS` are contract, order and length included; a table may only grow by
  exactly its own length, each new entry a sibling of the one it doubles, so every agent keeps what
  it had or takes its sibling — as the eye table grew from three shapes to six.
  `agentFace(traits, activity, px, expression?)` returns the drawing as plain data
  (`{tag, part, attrs, children?}` in a 64-unit view box), for tests or a server: the body in a
  `shape` group, then a `features` group holding `cheeks`, `eyes` and `mouth`. Traits without a
  `mouth` draw eyes only.
- **Sizes** — small sizes draw less: no mouth or pupils below 20px, no blush below 28px, and larger
  eyes at 24px and below.
- **Expression** — each activity has one: calm (idle), thinking — looking up and aside, mouth pressed
  flat — (thinking), focused — eyes lowered — (working), alert — eyes wide, mouth open round — (needs
  you), worried — mouth turned down; flat bars for eyes on a face without a mouth — (blocked), and
  asleep — eyes closed on a faded, colourless face — (offline). `expression` shows one on purpose:
  `happy` (smiling eyes, a bigger smile) when a run finishes or a person arrives, `listening` (a
  tilted head) while a person types to the agent, or any activity's own. RunStatus shows `happy`
  when its run is done. The root carries `data-expression`. The Avatar activity dot (`indicator`)
  and the activity word in the accessible name stay the primary signal, and follow `activity`
  whatever the expression; the root carries `data-activity`.
  The dot is notched out of the face with a mask rather than ringed in a surface colour, so it reads
  on any background, glass navigation included.
  `animate: true` moves the root in the shared presence loop exactly as Avatar does and lets the eyes
  blink, drift and scan — never without the motion preference, and not inside a
  `data-zx-motion="reduced"` region. `phase` offsets both.
- **Methods** — `set(values)` (any option above), `setActivity(activity, label?)` (which clears an
  `expression`, so the face shows the new activity), `getActivity()`, `getActivityWord()` (the localized word, for a host that names its own
  control), `getTraits()`, `destroy()`. No events: wrap it in a button or link to make it
  interactive.
- **In navigation** — `AppSidebar` and `ModuleBar` items take `agent` (these options, or `true`)
  and draw the AgentAvatar in place of their icon or tile, with the activity in the control's
  name, and their `activity`, `activityLabel`, `expression` and `indicator`; Composer mention items
  and Launcher items take `agent` too; AgentThread and RunTrace authors and ActivityItem avatar
  descriptors take `face`. Only a face's traits are read there, so agent-supplied data cannot
  animate, name or change the expression of it.
- **Elsewhere** — `emptyState()`, ApprovalCard and RunStatus take `agent` (traits and `name`, or
  `true`) in place of their icon: still and decorative, ApprovalCard's face looking up at you while
  the request waits, RunStatus's with the run's expression. KanbanView assignee descriptors take
  `face`, so an agent on a card's team is drawn as its face. The thread adapters
  (`connectAgUi()`, `connectUiMessageStream()`) draw the faces the thread's own `authors` give.
  Message `leading` and Card `media` accept an AgentAvatar like any other component.
- **Accessibility** — the SVG is always hidden. With `label` the root is `role="img"`, named
  "label, activity word"; without one it is `aria-hidden`, for use beside the agent's name.
<!-- /doc -->

<!-- doc:entity-ref -->
### EntityRef

Dense record identity for table cells, feeds, selectors, and detail metadata. It owns presentation
and safe native interaction semantics; the application injects routes, permissions, context menus,
and record mutations.

- **Options** — `id`, `title`, `subtitle` (text, Node, or Component), `icon` (name, Node,
  Component, or lazy renderer), `metadata: [{label,value,icon?,showLabel?}]`, `link` (a URL or
  `{href,target?,rel?,download?,onclick?}`), `actions`, `size: 'sm'|'md'|'lg'`, `wrap: false`, and
  `actionsLabel`.
- **Actions** — an action is a caller-owned Element or
  `{id,label?,icon?,title?,href?,target?,rel?,kind?,disabled?,onselect?}`. Descriptors with `href`
  remain native anchors; others are buttons. Executable destinations are discarded, `_blank`
  gains `noopener`, and an icon-only action requires `title`.
- **Methods** — `set(values)`, `setMetadata()`, `setActions()`, `setLink()`, `getEntity()`,
  `focus()`, and `destroy()`.
- **Events** — cancelable `activate {id,entity,href,event}` before a primary-link callback/native
  navigation and `action {id,action,entity,event}` before an action callback/navigation. The
  bubbling `zx-*` mirrors may cancel the same boundary.
- **Accessibility** — metadata is a definition list; `showLabel:false` clips its label visually
  while keeping it available to assistive technology. Identity links and secondary controls keep
  native keyboard and modifier-click behavior.
<!-- /doc -->

<!-- doc:file-item -->
### FileItem

A durable or transient file row composed from `EntityRef`, MIME/byte-size metadata, lifecycle
status, and accessible progress. It never starts a transfer, decides authorization, resolves a
preview, or persists a file.

- **Options** — `id`, `name`, `size` (bytes), `mime`, `typeLabel: null`, `subtitle`,
  `icon: 'file'`, additional
  `metadata`, safe native `link`, `actions`, status (`ready` | `temporary` | `waiting` |
  `uploading` | `processing` | `success` | `error`), `statusLabel`, `progress` (0–100), `indeterminate`,
  `identitySize: 'sm'|'md'|'lg'`, `wrap`, `actionsLabel`, and `locale`.
- **Methods** — `set(values)`, `setStatus(status,label?)`,
  `setProgress(percent|null,{indeterminate?})`, `getFile()`, `focus()`, and `destroy()`.
- **Events** — cancelable `activate {id,file,href,event}` and
  `action {id,fileId,action,file,event}`. Cancellation propagates to the composed EntityRef, so it
  suppresses callbacks and navigation rather than merely observing them.
- **Progress** — determinate work exposes min/max/now and percentage text. Indeterminate work
  omits `aria-valuenow`; status changes are announced separately.
- **Type** — the MIME type is shown as a readable type ("PDF", "CSV", "Image", "Spreadsheet"),
  falling back to the name's extension ("EXE") when it is unfamiliar and never to the raw string;
  `typeLabel` overrides it and `''` hides it. The default `icon: 'file'` gives way to a glyph for
  the MIME type (`file-pdf`, `file-image`, …) when the active icon set has one — Font Awesome, or
  a glyph added with `registerIcons()`; any other `icon` is used as given.
<!-- /doc -->

<!-- doc:file-list -->
### FileList

An accessible ordered collection of `FileItem` rows with loading and empty presentations.
Explicit duplicate file IDs are rejected; source order is preserved.

- **Options** — `items`, `label`, `loading`, `loadingCount: 3`, `loadingText`, and `emptyText` (text,
  Node, or Component). Unset, the three read the `fileList.*` messages; `loadingText` or `emptyText`
  set to `null` shows no text.
- **Methods** — `setItems(items,{silent?})`, `getItems()`, `getItem(id)`,
  `addItem(item,index?,{silent?})`, `updateItem(id,values,{silent?})`,
  `removeItem(id,{silent?})`, `setLoading()`, and `destroy()`.
- **Events** — cancelable `activate {id,index,file,href,event}` and
  `action {id,fileId,index,action,file,event}`, plus `datachange {items}` after a collection
  mutation. Returned items are defensive snapshots.
- **Updates in place** — mutations are reconciled by file `id`: unchanged rows are left alone and a
  changed one is updated through `FileItem.set()`, so upload progress can tick through
  `updateItem(id, {progress})` while focus (say, on that file's Cancel action) and the scroll
  position stay put. Removing the focused file moves focus to the file that takes its place. Files
  without an `id` are rebuilt on every mutation.
<!-- /doc -->

<!-- doc:activity-item -->
### ActivityItem

One chronological activity entry. It owns actor/avatar anatomy, semantic time, safe content slots,
attachments, and actions; the application owns posting, reactions, permissions, routing,
persistence, and sanitization before any rich content becomes a Node.

- **Options** — `id`, `actor`, `avatar` (Avatar options or Element; with `face` — `{seed, tone,
  body, eyes, material}` or `true` — an agent's `AgentAvatar`, taking `name`, `label`, `size`,
  `tone`, `activity`, `activityLabel`, `badge`, `animate` and `phase`), `title`, `content`,
  `timestamp`, `timeLabel`, `metadata`, `attachments`, `actions`, `kind`,
  `actionsPlacement: 'below'|'end'`, `revealActions: 'always'|'hover'`,
  `metadataPlacement: 'after-content'|'before-content'`, and `headingLevel: 1..6`. Content slots accept
  text, Nodes, or Components and never parse HTML. Actor and title read and wrap as one sentence.
- **Time** — `timestamp` is a point in time, or `{start, end}` for something that took a while: a
  range written for the page's language, with a `<time datetime>` for each end. A day that both ends
  share is written once. `timeLabel` replaces the text; a pair, `[start, end]`, labels the two ends.
  With one end missing it is a point in time, and an end before its start is swapped.
- **Where actions stand** — `'below'` the entry, or at the `'end'` of its first line beside the time,
  where icon buttons make the entry no taller. There `revealActions: 'hover'` gives them the place of
  the time while the entry is pointed at or holds focus. They always show on touch screens, under
  `prefers-contrast` and forced colours, and in an entry narrower than 30rem, where the time stands
  under the heading. A badge on the avatar (`avatar: {name, badge}`) says what kind of entry it is.
- **Actions** — Elements pass through; descriptors accept
  `{id,label?,icon?,href?,target?,rel?,title?,disabled?,kind?,onselect?}`. Unsafe links and unnamed
  icon-only controls are omitted.
- **Methods** — `setActivity(values)`, `getActivity()`, and `destroy()`.
- **Events** — cancelable `action {id,action,event}` before a callback or native navigation; its
  bubbling `zx-action` mirror can cancel the same boundary.
- **Accessibility** — an entry is a native list item containing an article and semantic heading;
  valid timestamps use `<time datetime>`, while display-only labels remain ordinary text. Hidden
  actions stay in the Tab order, and focus shows them.
<!-- /doc -->

<!-- doc:activity-list -->
### ActivityList

An accessible chronological ordered collection with stable grouping, loading/empty states, and
incremental host-controlled mutation. It deliberately preserves source order instead of guessing
whether a feed is newest- or oldest-first.

- **Options** — `items`, `groupBy` (property, resolver, or null), `groupLabel`,
  `label`, `variant: 'default'|'compact'`, `loading`, `loadingCount: 3`, `loadingText`, `emptyText`,
  `groupHeadingLevel`, `itemHeadingLevel`, and `actionsPlacement`, `revealActions` and
  `metadataPlacement`, which apply to every entry that does not set its own. Unset, `label`, `loadingText` and `emptyText` read the
  `activityList.*` messages; `loadingText` or `emptyText` set to `null` shows no text.
- **Compact** — `variant: 'compact'` (reflected as `data-variant`) keeps every entry on one line at
  any width, for a summary card narrower than 30rem: actor and title read as one sentence that
  wraps as text, the time keeps the trailing end instead of stacking under the title, an avatar
  descriptor without a `size` is small, and metadata follows as a muted second line.
- **Methods** — `setItems(items,{silent?})`, `getItems()`, `getItem(id)`,
  `appendItems(items,{silent?})`, `prependItems(items,{silent?})`,
  `updateItem(id,values,{silent?})`, `removeItem(id,{silent?})`, `setLoading()`, and `destroy()`.
- **Events** — `datachange {items}` after mutation. Each child's cancelable `zx-action` bubbles
  naturally through the list for delegated application handling.
- **Focus** — entries are regrouped on every mutation; focus on an entry's control returns to the
  same control of the same activity (matched by `id`, else position), so a feed prepending live
  entries does not drop the reader to `<body>`.
- **Grouping** — groups keep first-seen group order and item source order. The exported pure
  `groupActivityItems()` and `normalizeActivityItems()` helpers do not mutate caller arrays.
<!-- /doc -->

<!-- doc:account-menu -->
### AccountMenu

Composes `Avatar` and `MenuButton` into one account trigger and APG menu. The popup repeats the
identity before its actions; Zx never decides role visibility, changes preferences, signs a user
out, or mutates the session.

- **Options** — `account: {name, secondary, src?, initials?, status?, statusLabel?}`, `items`,
  `compact: false`, `label`, and any top/bottom/left/right `placement`.
- **Methods** — `open()`, `close()`, `toggle()`, `isOpen()`, `setAccount()`, `setItems()`,
  `setCompact(compact)` (the avatar alone, or with the name and secondary line — for a navigation
  column that narrows and widens), `focus()`,
  `getPanel()`, `destroy()`.
- **Events** — cancelable `select {value, item}`, `open`, and `close`. A canceled selection does
  not run the item's callback and leaves the menu open, so an application can reject or confirm an
  action without rebuilding the account surface.
- **Accessibility** — compact mode is visually avatar-only but keeps the full account-menu name on
  its single native trigger; MenuButton retains focus return, typeahead, and arrow-key behavior.
- **Appearance** — the trigger is a flat row (avatar, name, secondary line, chevron) with the hover
  fill, not a button: it takes back the border, glass fill, blur and shadow MenuButton's `.zx-btn`
  would give it, whatever order the stylesheets load in.
<!-- /doc -->

<!-- doc:workspace-switcher -->
### WorkspaceSwitcher

Composes `AppIcon` and `MenuButton` into the workspace switcher at the head of a navigation column:
a trigger with the current workspace's tile, name and secondary line, opening an APG menu of the
workspaces with the current one checked, then the application's own actions. Zx never decides
which workspaces a user may see, loads another workspace, or changes the session — switching is a
cancelable event the application acts on.

- **Options** — `workspaces: [{id, label, secondary?, icon?, tone?, color?, src?, initials?, badge?,
  disabled?}]` (the tile is the image, else the icon, else the initial, on the tone — derived from
  the label when neither `tone` nor `color` is given), `active` (defaults to the first enabled
  workspace, which also replaces an id that is not listed or is disabled), `items` (actions after
  the workspaces; the separator between them is added for you), `compact: false`, `heading` (null
  resolves message `workspaceSwitcher.heading`, "Workspaces"; `''` leaves it out), `label` (`%1` is
  the active workspace's name, filled in again after every switch; null resolves
  `workspaceSwitcher.label`, "Switch workspace: %1", or `workspaceSwitcher.labelEmpty`, "Switch
  workspace", while no workspace is active), and any `placement` (default `bottom-start`).
- **Messages** — `workspaceSwitcher.heading`, `workspaceSwitcher.label` (`%1` the workspace name),
  `workspaceSwitcher.labelEmpty`; override them per instance through `msg`, or for every instance
  through `setTranslator()`.
- **Methods** — `getActive()`, `setActive(id, {silent = true})` (`silent: false` emits `select`
  first), `setWorkspaces(list)` (keeps the active workspace while it is still listed and enabled,
  else the first enabled one becomes active), `setItems()`,
  `setCompact(compact)`, `open()`, `close()`, `toggle()`, `isOpen()`, `focus()`, `getPanel()`,
  `destroy()`.
- **Events** — cancelable `select {workspace, id, previous}`: a canceled switch keeps the previous
  workspace active and the menu open. Cancelable `action {value, item}` for the extra items: a
  canceled action does not run the item's callback. Both honour `preventDefault()` on the component
  event and on the bubbling `zx-select` / `zx-action` DOM event alike. `open` and `close`. Choosing the current
  workspace again only closes the menu.
- **Semantics** — one native `<button aria-haspopup="menu" aria-expanded>` trigger, named "Switch
  workspace: <name>" (or the custom `label`) in both states; compact mode shows the tile alone and adds the name as its
  `title`. Workspaces are `menuitemradio` rows with `aria-checked` under a presentational heading;
  MenuButton keeps focus return, typeahead and the arrow-key map.
- **Appearance** — the trigger is a flat full-width row (tile, name, secondary line, chevron) with
  the hover fill, at least a control and a space-2 tall; its tile is the module bar's tile size, so
  as an `AppSidebar` `railHeader` it lines up with the module tiles under it. Keep it in step with a
  modules sidebar by calling `setCompact(presentation !== 'expanded')` on `presentationchange`.
<!-- /doc -->

<!-- doc:select -->
### Select — APG editable combobox

Unifies single-select, local filtering, and async loading.

- **Options** — `items: []`, `fixedItems: []`, optional `fixedLabel`, `valueKey: 'ID'` (string key or `(item)=>id`),
  `labelKey: 'name'` (string or `(item)=>string`), `renderItem`, `renderValue`,
  `renderValueAdornment`, `renderNone`, `noneLabel`, `actions`, `value`, `disabled`, `placeholder`,
  `label` (accessible combobox name; defaults to the placeholder or "Select"),
  `clearable: false`, `filter: false | 'local' | async (query, {signal})=>items`, `searchKeys`,
  `minQuery: 0`, `debounce: 200`, `listHeight: 280`, `groupKey`.
- **Async filter** — the function's second argument carries an `AbortSignal` that aborts once the
  answer would be ignored: a newer query starts, the list closes (or the Select is disabled), or the
  Select is destroyed. Pass it on (`fetch(url, { signal })`) to cancel the request; a late result
  is discarded either way.
- **Getters** — `.value`, `.selected`.
- **Methods** — `get()` (the same as `.value`), `set(id, {silent})`, `setItems()`,
  `setFixedItems()`, `setActions()`, `reset()`, `open()`/`close()`, `enable()`/`disable()`,
  `focus()`.
- **Events** — `change {value, item}` (`item` is null on clear), preventable
  `action {id, action, query, select}`, `open`, `close`, `query {query}`, `loaded {items}`.
- **Fixed choices** — `fixedItems` pins entries to the top of the list, separated by a rule (the
  rule is dropped when `groupKey` is on, since a heading already divides them). They belong to the
  control, not to its data: a `filter` function replaces `items` on every query, while the pinned
  entries are narrowed locally against the same query and stay resolvable by `set()`. They survive
  `setItems()` and are shown below `minQuery`. Use them for choices with no row in the source —
  "Unassigned", "Everyone", "Private".
- **Presets** — `Select.priority(target, opts)` renders the five-level priority scale (values
  0–4) as grey signal bars filled to the level; only the highest is coloured, a danger square with
  "!". A "No priority" row (value null, message `priority.none`) heads the list and is the empty
  control's placeholder; `clearable: false` removes it, as does a `required` `zxselect` field with
  `preset: 'priority'`. `Select.status(target, opts)` supplies shape- and semantic-color-distinct workflow states
  and accepts replacement `items` (each `{ID, name, indicator, tone, description?, shortcut?}`);
  `Select.permission(target, {groups, value})` pins Private and
  Public above record-access groups. Its value is the tri-state a record field stores (`false` private,
  `true` public, or a group ID), and `groups` takes an array or loader `(query, {signal})=>items`.
- **Glyphs** — `statusIcon(status, {tone?, indicator?, label?})` and `priorityIcon(level, {label?})`
  return the exact glyphs the two presets draw (`.zx-status-icon`, `.zx-priority-icon`; inside a
  Select they also carry `.zx-select__status-indicator` / `.zx-select__priority-icon`), for list
  rows, board columns, filter chips, and headings. Status ids: `backlog` (dotted ring), `todo`
  (empty ring), `in-progress` (ring with a centre dot), `in-review` or `review` (half filled),
  `ready` (a third filled), `waiting` (two thirds filled), `done` (filled, check), `canceled` or
  `cancelled` (filled, cross), `duplicate` (ring with a slash); a `Select.status` item object is
  accepted too, and an unknown id draws a muted empty ring. Indicators: `dotted`, `ring`,
  `progress`, `review`, `ready`, `waiting`, `done`, `canceled`, `duplicate`; tones: `muted`,
  `neutral`, `warning`, `info`, `accent`, `success`, `danger`. Priority levels: `null` (no
  priority, dashes), `0` lowest … `3` high (signal bars filled to the level), `4` highest (danger
  square with "!"). Both are decorative (`aria-hidden`) — always pair them with the status or
  priority as text, or a tooltip on the control holding them; `label` instead makes a standalone
  glyph `role="img"` with that name.
- **Entity preset** — `Select.entity(target, options)` renders icon/color, label, and secondary
  text using `iconKey`, `colorKey`, and `subtitleKey` (or `renderIcon`). `colorKey` takes a CSS
  colour or a token reference (`var(--zx-color-tone-blue-fg)`); without one the glyph is a neutral
  tile in muted ink. `recent` pins a deduplicated
  **Recent** section above ordinary/local/async results; `create: true|actionDescriptor` appends an
  application-owned command at the bottom without changing the selected ID. `recentLabel` and the
  ordinary Select options remain overridable. The preset is backend-neutral: the application
  supplies the loader.
- **Keyboard** (APG combobox) — ArrowDown/Alt+ArrowDown open; arrows navigate and wrap; Home/End;
  Enter selects; Esc closes; Tab closes; printable characters filter (editable) or run a typeahead
  (readonly). `aria-activedescendant` tracks the active option.
- **Appearance** — the highlighted option is a neutral step; a chosen option is a pick and keeps
  the accent tint and its check mark. Group labels are sentence-case captions. The focus ring
  follows keyboard focus: a click on a read-only input (no `filter`) does not draw it
  (`data-focus-origin="pointer"` on the root until the next key). Disabled, the whole control fades
  as a disabled Field does, and not a second time inside one.
- **Quiet fields** — inside `[data-zx-fields="quiet"]` the value reads as text: no border, fill,
  chevron or clear button until hover; full field chrome while focused or open.

#### Select.locale()

`Select.locale(target, options)` returns an ordinary Select: each locale is named in its own language ("Deutsch") with the interface's
name for it beneath ("German"), and the flag of its region or a language chip before it. Names come
from `Intl.DisplayNames`, so no translation table ships. The value is the canonical BCP 47 tag
(`'de-AT'`); `set()` and `value` accept any spelling of a listed tag (`'de_at'`). Everything else —
keyboard map, events, `clearable`, `disabled`, `msg` — is Select's. Field type: `zxselect` with
`props.preset: 'locale'`.

The picker supplies locale names, not translations for the application. It emits `change` without
changing the active language. See the [Locales guide](https://zx.zeyos.com/docs.html#getting-started/locales)
for catalogues, message variables, formatting, and runtime language switching.

```js
Select.locale(el, { locales: ['en-GB', 'de', 'de-AT', 'fr'], value: 'de' });
```

- **Options** — `locales` (tags or `{code, name?, description?, region?}`; invalid tags are left
  out; a short list of common languages by default), `preferred: []` and `preferredLabel` (pinned
  above the list), `displayLocale` (default: the `lang` option, then `getLanguage()`),
  `display: 'both'|'native'|'localized'`, `flags: 'auto'|'emoji'|'code'|'none'|(region, item) => Node`,
  `flagUrl` (image template, `{code}`/`{CODE}`), `flagRegions` (`{ en: 'GB' }` — a language's flag
  when its likely region is not the one meant), `sort: false`, plus Select options. Message overrides
  retain the `localePicker.*` keys. A list longer
  than seven filters locally by native name, localized name, and tag.
- **Flags** — a full-tag `flagRegions` override wins, then the tag's own region (`de-AT` → Austria),
  then a language-level override, then the language's likely region (`Intl.Locale#maximize()`:
  `ja` → Japan). A locale with no country (`es-419`) shows
  its language chip. `flags: 'code'` shows chips throughout — the honest choice where a language is
  not a country.
- **Statics** — `Select.localeItems(locales, options)` returns the rows without the DOM;
  `canonicalLocale(tag)` canonicalizes one tag.

#### Select.country()

`Select.country(target, options)` returns an ordinary Select: a filterable list of ISO 3166-1 countries, named in the interface's language by
`Intl.DisplayNames` and drawn with their flags. The value is the upper-case alpha-2 code (`'DE'`);
`set()` accepts either case. Search matches the name, the code, and the English name, so "Germany"
finds Deutschland in a German interface. Field type: `zxselect` with `props.preset: 'country'`.
Custom descriptions are searchable too. Its `displayLocale` names countries without changing the
application language; see the [Locales guide](https://zx.zeyos.com/docs.html#getting-started/locales).

```js
Select.country(el, { preferred: ['DE', 'AT', 'CH'], value: 'AT', clearable: true });
```

- **Options** — `countries` (codes or `{code, name?, description?}`; all of `COUNTRY_CODES` by
  default), `preferred: []` and `preferredLabel`, `displayLocale`, `flags`, `flagUrl`,
  `showCode: false`, `sort: true` (by name, with `Intl.Collator`), plus Select options. Message
  overrides retain the `countryPicker.*` keys.
- **Statics** — `Select.countryItems(countries, options)` returns the rows without the DOM.

#### flag()

`flag(code, { kind, src, text, label })` draws one flag as a `.zx-flag` span — for a picker row, a
table cell, a profile. `kind: 'auto'` (default) draws the platform's flag emoji where it has them
(`supportsFlagEmoji()`) and a muted code chip where it does not (Windows); `'emoji'`, `'code'`, and
`'image'` force one. Zx ships no flag artwork: `src: '/flags/{code}.svg'` draws from any flag set
the application serves. Decorative (`aria-hidden`) unless `label` is given. Also exported:
`flagEmoji(code)`, `supportsFlagEmoji()`, and `COUNTRY_CODES`.

<!-- /doc -->

<!-- doc:sort-control -->
### SortControl

A searchable field selector with an adjacent icon button to reverse the direction. Each field
appears once. Changing fields preserves direction; toggling direction preserves the field. Built
from `Select`, with its themed popover and keyboard behavior.

- **Options** — `fields: [{id,label}]`, `value: {id,dir:'asc'|'desc'}` (null selects the first field
  ascending), `label` (by default the `sortControl.label` message, and `null` gives no name), `labels: {asc,desc}` to override
  the `sortControl.ascending` and `sortControl.descending` messages, `disabled`.
- **Methods** — defensive `getValue()`, `setValue(value,{silent})`, `enable()`, `disable()`,
  `focus()`, `destroy()`. Unknown fields or directions are rejected. An empty catalogue disables
  selection and returns null.
- **Keyboard** — Tab reaches the direction button and field selector; Space/Enter toggle the
  focused direction button. The field retains Select’s combobox keyboard map. The button’s
  accessible name includes the current direction; its hover title shows current → next direction.
- **Events** — one `change {value:{id,dir}}` event per changed field or direction. Typed search text does
  not change the sort. The application applies the resulting state to its table, data source or route.
<!-- /doc -->

<!-- doc:checklist -->
### Checklist

Searchable multi-check list with optional async loading.

- **Options** — `items`, `valueKey: 'ID'`, `labelKey: 'name'`, `checkedKey: 'on'`, `search: true`,
  `height: 280`, `defaultChecked: false`, `label: null` (heading text and the group's accessible
  name; null uses the `checklist.label` message), `disabled: false`, `hideLabel: false` (leaves out
  the heading; the group keeps its text as `aria-label`), `load: async ()=>items`.
- **In a Field** — field type `checklist` draws no heading of its own: the field's label names the
  group (`aria-labelledby`).
- **Methods** — `setItems()`, `getValues()`, `setValues(ids, {silent})`,
  `checkAll({silent})`/`uncheckAll({silent})` (`silent` updates the boxes without a `change`),
  `search(query)`, `reload()`, `setLabel(text)`, `enable()`/`disable()`, `isDisabled()`. Disabled,
  the search field and every checkbox are disabled (`aria-disabled="true"` on the group) through
  searches, `setItems()` and reloads; values can still be set from code.
- **Events** — `change {values}`, `loaded`.
<!-- /doc -->

<!-- doc:number-field -->
### NumberField

Numeric input with decrement/increment buttons, following the APG **spinbutton** pattern. The step
buttons are `tabindex="-1"`/`aria-hidden` pointer affordances — the input itself is the spinbutton.
Field type: `number`.

- **Options** — `value` (number|null), `min`, `max`, `step: 1`, `largeStep: 10` (PageUp/PageDown
  multiplier), `precision` (decimals; derived from `step` when null), `snap: true` (see
  **Snapping**), `wrap: false` (stepping past
  a bound jumps to the other one), `placeholder`, `unit` (suffix rendered inside the control),
  `group: false` (thousands separators while idle), `locale`, `disabled`, `readonly`, `required`,
  `name`.
- **Methods** — `get()`, `set(value, {silent})` (parses strings, snaps to the step grid, clamps to
  the range; `''`/null clear it), `stepUp(n)`, `stepDown(n)`, `setRange(min, max)`,
  `setReadonly()`, `reset()`, `focus()`, `getInput()`, `enable()`/`disable()`.
- **Events** — `change {value}` (committed), `input {value}` (per keystroke, possibly unsnapped).
- **Snapping** — by default a typed or assigned value is moved onto the `step` grid (step 2 turns
  123 into 124) and rounded to the step's decimals. That suits quantities; it is wrong for a value
  that is not a multiple of anything — an identifier, a seed, a measurement. `snap: false` keeps
  the value exactly as entered: `step` is then only what the buttons and arrow keys add, decimals
  are rounded only to an explicit `precision`, and `min`/`max` still clamp.
- **Keyboard** — ↑/↓ one step, PageUp/PageDown `largeStep` steps, Home/End jump to `min`/`max` when
  set (otherwise they keep their caret meaning), Enter commits, wheel steps while focused.
- **Also exported** — `parseNumber(raw)` (accepts `.` and `,` as the decimal separator, ignores
  grouping, returns null for junk) and `snapNumber(value, {min, max, step, precision})`.
- **In a Field** — field type `number` fills the control column like a text input and takes the
  field key as its `name`.
- **Quiet fields** — inside `[data-zx-fields="quiet"]` the number reads as text: no border, no
  fill, the value start-aligned with the quiet values around it, both steppers at the trailing end
  and hidden (kept in the layout so nothing moves) until hover or focus; full chrome on focus.
<!-- /doc -->

<!-- doc:rating -->
### Rating

Star rating built as an APG **radio group**: one radio per selectable step, a single tab stop,
arrow-key selection. Field type: `rating`.

- **Options** — `value: 0` (0 = unrated), `max: 5`, `allowHalf: false` (renders two radios per
  symbol so every reachable value has a nameable control), `clearable: true` (re-selecting the
  current value clears it), `readonly`, `disabled`, `label: 'Rating'`, `icon: 'star'`,
  `labels: []` (per-step accessible names, lowest first), `showValue: false`, `count` (rating
  count shown beside the value), `size: 'sm'|'md'|'lg'`.
- **Methods** — `get()`, `set(value, {silent})`, `clear()`, `reset()`, `setCount()`,
  `setReadonly()`, `focus()`, `enable()`/`disable()`.
- **Events** — `change {value}`, `hover {value|null}` (pointer or focus preview; null on leave).
- **Keyboard** — ←/↓ and →/↑ step, Home selects the first step, End the last, Delete/Backspace
  clear.
<!-- /doc -->

<!-- doc:slider -->
### Slider

A bounded numeric value set by dragging — a discount rate, a threshold, a weighting. Built on a
native `<input type="range">`, which is where the whole keyboard map and the announcement come
from; everything Zx adds is chrome around it. Field type: `slider`.

- **Options** — `value: 0`, `min: 0`, `max: 100`, `step: 1`, `label: ''`, `hideLabel: false`,
  `showValue: true`, `showBounds: false` (draws `min` and `max` either side of the track),
  `showInput: false` (adds a number box for entering a value precisely instead of aiming at it),
  `unit: ''`, `marks: null` (numbers, or `{value, label}` objects), `disabled: false`,
  `readonly: false`, `size: 'md'|'sm'`, `formatValue: (value) => string`. Each mark sits under
  the thumb's centre at its value; the outermost labels end flush with the track instead of
  spilling out of the component.
- **Methods** — `get()`, `set(value, {silent})`, `setRange(min, max, step?)`, `setLabel()`,
  `setReadonly()`, `focus()`, `enable()`/`disable()`. `value` is also a getter/setter.
- **Events** — `input {value}` continuously while dragging, `change {value}` once the value is
  committed (pointer released, a range key pressed, or the optional number box committed).
- **Behaviour** — values snap to the step grid anchored at `min`, so 5…95 by 10 gives 5, 15, 25 —
  not 10, 20, 30. Bounds win over the grid, so a `max` that is not a whole number of steps above
  `min` stays reachable. A fractional step snaps to the decimals it carries: 0.1 gives 0.3, never
  0.30000000000000004. `stepPrecision(step)` is exported for the same arithmetic elsewhere;
  snapping itself reuses `snapNumber` from NumberField.
- **Keyboard** — arrows step by `step`, Page Up/Page Down jump, Home and End go to the bounds —
  all native. A read-only slider stays focusable and announced but refuses every edit, pointer and
  keyboard alike; a disabled one leaves the tab order entirely.
<!-- /doc -->

<!-- doc:copy -->
### copyButton() / CopyInput

Copying a value, and saying so. A clipboard write is silent, so both of these confirm it in place
— and stay quiet when the browser refuses. Both go through `copyToClipboard()`, which falls back
to a hidden textarea when the async Clipboard API is unavailable or denied.

#### copyButton()

- **Signature** — `copyButton({text, label, title, feedback, feedbackDuration, size, kind, oncopy, signal})`
  → `HTMLButtonElement`.
- **Options** — `text: ''` — a string, or **a function returning one**, which is what a button
  beside a live value needs so the copy is never stale; `label: ''` (empty renders an icon-only
  ghost button), `title`, `feedback` (by default the `copy.copy` and `copy.copied` messages, and `null` gives no text), `feedbackDuration: 2000`,
  `size: 'md'|'sm'`, `kind: 'default'|'primary'|'ghost'`, `signal` (an `AbortSignal`: aborting
  removes the button's listener and timer, and a copy still waiting on the clipboard then reports
  nothing — what a component owning the button passes from its own lifecycle).
- **Events** — `oncopy(text, copied)` is called for every attempt; `copied` is `false` when the
  clipboard refused the write, and the button then stays untouched rather than claiming a copy
  that did not happen.
- **Accessibility** — on success the glyph becomes a tick and a visually hidden `role="status"`
  speaks the confirmation, then both revert. The icon-only form carries the `title` as its
  accessible name. The status line is positioned inside the button, so it never adds scrollable
  overflow to the page or to a scrolling pane.

#### CopyInput

- **Options** — `value: ''`, `label: ''`, `hideLabel: false`, `feedback`, `buttonTitle` (by default
  the `copy.copied` and `copy.copy` messages, and `null` gives no text), `size: 'md'|'sm'`.
- **Methods** — `get()`, `set(value)`, `focus()` (focuses and selects the whole value).
- **Events** — `copy {value, copied}`.
- **Behaviour** — the field is `readonly`, not `disabled`, so the text stays selectable and
  reachable by keyboard; focusing it selects the whole value, which is what someone reaching for
  Ctrl+C expects.
<!-- /doc -->

<!-- doc:date-picker -->
### DatePicker / MonthPicker / TimePicker

Inline, embeddable pickers.

#### DatePicker — APG date grid

- **Options** — `value: Date|null`, `min`, `max`, `weekStart: 1`, `showWeekNumbers: false`,
  `time: false`.
- **Methods** — `get()`, `set()`, `focus()`.
- **Events** — `change {date}`, `monthchange {year, month}`.
- **Keyboard** — arrows move a day, PageUp/PageDown a month, Shift+PageUp/PageDown a year,
  Home/End, Enter/Space select. Day cells carry an `aria-label`.

#### MonthPicker

A 12-month grid. `get()`/`set()` work on the first of the month; event `change {date}`.

#### TimePicker

Two spinbuttons (three with `seconds`), plus an optional clock face behind a toggle button: pick an
hour on the outer (1–12) or inner (13–23, 00) ring and the dial moves on to the minutes. Every mark
is a radio in an APG radio group; the spinbuttons stay the primary control.

- **Options** — `value: null`, `seconds: false`, `step: 5` (minute increment for the arrow keys),
  `clock: true`.
- **Methods** — `get()`, `set()`, `openClock(unit)`, `closeClock()`, `toggleClock()`.
- **Events** — `change {time}`.
<!-- /doc -->

<!-- doc:datebox -->
### Datebox / DateTimeBox

Text date input with a calendar popover. `DateTimeBox(target, opts)` is a Datebox with
`time: true`, which also brings the TimePicker (and its clock face) into the popover. Format
tokens are the date-utility ones: `%d %m %Y %H %M`.

- **Options** — `value: Date | number(unix) | string`, `format: '%d.%m.%Y'`, `displayFormat: null`,
  `time: false`, `min`, `max`, `placeholder`, `clearable: true` (the clear button shows while
  there is a value and the box is enabled; without `clearable` the input keeps no room for it),
  `disabled`.
- **Two formats** — `format` is what the reader types, and what the field shows while it has
  focus; it is parsed, so it takes numeric tokens only. `displayFormat` is what the field shows at
  rest, so a date field reads the way the rest of the screen writes dates (`'%e %b %Y'` → "2 Nov
  2026" beside a header that says "Created 19 Jul 2026"). It is never parsed, so month and weekday
  names (`%b %B %a %A`) are fine; `null` shows `format`. Focus switches the text to the typing
  format, a valid commit on blur or Enter switches it back, and text that failed to parse stays as
  typed. With `time`, a format without `%H`/`%M` gets ` %H:%M` appended, the display format too.
  The placeholder still describes `format`, and string values passed to `set()` are parsed with it.
  `dateboxFormats({format, displayFormat, time})` → `{format, display}` resolves both the same way.
- **In a Field** — field types `date`/`datetime` (and `daterange`) fill the control column like a
  text input and give way in a narrow two-column row; standalone, the box keeps its own width.
- **Methods** — `get(unit='date')` (`'seconds'` → unix), `set(value, {silent})` (accepts a Date;
  pass Date objects, not display strings), `open()`/`close()`, `enable()`/`disable()`, `focus()`.
- **Events** — `change {date}`, `invalid {text}`, `open`, `close`.
- **Quiet fields** — inside `[data-zx-fields="quiet"]` the date reads as text: no border, no fill,
  the calendar button hidden until hover; full chrome on focus. An invalid value keeps its danger
  border. DateRangeBox behaves the same way.
<!-- /doc -->

<!-- doc:date-range -->
### DateRangePicker / DateRangeBox

An inline two-month calendar for picking a start and an end day, plus the form-usable text input that wraps it. The first click opens a range and the second closes it; while an end is pending, hovering and arrow-key focus preview where the range would land, and clicking on or before the pending start restarts it there instead of producing an inverted range. Both grids behave as one roving-focus unit, so arrowing right off 31 August continues on 1 September. Range maths is exported separately as `normalizeRange`, `rangeNights`, `rangeStateOf`, and `clampRange`, so the rules can be reused and tested without a DOM.

#### DateRangePicker

- **Options** — `start: null`, `end: null` (Dates), `min: null`, `max: null`, `months: 2` (a container query drops to one month in narrow hosts), `weekStart: 1`, `showWeekNumbers: false`, `minNights: 0`, `maxNights: null`, `presets: []` (an array of `{name, label, range: () => ({start, end})}`, or `true` for the built-in Today, Yesterday, Last 7 days, Last 30 days, This month, Last month, This quarter, This year), `disabled: false`.
- **Methods** — `get()` → `{start, end}` copies, `set({start, end}, {silent})` (clamped to the bounds, scrolls the first month to the start), `clear({silent})`, `focus()`, `enable()`, `disable()`, `destroy()`.
- **Events** — `change {start, end}` once a range is complete and on clear, `select {start, end}` on every click including the half-open state where `end` is still null, `monthchange {year, month}` when the first visible month moves.
- **Keyboard** — arrows move a day, PageUp/PageDown a month, Shift+PageUp/PageDown a year, Home/End the ends of the week, Enter or Space selects, Escape abandons a half-picked range and restores the last complete one. Days outside `min`/`max` — and, once a start is pending, days that would break `minNights`/`maxNights` — stay keyboard-focusable but carry `aria-disabled="true"`. Committed days carry `data-range="start" | "middle" | "end"` and previewed days `data-range="preview"`; the picker is a `role="group"` holding one `role="grid"` per month, and the selection is announced through a visually hidden `aria-live="polite"` region ("1 – 14 August 2026, 13 nights").
- **Exported helpers** — `normalizeRange(start, end)` orders a pair at local midnight (invalid values become null), `rangeNights(start, end)` counts nights from calendar days so DST never shifts the total, `rangeStateOf(day, start, end)` → `'start' | 'middle' | 'end' | null`, `clampRange(range, {min, max, minNights, maxNights})` pulls a range inside its bounds.

#### DateRangeBox

- **Options** — everything DateRangePicker takes, plus `format: '%d.%m.%Y'`, `displayFormat: null`, `separator: ' – '`, `placeholder: null` (derived from the format when null), `clearable: true` (no clear button while disabled, and no room kept for one without it). Typed text is parsed as `"<start><separator><end>"`; a lone date reads as a one-day range and a trailing separator keeps the range half open. `displayFormat` is the endpoints' format at rest, as on Datebox (`'%e %b %Y'` → "3 Aug 2026 – 9 Aug 2026"); focus switches to `format`, and text left untouched while the calendar holds focus goes back to the display format.
- **Methods** — `get(unit = 'date')` (`'seconds'` returns `{start, end}` as Unix seconds), `set(range, {silent})` accepting `{start, end}` of Dates, Unix-seconds numbers, or formatted strings, `clear({silent})`, `open()`, `close()`, `enable()`, `disable()`, `focus()`, `destroy()`.
- **Events** — `change {start, end}`, `invalid {text}` when the typed value cannot be parsed (the text stays editable and the field takes `data-state="invalid"` plus `aria-invalid`), `open`, `close`.
<!-- /doc -->

<!-- doc:timebox -->
### Timebox

Duration input (H:MM[:SS], optional sign) — a length of time, not a time of day. For a time of day
use `TimePicker` or `DateTimeBox`.

- **Options** — `value: 0`, `unit: 'minutes'|'seconds'|'hours'`, `seconds: false`, `signed: false`,
  `disabled`.
- **Methods** — `get(unit)`, `set(value, unit?, {silent})`, `focus()` (the hours segment),
  `enable()`/`disable()`.
- **Events** — `change {value}`, in `options.unit`.
- **Also exported** — the pure helpers `splitTime` and `joinTime`.
- **Quiet fields** — inside `[data-zx-fields="quiet"]` the segments (native inputs) and the sign
  button drop their border and fill until hover or focus; the sign keeps its colour.
<!-- /doc -->

<!-- doc:message -->
### Message — toasts, inline, progress

Floating toasts come from statics; `new Message(target)` gives an inline, non-floating area with
the same `.show()`. The toast region is `role="status"`/`aria-live` (`role="alert"` for errors).
A floating region sits at the top of the viewport on the inline-end side by default (`top-end`:
the upper right in a left-to-right page), sizes to its messages rather than the page, and uses the
translucent glass surface tokens with a solid fallback. A message is a plain card with a neutral
border; its kind shows in the icon. Floating messages pile into a stack that opens on hover, focus,
or a press (see **Stack**).

- **Statics** — `Message.info/success/warning/error(msg, opts)`,
  `Message.show(msg, { kind, timeout=4000, closable, highlight?, scope?, placement? })` → `{ close() }`,
  `Message.progress(text, {scope?, placement?, highlight?})` → `{ update(pct, text?), done(), fail(text?) }`,
  `Message.setPlacement(placement)` / `Message.getPlacement()`,
  `Message.setStack(enabled)` / `Message.getStack()`. `scope` is an element or selector
  whose nearest Zx theme scope owns that floating region; without it the focused opener supplies
  the scope.
- **Placement** — `placement: 'top-start'|'top'|'top-end'|'bottom-start'|'bottom'|'bottom-end'`
  per call, default `'top-end'`: the block edge, then the inline position, logical, so `start` and
  `end` follow the writing direction and `top`/`bottom` alone are centred.
  `Message.setPlacement(placement)` sets the default for calls that name none and returns the
  placement now in effect (anything unknown restores `'top-end'`); it applies to messages shown
  from then on. Messages of one placement share a region, so a scope has one region per placement
  in use, each carrying `data-placement`. At the foot the newest toast is nearest the edge. The
  distance from the viewport edge is the `--zx-message-offset` custom property (default
  `var(--zx-space-4)`), read from the region's theme scope: set it there or on `:root` to clear a
  header or a status bar. At 640px and narrower every placement spans the foot of the viewport,
  full width. An inline area ignores `placement`.
- **Region lifecycle** — a floating region is created on the first toast for its scope and removed
  when its last toast closes. One whose host was emptied or left the document is replaced on the
  next toast rather than reused, and a scope that is itself detached falls back to the focused
  element's scope. `Message.disposeRegion(scope)` → boolean removes a scope's regions at once — all
  placements, toasts and all — for a host torn down while toasts are still showing. While a modal Dialog or
  Sheet is open the region moves into the topmost one, so toasts and their actions stay visible
  and clickable above it, and moves back when it closes. A press on a toast dismisses no open menu
  or drawer.
- **Per-message options** — `kind: 'info'`, `timeout`, `closable: true`, `maxVisible: 5` (extras
  queue, and hovering pauses dismissal), `highlight: false`.
- **Highlight** — `highlight: 'border'` (or `true`) draws the message's border in the kind colour;
  `highlight: 'animated'` draws it faintly with a light travelling round it, and is the still
  kind-coloured border under `prefers-reduced-motion: reduce`. Per message, or as an inline area's
  default; the message carries it as `data-highlight`. `false` (the default) is the plain card.
- **Stack** — floating regions stack by default, and `stack: true` makes an inline area stack:
  the visible messages pile into one stack, the newest in front, the next two peeking out behind
  it a step smaller, the rest out of sight. `Message.setStack(false)` lists floating messages one
  below another instead (at once, those on screen included; `getStack()` reads it). It
  opens — every visible message laid out with its own height — while the pointer is over it or
  focus is inside it; a press on it that is not on a button (a tap included) keeps it open until a
  press outside it, Escape (which returns focus to where it came from), or `collapse()`. While it
  is open by any of these no message in it times out. The outside press is handled after its own
  click handlers, so a button elsewhere can toggle the stack with
  `isExpanded() ? collapse() : expand()`. Closing a message from the keyboard moves focus to the
  same control of the next message, and from the last one back to where it was before it came
  into the stack. An open floating stack taller than the viewport becomes a scrolling list
  (`data-overflow`) with the newest message in view. `expanded: true` keeps it open without
  holding the timers. Instance methods: `expand()` (opens and keeps it open), `collapse()`,
  `isExpanded()`, `setStack(enabled)`; events `expand` and `collapse`. The root carries
  `data-stack` and `data-state="collapsed"|"expanded"`; document order follows the visual order,
  so Tab meets the messages as they are seen. A stack at the top (inline areas, `top*`) piles
  downwards, one at the foot (`bottom*`, and every region at 640px and narrower) upwards. The
  geometry is the exported pure helper `messageStackLayout(heights, expanded)`.
- **Motion** — a message fades in on `--zx-dur-fast` and settles on `--zx-dur-base`, and leaves on
  `--zx-dur-fast`; it is removed once its exit is over — at once under reduced motion, the system's
  or a `data-zx-motion="reduced"` region's. A stack opens and closes on `--zx-dur-slow`.
- **Action** — `action: { label, onclick?, kind? }` renders one small button (`.zx-btn`,
  `data-size="sm"`, secondary unless `kind` is `primary`/`danger`/`ghost`) in a toast or an inline
  message; activating it runs `onclick(event)` and closes the message. A message with an action
  stays at least 8000ms (`timeout: 0` still persists). Every message holds its timer while the
  pointer is over it or focus is inside it (WCAG 2.2.1) and resumes once neither is; the region is
  not modal, so Tab moves between the action and the close button, and closing a message that holds
  focus returns focus to where it came from. The live region still announces the text.
- **Leading** — `leading: Node | component` (an Avatar, say) replaces the kind icon. It is
  decorative; the text must name what it shows.
- **Handle** — every `show()` (static or inline) and `info/success/warning/error()` return
  `{ close() }`; closing twice, or a queued message, is safe.
<!-- /doc -->

<!-- doc:modal -->
### Modal

Thin overlay on the native `<dialog>` element. The surface uses the shared, reading-sized overlay
panel material; the backdrop uses `--zx-color-overlay-backdrop`, and focus returns to the opener on close.

- **Options** — `content`, `width: 'auto'`, `fullscreen: false`, `closable: true`,
  `lightDismiss: false`, `destroyOnClose: false`, `scope: null` (the opener's nearest Zx theme scope
  by default). The scope is resolved again on every `open()`; a `scope` element not yet in the
  document leaves the dialog detached until then, rather than parking it on `<body>` outside the theme.
- **Methods** — `open()`, `close(result?)`, `setContent()`, `setSize(width)` (what `width` takes, open
  or closed), `isOpen()`.
- **Small screens** — `fullscreen: 'auto'` fills the screen while the viewport is narrower than 640px
  and floats above that, also when it changes while the panel is open; `'always'` fills any screen.
  Filled, the panel is opaque, has no frame, and keeps clear of a phone's notch and home bar; the root
  carries `data-fullscreen`. Use `'auto'` for a form or a long read, and leave a short question
  floating. A Sheet has sizes of its own and takes no `fullscreen`.
- **Events** — `open`, `close {result}`, `closed {result}`, `cancel {reason}`. `close` says what was
  decided, while the panel is still leaving the screen; `closed` follows every `close` once the exit is
  over — at once where nothing moves — unless the dialog was opened again meanwhile. Empty the panel, or
  free what it held, on `closed`. It comes before `destroyOnClose` removes the dialog, and `destroy()`
  during the exit, or on an open dialog, fires it first.
- **Motion** — a dialog rises a little and settles: a fade on `--zx-dur-fast`, a move and scale on
  `--zx-dur-slow` with `--zx-ease-enter`, the backdrop on `--zx-dur-base`. It leaves on
  `--zx-dur-base` and takes no pointer input on its way out; `close` is emitted as before, and
  `destroyOnClose` waits for the exit. Exits need `overlay` support; elsewhere a dialog closes
  instantly. Dialog shares it; Sheet slides instead.
- **Focus** — opening focuses an `autofocus` control, else the first focusable one. A panel with
  nothing focusable takes focus itself (`tabindex="-1"`, outside the Tab order) and draws no focus
  ring, keeping its elevation: the panel is a surface, not a control (`data-zx-focus="container"`).
- **Dismissal** — everything the reader does to dismiss an overlay raises `cancel` first, with
  `reason` `'escape'`, `'close-button'` (Dialog/Sheet header ✕), `'button'` (a footer button whose
  action is `'cancel'`), `'backdrop'` (`lightDismiss`), `'outside'` or `'drag'` (Sheet).
  `event.preventDefault()` keeps it open, which is the place for an "unsaved changes" check.
  A programmatic `close()` raises no `cancel`. Escape is handled by Zx rather than by the browser's
  close request, so preventing it holds however often the key is pressed; a handler that calls
  `preventDefault()` on the Escape keydown (a popup inside the dialog, your own) keeps the key.
- **Without `showModal()`** — in a DOM that has `<dialog>` but not `showModal()` (jsdom, for unit
  tests), Modal, Dialog and Sheet present themselves through the `open` attribute instead.
  `open()`, `close(result)`, `isOpen()`, Escape, `cancel`, the events and `destroy()` work the
  same; there is no top layer, no inert page, no backdrop and no `aria-modal`, so modality itself
  is not testable there.
<!-- /doc -->

<!-- doc:dialog -->
### Dialog (extends Modal)

Structured modal: a header with title and close button, a body, and footer buttons.

- **Options** — `title` (text, a node, or an object with `toElement()`), `size: 'sm'|'md'|'lg'|number`,
  `fullscreen: false|'auto'|'always'` (see Modal: `'auto'` for a form on a phone),
  `buttons: [{ label, kind, action: 'close'|'cancel'|fn(dialog), align, busy, disabled, autofocus, shortcut }]`,
  `closable: true`.
  `closable: false` refuses Escape and takes the header ✕ away entirely: it is not displayed, not
  focusable, and closes nothing. Close such a dialog from a footer button or with `close()`.
- **Methods** — `setTitle()`, `setContent()`, `setSize(size)`, `setButtons()`,
  `updateButton(index, partial)`, `addView(key, { title?, content, buttons? })`, `showView(key)`.
- **Footer** — `align: 'start'` sets a button apart at the start of the footer, for an action that is
  not the dialog's answer ("Copy link", "Save draft"); it comes first for Tab too. `busy: true` shows a
  button at work: it keeps focus and does nothing. `updateButton(1, { busy: true })` changes one button
  by its place in the list you gave, without drawing the others again, so focus stays; the change is
  still there when a view comes back, and an index the footer does not have throws a `RangeError`. On a
  phone the footer wraps, and below 480px it leaves out the drawn key hints.
- **Events** — Modal's: `open`, `close {result}`, `closed {result}` when the exit is over, and
  `cancel {reason}`.
- **Motion** — Modal's: it rises a little and settles on `--zx-dur-slow`, and leaves on
  `--zx-dur-base` where `overlay` is supported.
- **Statics returning Promises** — `Dialog.alert({ title, message, okLabel })`,
  `Dialog.confirm({ title, message, okLabel, cancelLabel, danger })` → boolean,
  `Dialog.prompt({ title, message, value, placeholder, okLabel, cancelLabel })` → string|null.
  The labels default to the translated "OK" and "Cancel"; name the action instead where you can
  ("Delete", "Rename").
- **Confirm and do it** — `Dialog.confirm({ ..., action: () => api.remove(id) })` runs the function
  when the reader confirms and keeps the dialog open while its promise is pending: the confirm button
  is busy, and Cancel, the ✕ and Escape are off, since closing would not stop the work. It closes and
  resolves `true` when that worked. When it throws or rejects, the dialog stays, says the error's
  `message` (or "That did not work. Try again.") as an alert, and the reader tries again or cancels:
  throw errors whose message a reader understands. `warning: 'This cannot be undone.'` is one line in
  the danger colour, `consequences: ['48 tasks', '112 files']` what goes with it (text or a node; an
  array is a list), and `keys: true` confirms with Mod+Enter from anywhere in the dialog and shows the
  keys on both buttons.
- **Type to confirm** — `Dialog.confirm({ ..., confirmText: 'Website Redesign' })` adds an input
  labelled "Type **Website Redesign** to confirm" (a real `<label>`; message
  `dialog.typeToConfirm`, `'Type %1 to confirm'`). Focus starts in the input; the confirm button
  stays disabled, and Enter does nothing, until the value matches exactly (case-sensitive, ignoring
  surrounding spaces). Escape, the close button, and Cancel resolve `false` as before. Use it for
  deletes that cannot be undone, with `danger: true` and an `okLabel` that names the action.
<!-- /doc -->

<!-- doc:sheet -->
### Sheet

Edge-anchored surface — a `Dialog` attached to one side of the viewport instead of floating in the
middle. One primitive covers both side sheets and mobile drawers, which differ mainly in the edge they take, so
`side` replaces what would otherwise be two components. Inherits the whole Dialog anatomy: title,
footer buttons, switchable views, focus restoration, and the reading-sized overlay panel material.
When a Dock adopts it, the Sheet becomes an opaque layout surface instead.

- **Options** — `side: 'end'` (`'start' | 'end' | 'top' | 'bottom'`, logical), `modal: true`
  (`true | 'trap-focus' | false`), `backdrop: 'dim'` (`'dim' | 'blur' | 'none'`), `size: null`
  (CSS length or px number, applied to whichever axis `side` implies), `closeButton: true`
  (independent of `closable`, which governs Escape; when false the ✕ is not displayed, not
  focusable, and closes nothing), plus everything Dialog takes — `title`, `content`, `buttons`, `closable`, `lightDismiss`
  (defaults to `true` here, unlike Modal), `destroyOnClose`, `scope`.
- **Methods** — `open()`, `close(result?)`, `setSide(side)`, `getSide()`, `setSize(size)`,
  `isModal()`, `isDocked()`, `isOpen()`, `getSize()`, `snapTo(target)`, plus Dialog's `setTitle()`, `setContent()`,
  `setButtons()`, `addView()`, `showView()`.
- **Events** — `open`, `close {result}`, `closed {result}` (when the exit is over, as in Modal),
  `cancel {reason}` (preventable; raised by Escape, the ✕,
  a backdrop click or outside press, and a dismissing drag — see Modal's **Dismissal**),
  `resize {size, ratio}`, `dockchange {docked, dock}`.
- **Docked** — a sheet has two lives, and it does not choose between them: `Dock.adopt(sheet)`
  makes it a track in that dock's flow instead of an overlay, and the dock then owns its side,
  size, and resizing. A docked sheet is always non-modal, `close()` collapses its track to zero
  rather than sliding away, and Escape and outside-click stop dismissing it — it is part of the
  layout, not something covering it. `Dock.release(sheet)` hands it back. Nothing is rebuilt
  across a handoff: the element moves and reopens in place, so DOM state and listeners survive,
  and no `open`/`close` is emitted for what is only a change of address.
- **Modality** — `true` delegates focus containment, page inertness, Escape, and the backdrop to
  the browser through `showModal()`. Floating `'trap-focus'` and `false` sheets use a manual
  Popover top layer, so they stay viewport-anchored even inside a transformed or clipped theme
  scope while the page keeps scrolling and stays interactive. Escape and outside-click are
  re-implemented through the overlay stack, and `'trap-focus'` adds `focusTrap()` on top: Esc
  closes the sheet when focus is in it (or in a popup it opened) and no popup above it takes the
  key first, an Esc already handled inside (`defaultPrevented`) is ignored, and a press inside a
  menu or dropdown anchored in the sheet counts as inside the sheet. Closing the sheet closes the
  popups it opened. Light dismiss stops at the first layer that contains the press: a press inside
  the upper of two light-dismiss sheets (or inside any overlay above this one) closes neither the
  lower sheet nor anything beneath it; a press outside every layer closes each one that
  light-dismisses. A floating non-modal sheet opened from inside a modal Dialog is hosted by that
  dialog while open, so it stays usable above it, closes when the dialog closes, and goes back to
  its theme scope when it closes. Their top-layer backdrop is
  explicitly transparent and non-filtering; `backdrop` is meaningful only when `modal` is `true`.
  A docked Sheet remains a native non-modal dialog in its Dock's flow. Where the platform has no
  `showPopover()` (jsdom), a floating non-modal sheet is presented the same in-flow way, without
  the top layer.
- **Resizing and detents** — `resizable` makes the inner edge draggable between `min` and `max`.
  `snap` gives it detents: a number at or below 1 is a fraction of the viewport along the sheet's
  axis, anything larger is pixels, and a string is any CSS length (`'320px'`, `'90%'`). With
  detents a drag settles on the nearest one rather than where it was released, and `snapTo(index)`
  or `snapTo(value)` moves there directly. Dragging below half the smallest allowed size dismisses
  a `closable` sheet, so resize, detent, and swipe-to-dismiss are one gesture whose meaning is
  decided when the pointer settles. `getSize()` reports the current pixel size. A sheet that is
  neither `resizable` nor snapping still has a draggable handle where `handle` shows one — that is
  what makes a drawer dismissible — but the drag may only take size away, never add it, so it
  cannot be grown by dragging when nothing asked for resizing.
- **Handle** — `handle: 'auto'` shows a grab handle on `top` and `bottom` sheets, which is what
  makes them read as drawers; `true` and `false` force it either way. It exists whenever the sheet
  is `resizable` or has `snap`, visible or not. It is a `separator` with live
  `aria-valuenow`/`aria-valuemin`/`aria-valuemax`: arrow keys along the axis step it by 16px, Shift
  by 64px. A docked sheet hides its handle — the dock's own divider resizes it there.
- **Custom properties** — `--zx-sheet-size` (written by `size`; the per-side default otherwise)
  and `--zx-sheet-radius` (inner corners of a top/bottom sheet, default `--zx-radius-lg`) are
  internal geometry, not published styling hooks — prefer the options. `--zx-overlay-blur` is a
  tier-2 semantic token and is public: it sets the `'blur'` backdrop's radius, default `8px`.
- **Motion** — the sheet slides in on `--zx-dur-slow` with `--zx-ease-drawer` while it fades in on
  `--zx-dur-fast`, via `@starting-style`; it leaves on `--zx-dur-base` with `--zx-ease`, through
  `transition-behavior: allow-discrete` on `display`/`overlay`, taking no pointer input on its way
  out. The exit needs `overlay` support; elsewhere the sheet closes instantly rather than sliding
  out beneath the page. A docked track's collapse and a stack's shift keep their own timing on
  `--zx-ease-drawer`. All of it sits inside `prefers-reduced-motion: no-preference`, and stops
  inside a `data-zx-motion="reduced"` region.
- **Keyboard and screen readers** — identical to Dialog: the native `<dialog>` supplies the role
  and `aria-labelledby` points at the title. Escape closes when `closable`, focus moves to the
  `[autofocus]` control or the first focusable descendant on open, and returns to the opener on
  close. Tab cycles within the sheet when `modal` is `true` or `'trap-focus'`.
<!-- /doc -->

<!-- doc:sheet-stack -->
### SheetStack

An ordered group of Sheets that reads as one drill-down. Deliberately tiny, because the browser
already does the hard part: nested dialogs stack in the top layer by open order, so there is no
z-index bookkeeping, and Escape closes only the topmost, so unwinding one level at a time is
native. What is left is which sheet sits at which depth, written onto the elements as `data-depth`
and `--zx-sheet-depth` for CSS to interpret.

Owns no element, so it is a controller rather than a `Component` — constructed with options
alone, `new SheetStack({…})`.

- **Options** — `layout: 'stack'` (`'stack' | 'cascade'`), `offset: 24`, `scale: 0.04`, `max: 3`.
- **Methods** — `push(sheet)`, `pop()`, `popTo(sheet)`, `clear()`, `top()`, `size()`, `sheets()`,
  `has(sheet)`, `on/off/once`, `destroy()`.
- **Events** — `push {sheet, depth}`, `pop {sheet}`. `pop` fires however a sheet left — popped,
  dismissed with Escape, or closed by its own button.
- **Layouts** — `stack` slides each covered sheet back toward its own edge, scales it down, and
  takes it out of the tab order; only the top one is usable, which is the drill-down feel.
  `cascade` shifts each covered sheet clear of the ones in front — by their measured size, not a
  guess — so they sit side by side and all stay usable. `cascade` is usually the right one for an
  ERP screen, where the parent record should stay readable while a line item is edited.
- **Depth** — numbered from the top: the visible sheet is `0`. Past `max` a sheet stops being
  drawn but stays open and in the stack. In a `stack` only the topmost backdrop shades the page;
  one per depth would compound into black. A `cascade` shades nothing — a backdrop paints directly
  beneath its own dialog in the top layer, so the top sheet's would dim exactly the sheets the
  layout exists to keep readable. Pair a cascade with `modal: false` when the page behind it
  should stay live as well.
- **Ownership** — the stack never owns its sheets. `destroy()` empties it and strips the depth
  styling without closing anything.
- **Accessibility** — for `stack`, covered sheets are `inert`. The browser does that on its own
  for stacked *modal* dialogs, but a non-modal stack gets nothing, so the attribute is set either
  way. `cascade` deliberately leaves them interactive.
- **Gotcha** — `close()` on a dialog dispatches its `close` event in a queued task, not
  synchronously. `pop()` therefore removes the sheet from the stack itself rather than waiting for
  the event, so `popTo()` and `clear()` can loop without racing it.
<!-- /doc -->

<!-- doc:dropdown -->
### Dropdown

Generic anchored popover in the top layer, constructed as `new Dropdown(anchor, options)`. It
light-dismisses on an outside click or Esc, mirrors `aria-expanded` onto the anchor, and stays a
DOM child of the anchor's nearest Zx theme scope while the browser lifts it into the top layer.

- **Options** — `content`,
  `placement: 'bottom-start'|'bottom-end'|'top-start'|'top-end'|'bottom'|'top'` plus the matching
  `left*` and `right*` placements, `offset: 4`,
  `matchWidth: false`, `openOn: 'click'|'manual'`, `closeOnSelect: false`, `scope: null` (the
  anchor's nearest Zx theme scope by default).
- **Hosting** — the host is resolved again on every `open()`. A dropdown created before its anchor
  is in the document keeps its panel detached until the first open instead of parking it on
  `<body>`, so an anchor inserted into a `[data-zx-theme]` region or a `.zx-scope` afterwards still
  gets its theme. Tooltip, MenuButton, and ContextMenu panels follow the same rule. While open, a
  panel whose anchor sits in an open `<dialog>` (a modal Dialog or Sheet, a focus-trapping or
  non-modal Sheet) is hosted by that dialog instead, so `showModal()` does not make it inert and a
  focus trap still reaches it; it returns to the theme scope when it closes.
- **Overlay stack** — an open panel is one entry on the shared overlay stack
  (`src/core/overlay-stack.js`). Esc closes only the topmost layer that takes it, and an Esc that
  something inside already handled (`defaultPrevented`) closes nothing. A press outside the panel
  and every overlay opened from it closes it; a press on the anchor does not. Light dismiss stops
  at the first layer that contains the press, so a press inside an overlay above the panel (one
  not opened from it) leaves the panel open; nothing below an open modal reacts at all. A panel
  opened from inside another overlay closes with that overlay.
- **Keyboard** — the panel follows its trigger in the Tab order: Tab on the anchor of an open panel
  moves to the panel's first Tab stop, or onto the panel itself when it has a `tabindex` of 0 or
  more (it then shows focus as a region, with the ring inside its edge; a panel only a script
  focuses draws none); Tab past
  the last stop continues with whatever follows the anchor; Shift+Tab from the first
  stop returns to the anchor. A Tab stop is what the browser itself stops at: a `tabindex="-1"` part
  of a composite (a Select's toggle), a roving toolbar's inactive items, disabled, hidden and inert
  controls, and all but one radio of a group are not. A panel with no Tab stop is skipped. Esc and `close()` with
  focus inside return focus to the anchor. Opening moves no focus — give the panel `role` and
  `aria-*` semantics yourself if it is more than a disclosure.
- **Motion** — the panel grows out of its anchor and shrinks back into it (`data-zx-overlay="anchored"`,
  from the edge facing the anchor even when it flips): a fade on `--zx-dur-fast`, a scale on
  `--zx-dur-base` with `--zx-ease-enter`, and an exit on `--zx-dur-fast`. `close()` changes state,
  `aria-expanded` and focus and emits `close` at once; the panel's positioning, and its way back out of
  a dialog, are released after the exit. Opened again while leaving, it reverses. Exits need
  `overlay` support; elsewhere the panel closes instantly.
- **Methods** — `open()`, `close()`, `toggle()`, `isOpen()`, `setContent()`, `getPanel()`.
- **Events** — `open`, `close`.
<!-- /doc -->

<!-- doc:menu-button -->
### MenuButton — APG menu button

A button that opens a `role="menu"`.

- **Options** — `label`, `icon`, `kind`, `placement`, `styled: true` (`false` gives an existing button
  the menu and its semantics and leaves its look alone), and a shared `items` entry model:
  - `'-'` or `{type: 'separator'}` draws a separator; `{type: 'heading', label}` draws a visible,
    non-interactive heading.
  - Actions keep `label`, `icon`, `value`, `disabled`, `danger`, and `onselect`, and may add
    `description`, `badge`, `shortcut`, or a text/Node `adornment`.
  - `href`, `target`, and `rel` render a genuine safe native link, preserving modifier clicks and
    targets. Executable URL schemes are rejected; `_blank` receives `noopener noreferrer` by
    default.
  - `role: 'menuitemcheckbox'|'menuitemradio'` with `checked` exposes an APG checked action.
    Choosing one updates it in place — a checkbox toggles, a radio is checked and the other radio
    items of its section (between separators or headings) are unchecked — and `select` reports the
    new state as `detail.checked`. Preventing `select` leaves the state as it was; the item objects
    passed in are not modified, so call `setItems()` to keep the model in step. A checked action may
    have an `icon` too: the mark and the icon then each get a column, and every label of the menu
    starts after both.
  - `{type: 'choice', label, value, options: [{value, label, icon|glyph}], onselect(value, entry,
    menu)}` draws a setting chosen in place — a theme, a layout: the label, then a small segmented
    group of `menuitemradio` options named by it. Choosing an option checks it and calls
    `onselect`; the menu stays open so the change shows, and `select` does not fire. Left and Right
    move within the row; Up and Down leave it, landing on another row's checked option.
    `AccountMenu` takes the same entries; `ContextMenu`, which closes on every activation, leaves
    them out.
- **Methods** — `setItems()`, `open({returnFocus})`, `close()`, `toggle()` (opens when closed,
  closes when open, moves no focus), `isOpen()`, `setLabel()`, `setIcon(name|null)` (for a menu whose
  glyph shows what is chosen), `getTrigger()`, `getPanel()`, `focusFirst({returnFocus})`,
  `focusLast({returnFocus})`.
- **Events** — `select {value, item}`, `open`, `close`.
- **Focus return** — choosing an item closes the menu and returns focus to the trigger before the
  `select` event and the item's `onselect` run, so a dialog they open returns to the trigger when
  it closes, and focus they move themselves stays where they put it. Escape returns focus the same
  way. `returnFocus` sets the destination for one opening: `true` (default) is the trigger, an
  element is that element — the list row a keyboard shortcut opened the menu from — and `false`
  leaves focus alone.
- **Cancellation** — `select` is cancelable. Preventing it skips the item's `onselect` callback and
  leaves the menu open with focus back on the item, which is the composition seam used by
  `AccountMenu` and rail flyouts.
- **Keyboard** — ArrowDown/Enter/Space open and focus the first item; ArrowUp opens and focuses the
  last; arrows cycle; Home/End; typeahead; Enter/Space select; Esc/Tab close. Esc reaches the menu
  through the overlay stack, so inside a Sheet or Dialog it closes the menu and leaves the sheet
  open; a menu opened inside a modal Dialog is hosted by it and stays usable.
- **Appearance** — the highlighted item is a neutral step, a checked item keeps its accent check
  mark, and section headings are sentence-case captions. In a menu narrower than its text a
  `description` wraps and a label ends in an ellipsis. ContextMenu shares the same rules.
<!-- /doc -->

<!-- doc:context-menu -->
### ContextMenu

Right-click menu for a region or a row, implementing the APG menu pattern. Attaches to an existing
element and never changes it: the menu lives in the top layer, anchored to a zero-sized element
parked at the pointer, so it flips near a viewport edge like every other floating panel.

- **Constructor** — `new ContextMenu(target, options)` where `target` is an element or selector.
  Unlike most components the target is not enhanced or replaced; `destroy()` removes only the
  anchor the menu created.
- **Options** — `items: []` uses the same headings, separators, links, descriptions, trailing
  metadata, checked roles, and ordinary action shape MenuButton takes, **or a function**
  `(context) => items` called on
  every opening so a row menu can disable the actions that row does not allow; returning an empty
  array cancels the opening and leaves the platform menu alone. `selector: null` restricts the
  menu to matching descendants and reports the matched element as the context — a table passes
  `'tbody tr'` here and needs one instance, not one per row.
- **Methods** — `setItems(items)`, `openAt(x, y, context?)` (viewport coordinates),
  `openAtElement(element)`, `close()`, `isOpen()`, `getContext()`.
- **Events** — `select {value, item, context}`, `open {context}`, `close`. Subscribe with
  `menu.on('select', …)` or the `onselect` option: the component's root is the anchor on
  `<body>`, so the bubbling `zx-select` DOM event is dispatched there and not through the
  region the menu belongs to — delegation on the target will not see it.
- **Keyboard** — the Menu key and Shift+F10 open the menu at the focused element, which is the
  half most pointer-only context menus miss. Arrows move between items, typing jumps to one by its
  first letters, Enter and Space activate, Escape and Tab close — and closing returns focus to
  wherever it came from.
- **Cancellation** — `select` is cancelable just like MenuButton. Preventing it suppresses the
  item callback and native navigation and leaves the context menu open.
<!-- /doc -->

<!-- doc:tooltip -->
### Tooltip

A description bubble anchored to another element. The panel is a manual popover positioned by the kernel's `position()`, so it escapes clipping and stacking contexts and flips near a viewport edge; it carries `role="tooltip"` and a generated id, and the anchor's `aria-describedby` includes its id only while it is open — opening adds the id to whatever the attribute holds then, and closing removes only that id, so ids added by others (a field error) stay. The bubble contains no focusable controls and stays visible while the pointer is over either the anchor or the bubble. Keyboard focus on the anchor independently keeps it visible. Hover opens it after `delay`; keyboard focus opens it immediately, because a keyboard user cannot hover a moment longer; a touch pointer never opens it, since a bubble with no "move away" gesture would simply stick. Only one is ever visible at a time, which falls out of the dismissal rules rather than a registry.

- **Options** — `content` (string, Node, or a function re-evaluated on every open), `placement`
  (`'top'` default, plus top/bottom/left/right and their start/end variants), `offset` (6), `delay`
  (400), `hideDelay` (80), `maxWidth` (260; a number is pixels, a string is any CSS length),
  `trigger` (`'both'` default, or `'hover'`, `'focus'`, `'manual'` — `manual` installs no listeners
  at all and leaves everything to the methods), `disabled` (false).
- **Motion** — like Dropdown's panel, the bubble grows out of its anchor and shrinks back into it;
  `hide()` takes its id out of `aria-describedby` at once and empties the bubble after the exit.
- **Methods** — `show()`, `hide()`, `toggle()`, `isOpen()`, `setContent(content)`, `enable()`, `disable()`, `isDisabled()`, `getAnchor()`, `destroy()`. Convenience factories: `tooltip(anchor, contentOrOptions)` takes either a content value or a full option object, and `describe(anchor, text)` is the one-liner replacement for a `title` attribute. Both return the instance.
- **Events** — `open`, `close`. Both fire only on a real transition, so a `show()` on an open tooltip is silent.
- **Keyboard** — Focusing the anchor opens the tooltip at once; it closes after both focus and hover have left the anchor and bubble. `Escape` closes it without moving focus (WCAG 1.4.13 "dismissible") — and only it, when it is the topmost open overlay, so one press never closes a tooltip and the menu beneath it. A `pointerdown` anywhere closes it, and focus that arrives with a click does not re-open it. A closed tooltip listens to nothing outside its anchor; an open one is an entry on the shared overlay stack.
<!-- /doc -->

<!-- doc:split-view -->
### SplitView

Two panes with a divider the user owns. The layout is a three-track CSS grid driven by one custom property, `--zx-split-size`, so a drag writes a single style value per frame and the browser does the rest. That property holds whatever was asked for: `38%` stays a percentage and keeps tracking the container until someone drags, at which point it becomes pixels and stays put. The divider follows the WAI-ARIA window splitter pattern — a focusable `separator` with live pixel `aria-valuenow`/`aria-valuemin`/`aria-valuemax` — and a `ResizeObserver` re-clamps the size when the container shrinks, bailing on a container that measures zero (a hidden tab, a detached node) rather than flattening a good size to nothing. A split view given an existing element with children adopts the first two as its panes and hands them back on `destroy()`.

- **Options** — `orientation` (`'horizontal'` default: panes side by side behind a vertical divider; `'vertical'` stacks them), `start` / `end` (Node, Component, string, or null), `size` (`'38%'`; a number is pixels, a string is any CSS length), `min` (160), `max` (null — "whatever the container allows"), `collapsible` (`false`, `'start'`, or `'end'`), `collapsed` (false, true, or a pane name), `snap` (0 — a radius in pixels within which a settled drag lands exactly on the initial size, the minimum, or the maximum), `storageKey` (null; storage failures degrade to memory rather than throwing), `disabled` (false), `label` (`'Resize panes'`).
- **Methods** — `setSize(value)`, `getSize()` (pixels), `getRatio()`, `setStart(content)`, `setEnd(content)`, `collapse(which)`, `expand()`, `isCollapsed()` (returns the pane name or false), `enable()`, `disable()`, `isDisabled()`, `destroy()`. The setters are programmatic and emit nothing.
- **Events** — `resize` `{size, ratio}`, throttled to at most once per animation frame during a drag; `resizeend` `{size, ratio}` once an interaction settles (a drag ends, a key moves the divider, a double-click resets it); `collapse` `{pane}`; `expand`. A press that never moved is a click, not a resize, and reports nothing.
- **Keyboard** — With the divider focused: `←` / `→` (horizontal) or `↑` / `↓` (vertical) move it 16px, `Shift` with an arrow moves 64px, `Home` goes to the minimum, `End` to the maximum, and `Enter` or `Space` folds a collapsible pane away and brings it back. Any key that moves the divider expands a collapsed pane first. Double-clicking the divider resets it to the initial `size`.
<!-- /doc -->

<!-- doc:table -->
### Table

**Group and section rows.** `rowKind` names the field (or a callback) that classifies a row, and
`rowKinds` maps a kind to `{span, render, class}`. A `span: true` row renders one
`<th scope="colgroup">` across every rendered cell — including the selection and reorder columns —
and carries no others, which is what a heading row in a billing document actually is. Both
default to null, so a table that sets neither renders exactly as before. While any spanning row is
present the header sort controls are withheld and `setSort()` is a no-op: sorting a grouped table
scatters its positions out of their sections, and silently doing so is worse than not offering it.
The stacked presentation renders the heading alone rather than a row of labelled blanks.

Sortable, selectable, sticky-header data table. `fr` widths fill the container while px/auto
widths scroll horizontally, and multi-select adds a tri-state header checkbox plus Shift+click
range select.

- **Options** — `columns: [{ id, label, ariaLabel?, sortable?, width ('120px'|'2fr'|'auto'),
  minWidth?, pin?: 'start'|'end', group?, align,
  type?: 'text'|'number'|'currency'|'percent'|'unit', locale?, decimals?, currency?, unit?,
  render?: (row,i)=>Node|string, sortValue?, headerTitle? }]`, `data`, `rowId: 'ID'`,
  `sort: { id, dir }`, `sortMode: 'local'|'server'`, `selectable: false|'single'|'multi'`,
  `stickyHeader: true`, `height`, `virtual: false`, `emptyText`, `rowClass`, `zebra: true`, `variant:
  'default'|'plain'`, `hierarchy: false|{parentId, column?, expanded?}`, `interactive: false`,
  and `label`/`labelledBy`. Locale, currency, unit, and decimals may be row callbacks; values
  remain numbers in row data while display formatting is locale-aware.
- **Appearance** — the header sits on the table's surface (no band) in the muted text colour at a
  medium weight, sentence case; the sorted column's label takes the text colour beside its arrow.
  Rows are divided by `--zx-color-border-subtle`, the header by the ordinary border, and every cell
  uses tabular figures. Checked rows of a multi-selection keep the accent tint (`--zx-color-bg-selected`);
  the selected row of a `selectable: 'single'` table is the current record of a master–detail list
  and takes the neutral `--zx-color-bg-current` fill. Sortable and plain headers set the same type,
  and the scroll region reserves no scrollbar gutter until the table actually scrolls.
- **Column widths** — `fr` columns share what the columns with a CSS length leave over, and never
  less than their `minWidth` (a CSS length or a number of pixels, default `'5rem'`; `0` lifts the
  floor). The table takes a minimum width from those floors, so a container too narrow for them
  scrolls the table inline instead of squeezing the `fr` columns to nothing — in a windowed table
  as well. `minWidth` is also honoured on an `auto` column of a table with a fixed layout (one
  with `fr` columns, or `virtual`), where it has no default; a column with a CSS length `width`
  ignores it. `width` takes a CSS length, a percentage, `'auto'` or an `fr` proportion. Anything
  else — a number, grid track syntax such as `minmax(14rem, 3fr)` — counts as `auto`, with a warning
  in the console: write that one as `width: '3fr', minWidth: '14rem'`.
- **Sticky header** — `stickyHeader: true` sticks the column headers to the top of the table's
  **own scroll region** while its rows scroll. That takes a bounded region: set `height`, or use
  `virtual`, which caps the region at the window height. A table without one grows to the height
  of its rows, never scrolls itself, and its header leaves with the page; to keep a header in view
  while the *page* scrolls, give the table the height of the area it sits in. Header cells sit at
  `z-index: 2` inside the scroll region.
- **Pinned columns** — `pin: 'start'|'end'` on a column keeps it in view at that inline edge of
  the scroll region while the table scrolls sideways (`position: sticky`, so it follows the
  writing direction). A pinned column stays where the column order puts it and sticks once it
  reaches the edge: declare a `'start'` column before the columns it should stay in front of and
  an `'end'` column after them. Several pinned columns stack in column order, and the row handle
  and selection checkbox columns are pinned along with the first `'start'` column. Give a pinned
  column a `width` or keep it short — what is pinned is taken from the room the others scroll in.
  A cell focused by keyboard scrolls clear of the pinned columns. Pinning is not applied while
  the table is stacked (`responsive`). Pinned cells are opaque and paint the row's fill
  themselves; `--zx-table-pin-bg` sets their base, the header background unless set. Cells carry
  `data-pin="start"|"end"`, and `data-pin-edge` on the column next to the scrolling ones.
- **Header groups** — `group: 'Label'` on adjacent visible columns (with the same `pin`) gives
  them one shared header cell in a second header row above the column labels: a
  `<th scope="col">` with the right `colspan`, so assistive technology announces the group with
  every cell beneath it. Columns without a `group` have a blank above them. The group row holds
  no controls and takes no part in sorting or keyboard navigation; it counts as a row in
  `aria-rowcount`/`aria-rowindex`. Hiding or reordering columns regroups what is left: a group
  interrupted by another column becomes two cells. It works in plain, hierarchical and windowed
  tables, and sticks with the header.
- **Columns in the DOM** — every header and body cell carries `data-column="<id>"` in every mode,
  read-only included, so a table can be styled per column. A column with `label: ''` (icons,
  actions) keeps a blank header named by `ariaLabel`, or by its id; `ariaLabel` also names the
  column in the chooser and its cell editors.
- **`variant: 'plain'`** — for a table inside a card or panel that already draws the box: no outer
  frame, no header band, no zebra, hairline row dividers. Reflected as `data-variant="plain"` on the
  root; TableView passes it through `table: { variant: 'plain' }`.
- **Methods** — `setData()`, `addData()`, `updateRow(id,row)`, `removeRow(id)`, `getRow(id)`,
  `getData()`, `empty()`, `setSort(id,dir)`, `getSort()`, `clearSort()`, `getSelection()`, `setSelection(ids)`,
  `clearSelection()`, `reveal(id)`, `setLoading(bool)` (busy/skeleton state — dims rows, shows an
  indeterminate top bar, sets `aria-busy`, and is cleared by the next `setData`).
- **Events** — `rowclick {row, id, index, event}`, `rowdblclick`, `sort {id, dir}`,
  `selectionchange {rows, ids}`, `datachange {rows}`, and `rowtoggle {row, id, expanded}`.
  `rowclick` fires for Enter on a focused row as well as for a click; `event` is then the keydown.
  A click on a control inside a cell belongs to that control: it raises neither `rowclick` nor
  `rowdblclick` and does not select the row in a `single` selection. A control is a button, link,
  field or `<label>`, an element with a widget role or in the Tab order, editable content, or
  anything marked `data-zx-table-no-edit` — so a Toggle, a menu button or a link rendered into a
  cell needs no `stopPropagation()`. Mark a custom clickable element the same way.
- **Keyboard** — an *interactive* table implements the WAI-ARIA APG **Grid** pattern
  (`role="grid"`, with `aria-multiselectable` for `selectable: 'multi'`), or the **Treegrid**
  pattern with `hierarchy`. A table is interactive when it is `selectable`, has `editMode` or
  `hierarchy`, sets `interactive: true`, or has a `rowclick`/`rowdblclick` listener attached through
  `on()` or an `onrowclick`/`onrowdblclick` option (attaching one later turns the grid on). A host
  that listens only for the bubbling `zx-rowclick` DOM event passes `interactive: true`. TableView
  always bridges `rowclick` to `recordclick`, so its table is always a grid. Any other table keeps
  plain `<table>` semantics, no grid role, no name unless `label` is given, and no row Tab stop.
  In a grid the rows are one Tab stop with a roving `tabindex`; the row checkboxes and disclosure
  buttons leave the Tab order because the row keys cover them (links and buttons a host renders
  in cells keep theirs). Focus is on rows by default and on cells when `editMode` is set —
  reflected as `data-focus="row"|"cell"` on the root. ArrowUp/ArrowDown move a row,
  ArrowLeft/ArrowRight a cell (cell focus), Home/End go to the first/last row (cell focus:
  first/last cell of the row) and Ctrl+Home/End to the first/last row's corner cell,
  PageUp/PageDown move by the rows visible in the scroll region (10 when the table does not scroll
  itself). Enter activates exactly like a click (`rowclick`; selects in `single`), Enter/F2 on an
  editable cell opens its editor, Space toggles the row's selection when `selectable` (activates
  otherwise), Shift+ArrowUp/Down extends a `multi` selection from its anchor, and Ctrl/Cmd+A
  selects the rows in the DOM — like the header checkbox, not the rows `growing` holds back nor the
  children of collapsed branches. A sort, new data, or a change in expansion starts the anchor
  over. Treegrid: ArrowRight expands a collapsed row, then moves into its first child; ArrowLeft
  collapses an expanded row, then moves to its parent. With cell focus, ArrowLeft from the first
  cell lands on the row and ArrowRight from the row goes back to its first cell. The focused row
  (and column) is kept by id across `setData`, sorting, expansion, growing, and `updateRow`; when
  a collapsed ancestor hides it, the ancestor takes focus, and when it is gone, its neighbour does.
  Focus is only restored when the body had it, and without scrolling, so a polling refresh never
  pulls the page back to the table. An emptied table keeps focus on its frame until rows return.
  Column headers keep their sort buttons in the Tab order rather than joining arrow navigation —
  the one deliberate departure from the APG grid, which puts the header row inside it. Rows and
  cells show an inset `--zx-focus-ring` with a transparent outline that forced colours paint.
- **Naming** — `label` or `labelledBy` (an element id) names the table; a grid without either is
  named by the `table.label` message (English "Table"), so pass a real name. Row controls are named
  after the row's first cell with text through `table.selectRow` (`Select %1`), `table.expandRow`,
  `table.collapseRow`, and `table.moveRow`; `table.row` (`row %1`) stands in for a row without
  text, and `table.selectAll` names the header checkbox. Sort buttons and selection checkboxes are
  at least 24×24 px targets; the checkbox is drawn so the glyph stays `--zx-space-4` while a
  transparent border makes up the target.
- **Hierarchy** — flat parent references are projected as an ARIA `treegrid`; `getData()` and all
  editing/mutation APIs stay flat and ID-based. Orphans become roots, cycles render once, local
  sort reorders siblings without mixing levels, and growing counts visible rows. Use
  `toggleRow()`, `expandRow()`, `collapseRow()`, `expandAll()`, `collapseAll()`, and
  `getExpanded()`. `hierarchy.expanded` is read at construction only; `setExpanded(ids, {silent})`
  replaces the whole set afterwards in one render, which is what to call when restoring a saved
  state (a loop over `expandRow()` renders once per branch). `true` expands every branch, `false`
  or `[]` collapses them all; ids are compared as `rowId` returns them (`1` is not `'1'`), and ids
  that are not branches of the current data are dropped. Unless silent it emits one `rowtoggle`
  per branch whose state changed, after the render; a set equal to the current one renders and
  fires nothing. The native disclosure button works by pointer and keyboard without selecting
  or clicking the row.
- **Editing** — `editMode: false|'cell'|'row'` (default `false`, and completely inert until set),
  plus `editTrigger: 'double'|'single'` (Table defaults to double; Grid defaults to single).
  `'cell'` edits one cell, `'row'` opens every editable cell of the row and commits them as a unit.
  Editors are sized into the cell without changing row height, and an editing cell carries
  `data-editing="true"` (`data-invalid="true"` plus an `aria-live` message when a validator rejects).
  Text, number, and date editors select their content on entry, so typing replaces the value
  ("6" over "1.00" gives 6); a textarea keeps its caret.
- **Editable columns** — extra column keys: `editable: false|true|'text'|'number'|'select'|'date'|
  'checkbox'|'textarea'|((row)=>boolean)` (`true` infers `'number'` for number/currency/percent/unit
  columns and `'text'` otherwise; a function is evaluated per row, so individual rows stay
  read-only), `options` for `'select'` (`[{value,label}]`, a `{value: label}` map
  whose keys are always strings, or `(row)=>items`), `editorProps` (forwarded to the underlying
  NumberField/Select/Datebox/Toggle or to the generated `<input>`/`<textarea>`),
  `editor: (row, api)=>Node` for a fully custom editor (`api` is `{value, commit(value), cancel(),
  row, column}`; it wins over `editable`, but a per-row `editable` function returning `false` still
  marks the cell read-only), `parse: (raw,row)=>value` and `format: (value,row)=>string` (`format`
  seeds the text of a `'text'`/`'textarea'` editor, `parse` converts every editor's raw output back),
  and `validate: (value,row)=>true|string` (a returned string marks the cell invalid, shows the
  message, and refuses the commit).
- **Transaction editors** — currency and unit columns reuse `NumberField` and show the resolved
  currency/unit as its suffix unless `editorProps.unit` overrides it. This is a generic typed-grid
  contract: application code remains responsible for tax, discount, subtotal, and accounting
  formula rules.
- **Editing methods** — `startEdit(rowId, columnId)`, `commitEdit()`, `cancelEdit()`, `isEditing()`,
  `getEditing()` → `{id, columnId}|null`.
- **Editing events** — `editstart {row, id, column, columnId, value}`;
  `editcommit {row, id, column, columnId, value, previous, changes}` — **cancelable**:
  `preventDefault()` on the component event (`table.on('editcommit', …)` or the `oneditcommit` option,
  not the mirrored `zx-editcommit` DOM event) keeps the editor open so a server round-trip can reject
  the change (`changes` is the `{columnId: value}` map and holds every changed cell in row mode);
  `editcancel {row, id, column, columnId}`;
  `editinvalid {row, id, column, columnId, value, message}`. A committed change is written
  back through `updateRow()`, so `datachange` fires exactly as for a programmatic row update — a
  commit with no changes emits `editcommit` with an empty `changes` map and leaves the data alone.
  Sorting, filtering, or `setData()` while editing cancels the edit cleanly and emits `editcancel`.
- **Editing keyboard** — Enter or F2 on a focused editable cell starts editing (editable cells share
  one roving tab stop); the configured single/double pointer gesture starts it without emitting
  `rowdblclick`. Enter commits and
  returns focus to the cell (Shift+Enter stays a newline in a `'textarea'`, Space toggles a
  `'checkbox'`), Escape cancels and returns focus to the cell, Tab commits and moves to the next
  editable cell (Shift+Tab the previous), wrapping across rows, and tabbing past the last editable
  cell commits and leaves the table normally. Clicking outside the editor commits rather than
  discarding what was typed.
- **Growing** — `growing: <number>` renders that many rows and offers a control for the next batch,
  instead of laying out a result set nobody will scroll through. `growBy(count?)`, `showAll()`,
  `getRenderedCount()`, and `grow {rendered, total}`. `setData()` starts the batch over, since a new
  result set is not the old one grown. Row indices stay absolute — a row's index is its place in the
  data, not in what is on screen. **Select-all covers the rendered rows, not the whole result set**;
  call `showAll()` first to mean all of them. While growing, the table carries `aria-rowcount` and
  each row an `aria-rowindex`, so assistive technology hears the real total rather than the size of
  the batch.
- **Windowed rendering** — `virtual: true` draws only the rows in view and one viewport of overscan
  above and below; spacer rows keep the scroll height, so what the table costs stops depending on
  how many rows it holds. It is off by default, and a table that does not ask for it renders exactly
  as before. A windowed table is one grid over all of its rows, so `virtual` implies `interactive`:
  the table carries `aria-rowcount`, every drawn row an `aria-rowindex`, and the whole keyboard map
  moves through every row, drawing the one it lands on. The focused row and the row being edited
  stay drawn wherever the reader scrolls. Sorting, filtering through `setData()`, section rows,
  hierarchy, row-level controls in cells, inline editing, and the sticky header work as usual, and
  `getData()`, `getSelection()`, and exports built on them read the data, not the DOM. Selection
  reaches rows that are not drawn: a Shift range covers them, and **the header checkbox and
  Ctrl/Cmd+A take every row**, not only the drawn ones. `reveal(id)` scrolls a row into view, drawing
  it first, and returns whether it could; it works without `virtual` too, on any row in the DOM.
  `getRenderedCount()` reports the rows drawn. `virtual` wins over `growing`, and the conflict is
  reported once through the console. Limits: give the table a `height`, or its scroll region stops at
  the height of the window. **Rows have one height:** the table measures one row and takes that
  height for all, following `--zx-row-height`, so rows of differing height are not supported, and
  long text is cut short with an ellipsis rather than wrapped. Column widths cannot follow content
  that is not drawn, so the layout is fixed: `auto` columns share the width evenly, and a column that
  needs more sets `width`. It needs no `ResizeObserver`: where there is none (jsdom) the window
  draws for an assumed row height and viewport. **Find-in-page does not see rows that are not drawn**, and printing prints
  the drawn rows only.
- **Responsive stacking** — `responsive: false|'sm'|'md'|'lg'|'xl'` stacks each row into a card of
  label/value pairs below that width, instead of leaving a horizontal scrollbar with the data
  hidden behind it. The width measured is **the table's own container**, not the viewport, so this
  triggers inside a narrow split pane on a wide screen. A column with `popin: false` leads the card
  instead of becoming another labelled line — the identifying column usually wants that. Every cell
  carries `data-label`, so the labels are there whether or not the option is on. `isStacked()`
  reports the current state and `stackedchange {stacked}` fires on each crossing. Stacking drops
  `display: table`, which drops the implicit ARIA roles, so the component states
  `table`/`rowgroup`/`row`/`cell`/`columnheader` explicitly for exactly as long as the mode is on.
- **Empty state** — `emptyText` takes a string, a Node, or a function returning one, so an empty
  table can carry an icon, an explanation, and the action that resolves it (`emptyState({…})`).
  A function is re-called on every render, which is what to use when the placeholder holds controls.
- **Row order** — `rowReorder: true` adds a dedicated drag handle. Pointer drag moves rows before
  or after a sibling; Space/Enter grabs/releases the same handle and ArrowUp/ArrowDown moves it for
  keyboard users. `moveRow(id, targetId, position)` exposes the same guarded operation. Hierarchical
  rows only move among siblings, and an active local sort disables manual order. A cancelable
  `rowmove {row,id,target,targetId,position}` fires before `datachange`.
- **Motion** — a change that moves few rows moves them instead of redrawing them in place: a row
  move (handle drag or keyboard, `moveRow()`), one row added, replaced or removed (`addData()`,
  `updateRow()`, `removeRow()`), and one branch of a hierarchy opening or closing, whose revealed
  rows fade in. The moved row is lifted over the rows it crosses (`data-travelling`) and stays under
  the sticky header; pinned cells travel with their rows.
  A sort, `setData()`, `growBy()`, column changes and `expandAll()`/`collapseAll()` land at once, as
  do `virtual` tables, tables with more than 500 drawn rows, and reduced motion.
- **Rows in the DOM** — every drawn row whose id is a string or a number carries it as `data-row-id`,
  for a script, a test or a style that has to find one. With `virtual`, call `reveal(id)` first.
- **Column visibility** — `columnVisibility: true` renders a chooser; `hiddenColumns` seeds it.
  `mountColumnControls(target)` moves it into a toolbar of the page and `null` brings it back;
  `getColumnControls()` returns it. It keeps driving the table, which removes it on `destroy()`.
  `getVisibleColumns()`, `getHiddenColumns()`, `setColumnVisible()`, and `toggleColumn()` preserve
  caller column order and never allow the final visible column to disappear. Each change emits
  `columnvisibilitychange {visible, hidden}` unless `silent`.
- **Column order** — `columnReorder: true` adds up/down buttons to the chooser and ArrowUp/
  ArrowDown support while a column option is focused. `getColumns()`, `setColumns()`,
  `getColumnOrder()`, `setColumnOrder()`, and `moveColumn()` reconcile stale saved IDs and keep
  hidden/sorted state attached to stable column IDs. `columnorderchange {order}` fires after a
  user or non-silent programmatic change.
<!-- /doc -->

<!-- doc:table-view -->
### TableView and the shared RecordView contract

**`fieldControls` takes an object.** `true` and `false` behave as they always have; a
`{label, target}` object names the chooser's trigger and mounts the disclosure into a host
element — a list toolbar, say — instead of the view's own. `label` omitted resolves
`recordView.fields`. This is what lets a translated application use the chooser at all: the
trigger used to be the literal `Fields`, with no way to change it or move it. `TableView`,
`CardView`, and `KanbanView` all honour `target`.

**The chooser is public.** `getFieldControls()` returns the view's field chooser — the shared
disclosure, or for a `TableView` with `fieldControls: true` its Table's column chooser — and
`mountFieldControls(target)` moves it into a host element (`null` hands it back). The view keeps
owning it wherever it sits and removes it on `destroy()`; `ListToolbar.bind()` uses exactly this.
In the shared chooser the move buttons keep focus on the field they moved (or its other button once
one end disables), a polite live region announces "Name moved to position 2 of 5"
(`recordView.fieldMoved`), and Escape closes the disclosure and returns focus to its trigger.

`TableView` is the record-oriented entry point above the lower-level `Table`. It extends
`RecordView` and composes one complete `Table`, so editing, hierarchy, growing, row movement,
responsive stacking, loading, and advanced table events remain available through `getTable()`.

- **Shared fields** — every view accepts `fields: [{id,label,get?,render?,sortValue?,sortable?,
  visible?,duplicate?,type?,view?}]`. Primitive rendered values become text; an explicit Node is
  adopted. `field.view.table` carries Table-only column keys without changing CardView or KanbanView.
- **Shared options** — `data`, `recordId: 'ID'`, `sort`, `sortMode: 'local'|'server'`,
  `selectable: false|'single'|'multi'`, `selection`, `fieldOrder`, `hiddenFields`,
  `fieldControls: true`, and `emptyText`. At least one field remains visible.
- **Shared methods** — `setData()`, `addData()`, `updateRecord()`, `removeRecord()`, `getRecord()`,
  `getData()`, field getters/order/visibility methods, `setSort()`/`getSort()`, selection methods,
  `setLoading()`, `getViewState()`, `setViewState()`, `getFieldControls()`, and
  `mountFieldControls(target)`.
- **Portable state** — `{version:1,fieldOrder,hiddenFields,sort}` is JSON-safe configuration only.
  Records, selection, DOM nodes, rendered values, and callbacks are never serialized. A state from
  one record view may seed another; unknown fields are ignored and new fields append.
- **TableView composition** — `table: {...}` forwards every advanced Table option, while shared
  fields/data/id/sort/selection/visibility/order win on overlaps. `getTable()` returns the composed
  instance. Row events become shared `recordclick`/`recorddblclick` details.
- **Events** — `recordclick`, `recorddblclick`, `datachange`, `selectionchange`, `sortchange`,
  `fieldvisibilitychange`, `fieldorderchange`, and `statechange {state,reason}`.
<!-- /doc -->

<!-- doc:card-view -->
### CardView

A responsive semantic record collection using the same fields, records, sort, selection, and
portable state as TableView and KanbanView.

- **Options** — the shared RecordView options plus `titleField`, `subtitleField`, `preview`,
  `previewAlt`, `link`, `actions`, `groupBy`, `groupOrder`, `minCardWidth`, `maxColumns`,
  `variant: 'outlined'|'raised'|'filled'`, `loadingCount`, `headingLevel`, `label` (null
  resolves message `cardView.label`, "Card view"), `keyboard: 'tabs'|'roving'` (default `'tabs'`),
  `collapsibleGroups`, `collapsedGroups`, and `renderGroupHeading`.
- **Methods** — the shared RecordView methods plus `setGroupCollapsed(id, collapsed, {silent})` and
  `getCollapsedGroups()`. **Events** — the shared set plus `recordaction` and
  `groupcollapse {id, collapsed, collapsedGroups}` (also a `statechange` with reason
  `'groupcollapse'`). The view state carries `collapsedGroups`.
- **Messages** — `cardView.label`, `cardView.sort`, `cardView.sortCards`, `cardView.unsorted`,
  `cardView.sortAscending`/`cardView.sortDescending` (`%1` the field), `cardView.ungrouped`
  ("Ungrouped"), `cardView.groupEmpty` ("No records in this group."), `table.empty` for the empty
  collection ("No records", shared with Table), and the card's own `recordCard.select`,
  `recordCard.actions` (`%1` the title), `recordCard.untitled`, `recordCard.selected`,
  `recordCard.notSelected`. English comes from the default catalogue; override per instance
  through `msg`, or for every instance through `setTranslator()`.
- **Selection trigger** — `selectionTrigger:'checkbox'` preserves existing selection behavior.
  With `'card'`, selectable backgrounds toggle on click, Enter or Space, Shift+click selects a range,
  and the checkbox is omitted. Links, actions and text selection keep their native behavior. Selection
  remains announced through the card's ARIA description. This option also works in KanbanView.
- **Cards** — each record is a focusable `<li>` with a native title link, separate secondary
  actions, optional native multi-select checkbox, labelled metadata, and a global ARIA selection
  description that retains valid listitem semantics.
  CardView uses a dense collection rhythm: titles clamp to two lines, previews stay at
  thumbnail/avatar scale, and visible fields become compact labelled metadata chips. Title/subtitle
  fields are not duplicated in metadata unless their field sets `duplicate:true`.
- **Shared card slots** — a visible field may set
  `view.card.slot: 'eyebrow-start'|'eyebrow-end'|'title-prefix'`. These slots create a semantic
  eyebrow row or put labelled content immediately before (and outside) the title heading/link.
  Unknown slots remain ordinary metadata; visibility and field order still control rendering.
- **Media and URLs** — `preview` accepts a field ID or callback returning an image URL,
  `{src,alt,fit}`, Node, or null. Executable/non-image schemes are rejected and image failures show
  a stable fallback. Title/action links are normalized; `_blank` links receive `noopener`.
- **Grouping and layout** — `groupBy` is a field ID or callback; `groupOrder` may deliberately show
  empty groups. Cards reflow through container queries and may cap columns without viewport logic.
- **Keyboard model** — `keyboard: 'roving'` is the recommended setting for lists; `'tabs'` stays the
  default for compatibility, and makes every card, title link, checkbox, and action its own Tab
  stop (44 stops for 22 selectable cards). `'roving'` follows the WAI-ARIA APG **Grid** pattern with
  row focus, the same model as `Table`: the content is `role="grid"` (`aria-multiselectable` for
  `multi`), each card a `row` with `aria-selected` when selectable, and the collection is one Tab
  stop. Grid rather than listbox because a card holds a link and buttons, which a listbox option
  would flatten. ArrowUp/ArrowDown move to the card above or below — columns are measured from the
  rendered positions, and the column you travel in is remembered — ArrowLeft/ArrowRight within a
  row, Home/End to the first or last card, PageUp/PageDown by a visible page. Enter activates
  (`recordclick`), Space toggles selection in `selectable` modes (activates otherwise),
  Shift+movement extends a `multi` selection, Ctrl/Cmd+A selects every rendered card. Title links,
  checkboxes, and actions get `tabindex="-1"`: they still work with the pointer, and Enter on the
  card is the keyboard route. The current card is kept by record id across `setData`, sorting,
  grouping, and collapsing, and focus is restored with `preventScroll`. Focus shows as an inset
  `--zx-focus-ring` with a transparent outline for forced-colors mode.
- **Group headings** — `renderGroupHeading({id, label, count, records, collapsed, toggle})` returns
  the heading content in place of the label. `collapsibleGroups: true` makes each heading an APG
  disclosure: a button with `aria-expanded` and `aria-controls` pointing at the group's list, which
  holds the label (and so the custom content, which must then not contain interactive elements).
  A collapsed group keeps its heading and renders no cards; `collapsedGroups` sets the initial
  ones. In the roving model a collapsible heading is a row in the arrow-key order: Enter or Space
  toggles it, ArrowLeft collapses, ArrowRight expands, and collapsing the group of the focused card
  moves focus to its heading.
- **Interaction** — By default Enter activates a focused card; Space toggles selection. With
  `selectionTrigger:'card'`, Enter also toggles selection. Links, actions,
  selection controls, and selected text do not also activate the card. `recordaction` adds the
  resolved action to the shared event set.
- **Appearance** — a selected card is a pick and keeps the accent: the `--zx-color-bg-selected`
  tint inside an accent outline. Metadata pairs are borderless tinted chips, not boxes in a box.
<!-- /doc -->

<!-- doc:kanban-view -->
### KanbanView

A semantic record board with explicit or data-derived columns, optional swim lanes, shared record
cards, advisory work-in-progress limits, and equivalent pointer/programmatic/keyboard movement.

- **Options** — the shared RecordView options plus `columnBy`, `columns`, `swimlaneBy`,
  `swimlanes`, card title/subtitle/preview/link/actions, `moveMode: 'local'|'external'`,
  `columnOrder`, `swimlaneOrder`, collapsed IDs, `showCounts`, `showEmptyColumns`, `variant`, and
  `label`. Column/lane descriptors use stable `id`, `label`, optional stored `value`, and `accept`;
  columns may also declare an advisory `limit`.
- **Selection trigger** — `selectionTrigger:'card'` provides the same checkbox-free click and
  keyboard selection as CardView. The default remains `'checkbox'`.
- **Methods** — configure/get/move columns and swim lanes, collapse either axis, and
  `moveRecord(id,{column?,lane?,index?})`. Board-specific order/collapse joins the common view
  state; record order, movement history, and selection do not. Saved preferences for data-derived
  axes survive an empty/partial result set and reconcile as later records introduce their IDs.
- **Dense board layout** — bounded muted columns use a stable 20rem rail with native horizontal
  overflow, 48px headings, compact counts, 8–12px card padding, and 8px card gaps. Surface cards
  use an optional square thumbnail and a two-tier hierarchy from shared card field slots:
  `eyebrow-start`, `eyebrow-end`, and `title-prefix`. Unslotted metadata stays as quiet inline
  facts. Titles clamp visually to two lines while retaining their complete accessible text. Move
  and action controls reveal on hover/focus/selection/grab, and remain visible on touch devices.
- **Assignees** — `assignees` faces (a name, names, or `{name, src?, initials?, tone?}`) are drawn
  like a small Avatar: initials on the tint `avatarTone(name)` picks, so a person has the same
  colour on the board as in every Avatar; a descriptor's own `tone` wins. A descriptor with `face`
  (AgentAvatar traits, or `true`) is an agent, drawn as its generated face.
- **Movement boundary** — `recordmove {record,id,from,to,column,swimlane,limitExceeded}` is
  cancelable and fires before a commit/request; either the component event or bubbling
  `zx-recordmove` mirror may veto it. `accept` is a hard eligibility gate. A WIP limit is advice
  under `wipPolicy: 'warn'` (the default; a column's own `wipPolicy` overrides the board's) and a
  gate under `'block'`. A move the board refuses — by `accept`, a transition rule or a blocking
  limit — is announced and reported as `movereject {reason, ids, records, record, id, from, to}`
  instead of `recordmove`.
- **Other events** — `recordaction {record, id, index, action, event}` (a card action; cancelable
  for a link action), `recordadd {column, swimlane}` (a column's add control), `searchchange
  {search}`, and `historychange {canUndo, canRedo, depth}` after a local move, undo or redo.
  Local mode clones the moved record and never mutates host data, and a manual local move clears an
  active local sort so saved state matches visible order. External mode emits only, for server
  validation and optimistic rollback owned by the application.
- **Motion** — cards travel to where they end up instead of jumping: on a move (pointer, keyboard,
  menu, `moveRecord(s)()`), undo and redo, a sort, and a data change — an external-mode move the
  application applies with `updateRecord()` or `setData()` included. A pointer drop settles from where
  the card was let go; every other move from its old slot. `moveColumn()` and `moveSwimlane()` move
  the columns and lanes. Search, filter, collapse and configuration changes stay instant, a bulk
  change moving more than sixty cards on screen lands at once, nothing moves during a drag, and
  reduced motion is instant. Every refresh keeps the board's and each column's scroll position.
- **Keyboard** — focus the move handle; Enter/Space grabs or drops, Escape cancels, Left/Right
  chooses a column, Up/Down chooses a bucket-relative position, and Alt+Up/Down chooses a swim
  lane. A polite live region announces every target, result, and reached/exceeded WIP limit.
  Collapse keeps focus on its control, including when a programmatic collapse hides the focused
  card. Native drag is an enhancement. The pointer-drag preview and a keyboard-grabbed card lift
  on `--zx-drag-shadow`.
<!-- /doc -->

<!-- doc:grid -->
### Grid and `Grid.BillingItems()`

`Grid` is the public extension point for repeatable data-table presets. It subclasses `Table`
without forking its implementation, so sorting, selection, hierarchy, responsive stacking,
editable cells/rows, loading, events, and teardown keep the Table contract.

- **Constructor** — `new Grid(target, tableOptions)` accepts the complete `Table` API and defaults
  editable cells to a single-click trigger. Pinned columns, header groups, `minWidth`,
  `setExpanded()` and the rule that a click on a control inside a cell raises no `rowclick` are
  Table's and apply unchanged.
- **Preset** — `Grid.BillingItems(target, options)` supplies an editable hierarchical billing
  schema for item, quantity, unit, unit price, currency, and line total. It enables single-click
  editing, hierarchy, row reorder handles, and the column visibility chooser. It returns a `Grid`.
- **Billing options** — `data`, `fields` key overrides, `units`, `currencies`, fallback `currency`,
  `locale`, `decimals`, `columnOverrides`, complete `columns` replacement, `lineTotal(row, changes)`,
  and `oneditcommit` in addition to ordinary Table options.
- **Rows** — default field names are `id`, `parent`, `kind`, `item`, `quantity`, `unit`,
  `unitPrice`, `currency`, and `total`. `kind: 'group'|'subtotal'|'header'|'section'` is read-only;
  other rows are editable. Parent references use Table's flat-data treegrid projection.
- **Calculation boundary** — the default line total is quantity × unit price. Applications own
  taxes, discounts, rounding, subtotal/group recalculation, optimistic persistence, and server
  validation; provide `lineTotal` or cancel `editcommit` when product policy differs.
<!-- /doc -->

<!-- doc:chart -->
### Chart, `SvgChartAdapter` and `ChartJsAdapter`

An accessible, engine-neutral chart host. Zx renders state, canvas, semantic data summary, tokens,
and lifecycle; an adapter owns the drawing. Two are supplied: `SvgChartAdapter` draws bar, line,
pie and doughnut charts as SVG and needs nothing else; `ChartJsAdapter` draws any Chart.js type
with a Chart.js 4 the host supplies (the Zx runtime imports no Chart.js code). Without an adapter
Chart draws nothing, and the data lives in its summary table alone.

```js
const chart = new Chart(null, {
  adapter: new SvgChartAdapter(),
  type: 'bar',
  label: 'Invoiced and collected per week',
  data: { labels: ['Week 1', 'Week 2'], datasets: [{ label: 'Invoiced', data: [52300, 61200] }] }
});
```

- **Options** — `adapter`, `type: 'bar'`, `data`, engine-specific `chartOptions`, `label`,
  `description`, `descriptionVisibility: 'visible'|'hidden'` (`'hidden'` leaves the description to
  assistive technology, where the page says the same above the chart), `summary: 'hidden'|'visible'`,
  `summaryFormat: null`, `loading`, loading/empty/error text, `aspectRatio: '16 / 9'`, and `fill: false`.
- **Methods** — `setData()`, `setType()`, `update(chartOptions)`, `setAdapter()`, `setLoading()`,
  `setError()`, `clearError()`, `setLabel()`, `setDescription()`, `setDescriptionVisibility()`,
  `setSummary()`, `setAspectRatio()`, `setFill()`, `resize()`, `refreshTheme()`, `getInstance()`, `destroy()`.
- **Events** — `ready {instance}`, `update {data, type}`, `select {datasetIndex, index, dataset,
  label, value, nativeEvent}`, and `error {error}`.
- **When the engine exists** — the engine is created once the chart is in a document, its
  viewport has a size, and it has data and an adapter; `ready` fires then, not necessarily inside
  the constructor. A chart constructed on a target that is already laid out mounts synchronously;
  one built with `null` and appended later mounts when the browser reports its size.
  `getInstance()` and `resize()` do not wait: called after the chart is appended, they create the
  engine on the spot, and `getInstance()` returns null while there is none. A chart that is
  loading, empty, or in error has no engine. Where there is no `ResizeObserver` or no layout at
  all (jsdom), nothing can report a size and the engine is created as soon as there is data.
- **State changes and the engine** — `setData()` clears both the loading state and an error.
  `setLoading(true)` and `setError()` destroy the engine; the next `setData()`,
  `setLoading(false)` or `clearError()` creates a new one and fires `ready` again, so do not hold
  on to an instance across them. `setAdapter()` replaces the engine as well.
- **Sizing** — by default the viewport takes the width it is given and derives its height from
  `aspectRatio` (`setAspectRatio()` changes it; null restores the default), never less than
  `--zx-chart-min-block-size` (220px unless set, on the chart or any ancestor). `fill: true` (or
  `setFill()`) takes the block size of the container instead: the root is 100% tall, the viewport
  takes what the description and a visible summary leave, `aspectRatio` is not used, and there is
  no minimum unless `--zx-chart-min-block-size` sets one. The container needs a height of its
  own. The chart follows its viewport; `resize()` is for an engine that needs telling after
  something else changed.
- **Theme** — the chart resolves `--zx-color-text`, `--zx-color-border` and the categorical
  palette `--zx-color-chart-1`…`-8` on its root and hands them to the adapter as values. It does
  so again by itself when a `data-zx-theme` or `data-zx-preset` attribute changes anywhere in the
  document, when the system colour scheme or contrast preference changes, and when the chart is
  shown again after being hidden or moved. `refreshTheme()` is only for changes none of those
  cover: a stylesheet swap, a class, an inline custom property.
- **Adapter contract** — `adapter.create(canvas, {type, data, options, theme, reducedMotion, onSelect})`
  returns `{update(spec), resize(), destroy(), instance?}`; `update(spec)` is called for new data,
  type or options and whenever the theme or the motion preference changes. An adapter that draws
  an element of its own implements `mount(viewport, spec)` instead, with the same spec and handle:
  Chart calls `mount()` when an adapter has it, `create()` otherwise. The canvas then stays in
  place, empty, keeping the chart's accessible name and description; what `mount()` appends lies
  over it, is presentational (`aria-hidden="true"`), and goes with the handle's `destroy()`. `spec.theme` is
  `{color?, borderColor?, palette}`: text colour, grid and axis colour, and the series colours in
  order (empty where the tokens are not defined; series beyond the eighth start over).
  `spec.options` is the application's `chartOptions` over `color` and `borderColor`, the same two
  strings in the shape Chart.js reads. Every colour is `#rrggbb` when opaque and
  `rgba(r, g, b, a)` when translucent — never `color()`, `oklch()`, `light-dark()` or a `var()` —
  so an engine with its own colour parser reads it. Implementations must destroy engine
  resources and must not retain the component after teardown. `reducedMotion` is true under the
  system preference or inside a `data-zx-motion="reduced"` region, and an adapter must then turn its
  engine's animation off; Chart watches for the answer changing and updates the mounted engine.
- **`SvgChartAdapter`** — `new SvgChartAdapter({animation: true, legend: null})` draws `bar`
  (grouped), `line`, `pie` and `doughnut`; any other type puts the chart in its error state, and
  `SvgChartAdapter.supports(type)` answers first. A value is a number, or the `y` (else `r`) of a
  point object; null and anything not finite is a gap — no bar, a break in the line, no slice.
  Bars stand on zero; a line's scale spans its data; ticks fall on 1, 2 or 5 × 10ⁿ and are written
  compactly in the active language ("250K"). Pie and doughnut draw one ring per dataset, a slice
  per positive value. The legend lists the series (the labels, for pie and doughnut) when there are
  two or more and for the arc kinds; `legend: true|false` forces it. Colours come through CSS from
  `--zx-color-chart-1`…`-8`, so a theme or preset switch repaints without a redraw; a dataset's own
  colour keys are not read, and series past the eighth take the palette again, lighter (dashed, for
  a line). The plot's `viewBox` is its size in pixels, so text keeps its size: it scales with the
  viewport and is laid out again on the next resize, thinning category labels rather than
  overlapping them. Each mark has a `<title>` ("Week 1 · Invoiced: 52,300") and pressing one fires
  `select` with the usual detail; there is no keyboard path through the marks — the summary table is
  the accessible one. The first drawing grows in unless motion is reduced (system, or a
  `data-zx-motion="reduced"` region) or `animation` is false; per chart, `chartOptions.animation` and
  `chartOptions.legend` decide over the adapter's options. `getInstance()` returns the drawing
  element. One adapter serves any number of charts.
- **`ChartJsAdapter`** — construct it with a Chart.js constructor or namespace:
  `new ChartJsAdapter(window.Chart)`. The documentation pins Chart.js 4.5.1 as a development dependency and copies it to its
  self-hosted vendor assets during the website build; `package.json` has no runtime dependencies and application builds explicitly choose how
  the engine is loaded. Under reduced motion it sets `animation: false`, over any animation the
  application configured. A dataset that names neither `backgroundColor` nor `borderColor` is
  coloured from the theme palette: one colour per series (a bar filled with it, a line, radar or
  point series stroked with it and filled at half opacity), or one per value for `pie`,
  `doughnut` and `polarArea`. A dataset that names either is left exactly as written.
- **Accessibility** — the canvas always has a name and optional description, whichever adapter
  draws, while synchronized labels and dataset values live in a semantic table.
  `summary: 'hidden'` keeps it visually hidden for assistive technology; `'visible'` makes exact
  values part of the interface. `setLabel()`
  renames the canvas and the table's caption, `setDescription()` and `setSummary()` change the
  other two.
- **Summary values** — a number is written for the active language (the chart's `lang`, else
  `getLanguage()`) with grouping and up to twelve significant digits: `1234567.5` reads
  "1,234,567.5" and `0.1 + 0.2` reads "0.3". For a point object the value is its `y`, else its
  `r`. `summaryFormat(value, context)` returns the text of one cell instead — a currency, a unit,
  a percentage — with `context` `{dataset, datasetIndex, index, label, raw, formatted}`, where
  `formatted` is the default text; returning null or undefined keeps it.
<!-- /doc -->

<!-- doc:calendar -->
### Calendar

A dependency-free scheduling surface for operational events. One component owns agenda, day,
week, month, and year views; local-time range math; timed collision columns; multi-day lanes;
loading and empty states; pointer range selection; and equivalent pointer/keyboard move and resize
interactions. Visible ranges use an exclusive `end`, so `dateschange` can be passed directly to a
windowed loader.

- **Options** — `events`, `date`, `view: 'month'`, `views: ['agenda','day','week','month','year']`,
  `locale`, `weekStart: 1`, `weekNumbers: true`, `workweek: false`, `agendaDays: 14`,
  `slotDuration: 30`, `slotMinTime: 0`, `slotMaxTime: 1440`, `scrollTime: 480`, `eventLimit: 3`,
  `selectable: false`, `editable: false`, `eventStartEditable` (`true`/`false` overrides
  `editable` for moving), `eventDurationEditable` (`true`/`false` overrides `editable` for
  resizing; a string or function instead names the per-event resize field, `'durationEditable'`
  by default), `optimistic: true`, `nowIndicator: true`, `now`, `disabled`, `msg`, and `renderEvent(event)`.
- **Messages** — every key is namespaced `calendar.*`: `calendar.today`, `calendar.previous`,
  `calendar.next`, `calendar.new`, `calendar.agenda`/`day`/`week`/`month`/`year` (the view
  switch), `calendar.viewSwitch`, `calendar.label` (the root's name), `calendar.loading`,
  `calendar.noEvents`, `calendar.allDay`, `calendar.more` and `calendar.weekNumber` (`%1`),
  `calendar.dayEvent`/`calendar.dayEvents`, `calendar.resize`, `calendar.moveStarted`,
  `calendar.resizeStarted`, `calendar.editPreview` (`%1` title, `%2`–`%3` the times),
  `calendar.editCancelled`, `calendar.editCommitted`. Until 6.0 the bare keys of earlier versions
  (`today`, `next`, `loading`, …, and `calendar` for `calendar.label`) are still honoured, read
  right after the namespaced key in the `msg` option and in the host translator; rename them.
  The built-in English now lives in the default catalogue rather than in `Calendar.defaults.msg`,
  so a host translator reaches every calendar string.
- **Event input** — generic records default to `{id,title,start,end,allDay,color,location,editable,
  durationEditable}`. Every field has a string-or-function reader (`eventId`, `eventTitle`,
  `eventStart`, `eventEnd`, `eventAllDay`, `eventColor`, `eventLocation`, `eventEditable`), each
  defaulting to the field of that name; numeric dates use `dateUnit: 'milliseconds'|'seconds'`. Inputs are normalized
  atomically, duplicate IDs and inverted intervals throw, Dates are copied, text is never parsed as
  HTML, and suspicious CSS colour strings are ignored.
- **Methods** — `getEvents()`, `setEvents()`, `addEvent()`, `updateEvent()`, `removeEvent()`,
  `getDate()`, `setDate()`, `getView()`, `setView()`, `prev()`, `next()`, `today()`,
  `setLoading()`, `focusEvent()`, `destroy()`. `prev()`/`next()` step one visible period and clamp
  the day of month into the target month, so a 29th–31st anchor cannot skip a shorter month; the
  same arithmetic is exported as `calendarPageDate()` and `addCalendarMonths()`.
- **Events** — `dateschange {view,start,end}`, `viewchange {view,oldView}`, `eventclick`,
  `eventdblclick`, `dateclick {date,allDay,view}`, `select {start,end,allDay,view}`,
  `new {date,view}`, `moreclick {date,count}`, `eventschange {events}`, and cancelable
  `eventchange {event,oldEvent,action,delta,jsEvent,revert}`.
- **Persistence** — `optimistic: true` updates local events before `eventchange`; call the
  idempotent, version-guarded `detail.revert()` if persistence fails. With `optimistic: false`, the
  component stays controlled: it emits the proposal without changing data, and the application
  applies an accepted response through `updateEvent()` or `setEvents()`. Zx does not send requests.
- **View layout** — agenda days keep every event in one vertically stacked content column. Month
  uses a continuous seven-day grid with full-height day boundaries and event lanes overlaid below
  the date labels; today is indicated with accent text instead of a decorative edge highlight.
- **Appearance** — the view switch is one framed control with the current view on the neutral
  `--zx-color-bg-current` fill; weekday headings are sentence case; inner grid lines use
  `--zx-color-border-subtle`; the New button is the solid primary (`--zx-color-accent-solid`).
- **Pointer editing** — a timed move preserves the point where the event was grabbed and snaps the
  resulting start to `slotDuration`. The lower grip stretches the event in its original day column,
  while pointer capture keeps either interaction active if the pointer leaves the event surface.
- **Keyboard** — time slots and date grids use arrow-key navigation, Home/End, PageUp/PageDown,
  Enter/Space activation, and roving focus. On an editable event, Space grabs it, arrows propose a
  slot/day move (or change the focused resize grip), Space drops, and Escape cancels. Live status
  text announces the edit and its proposed times.
<!-- /doc -->

<!-- doc:data-filter -->
### DataFilter

Declarative client-side filter bar producing a filtered array, commonly wired to a Table with
`onfilter: (e) => table.setData(e.detail.rows)`.

- **Options** — `filters: [{ type: 'select'|'text'|'custom', id, label, field(s)|get, options?,
  predicate?, emptyLabel?, placeholder? }]`, `data`, `autoApply: true`, `clearLabel`.
- **Messages** — `dataFilter.clear` ("Clear", unless `clearLabel` is given) and `dataFilter.all`
  ("All", a select filter's empty option unless it sets `emptyLabel`).
- **Methods** — `setData()`, `apply()` → rows, `clear()`, `getState()`, `setState()`,
  `addFilter()`.
- **Events** — `filter {rows, state}`.
<!-- /doc -->

<!-- doc:filter-panel -->
### FilterPanel — typed filters from server metadata

The third filter component, and the one a data-driven application reaches for. `DataFilter`
filters a client-side row set; `Filter` builds a backend-neutral AST with groups and operators.
`FilterPanel` takes the `{key: {type, label, options, min, max}}` map a list endpoint already
publishes and gives back a query object — so the shape the server describes is the shape the
form renders, with no per-application translation layer in between.

- **Options** — `fields: Record<string, {type, label?, options?, min?, max?, step?, search?}>`,
  `order` (display order; omitted uses object order), `value` (the applied filters, drafted
  from), `mode: 'draft'|'live'`, `serialize: 'seconds'|'ms'|'iso'|(date, edge) => unknown`,
  `timeZone` (IANA zone the days are counted in; null = the runtime's own), `emptyText`, `msg`.
- **Types** — `text`, `select`, `date`, `date:range`, `int`, `float`, `number`, and
  `int:range` / `float:range` / `number:range`. An unrecognised type renders a visible,
  labelled placeholder naming it and is excluded from the value — never dropped silently.
- **Methods** — `getValue()`, `setValue()`, `apply()`, `reset()`, `clear()`.
- **Events** — `apply {value}`, `change {value, field}`. Values read back from typed controls
  include their normalization, such as integer rounding and numeric bounds.

Five behaviours are deliberate rather than incidental:

- **A select is multi-valued.** "Open or waiting" is the common request, and single choice turns
  it into two visits. It composes `Checklist`, which brings its own search past eight options,
  and the group is named after the filter rather than after the component.
- **Each end of a range carries its own accessible name.** One `<label for>` cannot name two
  inputs, and a group label that names neither is worse than no group label.
- **`clear()` commits; `reset()` does not.** Clear is "no filters" and applies immediately —
  emptying the controls while the list stays filtered is a panel that lies about what is on
  screen. Reset restores the constructed value without committing, which is a host sheet's
  Cancel.
- **An empty `fields` map is normal.** An instance that configures no filters for a settings
  section is the ordinary case; the panel renders `emptyText`, never an error.
- **`0` is a value.** `''`, `null`, `[]` and `{from: null, to: null}` are not, and only active
  constraints reach the emitted value.

`serialize` decides how a date leaves the component, because the answer is a wire-format
decision rather than an application one. A range's upper bound takes the **end** of its day, or
a one-day range matches nothing. `timeZone` decides *which* day: with the server's zone
(`'Europe/Vienna'`), 15 January serializes from 23:00 UTC on the 14th wherever the browser is, and
an incoming Unix timestamp shows as the day it falls on there. An unknown zone throws a `RangeError`.
<!-- /doc -->

<!-- doc:filter -->
### Filter — dynamic backend-neutral expressions

An authoring component for typed, nested filter expressions. It never evaluates application data
or interpolates query text: it emits a versioned, JSON-safe AST for an allowlisted application
adapter to compile into its own backend query language.

- **AST** — `{version: 1, root: {kind:'group', id, logic:'and'|'or', children}}`; children are
  stable-ID groups or `{kind:'condition', id, field, operator, value}` records. Unknown field or
  operator IDs survive parsing and render as unavailable/invalid instead of being silently lost.
- **Fields** — `{id,label,type,operators?,defaultOperator?,choices?,loadChoices?,editor?,minQuery?,
  debounce?}`. Built-in types cover text, number/money, date/datetime, boolean, enum/status/
  priority/country/currency/unit/entity, and tags. Compatible operators and their arity come from
  the exported `filterOperators` matrix; applications may explicitly override/add operator IDs. The
  labels in that matrix are English data. `Filter` shows a built-in operator through its
  `filter.op.<id>` message, and an operator the `operators` option supplies through its own `label`.
- **Choice values** — a choice's `value` is a scalar or a JSON object or array, such as
  `{ $me: true }` for a value the server resolves. Objects are compared by content, so a value read
  back from storage finds its choice, and the AST carries it unchanged. A searchable many-valued
  editor shows a value that no choice has as its JSON.
- **Relative dates** — `withinLast` and `withinNext` take a span, not two dates: the editor is a
  whole-number amount and a unit select, and the value is the pair `[amount, unit]` with `unit` one
  of `RELATIVE_DATE_UNITS` (`'days'|'weeks'|'months'`), e.g. `[7, 'days']`. `validate()` requires a
  positive whole amount and a known unit; `relativeDateValueError(value)` is the same check for an
  adapter. A value that is not such a pair (two dates) shows as an empty amount.
- **Calendar dates** — pass `operators: filterCalendarOperators` to offer `isToday`, `isYesterday`,
  `isThisWeek`, `isThisMonth` and `isBeforeToday` on date fields. They take no value and are translated
  like the built-in ones. They are not offered by default, because the adapter has to compile them, in
  the time zone and with the first day of the week of the person who filters.
- **Options** — `fields`, `value`, `operators`, `allowGroups: true`, `maxDepth: 3`,
  `maxConditions: 50`, `autoApply: false`, `readonly`, `disabled`, `applyLabel`, `clearLabel`,
  `searchable: false`, `layout: 'standard'|'compact'`, `rootLogic: null|'and'|'or'`,
  `showApply: true`, `showRootActions: true`.
- **Searchable conditions** — opt in to local-search `Select` controls for fields, operators and
  static single-choice/boolean values. Uncommitted search text never becomes a condition value.
  Multi-choice, async and custom editors retain their existing contracts. Compact rows keep field,
  operator, value and removal together, wrapping the value below on narrow containers.
- **Embedding** — hide internal Apply and duplicate root Add controls when the parent drawer owns
  submission. `rootLogic` fixes the authored root logic; incompatible saved expressions remain
  visible and invalid until corrected, never silently rewritten. Removing the last condition
  returns keyboard focus to Add filter.
- **Methods** — `getValue()`, atomic `setValue()`, `addCondition()`, `addGroup()`, `update()`,
  `remove()`, `move()`, `validate()`, `apply()`, `clear()`, `focus()`, `setReadonly()`,
  `enable()`/`disable()`.
- **Events** — `change {value,valid,errors,reason,nodeId}`, `apply {value}`, `invalid {errors}`,
  and abortable async-choice lifecycle `query`, `loaded`, `error`. `apply()` returns null and
  focuses the first invalid condition when validation fails.
- **Pure exports** — `emptyFilterAst`, `filterCondition`, `filterGroup`, `parseFilterAst`,
  `cloneFilterAst`, `cloneFilterValue`, `stringifyFilterAst`, and `validateFilterAst`.
- **Boundary** — keep the AST in saved views/audit state and compile it in a backend-specific
  adapter with an allowlist and bound parameters. Do not put SQL, URL query fragments, functions,
  DOM nodes, Dates, non-finite numbers, or other executable/non-JSON values into conditions.
<!-- /doc -->

<!-- doc:tree -->
### TreeView

Hierarchical tree implementing the APG **tree** pattern. Rows render as a flat list carrying
`aria-level`/`aria-setsize`/`aria-posinset` (the flattened variant the APG allows) rather than
nested `role="group"` containers. The component clones `items` and what `load` returns, so lazily
loaded children never mutate the caller's data.

- **Options** — `items` (nested), `valueKey: 'ID'`, `labelKey: 'name'`, `childrenKey: 'children'`,
  `expanded: []`, `selection: 'single'|'multi'|false`, `selected: []`, `checkboxes: false`
  (tri-state), `checked: []`, `icons: true`, `renderLabel`, `load: (node)=>Promise<children>` (lazy
  children; mark a branch with `hasChildren: true` — it counts as open only once its children are
  loaded, so → and `toggle()` load it, `*` loads and opens lazy siblings, and `expandAll()`, filtering
  and `expanded` leave unloaded branches closed), `filter`, `emptyText`, `height`, `indent:
  'normal'|'narrow'|'auto'|<pixels>|<CSS length>` (`auto` follows the tree's own width: the normal
  12px step from 750px wide, less as it narrows, down to 4px; the tree then takes its width from its
  container, never from its rows), `rowActions: (node) => actions`, `moreLabel`, `activation:
  'double'|'single'`, `branches: 'toggle'|'navigate'|(node) => 'toggle'|'navigate'`. Unset, `label`,
  `emptyText` and `moreLabel` read the `tree.label`, `tree.noItems` and `tree.more` messages;
  `tree.empty` still wins over `emptyText`, and `emptyText: null` shows no text.
- **Activation** — `activation: 'double'` (the default) selects on a click and activates a leaf, or
  opens and closes a branch, on a double click. `activation: 'single'` is for navigation: a click
  activates a leaf (selecting it first) and opens or closes a branch without selecting it, Enter on
  a branch opens or closes it too, and a double click adds nothing.
- **Branches that go somewhere** — `branches: 'navigate'` treats a branch as a leaf, for folders that
  have a page of their own: the click or double click of `activation`, and Enter, select and activate
  it, and only its twisty and → ← open and close it. A function decides per node, in a tree that holds
  both kinds. On `<zx-tree>` the attribute takes the two words, and the property a function too.
- **Disabled nodes** — `disabled: true` on a node mutes its row and sets `aria-disabled`. It stays
  focusable and a disabled branch still opens and closes, but no click or key selects, checks or
  activates it — checking a branch above it leaves it as it is. `check()` and `setChecked()` still
  set it.
- **Row actions** — `rowActions(node)` returns the row's commands: `{icon, label, onSelect(node),
  disabled?, danger?}` descriptors, or nodes of your own placed as given. One or two show as icon
  buttons at the row's end; with more, the first shows and the rest fold into a "More actions"
  menu (a node never folds). They rest out of sight and keep their room, and show while the row is
  pointed at, focused or selected, while its menu is open, and always on a touch screen, under a
  contrast preference and in forced colours — the `data-zx-reveal` utility. Every descriptor is
  also in the row's context menu (right-click, Shift+F10, the Menu key), and each control is named
  after its action and its row ("Add sub-page: Onboarding"); the row's own name stays its label.
  Use them only for repeated, secondary commands that are reachable another way too.
- **Methods** — `setItems()`, `getItems()`, `getNode(id)`, `getPath(id)`, `setFilter(query)` (keeps
  matching nodes' ancestors and opens the surviving branches),
  `expand(id)`/`toggle(id)` (async — they await the loader), `collapse(id)`,
  `expandAll()`/`collapseAll()`, `reveal(id)`, `select(id, {additive})`,
  `getSelection()`/`setSelection()`/`clearSelection()`, `check(id, checked)`,
  `getChecked({leavesOnly})`, `setChecked()`, `focusNode(id)`.
- **Events** — `select {node, id, ids}`, `expand`, `collapse`, `activate {node, id}` (Enter or
  double-click; a click with `activation: 'single'`), `check {ids, node}`, `error {error, node,
  id}` when the loader fails.
- **Motion** — expanding or collapsing one branch (`expand`, `collapse`, `toggle`, the keyboard)
  slides the rows below to their new places, and the rows it reveals fade and settle in — at most
  sixty. `expandAll()`, `collapseAll()`, filtering, new data and trees over 500 rows stay instant, as
  does reduced motion.
- **Keyboard** — ↑/↓ move, → expands then descends, ← collapses then ascends, Home/End, Enter
  activates, Space selects or toggles the checkbox, `*` expands every sibling, typing jumps to the
  next match. A typed character's default action is prevented, so find-as-you-type and page
  shortcuts do not act on it too; typing into a control inside a row is left to that control.
  With row actions, Tab from the focused row walks that row's actions and then leaves the tree
  (Shift+Tab comes back); keys pressed on an action belong to it, and clicking one neither selects
  nor focuses the row.
- **Appearance** — the selected node of a single-selection tree is where you are: the neutral
  `--zx-color-bg-current` fill, the text colour, a semibold label. A `selection: 'multi'` tree is a
  set of picks and keeps the accent tint. Icons, folders included, are drawn in
  `--zx-color-text-subtle`; badges are plain muted counts.
- **Indent** — each level steps in by `--zx-tree-indent`: `normal` is `--zx-space-3` (12px at the
  default spacing unit) and `indent: 'narrow'` is `--zx-space-2` (8px), for a tree in a side menu or
  another tight column, where every step is width the labels lose. A number is a step in pixels and
  a string any CSS length; a value that is none of these keeps the normal step. The root carries
  `data-indent="narrow"`; a step of your own is set as `--zx-tree-indent` on it.
<!-- /doc -->

<!-- doc:finder -->
### Finder

Miller-columns hierarchy browser: each column lists the children of the row selected in the column
to its left. The columns are linked listboxes sharing **one**
tab stop. The constructor applies `path` silently, so read `getNodes()` for the first paint of any
breadcrumb. The nodes in `items` and those `load` returns are never written to: loaded children
are kept by the component, `getNodes()` and the events hand back the same objects, and `setItems()`
starts over, loading again.

- **Options** — `items` (the same nested shape as `TreeView`), `valueKey`, `labelKey`,
  `childrenKey`, `path: []` (initial selection, root first), `load: (node)=>Promise<children>`,
  `preview: (node)=>Node|null` (renders a pane after the last column for a selected leaf),
  `rootLabel`, `columnWidth: 220`, `height: 320`, `icons: true`, `renderItem`, `activation:
  'double'|'single'` (`'single'` activates a leaf with the click that selects it), `emptyText` (unset,
  the `finder.noItems` message; `null` shows no text).
- **Methods** — `getPath()`, `getNodes()`, `getSelection()`, `setPath(ids, {silent, focus})`
  (async — loads every branch along the way), `reveal(id)`, `setItems()`, `focus()`.
- **Events** — `change {path, nodes, node}`, `activate {node, id, source}`, where `source` is `click`,
  `dblclick` or `keyboard`.
- **Keyboard** — ↑/↓ move within the active column, → steps into the selected branch and lands on
  its first row, ← returns to the parent column and truncates the path, Home/End, Enter opens a
  leaf, typing jumps to the next match. With nothing selected the first ↓ selects the first row. A
  key with Ctrl, Meta or Alt held is left to the application and the browser.
- **Appearance** — the selected row of each column is the path you are on: the neutral
  `--zx-color-bg-current` fill, the text colour and a semibold label, with subtle icons and
  column dividers.
<!-- /doc -->

<!-- doc:form -->
### Form / Fieldset / Field

#### Form

- **Options** — `fieldsets: []`, `actions: [button descriptors]`, `novalidate: true`,
  `idPrefix: null` (handed to the fieldsets it builds; a fieldset's own wins).
- **Methods** (proxied across the fieldsets) — `getValues()`, `setValues()`, `getField()`,
  `setValue()`, `getValue()`, `reset()`, `setHighlights()`, `clearHighlights()`, `addFieldset()`,
  `setActions()`, `submit()`.
- **Events** — `submit {values}` (preventable; required/int/float validation runs first),
  `invalid {errors}`, `change {id, value}`.

#### Fieldset

- **Options** — `title` (the legend: a quiet sentence-case caption, small, medium weight, muted —
  the fields are the content), `columns: 1|2|3`, `fields: { id: Field-options }`,
  `variant: 'box'|'plain'` (`'plain'` draws no box, for a form inside a card or a dialog),
  `idPrefix: null`.
- **Keys and ids** — a field key names the value, not an element: it is the field's `name` (and
  a native control's `name`) and its `data-field-id`, never a DOM id by itself. Control ids are
  `<idPrefix>-<key>`, with a prefix generated per instance unless `idPrefix` is given, so a form
  mounted twice repeats no id and a field `stage` never collides with a `#stage` elsewhere; the
  label, description, and message ids derive from it (`<id>-label`). Radio groups are named after
  the control id. An `id` in the field options that differs from the key is used as given.
- **Methods** — `addField(id, opts|Field|element|component)`, `getField`/`hasField`/`getFields`,
  `getValues`/`setValues`/`getValue`/`setValue`, `reset`, `clear`, `focus(id)`,
  `setHighlights`/`clearHighlights`.
- **Adopting a component** — `addField(id, component)` wraps any component (or element) that is
  not a registered field type and drives it through its own API. Values: `getValue`/`setValue`,
  `get`/`set`, `getValues`/`setValues`, `isChecked`/`setChecked`, or a `value` property, tried in
  that order (a Toggle reads its on-value, as the `toggle` type does); an element is read through
  `value`, or `checked` for a checkbox or radio. Disabled: `setDisabled(bool)`, then
  `enable()`/`disable()`, then a `disabled` property; a plain wrapper gets `aria-disabled` and its
  form controls disabled. Read-only: `setReadonly`/`setReadOnly` or the element's `readOnly`. The
  component's own `change` becomes the field's `change`, once per edit. Writes keep the caller's
  `silent`: `setValues(values)` lets the component emit its own `change` to its own listeners and
  the field emit one `change`; `setValues(values, {silent: true})` and `reset()` stay quiet.
  Removing the field puts the component back, unsubscribes from it, and undoes the disabled and
  read-only state the field set.

#### Field

- **Options** — `id` (the control's DOM id; generated when omitted), `name` (the field name and
  native control `name`; defaults to `id` on a standalone field), `type: 'text'`, `label`,
  `description`, `value`, `placeholder`, `required`, `disabled`, `readonly` (shown and focusable,
  not editable; ignored by types whose control has no read-only state, such as `checkbox`,
  `select`, `zxselect`, `date`, `time`), `options`, `layout: 'stack'|'inline'`, `reveal: false`,
  `adornment: null`, `props: {}`.
- **Passwords** — `reveal: true` on a `password` field adds a button that shows what is typed. It keeps
  the caret where it was, and sending or resetting the form hides the text again.
- **Beside the value** — `adornment: {start?, end?}` puts text or a node inside a single-line control: a
  protocol, a currency, a unit, an icon. It is never part of the value. Text joins the control's
  description; a node names itself or is `aria-hidden`. Other controls ignore it, and a `number` field
  has its own `props.unit`.
- **Properties** — `controlId` (the control's DOM id), `name`.
- **Built-in types** — `text`, `password`, `textarea`, `checkbox`, `int`, `float`, `select`,
  `optionlist`, `hidden`, `html` (display content as text: no input frame, a control's height,
  inset like the values around it in a quiet form).
- **Methods** — `getValue`/`setValue`, `focus`, `reset`, `setDisabled`, `setReadonly`,
  `setHighlight(msg, kind)`, `clearHighlight`, `getInput`, `own(child)`, plus the statics
  `Field.register(type, adapter)` and `Field.has(type)`.
- **Events** — `change {value}`, once per committed edit whatever the type (a typed value on
  leaving the input, a slider on release, `code` when the editor loses focus after an edit);
  `input {value}` for every keystroke or drag step from the types that tell the two apart
  (`code`, `slider`); `invalid {message}`.
- **Adapters** — `Field.register(type, (field, options) => ({el, get, set, focus, setDisabled,
  setReadonly?, destroy?, labelTarget?}))`. An adapter whose widget reports its own commits
  forwards them with `field.emit('change', {value})` and stops the native `change` its inner
  control bubbles (`field.listen(widget.el, 'change', (e) => e.stopImmediatePropagation())`), so
  the Field does not report the same edit twice.
- **Labels** — small, medium weight, in the muted text colour: quieter than the values they name.
  With `layout: 'inline'` the label lines up with the control's first line.

#### Quiet fields

Inside any element with `data-zx-fields="quiet"` — an inspector, a property list, an inline record
— fields read as values rather than a wall of boxes. Native inputs, selects and textareas, and the
composite controls (`Select`, `TagPicker`, `NumberField`, `Datebox`, `DateRangeBox`, `Timebox`)
show no border, fill, chevron, stepper or calendar button until hovered (the hover fill and the
affordances come back) and their full field chrome and focus ring while focused or open. A
NumberField's value starts where a quiet text input's text starts, and `html` display content is
inset to match. Disabled
and read-only controls never light up; an invalid Datebox keeps its danger border. It is a context
attribute, not an option: set it on the container.
<!-- /doc -->

<!-- doc:form-widgets -->
### Field widget types

Beyond the built-in field types, these widget types wrap whole components, used as
`{ type, label, props: {…component options…} }`. They are registered by
`registerFieldAdapters()`, which the package entry takes care of: `src/index.js` when it is imported,
the bundles when a Field is first used. A type the application registers itself wins over them. Only
when importing `Field` or `Form` from their own files, call it yourself, from
`@zeyos/zx/src/components/field/adapters.js`.

- `zxselect` (Select), `checklist` (Checklist), `tagpicker` (TagPicker), `number` (NumberField),
  `rating` (Rating), `slider` (Slider).
- `date`/`month`/`datetime` (Datebox/MonthPicker — pass a `Date` value), `daterange`
  (DateRangeBox — a `{start, end}` value), `time` (Timebox).
- `valuelist` (ValueList), `multivalueeditor` (MultiValueEditor), `upload` (FieldUpload),
  `toggle` (Toggle), `code` (CodeEditor).

**Stylesheet names for `zx-css`.** A field type is registered at run time, so `zx-css` cannot
follow it from `form` to the component that draws it: name that component's stylesheet beside
`form`. Each line is field type — component — the name to pass, and the stylesheets that name
depends on come with it.

- `zxselect` — Select — `select`
- `checklist` — Checklist — `checklist`
- `tagpicker` — TagPicker — `tag-picker`
- `number` — NumberField — `number-field`
- `rating` — Rating — `rating`
- `slider` — Slider — `slider`
- `date` — Datebox — `datebox`
- `datetime` — DateTimeBox — `datebox`
- `month` — MonthPicker — `date-picker`
- `daterange` — DateRangeBox — `date-range-box`
- `time` — Timebox — `timebox`
- `valuelist` — ValueList — `value-list`
- `multivalueeditor` — MultiValueEditor — `multi-value-editor`
- `upload` — FieldUpload — `field-upload`
- `toggle` — Toggle — `toggle`
- `code` — CodeEditor — `code-editor`

The built-in types — `text`, `password`, `textarea`, `checkbox`, `int`, `float`, `select`,
`optionlist`, `hidden`, `html`, `custom` — are drawn by Field itself and need `form` alone. A form
with a Select and a date field is `npx zx-css form select datebox --out public/zx.css`.
<!-- /doc -->

<!-- doc:code-editor -->
### CodeEditor — structured text without an editor dependency

A textarea that behaves like a source editor, and deliberately not more than that: native undo,
native IME, and no syntax engine. It never executes or injects the value, so it is the safe
surface for structured text — templates, queries, configuration — while rich HTML authoring
stays a separate policy decision.

- **Options** — `value`, `name`, `language` (shown to the reader and exposed as data),
  `label`, `placeholder`, `rows` (clamped 2–100), `indent: '\t'` (inserted by Tab, removed by
  Shift+Tab; `'  '` for two spaces, `''` to leave Tab alone), `wrap: 'off'|'soft'|'hard'`,
  `spellcheck`, `readOnly` (also spelled `readonly`, as on every other control; either one set to
  true makes the editor read-only), `disabled`, `status` (the line/column readout).
- **Methods** — `setValue()`, `getValue()`, `setLanguage()`, `setReadOnly()` (also spelled
  `setReadonly()`), `enable()`/`disable()`, `getInput()` (the
  native textarea: the element that carries the name, validity and description, and the one a
  `<label for>` names), `setHighlight(message, kind = 'danger')`, `clearHighlight()`, `focus()`.
- **Events** — `input {value}`, `change {value}`, `invalid {message}`.
- **Tab** — while `indent` is non-empty the editor captures Tab: Tab inserts the indent at the
  caret or indents every selected line, Shift+Tab outdents them, and focus stays in the editor.
  That is what a code surface has to do and what makes it a keyboard trap if nothing else is
  arranged — so Escape releases the capture until the next keystroke in the editor: Escape then
  Tab (or Shift+Tab) leaves the field, and any other key, or leaving the editor, restores
  indentation. `indent: ''` switches the capture off: Tab and Shift+Tab move focus as in any other
  field and nothing is indented. Tab with Ctrl, Alt or Meta, and Tab in a read-only or disabled
  editor, are never captured.
- **Error state** — a standalone editor reports a validation or status message the way a Field
  does. `setHighlight(message, kind)` shows it under the text and reflects `kind`
  (`'danger'|'warning'|'success'`) as `data-state` on the root. `'danger'` is the error state: the
  textarea gets `aria-invalid="true"`, the message is announced as an alert, the frame takes the
  danger colour, and `invalid {message}` is emitted. The message describes the textarea
  (`aria-describedby`) for as long as it is shown; an empty message, or `clearHighlight()`, clears
  it.
- **In a Form** — a `code` field adapter is registered by `registerFieldAdapters()`. Set the
  Field's own message there (`field.setHighlight()`), not the editor's: the Field labels the
  textarea, marks it invalid and describes it with its message, and the editor's frame follows.
<!-- /doc -->

<!-- doc:questionnaire -->
### Questionnaire

A guided, one-question-at-a-time flow: onboarding intake, a service-call checklist, an audit form,
a feedback survey. The questionnaire owns the ordered items, the active one, the answers,
validation, progress and navigation; the page, card, dialog or drawer around it owns closing,
persistence and transport.

The created root is a real `<form>`, so `new FormData(questionnaire.toElement())` reads the
applicable answers. When enhancing a non-form target, pass its contained `<form>` to `FormData`
or call `toFormData()`. Choices are native radios and checkboxes carrying the item name, and
arrow keys inside a choice group use the browser's navigation. Three
things separate it from a `Form` with one `Fieldset` per question: it branches, its answer control
can be any registered `Field` type, and its validation may be asynchronous.

- **Options** — `items: [{name, prompt, description?, section?, required?, multiple?, skippable?,
  choices?, input?, field?, when?, next?, validate?}]`, `answers: {}` and `active: null` (the
  resume pair), `progress: true`, `review: false`, `advance: 'manual'|'auto'`, `shortcuts: true`,
  `allowBack: true`.
- **Choices** — `[{value, label, description?, icon?, key?, disabled?, exclusive?}]`. `exclusive`
  is the "None of the above" behaviour: picking it clears the rest of a `multiple` item, and
  picking anything else clears it.
- **Methods** — `setItems()`, `getItems()`, `goTo(name)`, `next()`, `previous()`, `skip()`,
  `submit()`, `getAnswers()`, `getAnswer(name)`, `setAnswers(values, {silent})`,
  `setAnswer(name, value, {silent})`, `getActive()`, `getPath()`, `getProgress()`, `getState()`,
  `toFormData()`, `reset()`, `focus()`, `destroy()`. `next()`, `skip()` and `submit()` return
  **promises** — `next()` because an item's `validate` may be asynchronous, and `skip()` because
  skipping the last question submits. Everything else is synchronous. Async validation applies
  only to the answer and step it started on; editing, navigating, replacing items, resetting, or
  destroying the questionnaire invalidates a pending result. The last answer is validated once,
  and skipping an optional last question does not validate it again.
- **Events** — `change {name, value, answers}`, `navigate {from, to, reason}` **preventable**,
  `skip {name}`, `invalid {name, message}`, `submit {answers, path}` **preventable**,
  `complete {answers, path}`.
- **Branching** — `when(answers)` decides whether an item is asked at all, and `next` (a name, or
  `(answer, answers) => name`) decides what follows. Conditions **cascade**: each predicate sees
  only the answers of visible items declared before it, so hiding the VAT question also hides
  whatever depended on the VAT id. An answer to a conditioned-out question is kept internally —
  walk back into the branch and it is still there — but is left out of `getAnswers()` and
  `toFormData()` and native `new FormData(questionnaire.toElement())`, so an abandoned branch
  never submits stale data. Native form data includes applicable answers from earlier steps too. A `next` naming a hidden item
  walks forward from it rather than stranding the reader; naming an item that does not exist
  throws `RangeError`. `next: '$review'` opens the review screen and `next: '$submit'` submits at
  once, wherever the item stands; an item of that name goes first. A `when`, `next` or `validate`
  that is neither a function nor a declarative form (`false`, `[]`, `{}`) reads as absent, so
  `validate: strict && check` is safe.
- **Declarative logic** — `when`, `next` and `validate` also take plain JSON, so a questionnaire can
  be stored, sent, or written by an agent; the function forms keep working beside them.
  - A condition is `{field, op, value?}` with `op` one of `eq`, `ne`, `in`, `nin`, `gt`, `gte`,
    `lt`, `lte`, `empty`, `filled`, `contains`, combined with `{all: […]}`, `{any: […]}` and
    `{not: …}`, at most four levels deep. A `when` condition may only name items declared before
    it, and sees only their visible answers, so it cascades like a predicate. A `value` is never
    `null`: an unanswered item has no answer to compare, so test it with `empty` or `filled`. A
    `Date` answer compares by its local date against `YYYY-MM-DD`, and by its local
    `YYYY-MM-DDTHH:MM` against a date-time.
  - `next` may be a list of branches, `[{if: condition, goto: name}, …, {goto: name}]`; the first
    match wins, and no match falls through to the next visible item. A branch condition may also
    name the item itself.
  - `validate` may be a list of rules, each one key plus an optional `message`: `{required: true}`,
    `{minLength: n}`, `{maxLength: n}` (characters, or entries of a multiple answer),
    `{minimum: n}`, `{maximum: n}`, `{format: 'date'|'date-time'|'time'|'email'|'uri'}`,
    `{oneOf: [values]}`. Rules other than `required` pass an empty answer; there are no patterns.
    A `{required: true}` rule marks the item required, like `required: true`.
    A rule's own `message` wins; otherwise its text resolves through `msg()` under
    `questionnaire.rule.<rule>` (`minLength`, `maxLength`, `minItems`, `maxItems`, `minimum`,
    `maximum`, `oneOf`, `date`, `dateTime`, `time`, `email`, `uri`), the same keys a Surface's
    fields use.
  - A malformed condition, branch list or rule list throws `TypeError` when the items are set.
    `evaluate(condition, answers)`, `resolveNext(next, answer, answers)`, `checkRules(rules,
    value)` and the shape checks `checkCondition()`, `checkNext()` and `checkRuleList()` are pure
    exports of `src/components/questionnaire/conditions.js`, for evaluating the same JSON elsewhere.

  ```js
  items: [
    { name: 'method', prompt: 'How will you pay?', required: true,
      choices: [{ value: 'card', label: 'Card' }, { value: 'transfer', label: 'Bank transfer' }],
      next: [{ if: { field: 'method', op: 'eq', value: 'card' }, goto: '$submit' }] },
    { name: 'iban', prompt: 'IBAN', input: {},
      when: { field: 'method', op: 'eq', value: 'transfer' },
      validate: [{ required: true }, { minLength: 15, message: 'An IBAN has at least 15 characters.' }] }
  ]
  ```
- **Path and progress** — `getPath()` is the questionnaire's memory of the route walked, and
  `previous()` pops it: once a branch has been taken, "previous" is not `index - 1`. `getProgress()`
  returns `{index, answered, total, percent, section}` where `total` is the path plus the items
  still reachable — exact for a static flow, an estimate once a function `next` can jump somewhere
  the forward walk cannot predict.
- **Field answers** — `field: {type: 'date'|'number'|'zxselect'|'rating'|'upload'|…}` hands the
  answer to a `Field`, so any registered field type works, including ones an application registered
  itself. The `<legend>` already asks the question, so the Field's own label is hidden from sight
  but kept as the control's accessible name unless the item gives `field.label` explicitly; the
  Field draws its own highlight, so a failing answer shows one message, not two.
- **Validation** — `required` and declarative rules are checked synchronously; a function
  `validate(answer, answers)` may return a message, `null`, or a **promise** of either, and a rejection is reported as its message.
  While the check is pending the root carries `data-state="checking"` and `aria-busy="true"` and
  the actions are disabled.
- **Review** — `review: true` shows a summary of every answer on the path before submitting, each
  with an Edit that reopens that question; Continue from an edited question comes straight back to
  the review rather than replaying the tail.
- **Semantics** — the item is a `<fieldset>` and the prompt its `<legend>`; the description and the
  error are associated through `aria-describedby`, the error is a `role="alert"`, and a failing
  item carries `aria-invalid="true"`. `data-state` on the root is
  `asking`, `checking`, `review`, or `complete`. Submitting does not replace the content: it sets
  `data-state="complete"`, hides the actions, and emits `complete`, leaving the thank-you screen to
  the application.
- **Keyboard** — `1`–`9` then `a`–`z` pick the matching answer, assigned in choice order (an
  explicit `key` is reserved first, so adding one never renumbers the others) and shown as a key
  cap on each choice; the caps are `aria-hidden`, since a screen-reader user moves through the
  group with the arrow keys the radios already provide. `Enter` continues, except in a `multiline`
  input. Shortcuts are suppressed while focus is in a text control. Navigating moves focus to the
  new question's fieldset, which is what gets the prompt announced (it draws no focus ring: it is
  not a control); failing validation moves it to the first answer control instead.
<!-- /doc -->

<!-- doc:value-list -->
### ValueList

Tag/chip input. Enter adds a value, Backspace on an empty input removes the last one, and dragging
or Ctrl+Arrow reorders.

- **Options** — `values: []`, `placeholder`, `deletable: true`, `sortable: true`, `unique: true`,
  `validate: (str)=>bool|string`.
- **Methods** — `getValues()`, `setValues()`, `addValue()`, `removeValue()`, `focus()`,
  `enable()`/`disable()`.
- **Events** — `change {values}`, `add {value}`, `remove {value}`.
<!-- /doc -->

<!-- doc:multi-value-editor -->
### MultiValueEditor

Ordered value editor with explicit rows (add / remove / move).

- **Options** — `values`, `options` (allowed values, which turns the rows into selects),
  `addLabel`, `reorder: 'both'` (`'both'` | `'buttons'` | `'drag'` | `'none'` — a drag handle, the
  up/down buttons, both, or neither), `disabled: false`.
- **Methods** — `getValues()`, `setValues(values, {silent})`, `setDisabled(bool)`,
  `enable()`/`disable()`, `isDisabled()`. Disabled, every value input or select, handle, move and
  remove button and the add button is disabled (`aria-disabled="true"` on the root) and nothing
  reorders; values can still be set from code.
- **Events** — `change {values}`.
- Dragging goes through a dedicated handle, so text selection inside a row's input still works. The
  handle is also a keyboard control (Arrow keys, Home, End), which is what keeps `reorder: 'drag'`
  operable without a pointer.
<!-- /doc -->

<!-- doc:field-upload -->
### FieldUpload

Click/drop file upload with progress. The drop zone is keyboard-accessible and progress comes from
`XMLHttpRequest`. Passing the shipped `Http` client keeps XHR upload progress while applying its
base URL, default headers, timeout, JSON/envelope parsing, and error observer. Per-upload headers
can override defaults; the browser supplies the multipart boundary. Custom `upload()` or
`request()` transports receive files, `paramName`, a cancellation signal, and a progress callback.
Aborted uploads ignore late progress and success callbacks.

- **Options** — `url`, `paramName: 'upload'`, `params`, `headers`, `multiple: false`, `accept`,
  `maxSize`, `autoUpload: true`, `preview: true`, `http`.
- **Methods** — `upload(files?)`, `abort()`, `clear()`, `setDisabled(bool)`,
  `enable()`/`disable()`, `isDisabled()`.
- **Events** — `select {files}`, `progress {percent}`, `success {response}`, `error {error}`,
  `abort`.
<!-- /doc -->

<!-- doc:tag-picker -->
### TagPicker

Multi-select combobox that renders its selection as removable tags inside the control (APG combobox
plus multi-selectable listbox). Use it when the catalogue is too large to show in full: `Checklist`
shows a fixed set, and `ValueList` takes free text with no catalogue. Unknown IDs passed to
`setValues` still render as tags, so a stored selection survives a catalogue that has not loaded
yet. An ID may be a JSON object or array: it is compared by content, and shows as JSON while no item
has it. Field type: `tagpicker`.

- **Options** — `items`, `values: []`, `valueKey: 'ID'`, `labelKey: 'name'`, `iconKey: 'icon'`,
  `colorKey: 'color'`, `toneKey: 'tone'`, `searchKeys`,
  `filter: 'local'|(query, {signal})=>Promise<items>` (the signal aborts when a newer query
  starts, the list closes, `setItems()` replaces the catalogue, or the picker is destroyed; a late
  result is discarded either way), `minQuery: 0`, `debounce: 200`, `allowCreate: false`,
  `max` (maximum tags; further options become `aria-disabled`), `closeOnSelect: false`,
  `placeholder`, `listHeight: 260`, `disabled`, `readonly`, `renderItem`, `renderTag`.
- **Tags are Badges** — every selected tag is built by `badge()` (`.zx-badge.zx-tag-picker__tag`):
  the Badge's height from the row, 12px medium type, padding and one fill, with the tag shape's
  small corners. `toneKey` names a categorical tone from the Badge palette (`blue`, `teal`,
  `green`, `amber`, `orange`, `red`, `pink`, `violet`, `slate`), so a toned tag is exactly the
  `badge({ tone })` a list row or record header shows for the same item; a tone wins over a colour.
  An untoned tag keeps the text ink, because in a field it is the value.
- **Tag identity** — icon values accept a bundled icon name or Node; colors (a CSS colour or a token
  reference such as `var(--zx-color-tone-blue-fg)`) are scoped to the tag and its option through
  `--zx-tag-color`. An option shows its icon on a tile of its colour; inside a tag the icon is a bare
  glyph, since the tag is already the fill. Custom `renderItem`/`renderTag` remain authoritative.
- **Read-only** — `readonly` (or `setReadonly(true)`) shows only the tags: no input, chevron, or
  remove buttons, so a full row of tags never wraps onto an empty line.
- **Methods** — `getValues()`, `getItems()`, `setValues(values, {silent})`, `addValue()`,
  `removeValue()`, `clear()`, `reset()`, `setItems()`, `isFull()`, `open()`/`close()`, `focus()`,
  `setReadonly()`, `enable()`/`disable()`.
- **Events** — `change {values, items}`, `add {value, item}`, `remove {value, item}`,
  `create {value, item}`, `query {query}`, `open`, `close`.
- **Keyboard** — ↓ opens and moves, ↑ moves, Enter toggles the active option (or creates one from
  the query), Escape closes, Backspace on an empty input removes the last tag, Home/End jump
  within the list.
- **Quiet fields** — inside `[data-zx-fields="quiet"]` the tags read as the value: no border, fill
  or chevron until hover; full field chrome while focused or open.
<!-- /doc -->

<!-- doc:groupbox -->
### Groupbox

Collapsible titled section built on the native `<details>` element.

- **Options** — `title`, `open: true`.
- **Methods** — `open()`, `close()`, `toggle()`, `isOpen()`, `setTitle()`, `setContent()`.
- **Motion** — where the browser exposes `::details-content`, the content grows and shrinks like
  Panel's; elsewhere it opens and closes at once. The native `<details>` behaviour is untouched.
- **Events** — `open`, `close`.
<!-- /doc -->

<!-- doc:card -->
### Card

A semantic content or record surface. Card is intentionally not a Panel preset: it has no
disclosure state or application chrome, and composes as one repeated item in a grid or list. A
linked Card keeps the root non-interactive and renders a real title anchor as its primary action,
so buttons and links in its action, content, and footer regions remain valid sibling controls.

- **Options** — `title: ''`, `media: null`, `content: null`, `actions: []`, `footer: null`,
  `link: null|string|{href, target?, rel?, onclick?}`, `variant: 'outlined'|'raised'|'filled'`,
  `orientation: 'vertical'|'horizontal'`, `headingLevel: 3`.
- **Methods** — `setTitle()`, `setMedia()`, `setContent()`, `setActions()`, `setFooter()`,
  `setLink()`.
- **Content** — media, body, and footer accept text, a Node, a Component, or null. Enhanced target
  children become body content when no explicit content is supplied, and `destroy()` restores the
  target exactly.
- **Interaction** — `link` stretches the native title anchor across the visual surface; secondary
  controls stay above it and are never nested inside it. A linked card requires a non-empty title.
  Executable/data URL schemes are rejected. Commands belong in `actions`, and selectable cards
  should compose a native checkbox or radio.
- **Layout** — horizontal media uses the public `--zx-card-media-size` hook and stacks through a
  container query when the card itself becomes narrow.
<!-- /doc -->

<!-- doc:stat-tile -->
### StatTile — `statTile(options)` / `StatTile`

A labelled number with optional delta, trend and icon. `statTile()` is the convenience form of `new StatTile(null, options)` and
returns the component, the way `tooltip()` does; call `.toElement()` for the node to place.

- **Options** — `label`, `value`, `format: 'number'|'currency'|'percent'|'fileSize'|null|fn`,
  `currency`, `locale`, `caption`, `delta`, `deltaKind: 'positive'|'negative'|'neutral'`,
  `deltaFormat`, `deltaLabel`, `trend: number[]`, `icon`, `kind`, `variant: 'default'|'plain'`,
  `emphasis`, `href`, `clickable`, `loading`, `msg`.
- **Appearance** — the label is a sentence-case muted line (13px, medium); the value is the loud
  part (24px, weight 650, tabular figures); `caption` is one muted context line under it ("of
  13,184"). `icon` is a muted glyph beside the label, never a coloured chip; `kind` tints only the
  sparkline. The tile is a column with the sparkline at its foot, so tiles in a row are the same
  height and line up whether or not each has a caption, a delta or a trend.
- **Framed or plain** — the default is a framed tile on its own surface: use it where a figure
  stands among other content, as on a dashboard. `variant: 'plain'` drops the frame, the fill and
  the padding, for a record's own figures under its title: its text sits on the content edge,
  space alone separates it from the next, and the figure steps down to 16px. Do not draw boxes
  around plain figures in the layout either. Reflected as `data-variant`.
- **One figure leads** — `emphasis: true` sets one figure per row above the others: 24px in a
  plain row (the record title's size, never above it), 30px on a framed tile. Reflected as
  `data-emphasis`. The size is `--zx-stat-tile-value-size`, which the loading skeleton reads too.
- **Methods** — `update(options)`, `getAccessibleName()`.
- **Events** — `click {event}`.

- **A delta is never colour alone.** It carries its sign and a direction glyph, and `deltaKind`
  decides the colour rather than the sign — rising ticket counts are not a success, and a
  component that assumes "up is good" is wrong for half the metrics in any business.
- **The accessible name is label + value (with its caption) + spoken delta** ("Active items,
  2,184 of 13,184, up 2 vs. last week"). The visible
  `+2` row and the sparkline are `aria-hidden`, because a sparkline nobody can read is
  decoration and saying the delta twice is worse than saying it once.
- **The element follows the behaviour** — `href` renders an `<a>`, `onclick` without `href` a
  `<button>`, neither a `<div>` with `role="group"`. Never a div with a click handler.
  `clickable: true` renders the button without an `onclick` option, for subscribing with
  `on('click', …)`. An explicit `clickable: false` wins over `onclick`: the tile stays a `<div>`
  and the handler is never called, for a caller that always passes a handler and decides per tile
  whether it applies. It never turns a tile with an `href` into anything but a link. Leave
  `onclick` out, rather than passing an empty function, for a tile that does nothing.
- **`loading: true` renders a skeleton shaped like the tile**, not a spinner.

Nothing in it assumes a fixed set of buckets or a fixed label: the content of a dashboard tile
is the instance's, not the library's.
<!-- /doc -->

<!-- doc:aurora -->
### Aurora

A decorative, CSS-driven ambient light field for an existing application surface. Aurora enhances
the target in place: it does not wrap, replace, or relocate the surface's content, and it does not
own routing, overlays, or interaction. Its gradients sit behind the target's children, so raised
Cards and other Liquid Glass surfaces can pick up the underlying colour naturally.

- **Options** — `preset: 'source'|'confluence'|'horizon'|'diagonal'|'edge'|'curtain'|'mesh'|'ribbon'|'bloom'`,
  `colors: []` (zero to four concrete CSS colours),
  `intensity: 'subtle'|'balanced'|'vivid'`, `motion: 'none'|'drift'|'flow'`.
- **Methods** — `setPreset(preset)`, `setColors(colors)`, `setIntensity(intensity)`,
  `setMotion(motion)`.
- **Palette** — an empty list uses semantic accent, info, success, and warning colours. One colour
  fills all four fields; two alternate; three repeat the second colour in the fourth field; four
  map directly. Network/image-bearing CSS values and palettes longer than four are rejected.
- **Geometry** — Source starts at the leading chrome; Confluence meets from the corners; Horizon
  forms a shallow top band; Diagonal crosses the surface; Edge preserves a neutral centre; Curtain
  descends as four elongated fields; Mesh binds four fields with a wash in the middle; Ribbon hangs
  two arcs of light from above the top edge; Bloom rises from below the bottom edge. All are
  ordinary CSS gradients, written into `--zx-aurora-image`.
- **Motion** — `drift` lets the field breathe while two lights wander across it; `flow` turns a disc
  of colour slowly behind it. For either, Aurora adds one `<span class="zx-aurora__motion"
  aria-hidden="true">` as the target's first child, clipped to the surface, and moves its layers by
  transform alone, so nothing repaints. `--zx-aurora-duration` (18s) sets the pace. Readers who ask
  for reduced motion see the static field.
- **Lifecycle** — `destroy()` removes an owned root or restores every original attribute and child
  of an enhanced target. Content is never rebuilt when a setter changes the effect; `setMotion()`
  adds or removes only the motion element.
- **Accessibility** — the light field is pointer-transparent and purely decorative. Forced-colour
  and reduced-transparency preferences remove it entirely.
<!-- /doc -->

<!-- doc:panel -->
### Panel / MasterPanel

#### Panel

Framed, optionally collapsible section. Its header is a row rather than one big button: the chevron
and title form the collapse control and `buttons` sit at the trailing edge beside it, so clicking
an action never collapses the panel. The footer bar appears as soon as it has `footer` content,
`footerButtons`, or both, and its buttons are right-aligned.

- **Options** — `title`, `content`, `open: true`, `collapsible: true`, `buttons: []` (elements or
  `button()` descriptors, right-aligned in the header), `footer`, `footerButtons: []`
  (right-aligned in the footer).
- **Methods** — `setTitle()`, `setContent()`, `setButtons()`, `setFooter()`, `setFooterButtons()`,
  `open()`/`close()`/`toggle()`, `isOpen()`.
- **Motion** — the body grows from nothing on `--zx-dur-slow` with `--zx-ease-enter` and shrinks
  on `--zx-dur-base`, so what is below it moves instead of jumping. A closed body stays laid out at
  no height with `visibility: hidden` — out of the accessibility tree and the Tab order, as before —
  so a panel that starts open paints open. Reduced motion is instant.
- **Events** — `open`, `close`.

#### MasterPanel

Full-height application panel with a fixed header (title plus action buttons) and an optional
fixed footer, while the body scrolls.

- **Options** — `title`, `content`, `buttons: []`,
  `module: <module name → accent token>`, `footer`.
- **Methods** — `setTitle()`, `setContent()`, `setButtons()`, `setFooter()`.
<!-- /doc -->

<!-- doc:layout -->
### stack() / grid() / aspect()

The small layout pieces that sit under Panel, SplitView, and MasterPanel: consistent spacing, a
grid that reflows on its own width, and a fixed-ratio box. Zx ships no page grid on purpose — an
ERP screen is a shell of panels, and those components already own that layer. All three are
factories returning elements, and all three are plain classes that work just as well in static
markup with no JavaScript.

- **Factories** — `stack(options, ...children)`, `grid(options, ...children)`,
  `aspect(options, ...children)`; the classes are `.zx-stack`, `.zx-grid`, `.zx-aspect`.
- **stack options** — `direction: 'column'|'row'`, `gap: 4` (1–8 picks the matching `--zx-space-*`
  step; any other value is used as a CSS length), `align: 'start'|'center'|'end'|'stretch'|
  'baseline'`, `justify: 'start'|'center'|'end'|'between'|'around'`, `wrap: false`,
  `inline: false`, `class: ''`.
- **grid options** — `columns: null` (the count at full width; null fills each row with as many
  `min`-wide tracks as fit), `min: '16rem'` (a number is read as pixels), `gap: 4`,
  `align: 'start'|'center'|'end'|'stretch'`, `class: ''`.
- **aspect options** — `ratio: '16 / 9'`, `fit: 'cover'|'contain'|'fill'`, `class: ''`.
- **Behaviour** — the grid reflows intrinsically: each track asks for its share of the row but
  never goes below `min`, so `auto-fit` drops one column at a time as the container narrows. No
  media query is involved, which is why a grid behaves the same in a full-width page, a split
  pane, and a modal — the usual reason a "responsive" grid still breaks inside a narrow panel.
- **Breakpoints** — `breakpoints` (`sm: 480`, `md: 768`, `lg: 1024`, `xl: 1280`),
  `breakpointOf(width)` → `'xs'|'sm'|'md'|'lg'|'xl'`, `matchBreakpoint(name, width)` (the script
  equivalent of a `min-width` query), and `onBreakpoint(handler, {target})` → `{current, destroy}`,
  which fires immediately and then on every crossing. `target` defaults to the window but takes an
  **element**, watched with a `ResizeObserver` — inside a split pane the viewport width says
  nothing about the space actually available. The scale lives in JavaScript rather than as tokens
  because a CSS custom property cannot be used inside a media query.
<!-- /doc -->

<!-- doc:dock -->
### Dock

A stack of collapsible, resizable panes: the docked inspector column of a design tool, and the
detail side of a master–detail screen. Give the root a size of its own (a grid area, `block-size:
100%`, a flex child) when the panes should fill a shell rather than grow with their content.

- **Options** — `orientation: 'vertical'`, `content: null`, `panes: []`, `resizable: true`,
  `collapsible: true`, `lazy: true`, `storageKey: null`.
- **Pane** — `{name, title?, content?, tabs?, active?, size?, min?, grow?, collapsed?,
  collapsible?, side?}`. `content` takes a string, Node, Component, or a factory called on first
  reveal. A pane with `tabs` renders its strip in place of the title; `content` is then ignored.
  `side` (`'start' | 'end'`) only applies when the dock has a `content`.
- **Tab** — `{name, title, content?}`, same content shapes.
- **Methods** — `pane(name)`, `names()`, `add(pane, {index})`, `remove(name)`,
  `collapse(name)`, `expand(name)`, `toggle(name)`, `isCollapsed(name)`, `reveal(name)`,
  `setSize(name, size)`, `getSize(name)`, `activate(pane, tab)`, `getActive(pane)`,
  `state()`, `setState(state)`, `adopt(sheet, options)`, `release(sheet)`.
- **Adopting a Sheet** — `adopt(sheet, {name?, side?, index?, size?, min?, dockAt?})` takes over a
  `Sheet`'s positioning: it becomes a track in the dock rather than an overlay. The dock owns
  where it sits, its size, and its resizing; the sheet keeps its content, header, footer, events,
  and its own `open()`/`close()`. `dockAt` names a breakpoint below which the dock hands the sheet
  back to a free overlay and reclaims the track, re-adopting it above — measured on the **dock's
  own width**, so a dock inside a split pane behaves correctly where a viewport media query would
  not. Because a dock is a flex container by construction it is always a valid host, which is why
  docking needs no arrangement from the application.
- **Ownership** — the dock never owns an adopted sheet: `destroy()` releases them rather than
  destroying them, `remove(name)` on a sheet releases it, and a sheet that destroys itself while
  adopted drops out of the dock cleanly.
- **Events** — `collapse {name}`, `expand {name}`, `resize {name, size}`,
  `tabchange {pane, tab, previous}`, `reveal {name}`.
- **Sizing** — one custom property per pane and one flex rule: a sized pane is
  `flex: 0 0 var(--zx-pane-size)`, a collapsed one falls to `flex: 0 0 auto` with its body hidden,
  and exactly one element grows. With a `content` that is always the content; without one it is the
  pane declaring `grow`, or the last expanded pane. A drag therefore rewrites at most two
  properties, and collapsing a pane feeds the grower rather than redistributing across the stack.
- **Regions** — with `content` the dock is a region rather than a plain stack: panes sit on either
  `side` of the flexible middle. Nesting one dock inside another dock's pane gives a workbench —
  a canvas with an inspector column beside it.
- **`reveal(name)`** — accepts a pane name or a tab name. Expands whichever pane holds it,
  activates the tab when the name is a tab's, and scrolls it into view.
- **Persistence** — `storageKey` remembers sizes, collapsed panes, and active tabs through
  `storage()`, which degrades to memory rather than throwing. `state()`/`setState()` expose the
  same shape for storing it elsewhere; unknown pane names are ignored, so a stored layout survives
  a release that added or removed panes.
- **Keyboard and screen readers** — each pane header is a row, not one big button, so the collapse
  toggle and the tab strip can coexist; the toggle carries `aria-expanded` and `aria-controls`.
  Tabs follow the APG tab pattern with one roving tab stop, Left/Right moving between them. The
  active panel is a Tab stop itself only while nothing inside it is focusable, with the ring
  inside its edge, so its text can be read and scrolled; a panel holding a control is not. A scrolling pane
  body that the browser makes a Tab stop (nothing focusable inside) rings the same way.
  Dividers are focusable `separator`s carrying live `aria-valuenow`/`aria-valuemin`/`aria-valuemax`
  in pixels: Up/Down (or Left/Right when horizontal) resize by 16px, Shift by 64px, and Enter or
  Space collapses the pane before the divider. A divider with nothing to resize is taken out of the
  tab order.
<!-- /doc -->

<!-- doc:tabbox -->
### Tabbox — APG tabs

Four appearances, all square-cornered. `divided` (the default) sets flat blocks on a muted track,
split by hairline dividers, above a bordered panel, with the active block lifted onto the panel
surface. `bracket` outlines folder tabs that fuse into that same panel, the active tab bridging
the seam. `line` underlines the active tab in the text colour across a full-width rule, for page-
and section-level navigation. `segmented` renders a compact framed group with the active tab on
the neutral `--zx-color-bg-current` fill, so the row reads as one control inside a toolbar or card
header. The active tab is where you are, not a pick: every variant gives it the text colour and a
semibold label, and none uses the accent. Tab badges are neutral counts, not accent bubbles.

`divided` and `bracket` draw the panel box themselves; `line` and `segmented` leave the panel bare
for the surrounding layout to frame. The boxed variants read `--zx-tabbox-radius` (default `0px`)
from the component root, so `el.style.setProperty('--zx-tabbox-radius', 'var(--zx-radius-lg)')`
restores rounded corners without forking the stylesheet.

- **Options** — `tabs: [{ name, title, content, icon?, closable?, disabled?, hidden? }]`, `active`,
  `variant: 'divided'|'bracket'|'line'|'segmented'`, `keepAlive: true`, `label` (the tab list's
  accessible name — give one whenever a page has more than one tab list).
- **Methods** — `addTab()`, `removeTab()`, `openTab(name)`, `getActive()`, `setTitle()`,
  `setBadge(name, text|null)`, `enableTab()`/`disableTab()`, `showTab()`/`hideTab()`.
- **Events** — `change {name, previous}` (preventable), `close {name}`.
- **Hidden tabs** — for a part that only some records have: `hidden: true` leaves a tab out until
  `showTab(name)` brings it back to its place, with its badge and content as they were. Hiding the
  active tab activates another through `change`, and preventing that keeps the tab.
- **Behaviour** — a `closable` tab renders a × that closes it on click, and `close` fires for that
  gesture just as it does for Delete. `removeTab()` is the silent programmatic path. Closing the
  active tab activates its neighbour through the usual `change` event, so a `preventDefault()` on
  that change also vetoes the close.
- **Sliding selection** — `line` and `segmented` draw the selected underline or pill once, on the
  tab list (`::before`, from `--zx-tabbox-indicator-start` and `-size`), and slide it on
  `--zx-dur-slow` with `--zx-ease-enter` when the selection changes; a resize, a title, a badge, or a
  tab added or removed moves it without sliding. Under forced colours the selected tab draws its own
  selection. `divided` and `bracket` are unchanged.
- **Keyboard** — ArrowLeft/Right and Home/End move focus, Enter/Space activate, Delete closes a
  closable tab. The × is a plain glyph rather than a nested button (buttons cannot nest), so
  keyboard and screen-reader users close through Delete; focus lands on the neighbouring tab.
- **Panel focus** — a panel holding a control is not a Tab stop itself, so Tab from the tab list
  reaches the control. A panel with nothing focusable inside is a Tab stop (`tabindex="0"`), drawn
  with the ring inside its edge, so its text can be read and scrolled from the keyboard. This is
  settled whenever a panel is shown and again as Tab leaves the tab list, so content that changes
  inside a panel is taken into account. Controls inside a custom element's shadow root are not
  seen, so a panel whose only controls sit there stays a Tab stop as well.
<!-- /doc -->

<!-- doc:stepper -->
### Stepper

Linear progress through a multi-step flow: a numbered `<ol>` where each step is upcoming, active,
complete, or errored. It promotes the markup the checkout and record wizards used to hand-roll.
Advancing past a step marks it complete automatically, and only steps the `clickable` policy allows
are rendered as real buttons — the rest are not focusable at all. A horizontal rail fills the width
it is given: the labels keep their own width and the connectors stretch to take the slack, wrapping
onto more lines only when the container is too narrow to hold them. A wrapped row ends at its last
step: no connector runs on from it to the container's edge. The component marks that step with
`data-row-end` as the layout changes.

- **Options** — `steps: [{name, title, description?, optional?, disabled?}]`, `active` (defaults to
  the first enabled step), `orientation: 'horizontal'|'vertical'`, `clickable:
  'completed'|'all'|false` (default `'completed'`, so users can go back but not skip ahead),
  `showNumbers: true`, `counter: false` (adds a "Step 2 of 4" line), `compact: false`.
- **Little room** — `compact: 'auto'` shows the markers alone, on one row under the active step's title
  and "Step 2 of 4", while the steps do not fit side by side in the container, and opens again as soon
  as they do; `'always'` keeps that form, `false` wraps. Horizontal rails only. The titles stay the
  names of the steps for assistive technology and are the tooltips of the markers; the root carries
  `data-compact`. Use `'auto'` for any wizard that is also used on a phone.
- **Methods** — `setSteps()`, `goTo(name)`, `next()`, `previous()`, `getActive()`, `getIndex()`,
  `complete(name)`/`uncomplete(name)`, `setError(name, boolean)`, `setDisabled(name, boolean)`,
  `getState()` → `{active, index, completed, errored}`, `destroy()`.
- **Events** — `change {name, previous, index}`, **preventable** with `event.preventDefault()` so a
  step can refuse to be left until its form validates.
- **Semantics** — the active step carries `aria-current="step"`; every step carries
  `data-state="upcoming"|"active"|"complete"|"error"`, and complete and errored steps swap the
  number for a `check` or `warning` glyph.
<!-- /doc -->

<!-- doc:breadcrumb -->
### Breadcrumb

The trail above a hierarchy view. It pairs directly with `Finder` and `TreeView`: feed
`getNodes()` from a Finder's `change` event into `setItems()` and the two stay in step. When
`maxVisible` is exceeded the middle collapses behind an ellipsis `MenuButton`, always keeping the
first and last items.

- **Options** — `items: [{name, label, icon?, href?}]`, `maxVisible: 0` (0 shows all),
  `separator: 'chevron'|'slash'`, `rootIcon: null`.
- **Methods** — `setItems()`, `getItems()`, `push(item)`, `pop()`, `truncateTo(name)`, `destroy()`.
- **Events** — `select {name, item, index}` **preventable**, including overflow items. An item
  with an `href` renders as a real `<a>` in the trail or overflow, and its
  default is left alone, so ordinary navigation and middle-click still work; without one it renders
  as a `<button>` and only the event fires.
- **Semantics** — `<nav aria-label="Breadcrumb"><ol>`; the last item is plain text carrying
  `aria-current="page"` and is deliberately not interactive; separators are `aria-hidden`.
<!-- /doc -->

<!-- doc:list-toolbar -->
### ListToolbar — the bar above a record view

Every list carries the same four questions — what am I searching for, which records, which
columns, in what shape. The parts have always existed (`Search`, `SortControl`, `badge()`,
`button()`); this is the composition, so that every consumer stops assembling it differently and
forgetting the same thing.

- **Options** — `search: {placeholder?, value?, debounce?, clearable?}|false`, `count`,
  `countText`, `views: Array<string|{id, label?, icon?}>` (string presets `auto|table|list|cards|gallery|board`),
  `view`, `tools: [{id, label?, icon?, badge?, badgeKind?, pressed?, disabled?, onclick?}]`,
  `label`, `msg`.
- **Methods** — `setCount()`, `setBadge()`, `setPressed()`, `setToolDisabled()`, `setTools()`,
  `getTool()`, `getToolsElement()`, `addTool()`, `setView()`, `getView()`, `getSearch()`,
  `setSearch()`, `focusSearch()`, `bind()`, `unbind()`.
- **Events** — `search {value}`, `viewchange {view, previous}`, `action {id, pressed, tool}`.

Three properties are the reason to use this rather than assemble your own:

- **A tool's badge is part of its accessible name**, not a second thing beside it — a tool
  showing `2` announces as "Filters (2)". Once filters live behind a panel, a list can show four
  rows out of twenty with nothing on screen saying why, and the badge is what prevents that.
- **The count line is a live region**, and `setCount(null)` clears it. The previous number
  describes the previous filters; a stale count during a load is worse than none.
- **Tool buttons meet the 44 px target** at any spacing.

The current view and a pressed tool take the neutral `--zx-color-bg-current` fill — a mode the
list is in, not a pick — never the accent tint.

`bind(view)` is optional sugar for a `TableView`, `CardView`, or `KanbanView`: it feature-detects
rather than importing them, adopts the view's shape, and mounts the view's field chooser into the
tools slot through the view's public `mountFieldControls()` — for a default `TableView` that is its
Table's column chooser. `unbind()` hands it back to the view, and a view destroyed first takes it
with it. A chooser already mounted here with `fieldControls: {target: toolbar.getToolsElement()}`
is left where it is. The toolbar is fully functional without `bind()`.
<!-- /doc -->

<!-- doc:view-settings -->
### ViewSettings — the content of a view-settings drawer

Which fields a record view shows and in what order, which hidden field to bring back, what the
records are grouped by, and which fields a board uses for columns and swim lanes. It is content,
not a container: put it in a `Sheet`, a `Dropdown`, or a settings page.

- **Options** — `fields: ViewSettingsField[]` (a `ViewField` plus `type`, `groupable`, `locked`),
  `fieldOrder`, `hiddenFields`, `groupBy`, `grouping: boolean|{fields?}`,
  `board: {columnBy, swimlaneBy, showEmptyColumns?, fields?}|false` (`fields` restricts the
  Columns and Swim lanes choices; default: the Group by fields), `sections` (order and presence of
  `'fields'|'grouping'|'board'`), `types: Record<type, {icon?, label?}>`, `searchThreshold` (8),
  `headingLevel` (3), `label`, `msg`.
- **Methods** — `getState()`, `setState(partial, {silent})`, `setFields()`, `getFields()`,
  `showField()`, `hideField()`, `moveField(id, index)`, `bind(view, {board?})`, `unbind()`,
  `focus()`, `destroy()`.
- **Events** — `change {state, reason: 'order'|'visibility'|'group'|'board'}`,
  `fieldorderchange {order}`, `fieldvisibilitychange {visible, hidden}`, `groupchange {field}`,
  `boardchange {board}`.
- **State** — `{fieldOrder, hiddenFields, groupBy, board}`: JSON-safe, ready to persist.

The shown fields are listed in order, each with a drag handle, its type glyph, and a hide button;
the hidden ones follow with an explicit **Add** button, which puts the field at the end of the
shown list. Above `searchThreshold` fields a search narrows the hidden list (label, id, and type
name, ignoring case and accents) and Enter adds the first match. A `locked` field — the record
title — has neither handle nor hide button and keeps its place while the others move around it.
`locked` governs only what the panel offers: a bound view has no such notion, so a locked field the
view hides itself appears under Hidden with Add like any other. The last shown field cannot be
hidden.

Rows reorder by pointer (mouse, touch, and pen share one path: drag the handle, an insertion line
shows where it lands, Escape cancels; near the top or bottom edge of the nearest scroll container,
the container scrolls) and by keyboard on the focused handle: ArrowUp/ArrowDown
move one step, Home/End to the ends, Space or Enter picks the row up and drops it, Escape returns
it. Every move is announced in a polite live region ("Owner moved to position 3 of 6"). A redraw
from outside — `setState()`, `setFields()`, a bound view's change — cancels a pick-up or drag in
progress (announced) and keeps focus on the same field's control.

The type glyph comes from a built-in map that `types` extends: text, number (int, float,
percent), money, date, datetime, time, boolean, select (enum), status, priority, entity, tags,
url, email, image, file, rating. The type name is the glyph's `title` and visually hidden text,
so it is seen and heard. Grouping and the board offer fields with `groupable !== false` and a
discrete type (text, select, status, priority, boolean, entity), or `groupable: true`;
`grouping.fields` restricts the Group by choices.

`bind(view)` connects a `TableView`, `CardView`, or `KanbanView`: it reads the view's fields and
state, pushes order and visibility through `setFieldOrder()`/`setFieldVisible()`, and follows the
view's own `statechange`; `unbind()` releases the view. A panel given its own `fields` lists
those and no others (the title a card draws is not a column to offer); given none, it lists every
field the view has. The view's labels and types win over the panel's descriptors, which add only
`locked`, `groupable`, and a type where the view has just the `'text'` default. While bound the view owns the field list: call the view's `setFields()` — the
panel's own `setFields()` is not pushed and lasts until the view's next change. Grouping and board
changes are only emitted — the host applies them.
<!-- /doc -->

<!-- doc:pagination -->
### Pagination

The pager for a server-backed list. It owns no data: `getState()` and every `change` hand back
the `page`, `pageSize`, and zero-based `offset = (page - 1) * pageSize` a query needs. `page` is
1-based and always clamped into `[1, pages]`; a `total` of 0 is treated as one empty page rather
than zero pages.

**Fitting the page.** `pageSize: 'auto'` (and `'auto'` among `pageSizes`, shown as "Auto (14)")
shows as many rows as fit `viewport`, the element the rows scroll in, below its sticky `thead`. It
measures again whenever the viewport or its content changes size — a window, a drawer, the row height,
a table stacking into cards — and keeps the page's first row on the new page. A Zx Table is
measured by its first body row, anything else by `--zx-row-height`; `rowHeight`, `perRow` (a card
grid's columns) and `reserve` take numbers or functions of the viewport for other content. Call
`refit()` after swapping what the viewport shows.

**Auto-load.** `autoLoad: true` turns paging into infinite scroll: the next page loads by itself
when the end of the viewport (or, without one, the pager) comes within `autoLoadMargin` pixels —
half the viewport by default. `showAutoLoad: true` adds an Auto-load switch, so the reader chooses;
switching between paging and appending returns to page 1. Load more stays as the keyboard's way on.
Disable the pager while a page is in flight and enable it when the rows land; auto-load waits:

```js
const pager = new Pagination(footer, { pageSize: 'auto', pageSizes: ['auto', 25, 50], viewport: list, showAutoLoad: true });
pager.on('change', async ({ detail }) => {
  pager.disable();
  // Appending adds one page; paging shows one; restarting an appending list shows all loaded so far.
  const from = detail.append || detail.mode === 'pages' ? detail.offset : 0;
  const rows = await fetchRows(from, detail.offset + detail.pageSize - from);
  if (detail.append) table.addData(rows); else table.setData(rows);
  pager.enable();
});
```

- **Options** — `page: 1`, `pageSize: 25` (or `'auto'`), `total: 0`, `pageSizes: [25, 50, 100]`
  (may include `'auto'`), `siblings: 1`, `boundaries: 1`, `showPageSize: true`, `showSummary: true`
  (renders "26–50 of 312"), `controls: null` (nodes or components of the application, placed after the
  page size and Auto-load), `mode: 'pages'|'loadmore'`, `autoLoad: false`, `showAutoLoad: false`,
  `viewport: null` (element, selector, or function), `rowHeight`, `perRow: 1`, `reserve`,
  `minPageSize: 5`, `maxPageSize: 200`, `autoLoadMargin: null`, `disabled: false`.
- **Methods** — `setPage(n)`, `setTotal(n)`, `setPageSize(n|'auto')`, `setState({page, pageSize,
  total}, {silent})`, `setAutoLoad(on, {silent})`, `setControls(nodes|null)` (they stay the
  application's: the pager neither disables nor destroys them), `refit()`, `getState()` → `{page, pageSize,
  total, pages, offset, auto, autoLoad, mode}`, `enable()`/`disable()`, `destroy()`.
- **Events** — `change {page, pageSize, offset, total, pages, auto, autoLoad, mode, reason,
  append}`, where `reason` is `page`, `pageSize`, `fit`, `more`, `scroll`, `mode`, or `state`, and
  `append` means "add rows `offset … offset + pageSize` after the shown ones" (otherwise show rows
  `offset …` while paging, `0 … page × pageSize` while appending). `autoload {autoLoad}` when the
  switch flips.
- **Also exported** — `paginationRange({page, pages, siblings, boundaries})` → `Array<number|'…'>`,
  the pure page-window calculation, and `fitPageSize({available, rowHeight, perRow, reserve, min,
  max})` → the fitted size (0 when nothing can be measured), both usable on their own.
- **Semantics** — `<nav aria-label="Pagination">`; the current page carries `aria-current="page"`;
  previous/next are labelled icon buttons that go `disabled` at the ends; the ellipses are
  `aria-hidden` spans, not buttons.
- **Appearance** — the summary and the page-size select sit together at the start of the bar,
  the pager alone at the end; the current page is the neutral `--zx-color-bg-current` fill with a
  semibold figure: where you are, not a call to action.
<!-- /doc -->

<!-- doc:navigation-bar -->
### NavigationBar

Application navigation bar: brand, items, and right-aligned actions. Items overflow into a "More"
menu on narrow widths.

- **Options** — `title`, `items: [{ name, title, badge? }]`, `active`, `actions: []`,
  `overflow: true`, `overflowBelow: '44rem'`, `minVisible: 0`.
- **Methods** — `setTitle()`, `setItems()`, `setActive()`, `setBadge()`, `setActions()`.
- **Events** — `change {name}`.
- **Panels** — items that all carry `content` (a Node, a Component, or a factory called on first
  selection) make the items an APG tab list with a panel each: ArrowLeft/Right and Home/End move
  focus, Enter/Space select. The active panel is a Tab stop itself only while nothing inside it is
  focusable, with the ring inside its edge, so its text can be read and scrolled; a panel holding a
  control is not, and Tab reaches its first control after the bar's own actions.

**Overflow is a default, not a law.** Collapsing every item behind "More" is right for a top app
bar and wrong for a phone bottom bar, where the navigation is the point. `overflow: false` keeps
every item at every width; `overflowBelow` moves the threshold; `minVisible: n` pins the first `n`
items and overflows the rest. At the default the collapse is a container query with no observer
installed; any other threshold installs a `ResizeObserver`, which is the cost of asking for one.

The current item is the neutral `--zx-color-bg-current` fill with the text colour and a semibold
label; item badges are neutral counts. Only the brand mark keeps the accent.
<!-- /doc -->

<!-- doc:app-sidebar -->
### AppSidebar — application navigation in every presentation

One route-agnostic application-navigation owner with an expanded vertical tree, a minimized
vertical rail, and horizontal rail layouts. It mounts exactly one presentation at a time while
preserving active and expanded branch state. Only the expanded vertical state reveals descendants
inline; every rail state opens descendants toward the workspace in anchored flyouts.

- **Options** — `items`, `active`, `expanded`, `collapsed`, `collapsible` (`false` removes the
  minimise and expand buttons), `orientation: 'vertical'|'horizontal'`,
  `side: 'left'|'right'|'top'|'bottom'`, `layout: 'tree'|'modules'`, `module`, `moduleBar`
  (`{appearance, labels: 'auto'|'beside'|'below'|'hidden', allModules, label}` for the module
  strip), `label`,
  `header`, `footer`, `railHeader`, `railFooter`, `openDelay: 80`, `closeDelay: 160`,
  `moreLabel` (by default the `appSidebar.more` message), `droppable(item, event)` (see **Drop
  targets**), and `renderIcon(item, context)`. Icon values may also be names,
  nodes, components, or factories.
- **Items** — `{id, label, icon?, badge?, href?, target?, invoke?(event), value?, children?,
  disabled?, keywords?}` plus the flags below. `invoke` is called with the event that chose the item:
  the click, or the one given to `activate()`. `keywords` (a string or an array) find an item by
  words its label does not say — in the navigation search, where a folder's words find what it holds,
  in the filter of the "All modules" catalogue, and in `appNavLauncherItems()` — and are never shown.
- **Folders that are destinations** — a parent with `children` only opens and closes them, whatever
  its `href`. With `destination: true` it also goes somewhere, by its `href` or by `select` and
  `invoke()`, as an item without children does. Its row goes and does not open the folder; a button
  at the end of the row, in place of the chevron, opens and closes it, and is a Tab stop after the
  row. → opens the folder, ← closes it, from either. The row takes `aria-current` when `active` is
  the folder. In a minimized flyout the folder is the first row, above a rule; in the navigation
  search a click or Enter goes to it and the twisty or → ← open it; `activate(id)` accepts it, and in
  a Launcher it is the first entry of its own page. The flag says nothing on a section, or on a
  module of the strip, whose tile shows its panel or menu.
- **Drop targets** — `droppable: (item, event) => boolean` says which rows of the expanded menu take
  what is dragged over them, and `itemdrop {item, id, event}` hands over the drop, `event` being the
  native one: `droppable: (item, event) => item.id in folders &&
  event.dataTransfer.types.includes('application/x-record')`. Destinations and folders can be
  targets; section headings and disabled rows cannot. The one row that would take the drop is marked
  (`data-state="dropping"`). A drag that rests on a closed folder or section opens it when the folder
  or anything inside would take the drop. `droppable` is asked several times a second, so keep it
  quick; it may set `event.dataTransfer.dropEffect`. Until the drop a browser shows a page only the
  *types* of what is dragged, never the data: name the kind of record in a type of your own. The
  sidebar moves nothing itself. Dragging works with a pointer only, so it must not be the only way:
  offer the same as a command, such as "Move to…" among the row's or the record's actions.
- **Rows that toggle** — `pressed: true|false` on an item without an `href` makes its row a toggle, a
  filter for example: `aria-pressed`, and the `--zx-color-bg-selected` fill while it is on, whatever
  `active` says, on as many rows as say so — in the tree, the rail and the flyouts. Choosing the row
  fires `select` and changes nothing by itself; `setPressed(id, pressed)` changes one row in place,
  and `null` makes it a plain row again. Links, plain folders, sections and modules do not read it.
- **Agents** — an item's `agent` (AgentAvatar options, or `true`) draws the destination as an
  agent: an `AgentAvatar` in place of its icon, in the tree, on the rail and in flyouts, sized by
  the icon slot, `name` defaulting to the label. It is drawn at rest and flat, at the small level of
  detail whatever the slot measures — the activity is the face and the dot, never motion — and the activity's word joins the control's accessible name, with the
  count when there is one ("Ledger, Needs you (1)"). Redraw with `setItems()` when it changes.
- **Row actions** — `actions` on a destination lists its commands: `{icon, label, onSelect(item),
  disabled?, danger?}` descriptors or nodes, laid out as TreeView's `rowActions` (two at most, the
  rest in a "More actions" menu). They rest out of sight over the end of the row, which keeps room
  for them, and show while the row is pointed at, holds focus, is the current page or has its menu
  open — always on a touch screen, under a contrast preference and in forced colours. Each is named
  after its action and the destination ("Rename: Customers"). Only the actions of the destination
  holding focus are Tab stops, right after it; a right-click or Shift+F10 on the destination lists
  them all. The expanded tree and the modules layout's panel draw them; minimized flyouts show the
  destinations only.
- **Sections** — an item with `section: true` is a quiet heading over its `children`, which stay
  at its own level: never indented or selected, and it needs no `id`.
  `actions` (a node) adds trailing controls such as an add button. Sections replace stacking
  several sidebars: one `<nav>`, one keyboard sequence, one rail. On a rail a section becomes a
  rule; in a flyout, a caption.
- **Sections that fold** — `collapsible: true` on a section with children makes its heading a
  button (`aria-expanded`) that opens and closes its rows, the label followed by a chevron;
  `collapsed: true` starts it closed. The search button and `actions` stay beside the heading and
  work while it is closed. The heading joins the arrow-key sequence: Right opens it, or moves into
  its rows; Left closes it; Enter and Space toggle. A closed section over the active destination
  shows its label in the full text colour (underlined in forced colours). The sidebar keeps the
  state by section id — give the section an `id`; one written without is
  `section:<index>:<label>`, or `section:<parent id>/<index>:<label>` under an item — across
  `setItems()`: `toggleSection(id, {silent})`,
  `setCollapsedSections(ids, {silent})` and `getCollapsedSections()` drive it,
  `sectionchange {item, id, collapsed, ids}` reports it with every closed id, and `reveal(id)`
  opens the sections above an item; `setActive()` opens none. To remember the state, store the
  ids and pass `collapsed` back. Rails, flyouts and the navigation search always show the rows, and a
  section that heads modules on the strip never folds; a section without the flag is a plain
  heading, never focused.
- **Search** — `search: true` (or `{label, placeholder}`) on a section puts a search button in its
  heading, before its `actions`, named "Search <section>". It opens a dialog titled after the
  section: a search field over a tree of the section's children, each entry with its menu icon and
  count, the current destination selected, each level stepping in by less as the dialog narrows
  (TreeView's `indent: 'auto'`). A tree of up to 40 entries opens whole; a larger one
  opens as the menu is, down to the current destination. Typing filters the tree to the
  destinations every word matches — in their label or a folder above, ignoring case and
  diacritics — with those folders open, the matches marked and the count announced. ↓ moves from
  the field into the tree; Enter in the field goes to the first destination that is shown — the
  first match while a query is typed; one inside a closed folder is not shown; a click or Enter
  goes to a destination and opens or closes a plain folder; typing on a row returns to the field; Esc
  closes. Clearing the field brings the
  tree back as it was browsed, the folders that were closed still closed.
  `openSearch(id?)` opens the same dialog over a section or folder, or over the whole navigation
  (in the modules layout, the modules as folders) — from an application's own button or key, the
  minimized rail included; the sidebar binds no shortcut. Choosing a destination closes the dialog,
  runs `activate(id)` — the menu's own click path: the cancelable `select`, then the link (a
  `target` other than `_self` through `window.open`) or `invoke()` — and `reveal(id)`, which opens
  the folders and closed sections above it, scrolls it into view and reports `branchchange` and
  `sectionchange`. Focus goes back to the
  search button; neither method changes `active`. Give the section an `id` so the application can
  address it.
- **Modules layout** — `layout: 'modules'` reads the top level as modules (`ModuleItem`s: `tone` or
  `color`, `badge`, `pinned`, `group`) and draws them as a `ModuleBar` strip beside a panel with one
  module's menu. A module with `children`, `header` (a node above its menu, such as its primary
  action), or `content` (a node below it, such as a tree or a history) is a panel module — its
  `footer`, a node, then stays at the bottom of the panel, above the sidebar's own, while the menu
  scrolls; a `footer` alone makes no panel. Choosing its tile shows its panel and fires a cancelable
  `modulechange`; any other module is a destination and fires `select`. The panel starts on `module`,
  else the module holding `active`, and follows `setActive()` into another module. While the active
  route is a destination there is no panel: the strip stands alone, the destination's tile takes the
  current fill, and `getModule()` is null. Choosing a panel module, `setModule()` or `reveal()` brings
  it back. A `section` at the top level heads its modules on the strip, and its `search: true` (or
  `{label, placeholder}`) puts a button into that heading, while the strip prints the names, that
  opens the navigation search over those modules and their menus.
- **Presentations** — the modules layout shows `'expanded'` (both menus: the strip names its
  modules beside their tiles, and the side menu shows), `'compact'` (the module menu collapsed to
  icons beside the side menu), or `'collapsed'` (the icon strip alone; every module's menu opens as
  a flyout beside its tile). A small three-way switch at the foot of the strip, above
  `railFooter`, chooses between them: an APG radio group ("Navigation layout") of one pictogram per
  presentation, in a row while the modules are named and a column on the icon strip; arrow keys
  move and choose, Home and End jump. `presentationSwitch: false` leaves it out when the choice
  lives in a menu instead: `presentationChoice({label})` returns the same choice as a menu
  `choice` entry (`account.setItems([sidebar.presentationChoice(), …])`; rebuild it after
  `presentationchange`), and `presentationGlyph(name)` is its pictogram. `presentations` (default all three) decides which it offers;
  `presentation` sets the first one; `getPresentation()`, `setPresentation()`, and
  `togglePresentation()` (the next one, wrapping — Mod+B in an application) drive it, and
  `presentationchange {presentation, previous}` reports it. `moduleBar.labels: 'hidden'` never
  names the modules. `railHeader`/`railFooter` are the strip's head and foot in every
  presentation. The arrow toward the panel moves from a tile into its menu, and Left Arrow on a
  top-level row of the menu returns to the tile.
- **Methods** — `setItems()`, `getItems()`, `setActive()`, `setBadge(id, badge)`, `setPressed(id,
  pressed)`, `setExpanded()`, `getExpanded()`, `toggleBranch()`, `toggleSection(id, {silent})`,
  `setCollapsedSections(ids, {silent})`, `getCollapsedSections()`, `expand()`, `collapse()`,
  `setCollapsed()`, `isCollapsed()`, `setModule(id, {silent})`, `getModule()`,
  `setModuleLabels(labels)`, `getPresentation()`, `setPresentation(presentation, {silent})`,
  `togglePresentation()`, `presentationChoice({label})`, `setLayout({orientation, side})`,
  `openFlyout(id, {focus})`, `closeFlyout()`, `closeAllFlyouts()`, `isFlyoutOpen()`,
  `openSearch(id?)`, `activate(id, {event})` (returns whether it ran unprevented), `reveal(id, {focus,
  silent})`, `focus()`, `destroy()`. `getItems()` returns copies of the normalized tree; a leaf
  carries no `children` property.
- **Events** — cancelable `select {item, id, value, href, event}`,
  `branchchange {item, id, expanded, ids}`, `sectionchange {item, id, collapsed, ids}`,
  `collapsechange {collapsed}`,
  `flyoutchange {item, id, open}`, `itemdrop {item, id, event}`, cancelable
  `modulechange {item, id, previous}`, and
  `presentationchange {presentation, previous}`.
- **Presentation state** — horizontal navigation is always effectively minimized and never exposes
  an expand control. Switching layouts does not erase the saved vertical collapsed preference or
  expanded branch IDs. `AppSidebar` is the one component that owns an application's navigation
  tree; use `collapsed: true` or `orientation: 'horizontal'` for its rail presentations, and
  `layout: 'modules'` for the module strip it composes from `ModuleBar`.
- **Current state** — the current page is neutral: the `--zx-color-bg-current` fill, the full
  text colour and a semibold label, in the tree, the rail and every flyout; hover is a lighter
  step of the same overlay. A closed branch (or a rail item) over the active route takes the
  semibold label or the text colour, never the accent. Nothing is docked to an edge.
- **Pointer and focus** — hover or focus reveals rail descendants without stealing focus. Click,
  Enter, Space, and the arrow toward the workspace also open a flyout; Escape, outside activation,
  or selection closes it. Choosing a destination in a flyout returns focus to its tile, unless a
  `select` listener has moved focus already. Expanded navigation supports arrows plus Home/End across visible rows.
- **Refreshing** — `setItems()` may come at any time, for new counts as for new folders: focus stays on
  the control it was on, in the flyout it was in, and nothing is reported as opened or closed. When
  that control is gone, focus goes to the one in its place. Focus elsewhere on the page is never moved.
- **Semantics** — persistent navigation uses `<nav>` and nested lists with native links and
  disclosure buttons, not menu or menubar roles. The `<nav>` is the only landmark: a root the
  sidebar creates is a plain `<div>`, and a caller's own root keeps its element and attributes.
  Icon-only destinations retain an accessible name
  and Tooltip. A parent with children is disclosure-only unless it says `destination: true`,
  which gives it two controls: the destination, and a button named "<folder> sub-navigation" that
  carries `aria-expanded`. Malformed and executable URL schemes are stripped; an item with no remaining
  link or callback is disabled in every presentation.
<!-- /doc -->

<!-- doc:module-bar -->
### ModuleBar — the module level of an application

One colour-coded tile per module, in a vertical strip or a horizontal bar: the level above an
application's menus. Use it on its own — the classic module bar in an application header, beside
a tree-layout `AppSidebar` — or through `AppSidebar`'s `layout: 'modules'`, which composes it.

```js
import { ModuleBar } from '/assets/zx.esm.js';

const bar = new ModuleBar(null, {
  items: [
    { id: 'mail', label: 'Mail', icon: 'envelope', tone: 'blue', badge: 7, children: [
      { id: 'inbox', label: 'Inbox', href: '#inbox' }, { id: 'sent', label: 'Sent', href: '#sent' }
    ] },
    { id: 'billing', label: 'Billing', icon: 'file-invoice', color: '#535494', href: '#billing' }
  ],
  active: 'inbox',
  onselect: (event) => { event.preventDefault(); route(event.detail.id); }
});
bar.setBadge('mail', 8);
```

- **Items** (`ModuleItem`) — the `AppNavItem` shape plus `tone` (a categorical tone that follows the
  theme) or `color` (any CSS colour; it wins), `pinned: true|number` (when any module is pinned,
  unpinned ones are under "All modules" only), `group` (the catalogue heading), and `description`.
  Children are the module's menu; a folder in it may be a `destination`, and a row of it may be
  `pressed`, as in AppSidebar. `keywords` find a module in the catalogue's filter. A `section` at the
  top level heads its modules: a caption over them while names are printed beside the tiles, a short
  rule between groups on an icon strip or bar, and their group in the catalogue. Its `search: true`
  (or `{label}`) puts a search button into the printed caption, a Tab stop of its own: `AppSidebar`
  opens its navigation search with it, and a bar on its own fires `search` and leaves the rest to the
  application. `agent` (AgentAvatar options, or `true`) draws the module as an agent: its
  `AgentAvatar` at the size of the tile in place of the tile, whatever the `appearance`, at rest, with
  the activity's word in the tile's accessible name ("Ledger, Needs you (2)"); `tone` and `color` then
  do not apply.
- **Options** — `items`, `active` (a module or anything in a module's menu),
  `orientation: 'vertical'|'horizontal'`, `side`, `appearance: 'tint'|'solid'|'plain'` (the glyph
  on a tint of the module colour; the solid identity tile; monochrome glyphs),
  `labels: 'hidden'|'below'|'beside'` (names under the tiles of a vertical strip, or beside them —
  a navigation column of its own, a row per module with its count at the end),
  `menus: 'flyout'|'none'`, `expanded`, `controls`, `allModules: 'auto'|'always'|'never'`,
  `header`, `footer`, `label` (default "Modules"), `openDelay`, `closeDelay`, `renderIcon`.
- **Menus** — with `menus: 'flyout'` a module's children open beside its tile on hover, focus,
  click, or the arrow toward the workspace, exactly like a rail. With `menus: 'none'` an adjacent
  panel the application owns shows them: every module then fires `select`, `setExpanded(id)`
  names the module the panel shows, and each tile with a menu reports `aria-expanded` and
  `aria-controls` the `controls` id.
- **Overflow** — modules that do not fit move behind the "All modules" button; the current module
  (and the expanded one) always stays. The catalogue lists every module as a labelled tile,
  grouped by `group`, with a filter field past twelve modules. `partitionModules(items, capacity,
  keep, reserve)` is the pure function deciding what shows; `reserve` keeps the button's slot for
  `allModules: 'always'`.
- **Methods** — `setItems()`, `getItems()`, `setActive()`, `setBadge(id, badge)` (in place, on the
  tile, in its menu, and in the catalogue), `setPressed(id, pressed)` (a row in a menu),
  `setExpanded(id)`, `setLabels(labels)` (how a column
  expands to names and collapses to icons), `setLayout({orientation, side})`,
  `openFlyout()`, `closeFlyout()`, `closeAllFlyouts()`, `isFlyoutOpen()`, `openAllModules()`,
  `closeAllModules()`, `isAllModulesOpen()`, `focus()`, `destroy()`.
- **Events** — cancelable `select {item, id, value, href, event}`, `flyoutchange {item, id, open}`,
  `overflowchange {visible, overflow}`, `allmodules {open}`, and `search {item, id}` (the search
  button of a heading).
- **Keyboard** — the bar is one Tab stop, on the current module. Arrow keys along the bar move
  between tiles and wrap; Home and End go to the first and last control; typing jumps to the next
  module whose name starts with the letters typed; the arrow toward the workspace opens a menu and
  moves into it; Escape, or the arrow back toward the strip, closes a menu onto its tile; Escape
  closes the catalogue onto its button, and so does tabbing out of it. In the catalogue, arrows
  move across the grid, typing goes to the filter field (past twelve modules), and Enter chooses.
- **Refreshing** — `setItems()`, `setLayout()` and `setLabels()` keep focus where it was, as in
  AppSidebar. A reader in the catalogue stays in it, with their query.
- **Semantics** — a `<nav>` of native links and buttons, never a menu or menubar. The module that
  is or holds the current page carries `aria-current` (`page` or `true`); an icon-only tile's
  accessible name is its label, with its count ("Mail (7)"), and it has a tooltip. Current is
  the neutral `--zx-color-bg-current` fill behind the tile, never the accent or an edge bar.
- **Geometry** — a target is one control plus a space step, a tile one control less one, so
  `--zx-control-height` resizes the bar; a coarse pointer keeps a 40px target.
<!-- /doc -->

### Agents — the conversation model

The agent components draw a conversation with one or more AI agents from **plain JSON**: no
functions and no DOM nodes in the data, so an agent can produce it, an application can store and
replay it, and a component can render it. Three rules hold for every agent component:

1. **The application owns transport and state.** No agent component fetches anything. The
   application feeds them (`upsert`, `patch`, `appendText`) and acts on the intents they emit
   (`send`, `stop`, `approve`, `regenerate`, …).
2. **Model text is data.** Every string an agent wrote reaches the page as text. Inside a text run
   the whole grammar is `**bold**`, `` `code` `` and `[n]` citations (a backslash makes a marker
   literal); there are no links, no HTML, and no images in answer text.
3. **Consequence comes from the application.** Whether an action needs a confirmation — and which
   — is decided by the application from the tool the action triggers, never taken from model
   output.

A thread is a list of items, each `{id, type, at?, author?, …}`, where `author` is a key into
the thread's `authors` (`{name, kind: 'person'|'agent'|'model', initials?, tone?, activity?, via?}`):

```json
[
  {"id": "ask", "type": "user", "text": "Reconcile September and draft reminders.", "files": [{"name": "Policy.pdf", "size": 188416}]},
  {"id": "note", "type": "text", "author": "finance", "text": "I’ll check the bank feed first."},
  {"id": "work", "type": "trace", "author": "finance", "steps": [
    {"id": "q", "kind": "query", "label": "Queried invoices", "count": "42 rows", "ms": 800, "tool": "invoices.search", "args": "{\"month\": \"2026-09\"}", "result": "42 invoices"}
  ]},
  {"id": "a1", "type": "answer", "author": "finance", "blocks": [
    {"type": "p", "text": "Three invoices are more than **14 days** late [1]."},
    {"type": "figures", "rows": [["Late", "3 invoices", "€19,375.50"]]}
  ], "sources": [{"id": "inv", "title": "Invoices · September", "kind": "call", "call": "q"}]},
  {"id": "ok", "type": "approval", "author": "finance", "title": "Send 3 reminder emails?", "status": "pending"},
  {"id": "n1", "type": "notice", "text": "The bank feed timed out; retried once.", "tone": "warning"}
]
```

- **Blocks** — `p`, `quote`, `heading` (`level: 2|3`), `list` (`ordered`), `code` (`language`),
  `table` (`columns`, `rows`, `align`), `figures` (`rows` of `[label, detail, value]` or
  `{label, detail?, value, call?}`), `callout` (`tone`, `title`), `artifact` (`id`, `title`,
  `kind: 'document'|'code'`, `versions`).
- **Steps** — `{id, kind: 'search'|'read'|'query'|'write'|'run'|'call'|'handoff'|'think', label,
  status, doing?, detail?, ms?, count?, sources?, tool?, args?, result?, error?, retryOf?, actor?,
  to?, at?}`. A retry names the step it repeats with `retryOf`; a hand-off names `actor` and `to`.
- **States** — runs and steps are `queued`, `running`, `waiting`, `paused`, `done`, `failed`,
  `stopped`, or `skipped`; an agent's activity is `idle`, `thinking`, `working`, `needs-you`,
  `blocked`, or `offline`. Each is always drawn as a glyph and a word, never by colour or motion
  alone.

<!-- doc:block-view -->
### BlockView — `new BlockView(target, options)` / `renderBlocks(blocks, options)`

An answer an agent wrote, drawn block by block as semantic elements inside `.zx-prose`, and
written to as it streams. Finished blocks are never redrawn: `append()` and `appendText()` touch
only the last block, so a reader's selection or focus in an earlier paragraph survives the rest of
the answer arriving.

- **Options** — `blocks: []`, `headingLevel: 3` (the element level of a level-2 `heading` block;
  set it one below the heading that names the answer), `size: 'sm'|'md'` (interface or reading
  size), `streaming: false`, `sources: null` (names the citation buttons by title), `msg`.
- **Methods** — `setBlocks(blocks, {streaming?})`, `append(block)`, `appendText(text)` (continues
  the last paragraph, or opens one; a blank line in the text starts a new paragraph; a marker split
  across two chunks resolves when its close arrives), `end()`, `stop()` (adds "Stopped here."),
  `setSources(sources)`, `setArtifactState(id, {expanded, controls})` (reflects whether the
  application has the artifact open somewhere), `getBlocks()`, `isStreaming()`, `toText()`,
  `toMarkdown()`, `destroy()`. A single line break in model text is kept (an address, a sign-off); a
  blank line starts a new paragraph.
- **Events** — `cite {n, source}` from a citation button, `artifact {id}` from an artifact card,
  `end` when a streamed answer is marked finished.
- **Rendering** — code is a figure with its language, a copy button and a `<pre>` that is a Tab
  stop only while a long line scrolls it
  (`lines: true` on a code block numbers its lines and wraps long ones under their own indent, for
  code read at length in an inspector),
  coloured for js, ts, json, sql, python, shell and css (anything else stays plain); a wide table
  scrolls inside the answer and becomes a named, focusable region only while it overflows; figures
  are a `<dl>` with tabular numbers; a callout uses `.zx-callout` with its tone as `data-kind`.
- **Static** — `renderBlocks(blocks, options)` returns a `DocumentFragment` for a transcript or a
  print view: citations are plain superscripts and artifacts plain cards. `blocksToMarkdown(blocks)`
  and `blocksToText(blocks)` export an answer for copying and search.
- **State** — `data-state` is `streaming`, `done` or `stopped`; the root is `aria-busy` while it
  streams. Streamed text is never inside a live region.
<!-- /doc -->

<!-- doc:agent-thread -->
### AgentThread

A conversation with one or more agents, drawn from the items above: the person's messages, the
agents' answers as they stream (`BlockView` with a `SourceList`), the steps a run took
(`RunTrace`), the approvals that hold it (`ApprovalCard`), and one-line notices.

- **Options** — `items: []`, `authors: {}`, `me: 'me'` (the reader's author key; an item without
  `author` is the reader's when it is a `user` item), `label` (the feed's name, "Conversation"),
  `headingLevel: 3`, `emptyState: null` (`emptyState()` options shown while empty),
  `followOutput: true`, `scroller: null` (the element that scrolls; the nearest scrolling ancestor
  when null), `answerActions: ['copy', 'regenerate', 'branch']` (add `'rate'` for helpful / not
  helpful), `userActions: []` (`'edit'`, `'copy'` on the reader's own messages, revealed while the
  message is pointed at or holds focus; a message of files alone has no bubble and no Copy), `icons` (glyphs for `regenerate`, `branch`, `rateUp`,
  `rateDown`, `edit`), `traceIcons` (handed to every `RunTrace` it draws), `now: null` (the clock
  "today" is measured against, for a world on fixed dates), `approvalOptions: {}` (`collapsible`,
  `keys`, `msg` for every `ApprovalCard` it draws; an item's own `collapsible` wins), `context: null`
  (handed to the application's own renderers), `formatTime`, `locale`, `msg`.
- **Surfaces** — a `{type: 'surface', id, document?, token?, catalog?, reply?}` item draws a
  `Surface`. The item comes from the application, never from a model line, so its `token` and
  `catalog` are the application's. `surfaceOptions` (`policy`, `resolve`, `chartAdapter`, `msg`)
  is handed to every surface the thread draws. `thread.surface(id)` returns it to stream into, and
  its one reply arrives as the thread's `reply {item, reply}`. Redrawing the item — `patch`,
  `upsert(thread.get(id))`, `setItems(thread.getItems())` — keeps the live surface; an item with a
  different `document` supersedes it, which replies `dismiss`. Removing the item or destroying the
  thread dismisses it. A surface that waits for an answer is announced ("Finance agent needs your
  answer") when it arrives, or when a streamed one begins. When a run stops, the application calls
  `thread.surface(id).cancel('stopped')`.
- **The agent at work** — a `{type: 'working', id, author?, text?, activity?, since?}` item is one
  line: the agent's face, moving with its `activity` (`'working'` or `'thinking'`), the words
  ("Finance agent is working…" without `text`), and the time since `since`, counted by `now`. No byline
  is drawn; the name still names the article. `patch(id, {text, activity, since})`, or `upsert()` of the
  same item, changes it without the face starting over. It is announced once, when it arrives. An
  application's renderer registered for `working` replaces it. The stream adapters add none.
- **Pinned items** — `pinned: 'end'` on any item keeps it last: what is added goes before it, also with
  `after` naming it, and nothing redraws or moves it. `patch(id, {pinned: null})` lets go of it.
- **Files** — a `user` item's `files: [{name, size?, type?, id?, href?, download?, thumbnail?}]`. With
  `href` a file is a link that opens in a new tab; `download: true`, or a file name, saves it instead.
  Activating it fires `open {item, file}`, preventable, for a viewer of the application's own; a click
  with a modifier is the browser's alone. `thumbnail`, an image address or a `data:image/` one, draws
  the file as a tile of a fixed size, and as a chip if the picture fails. An unsafe address is ignored.
- **Item extras** — any item's `refs: [{id, label, icon?, entity?, disabled?}]` draws links to the
  application's own things after its content (`open {item, ref}`); one with `disabled: true` is text,
  for a thing this reader may not open, and needs no `id`; a `user` item's `mentions`
  (names, or `{name, tone}`) marks each `@name` in its text; an `answer`'s `steps` show the work it
  did inline above its text (`stepsOpen` opens them) and, like `stopped`, `rating` and `at`, follow
  its version (`versions[]`); a `trace`'s `title` replaces its summary (a plan:
  "Plan · 5 of 6 done"); a `notice` is named by its own text and may carry `action: {id, label}`
  (`action {item, action: id}`) and an `icon` in place of its tone's; an author with an `icon` is drawn as a tinted tile instead of
  initials (round for a `model`; `tone: 'accent'` for the accent's quiet fill); an agent author with
  `face` (`{seed, tone, body, eyes, material}` or `true`) is drawn as its generated `AgentAvatar`,
  with the author's `activity` — `face` wins over `icon`; an `approval`'s
  `editedKeys` say which values the person changed, and its `statusNote`, `link` and `collapsible` are
  the card's: `patch(id, {status: 'failed', statusNote})` changes it in place. `setArtifactState()` is remembered for answers
  drawn later; `sourceIcons` is handed to every `SourceList`.
- **Placeholders** — a `{type: 'zx-placeholder', id, author?, lines?}` item stands for something
  still on its way, as a Skeleton under its author's byline; replace or remove it once the real
  item is there. It neither replies nor is announced. The name is reserved; `placeholder` is free
  for an application's own items.
- **Methods** — `setItems(items)` (replaces the conversation: everything is dropped and drawn anew,
  except a surface already drawn, which stays so that one still matching keeps what was typed; an
  item bringing a `reply` that surface never gave freezes it as answered elsewhere),
  `upsert(item, {after?})` (adds, or replaces in place by `id`;
  a new item goes at the end, or right after the item `after` names — nothing else is redrawn),
  `patch(id, partial)` (an answer finishing, stopping or gaining sources, a trace's steps, an
  approval's status change in place; anything else redraws the item). Metadata patches preserve
  streamed answer blocks, including the selected version; explicit `blocks` or `versions`
  replacements remain authoritative. `appendText(id, text)`
  (streams into an answer, creating it when the id is new), `appendBlock(id, block)` (adds a whole
  block — figures, a table — without redrawing the answer), `announce(text)` (says an outcome
  through the thread's polite status), `setArtifactState(id, {expanded, controls})` (whether an
  artifact is open in an inspector, on every card naming it), `remove(id)`, `get(id)`,
  `getItems()`, `getComponent(id)`, `reveal(target)` (`item:<id>`, `step:<id>`, `source:<n>`,
  `source:<n>:<id>`, a source in the list of that answer),
  `scrollToEnd()`, `surface(id)` (the `Surface` of a `surface` item, to stream into), `destroy()`.
- **Item types of the application's own** — the static `AgentThread.register(type, render, {avatar?,
  byline?})` draws them; `render(item, {thread, author, own, context})` returns the content, `own()`
  hands a component to the thread to destroy with the item, and `context` is the thread's option of
  that name, as it is: a client, an abort signal, callbacks. `avatar: false` or `byline: false` leaves
  one out; `avatar: 'animate'` draws one that moves with the item's `activity`, inside a turn too. With
  both false the item takes the full width and ends a turn, as a notice does. A control in it reports
  through `thread.emit('action', {item, action, value})` or `thread.emit('open', {item, ref})`, so the
  application listens in one place. A renderer for `surface` or `working` replaces the library's
  drawing of that type, and `has()` answers false for the two until then; the other built-in types
  cannot be replaced.
- **Events** — `action {item, action, value?}` (`copy`, `regenerate`, `branch`, `rate` with
  `up`/`down`/null, `version` with an index — preventable for `rate` and `version`; `edit` on the
  reader's message; a notice's action id), `open {item, ref, step?}` (an item's link, a trace
  step's, or an approval's `link`) or `open {item, file}` (a message's file; preventable for a file and
  an approval's link),
  `reply {item, reply}` (a surface's one reply; the item keeps it as `reply`),
  `approve {item, values}`, `edit {item, values}`, `reject {item, reason}` (preventable: the card
  stays pending), `cite {item, n, source}` (preventable: by default the cited source is
  highlighted), `artifact {item, id}`, `reveal {target}`. Each reaches a listener on the thread's
  root once, as the thread's `zx-*` event: the cards, answers and traces inside it do not bubble
  their own copies past it. A source that names a `call` reveals that
  step in the trace.
- **Turns** — consecutive items by the same agent read as one turn: the avatar and byline are drawn
  once, and the byline still names every article. The reader's own messages sit at the end as a
  bubble without an avatar, close together when several follow each other.
- **Following output** — while the reader is at the end, new output keeps the end in view;
  scrolled up, a "Jump to latest" button appears and the reader is never moved. While a streaming
  answer has nothing yet, a quiet line says who is writing.
- **Narrow** — the thread is a size container; below 30rem the content takes the full width and
  the avatar stays beside the byline.
- **Keyboard and semantics** — the APG feed pattern: each item is an `article` in a `role="feed"`
  with `aria-posinset`, `aria-setsize` and `aria-labelledby` its byline; PageDown and PageUp move
  between articles; Ctrl+End and Ctrl+Home move focus past the end or before the start of the feed.
  A control inside an item keeps those keys: they move a caret, not the feed.
  The feed is `aria-busy` while an answer streams. One polite status says when an agent starts
  writing, answers, needs approval, or is stopped — streamed text is never read aloud as it arrives.

#### connectUiMessageStream() — the AI SDK UI message stream

Draws a server's AI SDK UI message stream (the response header `x-vercel-ai-ui-message-stream: v1`;
`UI_MESSAGE_STREAM_VERSION` is the version implemented) in a thread. The application keeps the
request, the event source, retries, and authentication: it strips the `data: ` framing and the
`[DONE]` sentinel, and hands each parsed part to `handle()`. Authors are drawn from the thread's own
`authors`: an agent given a `face` there is drawn as its AgentAvatar in every item the stream
writes, and the stream can never set or change one.

```js
const stream = connectUiMessageStream(thread, {
  agent: 'finance',
  runStatus,
  onapproval: (approvalId, approved, reason) => sendNextRequest({ approvalId, approved, reason }),
  ondata: (name, data, id) => store.set(`${name}/${id}`, data)
});
for await (const part of parsedParts(response)) stream.handle(part);
```

- **Options** — `runStatus` (a `RunStatus` to keep up to date), `authors`, `agent` (the author key
  of the assistant's output; without it, the first author who is not a person), `tools: {}`,
  `onapproval(approvalId, approved, reason)`, `ondata(name, data, id)`, `onmetadata(metadata)`,
  `onunknown(part)`, `onerror(error)`, `showReasoning: false`. It returns
  `{handle(part), replay(messageId), destroy()}`.
- **Keep one connection for the conversation.** The answer to an approval goes out with the
  application's next request, and the response to it continues the same message: its `start` names
  a message that has finished or was stopped, and the message picks up where it stopped, once it has
  something to say. A `start` without a `messageId` opens a new answer, or, during an open message,
  joins it, because streams merged into one each send their own. `destroy()` stops a message still open and every
  call still going, and expires a pending approval, because no decision could reach the application
  any more.
- **After a reconnect, call `replay(messageId)`.** A reconnect can return the whole response from its
  beginning. Only the application knows it reconnected, so it calls `replay()` before it feeds the
  stream again from the `start`: what that response drew goes and is rebuilt, with nothing doubled
  and nothing reported. Earlier responses of the message are not sent again, so what they drew stays.
  A decision stands: its card comes back with its answer, and `onapproval` does not fire twice.
  `ondata` and `onmetadata` hear what the replay sends again. Without an id it takes the message being
  read, or the one read last. Without `replay()`, a `start` for a finished message resumes it, and a
  second copy of a response is drawn twice.

  ```js
  stream.replay(lastMessageId);
  for await (const part of parsedParts(await reconnect())) stream.handle(part);
  ```
- **What stands in the thread stays.** A `start` for an answer this connection did not draw, restored
  with the conversation or drawn by an earlier connection, takes it over: the message goes on below
  what stands under it, and a call on one of its steps finds that step. A `start` naming any other
  item opens an answer of its own, and a continuation skips a number already in use.
- **Message** — `start` opens an `answer` under the message id, `finish` closes it and settles
  `runStatus` (`waiting` while an approval is pending), `abort` closes it as stopped. Text blocks
  stream through `appendText`, each block a new paragraph of the same answer; blocks open side by side
  go out one after the other. `error` draws a
  `notice` with tone `danger`. `start-step` and `finish-step` draw nothing. `message-metadata`, and
  the `messageMetadata` of `start` and `finish`, go to `onmetadata`.
- **Stream order** — the thread adds at its end, so what a message says after a card, a tile, or
  another item the adapter added continues in a new answer `<messageId>#<n>`, counting from 2, by
  the same author, and the thread draws it as the same turn. The steps stay on the message's first
  answer, and the sources are listed under its last, while citations in any of its answers count
  them all and lead to that list. Each answer is its own item: `thread.get(messageId)` is the first one alone, and an
  action under a continuation carries the id `<messageId>#<n>`, so strip `#<n>` to name the message.
- **`reset-step`** withdraws the current step: everything the message added since its last
  `start-step` goes, or all of it when it has none, and the answer goes on where the step began. Its
  text, files, continuation answers, sources, reasoning, and tool calls with their tiles and cards
  go, and so does an error notice, because a step the server takes back has not failed. An earlier
  call keeps what the step did to it. A person can no longer answer a withdrawn card. What already
  went out through `ondata`, `onmetadata`, or `onapproval` stays with the application.
- **Reasoning stays private.** All of a message's reasoning is one collapsed "Thought for 12 s" step.
  The text is not kept at all unless `showReasoning: true` puts it on the step. A `reasoning-file` is
  never drawn. The step says its duration in words, so the trace's "Worked for" total leaves it out.
- **Tool calls** are steps of the answer: `queued` while the input streams, `running` once it is
  available, then `done`, `failed`, or `skipped`. The input is shown once it is complete. A
  preliminary output leaves the step running.
- **The server asks; the person answers; the application sends.** A `tool-approval-request` draws an
  `ApprovalCard` and its step waits. The person's decision goes to `onapproval`, and a prevented
  `approve` or `reject` decides nothing. Nothing is approved by default, and an automatic decision
  (`isAutomatic`) draws no card, because nobody is asked. A call the server settles while its card
  is pending expires the card, and a `tool-approval-response` shows on it what was decided elsewhere,
  without `onapproval`. `onapproval` fires once per approval: a request that arrives again, from a
  retried step or a replay, draws its card with the answer it already has.
- **No address is loaded.** A `source-url` keeps its link only when it is `https:` and passes
  `safeHref()`; otherwise the source stays, so `[n]` citations count the same sources, and opens
  nothing. A `source-document` is a `file` source. A `file` part draws its name and type, never its
  content.
- **Tiles** — `tools` maps a tool's name to the application's own renderer: `(call) => ThreadItem|null`,
  called at each status change and never on an input delta, with `{id, name, args, argsText, result?,
  error?, status}`. `args` is `null` until the input is complete. The first result that is not null
  joins the thread as `tool:<toolCallId>` (a card that holds the call stays ahead of it), and later
  results patch it in place; the adapter sets the id. The call's step links to the tile, and the
  adapter answers that link with `thread.reveal()`. Draw the tile with `AgentThread.register()`. A
  renderer that throws is reported through `onerror`, and the step stays.
- **Data parts** — `data-<name>` goes to `ondata(name, data, id)`. A part with an `id` replaces the
  earlier one of that name and id, so keep the latest value per name and id.
- **Reported, never guessed at.** A part the adapter does not draw goes to `onunknown`, among them
  `custom` and a `tool-approval-response` with no card here. A delta ahead of its start creates the item, a `start`
  naming a message still open is ignored, a `start` naming another message stops the open one, and a
  `reset-step` outside a message draws nothing; each goes to `onerror`.

#### AG-UI event streams: `connectAgUi(thread, options)`

`connectAgUi()` draws an [AG-UI](https://docs.ag-ui.com) event stream in a thread. It implements
AG-UI `AG_UI_VERSION` (`'1.0'`). It takes events already parsed — the application keeps the
transport, retries and authentication — and returns `{handle(event), state(), destroy()}`. As with
the UI message stream, faces come from the thread's own `authors`, never from the events, and a
`runStatus` given an `agent` keeps it while the run's states change its expression.

```js
const status = new RunStatus(null, { compact: true });
const adapter = connectAgUi(thread, {
  agent: 'finance', runStatus: status, inlineSurfaces: true,
  requiresApproval: (call) => call.name === 'send_reminder',
  tools: { show_company: (call) => (call.args ? { type: 'company-card', company: call.args.id, status: call.status } : null) },
  ontoolresult: (id, result) => sendWithNextRun(id, result)
});
source.onmessage = (message) => adapter.handle(JSON.parse(message.data));
```

- **Options** — `runStatus` (a `RunStatus` the run's lifecycle drives), `authors` (a text message
  whose `name` is an author key is that author's), `agent` (the author key of agent output),
  `requiresApproval(call)`, `ontoolresult(id, result)`, `onstate(state)`, `onunknown(event)`,
  `onerror(problem)` (`{code, message, event?, cause?, errors?}`), `showReasoning: false`,
  `surfaceEvent: 'zx.surface'`, `tools: {}` (tile renderers by tool name), `surfaceTools:
  ['show_surface', 'ask_user']`, `inlineSurfaces: false`, `catalog` (a narrowed surface catalog).
- **What is drawn** — a run drives `runStatus` (`running`, then `done`, `waiting` while a call of
  the run has no result, listed in `pendingToolCallIds` or not, `stopped` when cancelled, `failed`),
  and a run error adds a `notice` (`error:<runId>`). A run error outside an open run marks the last
  run failed and reports `no-run`, but closes nothing: approvals and surfaces still waiting for a
  person stay open. A text message is an `answer` with the message id. Tool calls are steps of a
  `trace` (`trace:<runId>`, a new one, `#2`, after anything else was drawn): the arguments show once
  complete, the result fills the step. Reasoning is one collapsed "Thought for 0.7 s" step; its text
  only with `showReasoning: true`. State snapshots and JSON Patch deltas keep `state()`.
- **`ToolCall`** — what a tile renderer receives: `{id, name, args, argsText, result?, error?,
  status}`; `args` is the parsed arguments once complete, `null` before; `result` the result's
  `content` unchanged; `status` is `queued` while arguments arrive, `waiting`, `running`, then
  `done`, `failed`, `skipped` (rejected) or `stopped`.
- **Tiles** — a call named in `tools` is drawn by the application's renderer, an item type
  registered with `AgentThread.register()`. The renderer runs at each status change, never on an
  argument delta; its first item that is not `null` is inserted as `tool:<toolCallId>` at the
  call's place — after its trace and the items of earlier calls in it, even when text was drawn
  below since — later items replace it in place, and the step links to it. A gated call's tile
  follows its card. A renderer that throws is reported and the step stays as it was. Put arguments
  and results on the page as text.
- **Approvals** — a call `requiresApproval` answers truthy for waits at an ApprovalCard
  (`approval:<toolCallId>`); nothing is approved by default, so a check that throws or returns a
  Promise holds the call too. The decision is the call's result:
  `ontoolresult(id, {approved: true})` or `{approved: false, reason?}`. AG-UI 1.0 asks by ending the
  run with an `interrupt` outcome: keep each `interrupt.id` from that event and send the result as
  the next run's `resume` entry `{interruptId, status: 'resolved', payload: result}`. A `tool_call`
  interrupt for a call `requiresApproval` let through draws the card too; any other interrupt
  (`input_required`, `confirmation`, …) goes to `onunknown`. A result that arrives before the
  decision is drawn, the card expires, and no decision is sent; a result after a rejection only
  fills the step. A result for a surface tool still waiting closes its surface the same way.
- **Surfaces** — a call named in `surfaceTools` is an `ask` step and a surface at the call's place,
  a `zx-placeholder` until its arguments are complete; its reply, plus the surface's `errors` when there are any, is the call's
  result through `ontoolresult` — in AG-UI 1.0 a frontend tool, answered in the next run's input as
  `{role: 'tool', toolCallId, content}`. A `show` surface with no actions has nothing to answer, so
  the call is answered at once with `{shown: true, surface, errors?}` and the surface stays on
  screen. Arguments that are not a surface, or a surface with no valid intent, answer at once with
  `{error: 'invalid-arguments'}`. Where `thread.surface(id)` gives nothing, as with an application's
  own `surface` renderer, an operation is reported (`surface-unavailable`) and a surface tool's call
  answered at once with `{error: 'surface-unavailable'}`. With `inlineSurfaces`, surface fences in answer text become
  surfaces after the prose before them, and the prose after continues in `<messageId>#2`; a fence
  still open at the message's end is reported and its surface cancelled when the run ends, and so
  is any surface that reaches the end of its run without its `end` (`unterminated-surface`). A
  `CUSTOM` event named `surfaceEvent` carries one operation or `{ops, token?}`; the token of the
  event that opens a surface is kept. Each surface is `surface:<runId>/<surface>`, so `s1` in two
  runs is two surfaces; an operation for an answered surface is refused and reported. A surface
  belongs to the source that opened it — custom event, surface tool or fence — and an operation
  from another source is refused (`not-allowed`), never merged; give custom-event surfaces ids a
  model cannot predict, since a server `begin` for an id the model took first is refused. A reply's
  token is the application's for a custom event, the tool call id for a surface tool, and the run
  id for an inline surface.
- **Strictness** — `*_CHUNK` events are expanded into start, content and end. Content, arguments
  or an end for something never started is dropped and reported (`out-of-order`), never drawn. A
  start for a closed message or tool call reopens it, in this run or a later one, and its content
  continues; a reopened call stands as `queued`, loses its card or surface, and is asked about
  again once its arguments are complete. A start for an id still open, or for a call already
  decided or answered, is ignored and reported (`duplicate-start`), so `ontoolresult` fires once
  for a call and an answered surface's receipt stays; and a message id with one of the adapter's prefixes (`approval:`, `tool:`, `trace:`, `surface:`,
  `error:`, `think:`) is refused. `handle()` never throws: what it cannot read is reported and
  dropped. `destroy()` closes a run still open as stopped, cancels unanswered surface-tool surfaces
  (their replies still reach `ontoolresult`, with `reason: 'stopped'`) and expires undecided
  approvals before it stops listening, and reports none of that through `onerror`. Every event the thread does not draw goes to
  `onunknown`, including steps, message snapshots, activities, subagents and the deprecated
  `THINKING_*` names.
<!-- /doc -->

<!-- doc:surface -->
### Surface — `new Surface(target, options)` / `openSurface()` / `elicit()` / `surfaceText()`

Interface an agent composes as JSON — a rich answer, or a dialog asking the person something —
validated and drawn with the library's own components. A surface declares one `intent`, which fixes
its frame, default actions and reply, and composes its body from catalog nodes laid out by id. The
format, the node reference and the rules a model reads are in `docs/agent-surfaces.md`; the catalog
functions (`narrowCatalog`, `surfaceSchema`, `surfaceTools`, `surfacePrompt`) and the validator are
in `src/components/surface/catalog.js` and `validate.js`, importable on a server.

- **Options** — `document` (a whole surface; leave it out to stream), `policy`, `resolve: {ref,
  link, asset, entities}`, `authors`, `userInitiated: false`, `headingLevel: 3`, `locale`,
  `catalog` (a narrowed catalog; the full one by default), `token: null` (the application's opaque
  string, at most 512 characters, copied unchanged into every reply), `reply: null` (a stored reply:
  the surface starts as its receipt), `labelledBy: null` (the id of a title shown by a host),
  `chartAdapter` (draws `chart` nodes: a shared `SvgChartAdapter` by default, offering each chart's
  data table behind a toggle; pass another adapter to draw with it, or `null` to draw none and show
  each chart's data table instead), `byline: true` (false leaves out "Composed by …" where the author is
  named already; a surface without a title is still named by it), `msg`.
- **Methods** — `apply(op)`, `write(chunk)` (operation lines in chunks), `end()` (the stream is
  over), `getValues()`, `getErrors()`, `cancel(reason)`, `supersede()`, `focus()`, `toDocument()`,
  `getReply()`, `destroy()`.
- **Events** — `reply {reply}` exactly once, `error {errors}` each time new problems are found,
  `change {name, value}`, `ready` at the first drawn state, `end`.
- **Streaming** — every line is validated before it is drawn. A child that has not arrived is a
  skeleton line, and every action but Cancel stays disabled until the surface's `end`. What is
  invalid is dropped and reported; an unknown node, or one outside a narrowed catalog, draws "This
  part could not be shown". A surface whose stream ends without its `end` keeps its actions
  disabled. A node that fails while drawing shows the same line beside the rest of the surface, and
  is reported as `draw-failed`. One operation costs what it touches: a `data` operation redraws only
  the nodes bound to the path it changed.
- **Catalog and profiles** — every node in `CATALOG` carries `use` (one sentence: when to pick it)
  and `avoid` (one sentence naming the node or intent to use instead); the guide `surfacePrompt()`
  writes both under each node, and leaves out an `avoid` whose alternative the catalog lacks.
  `PROFILES` names four nested sets: `answer` (a `show` surface of `text`, `heading`, `list`,
  `callout`, `figures`, `table`, `stat`, `badge`, `chart`, `code`, `link`, `ref`, `empty`, `stack`,
  `columns` and `group`), `ask` (adds the `ask`, `choose` and `confirm` intents with `fields` and
  `choice`), `review` (adds the `review` intent with `diff`) and `full` (everything, also `quote`
  and `questionnaire`). `narrowCatalog(CATALOG, { profile })` starts from one, and `intents` and
  `nodes` narrow within it; `surfaceSchema()`, `surfaceTools()` and `surfacePrompt()` take the same
  `profile` option, and leaving it out keeps the whole catalog. Give the model the narrowest
  profile that does the job: `answer` costs well under half the prompt and tools of `full`.
- **Limits** — 400 nodes, depth 12, 20,000 characters per string, 1,000 rows per table, 50 fields,
  64 choices, 8 actions, 1 MB of data, and 100,000 table cells across all tables, each `$data`
  binding counted where it is used. What is over a limit is dropped and reported, and the table
  budget holds while a surface streams; rows past it draw the fallback.
- **Actions** — the intent's defaults (`submit`, `confirm`, `approve`/`reject`) or the surface's own,
  plus Cancel for `ask`, `choose`, `confirm` and `questionnaire`, and for a `review` left without
  its `reject`. The ids `cancel` and `dismiss` are reserved: an action using one is dropped and
  reported, as is any action of a `questionnaire`'s own. Escape closes whatever waits for an answer
  (`cancel`, or `dismiss` for a `show` surface with actions), except while it closes something
  inside the surface (an open picker, an expanded list) or another handler took it. The answering
  defaults (`submit`, `confirm`, `approve`) and an own action with `kind: 'primary'` check the
  visible inputs first, move focus to the first invalid one, and send the values; any other own
  action replies at once with `values: {}`. With several primary actions the one pressed answers,
  and Enter in a field presses the first. A single `choice` must be picked before an answering
  action replies; a `multiple` one may be empty. A questionnaire's `next` that names a dropped step,
  or can lead back to its own step, is dropped and reported.
- **Policy** — `policy(action, surface)` returns `'allow'`, `'confirm'` (a confirmation Dialog),
  `'type-to-confirm'` (`Dialog.confirm({confirmText})`) or `'deny'` (the action is not drawn, and
  the reply lists it under `removed`), or `{level, confirmText?, message?}`. Supply `confirmText`
  for `type-to-confirm`: without it the person types the fixed word "confirm"
  (`surface.typeToConfirm`), never text from the surface. A questionnaire's own Submit is put to the
  policy up front, as `submit`; denied, it is hidden and reported. The policy is synchronous:
  nothing waits for it, so a Promise denies, like a policy that throws. Anything else counts as
  `confirm`. Nothing in a surface can lower it: `kind: 'danger'` is presentation only, and
  confirmation keys in a surface are dropped.
- **Reply** — `{zx: 'reply/1', surface, action, key, values, confirmation, at, token?, removed?,
  reason?}`. `key` is `<surface>#<action>`; `confirmation` is `clicked`, `typed` or `null`;
  `reason` says why a closing reply (`cancel`, `dismiss`) was sent: `cancelled`, `escape`,
  `closed`, `superseded`, `stopped`, `destroyed`, or the application's. Submit and every action
  reply, and so do Cancel, Escape, `cancel()`, `supersede()` and destroying an unanswered surface
  (`dismiss`), whatever happens while its receipt is drawn. When its run stops, the application
  calls `surface.cancel('stopped')`. A surface
  whose `begin` never validated still replies once: `surface` is the id it was given when that was
  a valid id, `null` otherwise. A reply records what the page did; the server runs its policy again
  before it acts.
- **Conditions** — a node's `visible` and a schema property's `x-zx.visible` are evaluated as values
  change. A hidden input keeps what was typed, is not required, and is left out of `getValues()`
  and the reply. A node that hides while it holds the focus hands it to the input whose value hid
  it.
- **Receipt** — answered, the surface carries `data-state="answered"`: inputs become read-only
  displays of what was answered, tables stay with their selected rows marked, and the actions give
  way to a verdict line. A restored surface (`reply`) shows what that reply answered.
  `surfaceText(document, reply)` gives the same receipt as plain text, with choice titles rather
  than raw values and never a hidden input or step, whatever the reply carries.
- **Field types** — a schema property's `x-zx.field` draws through `Field`. The surface registers the
  types it needs only where nothing draws them yet, so an adapter the application registered with
  `Field.register()` stays.
- **Placement** — `openSurface(document, {placement, target, …})` resolves with the reply. A sheet
  or a dialog the document asks for is honoured only with `userInitiated`; otherwise the surface goes
  inline into `target`. Closing the sheet or dialog replies `cancel`. A document that cannot begin
  rejects with a `TypeError` (its `errors` attached) before anything opens; given its `reply`, it
  resolves with it at once. `signal` withdraws it: on abort the surface is cancelled with the reason
  `stopped` and the promise resolves that reply — a sheet or dialog closes, an inline surface stays
  as its receipt — and a signal already aborted resolves it without drawing anything. Removing an
  inline `target` is not noticed: abort the signal or destroy the surface so the promise settles.
- **Elicitation** — `elicit({message, requestedSchema}, options)` draws an `ask` form in a Dialog,
  or inline into `options.target`, and resolves `{action: 'accept', content}`, `{action: 'decline'}`
  or `{action: 'cancel'}`. A schema outside the subset (a nested object, a pattern, …) rejects with
  a `TypeError` naming what is unsupported. The message is drawn as plain text, never as markup;
  the labels resolve through `msg` (by language, then flat), the host translator, then English.
  `options.signal` withdraws the request: it resolves `cancel`.
- **MCP elicitation** — `elicitationHandler({serverName, authors?, target?, open?, msg?})` returns
  `(params, {signal}?) => Promise<{action, content?}>` for an MCP client to install; `MCP_ELICITATION_VERSION`
  (`'2026-07-28'`) names the revision it implements. Call it with the `params` of an
  `elicitation/create` request, or of each `inputRequests` entry whose `method` is
  `elicitation/create` in an `input_required` result, and send what it resolves back — in
  `inputResponses` under the same key, with `requestState` echoed unchanged. Fields a mode does not
  use, such as an `elicitationId`, are ignored. The byline says "Asked by <server>": the
  `authors[serverName].name` when listed, else `serverName`, which is required. Abort `signal` when
  the request is withdrawn (the server cancelled it, the call timed out, the session closed, or the
  inline `target` was removed): the surface is cancelled, nothing opens, and it resolves `cancel`.
  - Form mode, the default without `mode`, is `elicit()`; a schema outside the subset rejects with
    its `TypeError`, so the client can answer the server with an error. Single and multiple choice
    (`enum`, `oneOf`, `items.enum`, `items.anyOf`) and defaults are supported; the deprecated
    `enumNames` is reported as unsupported.
  - URL mode is a `confirm` surface that asks first: the server's message as plain text, the page's
    host emphasised, its full address, a warning for an internationalised host, and no link. Nothing
    is fetched or opened before the person agrees. Open page opens the address in a new tab with
    `noopener` and `noreferrer`, inside the click, and resolves `{action: 'accept'}`; Decline
    resolves `decline`; Cancel, Escape or closing the dialog resolves `cancel`. The address must be
    an absolute lower-case `https://` URL without credentials, checked and normalised like a surface
    link; anything else rejects with a `TypeError`. `open(url)` replaces the opener: it must open a
    browsing context that cannot reach the application, and `false` or a throw answers `cancel`.

  ```js
  const answer = elicitationHandler({ serverName: 'Orders server' });
  const inputResponses = {};
  for (const [key, request] of Object.entries(result.inputRequests ?? {})) {
    if (request.method === 'elicitation/create') inputResponses[key] = await answer(request.params);
  }
  await client.callTool({ ...call, inputResponses, requestState: result.requestState });
  ```
- **Safety** — no string reaches the page as HTML. Records are drawn through `resolve.ref` as an
  `EntityRef`; links are `https:` only, show their host, and pass `resolve.link`, which may refuse
  them; nothing is loaded from an address the surface gives.
- **Accessibility** — a surface that asks is a `<form>` labelled by its title, any other a labelled
  region; the title is at `headingLevel` and its `heading` nodes one and two below, up to h6; a chart offers its data table, unless it has no labels or no number at all: then it says the
  node's `empty` text, or "No chart data"; the byline says
  "Composed by <author>".

```js
const surface = new Surface(null, {
  document,                                   // from the model's show_surface call
  token: issuedToken,
  policy: (action) => (action.tool === 'mail.send' ? 'confirm' : 'allow'),
  resolve: { entities: ['company'], ref: (ref) => ({ id: ref.id, title: names[ref.id] }) },
  onreply: ({ detail }) => sendToolResult(detail.reply)
});
```
<!-- /doc -->

<!-- doc:run-status -->
### RunStatus

Where an agent's run stands, for a run panel or a narrow header: the state as a glyph and a word,
one sentence on what is happening, the steps as a progressbar, when it started and how long the
agent has worked, the tokens, and the cost against a budget. It draws the values it is given and
announces nothing itself; the thread the run belongs to announces its milestones.

- **Options** — `state` (a run state: `queued`, `running`, `waiting`, `paused`, `blocked`, `done`,
  `failed`, `stopped`, `skipped`; default `'queued'`, reflected as `data-state`), `summary` (one
  sentence, text only), `steps: {done, total}|null`, `started`, `finished` and `waitingSince`
  (local ISO date-time strings or `Date`s), `workMs` (milliseconds worked; the row shows only when
  it is a number), `tokens: [in, out]|number|null` (the pair, or the total as one number),
  `tokenBudget: number|null`, `cost: {amount, budget?, currency}|null`, `model`, `agent`
  (`{seed?, name?, tone?, body?, eyes?, material?}` or `true`: the agent's face before the state,
  working while it runs, looking up while it waits, blocked when blocked or failed, at rest
  otherwise; the compact pill leaves it out), `smile: true` (the face smiles once the run is done;
  false leaves it at rest), `actions: [{label, kind?, icon?, onclick?}]`, `ticking: true`, `compact: false|true|'icon'`,
  `now: (() => Date)|null`, `locale`, and `msg` (the `agent.status.*` words and the `runStatus.*`
  labels).
- **Rendering** — the state line; the summary; a `role="progressbar"` whose `aria-valuetext` reads
  "3 of 6 steps"; the actions as small buttons; and a `<dl>` of Started, Working time, Waiting
  since (while `waiting`) or Blocked since (while `blocked`), Finished / Failed at / Stopped at
  (once the run is over), Model, Tokens ("18,420 in · 1,236 out", or "22,840" for a total) and
  Cost. With a `budget` the cost is a `role="meter"` reading "€0.14 of €2.00" whose `data-level`
  is `warning` from 80% and `danger` at 100%. With a `tokenBudget` the tokens are a meter the same
  way, in the locale's compact figures (`Intl.NumberFormat` `notation: 'compact'`): "22.8K of 60K
  tokens"; without one they stay text. A time on another day than today shows its date too.
- **Blocked** — `blocked` is a glyph and the word "Blocked" in the danger tone, and the steps bar
  takes the danger tone. A blocked run is not over: it shows "Blocked since" from `waitingSince`
  and never a finished time.
- **Compact** — `compact: true` (reflected as `data-compact`) draws only the state, glyph and
  word, as a pill for a header too narrow for the panel. `compact: 'icon'`
  (`data-compact="icon"`) draws the glyph alone, for a list row: the word stays in the pill,
  visually hidden, as its accessible text, and is the pill's `title` tooltip.
- **Ticking** — while `state` is `running` and `ticking` is on, the working time counts on once a
  second from `workMs` and the moment of the last `update()`, through one interval that sleeps
  while the page is hidden. Leaving `running` freezes the clock where it stands. `now` replaces
  the clock, both for that count and for deciding whether a time is today; a fixed `now` makes the
  panel deterministic for screenshots and tests. It is fixed at construction.
- **Focus** — `update()` keeps focus where it was: an action row whose labels, kinds, and icons did
  not change is kept as it is, so the focused button never leaves the DOM; otherwise focus goes to
  the action at the same index, or the nearest one left. When no action is left the panel itself
  holds focus (`tabindex="-1"` with `data-zx-focus="container"`, so no focus ring; both removed
  again once focus moves on).
- **Methods** — `update(values)` merges new values and redraws (the clock carries on unless the
  update brings a new `workMs`; `locale`, `msg`, `now`, and `onaction` are fixed), `getState()`
  (the values as copies, `tokenBudget` included, `workMs` counted up to now), `destroy()`.
- **Events** — `action {index, action}`, after the descriptor's own `onclick`.
<!-- /doc -->

<!-- doc:composer -->
### Composer — the message box of an agent conversation

A text that grows with what is written, Send (Stop while the agent works), attachments, `@`
mentions, `/` commands, extra tools, the application's own controls (a model picker, an effort
picker), voice messages, removable context chips, and a queue for messages written while the agent
works. It keeps only unsent messages: `send` hands the text, files, mentions and context to
the application, which owns the conversation and the transport.

- **Constructor** — `new Composer(null, options)` creates its own root; `new Composer(element,
  options)` takes over an element and restores it on `destroy()`.
- **Options** — `label` (accessible name of the text and of the `role="group"` root, English
  `Message`), `placeholder`, `value`, `submitKey: 'enter'|'mod+enter'`, `busy: false`,
  `queue: false`, `queueLimit: 10` (see Queue),
  `stoppable: true` (`false`: a run the reader may not stop), `held: false`, `sendable: false` (see
  When a message goes), `disabled: false`, `attachments: false`, `accept: ''` (the
  `<input type="file">` syntax), `maxFiles: 10`, `maxFileSize: null` (bytes), `thumbnails: false`
  (pictures drawn as themselves; see Files), `mentions: null|{trigger: '@', items, actions}` where
  `items` is `[{id, label, description?, icon?, agent?}]` (`agent`: AgentAvatar options or `true`
  draws the item as its still face instead of the icon, with an activity's word in the option's name)
  or `(query) => items | Promise<items>`, and `actions` is `[{id, label, description?, icon?}]` (see
  Mentions), `commands: null|LauncherItem[]`,
  `tools: []` (`[{id, label, icon, pressed?, expanded?, controls?, disabled?}]` — `pressed` makes a
  toggle, `expanded`/`controls` a disclosure; see Tools), `controls: []` (nodes the application
  owns, at the end of the bar; see Controls), `voice: false` (a Record button; see Voice),
  `icons: {}` (`attach`, `commands`, `record` glyphs),
  `context: [{id, label,
  icon?, ref?}]`, `hint` (quiet text beside Send), `note` (a quiet line under the composer, also
  its description), `sendLabel: null` (visible text on Send, see Send), `draftKey: null`,
  `minRows: 1` (the text never shrinks below it, even empty; capped at `maxRows`), `maxRows: 10`
  (it scrolls beyond), `msg`.
- **Methods** — `focus()`, `getValue()`, `setValue(text)`, `insertText(text)` (types at the caret
  as the person would — text ending in `@` opens the suggestions), `clear()` (text, files and draft;
  context stays), `send()` (what the send key does), `setBusy(busy, {stoppable})`, `isBusy()`,
  `setHeld(held, {hint})`, `isHeld()`, `setSendable(sendable)`, `setDisabled(disabled)`,
  `setHint(text)`, `setNote(text)` (an empty text hides either), `update(partial)`,
  `setTools(tools)`, `setToolPressed(id, pressed)`, `setControls(nodes)`,
  `addControl(node, {order})`, `removeControl(node)`, `getControls()`, `addFiles(files)`,
  `getFiles()`, `getAttachments()`, `setFile(id, partial)`, `removeFile(id)`, `isSuggesting()`
  (whether the `@` list is open), `insertMention(item)`, `addContext(chip)` (replaces a chip with the
  same id), `removeContext(id)`, `getContext()`, `getQueue()`, `clearQueue()`, `removeQueued(id)`,
  `destroy()`. The setters emit nothing, except that ending what a message waited for — `setBusy(false)`,
  `setHeld(false)`, `setDisabled(false)`, the last `setFile()` — sends it, and `setDisabled(true)`
  discards a recording in progress (`record` with `state: 'discarded'`); `clearQueue()` and
  `removeQueued(id)` emit `dequeue`, `insertMention(item)` emits `mention` and `input`.
- **update(partial)** — changes `label`, `placeholder`, `hint`, `note`, `submitKey`, `sendLabel`,
  `disabled`, `busy`, `stoppable`, `held` and `sendable` in place; a key left out or `undefined` is
  kept, other keys are ignored. What holds a message back starts first and ends last, so nothing goes
  between two changes of one call.
  The text, its caret and selection, the focus, the attachments, the context chips and the draft
  all stay, so a placeholder that names the chosen model follows the model picker without
  recreating the composer: `composer.update({placeholder: 'Message Halden 3 Deep'})`.
  `label: null` returns to `composer.label`; an empty `placeholder` removes it.
- **When a message goes** — `busy` and `disabled` are not the only answers to "not yet":
  - `setHeld(true, {hint: 'Saving the mode'})` makes messages wait while the application gets
    something ready. The text stays editable and focused. Send or the send key then keeps the message
    in the box, Send shows a spinner (`aria-busy`), the hint reads "Waiting to send · Saving the
    mode", and the message goes by itself, once, as a normal `send` when the hold ends. A message
    sent while a file is on its way waits in the same way. Changing the message (its text, files or
    context chips) or Escape takes it back. With `queue`, a message written while the agent works
    still queues, and a queued one waits for the hold and goes first.
  - `setBusy(true, {stoppable: false})` is a run the reader may not stop, another person's in a shared
    conversation. Send stays Send and queues with `queue`; there is no Stop, `stop` never fires, and
    Escape is left alone. The next `setBusy(true)` without it means what the `stoppable` option says.
  - `setSendable(true)` says there is something to send though the text is empty and no file is
    attached here, for an application that keeps the files itself: `send` then fires with an empty
    `text`. Turn it off when that has gone.
- **Events** — `send {text, files, attachments, mentions, context}` is preventable: unless prevented,
  the text, files and draft clear; it never fires with an empty text and no files unless `sendable`,
  nor while busy. `attachments` are the same files as `[{id, file, status, progress, statusLabel,
  thumbnail}]`. `text` is
  trimmed; `mentions` are the picked items whose `@<label>` is still in the text. A message from the
  queue also carries `queued: true`. `queue {item, items}`, `dequeue {item, items, reason:
  'sent'|'removed'|'edited'|'cleared'}`; `items` is the queue as it then stands. `stop`,
  `input {text}`, `attach {files, attachments}` (preventable, before the files are added; the ids
  already work with `setFile()` and `removeFile()`), `retry {id, file, attachment}` (Retry on a file
  that failed), `remove {kind: 'file'|'context', id, file?, chip?}` (after the reader removes one),
  `mention {item}`, `mentionaction {id, query, action}` (see Mentions), `command {item}` (the application's own item), `tool {id, tool}` (a copy of the tool as it
  stands, `pressed` included), `historyprevious`, `record {state: 'started'|'stopped'|'discarded'|
  'failed', file?, duration?, error?}` (preventable when `stopped`; see Voice).
- **Keyboard** — `submitKey: 'enter'`: Enter sends, Shift+Enter breaks the line;
  `'mod+enter'`: Cmd+Enter (Ctrl+Enter elsewhere) sends, Enter breaks the line. A key during an IME
  composition never sends. Escape closes the suggestions, otherwise discards a recording or takes a
  waiting message back (from anywhere in the composer), otherwise emits `stop` while busy (and is left
  alone when idle or when the run is not the reader's to stop, so a surrounding dialog can close). ArrowUp on an empty text emits
  `historyprevious`; `/` on an empty text opens the commands. In the suggestions, Up and Down move,
  Enter or Tab picks, Escape closes. Tools are ordinary buttons in the tab order (Enter or Space).
  With `queue`, the send key queues while busy. Tab reaches each queued row, a toolbar of Edit and
  Remove: Left and Right move between them, Home and End go to the first and last, and Delete on
  either removes the row. No key is bound on the document.
- **Tools** — icon buttons in the bar after Attach and Commands, each named by its `label` (also
  its `title` tooltip). A boolean `pressed` makes a toggle with `aria-pressed`, drawn with the
  neutral current fill and an edge; without it the tool is a plain button. Pressing one emits
  `tool`; the composer never changes `pressed` itself — call `setToolPressed(id, !tool.pressed)`.
  `setTools(tools)` redraws them, keeping the focus on the tool with the same id (on the text when
  that tool is gone or disabled). An entry without `id`, `label` or `icon` is left out, as is a
  repeated id; other fields on a tool are handed back in `tool`. `icon` is a built-in glyph name or
  one the application registered with `registerIcons()`. Tools are disabled with the composer.
- **Controls** — `controls: [node, …]` puts controls the application builds at the end of the bar,
  after the spacer and before Record and Send, in a quiet-fields region (`data-zx-fields="quiet"`),
  so a model picker and an effort picker sit beside Send. The composer only places them: it never
  listens to them, disables them (`setDisabled()` leaves them as they are) or destroys them. A ghost
  button among them is drawn as quietly as the tools, in the bar's small type and muted colour; a
  ghost `MenuButton` with `placement: 'top-end'` and `menuitemradio` items is the picker this is
  made for. The controls may shrink, so a label that truncates goes before Send would.
  `setControls(nodes)` replaces them all, keeping the focus on a control that stays (on the text when
  it leaves). A feature that brings one control adds it with `addControl(node, {order})` and takes it
  out with `removeControl(node)`, without knowing of the others: they stand in ascending `order` (0
  when omitted, and for `controls` and `setControls()`), equal orders as they came. Adding a control
  that is there moves it.
- **Voice** — `voice: true` adds Record, between the controls and Send, named "Record a voice
  message" with `aria-pressed`. A press asks for the microphone and records with `MediaRecorder`;
  meanwhile the button shows a red stop square, the elapsed time and a pulsing dot stand beside it
  (hidden from screen readers; the status says "Recording" once), Send is `aria-disabled`, and
  `record {state: 'started'}` fires. Pressed again, it releases the microphone and makes a `File`,
  "Voice message 1.webm" (`audio/webm`, or `.m4a` for `audio/mp4`), then fires `record {state:
  'stopped', file, duration}`: prevent it to keep the clip out (to transcribe it instead). Otherwise
  the clip is attached as any file is — `attach` fires, `maxFiles` holds, `accept` does not filter
  it, and no `attachments` is needed. Esc discards (`record {state: 'discarded'}`), as do
  `setDisabled(true)` and `destroy()` (silently). A refused or missing microphone releases the
  button, shows "The microphone is not available" as the hint until the next input, and fires
  `record {state: 'failed', error}`. Where the page cannot record — no `MediaRecorder`, or a page
  not served securely — the button is not drawn. Record is disabled while `maxFiles` files are
  attached.
- **Send** — one button that swaps its glyph, name and `aria-keyshortcuts` between Send and Stop.
  With `sendLabel` (`'Start task'`) it shows the glyph and that text, which is also its accessible
  name; while busy it reads `composer.stop` ("Stop"). In a composer narrower than 24rem (a phone, a
  side column) the text is visually hidden and Send is the square glyph again — the text stays its
  accessible name and its tooltip.
- **Queue** — with `queue: true`, the send key while busy adds the message to the queue and clears
  the composer; the button stays Stop and Escape still stops the run. A queued message keeps the
  text, files, mentions and context chips it had when it was queued. The queue shows at the top of
  the box as a list labelled "Queued (2)", each row with its text on one line, Edit and Remove, and a
  polite status says "Queued; sends when the agent finishes" once per message. When `setBusy(false)`
  ends busy, the first message is sent as a normal `send`, and the next waits for the next time busy
  ends. Nothing is sent while the composer is disabled, and what is being written stays in the text.
  A prevented `send` keeps the message first in line. Edit takes the text, files and mentions back
  into the composer, removes the row and emits `input`; when something is already written or
  attached it asks first through `Dialog.confirm`. At `queueLimit` the send key is refused, the
  message stays where it is, and the hint says why until there is room. Stop keeps the queue, so the
  next message goes when the application ends busy: call `clearQueue()` in the `stop` listener to
  drop it with the run. The queue is session state: it is not kept with the draft, and `destroy()`
  drops it. Only a sent message belongs in the conversation, so queued messages are not thread items.
- **Mentions** — the query is the text after the trigger up to the caret, with no whitespace;
  picking writes `@<label> `. An array is filtered by label prefix, word prefix, label substring,
  then id prefix or a word of the description, ignoring case and accents. A function answers the
  query itself; a stale Promise is ignored. `actions` are rows at the foot of the list, under a line,
  that do something instead: "Find a record…". They stay in view while the matches scroll, and stand
  alone when nothing matches; then none is highlighted until an arrow key moves to one, so Enter
  still sends. Picking one takes the typed mention out of the text, leaves the caret there and emits
  `mentionaction`; `insertMention({id, label})` then writes what was found as a mention, which `send`
  lists.
- **Commands** — opened in a `Launcher` the composer creates on first use and destroys with
  itself, which a press outside it closes (`lightDismiss`); an item with `items` opens a page. The commands keep the order given. A Commands button
  in the bar opens the same list for pointer and touch.
- **Files** — the Attach button, pasting files, and dropping files on the composer (the root shows
  `data-state="dropping"` and a drop label meanwhile) add attachments, filtered by `accept` and
  capped by `maxFileSize` and `maxFiles`. Files that one of them refuses are named in place of the
  hint, with the reason, and announced; that text goes with the next input, files, removal or sent
  message. The composer uploads nothing. It shows what the application reports for a file's id:

  ```js
  composer.on('attach', ({ detail }) => {
    for (const { id, file } of detail.attachments) {
      composer.setFile(id, { status: 'uploading' });
      upload(file, {
        onprogress: (percent) => composer.setFile(id, { progress: percent }),
        ondone: () => composer.setFile(id, { status: 'ready' }),
        onerror: (error) => composer.setFile(id, { status: 'error', statusLabel: error.message })
      });
    }
  });
  ```

  `status` is `waiting`, `uploading` or `processing` (the message waits; a spinner, or a line for
  `progress` 0–100), `ready`, `success` or `temporary` (it goes), or `error` (it does not go: the
  chip says `statusLabel` or "Failed" and offers Retry, unless `retry: false`). Keys left out are
  kept; a new `status` drops the last one's `progress` and `statusLabel`. A file that fails while the
  message waits takes it back and says so. An id that has gone changes nothing. `removeFile(id)`
  emits nothing. `thumbnails: true` draws attached pictures through a `blob:` URL, which a
  Content-Security-Policy has to allow for images; `setFile(id, {thumbnail: url})` sets one with or
  without the option.
- **Focus** — the box is a tray on the chrome tone; the text inside it is a field with the control
  edge and fill, and it alone draws the focus ring while it is typed into. The box, the chips, the
  queue and the bar never light up; Attach, Commands, the tools and Send ring only when they hold
  the focus themselves.
- **Accessibility** — the `<textarea>` keeps its textbox role. While suggestions show it carries
  `aria-autocomplete="list"`, `aria-controls` (the listbox) and `aria-activedescendant` (the
  highlighted `role="option"`), and a polite status says how many there are. Attachments and
  context chips are labelled lists, each chip with a button named "Remove <name>". Send is never
  disabled while the composer is live (it is `aria-disabled` when there is nothing to send), so
  the focus it holds survives a run ending. `setDisabled(true)` disables the text and the
  composer's own buttons and marks the root `data-disabled="true"` for styling; the root is not
  `aria-disabled`, because the application's `controls` stay operable. A toggled tool states itself
  with `aria-pressed`, not colour alone. The queue is a labelled ordered list; each row's toolbar
  is named by its text, and when a message leaves the queue the focus stays on the row, on the row
  now in its place, or in the text.
- **Draft** — with `draftKey`, the unsent text is kept through `storage('composer')`, restored
  when the composer is created without a `value`, and cleared on send and `clear()`.
<!-- /doc -->

<!-- doc:prompt-starters -->
### PromptStarters — starting points for an empty conversation

A labelled group of buttons, each with a title and, muted beneath it, its description or else its
text. PromptStarters only reports the pick and never sends anything: the application decides
whether a starter fills the composer or sends at once.

- **Constructor** — `new PromptStarters(null, options)` creates its own root; `new
  PromptStarters(element, options)` takes over an element and restores it on `destroy()`.
- **Options** — `items: [{id, title, text, description?, icon?}]`, `label` (the group's accessible
  name, English `Suggestions`), `columns: 'auto'|1|2`, `headingLevel: null`, `msg`. An item without
  `id`, `title` or `text` is left out, as is a repeated id; other fields on an item are handed back
  in `pick`. `text` keeps its spaces and line breaks, so a prompt can end where the person goes on
  writing.
- **Columns** — `'auto'` is two columns and one in a container narrower than 32rem, read through a
  container query, so it behaves the same in a split pane, a dialog or a phone. The root fills the
  width it is given.
- **Heading** — `headingLevel: null` keeps `label` for assistive technology only. A level draws it
  above the starters as a heading of that level, which then names the group.
- **Methods** — `setItems(items)` (the focus on a starter stays on the starter with the same id;
  emits nothing), `destroy()`.
- **Events** — `pick {item}`, with a copy of the starter as given.
- **Keyboard** — each starter is a button in the Tab order, pressed with Enter or Space. There are
  no custom keys.
- **Accessibility** — the root is `role="group"`. Each button is named by its title and described
  by the line beneath it. The line is clamped to two lines on screen; its whole text stays the
  description. Without items the group is hidden.

```js
const starters = new PromptStarters(null, {
  items: [
    { id: 'reply', title: 'Draft a reply', text: 'Draft a short, friendly reply to this customer:\n\n' },
    { id: 'review', title: 'Prepare the review', text: 'Summarise this week’s escalations.', icon: 'list' }
  ],
  onpick: ({ detail }) => composer.setValue(detail.item.text).focus()
});
```
<!-- /doc -->

<!-- doc:approval-card -->
### ApprovalCard

A request that holds an agent's run until a person answers it: what the agent wants to do, what
will happen, a preview of what it produces, and Approve, Edit, and Reject. Answered, it is the
record of what was decided, by whom, and when, and says what became of it. The card never acts on
its own — it emits the answer, and the application carries it out.

- **Options** — `title`, `description`, `icon: null` (an icon name for the tinted tile), `tone:
  'blue'` (`slate|blue|teal|green|amber|orange|red|pink|violet`), `agent: null` (the asking
  agent's AgentAvatar face in place of the tile — `{seed?, name?, tone?, body?, eyes?, material?}`
  or `true`; it looks up at you while the request waits and rests once answered), `headingLevel: 3`,
  `status: 'pending'|'approved'|'applying'|'failed'|'rejected'|'expired'`, `statusNote: null` (one
  line on the status: how far it is, why it failed), `link: {label, id?, href?, icon?}|null` (to the
  result, beside the state), `collapsible: false` (one line once answered), `details: Node|Block[]|null` (recipients,
  amounts, records), `preview: {label, content: Node|Block[]}|null` (behind a disclosure; `blocks`
  is accepted for `content`, as the thread model spells it), `fields: Record<string,
  FieldOptions>|null` (the Edit form — no fields, no Edit), `values: {}`, `confirmText: null`,
  `reason: 'optional'|'required'|'none'` (whether Reject asks why), `answeredBy: null` (the verdict's
  "you" when null), `answeredAt: null` (local ISO date-time or Date), `edited: false`,
  `editedKeys: null` and `rejectReason: null` (for a card restored from a record), `now: null`
  (a `() => Date` clock), `keys: true`, and `msg`.
- **Edited values** — `edited: true` lists every field under "Edited by you"; `editedKeys:
  ['subject']` lists only those (in field order) and on its own marks the card edited. The card's
  own Edit flow keeps `editedKeys` as the union of every save so far, so a restored card and a
  card edited in place list the same thing.
- **Events** — `approve {values}`, `edit {values, changed, editedKeys}`, `reject {reason}`, all
  **preventable** (on the component or on the bubbling `zx-*` event). Unless `approve` or `reject`
  is prevented the card moves to its answered state; a saved `edit` keeps it pending and adopts
  the values. `changed` names the fields this save changed. `editedKeys` is the union the card
  will list (null when it lists every field), so the application can store it with the record.
  Prevent an answer to refuse or defer it, then settle the card with `setStatus()`; a listener that
  settles it at once needs no `preventDefault()`. `open {link}` when the link is activated
  (preventable: the browser then stays; a click with a modifier on an `href` is the browser's alone),
  `toggle {open}` when the reader folds or opens the card.
- **Methods** — `update(partial)` changes any of `title`, `description`, `icon`, `tone`, `agent`,
  `statusNote`, `link`, `collapsible`, `details`, `preview`, `fields`, `values`, `confirmText`,
  `reason`, `edited`, `editedKeys` in
  place (see below); `expand()`, `collapse()`, `isCollapsed()`;
  `setStatus(status, {by?, at?, reason?, note?})` (emits nothing; `at` defaults to
  now; `note` is the status's line, and a new status without one clears it;
  closes any of the card's open dialogs; a status that is not one of the six never offers the
  answer again — an answered card keeps its answer, a pending one shows `expired`, and the console
  names the status), `getStatus()`, `getValues()` (a copy, edits
  included), `getEditedKeys()` (`[]` when not edited, `null` when every field is listed),
  `focus()` (the root is `tabindex="-1"`, so a thread can move focus to a request when a run
  starts waiting; it is a container and draws no focus ring), `handleKey(event)` → `boolean`, and
  `destroy()` (also destroys the card's dialogs, including an open confirmation).
- **Update in place** — `update()` is for a request the agent revises while it waits, or a record
  that changed. It redraws only what changed: values equal to what is drawn (compared by content,
  so a fresh copy of the same blocks or fields counts as equal) are left alone, and focus stays
  where it was. When the focused control goes away (Edit when `fields` go, the preview toggle when
  `preview` goes), focus moves to the card. A change closes a dialog only when the dialog no
  longer applies: new `fields` close the Edit form, a new `reason` closes the Reject dialog, a new
  `confirmText` closes the typed confirmation without approving. An open Edit form stays open over
  new `values`. Status goes through `setStatus()`. `update()` emits nothing.
- **Approve** — with `confirmText`, Approve first opens `Dialog.confirm({confirmText, danger:
  true})` titled with the card's title; only a confirmed approval emits `approve`.
- **Reject** — `reason: 'optional'` asks in a dialog with a textarea and accepts an empty answer;
  `'required'` keeps the Reject button disabled until the reason is non-empty; `'none'` rejects at
  once with `reason: ''`. Mod+Enter submits the Reject and Edit dialogs.
- **After the answer** — `applying` and `failed` say how an approved action goes:
  `setStatus('applying', {note: 'Sending 3 emails'})`, then `approved` or `failed` with the reason.
  Both keep who approved it and when. The six are fixed: name what the application's own states add in
  the note.
- **Collapsible** — with `collapsible: true` a card folds to one line when it is answered: tile, title,
  note, link and state. The whole line opens it in place, to everything it held, and a disclosure
  button at its end does so for the keyboard. What becomes of the answer leaves it as the reader has it;
  `setStatus('pending')` opens it.
- **Answered state** — no actions; the line under the title becomes the verdict ("Approved by you
  at 10:31"; the date is added when it is not today, by the `now` clock); the edited values and
  the reason (as a quote) stay. An answer given on the card, or a `setStatus()` without `at`,
  takes its time from `now`. `data-state` is the status, and the state pill is a `statusIcon()`
  glyph plus its word (waiting, done, in progress, failed, skipped, stopped glyphs for pending,
  approved, applying, failed, rejected, expired).
- **Keyboard** — A approves, E edits, R rejects, only while focus is inside the pending card, not
  in a text control, with no modifier held, and while none of the card's dialogs is open. The card
  binds no document key: an application that wants them from elsewhere forwards the event to
  `handleKey(event)`, which returns true and prevents the default when it used the key.
  `keys: false` stops the card listening on itself (and drops the key hints on its buttons).
- **Accessibility** — `role="group"` labelled by the title heading and described by the
  description and the state line; a pending card says "The run is paused until you answer."
  (message `approvalCard.paused`). The preview toggle follows the APG Disclosure pattern.
- **Consequence comes from the application** — whether an action needs `confirmText` (or
  `reason: 'required'`) is decided by the application from the tool the action triggers. It is
  never taken from model output: an agent that could set its own confirmation could also waive it.
<!-- /doc -->

<!-- doc:run-trace -->
### RunTrace

What an agent did during a run: a one-line summary ("Worked for 41 s · 5 tool calls · 9 sources ·
1 retry") that opens into a timeline of its steps. A tool call opens to the arguments it was made
with and what came back; a retry is drawn under the call it repeats; a hand-off shows both agents.
The same component draws a plan: `task` steps under a `label` of the plan's own, the people's
`ask` and `decision` steps among them, chosen one at a time with `selectable`. The trace changes
only when the application calls `setSteps()`, `upsert()` or `setLabel()`.

- **Options** — `steps: []` (`TraceStep[]`, in the order they started), `open: false` (the step
  list starts open), `label: null` (text the summary reads instead of the computed line — "Close
  September · 2 of 5 done"; every state but done still follows it as a word, "· Running"),
  `authors: {}` (who the steps' `actor` and `to` keys name), `showArguments: true`,
  `maxResult: 4000` (characters of a result shown before a "Show all" button; 0 shows every
  result whole), `summary: true` (false: no summary line, the list always shows — for a run panel
  whose state is told beside it), `kindIcons: null` (whether a step leads with its kind's glyph;
  null hides them for a plan whose steps are all `task`s), `selectable: false` (every step can be chosen, see Events), `ticking: false`
  (a running step that has `at` counts its time once a second, on from its `ms` when it was
  resumed), `now: null` (`() => Date`, the
  clock `ticking` counts against, for an application whose world is fixed on another date; real
  time when null), `formatTime: null` (`(at) => string`, how a step's start time is written;
  "10:31:05" when null), `icons: {}` (glyph per step kind over the built-in `search`→search,
  `read`→file, `query`→table, `write`→type, `run`→code, `call`→gear, `handoff`→link-2,
  `think`→dots, `task`→list, `ask`→mail, `decision`→check), `msg` (`runTrace.*` and the
  `agent.status.*` words).
- **Methods** — `setSteps(steps)` (open steps stay open, focus stays on its step),
  `upsert(step)` (replaces the step with the same `id` and redraws only that step, keeping its
  retries, its open state, and focus on its row or links; a new step is appended, under the step
  it repeats when it has `retryOf`), `setLabel(text|null)` (null or `''` goes back to the computed
  line), `expand(id?)` (opens the list, and that step), `collapse(id?)` (closes the list, or only
  that step), `reveal(id)` (opens the list and the step, scrolls to it, focuses its row and marks
  it `data-state="revealed"` for 2 s; the scroll jumps under reduced motion), `getSteps()`,
  `isOpen()`, `destroy()` (also stops the clock).
- **Events** — `toggle {id, open}` whenever the list (`id: null`) or a step opens or closes, from a
  click or a method; `reveal {id}`; `open {step, ref}` when one of a step's links is activated
  (copies; the application opens what the `ref` names); `select {id}` in a `selectable` trace when
  the reader activates a row with nothing to open, or opens a step's disclosure (not from
  `expand()` or `reveal()`, so an application can answer `select` with them).
- **Rendering** — while a step runs the summary reads "Working…" with the step's `doing` line, and
  the step shows "Reading the policy…"; with `ticking` and an `at`, its end shows how long it has
  run ("41 s", "1 min 42 s"). A waiting or blocked run says so and names the step ("Blocked after
  12 s · 3 tool calls"); paused, stopped and failed runs say so first ("Failed after 12 s · 3
  tool calls"); a run no step of which has started reads "Not started · 6 steps". Counts are left
  out at zero, and `think`, `handoff`, `task`, `ask` and `decision` steps are not tool calls. Each
  step's muted meta line follows its label and wraps under it only when narrow: the `count`, a
  search's `sources`, the actor's name, the start time (`<time>`, tabular figures) and the
  `tokens` it used ("912 tokens"), each only when present. A step's `refs` (`ItemRef[]`, `{id,
  label, icon?, entity?, disabled?}`) are quiet underlined link buttons under its words, with the glyph
  when `icon` is set; one with `disabled: true` is text. A step with `args`, `result`, `error` or `detail` is a disclosure holding the tool
  name (mono), the detail, the arguments (pretty-printed when they parse as JSON, verbatim
  otherwise) and the result or the error, each in a `<pre>` with a copy button, a Tab stop while
  its text scrolls. A
  `handoff` step reads "Finance agent handed over to Collections agent" beside both authors'
  avatars joined by a dotted line — round for a `person`, a rounded square for an agent or a
  model, and an agent author with `face` as its still `AgentAvatar` — and its own label moves to
  the meta line.
- **Accessibility** — the summary and every step with content follow the APG Disclosure pattern
  (`aria-expanded`, `aria-controls`); in a `selectable` trace a step without content is a plain
  `<button>`. A step's links are buttons beside its row, never inside it, so no control holds
  another; each is reached with Tab. The running step carries `aria-current="step"`. Every state
  is a glyph and a word: visible for waiting, blocked, failed, stopped, skipped and queued steps
  (blocked and failed in the danger tone), visually hidden beside a finished step's duration and a
  running step's "…ing" line. The running glyph pulses only without a reduced-motion preference.
  The clock is one interval for the whole trace, running only while a counting step is in the open
  list and the page is visible. The trace has no live region; the thread it sits in announces
  milestones.
- **State** — the root's `data-state` is the run's state (`running`, `waiting`, `blocked`,
  `paused`, `stopped`, `failed`, `queued`, `done`), and it is hidden while it has no steps. Each
  step's `<li>` carries `data-kind` and `data-status`.
<!-- /doc -->

<!-- doc:source-list -->
### SourceList

The sources an answer cites: a numbered chip (or row) for each, naming its site or title, with a
card of its title, where it is, and the passage used on hover and focus. It never loads a favicon,
a thumbnail, or any other remote resource.

- **Options** — `sources: []` (`Source[]`, numbered in order as the answer's `[n]` markers are),
  `label` (the visible label naming the list, by default the `sourceList.label` message; `''` or
  `null` drops it and names the list with that message), `layout: 'chips'|'list'` (`list` gives each source a row with
  its title and site), `numbered: true`, `icons: {}` (glyph per kind over the built-in
  `web`→link-2, `file`→file, `record`→table, `call`→gear), `msg`.
- **Methods** — `setSources(sources)` (focus stays on the same source), `highlight(n)` (a number is
  the 1-based position, a string an `id`: scrolls to it, focuses it, and marks it
  `data-state="highlighted"` for 2 s — the answer to a BlockView `cite`), `getSources()`,
  `destroy()`.
- **Events** — `select {source, n}`, **preventable** (on the component or on the bubbling
  `zx-select`). Unprevented, a `web` source opens its `href` in a new tab with
  `noopener,noreferrer`, and only when `safeHref()` accepts it and it is an absolute `https:` URL;
  the card shows that host. Every other kind is the application's to act on, for example
  `runTrace.reveal(source.call)`.
- **Accessibility** — each source is a native `<button>` named "Source 1: bank.example" (the
  visible number and name, plus visually hidden words); its card is a `Tooltip`, so it is the
  button's description while open. The list is an `<ol>` labelled by the visible label. It is not
  a landmark, so a thread with many answers does not repeat a "Sources" region.
- **Privacy** — the pure `sourceHref(source)` returns the only address a source may open, or null;
  nothing is fetched to draw a source.
<!-- /doc -->

<!-- doc:kernel -->
### Core helpers

- **Component** — the base class: `on`/`off`/`once`/`emit`, `listen`, `toElement`, `msg`,
  `destroy`, and the static `Component.from(el)`. Options are merged over the class's
  `static defaults`; a key passed as `undefined` keeps its default (also inside `msg`), `null`
  overrides it. `msg(key, ...args)` always returns text: the
  instance's `msg` option (a `{[lang]: {…}}` table for the active language, then flat keys), else
  the host translator, else the class's built-in `msg` defaults, else the default English
  catalogue, and only then the key itself; `%1`, `%2`, … are filled from `args`.
- **DOM** — `h(tag, props, ...children)`, `h.raw(html)`, `htmlEscape`, `resolveElement`.
  `__(tag#id.class, properties, content)` is Zx's compact DOM builder and public alias for
  `compactElement()`. It preserves `D*` data, `S*` style, boolean/built-in property, attribute,
  and legacy `on*` callback rules while keeping content text-safe. `applyCompactProperties`,
  `appendContent`, `appendCompact` (parent return), `appendCompactChild` (child return), and
  `fragment(...children)` are the pure forms.
- **Compact events** — `onCompactEvent`, `offCompactEvent`, and `fireCompactEvent` share one
  newest-first handler registry. Existing `DOM.on/remEvt/fireEvt` methods can delegate to this
  triad. Zx never installs globals or alters DOM prototypes; applications decide whether to expose
  these functions globally or compose them into their own UI and routing layer.
- **Icons** — `icon(name, {size, label})`, `icons`, `iconAliases`, `iconNames()`, and `ICON_SIZE` (one size per role); see the
  Icons section — bundled inline SVG by default, Font Awesome after an opt-in.
- **Positioning** — `position(anchor, floating, {placement, offset, flip, matchWidth})` →
  `{update, hide, destroy}`. It anchors a manual popover with CSS anchor positioning where the browser
  supports it and a scroll/resize-tracked fallback where it does not. Options are resolved once,
  so changing a placement means `destroy()` and a fresh `position()` call. `hide()` hides the
  popover and stops tracking but keeps its anchor, inline style and `popover` attribute, so an exit
  keeps its geometry; call `destroy()` once the exit is over (`afterMotion`). In between the element is
  `aria-hidden`, so a test that looks something up by role finds it in open overlays only; Modal,
  Dialog, Sheet and Launcher do the same while they leave. The floating element
  carries `--zx-position-origin`, the point on its edge facing the anchor, measured when shown;
  `data-zx-overlay="anchored"` on it takes the shared grow-and-shrink motion from `styles/base.css`.
- **i18n** — `setTranslator`, `setLanguage`, `getLanguage`, `translate`, `translatePlural`, `printf`, and
  `defaultMessages`, the frozen English catalogue of every component key (`table.empty` → "No
  records") that a host copies as the starting point for a locale.
- **Dates** — `formatDate(d, fmt, {locale})`, `parseDate(s, fmt)` (tokens
  `%d %m %Y %y %H %M %S %a %A %b %B %s`), `clampDate`, `isSameDay`, `addDays`, `addMonths`,
  `getWeekStart`. A supported explicit `locale` takes precedence over `getLanguage()`, then
  English. Names and abbreviations come from `Intl`, preserving regional differences.
- **Keyboard** — `focusTrap`, `rovingTabindex`, `typeahead`.
- **Motion** — `prefersReducedMotion(element?)` → boolean, and
  `watchMotion(element, fn, {signal?, immediate?})` → disposer, for code that animates in script;
  `afterMotion(element, fn, {subtree?, signal?})` → canceller runs clean-up once the element's exit
  has finished — at once under reduced motion or when nothing is running.
  `animate(element, keyframes, {duration?, easing?, delay?, fill?, composite?, signal?})` →
  `Animation|null` is `Element.animate()` with token names (`'fast'|'base'|'slow'`,
  `'standard'|'enter'|'spring'|'drawer'`) read where the element is; it starts nothing under reduced
  motion. `flip(container, mutate, {items, duration?, easing?, max?, from?, enter?, signal?})` →
  `Promise` runs a change and moves the items it displaced — `items()` returns `[key, element]` pairs,
  read before and after — from where they were to where they are, by `translate`; new items go to
  `enter`, more than `max` (60) moving lands at once. See Theming.
- **Utils** — `debounce`, `uid`, `deepMerge`, `isElement`, `clamp`, `toArray`.
<!-- /doc -->

<!-- doc:icons -->
### Icons — bundled glyphs or Font Awesome

`icon(name, {size, label, class, style, family, fixedWidth})` returns an element: an inline `<svg>`
from the bundled set, or an `<i>` carrying Font Awesome classes. Both get `class="zx-icon"`, so
component CSS styles either. Zx renders the bundled glyphs by default and **never loads anything on
its own** — Font Awesome is an opt-in an application makes.

```js
import { loadFontAwesome, useFontAwesome, registerIcons } from '/assets/zx.esm.js';

await loadFontAwesome({ kit: 'ae8320b210', style: 'duotone' });  // injects the kit, switches over
useFontAwesome();                          // page already carries Font Awesome; no network
registerIcons({ rocket: ['0 0 512 512', 'M…'] });            // a filled glyph (Font Awesome paths)
registerIcons({ anchor: ['0 0 24 24', 'M12 6v16…', 'stroke'] });  // an outline glyph (Lucide paths)
```

- `loadFontAwesome(kit | {kit, style, family, fixedWidth, activate})` — injects the kit script once
  per URL (a kit token expands to `https://kit.fontawesome.com/<token>.js`), adopts a kit the page
  already embeds, then switches the renderer. Rejects if the script fails; kits only load on the
  domains configured in the Font Awesome account.
- `useFontAwesome(opts)` / `useBuiltinIcons()` / `configureIcons(opts)` / `getIconConfig()` —
  switch or read the renderer without touching the network.
- `iconNames()` lists every name `icon()` renders as an inline glyph: the bundled set, the glyphs
  added with `registerIcons()`, and the aliases. A bare name that is not in the list renders the
  placeholder. `icons` is the bundled table and `iconAliases` the frozen `alias → bundled name`
  table. An alias is listed beside the glyph it draws, so the list holds more names than glyphs;
  for one entry per glyph, as in an icon gallery, leave them out:
  `iconNames().filter((name) => !Object.hasOwn(iconAliases, name))`.
- `registerIcons(map)` adds or replaces inline glyphs. `[viewBox, path]` is a filled shape — the
  form Font Awesome path data comes in. `[viewBox, path, 'stroke']` is an outline drawn with the
  bundled pen; its stroke scales with the view box, so a 24-unit outline set such as Lucide renders
  exactly like the bundled glyphs. Anything else throws `TypeError`.

**The bundled set is outline.** The inline glyphs are Lucide icons (https://lucide.dev, ISC licence;
the notice is in `src/core/icons.js`) on a 24-unit grid: `fill="none"`, `stroke="currentColor"`,
round caps and joins, a stroke of 1.75 units — about 1.2px at the default 16px, the weight of
13–14px interface text — and never thinner than one pixel, so 11–13px glyphs stay legible. The
names are Zx's own (`gear`, `dots`, `warning`, `success`, `drag`, …), not Lucide's. Colour follows
`currentColor`; muting an icon is the caller's choice. The paint sits on the `<svg>` as attributes,
so CSS on `.zx-icon` overrides it — `fill: currentColor` turns an outline into its solid form, which
is how a state such as a set star or a liked heart is shown without a second glyph.

**Names decide their own renderer.** A bare name (`'check'`) follows the active provider, and the
built-in names are translated to their Font Awesome counterparts (`x` → `fa-xmark`, `search` →
`fa-magnifying-glass`, `warning` → `fa-triangle-exclamation`, …), so component code never changes.
A bare name may also be an alias, under either renderer: `archive` → `box-archive`, `edit` →
`pen-to-square`, `settings` → `gear`, `clear` → `x`, `checked` → `check`, `question` → `info`,
`range` → `filter`, `fields` → `list`, `grid` → `table-cells-large`. A glyph an application
registered under the alias name itself wins over the alias, which is also how an alias is changed.
Prefixes override: `'fa:user'`, `'fas:user'`/`'regular:user'`/`'duotone:user'`/`'thin:user'`,
`'kit:custom-notes'` (custom kit icons), `'builtin:check'` (force the inline SVG). A literal class
list — `'fa-sharp fa-solid fa-user'` — is used verbatim. Unknown names under Font Awesome are
passed through to the kit, which resolves them in the browser.

**An unknown *built-in* name does not throw.** Icon names routinely arrive from a server, and one
unconfigured name must not take down the screen it appears on, so it renders an empty `<svg>` of
the requested size — layout does not shift — carrying `data-zx-icon-missing="<name>"`, and reports
itself once per distinct name through `console.warn`. Pass `icon(name, { strict: true })` for the
old `RangeError`, at a call site that can afford to fail: a test, or a build-time check.

Font Awesome elements are sized with `font-size` and occupy 1em; bundled SVGs use width/height
attributes (default 16). Both honour `label` (`null` ⇒ `aria-hidden`, otherwise `role="img"` +
`aria-label`).

**Size an icon by its role.** `ICON_SIZE` names one pixel size per role, so every chevron, every
dismiss ×, and every check renders alike wherever it appears, and a call site says what a glyph is
for rather than how big it is: `icon('chevron-down', { size: ICON_SIZE.chevron })`. The components
use it throughout; use it in application code too, and never write a number for one of these roles.

- `ICON_SIZE.control` (16) — the default: an icon that is a control's content or leads its label.
- `ICON_SIZE.chevron` (14) — dropdown, disclosure, and reorder chevrons; calendar and pager
  arrows; breadcrumb separators.
- `ICON_SIZE.dismiss` (14) — the × that clears a field, closes a tab, dialog, or message, or
  removes a row.
- `ICON_SIZE.check` (14) — the check of a selected option, a pressed toggle button, or a completed
  step.
- `ICON_SIZE.sort` (14) — the sort-direction arrow beside a column heading.
- `ICON_SIZE.chip` (12) — any glyph inside a chip or token, its remove × included.
- `ICON_SIZE.marker` (8) — a glyph drawn inside a small status marker.

Several roles share a value and are named apart so one can change on its own. At 14px and below an
outline is drawn with a one-pixel line, so the indicator roles also share a stroke weight. A text
character is never a stand-in for an icon: draw "×", "✓", or an arrow with `icon()`.
<!-- /doc -->

<!-- doc:helpers -->
### Helper functions

Standalone exports with no DOM ownership and no lifecycle, importable individually from the same
entry point as the components. See also the Kernel section for `Component`, `h`, `icon`, and
`position` — the substrate the components themselves are built on.

- **Dates** — `formatDate(date, fmt, {locale})`, `parseDate(str, fmt)` (returns `null` when the
  string does not match, so it doubles as a validator), `clampDate(date, min, max)`,
  `isSameDay(a, b)`, `addDays(date, n)`, `addMonths(date, n)`, `getWeekStart(lang?)` → `0` (Sunday)
  or `1` (Monday). strftime-style tokens: `%d %m %Y %y %H %M %S %a %A %b %B %s`. Month and weekday
  names come from `Intl` in a supported explicit `locale`, then `getLanguage()`, then English.
  Regional English tags keep their own abbreviations and conventions. Explicit locale names take
  precedence over host date-name translations; without an explicit locale those translations apply.
  Short names use `Intl` unless a host supplies the corresponding short-name key.
- **Numbers, money and time** — `formatNumber(value, {locale, decimals, minDecimals, maxDecimals,
  group=true})`, `formatCurrency(value, currency, {locale, decimals})`, `formatPercent(value,
  {locale, decimals=0})` (takes a fraction, so `0.42` → `42%`), `formatFileSize(bytes, {locale,
  decimals=1, standard='iec'})` (`'iec'` → KiB/MiB/GiB in steps of 1024, `'si'` → kB/MB/GB in steps
  of 1000; `0` → `'0 B'`, trailing zeros dropped), `formatRelativeTime(date, {now=new Date(),
  locale, numeric='auto'})` (picks the largest sensible unit from second to year; accepts a `Date`,
  Unix seconds, or an ISO string). A supported explicit `locale` takes precedence over
  `getLanguage()`, then English, so `setLanguage()` drives all five when no usable option is given.
  Nothing throws: `null`, `undefined` and `NaN` all format as
  `''`, an invalid currency code falls back to plain number formatting, and every `Intl` instance
  is cached because tables call these once per cell.
- **Utilities** — `debounce(fn, ms)` (trailing edge, preserves `this`), `throttle(fn, ms,
  {leading=true, trailing=true})` (its rate-limiting counterpart: runs at most once per interval
  and replays the latest arguments on the trailing edge), `uid(prefix='zx')` (unique
  per page load, safe as a DOM id), `deepMerge(a, b)` (never mutates either input; replaces arrays
  rather than concatenating), `clamp(n, min, max)`, `toArray(value)` (null → `[]`, string → single
  entry, iterable/array-like → array), `isElement(value)` (cross-realm safe).
- **Collections** — `groupBy(items, key)` → `Record<string, T[]>` ordered by first appearance;
  `sortBy(items, ...keys)` returns a **new** array and never mutates its input, taking a property
  name, a `'-name'` prefix or a `{key, dir}` object for descending, or an accessor function,
  comparing digit runs numerically and always sorting `null`, `undefined` and `NaN` last in either
  direction; `uniqueBy(items, key?)` keeps the first occurrence.
- **Escaping** — `h()` rejects `innerHTML`, `outerHTML`, and `srcdoc` properties regardless of
  casing, and sanitizes `href` through `safeHref`. `htmlEscape(str)`, and `h.raw(html)` as the only
  sanctioned `innerHTML` path, for
  component-generated markup only. `escapeRegExp(value)` makes user input safe as a literal
  pattern, and `highlightMatch(text, query, {className='zx-mark'})` → `DocumentFragment` wraps
  every case-insensitive occurrence in a `<mark>` built from text nodes, with no `innerHTML`
  involved — the pairing every filtering list wants.
- **Storage** — `storage(namespace, {area='local'})` → `{get, set, remove, keys, clear, migrateLegacy}`, a
  namespaced JSON-encoded view of `localStorage` (or `sessionStorage` with `{area: 'session'}`).
  Keys are written as `zx2:<namespace length>:<namespace>:<key>` (UTF-16 string length), so names
  containing colons cannot overlap. `clear()` empties only its own namespace; `keys()` reports
  namespace-relative names. To retain values from the earlier `zx:` format, call
  `migrateLegacy(['known-key'])` before reading them. It copies only the exact keys you name, only
  when they contain valid JSON and the current key is absent, and returns the names copied.
  Legacy values are never deleted. Migration is recorded once per key, including missing keys;
  removing or clearing a migrated value does not restore it on the next load. Invalid legacy JSON
  remains retryable. Built-in persisted components migrate their own known keys automatically.
  `get(key, fallback)` returns the fallback both for a missing key and for unparseable JSON, and
  `set()` drops values JSON cannot represent rather than throwing. When the area is missing or
  refuses a write — private browsing, a full quota, cookies disabled — the view degrades silently
  to an in-memory map for the life of the page, so callers never need a `try`/`catch`.
- **Export** — `toCsv(rows, columns, {delimiter=',', header=true, newline='\r\n'})` serialises to
  RFC 4180: fields containing the delimiter, a quote, CR or LF are quoted with inner quotes
  doubled, `Date`s become ISO strings, `null`/`undefined` become empty fields, and text starting
  with `=`, `+`, `-` or `@` is prefixed with a tab so spreadsheets treat it as text rather than a
  formula (numbers are exempt, so negative amounts survive). `columns` accepts plain id strings or
  `{id, label, value(row)}` descriptors. `downloadBlob(filename, data, {type})` saves through a
  temporary object URL, prepending a UTF-8 BOM for `text/csv` so Excel reads it as UTF-8;
  `copyToClipboard(text)` → `Promise<boolean>` uses the async Clipboard API and falls back to a
  hidden textarea, never rejecting.
- **Translation** — `setTranslator(fn)`, `setLanguage(lang)`, `getLanguage()`,
  `translate(key, args)`, `printf(str, args)` (`%1`, `%2`, … placeholders), `defaultMessages`.
  Every component resolves its built-in strings through `msg()`, so one translator covers the
  library: per-instance `msg` option → `setTranslator()` function → the component's built-in
  defaults → the default English catalogue → the key. The translator answers one key at a time;
  null, undefined, or the key itself means "not translated" and English shows, so an application
  without a translator never sees a raw key. `defaultMessages` is that catalogue — copy it to
  start a locale (`setTranslator((key) => de[key])`), or install the German one below.
  `setLanguage()` also selects the language table of a `msg` option and drives locale-dependent
  behaviour such as the first day of the week and the month and weekday names `formatDate()` writes.
  `translatePlural(key, count, args, {locale}?)` and `component.msgPlural(key, count, ...args)`
  select cardinal forms using `Intl.PluralRules`. Pass the finite numeric count separately from
  display arguments: `translatePlural('items', 2, ['two'])`. At each message source, resolution
  tries `items.<category>`, `items.other`, then `items` (including a legacy alias). Instance overrides
  precede the host translator, inherited component messages, and English defaults. English fallback
  selects its category using English rules. Existing unsuffixed overrides remain valid.
- **Keyboard** — `focusTrap(container)` → `{activate, deactivate}` confines Tab to a container;
  an empty trap focuses its boundary, temporarily adding `tabindex="-1"` when needed and removing
  it on deactivation. Deactivation restores the previous focus when it is still connected.
  `rovingTabindex(container, itemSelector, {orientation, wrap, rtl: 'auto'})` → `{focusFirst,
  focusLast, destroy}` keeps one tab stop in a group — horizontal arrows follow `dir="rtl"`, and a
  text field, select, or contenteditable item keeps Home/End and its arrows (an arrow leaves a text
  field only from the edge of its text); toggling a `<fieldset disabled>` around items inside the
  container moves the tab stop off them. Removed items regain their original tabindex and are
  released; reinserted items use their new baseline. `typeahead(getItems, onMatch)` →
  `(event|string) => void` resolves buffered printable keystrokes to an item (500 ms buffer,
  repeated-letter cycling).

#### Locales

[Open the Locales guide](https://zx.zeyos.com/docs.html#getting-started/locales).

Its [live language-switching example](https://zx.zeyos.com/docs.html#getting-started/locales/try-language-switching)
offers English, German, and an application-owned French catalogue. Edit the name, record, and
count to try positional/named variables, plural forms, and number formatting. Switching preserves
the input values and recreates the translated Select. French intentionally omits `table.empty`
to demonstrate English fallback. The embedded example has its own language state, and its running
source and catalogues are available under Code.

##### Language, locale, and catalogue

Zx ships English and German interface messages. Other languages can be supplied by the application.
Locale tags such as `en-GB`, `de-AT`, and `fr-CA` describe language and regional conventions; adding a
tag to a picker does not install a translation.

- `setTranslator(fn)` supplies the words. The function receives a flat message key and returns its text.
- `setLanguage(tag)` selects the active language for plural rules, default formatting, and language-specific `msg` tables. It does not load a catalogue or change the page's HTML `lang` attribute.
- `locale` selects formatting on helpers and components that expose this option. It does not select translated interface messages.
- `displayLocale` controls the names shown by Select.locale() and Select.country(), independently of their selected value.
- `msg` overrides messages for one component. Application labels, record values, and server text remain application-owned.

##### Enable a shipped language

Install the catalogue and language before creating components:

```js
import { setLanguage, setTranslator } from '@zeyos/zx';
import { de } from '@zeyos/zx/locales/de.js';

setTranslator((key) => de[key]);
setLanguage('de-AT');
document.documentElement.lang = 'de-AT';
```

This uses German messages with Austrian formatting conventions. `setTranslator(null)` restores
English message fallback; call `setLanguage('en')` as well to return formatting to English.
`en` from `@zeyos/zx/locales/en.js` is the frozen `defaultMessages` object. The optional
`@zeyos/zx/locales/index.js` exports `en`, `de`, and the frozen `locales` manifest. Importing that
manifest includes both catalogues; the main entry does not load German automatically.

##### Add a new language

Create an application-owned module, for example `app/locales/fr.js`, served at `/app/locales/fr.js`.
This intentionally partial example translates two Select messages:

```js
export const fr = Object.freeze({
  'select.none': 'Aucune sélection',
  'select.empty': 'Aucun résultat'
});
```

```js
import { setLanguage, setTranslator } from '@zeyos/zx';
import { fr } from '/app/locales/fr.js';

setTranslator((key) => fr[key]);
setLanguage('fr-FR');
document.documentElement.lang = 'fr-FR';
```

Use `defaultMessages` as the inventory of built-in keys to translate. Keep their placeholders,
including each plural form's placeholders, and test the controls and accessible labels that your
application uses. A partial catalogue should return `undefined` for untranslated keys so Zx can
apply its English fallback with English plural rules. Do not fill a partial non-English catalogue
by spreading `defaultMessages` into it. `null` and an echoed key also mean “no translation”; an
empty string is an intentional empty translation.

Application catalogues need no change to Zx or its shipped manifest. Keep a registry of the languages
your application actually supports, and pass those tags to Select.locale().

##### Regional variants and catalogue lookup

The application chooses how a regional tag maps to a catalogue. Zx does not automatically search
`de-AT`, then `de`, inside your translator. Reuse a language catalogue, or create regional overrides:

```js
import { setLanguage, setTranslator } from '@zeyos/zx';
import { en, de } from '@zeyos/zx/locales/index.js';

const deAT = Object.freeze({ ...de, 'table.empty': 'Keine Einträge' });
const catalogues = { en, de, 'de-AT': deAT };

function applyLocale(tag) {
  const locale = Intl.getCanonicalLocales(tag)[0];
  const language = new Intl.Locale(locale).language;
  const catalogue = catalogues[locale] ?? catalogues[language];
  setTranslator(catalogue ? (key) => catalogue[key] : null);
  setLanguage(locale);
  document.documentElement.lang = locale;
}

applyLocale('de-AT');
```

Here `en-GB` reuses English messages, while `de-AT` keeps its regional override. This function expects
a valid BCP 47 tag; picker values are already canonical. General locale APIs use hyphenated tags.

##### Message keys and interpolation variables

Use flat string keys for your own messages. A dotted key is a name, not a nested object path.
Positional placeholders are `%1`, `%2`, and so on; named placeholders use `%name%`:

```js
import { setLanguage, setTranslator, translate } from '@zeyos/zx';
import { de } from '@zeyos/zx/locales/de.js';

const messages = Object.freeze({
  ...de,
  'app.welcome': 'Willkommen, %1!',
  'app.assigned': '%person% bearbeitet %record%.'
});
setTranslator((key) => messages[key]);
setLanguage('de');

translate('app.welcome', ['Ada']);
translate('app.assigned', { person: 'Ada', record: 'INV-42' });
```

`component.msg(key, ...args)` takes positional arguments. For a named template, use
`translate(key, values)` or `printf(component.msg(key), values)`. Interpolation produces plain text;
render it with text nodes or `textContent`.

For a single component, pass `msg: { 'select.empty': 'Nothing found here' }`. Resolution is instance
messages, host translator, inherited component messages, English catalogue, then the key.
Language-specific tables such as `msg: { de: { 'select.empty': 'Nichts gefunden' } }` match the exact
active language identifier; provide a `de-AT` table or a flat entry when that is the active tag.

##### Plural forms

Pass a numeric count separately from its displayed text. The selected cardinal category comes
from `Intl.PluralRules`; messages remain flat strings:

```js
import { formatNumber, setLanguage, setTranslator, translatePlural } from '@zeyos/zx';
import { de } from '@zeyos/zx/locales/de.js';

const messages = Object.freeze({
  ...de,
  'app.results.one': '%1 Ergebnis',
  'app.results.other': '%1 Ergebnisse'
});
setTranslator((key) => messages[key]);
setLanguage('de');

const count = 1200;
translatePlural('app.results', count, [formatNumber(count)]);
```

Use `component.msgPlural(key, count, ...args)` inside a component. Supply `.other` and the categories
your language needs: `.zero`, `.one`, `.two`, `.few`, and `.many` are supported too. At each message
source, lookup tries the selected category, `.other`, then the unsuffixed key and any supported legacy
alias before moving to the next source. Existing flat overrides therefore keep their precedence.
English fallback uses English rules. Custom application keys need their own fallback text; they are
not part of the built-in English catalogue. Ordinary `translate()` and `msg()` never infer a count.

##### Formatting and date-name overrides

Formatting uses a supported explicit locale, then the active language, then English. Support is
checked for the particular Intl service, since a language may support numbers but not plural rules.
Regional English tags retain their own conventions.

```js
import { formatCurrency, formatDate, formatNumber } from '@zeyos/zx';

formatNumber(1234.5, { locale: 'en-GB', decimals: 2 });
formatCurrency(1234.5, 'EUR', { locale: 'de-AT' });
formatDate(new Date(2026, 8, 1), '%b', { locale: 'en-GB' });
```

Components with a `locale` option can use the same override. For NumberField, locale-aware display
and parsing apply with `group: true`; ungrouped fields retain their machine-format input behavior.
Currency, time zone, week start, and display patterns are separate settings where the API exposes
them; a locale tag alone does not choose them all.

`formatDate()` normally obtains month and weekday names from Intl. A host translator can override
`date.month.0` through `date.month.11` and `date.weekday.0` through `date.weekday.6` (Sunday is zero).
Use `date.month.short.0` and `date.weekday.short.0` for their short forms. Missing short names come
from Intl, not a shortened translated long name. These overrides apply when no explicit locale is
passed; an explicit `formatDate(..., { locale })` takes precedence. `locale: null` remains implicit.

##### Use the Select-based pickers

Select.locale() and Select.country() return ordinary Select instances. They keep its popup, keyboard map, events, field
adapter, and `.zx-select` styling, adding item generation, names, flags, and value normalization.
A locale selection emits `change`; it does not install translations or change the application language.

Using `applyLocale()` from the regional-lookup example:

```js
import { getLanguage, Select } from '@zeyos/zx';

const picker = Select.locale(null, {
  locales: ['en-GB', 'de-DE', 'de-AT'],
  value: getLanguage(),
  displayLocale: 'en-GB',
  flags: 'code',
  filter: 'local'
});
picker.on('change', ({ detail }) => {
  if (detail.value) applyLocale(detail.value);
});
document.querySelector('#language').append(picker.toElement());
```

`displayLocale` changes the language names shown, while the selected value stays a locale tag.
Select.locale() filters automatically for lists longer than seven; `filter: 'local'` also enables
search for short lists. For a form, use the existing Select field preset:

```js
import { Field } from '@zeyos/zx';

const languageField = new Field(null, {
  type: 'zxselect',
  name: 'language',
  label: 'Language',
  value: 'de-AT',
  props: { preset: 'locale', locales: ['en-GB', 'de-AT'], flags: 'code' }
});
```

Use `props.preset: 'country'` for the country factory. Preset names are Field adapter options;
for direct construction call `Select.locale()` or `Select.country()`.

##### Switching language at runtime

Set the translator and active language together, then refresh your application UI. Zx does not
broadcast a language-change event or automatically relabel every mounted component. Preserve the
application's values, destroy affected instances, and recreate them with the new messages; merely
changing the picker value does not do this. Use each component's documented update methods where
they cover the text being changed, rather than calling its internal `render()` method.

Set the document or region's HTML `lang` for pronunciation, and set `dir="rtl"` when your application
selects a right-to-left language. Zx does not infer text direction from `setLanguage()`. Verify visible
labels, accessible names, plural counts, date/number entry, and layout after a switch.

##### German catalogue glossary

- **Voice** — a business application. The reader is addressed formally ("Sie"), and preferably not
  at all ("Änderungen speichern"). Buttons and menu items use the infinitive ("Speichern",
  "Abbrechen").
- **Typography** — quotation marks „…“; the ellipsis character attached to its word ("Wird
  geladen…"); a non-breaking space between a number and its unit ("Letzte 30 Tage").
- **Kept as they are** — Agent, Board, Code, Swimlanes, Tags, Token, Tool, Upload; also Dashboard,
  Prompt, and Tab where a key needs them. A work-in-progress limit is a WIP-Limit.
- **Agents** — approve → genehmigen, approval → Genehmigung, reject → ablehnen, request → Anfrage,
  run → Ausführung, working time → Laufzeit, step → Schritt, tool call → Tool-Aufruf, retry →
  Wiederholung, stop → stoppen, conversation → Unterhaltung, source → Quelle, attachment → Anhang.
- **Records** — record → Datensatz, field → Feld, row → Zeile, column → Spalte, view → Ansicht,
  group by → gruppieren nach, no records → Keine Datensätze.
- **Dates** — event → Termin, date range and period → Zeitraum, week number → Kalenderwoche.
- **Actions** — choose and select → auswählen, clear → zurücksetzen (a selection: aufheben), search
  → suchen, or durchsuchen with an object, expand → ausklappen, collapse → einklappen, hide →
  ausblenden, remove → entfernen, no matches → Keine Treffer, no results → Keine Ergebnisse.
- **Parts of the interface** — message → Nachricht in a conversation and Meldung in a notice,
  launcher → Schnellsuche, workspace → Arbeitsbereich, panel → Bereich, sheet → Seitenbereich,
  breadcrumb → Pfadnavigation.
- **Keys** — arrow keys → Pfeiltasten, Space → Leertaste, Enter → Eingabetaste, Escape → Esc, Ctrl →
  Strg, Delete → Entf.
<!-- /doc -->

<!-- doc:truncate -->
### truncate()

Clamps text to a number of lines and gives the cut-off text back on hover. The tooltip half is
what makes it more than a CSS class: a cell that silently drops the end of a value is a data-loss
bug wearing a layout costume, while a tooltip that is always there is noise.

- **Signature** — `truncate(target, {lines, title})` → `{update, isTruncated, destroy}`.
- **Options** — `lines: 1` (1–10; one line ends in an ellipsis, more clamp the block),
  `title: true` — sets a native `title` **only while the text is actually cut off**, re-measured
  through a `ResizeObserver` on every resize, and restores any previous title on `destroy()`.
- **Controller** — `update()` re-measures and returns the current state, `isTruncated()` reports
  the last measurement, `destroy()` removes the class, the observer, and any title it set.
- **Exported helper** — `isTruncated(element)` compares scroll and client sizes on both axes (a
  single line runs out of width, a clamped block runs out of height) with a one-pixel tolerance
  for the sub-pixel difference fractional zoom produces.
- **Class** — `.zx-truncate` alone does the clamping from static markup with no JavaScript;
  `data-lines` plus `--zx-truncate-lines` select the multi-line form.
<!-- /doc -->

<!-- doc:elements -->
### Custom elements — `defineElements()`

Call `defineElements()` once to register `<zx-*>` light-DOM wrappers with attribute↔option
reflection and ElementInternals form association, so they participate in a native `<form>` and its
`FormData`. Events bubble as `zx-*` on the host element, and removing an element from the DOM
destroys its component.

Registered elements: `<zx-toggle>`, `<zx-check-button>`, `<zx-select items='[…]' required>`,
`<zx-checklist>`, `<zx-datebox>`, `<zx-timebox>`, `<zx-search>`, `<zx-groupbox>`, `<zx-tabbox>`,
`<zx-table>`, `<zx-dialog>`. `<zx-datebox>` takes `display-format` beside `format`, as the
Datebox options `displayFormat` and `format`.

**Agent kit and data views.** `<zx-agent-thread>`, `<zx-composer>`, `<zx-block-view>`,
`<zx-run-trace>`, `<zx-approval-card>`, `<zx-source-list>`, `<zx-run-status>`, `<zx-card-view>`,
`<zx-kanban-view>`, `<zx-tree>` (TreeView) and `<zx-chart>` are made for an application written in a
framework: it renders the tag, sets properties, calls methods, and listens for events. None of them
is form-associated.

```js
thread.authors = authors;                 // data goes on the property
thread.items = items;
composer.addEventListener('send', (event) => {
  thread.upsert({ id, type: 'user', text: event.detail.text });
  composer.busy = true;
});
thread.appendText('answer-1', chunk);     // forwarded to the component
```

- **Options.** Every component option keeps its name and default. A scalar is an attribute, kebab-cased
  (`heading-level`, `submit-key`), and its property reflects to it. Two stay on the property: a
  Composer's `value`, as an input's does, and an ApprovalCard's `title`, which as an attribute
  would be a tooltip over the whole card. A boolean that defaults to `true` is turned off with
  `="false"` (`numbered="false"`, `follow-output="false"`).
- **Data is a property.** Lists, items, columns and records are properties first. A JSON attribute
  is read for static markup, but a value set on the property is never written to an attribute, so
  a long thread does not pass through `JSON.stringify`. Functions, nodes and the chart `adapter`
  have no attribute at all: `chart.adapter = new ChartJsAdapter(ChartJs)`, `tree.load = fetchChildren`.
  A property set before `defineElements()` ran is taken over at upgrade.
- **Methods are forwarded.** Call them on the element: `thread.upsert(item)`, `composer.setBusy(true)`,
  `tree.expandAll()`, not `element.component`. The streaming and update methods of every component
  are forwarded, and on AgentThread also `get`, `getItems` and `getComponent`. A call made before
  the component exists is queued and runs, in order, once it does; a queued call returns
  `undefined`. Once running, a call returns the component's answer, with the component replaced by
  the element so a chain stays on it.
- **Two names shared with the DOM.** `thread.remove(id)` removes an item and `thread.remove()` the
  element. `blockView.append(block)` adds a block and `blockView.append(node)` a child node.
- **Events.** Each event the component documents is dispatched on the host under its plain name,
  so `addEventListener('send', …)` and a framework's `onsend` both work. It does not bubble, and
  `zx-send` does; use that one to delegate. Cancelling either cancels the component's event. A
  DOM event of a declared name stops at the component's root, so `input` on `<zx-composer>` is the
  component's, with `detail.text`, once per change. Setting a property emits nothing, except that a
  Composer's `busy`, `held` and `disabled` send a message that waited for them to end; a forwarded
  method emits what the component's method emits.
- **Lifecycle.** Removing the element destroys its component, and re-inserting it rebuilds one from
  the current properties, including what forwarded methods changed: a streamed answer, a board's
  moved records, a tree's selection. Unsent attachments, a tree's open branches and a stopped
  answer's note live only in the component and do not come back. An option the component cannot
  change in place rebuilds it the same way.
- **Display.** A host is `display: inline` until the page says otherwise. Give it `display: block`
  when it must fill a height, as a scrolling thread does.
<!-- /doc -->

<!-- doc:tokens -->
### Design tokens

Two tiers of CSS custom properties. Dark mode is a pure token/attribute swap
(`[data-zx-theme="dark"]`), there is one geometry derived from `--zx-space-unit` and
`--zx-radius`, and the token lint forbids raw colour literals and tier-1 colour references
in component CSS.

- **Tier 1** — the global palette and primitives in `styles/tokens/global.css`: `--zx-gray-0…950`,
  `--zx-emerald-*` (the brand ramp the default accent reads), the status ramps
  `--zx-green/red/amber/blue-*` (green is a yellow-green, deliberately apart from the brand), the
  tone ramps `--zx-tone-<hue>-300/500/700` — none of them referenced by components — plus the
  spacing scale (`--zx-space-unit`, `--zx-space-1…8`), the radius scale (`--zx-radius`,
  `--zx-radius-sm/md/lg/xl/full`), the type scale (`--zx-text-xs…3xl`, 12–30px), weights
  (`--zx-weight-medium` 500, `--zx-weight-semibold` 600), tracking (`--zx-tracking-tight`
  -0.01em, set on `.zx-scope`; `--zx-tracking-title` -0.015em), shadows, and motion
  (`--zx-dur-fast` 120ms, `--zx-dur-base` 180ms, `--zx-dur-slow` 280ms — all 0ms in a
  reduced-motion region — the curves `--zx-ease`, `--zx-ease-enter`, `--zx-ease-spring`,
  `--zx-ease-drawer`, and `--zx-press-scale` `.97`, 1 under reduced motion).
- **Tier 2** — the semantic set, the only tokens components may use: `--zx-color-*`,
  `--zx-control-*`, `--zx-input-font-size` (the text of fields: set to 16px or more on touch screens,
  read with the field's own size as the fallback), `--zx-focus-ring`, `--zx-surface-shadow` (the contact shadow of a resting
  surface: a panel, an outlined card in a lane, a slider thumb), `--zx-overlay-shadow`,
  `--zx-drag-shadow` (an item being dragged; its own value in dark, with a faint light rim). The
  lint also rejects the accent ramp `--zx-accent-*`, the module palette `--zx-module-*`, and the
  raw `--zx-shadow-*` steps in component and layout CSS, and any `outline: 0`/`outline: none`:
  forced-colors mode drops the box-shadow focus ring, so components make the outline transparent
  and `styles/base.css` repaints it in a system colour there. The roles that carry the visual
  language:
  - **Columns.** `--zx-color-bg-surface` is the working canvas; `--zx-color-bg-chrome` is the
    navigation and inspector tone beside it (one step below the canvas in light, between page and
    canvas in dark), so tone rather than a line separates them. Dividers inside a column use
    `--zx-color-border-subtle`; `--zx-color-border` is for frames.
  - **Current vs selected.** Where you *are* — the active navigation item, the current row, the
    open node, the active view — is neutral: `--zx-color-bg-current` (translucent text, about 8%,
    so it works on any column), text colour, weight 600. Hover is `--zx-color-bg-hover`, about half
    as strong. What you have *picked* keeps the accent tint `--zx-color-bg-selected`.
  - **Text.** `--zx-color-text`, `--zx-color-text-muted` (secondary text, 4.5:1 on every column and
    on a current row), `--zx-color-text-subtle` (icons and non-essential meta, 3:1),
    `--zx-color-text-placeholder`.
  - **Solid accent.** `--zx-color-accent-solid` (`-hover`, `-active`) with
    `--zx-color-on-accent-solid` is the one primary action per screen: the 600 stop with white ink in
    both themes. `--zx-color-accent` is the accent as text, marks, and focus (600 in light, 400 in
    dark) and pairs with `--zx-color-on-accent` when something is filled with it.
  - **Status.** `--zx-color-success/warning/danger/info` and their `-bg` fills mean state and
    nothing else; they ship with an icon or a word.
  - **Tones.** `--zx-color-tone-{blue,teal,green,amber,orange,red,pink,violet,slate}-bg` and `-fg`:
    categorical colour for tags, chips, icon tiles, and avatars — neither the accent nor a status. A
    soft fill (13% of the tone over the surface in light, 20% in dark) with ink at 4.5:1 or better.
  - **Chart series.** `--zx-color-chart-1…8`, assigned in order, never cycled: blue, orange, teal,
    amber, pink, green, violet, red. Neighbours stay apart under red-green colour-vision deficiency
    and every series clears 3:1 as a mark on the light and the dark surface; the list does not open
    on the accent.
- **Component styling hooks** — a short, deliberately small set of component-level custom
  properties for restyling one component without touching its internals. Each falls back to the
  semantic token it replaces, so setting none of them changes nothing:
  `--zx-table-header-bg`, `--zx-table-row-hover-bg`, `--zx-table-row-selected-bg`,
  `--zx-table-border-color`, `--zx-table-pin-bg` (the opaque base of pinned columns; the header
  background unless set), `--zx-button-radius`, `--zx-panel-header-bg`, `--zx-message-offset`
  (the distance of floating messages from the viewport edge; `--zx-space-4` unless set).
  `--zx-chart-min-block-size` is public as well, with a fixed 220px default rather than a token.
  Reach for the least specific override that works: a global semantic token first, one of these
  second, an internal selector never. Component CSS declares many other `--zx-<component>-*`
  properties — those are internal geometry, not API, and will change without notice.

**Base typography.** `.zx-scope` sets Inter with `--zx-tracking-tight` and the `cv11` feature (the
single-storey a, chosen because it reads rounder and calmer at 13–14px; fonts without it ignore it).

**Quiet fields.** Put `data-zx-fields="quiet"` on a property panel, an inspector, or an inline
record: native inputs, selects, and textareas inside it drop their border and fill until hover
(`--zx-color-bg-hover`) or focus (the normal border, the control fill, and the focus ring), so values
read as text rather than as a wall of boxes. Read-only and disabled fields stay quiet. The rules have
zero specificity, so a component's own input styling still wins.

**Buttons you draw yourself.** `.zx-scope` gives every plain `<button>` the look of a control. A button
that is part of something else — a swatch, a segment of a chip — says so with `data-zx-bare`: it keeps
the cursor, the inherited type and the focus ring, and one class of the application draws the rest. Put
it on the button itself, never on a container.

**Revealed actions.** Mark a row or a section heading `data-zx-reveal-host` and a secondary action
inside it `data-zx-reveal`: the action rests invisible and appears while the host is pointed at,
holds focus, is current or selected, or has a menu open. It keeps its space, so nothing shifts, and
stays in the tab order, so focusing it shows it. On touch screens, under `prefers-contrast: more`
and in forced colours it is always visible. Use it only for repeated, secondary per-row actions
that are reachable another way (a context menu, a keyboard shortcut); a primary action stays
visible. Hosts do not nest.

**Focus targets.** `.zx-scope` draws the focus ring on whatever matches `:focus-visible`, and
Chrome matches any focused element once a key has been pressed — even Shift — so a click into a
focusable panel followed by a keystroke would ring the whole panel like a field. An element that
takes focus without being a control says which kind it is with `data-zx-focus`:
- `data-zx-focus="container"` — only a script focuses it (`tabindex="-1"`, never a Tab stop): a
  view root that keeps its shortcuts reachable, a heading a route change moves the reader to, a
  panel holding focus after the control in it went away. It draws no ring and no outline, in forced
  colours either; its own box-shadow (an overlay's elevation) stays.
- `data-zx-focus="region"` — a Tab stop that is not a control: a scroll region the keyboard has to
  reach, a tab panel with nothing inside to operate. Keyboard focus there stays visible as a ring
  inside its edge, drawn as an outline so the region's own content cannot cover it; forced colours
  paint it in the system highlight.

Set it when the element is created; it only matters while the element has focus. It works on the
`.zx-scope` element itself as well as on anything inside it. Zx components
mark their own: the Modal, Dialog and Sheet panel, a Dropdown panel only a script focuses, the
ApprovalCard and RunStatus roots, Questionnaire's question and review, Surface's verdict and the
emptied Table and CardView bodies are containers; tab panels, code blocks, a Dropdown panel with a
`tabindex` of 0 or more, and the scroll regions of Table, Dock and MasterPanel are regions.
<!-- /doc -->
