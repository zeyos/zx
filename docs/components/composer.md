# Composer — the message box of an agent conversation

The message box of an agent conversation: a growing text with Send and Stop, attachments that show their upload, @-mentions, / commands, context chips, messages that wait or queue, controls of your own, and voice messages.

Full reference: https://zx.zeyos.com/docs/llms.md · Live demo: https://zx.zeyos.com/docs.html#components/composer · All components: https://zx.zeyos.com/docs/components/index.md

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
