# Modal

A bare top-layer surface you fill yourself — Dialog’s unopinionated sibling, for overlays that supply their own chrome.

Full reference: https://zx.zeyos.com/docs/llms.md · Live demo: https://zx.zeyos.com/docs.html#components/modal · All components: https://zx.zeyos.com/docs/components/index.md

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
