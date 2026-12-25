# Changelog

Notable changes to `@zeyos/zx`. The format follows [Keep a Changelog](https://keepachangelog.com),
and the project follows [semantic versioning](https://semver.org).

Releases before this file existed are summarised from the git history; `git log v2.0.1..v2.0.2`
and friends remain the complete record.

## Unreleased

## 5.14.1 — 2026-12-25

An application bundles only what it imports, and a closing overlay is out of the way of tests and
assistive technology at once.

### Changed

- **Smaller bundles:** with named imports from `@zeyos/zx`, a bundler now drops every component the
  application does not use. `button()` alone comes to 7 kB gzipped instead of 85, `Dialog` to 25 instead
  of 90, `Select` to 29 instead of 84. There is nothing to change. `Field`, `Form` and what draws fields
  still bring every field type along (`Form` 72 kB instead of 88). In the bundles the field types are
  registered when Field is first used, not on import.

### Fixed

- **Overlays:** a panel, menu, tooltip, dialog, sheet or launcher that is closing is `aria-hidden` until
  its exit animation is over. A browser test that asks for an option by role no longer finds the options
  of the list that just closed.

## 5.14.0 — 2026-12-24

Folders in the navigation can be somewhere to go and somewhere to drop. A message can wait for a file or
for the application, and files show their upload. In a conversation, an approval says what became of it
and the agent shows that it is at work. On a phone, a dialog can fill the screen, text fields no longer
zoom the page, and a Stepper fits on one row. Fields show a password or a unit, tabs come and go with the
record, and a history says what happened on the face of who did it. A refresh no longer takes keyboard
focus away from the navigation.

### Added

- **AppSidebar, ModuleBar:** `destination: true` on an item with `children` makes the folder somewhere
  to go: its row follows the `href` or fires `select`, and a button at its end opens and closes it. In
  a minimized flyout the folder is the first row, the navigation search and `activate()` accept it, and
  `appNavLauncherItems()` lists it first on its own page. Without the flag a folder only opens and
  closes, as before.
- **TreeView and `<zx-tree>`:** `branches: 'navigate'` selects and activates a branch as it does a leaf;
  its twisty and the → and ← keys open and close it. A function decides per node.
- **AppSidebar:** rows of the expanded menu can take a drop. `droppable(item, event)` says which,
  `itemdrop {item, id, event}` hands the drop over, the row that would take it is marked, and a closed
  folder or section opens when the drag rests on it.
- **AppSidebar, ModuleBar:** `pressed` on an item without a link makes its row a toggle, with
  `aria-pressed` and the selected fill; `setPressed(id, pressed)` changes one in place.
- **AppSidebar, ModuleBar:** `keywords` on an item find it in the navigation search, in the filter of
  "All modules" and in a Launcher by words its label does not say.
- **AppSidebar, modules layout:** `search` on a heading over modules puts a search of that group into
  the strip, and a module's `footer` stays at the bottom of its panel while the menu scrolls. A
  ModuleBar on its own fires `search {item, id}`.
- **ApprovalCard:** two statuses for what follows an approval, `applying` and `failed`. `statusNote`, or
  `setStatus(status, { note })`, says how far it is or why it failed. Both keep who approved it and when.
- **ApprovalCard:** `link` leads to the result, beside the state; `open { link }` reports it.
- **ApprovalCard:** `collapsible` folds the card to one line once it is answered, and the line opens the
  whole record again. `expand()`, `collapse()`, `isCollapsed()` and `toggle { open }`.
- **AgentThread:** a `working` item shows the agent at work on one line: its moving face, what it is
  doing, and for how long. `patch()` changes the words without the face starting over.
- **AgentThread:** `pinned: 'end'` keeps an item last while others arrive.
- **AgentThread:** `register(type, render, { avatar, byline })` leaves out the avatar or the byline of an
  item type, or draws a moving avatar. The `context` option is handed to every renderer.
- **AgentThread:** files of a message take an `href`, `download` and a `thumbnail`. `open { item, file }`
  reports a file, and can be prevented to show it in a viewer of your own.
- **AgentThread, RunTrace:** a reference with `disabled: true` is drawn as text, for a record the reader
  may not open.
- **AgentThread:** `icon` on a notice, in place of the glyph of its tone.
- **AgentThread:** approvals take `statusNote`, `link` and `collapsible`, and `approvalOptions` sets
  `collapsible`, `keys` and `msg` for all of them.
- **RunStatus:** `smile: false` leaves the agent's face at rest when a run is done.
- **Surface:** `byline: false` leaves out "Composed by …" where the author is named already.
- **Surface:** `empty` on a `chart` node, the text shown while the chart has nothing to draw.
- **Composer:** `setHeld(true, { hint })` makes messages wait while the application gets something
  ready, without turning the text off. A message sent meanwhile stays in the box, Send shows that it
  waits, and it goes by itself, once, when the hold ends. Changing it or Escape takes it back.
- **Composer:** attached files have ids and states. `attach`, `send` and queued messages carry
  `attachments` beside `files`; `setFile(id, { status, progress, statusLabel, thumbnail })` shows an
  upload, a failure and Retry on the chip, `retry` reports the press, and `removeFile(id)` and
  `getAttachments()` complete it. A message sent while a file is on its way waits for it. A file that
  failed keeps the message back.
- **Composer:** `maxFileSize` refuses larger files by name, and `thumbnails` draws attached pictures as
  themselves.
- **Composer:** `setBusy(true, { stoppable: false })`, or the `stoppable` option, for a run the reader
  may not stop: Send stays Send and queues, there is no Stop, and Escape is left alone.
- **Composer:** `setSendable(true)` lets an empty text be sent when the application keeps the files
  itself, and `send()` does what the send key does.
- **Composer:** `addControl(node, { order })`, `removeControl(node)` and `getControls()`, so features
  that each bring a control need not know of each other.
- **Composer:** `mentions.actions` puts rows such as "Find a record…" at the foot of the `@` list.
  `mentionaction { id, query, action }` hands over what was typed, and `insertMention(item)` writes
  what was found as a mention. `mentions.items` can be left out when there are actions.
- **Composer:** `isSuggesting()` says whether the `@` list is open.
- **`<zx-composer>`:** the new options, methods and events.
- **Modal, Dialog:** `fullscreen: 'auto'` fills the screen while the window is narrower than 640px, and
  `'always'` at any width. `<zx-dialog fullscreen="auto">` too.
- **Modal, Dialog:** `setSize()` changes the width, open or closed.
- **Modal, Dialog and Sheet:** `closed {result}` fires when the exit is over, after every `close`: the
  moment to empty the panel or free what it held.
- **Dialog:** `align: 'start'` sets a footer button apart from the answers, `busy` shows it at work, and
  `updateButton(index, partial)` changes one button in place.
- **Dialog, Sheet:** a title may be a node.
- **Dialog.confirm():** `action` does the work before the dialog closes: it stays open and busy
  meanwhile, and says why when it failed. `warning` and `consequences` say what the action means, and
  `keys: true` confirms with Mod+Enter.
- **Stepper:** `compact: 'auto'` shows the markers alone, under the active title and "Step 2 of 4",
  while the steps do not fit side by side. `'always'` keeps that form.
- **Tokens:** `--zx-input-font-size`, the text size of every field.
- **Button:** `setButtonLabel(element, label, { icon })` changes the words and the glyph of a button in
  place, and `truncate: true` cuts a label that does not fit and shows it whole as the tooltip.
- **Buttons you draw yourself:** `data-zx-bare` on a `<button>` takes the control look off it, so that
  one class can draw it. The focus ring stays.
- **MenuButton:** `setIcon()`, and `styled: false` puts a menu on a button that keeps its own look.
- **Table:** rows carry their id as `data-row-id`. `mountColumnControls(target)` moves the column
  chooser into a toolbar, and `getColumnControls()` returns it.
- **Pagination:** `controls` and `setControls()` place controls of the application in the bar.
- **Finder:** `activation: 'single'` opens a leaf with one click, and `activate` says in `source` whether
  a click, a double click or the keyboard did it.
- **Chart and `<zx-chart>`:** `descriptionVisibility: 'hidden'` leaves the description to assistive
  technology.
- **Field:** `reveal: true` shows and hides what is typed in a password, and `adornment: { start, end }`
  puts text, an icon or a button beside the value, inside the control.
- **Fieldset:** `variant: 'plain'` draws no box.
- **Tabbox:** `hidden` on a tab, with `showTab()` and `hideTab()`.
- **Filter:** `filterCalendarOperators`, to pass as `operators`: is today, is yesterday, is this week,
  is this month and is before today.
- **Avatar, AgentAvatar:** `badge: { icon, kind, label }` marks what somebody did, in the place of the
  presence or activity dot.
- **ActivityItem, ActivityList:** `actionsPlacement: 'end'` puts the actions beside the time and
  `revealActions: 'hover'` lets them take turns with it. `metadataPlacement: 'before-content'` puts the
  metadata under the heading.
- **ActivityItem:** `timestamp: { start, end }` reads as a range in the language of the page.
- **Icons:** `eye-slash`.

### Changed

- **Fields on touch screens** have 16px text, because a phone browser zooms the page into a smaller one
  and does not zoom back out. Buttons, labels and rows keep their size, and nothing changes with a mouse.
  `:root { --zx-input-font-size: initial; }` brings the control size back.
- **AppSidebar, AppRail and ModuleBar:** an item's `invoke` is called with the event that chose it. It
  used to be called without arguments.
- **Dialog:** a footer that does not fit wraps its buttons instead of breaking their labels, and leaves
  out the drawn key hints below 480px. The title takes the whole width beside the close button.
- **`<zx-dialog>`:** a changed `size` applies to the dialog at hand. It built a new one, and an open
  dialog reported a `close`.
- **AgentThread:** the detail of `open` is typed as a reference or a file, so a listener in TypeScript
  asks which one it is.
- **AgentThread:** messages the reader sent one after the other stand close together, as an agent's do.
- **ActivityItem, ActivityList:** the actor and the title wrap as one sentence. A long title moved
  under the name as a whole.
- **CardView:** on a touch screen the check of a card stands where it stands with a mouse. Its target is
  as large as before.
- **Surface:** a chart without labels, or without a single number, says so. It drew empty axes and
  offered an empty data table.

### Fixed

- **AppSidebar, AppRail and ModuleBar:** refreshing the items, or changing the layout or the labels of
  a ModuleBar, keeps keyboard focus on the icon rail and the module strip: on the tile, the row of an
  open flyout, a heading's search button, or in "All modules" with the query typed there. Focus used
  to fall to the page, and open flyouts closed. Focus on an entry that is gone goes to the one in its
  place, in the expanded menu too.
- **ApprovalCard:** a listener of `approve` or `reject` that settled the card with `setStatus()` had its
  status overwritten by the card's own.
- **`<zx-composer>`:** `element.busy = false` and `element.disabled = false` took the next message out
  of the queue without a `send` event, so it was lost. The event now fires.

## 5.13.0 — 2026-12-17

Fixes found by an application in production: navigation trees of any depth, a module strip that can
stand alone, an approval that never reopens by mistake, and a Composer that says which files it
refused.

### Changed

- **AppSidebar, modules layout:** while the active route is a module without a menu, header or
  content, the panel is hidden, the strip stands alone and `getModule()` returns null. The panel used
  to keep the menu of the module shown before, whose tile stayed marked beside the current one.
  Choosing a module with a panel brings it back.
- **ApprovalCard, and `approval` items of AgentThread:** a status that is not one of the four no
  longer counts as `pending`, which offered Approve and Reject again on a request that had been
  answered. An answered card keeps its answer, any other shows `expired`, and the console names the
  status.

### Fixed

- **AppSidebar:** rows below the third level step in from their parent. They used to fall back to
  the start of the list.
- **AppRail, AppSidebar and ModuleBar flyouts:** choosing a destination returns focus to the tile
  that owns the flyout, unless a `select` listener has moved it. Focus used to fall to the page.
- **AgentThread:** a message of files alone has no empty bubble and no Copy button.
- **Composer:** files that `accept` or `maxFiles` refuse are named in place of the hint, with the
  reason, and announced, through the new `composer.refusedType` and `composer.refusedLimit` messages.
  They used to disappear without a word.
- **Button, and the buttons of Dialog, Modal and Sheet:** a `shortcut` given as a string is the
  visible hint. It used to read "undefined".
- **MenuButton and ContextMenu:** a checkbox or radio item with an `icon` shows its mark at full
  size, in a column of its own, and an item's `description` wraps in a narrow menu instead of being
  cut.
- **TagPicker and Filter:** a value that is a JSON object or array is compared by content. It used to
  show as a blank tag, and the native selects wrote `[object Object]`.
- **Table:** a column `width` the table cannot use, such as `minmax(14rem, 3fr)`, is reported in the
  console and counts as `auto`.
- **Finder:** with nothing selected the first ↓ selects the first row instead of the second, and a
  key with Ctrl, Meta or Alt held is left to the application and the browser.

## 5.12.2 — 2026-12-01

Two small fixes: `Http` states its own errors in the active language, and Enter in an empty
navigation search goes somewhere.

### Fixed

- **`Http`:** a timed-out request and an unreadable JSON answer are stated in the active language,
  through the new `http.timedOut` and `http.invalidResponse` messages.
- **AppSidebar navigation search:** Enter in an empty field goes to the first destination the tree
  shows, as it goes to the first match while a query is typed. It used to do nothing.

## 5.12.1 — 2026-12-01

Fixes: a second `destroy()` that does nothing, lazily loaded children that stay out of the
application's data, a Composer that no longer calls its whole root disabled, and a navigation
search that respects the folders closed in it.

### Fixed

- **Repeated `destroy()`:** a second `destroy()` on a component that enhanced an existing element
  does nothing. It used to put the element's original markup back again, over whatever had been
  mounted on it since. `restoreTarget()` restores a snapshot once.
- **Finder:** lazily loaded children are kept by the component instead of being written to the
  application's nodes, so frozen nodes load too; `getNodes()` and the events hand back the same
  objects as before, and `setItems()` loads again. **TreeView** copies what `load` returns, as it
  copies `items`.
- **Composer:** `setDisabled(true)` marks the root `data-disabled="true"` instead of
  `aria-disabled`, which told assistive technology that the application's own `controls` — still
  operable — were disabled too. Styles that matched `.zx-composer[aria-disabled="true"]` match
  `[data-disabled="true"]` now.
- **Composer:** the mention suggestions leave with the shared anchored-overlay exit instead of
  vanishing. The text, the keys and `aria-activedescendant` change at once, as before.
- **AppSidebar navigation search:** Enter in the field goes to the first match that is shown, not
  one inside a folder closed among the results; clearing the field no longer reopens a folder
  above the current destination that had been closed.
- **FieldUpload:** a timed-out request and an unreadable JSON answer are stated in the active
  language, through the new `fieldUpload.timedOut` and `fieldUpload.invalidResponse` messages.
- **API reference:** callback options that are handed plain arguments — `Button` `onclick`,
  `CopyButton` and `ProseAnchors` `oncopy`, the splitters' and the stream adapters' callbacks —
  list those arguments in `docs/api.json`.

## 5.12.0 — 2026-12-01

A new licence, and navigation that scales: AppSidebar sections that fold and a search over the
menu, TreeView as a navigation tree, and a chat composer that carries the application's own
controls and records voice messages.

### Changed

- **The licence.** From this release Zx is licensed under the PolyForm Noncommercial License 1.0.0
  instead of the MIT License. Noncommercial use stays free; **commercial use now requires an
  Enterprise licence**, which is requested at <https://zx.zeyos.com/licensing.html>. Versions up to
  and including 5.11.0 remain available under the MIT License (`LICENSE-MIT`), so a project that
  must stay on MIT terms pins `@zeyos/zx` to `5.11.0` or earlier. `package.json` declares
  `PolyForm-Noncommercial-1.0.0`.

### Added

- **Sections that fold in AppSidebar.** `collapsible: true` on a section makes its heading a
  button that opens and closes the rows under it; `collapsed: true` starts it closed. The heading
  joins the arrow-key sequence — Right opens, Left closes — and a closed section over the current
  page keeps its label in the full text colour. `toggleSection(id)`, `setCollapsedSections(ids)`
  and `getCollapsedSections()` drive the state, `sectionchange` reports it, `reveal(id)` opens the
  sections above an item, and `setItems()` keeps it. Sections without the flag are unchanged. A
  section written without an `id` under an item is now `section:<parent id>/<index>:<label>`, so
  two sections of the same name in two menus no longer share one generated id.
- **Section headings without an `id` type-check.** AppSidebar's `items` and `setItems()`, and
  `appNavLauncherItems()`, take `AppNavInput` — an `AppNavItem`, or a section that leaves out
  `id`. ModuleBar's take `ModuleInput`, a module whose menu is `AppNavInput`, and the headings over
  modules are typed (`ModuleSectionInput`, `AppSidebarModuleSectionInput`). `getItems()` and events
  still return items with their `id`.
- **Navigation search in AppSidebar.** `search: true` on a section puts a search button in its
  heading that opens the section as a tree in a dialog: each entry with its menu icon and count,
  the current one selected, and the whole structure open when it fits. Typing filters the tree to
  the destinations every word matches — in their name or a folder above — with the matches marked.
  Choosing one does what a click in the menu does and opens its folders there; focus returns to
  the button. `openSearch(id?)` opens the same dialog over a section, a folder or the whole
  navigation — the minimized rail included — from an application's own button or key.
- **`AppSidebar.activate(id, {event})`** runs a destination as a click in the menu would: the
  cancelable `select`, then its link or `invoke()`. **`reveal(id, {focus, silent})`** opens the
  folders above an item, shows its module panel and scrolls it into view, without changing
  `active`.
- **`appNavLauncherItems(items, {active, separator})`** turns a navigation tree into Launcher items,
  for an application that puts its navigation in its own Launcher.
- **TreeView `activation: 'single'`** for navigation trees: a click activates a leaf and opens or
  closes a branch, and Enter on a branch opens or closes it. **`disabled` on a TreeView node** mutes
  the row and sets `aria-disabled`; it stays focusable but is never selected, checked or activated.
  **TreeView `indent: 'auto'`** steps each level in by the tree's own width: the normal step in a
  wide tree, less as it narrows, so a deep branch in a dialog or on a phone keeps its labels.
- The CRM template's Lists sit in folders, with the section's search.
- **Composer `controls`** put controls the application owns — a model picker, an effort picker —
  at the end of the bar, before Send, drawn as quietly as the tools; `setControls()` replaces
  them. The composer never disables or destroys them.
- **Composer `voice`** adds a Record button that records a voice message with the microphone and
  attaches it as an audio file ("Voice message 1.webm"), with the elapsed time beside it while it
  runs; Esc discards. A `record` event reports each step, and preventing the stopped one keeps the
  clip out, for an application that transcribes. Where the page cannot record, there is no button.
- **`microphone`** in the bundled icons.
- **Launcher `lightDismiss`** closes the launcher on a press outside its panel, as Modal's does.
  The composer's commands list uses it.
- The AI chat template's prompt panel starts two rows high, picks the model (behind a chip) and the
  effort (with a dot coloured by level) in its bar, and records voice messages.
- **Documentation:** a components overview with a pictogram per component, a navigation whose
  sections fold and stay as they were left, and a landing page that runs a layout live and lists
  every component by group.

### Fixed

- **TreeView:** checking a branch by click or Space no longer checks the disabled nodes under it;
  pressed again it unchecks what it checked. `check()` and `setChecked()` still set them.
- **AppSidebar navigation search:** a module that has a panel but no menu, chosen in the search,
  shows its panel through the cancelable `modulechange` as its tile does, rather than firing
  `select`; `openSearch(id)` with the id of a destination searches the whole navigation instead
  of opening an empty dialog.
- **TreeView:** with `activation: 'single'`, a click on a branch's checkbox checks it instead of
  opening or closing the branch.
- **Composer voice messages:** a message sent the instant Record is released waits for the clip,
  which goes with it rather than into the next message; a recorder that ends on its own — the
  microphone went away — attaches what it recorded and releases Record.
- **FieldUpload:** an upload aborted from its first `progress` event no longer starts its request.
- **`animate()` and `flip()`** take their listener off the `signal` once the animation has ended,
  so a component that animates often no longer holds every finished animation until `destroy()`.
- **API reference:** events and methods that had no description have one.
- The documentation site publishes the licence texts the README links.

## 5.11.0 — 2026-11-27

Motion that settles: overlays that leave as smoothly as they arrive, cards and rows that travel to
where they end up instead of jumping, disclosure that no longer jumps, press feedback and a sliding
tab selection — built on a slow duration and an enter curve, with `animate()`, `flip()` and
`afterMotion()` for motion in script, and reduced motion as instant as ever.

### Added

- **A slow duration and an enter curve.** `--zx-dur-slow` (280ms, `0ms` under reduced motion) for
  the entrance of a large surface — a dialog, a sheet, a stack — and for layout motion, and
  `--zx-ease-enter` (`cubic-bezier(.2, 0, 0, 1)`) for the transform of anything entering or moving:
  the body of `--zx-ease` with a gentle first frame, so movement never jumps as it starts. Existing
  token values are unchanged.
- **`afterMotion(element, fn, {subtree, signal})`** runs clean-up once an element's exit has
  finished — at once under reduced motion, without `getAnimations()`, or when nothing is running —
  and returns a canceller.
- **`position()` controllers have `hide()`**: the popover hides and stops tracking but keeps its
  anchor, inline style and `popover` attribute, so an exit keeps its geometry; `destroy()` is
  unchanged. The floating element carries `--zx-position-origin`, the point on its edge facing the
  anchor, and `data-zx-overlay="anchored"` opts it into the shared grow-and-shrink motion
  (`styles/base.css`).
- **`animate()` and `flip()`** for motion in script. `animate()` is `Element.animate()` with token
  names, read where the element is, and starts nothing under reduced motion. `flip(container,
  mutate, {items, from, enter, max})` runs a change and moves the items it displaced from where they
  were to where they are; `items()` returns `[key, element]` pairs, so rebuilt nodes are followed by
  their record ids.
- **`--zx-press-scale`** (`.97`, `1` under reduced motion): a held Button, icon button,
  CheckButton or ModuleBar tile shrinks to it and eases back over `--zx-dur-fast`.
- **Tabbox slides its selection.** `line` and `segmented` draw the selected underline or pill once,
  on the tab list, and slide it when the selection changes; every other change lands without a
  slide. Forced colours keep the per-tab drawing.

### Changed

- **Overlays leave as smoothly as they arrive.** Dropdown (and MenuButton, ContextMenu,
  ModuleBar), Tooltip, Select, TagPicker, Datebox and DateRangeBox grow out of their anchor — from
  the edge facing it, flipped or not — and shrink back into it; Modal and Dialog rise and settle on
  `--zx-dur-slow`; Launcher enters on `--zx-dur-base`; Sheet slides in on `--zx-dur-slow`. Every
  exit runs one step shorter on `--zx-ease` and takes no pointer input. State, ARIA, focus and the
  `close` event keep their timing; positioning, a Dropdown's way back out of a dialog, a Tooltip's
  emptying, `destroyOnClose` and a Launcher's return to the root wait for the exit. Exits need
  `overlay` support (Chromium today); elsewhere overlays close instantly — Sheet included, which
  used to slide out there with no backdrop, outside the top layer.
- **Clean-up after a close is deferred — check code that inspects a closed overlay.** A panel
  closed with motion keeps its `popover` attribute, inline position and anchor until its exit ends
  (about 120 ms), and `destroyOnClose` removes a dialog after its exit (about 180 ms). The `close`
  event fires when it always did; under reduced motion everything is synchronous, as before.
- **KanbanView cards travel instead of jumping.** A move by pointer, keyboard, menu or API, undo
  and redo, a sort, and a data change move the cards to their new places; a pointer drop settles
  from where the card was let go. Column and lane reorders move the columns. Search, filter and
  collapse stay instant, and so does a bulk change moving more than sixty cards.
- **Table rows travel on small changes.** A row move, one row added, replaced or removed, and one
  branch of a hierarchy opening or closing move the rows they displace; the moved row is lifted
  over the rows it crosses, and revealed child rows fade in. A sort, bulk changes, column changes,
  `virtual` tables, tables over 500 drawn rows and reduced motion land at once.
- **Disclosure no longer jumps.** Panel's body and, where `::details-content` exists, Groupbox's
  content grow and shrink, so what is below moves instead of jumping; a closed Panel body stays laid
  out at no height with `visibility: hidden`, out of the accessibility tree and Tab order as before.
  Expanding or collapsing a TreeView branch slides the rows below and fades in the revealed rows;
  bulk changes and trees over 500 rows stay instant.
- **Message follows the motion rules.** A toast's entrance fades on `--zx-dur-fast` and moves on
  `--zx-dur-base` with the enter curve, so it is there at once and settles after; it leaves on
  `--zx-dur-fast`, one step shorter than it arrived. A stack opens and closes on `--zx-dur-slow`
  (280ms instead of 360ms).
- **Presses ease.** AppSidebar and AppRail rows keep their gentle `.985` press and ModuleBar tiles
  take `--zx-press-scale`, all through the `scale` property with a transition instead of a snap.

### Fixed

- **Toggle in right-to-left pages.** A checked thumb sat outside its track; it now travels to the
  track's inline end in either direction, on `translate` with the enter curve.
- **KanbanView keeps its scroll positions.** Every refresh — a move, a search, new data — used to
  scroll the board and each column back to the top; both now stay where they were.
- **Message leaves at once in a reduced region.** A closing toast waited out its exit inside a
  `data-zx-motion="reduced"` region; it is now removed at once there, as under the system
  preference.

## 5.10.0 — 2026-11-22

Agent faces with more character — six eye shapes, mouths, a blush and named expressions — and a
narrow indent for TreeView.

### Added

- **AgentAvatar faces have more character.** Three new eye shapes — `dot`, `capsule` and `pixel`,
  solid siblings of `round`, `oval` and `square` — a mouth (`mouth: 'smile'|'grin'|'cat'`, or
  `'none'` for eyes only) and a soft blush (`cheeks`), all derived from the seed like the other
  traits and reported by `getTraits()`. New exports `AGENT_MOUTHS` and `AGENT_EXPRESSIONS`.
- **AgentAvatar `expression`.** Each activity now draws a named expression — calm, thinking,
  focused, alert, worried, asleep — and `expression` shows one on purpose: `happy` when a run
  finishes or a person arrives, `listening` while a person types to the agent. The dot and the
  accessible name still follow `activity`. The root carries `data-expression`. Navigation, Composer
  and Launcher items carry an `agent.expression` like their `agent.activity`.
- **TreeView `indent`.** `'narrow'` steps each level in by `--zx-space-2` instead of
  `--zx-space-3`, for a tree in a side menu or another tight column; a number or any CSS length sets
  a step of your own. `<zx-tree>` takes it as the `indent` attribute.

### Changed

- **Derived agent faces change.** Every derived face now has a mouth and about half a blush; the
  eyes sit a little higher to make room. The eye table grew from three shapes to six by exactly its
  own length, so every agent keeps its eye family and about half take the family's solid sibling (an
  `oval` agent may now have `capsule` eyes). To keep an agent's earlier look, give it its old `eyes`,
  `mouth: 'none'` and `cheeks: false`; a `material: 'soft'` ramp keeps the plain tone a little
  higher and lower than before (25% to 55%), across eyes that sit higher. A blocked agent with a
  mouth looks worried — mouth turned down — instead of flat-eyed; faces without a mouth keep the flat
  bars. On the tilted pill, the features of a face with a mouth lean with it.
- **`agentFace()` nests the features.** The drawing is the body's `shape` group and then a
  `features` group holding `cheeks`, `eyes` and `mouth`; code that took the second shape as the eyes
  group finds them one level down. It takes an `expression` as a fourth argument.
- **AgentAvatar `setActivity()` clears an `expression`**, so the face shows the new activity. Use
  `set({activity, expression})` to change both at once.
- **RunStatus smiles when its run is done.** Its agent face shows the `happy` expression.

## 5.9.0 — 2026-11-21

Focus rings that mark only the control you operate, tab panels that follow the APG tab sequence, a
Composer that rings its text field, and a ModuleBar that shows every pinned module that fits.

### Added

- **`data-zx-focus` marks a focus target that is not a control.** `"container"` — focused only by a
  script, with `tabindex="-1"` — draws no focus ring, in forced colours either; `"region"` — a Tab
  stop such as a keyboard scroll region — draws the ring inside its edge, as an outline the
  region's content cannot cover. Put it on an application's own view
  roots, headings a route change focuses, and scroll regions.

### Changed

- **The focus ring marks controls only.** Chrome shows keyboard focus on any focused element after
  any key press, even Shift, so a click into a panel followed by a keystroke ringed the panel like a
  field. The Modal, Dialog and Sheet panel, a Dropdown panel only a script focuses, the ApprovalCard
  and RunStatus roots, Questionnaire's question and review, Surface's verdict and an emptied Table
  or CardView body no longer draw one. Modal no longer rings its panel when it holds focus itself: it keeps its glass
  elevation instead of an accent outline. Tab panels, code blocks, a Dropdown panel the application
  puts in the Tab order, and the scroll regions of Table, Dock and MasterPanel draw the ring inside
  their edge.
- **Tab panels are Tab stops only when nothing inside them is.** Tabbox, NavigationBar and Dock
  panels follow the APG tabs pattern: a panel holding a control is no Tab stop of its own, so Tab
  reaches the control, and a panel of plain text stays reachable to read and scroll. BlockView and RunTrace
  code blocks are Tab stops only while their text scrolls.
- **The Composer rings its text, not its box.** Typing used to ring the whole box, chips, tools and
  Send included. The text is now a field inside the box, with the control edge and fill, lined up
  with the chips above it and the tools below, and it alone draws the focus ring while it is typed
  into. The box stays a tray on the chrome tone; the tools and Send ring only when they hold the
  focus themselves.

### Fixed

- **A linked Card draws one focus ring.** Its primary link no longer adds a second ring inside the
  card's own.
- **CopyInput's box rings only for its field.** With focus on the Copy button, the box rang around
  the button's own ring; the button now rings alone.
- **ModuleBar shows every pinned module that fits.** With names beside the tiles — AppSidebar's
  `layout: 'modules'`, expanded — pinned modules moved behind "All modules" while a third of the bar
  stood empty. Unpinned modules and their section headings were measured although only the
  catalogue offers them, a heading counted even when none of its modules stayed on the bar, and one
  name wrapping to two lines charged every row its height. Each row now takes its own height, and a
  heading only takes room above a module that is shown; no row is cut off.

## 5.8.1 — 2026-11-17

Placeholder text that meets 4.5:1, the same small API on sibling inputs, cancellable async
filters, and fixes for drags, Timebox changes and a few defaults.

### Added

- **`Component#listen(element, type, fn, {signal})`** takes a shorter-lived signal: the listener
  goes when that signal aborts or the component is destroyed, whichever comes first — for a
  listener that belongs to one rendering of a part.
- **Async filters get a signal.** An async `filter` on Select and TagPicker is called with
  `(query, { signal })`; the signal aborts when a newer query starts, the list closes, or the
  control is destroyed (and on `TagPicker#setItems()`), so passing it to `fetch()` cancels requests
  nobody waits for.
- **The same small API on sibling inputs.** `Timebox#focus()`; CodeEditor's `readonly` option and
  `setReadonly()`, the spelling every other control uses (`readOnly` and `setReadOnly()` keep
  working, and either set to true makes it read-only); MultiValueEditor's `disabled` option with
  `setDisabled()`, `disable()`, `enable()` and `isDisabled()`, which the `multivalueeditor` field
  type now uses; FieldUpload's `disable()`, `enable()` and `isDisabled()`; and `{ silent }` on
  Checklist's `setValues()`, `checkAll()` and `uncheckAll()`.

### Changed

- **Placeholder text meets 4.5:1 contrast.** `--zx-color-text-placeholder` is darker in light mode
  (a mix of gray-500 and gray-600, still lighter than muted text) and lighter in dark mode
  (gray-400, the colour of muted text there), so an empty field's hint is readable on every
  surface.

- **Timebox reports a change only when the value changed.** Enter followed by leaving the field
  reported the same edit twice, and Enter without an edit reported one.

### Fixed

- A click on a `multivalueeditor` field's label focuses its first value instead of the drag
  handle. Setting a `checklist` field's value from code no longer lets the inner Checklist
  announce a `change` of its own.
- A drag on a SplitView, Dock or resizable Sheet handle whose pointer could not be captured ends
  when the pointer is released off the handle; it used to stay open and refuse every later press.
- `skeleton()`, `skeletonText()` and `skeletonTable()` keep their defaults when an option is passed
  as `undefined`, so a forwarded unset height no longer draws an invisible block.
- ZeyOS: `zeyosAppIcon()` keeps its circle when `shape` is passed as `undefined`;
  `useZeyosIcons({ kit: undefined })` loads the ZeyOS kit instead of rejecting; a failed request
  whose error has an empty message, or none, is reported with the generic message instead of an
  empty notification or "[object Object]".
- The CheckButton reference explains why a single label reads better than an
  `[onLabel, offLabel]` pair.

## 5.8.0 — 2026-11-17

Pinned columns and header groups in Table, placements, stacks and highlights for messages, a Chart
that mounts when it can be measured and follows the theme, a built-in SVG chart renderer that
agent surfaces draw with by default, overlays and windowed tables that run in a DOM without a top
layer, a package entry a bundler can prune, a guide to using the class API from a framework, and
a broad round of fixes: focus traps, nested overlays, field labels, pickers, custom elements, the
ZeyOS binding's request races, and type declarations that check in a consumer's project.

### Added

- **AgentAvatar.** A generated face for an agent without a picture, deterministic from its seed
  (an id, so a rename keeps the face): one of fourteen coloured geometric silhouettes with white
  eyes and dark pupils. The eyes take the agent's `activity` — thinking, working, needs you,
  blocked, offline — beside the Avatar activity dot, and `animate` adds the shared presence motion
  plus blinking. `material: 'soft'` adds a quiet tonal ramp from 28px up. `agentTraits()` and
  `agentFace()` expose the generator as pure data. New tokens `--zx-color-agent-eye` and
  `--zx-color-agent-pupil`.
- **Agents in navigation and threads.** AppSidebar and ModuleBar items take `agent` (AgentAvatar
  options) and draw the agent's face in place of the icon or tile, with its activity in the
  control's accessible name, and so do Composer mention items and Launcher items. AgentThread and RunTrace authors and
  ActivityItem avatar descriptors take `face`. The Agent workspace layout draws its
  agents with AgentAvatar.
- **Agents in place of icons.** `emptyState()`, ApprovalCard and RunStatus take `agent` and draw
  the agent's face where they drew an icon — ApprovalCard's looks up at you while the request waits,
  RunStatus's takes the run's expression — and KanbanView assignee descriptors take `face`.
- **Pagination: Auto page size.** `pageSize: 'auto'`, and `'auto'` among `pageSizes` ("Auto (14)"
  in the select), fits the page to `viewport` — the rows that fit below its sticky header — and
  refits when the viewport or its rows change size, keeping the page's first row. `rowHeight`,
  `perRow`, `reserve`, `minPageSize` and `maxPageSize` cover content that is not a Zx Table;
  `refit()` measures again. The pure `fitPageSize()` is exported.
- **Pagination: auto-load.** `autoLoad` loads the next page as the end of the list nears, and
  `showAutoLoad` renders a switch between paging and infinite scroll (`setAutoLoad()`, event
  `autoload`). Auto-load waits while the pager is disabled, so an asynchronous loader never gets
  two requests at once. `change` now carries `reason`, `append`, `auto`, `autoLoad` and `mode`.
- **Aurora: Mesh, Ribbon and Bloom presets and ambient motion.** `motion: 'drift'|'flow'` (and
  `setMotion()`) moves the field by transform alone, behind the reduced-motion preference;
  `--zx-aurora-duration` sets the pace. Presets now write their gradients into `--zx-aurora-image`.
- **`SvgChartAdapter`: charts with no dependency.** Draws `bar` (grouped), `line`, `pie` and
  `doughnut` charts as SVG — round ticks, a legend, one ring per dataset in a pie, a `<title>` and
  `select` on every mark — coloured from `--zx-color-chart-1`…`-8` through CSS, in both themes and
  every preset. Its `viewBox` follows the plot, so text keeps its size at any width. The first
  drawing grows in unless motion is reduced; `animation` and `legend` are options of the adapter
  and of `chartOptions`. `SvgChartAdapter.supports(type)` names the four types.
- **`ChartAdapter.mount(viewport, spec)`.** An adapter may draw an element of its own instead of
  painting the canvas; Chart calls `mount()` when an adapter has it, `create()` otherwise. The
  canvas keeps the chart's accessible name and description either way.
- **Table and Grid: pinned columns and header groups.** `pin: 'start'|'end'` on a column keeps it
  in view while the table scrolls sideways, following the writing direction; several pinned
  columns stack, and the row handle and selection columns stay with the first `'start'` column.
  `group: 'Label'` on adjacent columns renders one spanning header cell above them, announced
  with every cell beneath it. Both work in plain, hierarchical and windowed tables.
  `--zx-table-pin-bg` sets the base of pinned cells.
- **`Table#setExpanded(ids, { silent })`** replaces the set of expanded branches in one render,
  for restoring a saved state; `true` expands every branch, `false` collapses them all.
- **`TableColumn.minWidth`**, the narrowest an `fr` column gets (default `5rem`, `0` lifts it).
- **Message placement.** `placement` on `Message.show()`, the kind shortcuts and
  `Message.progress()` puts a floating message in one of six positions (`top-start`, `top`,
  `top-end`, `bottom-start`, `bottom`, `bottom-end`); `Message.setPlacement()` and
  `Message.getPlacement()` set and read the default, which stays `top-end`. Each placement has its
  own region, marked `data-placement`, and `--zx-message-offset` sets the distance from the
  viewport edge. At 640px and narrower every placement spans the foot of the viewport.
- **Chart `fill`** (and `setFill()`) takes the height of the container instead of an aspect ratio,
  and `--zx-chart-min-block-size` sets the minimum viewport height, 220px as before unless set.
  `setAspectRatio()`, `setLabel()`, `setDescription()` and `setSummary()` change what were
  constructor-only options, on the class and on `<zx-chart>`.
- **Chart theme for adapters.** An adapter's `create()` and `update()` receive `spec.theme` with
  `color`, `borderColor`, `background` (the surface, `--zx-color-bg-surface`) and `palette`, the
  eight `--zx-color-chart-*` colours in order. Every
  colour handed to an adapter is `#rrggbb` or `rgba()`, whatever syntax the tokens are written in.
- **Chart `summaryFormat(value, context)`** formats a cell of the summary table.
- **Toggle `hideLabel`** keeps the label as the switch's accessible name without drawing it, and
  `setLabel()` replaces it.
- **CodeEditor error state.** `setHighlight(message, kind)` and `clearHighlight()` show a
  validation or status message as a Field does, `'danger'` marks the textarea invalid and emits
  `invalid`; `getInput()` returns the textarea.
- **`iconAliases`**, the frozen table of alias names (`edit` → `pen-to-square`, `settings` →
  `gear`, …), exported beside `icons`.
- **Granular core imports.** `@zeyos/zx/src/core/*.js` is an export with types, so an application
  importing components one by one takes `setTranslator`, `registerIcons` and `icon` from the same
  module instances those components use.
- **Frameworks guide** in the documentation: mounting the class API from React and Vue, the double
  mount in development, framework content inside a component, controlled props, Groupbox's
  asynchronous events, Chart engine timing, and unit tests under jsdom.
- The Options tables of the documentation, and `docs/api.json`, state per option how it is changed
  after construction where the source says so: the setter, or that it takes a rebuild.
- The reference lists the stylesheet name `zx-css` needs for every Form field type.
- **Message stacks.** Floating messages, and an inline area with `stack: true`, pile the visible
  messages into one stack: the newest in front, two more peeking out behind it. It opens while
  the pointer is over it or focus is inside it, and a press on it (a tap included) keeps it open
  until a press outside it or Escape; no message times out while it is open. `expanded: true`
  keeps it open. `expand()`, `collapse()`, `isExpanded()` and `setStack()` drive it, `expand` and
  `collapse` report it, and the root carries `data-stack` and `data-state`. Bottom placements, and
  every region on a phone, pile upwards; an open floating stack taller than the screen scrolls.
  Closing a message from the keyboard moves focus on to the next one. `messageStackLayout()` is
  the geometry, exported.
- **Message `highlight`.** `'border'` (or `true`) draws a message's border in its kind colour;
  `'animated'` sends a light round a faint kind-coloured border, and is the still border under
  reduced motion. Per message, as an inline area's default, and on `Message.progress()`.

- **`zeyosCalendar()` `timeZone`.** With the ZeyOS instance's zone, all-day appointments are
  recognised from midnight in that zone and shown on the days they name for a viewer anywhere;
  `zeyosAppointmentToEvent()`, `zeyosAppointmentsToEvents()` and `calendarEventToZeyosPatch()`
  take it as `{timeZone}`, so moving one stores that zone's midnight again.
- **AgentAvatar `spacing`** (`0`, `1` or `2`), so the traits `getTraits()` returns can be given
  back to keep a face exactly; agent and face descriptors accept it too.
- **`copyButton({signal})`.** Aborting the signal removes the button's listener and timer, and a
  copy still waiting on the clipboard then reports nothing.
- `messageStackLayout()` and `chartSummaryModel()` are exported from the package entry, as the
  reference already said.
- The package exports `@zeyos/zx/zx.layered.min.css`.

### Changed

- **Layouts:** the record overviews (CRM, issue tracker, record collection) fit their page to the
  window by default and offer the Auto-load switch; the issue tracker starts with it on. The
  website hero drifts.
- **Documentation:** the Icons page no longer carries the ZeyOS module gallery; the ZeyOS binding's
  module icons stay documented with the binding.
- **Surface draws its charts.** `chartAdapter` defaults to a shared `SvgChartAdapter`, so a `chart`
  node draws without Chart.js and offers its data table behind a toggle. `chartAdapter: null`
  restores the data table alone; any other adapter is used as before.
- **Floating messages stack by default.** A floating region piles its messages into one stack
  instead of listing them one below another. `Message.setStack(false)` restores the list, at once
  and for every region; `Message.getStack()` reads the setting.
- **A message is a plain card.** The kind-tinted gradient and the kind-coloured border are gone:
  every message has the theme's toast surface and a neutral border, and shows its kind in its
  icon; `highlight` is the way to make one stand out. The opaque fallbacks (no backdrop filter,
  reduced transparency, more contrast) are the neutral raised surface instead of the kind's tint.
- **An option passed as `undefined` keeps its default**, at the top level and inside `msg`.
  It used to override the default with `undefined`. A wrapper can now forward unset props as they
  are; code that passed `undefined` to switch a default off passes `null` (or `false`) instead.
- **Chart `ready` may fire after the constructor returns.** The engine is created once the chart
  is in a document and has a size, so a chart built with `null` and appended later is ready then.
  `getInstance()` and `resize()` create it on the spot when called after appending. Code that read
  the engine straight after `new Chart()` listens for `ready` or appends first.
- **Chart follows the theme by itself.** A change of `data-zx-theme` or `data-zx-preset`, of the
  system colour scheme or contrast preference, and showing a hidden chart again update the engine;
  `refreshTheme()` is only needed for changes none of those cover.
- **`ChartJsAdapter` colours uncoloured datasets from the theme palette**, one colour per series,
  or per value for pie, doughnut and polar-area charts. They were drawn in Chart.js's own default
  colour. A dataset that sets `backgroundColor` or `borderColor` is left as written.
- **Chart summary numbers are formatted for the active language** with grouping and at most
  twelve significant digits: `1234567.5` reads "1,234,567.5", and `0.1 + 0.2` reads "0.3" rather
  than "0.30000000000000004". `chartSummaryModel()` returns the same text. Use `summaryFormat` for
  another format.
- **A click on a control inside a table cell no longer raises `rowclick` or `rowdblclick`**, and
  no longer selects the row in a `single` selection. A control is a button, link, field, label,
  an element with a widget role or in the Tab order, editable content, or anything marked
  `data-zx-table-no-edit`. Handlers that called `stopPropagation()` for this can drop it; a
  handler that relied on the row event for clicks on such an element listens on the element.
- **`fr` columns have a floor and the table scrolls inline below it.** In a container too narrow
  for its columns a table with `fr` widths used to squeeze them, in a windowed table to almost
  nothing; it now keeps each at `minWidth` (5rem by default) and scrolls sideways. Set
  `minWidth: 0` on a column to let it shrink as before.
- **`iconNames()` includes the alias names.** The list now agrees with what `icon()` renders, so
  it holds more names than glyphs. An icon gallery filters them out with
  `iconNames().filter((name) => !Object.hasOwn(iconAliases, name))`.
- **StatTile: an explicit `clickable: false` wins over `onclick`.** The tile stays a `<div>` and
  the handler is not called. It used to become a button whenever a handler was passed.
- **The `code` Form field labels and marks the editor's textarea**, not its frame: the label's
  `for`, `aria-invalid` and the field message's `aria-describedby` are on the `<textarea>`.
  Selectors or tests that looked for `aria-invalid` on `.zx-code-editor` read it from
  `.zx-code-editor__input`.
- **Sticky table header cells sit at `z-index: 2`** inside the scroll region (they were at 1), and
  the loading bar at 4, to stay above pinned cells. Content an application positions over the
  header inside the table needs a higher value.
- The package entry no longer keeps every component in a bundle that imports one of them:
  importing `Slider` and `Toggle` from `@zeyos/zx` bundles to about 276 kB minified with esbuild
  0.28.1, down from about 880 kB; from their own files it is about 49 kB. What registers on import
  is unchanged.
- `<zx-chart>` applies `label`, `description`, `summary` and `aspect-ratio` in place instead of
  rebuilding the chart.

- **MenuButton and ContextMenu update checkbox and radio items themselves.** Choosing a
  `menuitemcheckbox` toggles it, choosing a `menuitemradio` checks it and unchecks the other radio
  items of its section, and `select` reports the new state as `detail.checked`; preventing
  `select` leaves it as it was. The item objects passed in are not modified. An application that
  re-rendered the menu with `setItems()` keeps working; one that relied on the item staying as it
  was prevents `select`.
- **Calendar `eventDurationEditable` is one option again.** The defaults declared it twice, so the
  per-event reader's key replaced the global setting and every event without a resize flag of its
  own could be resized, even with `editable: false`. `true`, `false` or null (follow `editable`) is
  the resize policy for such events; a string or function still names the per-event field.
  Read-only calendars no longer offer resizing.
- **Datebox and DateTimeBox `min` and `max` are whole days**, as in the calendar they open: any
  time on the last day can be chosen, and a date outside the range moves to the boundary day and
  keeps its time.
- **A Composer re-enabled after the agent finished sends the queued message it owed.** It used to
  wait for another busy cycle, so a message sent directly in the meantime overtook it.
- **MasterPanel header buttons share one listener.** A button's callback still runs with the
  button as `this`; `event.currentTarget` is now the button area.

### Fixed

- A Dialog with `closable: false` and a Sheet with `closeButton: false` no longer show a header ✕
  that could be focused and clicked.
- Modal, Dialog, Sheet and Launcher open, close and are destroyed without throwing where
  `showModal()` or `showPopover()` is missing, as in jsdom, by falling back to the `open`
  attribute; the fallback has no top layer, inertness or backdrop.
- A Table with `virtual: true` no longer throws where `ResizeObserver` is missing.
- A horizontal Stepper that wraps no longer draws a connector from the last step of a row to the
  edge of its container.
- A Chart no longer hands an engine colours in a syntax its own parser may not read
  (`color(srgb …)`, `oklch()`).
- `icon()` no longer resolves a name through inherited object properties, so a name such as
  `constructor` is an unknown icon.
- CodeEditor's Tab capture, its Escape release and `indent: ''` are documented.
- The reference states that a sticky table header needs a bounded `height`, and how `Chart`'s
  `setData()`, `setLoading()` and `setError()` affect the engine.

- **Focus and keyboard.** Focus traps (`focusTrap()`, a Sheet with `modal: 'trap-focus'`) no
  longer let Tab escape past a toolbar or tab list at the end of the container, wrap Shift+Tab
  when the container itself has focus, and leave Tab alone inside a dialog opened from the
  trapping sheet. Arrow keys in toolbars, menus and tab lists skip items inside hidden, inert or
  undisplayed groups. In right-to-left layouts, Tabbox and NavigationBar tabs, and the SplitView,
  Dock and resizable Sheet handles (pointer and arrow keys) move toward the side pressed.
- **Overlays.** Escape in a Launcher opened from a Dialog closes only the Launcher; with several
  modals open, Escape closes the one opened last, whatever order they were created in. Selecting
  text in a light-dismiss Modal or Sheet and releasing over the backdrop no longer closes it.
  Destroying an open Modal, Dialog or Sheet — or one whose `close()` was just called — emits
  `close` once, with its result, and returns focus to the opener. A
  Tooltip adds and removes only its own id in its anchor's `aria-describedby`. A ContextMenu on an
  element that sets its own theme no longer reopens on a right-click inside the open menu, and
  closing it returns focus. Destroying a Composer closes its "replace your text?" dialog.
- **Field labels.** A Field's label names the input of number, select, tag picker, slider,
  rating and duration fields — it was set on a wrapper and the component's own name won — and
  clicking it focuses the input; the description and error belong to the input too. Form skips
  disabled fields, and fields inside a disabled fieldset, when it validates; a Form or Fieldset
  gives borrowed fields back in their original order.
- **Select and TagPicker.** `Select.set()` accepts a whole item that is not in the current list;
  priority, status and permission Selects reset to their initial value; in a searchable Select,
  Home and End move the caret once a query is typed; replacing the items of an open list keeps the
  typed query; Enter that confirms Japanese or Chinese input no longer picks an option (Launcher
  too).
- **Other inputs.** A Checklist value set before its items load — an empty one too — is kept and
  applied when they arrive. Filter reports one `change`, and one `apply` with `autoApply`, per edit. ValueList chips
  are one Tab stop. CodeEditor no longer announces the line and column after every keystroke. The
  MultiValueEditor handle respects reduced motion. Slider steps such as `1.5e-7` get the right
  precision.
- **Pickers.** TimePicker's arrow keys stay within the hour or minute dial; the minute dial is
  always reachable with Tab (at 12:07 too); tabbing through its fields without editing changes
  nothing and keeps hidden seconds. Choosing a day or month from the keyboard keeps focus in the
  calendar; month grids expose rows; week numbers are right when the week does not start on
  Monday; closing the month/year panel shows the year chosen in it. Datebox and DateRangeBox
  inputs are announced as comboboxes opening a labelled dialog.
- **Restoring the page.** Toggle, CheckButton, Search, Chart, Calendar and MasterPanel restore an
  enhanced element without writing an inline `style` attribute, so `destroy()` works under a
  strict Content Security Policy. `truncate()` puts back a line count the element already had.
  CopyInput destroyed during a copy no longer fires `copy`; copying a second section link no
  longer leaves a stuck checkmark on the first.
- **Custom elements** keep the user's value when an attribute rebuilds the component or the
  element is moved. A control inside a disabled `<fieldset>` stays disabled when its own
  `disabled` is removed; a disabled `<zx-checklist>` stays disabled when its items change; a form
  reset restores the items a `<zx-checklist>` started with checked.
- **Data views.** Pagination with `pageSize: 'auto'` grows back when its viewport does, or when a
  card grid gains columns at the same height, and fits
  card grids to whole rows within `minPageSize`/`maxPageSize`. `ChartJsAdapter` draws axis ticks,
  gridlines and radar labels in the theme's colours, readable in dark mode. A pinned column group's
  label sits at the start of its cell. TreeView: a lazy branch marked expanded is closed until
  loaded, and → and `toggle()` load it. Calendar month and year views are one Tab stop moved by the
  arrow keys, and year-view months are proper grids. KanbanView moves several selected cards from
  the grabbed card's place, and a drop where they started changes nothing. MasterPanel no longer
  keeps replaced buttons' handlers.
- **SvgChartAdapter.** Extreme values (1e16 beside 1e16 + 2, −1e308 to 1e308) no longer freeze the
  page and always get a few distinct round ticks; slices of values too large to add up are drawn;
  dense lines keep each value's tooltip and click target; dense grouped bars stay inside their
  slots; every dataset of a many-ring pie gets a ring; category labels are measured as drawn and
  shortened to fit.
- **Agents.** An idle animated AgentAvatar or Avatar no longer freezes after its first frame; in
  right-to-left layouts the notch for the activity dot sits under the dot; pupils stay inside the
  eyes. RunStatus and ApprovalCard keep the agent's face when the summary or title changes, and an
  agent with a numeric `seed` has the same face everywhere. `connectAgUi()` no longer overwrites a
  person's message or a card whose id a streamed message reuses, and continues a saved answer
  without taking over another one named like its continuation. Composer and AgentThread match
  mentions as whole names in any script. Many moving avatars share one reduced-motion watcher.
- **Core.** `storage()` keeps a value it could not save for later handles of the same namespace,
  after a refused write still reads everything else from the browser, and keeps what it has seen
  when the browser's storage stops answering. `deepMerge()` treats a
  `__proto__` key from parsed JSON as data. `Http` puts query parameters before a URL fragment and
  reports a failed response with an HTML body as the HTTP error. `loadFontAwesome()` no longer
  hangs on a kit script that finished loading already, and waits for one still loading. Two overlays sharing an anchor leave no
  empty `style` attribute. `toCsv()` guards cells starting with a tab or carriage return.
  `parseDate()` accepts a time skipped by a daylight-saving change.
- **ZeyOS binding.** `loadMore()` during a new search, filter or sort, or after one failed, no
  longer appends the next page of the new results to the old rows; applying a saved view without reloading drops the
  request still in flight; `hasMore` uses the page size each request was sent with; `zeyosForm()`
  shows and saves the record requested last when `load()` overlaps; a choice made while a Select's
  initial value loads is kept; a failed initial lookup is no longer also an unhandled rejection;
  `connect()` reports a resource with no API operation through `onError`.
- **Types.** The declarations type-check in a project without `skipLibCheck` (Calendar, ModuleBar,
  MultiValueEditor and Sheet reported errors), and the build checks them as a consumer would.
- **Reference.** The API reference lists every public method, static ones with their class
  (`Select.country()`), and the events declared with `@fires`; Message no longer shows
  MessageQueue's methods.

## 5.7.1 — 2026-11-13

One preventable `cancel` for every way of dismissing an overlay, exact values in NumberField, a
lockable Checklist, and fixes for strict Content Security Policies and the pressed button state.

### Added

- **`cancel` covers every dismissal.** Modal, Dialog and Sheet now raise the preventable `cancel`
  for the header ✕, a backdrop click, a press outside a non-modal Sheet and a dismissing drag, not
  only for Escape, and `event.detail.reason` names the gesture (`'escape'`, `'close-button'`,
  `'button'`, `'backdrop'`, `'outside'`, `'drag'`). One listener is now enough for an "unsaved
  changes" check. A programmatic `close()` still raises none.
- **`NumberField` `snap: false`** keeps a typed or assigned value exactly as entered instead of
  moving it onto the `step` grid; `step` then only sets the button and arrow-key increment.
- **`Checklist`** `label` and `disabled` options, `setLabel()`, `enable()`, `disable()` and
  `isDisabled()`.
- Bundled icons `download`, `box-archive`, `pencil` and `pen-to-square`, with `archive` and `edit`
  as aliases. A glyph registered under an alias name with `registerIcons()` keeps precedence.

### Changed

- A listener that treated `cancel` as "Escape was pressed" now also runs for the other dismissal
  gestures; read `event.detail.reason` to tell them apart.
- A pressed button (`aria-pressed="true"`) has a stronger neutral fill and a frame that holds 3:1
  against its neighbours in both themes. A pressed `ghost` button gains the frame too.

### Fixed

- Escape on a modal overlay whose `cancel` was prevented no longer closes it on the third press.
- Anchored popups (Select, TagPicker, Dropdown, Tooltip, Datebox, Composer) no longer write an
  empty `style=""` attribute on close, which a `style-src` policy without `'unsafe-inline'`
  blocked and reported. Restoring an enhanced target's inline style no longer writes the attribute
  either.

## 5.7.0 — 2026-11-09

Locale and country Select presets, complete English/German catalogues and plural messages,
agent surfaces and protocol adapters, and fixes across forms, data views and overlays.

### Added

- `translatePlural(key, count, args, {locale}?)` and `Component.msgPlural(key, count, ...args)`
  select cardinal forms with an explicit numeric count, preserving existing message overrides.
- English catalogue export and an opt-in English/German manifest at `@zeyos/zx/locales/en.js`
  and `@zeyos/zx/locales/index.js`.
- Optional ZeyOS module palette at `@zeyos/zx/styles/zeyos.css`.
- Explicit legacy storage migration with `storage(namespace).migrateLegacy(['known-key'])`.
- **`Select.locale()`** and **`Select.country()`** — Select presets over a list of locales or ISO 3166-1
  countries, named by `Intl.DisplayNames` with no translation table. A locale shows its native name
  with the interface's name beneath; the value is the canonical BCP 47 tag or the upper-case
  alpha-2 code. Both take `preferred` choices pinned above the list, `displayLocale`, and a `flags`
  mode, and return ordinary Select instances. `Select.localeItems()` and `Select.countryItems()`
  expose the item builders, and `canonicalLocale()` normalizes locale tags. Field type `zxselect`
  supports `preset: 'locale'` or `'country'`.
- **Locales guide** — adding languages and message keys, positional and named variables, plural
  forms, regional formatting, and switching language at runtime. Its live example switches between
  English, German and a custom French catalogue, with editable variables and counts.
- **`flag()`** — draws a country flag as the platform's emoji, a muted code chip where the platform
  has no flag glyphs, or an image from a flag set the application serves (`src: '/flags/{code}.svg'`).
  `flagEmoji()`, `supportsFlagEmoji()` and `COUNTRY_CODES` go with it.
- **Surface** — an agent composes an answer or a dialog as JSON, whole or streamed, and Zx validates
  and draws it with library components: `show`, `ask`, `choose`, `confirm`, `review` and
  `questionnaire` intents, tables, charts, conditional fields and a review of proposed changes.
  Model output is data, never code or markup. No URL from a model is loaded. The application's
  `policy()` decides how each action is confirmed, and nothing in a surface can lower that. Every
  surface ends in exactly one reply, which carries the application's `token`, and stays as a
  read-only receipt. `openSurface()`, `elicit()` and `surfaceText()` go with it, and AgentThread
  draws `surface` items (`thread.surface(id)`, the `reply` event).
- **`narrowCatalog()`, `surfaceSchema()`, `surfaceTools()` and `surfacePrompt()`** — generate a
  model's prompt, schema and tool definitions at runtime, from all of the catalog or a narrowed
  part of it. `catalog.js` imports without a DOM, so a server can use it. Model output reaches a
  surface as operation lines, as a tool call's arguments, or in a fence in the answer text, split
  out by `inlineSplitter()`.
- **`connectAgUi(thread, options)`** and `AG_UI_VERSION` — draw an AG-UI 1.0 event stream in an
  AgentThread: run status, answers, trace steps, approvals, the application's own tiles, surfaces
  and JSON Patch state, with reasoning kept private. The application keeps the transport.
- **`elicitationHandler()`** and `MCP_ELICITATION_VERSION` — MCP elicitation 2026-07-28, also
  accepting 2025-11-25. Form mode goes through `elicit()`; URL mode asks first, naming the host.
- **Questionnaire** `when`, `next` and `validate` accept plain-JSON forms beside functions:
  conditions with `all`, `any` and `not`, first-match `next` with `$review` and `$submit`, and rule
  lists.
- **AgentThread** `upsert(item, {after})` places a new item after another.
- **Custom elements for the agent kit and the data views** — `<zx-agent-thread>`,
  `<zx-composer>`, `<zx-block-view>`, `<zx-run-trace>`, `<zx-approval-card>`, `<zx-source-list>`,
  `<zx-run-status>`, `<zx-card-view>`, `<zx-kanban-view>`, `<zx-tree>` and `<zx-chart>`. Data options
  are properties and are never written back to attributes; methods are forwarded to the component,
  and calls made before it exists are queued; events reach the host under their plain names as well
  as `zx-<type>`.
- **`connectUiMessageStream(thread, options)`** and `UI_MESSAGE_STREAM_VERSION` — draw an AI SDK UI
  message stream (`v1`) in an AgentThread: text, private reasoning, tool steps, approvals, sources,
  files, data parts and application tiles. The application keeps the transport. `replay(messageId)`
  rebuilds a response fed again after a reconnect, so its text is not doubled.
- **PromptStarters** — conversation starters for an empty conversation, with `items`, `label`,
  `columns`, `headingLevel`, `setItems()` and a `pick` event. A pick is reported and never sent.
- **Queued messages in Composer** — `queue` and `queueLimit`, `getQueue()`, `clearQueue()`,
  `removeQueued(id)`, and `queue` and `dequeue` events. A queued message goes out as a normal `send`
  with `queued: true`, one each time busy ends.
- **Table `virtual: true`** — windowed rendering: only the rows in view and one viewport of overscan
  above and below are in the DOM, and the table stays one grid over all its rows. Off by default.
  `reveal(id)` scrolls a row into view, drawing it first in a windowed table.
- **`zx-css`** — `npx zx-css select table --out public/zx.css` writes one stylesheet with the core
  sheet and everything those components reach, in `zx.css` order, with `--min`, `--layer` and
  `--list`.
- **`zx.core.css` and `zx.layered.css`** — the core sheet on its own, and an opt-in build with the
  whole library in `@layer zx`, so unlayered application rules win. `./src/components/*.css` exports
  one component's own rules.
- **`@zeyos/zx/locales/de.js`** — a complete German message catalogue, installed with
  `setTranslator((key) => de[key])` and `setLanguage('de')`. A test keeps it complete, and the
  reference lists its glossary.

### Changed

- Storage keys use length-prefixed namespaces, preventing collisions when names contain colons.
  Built-in persisted components migrate known legacy keys once, preserving the originals. Applications
  using `storage()` directly should call `migrateLegacy()` for their own known keys before reading.
- Generic stylesheets exclude the ZeyOS module palette; import `styles/zeyos.css` to retain those colours.
- Locale-aware formatting preserves regional English conventions and follows a usable explicit locale,
  then the active language, then English. Explicit date locales take precedence over host date names.
- Built-in counts and ZeyOS control defaults use the message catalogue. Caller and server labels remain
  unchanged. Short date names use locale abbreviations unless explicitly translated.
- The package includes the Surface guide and catalogue; documented ESM entries preserve field-adapter
  registration when bundled with tree-shaking. Development tools are pinned to the lockfile versions.
- The documentation's ZeyOS client asset has a reproducible build command and a verified source manifest.
- Component documentation explains host-provided integrations: Chart needs a rendering adapter
  (`ChartJsAdapter` uses Chart.js), Font Awesome modes need their icon assets, and ZeyOS data
  bindings need a compatible client. The library has no runtime package dependencies.
- Theme Studio groups specimens into named sections, with a responsive grid, sticky section
  navigation and colour swatches grouped by semantic role. Website navigation adds icons for
  Docs, Layouts and Theme Studio.
- Composer mention suggestions use the floating overlay material, including glass and
  forced-colour treatment where supported.
- The `agent-chat` layout includes an interactive credit-note question built with Surface and
  uses the submitted values in the answer.
- The `ai-chat` layout's empty state uses PromptStarters, and focus moves to the composer after a
  pick.
- The library's remaining text, in Select, Table, Datebox, Filter and the rest, now goes through the
  message catalogue, so a translator reaches it. English remains the fallback, with singular and
  plural forms selected from explicit counts.
- Month and weekday names, and dates in Calendar, ActivityItem, AgentThread and Surface, follow
  `setLanguage()`. With no language set, nothing changes.
- Text options whose default moved to the catalogue no longer hold that English text, so
  `component.options.label`, `treeEl.label` and `chartEl.emptyText` read `null` or `undefined` until
  set. Read the text with `component.msg('tree.label')`.
- `null` in a text option that used to print the word "null" now shows nothing.
- PageUp, PageDown and Ctrl+Home/End inside a control in a thread item stay with the control.
- An answer finishing no longer drowns out "needs your approval" or "needs your answer".

### Removed

- The `filter.choosePart` message, so a host override of it stops applying. Use
  `filter.choosePart.field`, `.operator` and `.value`.

### Fixed

- Country Select presets search custom descriptions. Blurring an unchanged Datebox preserves hidden time fields
  and emits no change. Disabled AppSidebar items remain inert under keyboard activation.
- Empty focus traps focus their boundary and restore its attributes on release. AgentThread follows its
  current scroll container after reparenting and releases listeners from the previous one.
- AG-UI durations are omitted when event timestamps use different clocks or move backwards.
- Filter empty-state markup and Select reset, spinner, disabled and overlay styling follow semantic
  tokens and logical layout. CSS checks cover SVG data-URL paint and shared layout styles.
- Questionnaire ignores stale asynchronous validation, validates the final answer once, refreshes
  replaced field definitions, and includes earlier applicable answers in native form data.
- Slider number-box commits, locale-aware NumberField stepping, normalized FilterPanel values,
  Select typing and async item replacement, locale extension labels, and nested Datebox dismissal.
- NumberField preserves localized digits and minus signs while editing and committing grouped values.
- Persistent messages retain their duration. Tabbox restores a tab stop; MenuButton preserves Tab
  navigation; Breadcrumb overflow keeps links and cancellation; ContextMenu restores invoking focus.
- Launcher ignores stale close events, Dock restores lazy content and destroys hosted sheets,
  SheetStack raises native dialogs correctly, Dialog respects IME composition, and Tooltip remains
  visible while the pointer moves onto its bubble.
- Calendar positions events by local clock time on daylight-saving transitions, retains keyboard
  focus across periods, and rejects invalid resize steps. CodeEditor indentation participates in
  native undo where supported and commits once on blur.
- Tree and Finder ignore stale lazy loads after replacement or destruction. Kanban recomputes its
  drop target during stationary-pointer auto-scroll and on release.
- Http honors cancellation and multipart names, distinguishes timeouts, and accepts legacy
  false-valued success envelopes. FieldUpload with Http retains upload progress and client defaults.
- AgentThread metadata patches preserve streamed blocks. The DOM builder rejects raw HTML sinks
  and unsafe links; roving focus releases removed nodes, and repeated-letter typeahead cycles.
- Landing-page modules and styles load from the same asset revision.
- ZeyOS views can opt into `savedViewFallback: 'baseline'` to browse records when the saved-view
  registry cannot be read, preserving the document and reporting the failure until recovery.
- `printf()` fills every placeholder in one pass, so a value holding `%word%` stays as written.
- `AgentThread.remove()` gives the next item its byline back when it now starts a turn, and moves
  focus to a neighbour when the removed item held it.
- A destroyed AgentThread takes no more items.

## 5.6.0 — 2026-11-03

Agents: a conversation with AI agents drawn from plain JSON — streamed answers, the steps a run
took, the approvals that hold it, the message box, and where the run stands — as library
components instead of layout code. The application owns the transport and the state; model text is
never HTML; whether an action needs confirmation is always the application's decision.

### Added

- **AgentThread** — a conversation as an APG feed (PageDown/PageUp between items, Ctrl+End and
  Ctrl+Home out of it): the person's messages, agents' answers as they stream, run traces,
  approvals and one-line notices, from items `{id, type, author, …}` an agent can produce and an
  application can store. `upsert()`, `patch()`, `appendText()` and `appendBlock()` feed it;
  finished text is never redrawn. Answers carry sources, inline steps, versions with a pager, and
  copy, regenerate, branch and rate actions; the person's messages can offer edit and copy;
  notices can carry an action; any item can link to the application's records (`refs`, `open`
  event); `@name` mentions are marked. One polite status says when an agent starts, answers, needs
  approval or is stopped — streamed text is never read aloud as it arrives. While the reader is at
  the end, new output keeps it in view; scrolled up, "Jump to latest" appears.
  `AgentThread.register(type, render)` draws an application's own item types.
