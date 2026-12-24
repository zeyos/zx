# TreeView

A hierarchy following the APG tree pattern: arrow-key navigation, expand and collapse, typeahead, lazy children, and optional tri-state checkboxes.

Full reference: https://zx.zeyos.com/docs/llms.md · Live demo: https://zx.zeyos.com/docs.html#components/tree · All components: https://zx.zeyos.com/docs/components/index.md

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
