# Dialog (extends Modal)

A modal built on native `<dialog>`: focus trapping, Escape, and the top layer come from the platform, and Modal adds initial focus and the return to the opener on top of them.

Full reference: https://zx.zeyos.com/docs/llms.md · Live demo: https://zx.zeyos.com/docs.html#components/dialog · All components: https://zx.zeyos.com/docs/components/index.md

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