- **BlockView** / **`renderBlocks()`** — an answer drawn block by block inside `.zx-prose`:
  paragraphs, headings, lists, quotes, code (coloured for js, ts, json, sql, python, shell and css;
  `lines: true` numbers and wraps it), tables, figures, callouts and artifact cards. The inline
  grammar is `**bold**`, `` `code` `` and `[n]` citations, nothing else. `appendText()` streams
  into the last paragraph; a marker split across two chunks resolves when its close arrives.
  `blocksToMarkdown()` and `blocksToText()` export an answer.
- **RunTrace** — what a run did: tool calls with their arguments and results, retries under the
  call they repeat, hand-offs between agents, plan tasks, a person's requests and decisions,
  per-step links, a live clock on the running step, and a one-line summary ("Worked for 41 s ·
  5 tool calls · 1 retry") that a plan can replace with its own title.
- **ApprovalCard** — a request that holds a run until a person answers: details and a preview,
  Approve, Edit (a form from `fields`) and Reject (with a reason) on A, E and R while it has
  focus, an optional typed confirmation, and an answered state that stays as the record. Only the
  values the person changed are listed as edited; `update()` changes a waiting request in place.
- **SourceList** — the sources an answer cites, each with a card of its title, place and passage; a
  source that names a tool call reveals it. Nothing remote is ever loaded to draw one.
- **Composer** — the message box: Enter or Mod+Enter sends, `@` mentions, `/` commands through the
  Launcher, attachments by button, paste or drop, context chips, extra tool buttons (plain,
  toggles or disclosures), a draft that survives a reload, and a Send button that becomes Stop
  while the agent works. `update()` changes its label, placeholder, hint and note in place.
- **RunStatus** — where a run stands: state as glyph and word, a summary, a steps progressbar,
  started / working time / waiting or blocked since / finished, and token and cost meters that warn
  from 80% of a budget. `compact` draws the state alone as a pill for a narrow header.
- **Avatar** `activity` (idle, thinking, working, needs you, blocked, offline) — a dot that differs
  in shape as well as tone, named in the accessible name — with `animate` joining one shared
  presence animation that runs only on screen, sleeps while the page is hidden and rests under
  reduced motion, and `phase` to keep two avatars of one agent out of step.
- The run states gain `blocked`; documentation gains an **Agents** chapter and component group.

### Changed

- The **ai-chat**, **agent-chat** and **agent-workspace** layouts are built from these components,
  so each is a reference for wiring them; their own stylesheets shrank from about 4,000 lines to
  under 1,500.
- Documentation site: navigation levels are told apart by size, weight and colour together.

## 5.5.0 — 2026-11-03

Calm and precise: a reading register beside the interface one, one row rhythm, navigation that
recedes, figures without boxes, one chip shape, keycaps everywhere, and colour overrides that reach
every theme region.

### Added

- **Reading type.** `.zx-prose` sets authored content — a document, a record's notes, a message
  body, an assistant's answer — in its own register: `--zx-font-prose`, `--zx-prose-size`,
  `--zx-prose-leading` and `--zx-prose-measure`, so a product can set its documents in a serif
  without touching a control. Headings, lists, quotes, code, marks, frameless tables and figures
  are covered; `data-size="sm"` sets prose at the interface size and `data-zx-measure="full"` drops
  the measure. `.zx-callout` sets a paragraph apart: neutral by default, `data-kind` for a status,
  `data-tone` for a category. `proseAnchors(root)` adds a revealed copy-link to every heading with
  an id.
- **`kbd()`** — keycaps for every shortcut hint, with platform glyphs for `Mod` and the named keys
  (`keyLabels()` returns the labels without DOM). Button shortcuts, the Launcher's hints and the
  Questionnaire's keys use it; menu shortcuts share its type.
- **Row rhythm and one type base.** `--zx-row-height` (36px by default) follows the control height,
  and Table body rows are exactly that tall. `--zx-text-base` drives every `--zx-text-*` step, so
  changing the base keeps the hierarchy; setting `--zx-text-md` alone still moves only the control
  size.
- **Revealed affordances.** `data-zx-reveal-host` / `data-zx-reveal` show a secondary action while
  its row is pointed at, focused, current, selected or has a menu open — keeping its space and its
  tab order, and always visible on touch screens and under contrast preferences. TreeView
  `rowActions(node)` and AppSidebar item `actions` build on it: up to two icon buttons per row, the
  rest in an overflow menu, every label naming its row, the same actions in a context menu, and the
  APG keyboard maps unchanged.
- **StatTile** `variant: 'plain'` (no frame or fill; the figure at the title weight in tabular
  figures) and `emphasis` (one figure leads its row).
- **Datebox, DateTimeBox and DateRangeBox** take `displayFormat`, shown while the field is not
  focused, so a screen reads one date format; `format` stays the typing format.
- **Named icon sizes** per role (`ICON_SIZE`) in the icon module; every chevron, dismiss and check in
  the components uses them, and the text glyphs that stood in for icons are icons.
- New roles: `--zx-color-text-chrome` (navigation at rest, above 7:1 on the chrome),
  `--zx-color-border-chrome` (the line where a chrome column meets the canvas: none in light, a
  hairline in dark, under `prefers-contrast: more` and in forced colours), `--zx-radius-panel` (a
  panel's corner, concentric with the rounded items it holds) and `--zx-weight-title`.
- Theme studio: text size moves the whole type scale; **Rows** (Compact, Default, Relaxed) and
  **Reading** (typeface, size, measure) controls with a prose specimen; a **Paper** neutral tint
  whose warmth reaches the page and tapers away in dark; and the **Folio** preset
  (`data-zx-preset="folio"`): ink blue on paper with a serif for reading. Ocean takes compact rows.

### Changed

- **Colour overrides on `:root` reach every theme region.** Every colour role is declared once on
  `:root`, as `light-dark(<light>, <dark>)` where the themes differ, and a theme element sets only
  `color-scheme`; an application's or the theme studio's override now reaches light, dark, auto and
  nested regions alike. Browsers without `light-dark()` keep the per-theme blocks. Script that reads
  a colour token as text receives the `light-dark()` expression — resolve it through a probe's
  computed colour, as Chart now does. Rendering is unchanged.
- **Focus is one opaque 2px accent line** that reaches 3.5:1 or better on every surface and row,
  for every preset and tint, in both themes.
- **State is never lost under the pointer:** selected, current and striped table rows, pressed
  CheckButtons, the current navigation item and pressed list tools keep their fill on hover, and a
  trigger stays pressed while its menu is open. Hover now shows in dark on default buttons and
  CheckButtons.
- Menus, listboxes, the tag picker and the Launcher use the concentric panel corner (6px at the
  default base); segmented thumbs are concentric with their tracks.
- Navigation labels rest one ink step under the content and come up to the full text colour on
  hover, focus and when current. Breadcrumb ancestors shorten before the current page does.
- **One chip shape.** Badge takes its height from the row and keeps 12px text at both sizes; a
  status is a pill with a 6px dot, a toned tag a small rectangle. TagPicker draws its tags with the
  same construction (they now carry `zx-badge`). Chips use one fill and no border; their remove
  buttons sit inset.
- Placeholder and border inks used as text or data marks (Stepper's "Optional", StatTile's
  sparkline, Rating's empty stars, ViewSettings' lock, Select's neutral status icon) moved to the
  muted and subtle text roles. Counts and badges use tabular figures; avatar stacks overlap less
  and their overflow chip is opaque. In dark, a resting surface gets a lit top edge instead of a
  shadow.
- Layouts: reading surfaces (wiki article, issue description, mail body, assistant answers, record
  notes) use `.zx-prose`; property lists share one label column per inspector and one value edge;
  header rules appear once content scrolls under them; record pages set their figures on the page.

### Fixed

- FileItem's progress track used `--zx-radius-pill`, which nothing declares.
- The documentation site's header showed a stale version when served from source.

## 5.4.0 — 2026-10-29

Glass rebuilt as a lit pane with a body under it, five more materials in the theme studio, and a
choosing guide at the head of the agent reference.

### Added

- Five materials in the theme studio beside Flat, Glass and Deep glass: **Frost** (milk glass —
  heavy diffusion, no coherent reflection), **Smoke** (tinted glass with a real body that darkens
  the scene behind it), **Paper** (opaque and matte: a contact shadow, a modest cast and a fine
  tooth), **Satin** (opaque and brushed: a soft sheen across raised surfaces, a bright rim on
  controls) and **Enamel** (an opaque body under a glossy coat: a narrow highlight along the top
  edge and a darker foot). The opaque three filter nothing, so they render cheaply and survive
  every fallback unchanged. Every material is a complete recipe over the same roles, exported as
  token overrides.
- Six glass ingredients the stylesheet declares per theme and every recipe composes —
  `--zx-color-glass-rim`, `-ring`, `-lift`, `-shade`, `-edge`, `-tint` — and `--zx-glass-grain`,
  a faint grey tooth; one material recipe therefore serves light and dark alike. The shade is a
  pane's own body — white in light, black in dark — so every translucent material keeps a floor
  under which the scene cannot drag text contrast, and the browser smoke suite asserts that floor.
- The agent reference opens with "Choosing what to build with": every screen mapped to the layout
  to start from, every job to its component, the theming decisions an application makes, and
  what never to build by hand; both `llms.txt` indexes and the README carry the layout-first rule.

### Changed

- **Glass is a lit pane, not a grey tint.** The stylesheet's own material (the studio's Glass) is
  rebuilt: a thinner base under a white lift from the top edge instead of a grey wash, the light
  on the pane's edge — a near-white top rim, a hairline inner ring and, in dark, a cut outer line —
  rather than a corner specular on its face, a filter that saturates so the colour behind survives
  the blur, and a faint accent caustic at the far corner. The lift stops short of the pane's
  middle, so the face stays optically quiet. **Deep glass** is a genuinely thick pane rather than
  the same numbers turned up: a lit top line, a darker foot, a narrow inner glow, one faint
  diagonal band, more refraction and a fine grain under the reflection. Applications that override
  `--zx-overlay-surface-image`, `--zx-glass-overlay-shadow` or the glass filters keep their
  values; everything else follows.

### Fixed

- A toast's status tint reached only the info colour: the tint was written into the toast image
  token, which resolves at the theme root. The toast composes its own tint over the shared image.
- Without `backdrop-filter` support, cards, navigation chrome and controls kept their translucent
  glass colours; the fallback now makes every glass role opaque, as the overlays already were.
- A resting card on an opaque material took the overlay's elevation.

## 5.3.0 — 2026-10-29

The record collection's toolbar, chips, drawers and pager become one shared composition in the
layout kit, and the CRM and the issue tracker are rebuilt on it.

### Added

- `CardView` `keyboard: 'roving'` — the APG grid keyboard model the `Table` already has: the
  collection is one Tab stop, arrows move between cards and group headings by the rendered rows,
  Home/End and Page keys, Enter activates, Space and Shift+Arrow select, Ctrl/Cmd+A selects all;
  focus is kept by record id across re-renders. `'tabs'`, the default, is unchanged.
- `CardView` `collapsibleGroups`, `collapsedGroups`, `setGroupCollapsed()`, `getCollapsedGroups()`
  and the `groupcollapse` event; `renderGroupHeading(context)` renders a group's heading with the
  id, label, count, records, collapsed state and a `toggle()`.

### Fixed

- A narrow `Search` field squeezed its submit and clear buttons below the control height.

### Website

- The record collection's composition — toolbar, chip strip and chip editors, the Filters and View
  settings drawers, page slicing, grouping, pagination, board axes and the keyboard map — is one
  shared layout-kit module, with `other` buckets that write back, a base filter for tabs and
  scopes, a split empty state, a `rendered` event and one-line toolbars beside an open drawer.
- **CRM**: companies, people, deals and the curated lists use the shared overview: inline search,
  the Filter, Sort and View drawers, the five-way shape switch, chips and the pager under the saved
  view tabs. Companies gain cards and a stage board, people gain cards; owner and tier have
  Unassigned and No tier buckets so no record drops out of a grouped view; the ARR total rides the
  count line and the board columns keep their totals.
- **Issue tracker**: the list is a roving `CardView` in the tracker's dense row anatomy with
  collapsible group headings carrying status glyphs and counts and "New issue in <group>" on each;
  the board takes its swim lanes from the grouping; the fixed tabs stay in the header.

## 5.2.0 — 2026-10-29

A record collection pattern with a five-way view switch and filter chips, two components to go
with it, and sixteen consistency fixes across the library.

### Added

- **`WorkspaceSwitcher`** — the account or workspace switcher at the head of a module menu: the
  open workspace's tile, name and secondary line with a chevron, opening a menu of the user's
  workspaces as `menuitemradio` rows followed by workspace actions; `compact` shows the tile
  alone. `select` is cancelable, `setActive()`, `setWorkspaces()`, `setCompact()`. The layout
  kit's `suiteNav()` takes a `workspace` option that puts it in place of the brand.
- **`ViewSettings`** — the content of a "View settings" drawer: search the hidden fields and add
  one with an explicit button, see every field's type glyph, arrange the shown fields by pointer
  or keyboard (announced, auto-scrolling), hide them, choose the grouping, and set a board's
  columns, swim lanes and empty-column rule. `bind(view)` keeps it in step with a record view; a
  `locked` field is offered neither to hide nor to move; the panel's own `fields` act as the
  allow-list when bound.
- `ListToolbar` view presets `table | list | cards | gallery | board`, with bundled glyphs
  `table`, `image`, `columns`, and `type`, `hash`, `mail`, `link-2`, `circle-chevron-down` for
  field types.
- `Filter`: fields take an `icon` shown in the searchable picker; choice icons are drawn; a
  many-valued operator on fixed choices uses a `TagPicker`; compact rows show their group's
  and/or as a pill that switches the logic; `withinLast` / `withinNext` take an amount and a unit.
- A default English message catalogue in core (`defaultMessages`): `msg(key)` resolves the
  instance table, the host translator, the class defaults, then the catalogue, so no raw key
  reaches the screen without a translator. A test keeps it complete against every key in `src/`.
- `src/core/overlay-stack.js` — one registry of open overlays with the z-order, Escape routing
  to the topmost layer, and the outside-press test along the opener chain; `Modal`, `Sheet`,
  `Dropdown`, `MenuButton`, `ContextMenu`, `Tooltip`, `Message`, `Launcher` and the rail flyouts
  use it.
- `Table`: the APG grid and treegrid keyboard model — arrows, Home/End, Page keys, Enter to
  activate, Space and Shift+Arrow to select, Ctrl/Cmd+A — on tables that are `selectable`,
  editable, hierarchical, listen for `rowclick`, or set `interactive: true`; focus kept by row id
  across data changes; `label` / `labelledBy` for the grid's name; row controls named by the row's
  first text cell; 24px targets on checkboxes and sort buttons.
- `RecordView.getFieldControls()` and `mountFieldControls(target)`; `KanbanView` honours
  `fieldControls.target`; `ListToolbar.bind()` mounts the chooser through them.
- `MenuButton.toggle()`; `Select.get()`; `Field` `readonly` and `setReadonly()`;
  `FilterPanel` `timeZone`; `dataFilterStateToFilters(state, defs, { timeZone })`; the ZeyOS
  bindings' `load({ replace, pageSize })` and `pageSize` getter; `rovingTabindex` `rtl: 'auto'`;
  `--zx-surface-shadow`.
- `Pagination` and `Search`: the summary and page size sit at the start of the bar, the pager at
  the end; the search input fills a stretched field so the submit glyph stays on its trailing
  edge.

### Changed

- Geometry tokens (control sizes, blur, filters) are declared on `:root` only; the theme blocks
  carry colours. A nested light region no longer resets an application's `--zx-control-height`.
- Every `outline: 0` in the stylesheets became `outline-color: transparent`, and `base.css` draws a
  solid `Highlight` outline on `:focus-visible` under forced colors.
- The token lint covers `icons.css`, flags tier-1 accent, module and shadow names in component and
  layout CSS, modern colour functions, raw colours in `var()` fallbacks, and outline suppression.
- A host translator now takes precedence over a class's own `defaults.msg`, which makes `Field`,
  `Form` and `Questionnaire` translatable; a translator that returns the key counts as no answer.
- `Calendar` message keys are namespaced (`calendar.next`, `calendar.today`, …); the bare keys are
  still honoured for one version.
- Light dismiss stops at the first overlay that contains the press: a press in the upper of two
  light-dismiss sheets no longer closes the lower one. Anchored popups and toast regions are hosted
  inside the open dialog their anchor sits in.
- The ZeyOS `zeyosTable` / `zeyosView` bindings share one loader; an invalid page or page size
  throws a `RangeError` and non-object filters a `TypeError` where they used to clamp, and a
  rejected call changes nothing. `Pagination`'s documentation shows the real mapping
  (`offset = (page - 1) * pageSize`, `load({ page: page - 1, replace: true })`).
- `Field`'s `code` type reports `change` on commit and `input` on every keystroke.
- `Fieldset.addField()` writes with the caller's options; a component's own `change` listeners
  hear a non-silent `setValues()`.

### Fixed

- Menus, dropdowns, context menus, rail flyouts and toasts were inert while a modal `Dialog` or
  `Sheet` was open; a non-modal `Sheet` closed itself when an item was chosen in a menu inside it,
  and Escape closed the sheet while leaving its dropdown open; an Escape another control handled is
  ignored; a `Dropdown` panel is reachable with Tab, and Tab out of a panel holding a `Select` or a
  roving toolbar lands after the trigger.
- `AccountMenu.toggle()` threw.
- `Table`, `CardView` and `DataFilter` showed raw message keys without a translator.
- `Table` rows were not focusable, so `rowclick` and single selection were mouse-only; re-rendering
  a table scrolled the page back to it.
- `Fieldset.addField()` could not read, write or disable `get()/set()` components.
- `Field` emitted `change` twice for `slider` and `code`.
- Focus dropped to `<body>` after moving a field in the record-view chooser and after every
  `FileList.updateItem()`; `ActivityList` had the same fault. The move is announced and Escape
  closes the chooser.
- `rovingTabindex` took ArrowLeft/Right/Home/End from text fields inside a `Toolbar`, and missed a
  disabled `<fieldset>` around its items.
- `FilterPanel` and the ZeyOS query conversion used the browser's local midnight for dates; both
  take the instance time zone.
- `--zx-shadow-1`, a tier-1 token, was used by three components; `MasterPanel` wrote a module
  accent property nothing read.
- The layout icon pack no longer shadows bundled glyphs.

### Website

- **Record collection**, a new screen pattern: one toolbar over the same records as a table, a
  list, cards, a gallery and a board; dynamic filters as editable chips with all/any matching and
  a Filters drawer holding the expression editor, kept in step both ways; a View settings drawer
  bound to the current presentation, with the board's axes resolved so columns and swim lanes
  never share a field; grouping, saved views, a stage facet, bulk actions, a workspace switcher at
  the head of the module strip, and the pager. Keys: 1–5 views, F and V for the drawers, / for
  search, N for a new record, ? for the sheet.

## 5.1.0 — 2026-10-22

### Added

- **`ModuleBar`** — the module level of an application: one colour-coded tile per module in a
  vertical strip or a horizontal bar. Modules take a theme `tone` or any CSS `color`, and draw as
  `tint` (default), `solid` (the classic identity tile), or `plain`; `labels: 'below'` prints names
  under the tiles, `labels: 'beside'` beside them as a navigation column of its own, and
  `setLabels()` switches between the two; a section of modules is a heading over them, or a rule
  between groups on an icon strip. A module's children open as a flyout menu, or (`menus: 'none'`) are left to a
  panel the application owns, with `setExpanded()`, `aria-expanded`, and `aria-controls`. Modules
  that do not fit, or are not `pinned`, are under an "All modules" catalogue — grouped, filterable,
  arrow-navigable — while the current module stays on the bar. One Tab stop, arrow keys, Home/End,
  and type-ahead; `setBadge()` updates a count in place; `partitionModules()` and
  `resolveModuleColor()` are exported.
- **`AppSidebar` sections** — `{ section: true, label, actions, children }` is a quiet heading over
  rows at its own level, so one sidebar replaces several stacked ones: one landmark, one keyboard
  sequence, and on a rail a separator.
- **`AppSidebar` `layout: 'modules'`** — the top level becomes a `ModuleBar` strip beside a panel
  with one module's menu, plus that module's own `header` and `content`. Choosing a module fires a
  cancelable `modulechange`; `setModule()`, `getModule()`, `setBadge()`, `setModuleLabels()`, and
  `moduleBar` presentation options. Three presentations — both menus expanded, the module menu
  collapsed to icons beside the side menu, or both collapsed with every menu as a flyout — and a
  small three-way switch at the foot of the strip to choose between them (`presentations`,
  `presentation`, `getPresentation()`, `setPresentation()`, `togglePresentation()`,
  `presentationchange`).
- **ZeyOS module bar** — `zeyosModuleItems()`, `buildZeyosModuleBarConfig()`,
  `buildZeyosAppSidebarConfig()`, and `zeyosModuleBar()` build both from the launcher's shell
  state plus each module's menu and badges, in the ZeyOS identity colours.
- `AccountMenu.setCompact()` switches between the avatar alone and the avatar with name and role.
- **Menu choices** — a `{type: 'choice', label, value, options, onselect}` entry in `MenuButton`
  and `AccountMenu` items: a setting chosen in place as a small segmented group of
  `menuitemradio` options, the menu staying open. `AppSidebar`'s `presentationChoice()` returns
  its layout switch as one, `presentationGlyph()` draws its pictograms, and
  `presentationSwitch: false` takes the switch off the strip.
- `--zx-color-tone-{blue,…,slate}-solid`, solid identity fills the white icon glyph reads on in
  both themes, and `AppIcon`'s `tone` option that uses them.
- A `grid` (`table-cells-large`) icon in the bundled set.

### Fixed

- `position()` adds its name to the anchor's `anchor-name` list and removes only its own, so a
  tooltip and a menu on one trigger no longer overwrite each other — a keyboard-opened rail flyout
  appeared at the page origin.
- `AppRail`: a tile's tooltip stays quiet while its flyout is open, so the first Escape closes the
  flyout, and on a vertical rail ArrowLeft leaves a top-level flyout for its tile.

### Website

- Every layout with a navigation column now shares one suite navigation: the Zx mark, the ACME
  modules under their headings, the signed-in user, and the layout's own menu. The account menu
  opens above the account and holds the layout — both menus expanded, the module menu collapsed,
  or both collapsed — and the theme — light, dark, or system — each a three-way choice; Mod+B
  steps through the layouts, and the choice is remembered. Below 1440px the module menu keeps
  its labels off, between 860 and 1180px both menus start collapsed, and below that the navigation
  is a drawer; choosing another module's screen opens that layout, and each layout's menu ends with
  a "More in <module>" section leading to its sibling layouts.
- The fictional company the layouts share is now called ACME.

## 5.0.0 — 2026-10-09

Xenon now has one geometry and a quieter finish. The cozy and compact view modes are gone; in their
place is a single, slightly tighter default whose spacing, corners, and control height are tokens a
product sets once. On top of it the visual language was refined: "where you are" is a neutral
fill rather than a block of accent colour,
status colours no longer borrow the brand green, chrome and canvas separate by tone instead of by
lines, labels are sentence case at medium weights, and icons are outlines.

The other half is what building twenty complete screens on the library asked of it. A layout
gallery of application templates and screen patterns — mail, an issue tracker, a knowledge base, AI
chat, an agent workspace, invoicing, inventory, workflows, infrastructure, CRM, and the screens
inside them — every one usable from a phone to a wide screen and clean under an accessibility
audit. What those screens refined: some forty component fixes, status colours that read as
text, nested dark themes, and focus that never falls to the page. And what they needed: motion as
a reader's setting, a command palette with pages, toasts that carry their action, busy buttons,
type-to-confirm, and public status and priority glyphs.

### Breaking

- **Form field keys are no longer element ids.** Control ids are generated per Form and Fieldset
  instance (`<idPrefix>-<key>`; `idPrefix` makes them predictable), so a form mounted twice repeats
  no id and a key such as `stage` never collides with `#stage` elsewhere. The key stays the field's
  `name`, the native control's `name`, and its `data-field-id`; radio groups are named after the
  control id. Code that looked a control up by `#<key>` reads `form.getField(key).controlId` (or
  queries `[data-field-id="<key>"]`) instead. An explicit `id` that differs from the key is used as
  given, and the legacy compatibility layer keeps key ids.
- **Density modes are removed.** `data-zx-density` (`cozy` | `compact`) no longer has any effect,
  `styles/tokens/density.css` no longer ships, and no component carries density-specific rules.
  Migration: drop the attribute. To tighten an application — or one region of it — set
  `--zx-space-unit` and `--zx-control-height` instead, for example
  `:root { --zx-space-unit: 3.5px; --zx-control-height: 28px; }`, which is close to what compact
  used to do without shrinking the type.
- **`FileItem`'s `density` option is now `identitySize`** (`'sm'|'md'|'lg'`, the size of the
  file's icon and name), and `FileList` items take the same name. The word now means one thing
  nowhere in the library.

### Changed

- Every toast pauses while it holds focus as well as hover, resumes when neither applies, and
  returns focus to where it came from if it closes while focused.
- Sheet slides on `--zx-ease-drawer`; KanbanView's drag preview and grabbed card take
  `--zx-drag-shadow`. A solid primary button's pressed step is darker than its hover step.
- Launcher `select` and `error` details carry `page`; closing the launcher returns it to its root.
  The status and priority glyph styles are `.zx-status-icon` and `.zx-priority-icon` (Select's
  glyphs keep their old classes as well).
- **`Select.priority()` reads by height, not hue**: levels are four grey signal bars filled to the
  level in muted ink, and only the highest is coloured — a danger square with "!". It offers "No
  priority" (value null, message `priority.none`) at the head of the list; `clearable: false`
  restores the old list, a required priority field leaves it out, and the legacy compatibility
  select keeps its old list unless it allows empty values. Values and message keys are unchanged.
- **Quiet NumberField** start-aligns its value with the quiet values around it; both steppers sit
  at the trailing end, shown on hover or focus.
- **Field `type: 'html'`** draws no input frame; display content keeps a control's height.
- **Toggle labels** start-align and wrap like text, the track level with the first line; a field
  beside a taller one keeps its label and control at the top of its cell.
- **FileItem** shows a readable type ("PDF", "Image") instead of the MIME type and picks its icon
  from the MIME type when the icon set has one.
- **AppSidebar** creates its own root as a `<div>` (the `<nav>` inside is the landmark), so it no
  longer adds an unnamed complementary landmark; `getItems()` leaves out empty `children`.
- **Table** puts `data-column` on every header and body cell in every mode; **KanbanView**
  assignee faces take Avatar's tint from the name (or a descriptor `tone`); the neutral soft
  **Badge** is a wash of the text colour, visible on raised dark surfaces, and a small dotted
  Badge has 12px text and a 4px gap.
- **ZeyOS enums read as labels** ("Invoiced", "Partly paid") in generated tables and forms; a
  schema `{value, label}` is used as given. **ZeyOS date-only fields are calendar days** — indexed
  `date`, `duedate`, `birthdate`, `datefrom`/`dateto` outside appointments and events, `datecancel`,
  and `lastbilling` show no time and are stored as midnight in the instance's zone (`timeZone`,
  default the browser's); `lastmodified` and the appointment, event, comment, record, and
  document-version timestamps are date-times.
- **Spacing derives from one unit.** `--zx-space-1` … `--zx-space-8` are multiples of the new
  `--zx-space-unit` (4px by default, so the steps are unchanged at 4–40px).
- **Corners are smaller and proportional.** `--zx-radius` is now `4px`, and `-sm`, `-md`, `-lg`,
  and `-xl` are ×0.5, ×0.75, ×1, and ×1.5 of it — 2 / 3 / 4 / 6px, down from 3 / 5 / 7 / 11px — so a
  theme that scales the base keeps every step in proportion. `--zx-control-radius` still follows
  `-lg`. Panels that used `-xl` (Launcher, Sheet, the AppSidebar and AppRail items) use `-lg` or
  `-md`; ValueList chips and record-card metadata chips are no longer pills, and the SortControl
  direction button is a control rather than a circle.
- **Controls are 30px tall** (`--zx-control-height`, from 32px). `--zx-control-pad-x` stays 10px
  and text sizes are unchanged.
- **Structured menus are tighter.** AppSidebar rows are one control tall (from control + 8px) with
  2px between rows, 12px between groups, and a 3px corner. A text-only child starts under its
  parent's label; a child with its own icon steps in 16px, just clear of the guide line, instead
  of a whole icon column. The rail flyouts follow. TreeView indents 12px per level (from
  18px) with a 4px block padding per row. MenuButton, ContextMenu, Select, TagPicker, Launcher,
  Finder, Checklist, and the Table column menu share one row: 4px × 8px padding, the smallest
  radius, panels at `--zx-radius-lg`, and section labels no taller than an item.
- **"Current" is neutral, and nothing is docked to an edge.** Where you are — the active
  navigation item (AppSidebar, its rails and flyouts), the open TreeView node, the current Finder
  column entry, the active tab in every Tabbox variant, the pressed ListToolbar view, the current
  Calendar view, Launcher app and Pagination page — is a neutral `--zx-color-bg-current` fill with
  the text colour at weight 600; the edge marker beside the active item is gone. What you have
  *picked* (checked rows, chosen options, a multi-selection) keeps the accent tint. A rail item
  whose flyout holds the active route takes the accent colour. Forced colours still use the
  system's selected pair.
- **One solid accent per screen.** Solid accent is for the primary button; tab underlines, pressed
  toggles, and decorative icons no longer use it. In dark, the primary button sits on the accent
  600 step with white text (`--zx-color-accent-solid` / `--zx-color-on-accent-solid`) instead of
  the bright 400 step.
- **Status green is its own colour.** `--zx-green-*` is a yellow-green status ramp that no longer
  matches the default ZeyOS accent, so a "success" badge or chart segment never reads as branding.
  The brand values moved to `--zx-emerald-*`, which the default accent points at.
- **Dark theme is layered.** Page, chrome, surface, raised, and overlay steps sit off near-black
  (#1b1b1e → #313136), primary text is about 90% white, and borders are translucent white.
- **Quieter type.** Decorative upper-case and letter-spaced labels are gone from every component
  (menu and Select groups, Launcher groups, StatTile labels, Calendar weekdays, Table headers, …);
  row and label weights moved from 600 to 500, titles to 600–650, and UI text is set with
  `--zx-tracking-tight` and Inter's `cv11`. Field labels and Fieldset legends are small, medium, and
  muted, so values lead.
- **Tables** drop the header band (muted medium labels on the surface), divide rows with
  `--zx-color-border-subtle`, and set numbers in tabular figures.
- **Avatars** fall back to a colour picked from the name (one of eight tones) with no ring, at
  24 / 32 / 40px, and show one initial below 24px.
- **StatTile** labels are sentence case, values 24px tabular, the icon is a muted glyph without a
  coloured chip, and tiles in a row line up whether or not they carry a sparkline.
- **EmptyState** draws its icon in `--zx-color-text-subtle` and its title semibold.
- **Danger is legible as text.** Light `--zx-color-danger` moves to the 600 step and the dark
  danger tint is lighter, so danger ink keeps 4.5:1 on every surface and on its own tint, as the
  other status colours do (now tested for all four in both themes and every preset).
- **The dark selected tint is lighter** (13% of the accent instead of 18%), so muted text on a
  checked row or chosen option keeps 4.5:1 under every preset (now tested, light and dark).
- **Toasts lose their coloured leading-edge bar**; the kind shows in the icon and a tinted border,
  as everywhere else nothing is docked to an edge.
- **Button key hints** are quieter by colour and weight instead of opacity, which left them below
  4.5:1 on a solid primary button.
- **Select.entity** shows an entity without a colour as a neutral tile with a muted glyph; before,
  the glyph was white on the pale accent tint and could not be seen.
- **Icons are Lucide outlines.** The bundled set renders as strokes in `currentColor` (ISC; a
  1.75-unit stroke per 24 that never thins below 1px), with every existing name kept. Bundles keep
  the licence notice. A chosen Rating star is drawn solid.
- **The theme studio's Density section is now Spacing**: a slider for `--zx-space-unit` (3–6px).
  The radius slider sets `--zx-radius` in pixels (0–10px), the standard recipes carry a spacing
  unit instead of a density, Copy CSS exports the unit, and a theme saved by an earlier studio
  still loads.

### Added

- **Motion as a setting.** `data-zx-motion="reduced"` on any element stops motion inside it: the
  duration tokens become `0ms` and a base rule stops CSS animations and transitions, while state
  changes still apply; the system preference zeroes the tokens too. `prefersReducedMotion(element)`,
  `watchMotion(element, fn, { signal, immediate })`, and `MOTION_ATTRIBUTE` let script follow it;
  Chart passes `reducedMotion` to its adapter and `ChartJsAdapter` turns animation off under it.
- `--zx-ease-spring` (a small overshoot) and `--zx-ease-drawer` (a decisive ease-out) beside
  `--zx-ease`, and `--zx-drag-shadow` for an item being dragged.
- **Launcher pages.** An item with `items` (an array, or a loader `(query, { signal })`) opens a
  nested page: a scope chip in the input, Backspace, ArrowLeft, or × to go back, "⌫ Back" in the
  footer, `open({ page })`, `back()`, `getPage()`, and a `page` event. Items take a `hint` (muted
  text at the end of the row), `shortcut` key caps, and `keys` for `aria-keyshortcuts`.
- **Message `action`** (`{ label, onclick, kind }`, a small button that runs and closes the toast;
  a toast with an action stays at least 8 seconds) and **`leading`** (a node such as an Avatar in
  place of the kind icon).
- **`Dialog.confirm({ confirmText })`** — type-to-confirm: a labelled input that has focus, and a
  confirm button and Enter that work only on an exact match.
- **Busy buttons.** `button({ busy })` and `setButtonBusy(button, busy)` show a spinner in place of
  the icon, set `aria-busy`, and ignore activation while the action runs — but keep the button
  focusable, so focus does not fall to the page as it does from a disabled button.
- **`statusIcon(status)` and `priorityIcon(level)`**, the glyphs `Select.status()` and
  `Select.priority()` draw, for lists, boards, and filters; decorative unless given a `label`.
- `idPrefix` on Form and Fieldset; Field `name`, `field.name`, and `field.controlId`.
- Checklist `hideLabel`; TagPicker `toneKey` (default `'tone'`), colouring a tag the way a Badge
  `tone` does; ActivityList `variant: 'compact'` for cards narrower than 30rem; Table column
  `ariaLabel` for a blank or terse header; FileItem `typeLabel`; `Dialog.prompt` `okLabel` and
  `cancelLabel`.
- `MenuButton.open({ returnFocus })` (also on `focusFirst()` and `focusLast()`) and
  `Message.disposeRegion(scope)`.
- ZeyOS: `zeyosTable` passes Table options through (`variant`, `zebra`, `stickyHeader`,
  `responsive`, `growing`, `emptyText`, `rowClass`, `rowKind(s)`, the column chooser, and the Table
  listeners; editing, row reordering, and hierarchy stay out because the binding never persists
  them); `timeZone` and per-field `formats` on `zeyosTable`, `zeyosForm`, `zeyosView`, and
  `resolveFields`; `unixSecondsToCalendarDay()` and `calendarDayToUnixSeconds()`; `zeyosForm`
  `scope` and `notify`.
- **Colour roles:** `--zx-color-bg-current`, `--zx-color-bg-chrome`, `--zx-color-border-subtle`,
  `--zx-color-text-subtle`, the categorical tones `--zx-color-tone-{blue,teal,green,amber,orange,
  red,pink,violet,slate}-{bg,fg}`, and the chart series `--zx-color-chart-1` … `-8`, whose first
  series is deliberately not the accent. Contrast is tested in both themes and all six presets.
- **Type tokens:** `--zx-text-3xl` (30px), `--zx-weight-medium`, `--zx-weight-semibold`,
  `--zx-tracking-tight`, `--zx-tracking-title`.
- **Quiet fields:** inside any `[data-zx-fields="quiet"]` container, native fields and Select,
  TagPicker, Datebox, DateRangeBox, NumberField, and Timebox show their frame only on hover and
  focus — property panels read as data, not as a wall of boxes.
- `Table` / `TableView` `variant: 'plain'` (no frame, no header band) for tables inside cards;
  `badge({ tone })` with the categorical tones (and `BADGE_TONES`); `Avatar` `tone`, `avatarTone()`
  and `AVATAR_TONES`; `StatTile` `caption`, read with the value.
- `registerIcons()` accepts outline glyphs as `[viewBox, path, 'stroke']`; `[viewBox, path]` pairs
  still render filled.
- `Tabbox` `label`, the tab list's accessible name.

### Fixed

- A destructive `Dialog.confirm` started focus on the destructive button; it starts on Cancel, the
  least destructive choice (type-to-confirm starts in its input).
- On a phone, toasts covered the header's controls; they rise from the foot of the screen there.
- A ghost Button showed no focus ring: its `box-shadow: none` outranked `:focus-visible`.
- Select's loading spinner never turned (it read an undefined duration token).
- The Launcher's search row could push its close button off a narrow screen.
- A `[data-zx-theme="dark"]` region on a light page inherited light glass, overlays, hover and
  current fills, tone tints, and focus ring: colours derived from other theme colours were resolved
  on `:root` only. They are restated on every theme element now; geometry overrides on `:root`
  still reach nested regions.
- Overlays (Dropdown, Tooltip, MenuButton, ContextMenu, Modal, Dialog, Sheet, Launcher) created before their
  anchor or scope was in the document parked their panel on `<body>`, outside the theme scope; they
  find their host on first open.
- Choosing a MenuButton item dropped focus to `<body>`; it returns to the trigger. CodeEditor
  trapped the keyboard; Escape then Tab leaves it, as documented.
- Floating Message regions kept sending toasts into an emptied host and were never removed.
- Table and Grid number and date editors select their content on entry (typing "6" over "1.00"
  gives 6); sortable headers use the same font as the others; no scrollbar gutter is reserved on a
  table that does not scroll; a blank header has an accessible name. TreeView type-ahead calls
  `preventDefault` and leaves text controls in rows alone.
- Table's selection checkboxes and row-reorder handles sit in the middle of their cell. They rode a
  few pixels high on the text baseline, and the cell padding pushed them off the centre of their
  control-height column, in a fixed layout past its edge.
- NumberField, Datebox, and DateRangeBox fill a Field's control column; clear-button padding is
  reserved only when `clearable`, and a disabled Datebox or DateRangeBox shows no clear button.
  Slider end labels stay inside the component. A Checklist inside a Field no longer repeats its
  heading.
- `colorKey` on `Select.entity()` and TagPicker accepts token references (`var(--zx-…)`). Clicking a
  read-only Select no longer draws the keyboard focus ring; a disabled Select fades like a disabled
  Field; a read-only TagPicker shows only its tags.
- `collapsible: false` still showed AppSidebar's minimise button. copyButton's status line and
  CopyInput's hidden label were positioned outside their control.
- A Field whose adapter returns a wrapper (a `custom` field holding a component) named the
  wrapper, which cannot carry a name; its label, description, and validity now reach the first
  unnamed form control inside it, or the adapter's new `labelTarget`.
- Launcher ran an item's command before closing, so closing put focus back on an element the
  command had just redrawn or moved focus away from; it closes first now.
- A MenuButton's menu had no accessible name; it is labelled by its trigger, as the APG pattern
  has it. NumberField no longer swallows Mod+Enter (and other chords), so a form or dialog's submit
  shortcut works from a number field. Datebox and DateRangeBox were 2px taller than the text input
  beside them; every control is one control height.
- A Tooltip placed beside an anchor near the edge of the screen squeezed to a word per line
  instead of moving: it now takes the other side, or goes above or below when neither side fits.
- A Chart in a narrow card overflowed it (its 220px minimum height became a 587px minimum width
  through the aspect ratio); it grows taller instead. A StatTile delta keeps its figure on one line
  in a narrow tile.
- `zeyosTable` showed a due date as a date-time whose hour moved with daylight saving, and
  `zeyosForm` edited it as one; `zeyosForm.save()` raised its toast wherever focus was.
- The AccountMenu trigger rendered as a centred, boxed card because `menu-button.css` loaded after
  `account-menu.css`; it is a flat row again.
- CodeEditor referenced `--zx-color-bg-subtle`, which never existed.
- The Marque Gold preset's accent text now reaches 4.5:1 on the light chrome tone.
- A sortable end-aligned Table column put its header label at the start, away from its figures;
  the label now sits at the end with the sort arrow before it.
- ActivityItem's heading read the actor and title as one word ("Jonas Weberset…") to assistive
  technology; a space now separates them.
- Table's Columns chooser, RecordView's Fields chooser, KanbanView's undo and redo, and Filter's
  actions used a `zx-button` class no stylesheet defines, so they rendered as bare browser buttons;
  they are small Zx buttons now (ghost in toolbars, primary for Apply).

### Website

- The application layouts moved from the documentation sidebar to a gallery of their own
  (`layouts.html`), with a live thumbnail per layout, a near-full-screen view with its source, and a
  standalone page (`layout.html#<id>`) for opening one in its own tab. Nine complete application
  templates join the eight screen patterns, which are rebuilt on the same application shell.
- The documentation, gallery, and theme studio share the library's look: navigation on the chrome
  tone, neutral current entries, sentence-case labels, hairline example cards, and code and API
  tables drawn like the refined Table.
- New in the gallery: an **agent workspace** template — agents with live presence, editor tabs, a
  plan and execution log with hand-offs, approvals as toasts that carry their action, a command
  palette with pages, a bottom panel, and a status bar — and two screen patterns, **agent chat**
  (tool calls, an approval that blocks the run, sources, and the run beside the thread) and
  **system states** (every empty, loading, error, validation, and confirmation state, with a
  switch to go offline). The AI chat template shows its work: tool steps, sources, artifacts with
  versions, regenerate and branch, and `@agent` mentions.
- Every layout works from a phone to a wide screen: below 1180px the inspector and below 860px
  the navigation become drawers, and on a phone a layout shows its list or its record with a way
  back. All seventeen pass an accessibility audit — named controls and landmarks, text contrast,
  visible focus, heading order — in both themes, wide and narrow.
- The theme studio has a Motion setting (System or Reduced), kept across the whole site as a
  reader's preference, and a Button states card showing every kind in every state.
- The site self-hosts Inter as a variable font (SIL OFL), so every weight renders as designed and no
  font request leaves the site.
- The theme studio offers more to build from. Eleven neutral tints — Neutral, Zinc, Stone, Cool,
  Mist, Sage, Olive, Warm, Taupe, Mauve, and Accent — are picked from swatches of the ramp each
  would produce, and a strength control scales any of them from grey to twice its colour; every
  tint keeps the text roles legible at full strength. The typeface list grows from six system
  stacks to eleven, drawn in their own type, plus a custom stack for a brand font, and the code
  font (`--zx-font-mono`) is a choice of its own.
- Themes can be saved and loaded as JSON. Export writes a `zx-theme` file — the settings, plus the
  custom properties they produce — to copy or download; Import takes one pasted, dropped, or chosen,
  loads it even when a value is out of range or unknown, and says what it adjusted.

## 4.4.0 — 2026-09-22

A large release in two halves. The first adds capability: a dependency-free code editor, the
record primitives (`EntityRef`, `FileItem`/`FileList`, `ActivityItem`/`ActivityList`), kanban
movement and workflow policy, and richer action menus. The second is what building a real
application on the library found missing — group rows, list controls, a filter panel driven by
server metadata, a metric tile, and the long tail of strings a translated product could not
reach.

Nothing here is a breaking change. Every new option defaults to the previous behaviour, and every
English string a translator can now reach keeps its exact previous wording when no translator is
installed.

### Added

- **Structured text no longer requires an editor dependency.** `CodeEditor` keeps source in a
  native textarea with browser undo and IME behavior, adds Tab/Shift+Tab indentation, language
  metadata, line/column feedback, read-only and disabled states, and a `code` Form field adapter.
  It never executes or injects the value; rich HTML authoring remains a separate policy surface.
- **Reusable record primitives cover dense identity, files, and activity.** `EntityRef` presents
  linked or static identity with labelled metadata and injected actions; `FileItem`/`FileList`
  cover durable, temporary, waiting, progress, MIME, size, download, loading, and empty states;
  `ActivityItem`/`ActivityList` cover actor, time, content, attachments, actions, stable grouping,
  and incremental feed updates. Zx owns safe presentation and cancelable interaction boundaries;
  applications retain routing, authorization, transport, posting, reactions, and persistence.
- **Action menus now carry business metadata without becoming free-form popovers.** MenuButton and
  ContextMenu share headings, object separators, safe native links, descriptions, badges,
  shortcuts, text/Node adornments, and checked/radio menu-item roles. Existing flat items and
  `'-'` separators are unchanged.
- **Kanban cards carry the anatomy an operational board needs.** New read-only projections put an
  `entityIcon` and `identifier` on a card head beside `status` and `priority` indicators, and a
  `progress` meter and `assignees` avatars on a card footer. `priorityTones` and `statusTones` map
  a value to a semantic tone as data rather than through a renderer, `progressMax` sets the
  completion scale explicitly, and `maxAvatars` bounds the avatar stack. A board that sets none of
  them renders exactly the card it rendered in 4.3.4.

- **`FilterPanel` — typed filters from server metadata.** Takes the `{key: {type, label,
  options, min, max}}` map a list endpoint already publishes and returns a query object. Ten
  field types including both range forms, multi-valued selects on `Checklist`, draft-then-apply
  by default, and `serialize` for the Unix-seconds / ISO / epoch-ms question. `DataFilter`
  filters a client-side row set and `Filter` builds an AST; this is the third shape, and the one
  a data-driven application needs.
- **`ListToolbar` — the bar above a record view.** Search, a live result count, a view switch and
  badged tools. A tool's badge is part of its accessible name rather than a second thing beside
  it, `setCount(null)` clears the live region during a load, and `bind()` feature-detects a
  `TableView`/`CardView` instead of importing it.
- **`StatTile` / `statTile()` — the labelled metric.** Formats through the core formatters, never
  encodes "up is good" (`deltaKind` decides the colour, not the sign), marks its sparkline
  `aria-hidden`, and picks `<a>` / `<button>` / `<div role="group">` from the behaviour it was
  given rather than wrapping a click handler round a div.
- **`Table` group and section rows.** `rowKind` and `rowKinds` render a `<th scope="colgroup">`
  spanning every rendered cell, including the selection and reorder columns. `CardView` has had
  `groupBy`; `Table` had nothing, while `Grid.BillingItems()` already modelled the row kind for
  editability and simply never drew it. Sort controls are withheld while a spanning row is
  present, because sorting a grouped table scatters its positions out of their sections.
- **`ActivityItem.state`** — `pending` and `failed`, for an entry rendered optimistically before
  its request resolves and for one whose send failed. An entry that disappears on failure tells
  the reader their message was sent when nobody was told.

### Changed

- **The move handle is no longer pointer furniture.** Since 4.3.4 the card itself is the drag
  source, so the knob is decoration that competes with the card's content. The new
  `moveHandle: 'keyboard' | 'always'` defaults to `keyboard`: the button stays in the DOM, in tab
  order, and fully announced, but is clipped out of sight and out of the layout until it takes
  focus or holds a grabbed card. `always` restores the 4.3.4 presentation, and `dragFrom: 'handle'`
  keeps the handle visible regardless, since it is then the only thing a pointer user can grab.
- **An empty column now reads as a drop target.** `labels.columnEmpty` defaults to
  "Drop a card here" in a dashed zone instead of an empty gap; `labels.columnEmpty: ''` restores
  the previous blank column, and `renderColumnEmpty` still replaces it.
- **A field the card head or footer projects no longer repeats itself as a metadata row.** Set
  `duplicate: true` on the field descriptor to show it in both places.

- **`fieldControls` accepts `{label, target}`** on `TableView`, `CardView` and `KanbanView`.
  `true`/`false` are unchanged. The chooser's trigger can now be named, and mounted into a host
  toolbar instead of the view's own — which is what made it usable in a translated product at
  all.
- **`DialogButton.disabled`**, honoured by the constructor, `setButtons()` and per-view buttons,
  and skipped by `autofocus`. `Sheet` inherits it. A form a client cannot render completely must
  not be submittable, and until now the only way to show that was to reach into the rendered
  footer.
- **Roughly ninety-six user-visible strings across sixteen components now route through
  `_message()`**, which falls back to `translate()` — so installing a host translator is enough.
  Most are `aria-label` and `title`, which is the half that does not show up in a screenshot: a
  German application previously announced "Clear search", "Close message" and "Previous month" in
  the middle of its own chrome, with no option to prevent it. Every English fallback is
  byte-identical to the previous literal.
- **`Launcher` and `Filter` label options default to `null`** and resolve through the translator,
  so an application that installs one and passes no labels gets a translated component. The
  rendered words are unchanged without a translator.
- **`AppSidebar` visual pass.** A filled active pill with an edge marker and a weight change, so
  nothing rests on colour alone; one spacing scale; a fixed icon gutter that collapses when no
  item has an icon; labels that wrap and hyphenate rather than truncate; badges that survive
  minimization as a dot with the number still in the accessible name. Options, events, methods,
  DOM and the keyboard map are unchanged.
- **`NavigationBar` overflow is configurable.** `overflow: false` keeps every item at every
  width; `overflowBelow` moves the collapse threshold; `minVisible: n` pins the first `n` items.
  Defaults are unchanged — every item still collapses below 44 rem through the same container
  query, with no observer installed. Collapsing all of a navigation into one button is right for
  a top app bar and wrong for a phone bottom bar, and there was no way to say so.
- **A print stylesheet ships.** `styles/print.css`, imported last, releases sticky headers and
  scroll containers, drops fills, shadows, zebra striping and focus rings, hides overlays and
  navigation chrome, repeats table headers across pages, keeps cards and rows from breaking, and
  prints link URLs in prose but never inside a table cell or on a button. Status badges keep
  their colour, because there it carries meaning beside the word. An application that sets
  `data-zx-theme="dark"` explicitly still prints dark text tokens; `auto` is unaffected.

### Fixed

- **Context-menu selection could not be cancelled.** Preventing its `select` event now suppresses
  the item callback and native link navigation and leaves the menu open, matching MenuButton.
- **The keyboard move handle could take focus while staying invisible.** It revealed itself on
  `:focus-visible`, which does not match after pointer input — so the focus a committed pointer
  drop moves onto the handle landed on a one-pixel control. It now reveals on `:focus`, and
  `dragFrom: 'handle'` keeps the handle visible regardless of `moveHandle`.
- **A literal indicator descriptor rendered nothing.** `priority: {label: 'Blocked'}` was read as
  a record property name and resolved `undefined`.
- **A blank progress label produced an unnamed progressbar.** An empty or whitespace label now
  falls back to the localized default instead of becoming `aria-label=""`.
- **A fractional `maxAvatars` hid every face** while the overflow chip still counted from the raw
  option. The faces and the chip now come from one normalization.
- **The card identifier named itself with `aria-label` on a `<span>`**, which the generic role
  prohibits. Identifier and indicator prefixes are visually hidden text instead.
- **An assignee with an image but no name rendered an unidentifiable face.** Entries without a
  name are now dropped rather than announced as "Assigned to ".
- **Board rendering rebuilt the whole field-descriptor array for every axis read.** A string
  column or lane accessor was resolved through `getFields()` — which clones every descriptor —
  once per record per column per lane. Descriptors are now indexed once per refresh.

- **`Modal` and `Dialog` place and restore focus.** Both have always built a native `<dialog>`
  and opened it with `showModal()`, so focus containment, page inertness, Escape and the top
  layer were the platform's. What was missing is now there: initial focus lands on the first
  focusable control inside the panel rather than on the panel, focus returns to the opener on every close path including the non-native presentation, and
  `aria-modal` is set while modal. `Sheet` keeps its own trap for the non-modal case and is not
  double-trapped. Candidates inside a `hidden`, `aria-hidden` or `inert` subtree are now skipped,
  so a dialog whose close button is suppressed focuses its first real control instead of nothing.
- **`icon()` no longer throws on a name it cannot resolve.** Icon names routinely arrive from a
  server, and one unconfigured name should not take down the screen it appears on. An
  unresolvable inline glyph renders an empty `<svg>` of the requested size — so layout does not
  shift — carrying `data-zx-icon-missing="<name>"`, and reports itself once per distinct name.
  `icon(name, { strict: true })` keeps the old `RangeError` for callers that can afford to fail.
  Font Awesome paths are unaffected: a kit resolves names in the browser, so nothing under one
  is "unknown" here and nothing warns.
- **The minimized rail's flyout matches the expanded sidebar.** The visual pass in this release
  could not reach it — the panel is portaled into a `Dropdown`, so the sidebar's descendant
  selectors do not apply to it. It now carries the same spacing scale, icon gutter, wrapping
  labels and active-item treatment, derived from the same tokens. Fixing it surfaced a cascade
  bug: `app-rail.css` is imported before `dropdown.css`, so the popover's own padding had never
  won and the panel had been rendering with the generic overlay's.
- **One physical-direction declaration** remained in the component tree (`table.css`), plus four
  asymmetric box shorthands that pin an edge physically. All are logical now, and a test scans
  for both so the state is enforced rather than accidental.

## 4.3.4 — 2026-08-31

### Added

- **Kanban boards became workflow boards.** `KanbanView` now moves cards by pointer, touch,
  keyboard, context menu, and public API through one policy and one commit path.
  - **Pointer and touch dragging.** Native HTML5 drag-and-drop is replaced by Pointer Events, so
    the same code path serves mouse, pen, and touch. A drag from the card body needs a small
    travel (or a long press on touch, so the board still scrolls); a drag from the move handle
    starts immediately. A floating drag preview follows the pointer, the board and any scrollable
    column auto-scroll near their edges, and Escape aborts without moving anything.
    `dragFrom: 'card' | 'handle'` chooses the drag source.
  - **Atomic multi-card moves.** Picking up a card that belongs to the current multi-selection
    moves the whole selection as one step, preserving relative order — one `recordmove`, one
    policy decision, one history entry. `moveRecords(ids, destination)` is the public form.
  - **Enforceable workflow policy.** Columns gain `laneLimits`, `wipPolicy`, and a `from`
    transition allow-list; lanes gain `limit` and `from`. The board-level `wipPolicy` still
    defaults to `'warn'`, and `'block'` refuses a move before the cancelable event. Every refusal
    announces its reason and emits the new cancel-free `movereject` event.
  - **Ordered card rules.** `rules` marks cards with an inline tone marker, badges, and an
    accessible description, so a rule is never communicated by colour alone.
  - **Undo and redo** of committed local moves, with `undo()`, `redo()`, `canUndo()`, `canRedo()`,
    `clearHistory()`, a bounded `historyLimit`, the `historychange` event, optional toolbar
    controls, and Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z on the board.
  - **Board search and filtering.** `search`, `searchFields`, `filter`, `setSearch`, `setFilter`,
    an optional built-in search control, and the `searchchange` event. Hidden records keep their
    position in the data, so a card dropped between two visible cards lands between them.
  - **Replaceable presentation.** `renderCard`, `renderColumnHeader`, `renderSwimlaneHeader`,
    `renderColumnEmpty`, and `renderDragPreview` replace content while the board keeps the managed
    shell: list item, selection control, action group, move handle, drop targets, and collapse
    control never change hands.
  - **Card context menu, per-column scroll regions, and an add affordance.** `contextMenu` offers
    move commands filtered by the same policy path, `columnHeight` turns each column into its own
    scroll region, and `allowAdd` emits `recordadd` for the application to act on.
  - **A complete `labels` map**, so every visible and announced string can be translated without
    patching the component.

## 4.3.3 — 2026-08-26

### Changed

- **Kanban boards use a lighter rail hierarchy.** The board and columns no longer stack filled,
  bordered panels around every lane. Compact headers, quiet semantic WIP counts, wider rail gaps,
  and restrained card radii make record cards the primary surfaces while preserving horizontal
  scrolling, empty drop targets, swim lanes, and every existing interaction.
- **Calendar grids use square structural edges.** The outer calendar, day headings, and time slots
  align as one continuous grid, while the view picker becomes a compact segmented control with a
  raised active view.
- **Floating messages keep severity visible on glass.** Toasts use a coloured leading inset over
  the shared overlay material and retain deterministic severity backgrounds when transparency is
  reduced or unsupported.
- The public landing page and Theme Studio no longer duplicate documentation search in their
  headers. Dated 4.3 promotional sections were removed from the landing page and documentation
  introduction, and the landing hero typography was rebalanced around the simplified header.

## 4.3.2 — 2026-08-26

### Added

- **Shared card field slots.** A visible field may opt into the shared record-card anatomy with
  `view.card.slot: 'eyebrow-start' | 'eyebrow-end' | 'title-prefix'`, producing a semantic eyebrow
  row or labelled content immediately before — but outside — the title heading and primary link.
  Absent, malformed, and unknown slots fall back to ordinary labelled metadata, and field
  visibility and order remain authoritative.

### Changed

- **CardView and KanbanView read as collections, not documents.** CardView clamps titles to two
  lines, keeps previews at thumbnail scale, and renders visible fields as compact metadata chips.
  Kanban columns use a stable 20rem rail with native horizontal overflow, compact headings and
  counts, tighter card padding, an optional square thumbnail, and move/action controls that reveal
  on hover, focus, selection, or grab while staying visible on touch. Both views keep the same
  markup, semantics, and delegated interaction hooks.
- The landing page hero is lit by the shipped `Aurora` component rather than a bespoke gradient,
  and gains a "Latest release" band covering Calendar, the record views, Aurora, Sheet and Dock,
  the glass materials, and application identity.
- The documentation Introduction gains a "New in 4.3" section linking the newest component pages.
  Aurora stays documented through its supported component examples and API reference; the
  standalone showcase route is no longer part of the public site.
- The landing page now carries documentation search, restores the ZeyOS copyright identity in the
  shared footer, and transitions its initially transparent navigation to the established glass
  material after scrolling, with reduced-motion and reduced-transparency fallbacks.
- The public site and the package carry product documentation only, and a release check holds
  them to it.

### Fixed

- **Calendar month and year paging no longer overflows a month-end anchor.** From 31 January,
  `next()` reached 3 March and skipped February entirely; from 31 March, `prev()` landed back
  inside March, so the button appeared dead. Both steps now clamp the day of month into the target
  month via the new `calendarPageDate()` / `addCalendarMonths()` model helpers.
- `Calendar.updateEvent()` honours the configured `dateUnit` again. It normalized without it, so a
  numeric `start`/`end` change was read as milliseconds on a calendar configured for Unix seconds.
- The Calendar toolbar no longer overlaps itself. The end-justified view/new controls kept their
  min-content width inside a narrower `1fr` track and bled back over the centred heading, hiding
  the first view button; the heading is now the only elastic track and ellipsizes instead.
- Kanban announces a reached or exceeded work-in-progress limit with the move it belongs to, and
  keeps focus on a collapse control across a board refresh — including when a programmatic
  collapse hides the card that had focus.
- Kanban preserves saved order and collapse preferences for data-derived columns and swim lanes
  when state is restored before asynchronous records arrive. Canceling the bubbling
  `zx-recordmove` event now vetoes the move, and a manual local move clears a conflicting local
  sort so serialized state matches visible order.
- Selectable record cards retain valid list-item semantics with a global selection description,
  and preview media no longer accepts local `file:` URLs.
- The four system-architecture cards on the landing page align their links again, and ~60 lines of
  dead `.release-band`/`.release-notes` site CSS with no remaining markup were removed.
- Documentation search no longer collides with primary navigation: responsive headers move the
  centered field to its own row before their chrome can overlap.

## 4.3.0 — 2026-08-26

### Added

- **Scoped top-layer ownership.** Dropdown, Modal, Dialog, Sheet, Launcher, and floating Message
  regions accept an optional `scope` context and otherwise resolve the opener's nearest Zx theme
  scope. Native popovers and dialogs still use the browser top layer, while material, density,
  product-token, and nested-theme inheritance remain intact.

### Changed

- **Liquid glass is now a real overlay material.** Compact overlays and reading panels use
  separate translucent bases, restrained specular and Aurora-response layers, blur/saturation,
  shadows, borders, dividers, and interaction-state tokens. Menus, Select, TagPicker, date
  popovers, tooltips, table column controls, and Toast use compact glass; Launcher, Modal, Dialog,
  and floating Sheets use the calmer reading material. Docked Sheets remain opaque.
- **Theme Studio makes optical differences visible.** Its overlay specimen now sits on a
  multicolour Aurora field, while Flat, Glass, and Deep glass expose materially different alpha,
  refraction, and elevation in both light and dark themes.
- **Accessible material fallbacks are deterministic.** Reduced-transparency, increased-contrast,
  forced-colour, and unsupported-filter environments remove reflection and backdrop effects and
  restore solid surfaces; blurred Sheet backdrops follow the same rule.

### Fixed

- Toast intent colours no longer turn the surface effectively opaque, modal backdrops no longer
  erase the content meant to refract through the panel, scoped modals lock page scrolling again,
  and DatePicker controls no longer tile the owning surface's reflection gradient.
- Floating non-modal Sheets now remain viewport-anchored inside transformed or clipped theme
  scopes, and generation-aware lifecycle handling prevents queued close events from invalidating
  a reopened Sheet during rapid dock/release handoffs.
- Documentation search now consumes the same compact overlay material, interaction states, and
  accessibility fallbacks as library popovers; fallback tokens cover every supported theme scope.
- Calendar drag operations preserve the grabbed time/day offset, resize previews track their
  proposed duration, pointer capture is resilient, and agenda/month layouts keep their event and
  day controls aligned across desktop and mobile views.

## 4.2.0 — 2026-08-26

### Added

- **Calendar scheduling.** `Calendar` adds agenda/day/week/month/year views, local-time collision
  and spanning layout, range selection, now/loading states, and pointer plus keyboard move/resize.
  Optimistic updates are the default with an idempotent version-guarded rollback; setting
  `optimistic: false` leaves updates application-controlled. The optional ZeyOS adapter maps
  expanded appointment occurrences and Unix seconds while recurrence, DAV, and persistence remain
  outside core.
- **Shared record views.** `TableView`, `CardView`, and `KanbanView` use one schema-friendly field,
  data, sort, selection, loading, and versioned view-state contract. Tables can expose accessible
  column ordering; cards support safe preview media and grouped responsive layouts; Kanban boards
  add columns, swim lanes, WIP indicators, and cancelable pointer/keyboard moves in local or
  application-controlled mode. The optional ZeyOS binding derives fields and projections from an
  injected client without making validation, permissions, or routing core concerns. Its optional
  saved-view registry persists named Table/Card/Kanban state by user, workspace, and resource
  through an injected atomic transport; a compatibility adapter reuses ZeyOS's existing
  `userfields` endpoints without trusting a client-supplied user identity.
- **Aurora surfaces.** `Aurora` adds a dependency-free, one- to four-colour ambient-light layer
  with six geometries, bounded palettes and intensity, CSS-only composition, and deterministic
  reduced-motion, reduced-transparency, and forced-colour fallbacks. The documentation includes a
  live application composition and examples for all six supported geometries.

### Changed

- Liquid-glass recipes now distinguish compact floating overlays from reading-sized panels and
  apply consistently to menus, pickers, tooltips, column controls, toasts, Launcher, Modal,
  Dialog, and overlay Sheets. Docked Sheets remain opaque.
- The documentation search is narrower at desktop widths, and Avatar now appears under Layout.
- **Application identity now has one deliberate shape language.** `zeyosAppIcon()` and application
  destinations in Launcher/AppSidebar use quiet circular chromatic lenses with crisp centred white
  glyphs; `moduleChip()` remains a low-radius tile for entities, nested destinations, and records.
  Per-icon blur and hover movement were removed, while rim/light/shadow feedback and material-mode
  differences remain visible without changing geometry.

### Fixed

- AppIcon now preserves native button/link semantics when enhancing an interactive target, forwards
  ZeyOS badge and selection state, ignores hover on disabled destinations, and uses forced-colour
  system values for badges.
- The AppSidebar example no longer replaces AppIcon's internal surface, so collapsed rails retain
  the same material, focus, selection, and accessibility behavior as expanded navigation.

## 4.1.1 — 2026-08-25

### Changed

- **Material recipes are visibly distinct.** Flat, Glass, and Deep glass now resolve shared
  semantic tokens consumed by application icons, buttons, raised cards, and transient messages;
  reduced-transparency and forced-colour environments retain opaque accessible fallbacks.
- **Theme Studio documents the material system.** Its component showcase now includes the shared
  AppIcon and raised-surface treatments, and explains which component families consume them.
- **Application identity is more consistent.** ZeyOS AppIcons use centred white glyphs, a tighter
  corner radius, CSS-only depth, and explicit hover and focus feedback across module colours.

### Fixed

- AppIcons without badges no longer append a visible `null` text node, preserving exact glyph
  centring and clean accessible output.

## 4.1.0 — 2026-08-25

### Added

- **`AppIcon`.** A reusable application-identity surface with safe semantic colours, badges,
  accessible labelled and decorative modes, and an optional CSS-only translucent glass material.
  The ZeyOS adapter supplies presets for all 29 current applications while keeping glyph loading
  and routing application-owned.
- **`Filter`.** A backend-neutral visual expression builder with a versioned JSON-safe AST,
  nested AND/OR groups, typed operators and value editors, abortable asynchronous choices,
  structural and semantic validation, defensive limits, deterministic keyboard focus, and
  valid-only Apply events. Query compilation, saved views, and URL state remain adapter concerns.
- **Richer entity and tag selection.** `Select.entity()` supports optional recent items and an
  application-owned create command; `TagPicker` now renders native item icons and semantic colours
  without overriding a custom renderer.

### Changed

- **Transaction grids are faster to operate.** `Grid.BillingItems()` and `Table` now support
  single-click typed editing, opt-in double-click compatibility, same-parent row reordering by
  drag or keyboard, hierarchy-safe branch moves, and accessible column visibility controls.
- **ZeyOS identity is consistent across workflows.** Launcher application tiles use the new
  AppIcons, while Launcher recents and entity-select results use module/entity identities and
  colours rather than generic placeholders.
- **The documentation shell is easier to navigate.** Global search is centred in every header and
  reports full breadcrumb paths; component groups are alphabetized, application-shell primitives
  are collected under Layout, narrow API tables remain locally scrollable, and public navigation
  and footer links are reduced to their canonical destinations.
- **Theme Studio now applies complete recipes.** Presets change typography, tint, radius, density,
  control sizing, and glass strength in addition to colour; the house preset is named `ZeyOS`.

### Fixed

- Select preset chevrons retain their alignment across theme recipes and enhanced
  `Select.entity()` targets restore their exact original DOM when destroyed.
- Floating messages default to a content-sized upper-right glass surface instead of stretching
  with the document, with opaque and reduced-transparency fallbacks.
- Filter mutations preserve keyboard focus and accessible announcements; asynchronous editors
  expose busy state and abort stale work.
- Row editing no longer targets hidden columns or hijacks buttons and links rendered inside cells;
  column toggles retain focus and row drags do not export record identifiers as plain text.
- Application and tag colour overrides reject CSS image and URL values before reaching public
  custom properties.

## 4.0.0 — 2026-08-24

### Added

- **`Card`.** A semantic, product-agnostic content and record surface with optional media, native
  title link, secondary actions, footer metadata, three variants, horizontal/vertical layout, and
  exact enhanced-target restoration. The root never impersonates a link or button, so nested
  controls remain valid and independently keyboard-accessible.

### Changed

- **One public application-navigation component.** `AppSidebar` now owns expanded vertical, minimized
  vertical, and horizontal rail presentations over one active/branch state model. Descendants are
  inline only while expanded and use pointer-, focus-, and keyboard-accessible flyouts in rail
  states; its minimized renderer is an implementation detail, not a second public component.
- **Richer Select presets.** `Select.priority()` now uses the five-square ZeyOS scale;
  `Select.status()` adds shape- and semantic-color-distinct workflow states; and the optional
  `zeyosEntitySelect()` binding adds grouped remote records, module-colored icons, an explicit
  empty choice, and application-owned command rows without changing the selected-ID contract.
- **Full launcher parity.** `Launcher` now distinguishes application tiles from record rows,
  exposes current and pinned state, spatial keyboard movement, visible hints, query-state/source
  ordering, and injected icon factories. The optional ZeyOS adapter maps all 29
  applications, forks/weblets, cached or async recent records, and grouped abortable search while
  leaving permissions, icons, destinations, and routing with the host application.
- The documentation now has a global destination search, a clearer uppercase green
  Presets/Examples hierarchy, and product-agnostic Xenon positioning.

### Removed

- **The separate `AppRail` constructor.** Use `AppSidebar` with `collapsed: true` for a vertical
  rail or `orientation: 'horizontal'` for a horizontal rail. This completes the single-owner
  navigation contract instead of maintaining two public root-DOM models.
- **The public compatibility entry points and bundles.** The compact `__()` DOM builder is part of
  the Zx core; the adapter is no longer exported, built, or included in the npm package.

### Fixed

- Late Launcher sources preserve the current keyboard choice only while completing the same query;
  a new query resets to its own best match.
- Card rejects control-obfuscated unsafe URL schemes; Launcher and every AppSidebar presentation
  strip executable/data destinations and disable inert descriptors. AppSidebar also relocates focus,
  emits its effective collapse state across layout changes, and releases obsolete mode listeners.
- Card restores an enhanced target after failed construction, releases callbacks when links or
  actions are replaced, and keeps the full non-interactive body inside the primary-link target.
- Status shortcut hints now activate their options, async permission group loaders cannot be
  disconnected by a filter override, and enhanced billing grids restore every target attribute.
- Billing totals now distinguish a missing operand from an explicit zero, and Chart renders a
  consistent error state for falsy payloads and errors without a message.

## 3.0.0 — 2026-08-24

### Added

- **Xenon application shell components.** `Launcher` combines deterministic local ranking with
  abortable grouped sources and a Cmd/Ctrl+K dialog; `Avatar` provides a stable initials fallback;
  `AccountMenu` composes identity with an APG menu; `AppSidebar` is expanded vertical navigation;
  and minimized `AppRail` keeps descendants in pointer-, focus-, and keyboard-accessible flyouts
  for both vertical and horizontal placement. All route, permission, session, and persistence work
  remains application-owned behind cancelable events.
- **`Grid` and `Grid.BillingItems()`.** The public Table specialization keeps every Table feature
  while providing a conventional editable billing schema for currencies, units, line totals, and
  flat parent rows. The default line formula is quantity × unit price; tax, discount, rounding,
  subtotal, validation, and persistence policy remain caller-owned.
- **Engine-neutral `Chart` and injected `ChartJsAdapter`.** Chart owns responsive canvas lifecycle,
  loading/empty/error states, Xenon theme defaults, point-selection events, and a synchronized
  semantic data table. Chart.js 4.5.1 is pinned only as a development/documentation asset; the Zx
  runtime has no chart import and no runtime dependency.
- **Lateral anchored-overlay placement.** `position()`, `Dropdown`, `MenuButton`, and `Tooltip` now
  accept left/right start/end variants for rail and account surfaces.

- **`Questionnaire`** — a guided, one-question-at-a-time flow for onboarding intake, service
  checklists, audits and surveys, where a `Form` full of fieldsets is the wrong shape. The root is
  a real `<form>` and the choices are native radios and checkboxes carrying the item name, so
  `new FormData(questionnaire.toElement())` reads the answers and the keyboard contract inside a
  choice group is the browser's. Three things go beyond a stack of fieldsets: an item carries a
  `when` predicate and a `next` target, so the flow **branches** — conditions cascade, an
  abandoned branch's answers drop out of `getAnswers()`, progress counts the questions actually
  reachable, and Back retraces the path walked rather than an array index; an item's answer control
  can be **any registered `Field` type** (`field: {type: 'date'}`), which is what lets a question
  ask for a date, a number, a rating or an upload; and `validate` may return a **promise**, so a
  question can be gated on a server check. `review: true` adds a summary screen with jump-back-to-
  edit, `advance: 'auto'` moves on by itself after a single choice, and `1`–`9`/`a`–`z` shortcuts
  are assigned and shown on each answer.

- **`Sheet`** — an edge-anchored `Dialog` covering both side-sheet and mobile-drawer patterns;
  the two differ only in which edge they take, so `side` (`'start' | 'end' | 'top' | 'bottom'`,
  logical) replaces a second component. `modal` is three-way rather than a boolean because the
  three real behaviours do not collapse into two: `true` hands focus containment, page inertness,
  Escape and the backdrop to the browser via `showModal()`, while `'trap-focus'` and `false` open
  non-modally and re-implement only what they still want. `backdrop: 'dim'|'blur'|'none'` applies
  to modal sheets alone — `::backdrop` does not render for a non-modal dialog, and a painted
  stand-in would make a non-blocking sheet look blocking. Entry **and exit** animate, which a
  `<dialog>` normally cannot do, via `@starting-style` and `transition-behavior: allow-discrete`
  on `display`/`overlay`. `resizable`, `snap` detents and swipe-to-dismiss are deliberately one
  gesture whose meaning is decided when the pointer settles, so the sheet follows the pointer the
  whole way instead of pinning at its minimum and then vanishing.
- **`SheetStack`** — several sheets as one drill-down. Small on purpose: nested dialogs already
  stack in the top layer by open order and Escape already closes only the topmost, so no z-index
  bookkeeping and no unwinding logic. `stack` slides covered sheets back, scales them down and
  makes them `inert`; `cascade` shifts each clear of the ones in front by their **measured** size
  so they sit side by side and all stay usable — usually the right one for an ERP screen, where
  the parent record should stay readable while a line item is edited.
- **`Dock`** — a stack of collapsible, resizable panes: the docked inspector column of a design
  tool, and the detail side of a master–detail screen. A pane is either titled or a **tab group**
  whose strip replaces the title. Giving the dock a `content` turns it into a region with panes on
  either `side` of it, and nesting one dock in another's pane gives a workbench. Sizes, collapsed
  panes and active tabs persist through `storageKey`; content factories run on first reveal.
- **`Dock.adopt(sheet)`** — a dock can take over a `Sheet`'s positioning, so the sheet becomes a
  track in the dock's flow instead of an overlay. A dock is a flex container by construction and
  therefore always a valid host, which is why docking needs no arrangement from the application.
  `dockAt` hands the sheet back to a free overlay below a breakpoint measured on the **dock's own
  width**, so a dock inside a split pane behaves correctly where a viewport media query would not.
  Nothing is rebuilt across the handoff: the element moves and reopens in place, so DOM state and
  listeners survive and no `open`/`close` is emitted for what is only a change of address.
- **`--zx-overlay-blur`** — tier-2 semantic token behind `Sheet`'s `'blur'` backdrop, default `8px`.

### Changed

- **`SplitView` now shares one axis-drag engine with `Sheet` and `Dock`**, extracted to
  `core/drag-axis.js`: pointer capture, one write per frame, telling a click from a zero-distance
  drag, and the WAI-ARIA keyboard map. Behaviour is unchanged. `resolveSize` moved to the kernel
  and is re-exported from `split-view.js`, so every existing import keeps working.
- **`Modal` gained three protected seams** — `mountTarget()`, `_show()` and `_isRealClose()` — so a
  subclass can live somewhere other than `document.body`, open non-modally, and re-host itself.
  `Dialog`'s size application became the overridable `_applySize()`. No public behaviour changed.
- **The modal scroll lock keys off `:modal` rather than `[open]`**, so a non-modal dialog no longer
  locks the page behind it. `Modal` and `Dialog` always open modally, so neither is affected.

### Removed

- **`Permission` is removed**, not just deprecated. 2.3.0 kept the class around for the
  compatibility layer while pointing new code at `Select.permission()`; there is no longer a
  second implementation to keep in sync, and the compatibility constructor now builds directly on
  `Select.permission()` instead of wrapping the removed class. The legacy constructor, options,
  `get()`/`set()`, and the `change` event are unchanged — only the `zx.Permission` export is gone.

## 2.3.0 — 2026-08-23

### Added

- **Six standard themes, as an attribute.** `data-zx-preset="zx" | "zeyos" | "ocean" | "violet" |
  "rose" | "slate"` picks the accent ramp, orthogonally to `data-zx-theme` picking the polarity.
  A preset is five tier-1 declarations — `--zx-accent-300` … `--zx-accent-700` — because the accent
  roles now resolve through that ramp rather than through the green palette directly, so one block
  rethemes light, dark, and auto together with no second list to keep in sync. Every shipped
  preset keeps its 600 stop above 4.5:1 against white and its 400 stop above 4.5:1 against the dark
  page, which is what lets `--zx-color-on-accent` stay a single value per theme. Status colours are
  deliberately not part of a preset.
- **A theme studio at `/theme.html`.** Every component on one page under a live theme: cycle the
  standard presets (or press `[` and `]`), set a custom accent that is derived into a full ramp in
  OKLab with the contrast ratio reported as you go, tint the neutral ramp, and change radius,
  control height, base text size, type stack, and density — then copy the result out as CSS.
  What you pick applies to the whole documentation site until you reset it.

- **`Select` takes fixed choices.** `fixedItems` pins entries to the top of the list, above a rule,
  and treats them as part of the control rather than of its data: a `filter` function replaces the
  item list on every query, so a pinned entry is narrowed locally against the same query instead,
  survives `setItems()`, shows below `minQuery`, and stays resolvable by `set()` once the first
  results have landed. That is what a choice with no row in the source needs — "Unassigned",
  "Everyone", "Private". `setFixedItems()` replaces them later.
- **`Select.permission()`**, the record-access picker: Private and Public pinned above the groups a
  record may be shared with, carrying the tri-state ZeyOS stores — `false`, `true`, or a group ID —
  so it binds straight to the record field. `groups` takes an array, or a loader `(query) => items`
  for an installation whose group list is too long to ship with the form.

- **`MultiValueEditor` rows reorder by dragging.** Each row grows a handle that drags it to a new
  position, with a line showing where it will land. `reorder` picks what a row offers — `'both'`
  (the default), `'drag'` for the handle alone, `'buttons'` for the arrows alone, or `'none'`.
  Dragging goes through the handle rather than the whole row, so selecting text inside a row's
  input still works, and the handle is a keyboard control too (arrow keys, Home, End) — which is
  what keeps `reorder: 'drag'` operable without a pointer.

### Changed

- **The documentation shows the demo data behind an example.** `items: catalogue()` documented
  nothing on its own — the shape the component wants was in a helper the reader could only find by
  opening the whole module. Every example's code block now carries a tab per module-level
  declaration it uses, transitively, extracted from the demo module's own text. Nothing about
  writing a demo changes: declare the data at the top of the module and it appears.

### Deprecated

- **`Permission`.** Its three radios and a disabled group picker spend a form row on a choice
  `Select.permission()` makes in one control, and the group list could only ever be an array held
  in memory. The class stays for the compatibility layer and goes away in 3.0; the value and the
  `groups` option are identical, so replacing it is a one-line change.

### Fixed

- **`MultiValueEditor` no longer collapses in a host that sizes to its contents.** It is no longer
  a size container at all. `inline-size: 100%` does not rescue one: the percentage resolves against
  a containing block the host measured from the contribution containment had already zeroed, so the
  editor still came out 26px wide in an inline-block, a table cell, or a shrink-to-fit flex row,
  with the row spilling out to the left of it. The rows reflow on their own now — the controls wrap
  under the value when the row runs out of room — which also reads the width that decides the
  layout, the row's, rather than the editor's. Verified from a 1000px grid down to a 100px pane
  with nothing overflowing. `DateRangePicker`, `Fieldset`, and `NavigationBar` still use
  containment and are only partly rescued — see below.
- **`MultiValueEditor` keeps focus on the move button.** Up and down disabled themselves at the
  ends of the list, so a row that reached the top took focus down to the document with it, and a
  move sent focus to the value input rather than leaving it on the button that had just moved the
  row — pressing up twice was impossible without going back for it. The ends now mark themselves
  `aria-disabled` and stay focusable.
- **`MultiValueEditor` keeps a stored value its option list has lost.** A value with no matching
  option displayed as the first option while `getValues()` went on returning the stored one, so a
  form that was only opened and saved rewrote the field. The unknown value is now an option in its
  own right.

- **The × on a closable `Tabbox` tab closes it.** It was drawn as a decorative glyph with no
  handler, so clicking it merely activated the tab and closing was reachable only through the
  Delete key. It is now a real hit target that emits `close` and hands focus to the neighbouring
  tab, with Delete unchanged. It stays a `<span>` rather than a nested `<button>`, which buttons
  cannot contain.
- **Size containers fill their host instead of collapsing inside it.** `DateRangePicker`,
  `Fieldset`, and `NavigationBar` declare `container-type: inline-size` to pick their own layout,
  which means they contribute nothing to their own intrinsic width — so in a flex row, an
  inline-block, or a grid `auto` track they were squeezed to a few pixels and their contents
  spilled out on top of each other. They now take `inline-size: 100%`, and `Form` does too, because
  containment travels upward: a form shrink-wrapped to its action buttons while the fieldset inside
  it overflowed. Eight examples on the documentation site were rendering this way.

  This fixes every host that has a width of its own, which is the case that was actually biting.
  It cannot fix a host that shrink-wraps its contents — an `inline-block` or a `fit-content` track
  with no width of its own — because there 100% resolves against a containing block the collapse
  has already zeroed. Only dropping containment does, as `MultiValueEditor` now has;
  `DateRangePicker`, `Fieldset`, and `NavigationBar` still need a definite width from their host.
  `tests/unit/size-containers.test.js` keeps every `container-type` rule declaring a width.
- **A focused `Search` field is ringed as one control.** The input carried its own focus ring on
  top of the ring the field already draws on `:focus-within`, so a smaller rounded box appeared
  inside the field and cut the submit button out of it — the field read as an input with a
  detached button beside it. The input now rides the field's ring, and the clear and submit
  buttons mark themselves with an inset ring so tabbing still shows which one has focus without
  breaking the outline.

- **The generated API reference stopped losing methods to inline type casts.** `/** @type {X} */
  (expr)` is a doc comment with no method behind it, and the scanner in `tools/build-api.js` was
  allowed to run past it to the next one — swallowing that method's own comment, and with it the
  method. Sixty-three public methods across forty-four components had no row on the documentation
  site, `Dialog.open()` and `Table.commitEdit()` among them, and a few of the rows that did appear
  had absorbed a neighbour's parameters into signatures like
  `destroy(options, column, index, node)`.
- **A horizontal `Stepper` spans its container.** The connectors were already written to absorb
  whatever space was left over, but the steps themselves could not grow, so there was never any
  slack to absorb and the rail bunched up on the left of a wide card. The labels still size to
  themselves; the rules between them now stretch.

## 2.2.1 — 2026-08-21

### Fixed

- **Select-all covers the rendered rows when `growing` is on**, not the whole result set. Ticking a
  box above the ten rows you can see and selecting a hundred is a trap, because the next click is
  usually a bulk action; `showAll()` first to mean all of them. Tables without `growing` are
  unaffected — everything is rendered, so the two are the same set.
- **A growing table reports its real size to assistive technology.** Only a prefix of the data is in
  the DOM, so a screen reader was announcing "row 3 of 10" for a table of ten thousand. The table
  now carries `aria-rowcount` and each row an `aria-rowindex`.

## 2.2.0 — 2026-08-21

### Added
- **TypeScript definitions**, generated from the JSDoc and shipped in the package. `exports` now
  carries a `types` condition for every entry point, so `@zeyos/zx`, `/zeyos`, and `/compat` all
  resolve. `Component` became generic over its options type and every component binds its own
  typedef, which is what makes `new Slider(null, { value: 20 })` check against `SliderOptions`
  rather than accept any object at all.
- **Table growing** — `growing: <number>` renders a first batch of rows and offers a control for
  the next, for the result sets an ERP query returns happily and nobody scrolls through.
- **Responsive tables** — `Table` gained `responsive` and a per-column `popin`. Below the given
  width each row stacks into a card of label/value pairs, measured on the table's own container
  rather than the viewport, so it triggers inside a narrow split pane on a wide screen.
- **`Table.emptyText` accepts a Node or a factory**, so an empty table can carry an icon, an
  explanation, and the action that resolves it instead of one line of grey text.
- **Per-component imports** — `src/` and `styles/` now ship, and `@zeyos/zx/src/components/…` is a
  supported subpath carrying its own type declarations. An application using two components bundles
  26 kB minified that way against 157 kB through the package entry point. Nothing changes for
  existing imports.
- **Component styling hooks** — a short, published set of custom properties for restyling one
  component without reaching into its selectors: `--zx-table-header-bg`, `--zx-table-row-hover-bg`,
  `--zx-table-row-selected-bg`, `--zx-table-border-color`, `--zx-button-radius`,
  `--zx-panel-header-bg`. Each falls back to the semantic token it replaces.

### Fixed

- `onBreakpoint()` treated an element that had not been laid out yet — width 0 — as the `xs` band,
  so the first real width silently never notified if it landed in the same band. It also answered
  resize notifications inside the observer callback, which the browser reports as a
  "ResizeObserver loop" whenever the handler changes layout, and rejected nothing when handed a
  target it could not measure.
- The type declarations describe the kernel accurately now: every module in `src/core/` is type
  checked on each build, which corrected a set of JSDoc inaccuracies that had been flowing into the
  published `.d.ts` — among them `Component.cssName`, and the `response` the HTTP helpers attach to
  the errors they throw, which TypeScript had been told did not exist.
- Two static-field type conflicts in the compatibility layer (`SelectBase.filterMode`,
  `PickerBase.Picker`) that made the emitted declarations fail to compile for consumers who do not
  set `skipLibCheck`.

## 2.1.0 — 2026-08-19

### Added

- **`spinner()`, `ProgressBar`, `InlineLoading`** — three shapes of "wait". A ring for an unknown
  duration, a determinate track for a known share, and a status line that resolves in place
  ("Saving…" becoming "Saved"). Previously the only loading affordance was `Table.setLoading()`,
  which belongs to the table and cannot be used anywhere else.
- **`skeleton()`, `skeletonText()`, `skeletonTable()`** — placeholders shaped like the content that
  is coming, so the layout does not jump when it arrives. All `aria-hidden`; put `aria-busy="true"`
  on the region being filled.
- **`stack()`, `grid()`, `aspect()`** and the `.zx-stack` / `.zx-grid` / `.zx-aspect` classes —
  the spacing and grid primitives under `Panel` and `SplitView`. `grid()` reflows on its own
  container width rather than the viewport, so it behaves identically inside a split pane or a
  modal.
- **`breakpoints`, `breakpointOf()`, `matchBreakpoint()`, `onBreakpoint()`** — named width bands
  for the decisions only script can make. `onBreakpoint()` observes an element as readily as the
  window.
- **`Slider`** and the `slider` field type — a bounded numeric value set by dragging, on a native
  range input, with optional marks, bounds, and a number box. `stepPrecision()` is exported
  alongside it.
- **`ContextMenu`** — right-click menu for a region or, through `selector`, per row from a single
  instance. Reachable from the keyboard with the Menu key and Shift+F10.
- **`copyButton()` and `CopyInput`** — copying a value, and confirming it; a refused clipboard
  write reports `false` rather than claiming success.
- **`truncate()` and `isTruncated()`**, plus the `.zx-truncate` class — line clamping that exposes
  the full value as a `title` only while the text is actually cut off.
- `copy` added to the built-in icon set.
- `CHANGELOG.md`, included in the published package.

### Changed

- The landing page routes by intent — start something new, see what is there, or move an old
  screen across — states how to install the package, lists the entry points, and renders the
  newest changelog entry so a release updates it too. The footer, shared by every page, carries
  grouped links plus the version and the build date.

## 2.0.2 — 2026-08-19

### Fixed

- The base stylesheet now replaces the browser's own focus outline instead of stacking on it, so a
  focused control no longer shows a blue border inside the accent ring.
- Tabbox variants match the approved draft, and the tab clears the inherited control radius.
- Every deploy is served from a revision-stamped path, and the imports the markup cannot see are
  fingerprinted with it — working around a CDN that rewrites cache headers.

## 2.0.1 — 2026-08-19

### Added

- Tabbox gained four square-cornered variants (`divided`, `bracket`, `line`, `segmented`) with
  `--zx-tabbox-radius` as an escape hatch. **The default moved from `line` to `divided`**, so a
  Tabbox with no explicit `variant` changes appearance.

### Changed

- The documentation is one scrolling page per component, with the source folded under each example.

## 2.0.0 — 2026-08-18

First stable release: a dependency-free, vanilla-JavaScript component library. Components, design
tokens with light/dark and cozy/compact theming, the `zx-zeyos` schema-driven binding, and an
opt-in compatibility layer.
