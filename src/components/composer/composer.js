// @ts-check
import { Component } from '../../core/component.js';
import { h, restoreTarget, snapshotTarget } from '../../core/dom.js';
import { formatFileSize, formatPercent } from '../../core/format.js';
import { ICON_SIZE, icon } from '../../core/icons.js';
import { rovingTabindex } from '../../core/keyboard.js';
import { afterMotion } from '../../core/motion.js';
import { position } from '../../core/position.js';
import { storage } from '../../core/storage.js';
import { uid } from '../../core/util.js';
import { AGENT_ITEM_KEYS, agentAvatarOptions, mentionPattern } from '../../internal/agent-model.js';
import { AgentAvatar } from '../agent-avatar/agent-avatar.js';
import { Dialog } from '../dialog/dialog.js';
import { keyLabels } from '../kbd/kbd.js';
import { Launcher } from '../launcher/launcher.js';
import { spinner } from '../loading/spinner.js';
import { STATUS_KEYS, fileState, isFileStatus, isPending, isTooLarge } from './files.js';
import {
  addToQueue, emptyQueue, isQueueFull, queueLimit, removeFromQueue, takeNext
} from './queue.js';

/** @typedef {import('../launcher/launcher.js').LauncherItem} LauncherItem */
/** @typedef {import('./files.js').FileStatus} FileStatus */

/**
 * Something the `@` trigger can mention: an agent, a person, a record.
 * @typedef {Object} MentionItem
 * @property {string|number} id Stable identifier.
 * @property {string} label Visible name; picking the item writes `@<label> ` into the text.
 * @property {string} [description] Secondary line in the suggestion list.
 * @property {string} [icon] Icon name drawn before the label.
 * @property {import('../../internal/app-rail.js').AppNavAgent|true} [agent] Draws the item as an
 *   agent: its AgentAvatar, still, in place of `icon` — these options, or `true` to derive it from
 *   the label. An activity's word joins the option's accessible name.
 */

/**
 * Where mentions come from.
 * @typedef {Object} MentionSource
 * @property {string} [trigger='@'] Character that starts a mention.
 * @property {MentionItem[]|((query: string) => MentionItem[]|Promise<MentionItem[]>)} [items=[]] The
 * items, filtered by the composer as the query changes, or a function that answers a query itself.
 * @property {MentionAction[]} [actions=[]] Rows at the foot of the list that do something instead of
 * writing a mention: open a record picker on what was typed.
 */

/**
 * A row at the foot of the suggestions. Picking it takes what was typed of the mention out of the
 * text and emits `mentionaction`.
 * @typedef {Object} MentionAction
 * @property {string} id Stable identifier, handed back in `mentionaction`.
 * @property {string} label Visible name.
 * @property {string} [description] Secondary line.
 * @property {string} [icon] Icon name drawn before the label.
 */

/**
 * @typedef {Object} ComposerMentionActionDetail
 * @property {string} id The action's id.
 * @property {string} query What was typed after the trigger.
 * @property {MentionAction} action A copy of the action.
 */

/**
 * Something the message is about, shown as a removable chip above the text and sent with it.
 * @typedef {Object} ContextChip
 * @property {string} id Stable identifier.
 * @property {string} label Visible label.
 * @property {string} [icon] Icon name drawn before the label.
 * @property {unknown} [ref] Application data handed back in `send`; the composer never reads it.
 */

/**
 * A further button in the composer's bar, after Attach and Commands: a search toggle, a model's
 * parameters. The composer draws it and reports it; what it does is the application's.
 * @typedef {Object} ComposerTool
 * @property {string} id Stable identifier, handed back in `tool`.
 * @property {string} label Accessible name and tooltip; the button shows only the icon.
 * @property {string} icon Icon name: a built-in glyph or one the application registered.
 * @property {boolean} [pressed] Makes the tool a toggle, drawn with `aria-pressed`. Leave it out for
 * a plain button. The composer never changes it on its own: call `setToolPressed()`.
 * @property {boolean} [disabled=false] Whether the tool takes no clicks.
 * @property {boolean} [expanded] Makes the tool a disclosure, drawn with `aria-expanded`: a panel
 * of settings it opens. Like `pressed`, the application sets it.
 * @property {string} [controls] Id of what the tool opens, drawn as `aria-controls`.
 */

/**
 * @typedef {Object} ComposerToolDetail
 * @property {string} id The tool's id.
 * @property {ComposerTool} tool A copy of the tool as it stands, `pressed` included.
 */

/**
 * What `update()` changes in place. A key left out, or `undefined`, stays as it is.
 * @typedef {Object} ComposerUpdate
 * @property {string|null} [label] Accessible name; null resolves `composer.label` again.
 * @property {string} [placeholder] Placeholder of the text; empty removes it.
 * @property {string} [hint] Quiet text beside Send, as `setHint()`.
 * @property {string} [note] Line under the composer, as `setNote()`.
 * @property {'enter'|'mod+enter'} [submitKey] The key that sends.
 * @property {string|null} [sendLabel] Visible text on Send; null or empty makes it icon-only.
 * @property {boolean} [disabled] As `setDisabled()`.
 * @property {boolean} [busy] As `setBusy()`.
 * @property {boolean} [stoppable] What `setBusy(true)` means from now on, the run at work included.
 * @property {boolean} [held] As `setHeld()`, without a hint.
 * @property {boolean} [sendable] As `setSendable()`.
 */

/**
 * An attached file and its state.
 * @typedef {Object} ComposerFile
 * @property {string} id Stable identifier, for `setFile()` and `removeFile()`.
 * @property {File} file The file itself.
 * @property {FileStatus} status Where it is; `ready` until `setFile()` says otherwise.
 * @property {number|null} progress Completed percentage, or null when it is not known.
 * @property {string|null} statusLabel The application's word for the status, or null.
 * @property {string|null} thumbnail The image URL the application gave, or null.
 */

/**
 * What `setFile()` changes. A key left out is kept; a new `status` drops the progress and the label
 * of the last one unless they come with it.
 * @typedef {Object} ComposerFileUpdate
 * @property {FileStatus} [status] `waiting`, `uploading` and `processing` hold the message until the
 * file is ready, and `error` keeps it from going. The others let it go.
 * @property {number|null} [progress] Completed percentage, 0 to 100; null when it is not known.
 * @property {string|null} [statusLabel] A word in place of the usual one: why a file failed.
 * @property {string|null} [thumbnail] An image URL drawn in place of the file's glyph.
 * @property {boolean} [retry] `false` leaves Retry out of a file that failed for good.
 */

/**
 * @typedef {Object} ComposerRetryDetail
 * @property {string} id The attachment's id.
 * @property {File} file The file to try again.
 * @property {ComposerFile} attachment The file and its state.
 */

/**
 * @typedef {Object} ComposerAttachDetail
 * @property {File[]} files The files taken.
 * @property {ComposerFile[]} attachments The same files with their ids, which `setFile()` and
 * `removeFile()` already know while the event is handled.
 */

/**
 * @typedef {Object} ComposerSendDetail
 * @property {string} text The message, trimmed.
 * @property {File[]} files Attached files, in the order they were added.
 * @property {ComposerFile[]} attachments The same files with their ids and states.
 * @property {MentionItem[]} mentions The picked mentions whose `@<label>` is still in the text.
 * @property {ContextChip[]} context The context chips.
 * @property {boolean} [queued] `true` on a message that waited in the queue. Absent otherwise.
 */

/**
 * A message waiting for the agent to finish. Everything it carries was taken when it was queued,
 * so it is sent as it was written.
 * @typedef {Object} QueuedMessage
 * @property {string} id Stable identifier, for `removeQueued()`.
 * @property {string} text The message, trimmed.
 * @property {File[]} files Attached files, in the order they were added.
 * @property {ComposerFile[]} attachments The same files with their ids and states.
 * @property {MentionItem[]} mentions The picked mentions whose `@<label>` is in the text.
 * @property {ContextChip[]} context The context chips when it was queued.
 */

/**
 * @typedef {Object} ComposerQueueDetail
 * @property {QueuedMessage} item The message added.
 * @property {QueuedMessage[]} items The whole queue, in order, the message added included.
 */

/**
 * @typedef {Object} ComposerDequeueDetail
 * @property {QueuedMessage} item The message that left the queue.
 * @property {QueuedMessage[]} items What is left of the queue, in order.
 * @property {'sent'|'removed'|'edited'|'cleared'} reason Why it left.
 */

/**
 * What happened to a voice message. `started`: the microphone answered and the recorder runs.
 * `stopped`: the second press ended it; `file` is the clip and `duration` its length in seconds,
 * and preventing the event keeps the clip out of the message. `discarded`: Esc, or turning the
 * composer off, threw it away. `failed`: the microphone was refused or missing; `error` says why.
 * @typedef {Object} ComposerRecordDetail
 * @property {'started'|'stopped'|'discarded'|'failed'} state What happened.
 * @property {File} [file] The clip, for `stopped`.
 * @property {number} [duration] The clip's length in seconds, for `stopped`.
 * @property {unknown} [error] Why the microphone could not be used, for `failed`.
 */

/**
 * @typedef {Object} ComposerRemoveDetail
 * @property {'file'|'context'} kind What was removed.
 * @property {string} id The attachment's or chip's id.
 * @property {File} [file] The removed file, for `kind: 'file'`.
 * @property {ContextChip} [chip] The removed chip, for `kind: 'context'`.
 */

/**
 * @typedef {Object} ComposerOptions
 * @property {string|null} [label=null] Accessible name of the text and of the group around it.
 * Omitted resolves `composer.label`, English `Message`.
 * @property {string} [placeholder=''] Placeholder of the text.
 * @property {string} [value=''] Initial text. Without it, a saved draft is restored.
 * @property {'enter'|'mod+enter'} [submitKey='enter'] `'enter'`: Enter sends and Shift+Enter breaks
 * the line. `'mod+enter'`: Cmd+Enter (Ctrl+Enter elsewhere) sends and Enter breaks the line.
 * @property {boolean} [busy=false] Whether an agent is working: Send becomes Stop.
 * @property {boolean} [stoppable=true] Whether the reader may stop the agent at work. `false` keeps
 * Send in place of Stop, and Escape stops nothing; with `queue`, Send queues.
 * @property {boolean} [held=false] Whether messages wait, as after `setHeld(true)`.
 * @property {boolean} [sendable=false] Whether there is something to send though the text is empty and
 * no file is attached here, as after `setSendable(true)`.
 * @property {boolean} [queue=false] Whether the send key holds a message back while the agent works.
 * It is sent when the agent is no longer busy, one message each time busy ends, in order; busy that
 * ends while the composer is disabled sends when it is enabled again. The queue lives as long as
 * the composer: it is not kept with the draft.
 * @property {number} [queueLimit=10] Most messages that wait at once. At the limit the send key is
 * refused, and the hint says why.
 * @property {boolean} [disabled=false] Whether the composer takes no input.
 * @property {boolean} [attachments=false] Whether files can be attached: an Attach button, paste,
 * and drop.
 * @property {string} [accept=''] File types accepted, in the `<input type="file">` syntax
 * (`'image/*,.pdf'`). Empty accepts every file.
 * @property {number} [maxFiles=10] Most files one message carries.
 * @property {number|null} [maxFileSize=null] Largest file accepted, in bytes; null sets no limit. The
 * hint names the files refused.
 * @property {boolean} [thumbnails=false] Whether an attached picture is drawn as its own thumbnail in
 * place of a file glyph. It is read through a `blob:` URL, which a Content-Security-Policy has to allow
 * for images.
 * @property {MentionSource|null} [mentions=null] Enables `@` mentions.
 * @property {LauncherItem[]|null} [commands=null] Commands opened by `/` on an empty text, in a
 * Launcher that a press outside it closes; an item with `items` opens a page of further commands.
 * @property {ContextChip[]} [context=[]] Initial context chips.
 * @property {string} [hint=''] Quiet text in the bar beside Send.
 * @property {string} [note=''] Quiet line under the composer.
 * @property {string|null} [draftKey=null] Key the unsent text is kept under (through `storage()`),
 * restored on create and cleared on send.
 * @property {number} [minRows=1] Rows the text never shrinks below, even when empty. Capped at
 * `maxRows`.
 * @property {number} [maxRows=10] Rows the text grows to before it scrolls.
 * @property {{attach?: string, commands?: string, record?: string}} [icons={}] Glyph names for the
 * Attach, Commands and Record buttons (a paperclip, a book, a microphone) where the application
 * registered its own.
 * @property {ComposerTool[]} [tools=[]] Further icon buttons in the bar, after Attach and Commands.
 * An entry without `id`, `label` or `icon` is left out, as is a repeated id.
 * @property {Node[]} [controls=[]] Controls the application builds and owns — a model picker, an
 * effort picker — at the end of the bar, before Record and Send, in a quiet-fields region. The
 * composer only places them: it never listens to them, disables them or destroys them, so
 * `setDisabled()` leaves them as they are. A ghost button among them is drawn as quietly as the
 * tools. Replace them with `setControls()`; a feature that brings one of its own adds it with
 * `addControl()`.
 * @property {boolean} [voice=false] Whether a Record button, before Send, records a voice message
 * with the microphone and attaches it as an audio file (`Voice message 1.webm`). Pressed again it
 * stops and attaches; Esc discards. The clip is attached as any file is — `attach` fires, `maxFiles`
 * holds — but `accept` does not filter it and it needs no `attachments`. Where the page cannot
 * record (no `MediaRecorder`, or a page not served securely) the button is not drawn.
 * @property {string|null} [sendLabel=null] Visible text beside the Send glyph (`'Start task'`), which
 * is then also its accessible name; while busy the button reads `composer.stop`. Null keeps Send
 * icon-only. In a composer narrower than 24rem the text is visually hidden and stays the name.
 * @property {Record<string, string>|Record<string, Record<string, string>>} [msg] Localized messages.
 * @property {(event: CustomEvent<ComposerSendDetail>) => void} [onsend] Preventable send listener.
 * @property {(event: CustomEvent<Record<string, never>>) => void} [onstop] Stop listener.
 * @property {(event: CustomEvent<{text: string}>) => void} [oninput] Text listener.
 * @property {(event: CustomEvent<ComposerAttachDetail>) => void} [onattach] Preventable attach listener.
 * @property {(event: CustomEvent<ComposerRetryDetail>) => void} [onretry] Listener for Retry on a file
 * that failed.
 * @property {(event: CustomEvent<ComposerRemoveDetail>) => void} [onremove] Chip removal listener.
 * @property {(event: CustomEvent<{item: MentionItem}>) => void} [onmention] Mention listener.
 * @property {(event: CustomEvent<ComposerMentionActionDetail>) => void} [onmentionaction] Listener for a
 * row of `mentions.actions`.
 * @property {(event: CustomEvent<{item: LauncherItem}>) => void} [oncommand] Command listener.
 * @property {(event: CustomEvent<ComposerToolDetail>) => void} [ontool] Tool listener.
 * @property {(event: CustomEvent<ComposerQueueDetail>) => void} [onqueue] Listener for a message being
 * queued.
 * @property {(event: CustomEvent<ComposerDequeueDetail>) => void} [ondequeue] Listener for a message
 * leaving the queue.
 * @property {(event: CustomEvent<Record<string, never>>) => void} [onhistoryprevious] Listener for
 * ArrowUp on an empty text.
 * @property {(event: CustomEvent<ComposerRecordDetail>) => void} [onrecord] Voice message listener;
 * preventable for `stopped`.
 */

const MESSAGES = Object.freeze({
  'composer.label': 'Message',
  'composer.send': 'Send',
  'composer.stop': 'Stop',
  'composer.attach': 'Attach files',
  'composer.remove': 'Remove %1',
  'composer.attachments': 'Attachments',
  'composer.context': 'Context',
  'composer.suggestions': 'Suggestions',
  'composer.match': '1 suggestion',
  'composer.matches': '%1 suggestions',
  'composer.commands': 'Commands',
  'composer.commandsPlaceholder': 'Search commands',
  'composer.drop': 'Drop files to attach',
  'composer.failed': 'Not sent: %1 failed',
  'composer.notSent': 'Not sent',
  'composer.queue': 'Queued (%1)',
  'composer.queued': 'Queued; sends when the agent finishes',
  'composer.queueEdit': 'Edit',
  'composer.queueEmpty': 'Message without text',
  'composer.queueFile': '1 file',
  'composer.queueFiles': '%1 files',
  'composer.queueFull': 'Queue full (limit %1)',
  'composer.queueRemove': 'Remove',
  'composer.queueReplaceConfirm': 'Replace',
  'composer.queueReplaceMessage': 'The queued message takes its place in the message box.',
  'composer.queueReplaceTitle': 'Replace what you have written?',
  'composer.record': 'Record a voice message',
  'composer.recordDiscarded': 'Recording discarded',
  'composer.recordFailed': 'The microphone is not available',
  'composer.recordFile': 'Voice message %1',
  'composer.recorded': 'Voice message attached',
  'composer.recording': 'Recording',
  'composer.refusedLimit': 'File limit reached (%1), not attached: %2',
  'composer.refusedSize': 'Larger than %1, not attached: %2',
  'composer.refusedType': 'File type not accepted: %1',
  'composer.retry': 'Retry %1',
  'composer.waiting': 'Waiting to send'
});

/** The file extension of each type a recorder may produce; anything else is saved as `.webm`. */
const RECORDING_EXTENSIONS = Object.freeze({
  'audio/webm': 'webm',
  'audio/mp4': 'm4a',
  'audio/ogg': 'ogg',
  'audio/wav': 'wav',
  'audio/mpeg': 'mp3'
});

/** How often the elapsed time of a recording is redrawn, in milliseconds. */
const RECORDING_TICK = 250;

/** The most files a message about files names; more are counted. */
const NAMED_FILES = 3;

/** Namespace the drafts are stored under. */
const DRAFT_NAMESPACE = 'composer';

/** Where a command copy given to the launcher keeps the application's own item. */
const COMMAND_SOURCE = Symbol('composer.command');

/**
 * Where a mention starts and what has been typed of it: the text after the trigger up to the caret,
 * when the trigger opens a word and the query holds no whitespace.
 * @param {string} text The whole text.
 * @param {number} caret Caret offset.
 * @param {string} [trigger='@'] Character that starts a mention.
 * @returns {{start: number, query: string}|null}
 */
export function mentionQuery(text, caret, trigger = '@') {
  const mark = String(trigger || '@');
  const before = String(text ?? '').slice(0, Math.max(0, Number(caret) || 0));
  const start = before.lastIndexOf(mark);
  if (start < 0) return null;
  if (start > 0 && !/\s/.test(before[start - 1])) return null;
  const query = before.slice(start + mark.length);
  if (/\s/.test(query)) return null;
  return { start, query };
}

/**
 * The items that match a mention query, best first: a label that starts with it, then a word in
 * the label that does, then a label or description that contains it. Case and accents are ignored;
 * items that rank the same keep their order. An empty query keeps every item.
 * @param {MentionItem[]} items
 * @param {string} query
 * @returns {MentionItem[]}
 */
export function filterMentions(items, query) {
  const list = Array.isArray(items) ? items.filter(isMentionItem) : [];
  const needle = fold(query);
  if (!needle) return list;
  return list
    .map((item, order) => ({ item, order, rank: mentionRank(item, needle) }))
    .filter((entry) => entry.rank < 4)
    .sort((a, b) => a.rank - b.rank || a.order - b.order)
    .map((entry) => entry.item);
}

/**
 * The picked mentions whose `@<label>` is still in the text as a whole mention, each once: not
 * right after a letter or digit (`ann@ledger.example` mentions nobody) and not right before one
 * (`@Annabel` does not mention Ann), in any script — the rule AgentThread marks mentions by.
 * @param {string} text
 * @param {MentionItem[]} mentions Mentions in the order they were picked.
 * @param {string} [trigger='@']
 * @returns {MentionItem[]}
 */
export function mentionsInText(text, mentions, trigger = '@') {
  const source = String(text ?? '');
  const seen = new Set();
  return (Array.isArray(mentions) ? mentions : []).filter((item) => {
    if (!isMentionItem(item)) return false;
    const key = String(item.id);
    if (seen.has(key) || !mentionPattern([item.label], trigger)?.test(source)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Whether a key press sends. A press during an IME composition never does.
 * @param {{key: string, shiftKey?: boolean, metaKey?: boolean, ctrlKey?: boolean, altKey?: boolean,
 *   isComposing?: boolean, keyCode?: number}} event Key event, or its fields.
 * @param {'enter'|'mod+enter'} [submitKey='enter']
 * @param {{apple?: boolean}} [platform] `apple`: whether Mod is Cmd (otherwise Ctrl). Read from the
 * browser when omitted.
 * @returns {boolean}
 */
export function isSubmitKey(event, submitKey = 'enter', { apple = isApplePlatform() } = {}) {
  if (!event || event.key !== 'Enter') return false;
  // 229 is the key code a browser reports for a key the input method is still processing.
  if (event.isComposing || event.keyCode === 229) return false;
  if (event.shiftKey || event.altKey) return false;
  if (submitKey === 'mod+enter') {
    return apple
      ? Boolean(event.metaKey) && !event.ctrlKey
      : Boolean(event.ctrlKey) && !event.metaKey;
  }
  return true;
}

/**
 * Whether a file matches an `accept` list in the `<input type="file">` syntax: extensions
 * (`.pdf`), whole MIME types (`application/json`), and MIME groups (`image/*`).
 * @param {{name?: string, type?: string}} file
 * @param {string} [accept='']
 * @returns {boolean}
 */
export function acceptsFile(file, accept = '') {
  const tokens = String(accept ?? '').split(',').map((token) => token.trim().toLowerCase()).filter(Boolean);
  if (!tokens.length) return true;
  const name = String(file?.name ?? '').toLowerCase();
  const type = String(file?.type ?? '').toLowerCase();
  return tokens.some((token) => {
    if (token.startsWith('.')) return name.endsWith(token);
    if (token.endsWith('/*')) return type.startsWith(token.slice(0, -1));
    return type === token;
  });
}

/**
 * The rows the text spans at least and at most: whole numbers of one or more, the least never above
 * the most.
 * @param {number} [minRows=1]
 * @param {number} [maxRows=10]
 * @returns {{min: number, max: number}}
 */
export function rowRange(minRows = 1, maxRows = 10) {
  const max = Math.max(1, Math.floor(Number(maxRows) || 1));
  const min = Math.min(max, Math.max(1, Math.floor(Number(minRows) || 1)));
  return { min, max };
}

/**
 * The height an auto-growing text area takes for its content: at least `minRows` lines, at most
 * `maxRows`, scrolling beyond that.
 * @param {number} scrollHeight The content height, padding included (`textarea.scrollHeight`).
 * @param {{lineHeight: number, padding?: number, border?: number, minRows?: number, maxRows?: number}} metrics
 * Line height and the block padding and border, in pixels.
 * @returns {{height: number, scrolls: boolean}} The border-box height, and whether the content
 * overflows it.
 */
export function autosizeHeight(scrollHeight, { lineHeight, padding = 0, border = 0, minRows = 1, maxRows = 10 }) {
  const line = Number(lineHeight) > 0 ? Number(lineHeight) : 20;
  const { min, max } = rowRange(minRows, maxRows);
  const most = max * line + padding;
  const content = Math.min(most, Math.max(min * line + padding, Number(scrollHeight) || 0));
  return { height: Math.ceil(content + border), scrolls: Number(scrollHeight) > most + 1 };
}

/**
 * The bar's extra tools as the composer draws them: entries without an `id`, a non-empty `label`
 * or an `icon` are left out, a repeated id keeps its first entry, `id`, `label` and `icon` become
 * strings, `disabled` a boolean, and `pressed` stays only when it is a boolean. Any other field the
 * application put on a tool is kept, and handed back in `tool`.
 * @param {unknown} tools
 * @returns {ComposerTool[]}
 */
export function normalizeTools(tools) {
  /** @type {ComposerTool[]} */
  const list = [];
  const seen = new Set();
  for (const entry of Array.isArray(tools) ? tools : []) {
    if (!entry || typeof entry !== 'object') continue;
    const tool = /** @type {Partial<ComposerTool> & Record<string, unknown>} */ (entry);
    const id = tool.id == null ? '' : String(tool.id);
    const label = tool.label == null ? '' : String(tool.label).trim();
    const glyph = tool.icon == null ? '' : String(tool.icon);
    if (!id || !label || !glyph || seen.has(id)) continue;
    seen.add(id);
    const { pressed, ...rest } = tool;
    /** @type {ComposerTool} */
    const normalized = { ...rest, id, label, icon: glyph, disabled: Boolean(tool.disabled) };
    if (typeof pressed === 'boolean') normalized.pressed = pressed;
    list.push(normalized);
  }
  return list;
}

/**
 * The type and file extension a voice message is saved with, from the type its recorder reports:
 * the codecs are dropped (`audio/webm;codecs=opus` is `audio/webm`), MP4 audio is `.m4a`, and an
 * empty or unknown type is saved as WebM, the format every evergreen recorder can write.
 * @param {string|null|undefined} mime The recorder's `mimeType`, or a chunk's `type`.
 * @returns {{type: string, extension: string}}
 */
export function recordingType(mime) {
  const type = String(mime ?? '').split(';')[0].trim().toLowerCase();
  const extension = /** @type {Record<string, string>} */ (RECORDING_EXTENSIONS)[type];
  return extension ? { type, extension } : { type: 'audio/webm', extension: 'webm' };
}

/**
 * The elapsed time of a recording as minutes and seconds (`0:07`, `12:30`), rounded down to the
 * second; a negative or missing time is `0:00`.
 * @param {number} seconds
 * @returns {string}
 */
export function formatElapsed(seconds) {
  const whole = Math.max(0, Math.floor(Number(seconds) || 0));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/**
 * A message box for talking to an agent: a text that grows with what is written, Send (Stop while
 * the agent works), attachments, `@` mentions, `/` commands, and context chips. It keeps nothing
 * but the unsent message: sending hands the text, files, mentions and context to the application,
 * which owns the conversation. With `queue`, a message written while the agent works waits here
 * until it is no longer busy, and while the application holds the composer, or a file is still
 * uploading, the message waits in the box and goes by itself. The application's own `controls` (a model picker, an effort picker)
 * sit at the end of the bar, and with `voice` a Record button attaches a voice message.
 *
 * @fires Composer#send
 * @fires Composer#stop
 * @fires Composer#input
 * @fires Composer#attach
 * @fires Composer#remove
 * @fires Composer#retry
 * @fires Composer#mention
 * @fires Composer#mentionaction
 * @fires Composer#command
 * @fires Composer#tool
 * @fires Composer#queue
 * @fires Composer#dequeue
 * @fires Composer#historyprevious
 * @fires Composer#record
 * @extends {Component<ComposerOptions>}
 */
export class Composer extends Component {
  static cssName = 'composer';

  /** @type {Readonly<ComposerOptions>} */
  static defaults = {
    label: null,
    placeholder: '',
    value: '',
    submitKey: 'enter',
    busy: false,
    stoppable: true,
    held: false,
    sendable: false,
    queue: false,
    queueLimit: 10,
    disabled: false,
    attachments: false,
    accept: '',
    maxFiles: 10,
    maxFileSize: null,
    thumbnails: false,
    mentions: null,
    commands: null,
    context: [],
    hint: '',
    note: '',
    draftKey: null,
    minRows: 1,
    maxRows: 10,
    icons: {},
    tools: [],
    controls: [],
    voice: false,
    sendLabel: null,
    msg: MESSAGES
  };

  /** @returns {HTMLElement} */
  render() {
    const created = !this.el;
    const root = /** @type {HTMLElement} */ (this.el ?? h('div'));
    this.el = root;
    this._original = created ? null : snapshotTarget(root);
    /**
     * The faces of agent mentions, one per item id, reused while the list redraws on every
     * keystroke and destroyed with the composer.
     * @type {Map<string, {signature: string, avatar: AgentAvatar}>}
     */
    this._mentionFaces = new Map();
    if (!created) root.replaceChildren();

    const options = this.options;
    /** @type {FileEntry[]} */
    this._files = [];
    /** @type {FileEntry[]} Files an `attach` listener is being told about, not yet in the message. */
    this._incoming = [];
    /** @type {ContextChip[]} */
    this._context = [];
    /** @type {MentionItem[]} */
    this._mentions = [];
    /**
     * The open suggestions: where the mention stands, what was typed of it, the rows, and the
     * highlighted one, -1 for none.
     * @type {{start: number, end: number, query: string, rows: SuggestionRow[], index: number}|null}
     */
    this._mention = null;
    this._mentionSequence = 0;
    /** @type {import('../../core/position.js').PositionController|null} */
    this._position = null;
    /**
     * The suggestions' positioning while they leave, and the canceller of their clean-up.
     * @type {import('../../core/position.js').PositionController|null}
     */
    this._leaving = null;
    /** @type {(() => void)|null} */
    this._cancelRelease = null;
    /** @type {Launcher|null} */
    this._launcher = null;
    this._announced = '';
    this._busy = Boolean(options.busy);
    /** What `setBusy(true)` means when it does not say, and whether the run at work can be stopped. */
    this._stoppableRuns = options.stoppable !== false;
    this._stoppable = this._stoppableRuns;
    this._held = Boolean(options.held);
    /** The hold's own hint, shown while it lasts. */
    this._heldHint = '';
    this._sendable = Boolean(options.sendable);
    /** Whether Send was pressed on the message in the box, which goes when nothing holds it. */
    this._waiting = false;
    this._disabled = Boolean(options.disabled);
    this._destroyed = false;
    this._width = 0;
    /** What the Send button last drew: mode, send key and label, so it redraws only on a change. */
    this._sendDrawn = '';
    /** @type {QueuedMessage[]} Session state: never saved with the draft. */
    this._queue = [];
    this._queueLimit = queueLimit(options.queueLimit);
    /** Whether the send key was refused at the limit, which the hint then says. */
    this._queueRefused = false;
    /** Which files were not attached, and why, while the hint says so. */
    this._refused = '';
    /** @type {{destroy: () => void}[]} The keyboard of each queued row. */
    this._queueRoving = [];
    /** Whether a queued message is being sent, and whether busy ended again meanwhile. */
    this._sendingQueued = false;
    this._busyEndedAgain = false;
    /** Whether busy ended while input was off or held, so a queued message goes afterwards. */
    this._sendOwed = false;
    /** @type {Dialog|null} The question before a queued message replaces the text, while it is open. */
    this._confirm = null;
    /** The application's hint, which `_syncHint()` shows unless the composer has something to say. */
    this._hint = String(options.hint ?? '');
    this._mentionSource = normalizeMentionSource(options.mentions);
    this._commands = Array.isArray(options.commands) && options.commands.length ? options.commands : null;
    this._draft = options.draftKey ? storage(DRAFT_NAMESPACE) : null;
    if (this._draft) this._draft.migrateLegacy([String(options.draftKey)]);
    this._tools = normalizeTools(options.tools);
    /**
     * The voice message being recorded: the stream and recorder once the microphone has answered
     * (both null while it is being asked), what has been recorded, when it began, and the timer
     * that redraws the elapsed time. Null while nothing is recorded.
     * @type {{stream: MediaStream|null, recorder: MediaRecorder|null, chunks: Blob[], started: number,
     *   timer: number, duration?: number}|null}
     */
    this._recording = null;
    /**
     * A recording that was stopped and whose recorder has yet to hand over the last of the clip.
     * Nothing is sent and nothing new is recorded until it has, so a clip never lands in the next
     * message.
     * @type {Composer['_recording']}
     */
    this._clip = null;
    /** Whether the last press found no microphone, which the hint then says. */
    this._recordFailed = false;
    /** How many voice messages this composer has recorded, which numbers their file names. */
    this._recordings = 0;
    this._sendLabel = sendLabelText(options.sendLabel);
    this._rows = rowRange(options.minRows, Number(options.maxRows) || 10);

    const label = this._labelText(options.label);
    const listId = uid('zx-composer-suggestions');
    const noteId = uid('zx-composer-note');
    /** @type {'enter'|'mod+enter'} */
    this._submitKey = submitKeyOf(options.submitKey);

    const input = /** @type {HTMLTextAreaElement} */ (h('textarea', {
      ref: 'input',
      class: 'zx-composer__input',
      rows: this._rows.min,
      ariaLabel: label,
      ariaDescribedby: options.note ? noteId : null,
      placeholder: options.placeholder || null,
      spellcheck: true
    }));
    this._input = input;
    const context = h('ul', {
      ref: 'context', class: 'zx-composer__chips', dataset: { kind: 'context' },
      ariaLabel: this.msg('composer.context'), hidden: true
    });
    const files = h('ul', {
      ref: 'files', class: 'zx-composer__chips', dataset: { kind: 'file' },
      ariaLabel: this.msg('composer.attachments'), hidden: true
    });
    const fileInput = options.attachments ? /** @type {HTMLInputElement} */ (h('input', {
      ref: 'fileInput', class: 'zx-composer__file-input', type: 'file', multiple: true,
      accept: options.accept || null, hidden: true, tabindex: '-1'
    })) : null;
    const glyphs = { attach: 'plus', commands: 'list', record: 'microphone', ...(options.icons ?? {}) };
    const attach = options.attachments ? iconButton(glyphs.attach, this.msg('composer.attach'), 'attach') : null;
    const commands = this._commands ? iconButton(glyphs.commands, this.msg('composer.commands'), 'commands') : null;
    commands?.setAttribute('aria-keyshortcuts', '/');
    commands?.setAttribute('aria-haspopup', 'dialog');
    const tools = h('span', { ref: 'tools', class: 'zx-composer__tools', hidden: true });
    const controls = h('span', { ref: 'controls', class: 'zx-composer__controls', dataset: { zxFields: 'quiet' }, hidden: true });
    /** @type {{node: Node, order: number}[]} The application's controls as they stand. */
    this._controls = [];
    this._placeControls(options.controls);
    // The Record button is named once and keeps its name: pressed is the state, as a toggle's is.
    const record = options.voice && canRecord() ? iconButton(glyphs.record, this.msg('composer.record'), 'record') : null;
    record?.setAttribute('aria-pressed', 'false');
    // The elapsed time is for the eye; the status line says once that recording began.
    const timer = record ? h('span', { ref: 'timer', class: 'zx-composer__timer', ariaHidden: 'true', hidden: true },
      h('span', { class: 'zx-composer__timer-dot' }),
      h('span', { ref: 'timerText', class: 'zx-composer__timer-text' })) : null;
    if (record) this.refs.record = record;
    const send = /** @type {HTMLButtonElement} */ (h('button', {
      ref: 'send', type: 'button', class: 'zx-icon-btn zx-composer__send'
    }));
    const hint = h('span', { ref: 'hint', class: 'zx-composer__hint', hidden: !options.hint }, String(options.hint ?? ''));
    const queueLabelId = uid('zx-composer-queue');
    const queue = options.queue ? h('div', { ref: 'queue', class: 'zx-composer__queue', hidden: true },
      h('span', { ref: 'queueLabel', class: 'zx-composer__queue-label', id: queueLabelId }),
      h('ol', { ref: 'queueList', class: 'zx-composer__queue-list', 'aria-labelledby': queueLabelId })) : null;
    const frame = h('div', { ref: 'frame', class: 'zx-composer__frame' },
      queue,
      context,
      files,
      input,
      h('div', { class: 'zx-composer__bar' },
        attach, fileInput, commands, tools, hint,
        h('span', { class: 'zx-composer__spacer' }),
        controls, timer, record,
        send),
      options.attachments
        ? h('div', { class: 'zx-composer__drop', ariaHidden: 'true' }, icon('upload'), this.msg('composer.drop'))
        : null);
    const list = h('div', {
      ref: 'list', class: 'zx-composer__suggestions', id: listId, role: 'listbox',
      ariaLabel: this.msg('composer.suggestions'), hidden: true, dataset: { zxOverlay: 'anchored' }
    });
    const status = h('div', { ref: 'status', class: 'zx-composer__status', role: 'status', ariaLive: 'polite' });
    const note = h('p', { ref: 'note', class: 'zx-composer__note', id: noteId, hidden: !options.note }, String(options.note ?? ''));

    root.setAttribute('role', 'group');
    root.setAttribute('aria-label', label);
    root.append(...[frame, note, list, status].filter((node) => node !== null));

    for (const chip of Array.isArray(options.context) ? options.context : []) this._putContext(chip);
    const initial = typeof options.value === 'string' && options.value
      ? options.value
      : (this._draft ? String(this._draft.get(String(options.draftKey), '') ?? '') : '');
    input.value = initial;
    this._syncState();
    this._syncSend();

    this.listen(input, 'input', () => this._onInput());
    this.listen(input, 'keydown', (event) => this._onKeydown(/** @type {KeyboardEvent} */ (event)));
    this.listen(input, 'keyup', (event) => {
      if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(/** @type {KeyboardEvent} */ (event).key)) this._updateMentions();
    });
    this.listen(input, 'click', () => this._updateMentions());
    this.listen(input, 'blur', () => this._closeMentions());
    this.listen(input, 'paste', (event) => this._onPaste(/** @type {ClipboardEvent} */ (event)));
    this.listen(send, 'click', () => {
      if (this._busy && this._stoppable) this._stop();
      else this._send();
    });
    if (attach && fileInput) {
      this.listen(attach, 'click', () => fileInput.click());
      this.listen(fileInput, 'change', () => {
        const picked = Array.from(fileInput.files ?? []);
        fileInput.value = '';
        this._addFiles(picked, true);
        input.focus();
      });
    }
    if (commands) this.listen(commands, 'click', () => this._openCommands());
    this.listen(tools, 'click', (event) => this._onToolClick(/** @type {MouseEvent} */ (event)));
    if (record) this.listen(record, 'click', () => this._onRecordClick());
    // Esc discards a recording, or takes a waiting message back, wherever the focus is in the
    // composer; the text's own handler has done so already when the focus is there, and the `@` list
    // takes Esc before either.
    this.listen(root, 'keydown', (event) => {
      const key = /** @type {KeyboardEvent} */ (event);
      if (key.key !== 'Escape' || key.defaultPrevented || (!this._recording && !this._waiting)) return;
      // A menu or list a control opened closes on its own Esc and changes nothing here.
      const target = /** @type {Element|null} */ (key.target);
      const layer = target?.closest?.('[role="menu"], [role="listbox"], [role="dialog"]');
      if (layer && root.contains(layer)) return;
      key.preventDefault();
      if (this._recording) this._discardRecording();
      else this._takeBack(true);
    });
    this.listen(frame, 'click', (event) => this._onChipClick(/** @type {MouseEvent} */ (event)));
    // An image that cannot be drawn gives its place back to the glyph. Errors do not bubble.
    this.listen(files, 'error', (event) => {
      const image = /** @type {HTMLImageElement} */ (event.target);
      const entry = this._files.find((item) => item.chip?.contains(image));
      if (!entry) return;
      entry.broken = entry.shown;
      this._syncFile(entry);
    }, { capture: true });
    if (queue) {
      this.listen(this.refs.queueList, 'click', (event) => this._onQueueClick(/** @type {MouseEvent} */ (event)));
      this.listen(this.refs.queueList, 'keydown', (event) => this._onQueueKeydown(/** @type {KeyboardEvent} */ (event)));
    }
    // The suggestions keep the focus in the text: a press picks without blurring it.
    this.listen(list, 'mousedown', (event) => event.preventDefault());
    this.listen(list, 'click', (event) => {
      const option = /** @type {Element|null} */ (event.target)?.closest?.('[role="option"]');
      if (option && this._mention) this._pickMention(Number(/** @type {HTMLElement} */ (option).dataset.index));
    });
    this.listen(list, 'pointermove', (event) => {
      const option = /** @type {Element|null} */ (event.target)?.closest?.('[role="option"]');
      const index = Number(/** @type {HTMLElement|null} */ (option)?.dataset.index);
      if (option && this._mention && index !== this._mention.index) this._highlight(index);
    });
    if (options.attachments) {
      this.listen(root, 'dragenter', (event) => this._onDrag(/** @type {DragEvent} */ (event)));
      this.listen(root, 'dragover', (event) => this._onDrag(/** @type {DragEvent} */ (event)));
      this.listen(root, 'dragleave', (event) => {
        const related = /** @type {Node|null} */ (/** @type {DragEvent} */ (event).relatedTarget);
        if (!related || !root.contains(related)) this._setDropping(false);
      });
      this.listen(root, 'drop', (event) => this._onDrop(/** @type {DragEvent} */ (event)));
    }

    // The text re-wraps when its width changes, so its height is measured again.
    this._observer = typeof ResizeObserver === 'function'
      ? new ResizeObserver(() => {
        const width = input.clientWidth;
        if (width === this._width) return;
        this._width = width;
        this._autosize();
      })
      : null;
    this._observer?.observe(input);
    this._autosize();
    return root;
  }

  /** Focuses the text. @returns {this} */
  focus() {
    this._input.focus();
    return this;
  }

  /** @returns {string} The text as written. */
  getValue() {
    return this._input.value;
  }

  /**
   * Replaces the text, keeps the draft in step, and puts the caret at the end. Emits nothing.
   * @param {string} text
   * @returns {this}
   */
  setValue(text) {
    const input = this._input;
    input.value = String(text ?? '');
    input.setSelectionRange(input.value.length, input.value.length);
    this._closeMentions();
    this._afterTextChange();
    return this;
  }

  /**
   * Types text at the caret, replacing any selection, as if the person had typed it: the draft
   * follows, and text ending in the mention trigger (`'@'`) opens the suggestions. Emits `input`.
   * Use it for a button that starts a mention or inserts a snippet.
   * @param {string} text
   * @returns {this}
   */
  insertText(text) {
    const input = this._input;
    const value = String(text ?? '');
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? start;
    input.setRangeText(value, start, end, 'end');
    input.focus();
    this._onInput();
    return this;
  }

  /**
   * Empties the text, the attachments and the draft. Context chips stay. Emits nothing.
   * @returns {this}
   */
  clear() {
    this._input.value = '';
    this._mentions = [];
    this._setFiles([]);
    this._showRefused('');
    this._closeMentions();
    this._afterTextChange();
    return this;
  }

  /**
   * Shows Stop in place of Send while an agent works; Escape in the text then emits `stop`. When
   * busy ends, the first queued message is sent; the next waits for the next time it ends. Busy
   * that ends while the composer is disabled or held sends when that is over.
   * @param {boolean} busy
   * @param {{stoppable?: boolean}} [options] `stoppable: false` for a run the reader may not stop,
   * another person's in a shared conversation: Send stays Send and, with `queue`, queues; Escape
   * stops nothing. Omitted, it is what the `stoppable` option says.
   * @returns {this}
   * @fires Composer#send
   * @fires Composer#dequeue
   */
  setBusy(busy, options) {
    const ended = this._busy && !busy;
    this._busy = Boolean(busy);
    this._stoppable = options?.stoppable === undefined ? this._stoppableRuns : Boolean(options.stoppable);
    // Working again takes the place of a send still owed: the next end of busy sends.
    if (this._busy) this._sendOwed = false;
    else if (ended) this._sendOwed = true;
    this._syncSend();
    this._resume();
    return this;
  }

  /** @returns {boolean} Whether an agent is working, whoever may stop it. */
  isBusy() {
    return this._busy;
  }

  /**
   * Makes messages wait while the application gets something ready that the next one depends on: a
   * setting being saved, a connection. The text stays editable and focused. Send, or the send key,
   * then keeps the message in the box and shows that it waits; it goes as a normal `send` when the
   * hold ends. Changing the message, or Escape, takes it back. With `queue`, a message written while
   * the agent works still queues, and a queued one waits for the hold as well.
   * @param {boolean} held
   * @param {{hint?: string}} [options] `hint` says why, beside Send, while the hold lasts.
   * @returns {this}
   * @fires Composer#send
   * @fires Composer#dequeue
   */
  setHeld(held, options) {
    this._held = Boolean(held);
    this._heldHint = this._held ? String(options?.hint ?? '') : '';
    this._syncHint();
    this._resume();
    return this;
  }

  /** @returns {boolean} Whether `setHeld()` makes messages wait. */
  isHeld() {
    return this._held;
  }

  /**
   * Says whether there is something to send though the text is empty and no file is attached here:
   * for an application that keeps the files itself. `send` then fires with the empty text. The
   * composer does not know when that is over, so turn it off again when what was kept has gone.
   * @param {boolean} sendable
   * @returns {this}
   */
  setSendable(sendable) {
    this._sendable = Boolean(sendable);
    if (this._waiting && !this._message()) this._takeBack();
    this._syncSend();
    return this;
  }

  /**
   * Does what the send key does with the message in the box: sends it, queues it, makes it wait, or
   * nothing when there is nothing to send.
   * @returns {this}
   * @fires Composer#send
   * @fires Composer#queue
   */
  send() {
    if (!this._destroyed) this._send();
    return this;
  }

  /**
   * Changes the quiet text in the bar beside Send — what Enter does now, or why sending waits.
   * An empty text hides it.
   * @param {string} text
   * @returns {this}
   */
  setHint(text) {
    this._hint = String(text ?? '');
    this._syncHint();
    return this;
  }

  /**
   * Changes the line under the composer, which also describes the text box. An empty text hides
   * it.
   * @param {string} text
   * @returns {this}
   */
  setNote(text) {
    const note = /** @type {HTMLElement} */ (this.refs.note);
    note.textContent = String(text ?? '');
    note.hidden = !note.textContent;
    if (note.hidden) this._input.removeAttribute('aria-describedby');
    else this._input.setAttribute('aria-describedby', note.id);
    return this;
  }

  /**
   * Turns input on or off. Turned back on, it sends the queued message that an end of busy owed
   * while it was off, or the message that waits in the box.
   * @param {boolean} disabled
   * @returns {this}
   * @fires Composer#send
   * @fires Composer#dequeue
   */
  setDisabled(disabled) {
    this._disabled = Boolean(disabled);
    if (this._disabled) {
      this._closeMentions();
      this._setDropping(false);
      this._discardRecording();
    }
    this._syncState();
    this._syncSend();
    this._resume();
    return this;
  }

  /**
   * Changes the composer in place: the text, its caret and selection, the focus, the attachments,
   * the context chips and the draft all stay. This is how a placeholder follows the model picked
   * beside the composer. Keys left out (or `undefined`) are kept; other keys are ignored. Emits
   * nothing.
   * @param {ComposerUpdate} [partial={}]
   * @returns {this}
   */
  update(partial = {}) {
    if (this._destroyed || !partial || typeof partial !== 'object') return this;
    /** @param {keyof ComposerUpdate} key @returns {boolean} */
    const has = (key) => Object.hasOwn(partial, key) && partial[key] !== undefined;
    const input = this._input;
    if (has('label')) {
      const label = this._labelText(partial.label);
      input.setAttribute('aria-label', label);
      this.el.setAttribute('aria-label', label);
    }
    if (has('placeholder')) {
      const placeholder = String(partial.placeholder ?? '');
      if (placeholder) input.placeholder = placeholder;
      else input.removeAttribute('placeholder');
    }
    if (has('hint')) this.setHint(String(partial.hint ?? ''));
    if (has('note')) this.setNote(String(partial.note ?? ''));
    if (has('submitKey')) this._submitKey = submitKeyOf(partial.submitKey);
    if (has('sendLabel')) this._sendLabel = sendLabelText(partial.sendLabel);
    if (has('stoppable')) {
      this._stoppableRuns = Boolean(partial.stoppable);
      this._stoppable = this._stoppableRuns;
    }
    if (has('sendable')) this.setSendable(Boolean(partial.sendable));
    // What holds messages back starts first and ends last, so none slips out between two changes.
    if (partial.busy) this.setBusy(true);
    if (partial.held) this.setHeld(true);
    if (has('disabled')) this.setDisabled(Boolean(partial.disabled));
    if (has('held') && !partial.held) this.setHeld(false);
    if (has('busy') && !partial.busy) this.setBusy(false);
    this._syncSend();
    return this;
  }

  /**
   * Replaces the bar's extra tools. A tool that held the focus keeps it when a tool with the same
   * id is still there (and enabled); otherwise the focus moves to the text. Emits nothing.
   * @param {ComposerTool[]} tools
   * @returns {this}
   */
  setTools(tools) {
    if (this._destroyed) return this;
    this._tools = normalizeTools(tools);
    this._renderTools();
    return this;
  }

  /**
   * Replaces the application's controls at the end of the bar, those of `addControl()` included. A
   * control that held the focus and is among the new ones keeps it; otherwise the focus moves to the
   * text. The composer neither destroys the controls that leave nor listens to the new ones. Emits
   * nothing.
   * @param {Node[]} nodes
   * @returns {this}
   */
  setControls(nodes) {
    if (this._destroyed) return this;
    const box = /** @type {HTMLElement} */ (this.refs.controls);
    const active = /** @type {HTMLElement|null} */ (box.ownerDocument.activeElement);
    const held = active && box.contains(active) ? active : null;
    this._placeControls(nodes);
    if (!held) return this;
    if (box.contains(held)) held.focus({ preventScroll: true });
    else if (!this._input.disabled) this._input.focus();
    return this;
  }

  /** @returns {Node[]} The application's controls, in the order they stand. */
  getControls() {
    return this._controls.map((entry) => entry.node);
  }

  /**
   * Adds one control beside those that are there, so two features need not know of each other. A
   * control that is there already moves to its new place. The others stay where they are, with their
   * focus and open menus. Emits nothing.
   * @param {Node} node
   * @param {{order?: number}} [options] Controls stand in ascending `order`; `controls` and
   * `setControls()` give 0, which is also the default. Equal orders keep the order they came in.
   * @returns {this}
   */
  addControl(node, options) {
    if (this._destroyed || typeof Node !== 'function' || !(node instanceof Node)) return this;
    const order = Number(options?.order) || 0;
    const box = /** @type {HTMLElement} */ (this.refs.controls);
    const active = /** @type {HTMLElement|null} */ (box.ownerDocument.activeElement);
    const rest = this._controls.filter((entry) => entry.node !== node);
    const later = rest.findIndex((entry) => entry.order > order);
    const place = later < 0 ? rest.length : later;
    this._controls = [...rest.slice(0, place), { node, order }, ...rest.slice(place)];
    // The application may have taken a control away by itself, so only one that is there is a mark.
    const next = rest.slice(place).find((entry) => entry.node.parentNode === box)?.node ?? null;
    if (node.parentNode !== box || node.nextSibling !== next) {
      const held = active && node.contains(active) ? active : null;
      box.insertBefore(node, next);
      held?.focus({ preventScroll: true });
    }
    box.hidden = false;
    return this;
  }

  /**
   * Takes one control out of the bar and leaves it to the application. Focus it held goes to the
   * text. A control that is not there changes nothing. Emits nothing.
   * @param {Node} node
   * @returns {this}
   */
  removeControl(node) {
    if (this._destroyed || !this._controls.some((entry) => entry.node === node)) return this;
    const box = /** @type {HTMLElement} */ (this.refs.controls);
    const held = node.contains(box.ownerDocument.activeElement);
    this._controls = this._controls.filter((entry) => entry.node !== node);
    if (node.parentNode === box) box.removeChild(node);
    box.hidden = this._controls.length === 0;
    if (held && !this._input.disabled) this._input.focus();
    return this;
  }

  /**
   * Presses or releases a tool, which makes it a toggle if it was a plain button. Emits nothing.
   * @param {string} id
   * @param {boolean} pressed
   * @returns {this}
   */
  setToolPressed(id, pressed) {
    const tool = this._tools.find((entry) => entry.id === String(id));
    if (!tool) return this;
    tool.pressed = Boolean(pressed);
    this._toolButton(tool.id)?.setAttribute('aria-pressed', String(tool.pressed));
    return this;
  }

  /** @returns {boolean} Whether the `@` suggestions are open. False as soon as they close. */
  isSuggesting() {
    return this._mention !== null;
  }

  /**
   * Writes a mention at the caret as picking it from the suggestions does, replacing any selection:
   * a record found through one of `mentions.actions`. Emits `mention` and `input`.
   * @param {MentionItem} item
   * @returns {this}
   * @fires Composer#mention
   * @fires Composer#input
   */
  insertMention(item) {
    if (this._destroyed || !isMentionItem(item)) return this;
    const input = this._input;
    const start = input.selectionStart ?? input.value.length;
    this._writeMention(item, start, input.selectionEnd ?? start);
    input.focus();
    return this;
  }

  /**
   * Attaches files, as far as `accept`, `maxFileSize` and `maxFiles` allow. Emits `attach` with the
   * files taken; the hint names the ones that were not, and why.
   * @param {FileList|File[]} files
   * @returns {this}
   */
  addFiles(files) {
    this._addFiles(Array.from(files ?? []), false);
    return this;
  }

  /** @returns {File[]} The attached files. */
  getFiles() {
    return this._files.map((entry) => entry.file);
  }

  /** @returns {ComposerFile[]} The attached files with their ids and states, as copies. */
  getAttachments() {
    return this._files.map(attachmentOf);
  }

  /**
   * Changes what is known of an attached file: where its upload is, or why it failed. Its chip
   * changes in place. While a file is on its way, a message that is sent waits, and goes by itself
   * once the last one is ready; a file that fails keeps the message back until it is tried again or
   * removed. An id that is not attached, because the file has been removed meanwhile, changes
   * nothing. Emits nothing but the `send` of a message that waited.
   * @param {string} id The id `attach` reported.
   * @param {ComposerFileUpdate} partial
   * @returns {this}
   * @fires Composer#send
   */
  setFile(id, partial) {
    if (this._destroyed || !partial || typeof partial !== 'object') return this;
    if (partial.status !== undefined && !isFileStatus(partial.status)) {
      console.warn(`[zx.Composer] Unknown file status "${partial.status}"; the file keeps the status it has.`);
    }
    const key = String(id);
    const entry = this._files.find((item) => item.id === key);
    if (!entry) {
      // Still being reported by `attach`: it is drawn with this state when the listener is done.
      const incoming = this._incoming.find((item) => item.id === key);
      if (incoming) Object.assign(incoming, fileState(incoming, partial));
      return this;
    }
    const before = entry.status;
    Object.assign(entry, fileState(entry, partial));
    this._syncFile(entry);
    if (before === 'error' && entry.status !== 'error') this._showRefused('');
    if (entry.status === 'error' && before !== 'error') {
      if (this._waiting) this._refuseFailed();
      else this._announce(`${fileName(entry.file)}: ${this._fileWord(entry)}`, true);
    }
    this._syncSend();
    this._resume();
    return this;
  }

  /**
   * Takes an attached file away. Called for one file from an `attach` listener, it keeps that file
   * out. Emits nothing.
   * @param {string} id The id `attach` reported.
   * @returns {this}
   */
  removeFile(id) {
    if (this._destroyed) return this;
    const key = String(id);
    this._incoming = this._incoming.filter((entry) => entry.id !== key);
    const entry = this._files.find((item) => item.id === key);
    if (!entry) return this;
    const held = entry.chip?.contains(this.el.ownerDocument.activeElement);
    this._takeBack();
    this._setFiles(this._files.filter((item) => item !== entry));
    this._showRefused('');
    this._syncSend();
    if (held && !this._input.disabled) this._input.focus();
    return this;
  }

  /**
   * Adds a context chip, or replaces the chip with the same id. Emits nothing.
   * @param {ContextChip} chip
   * @returns {this}
   */
  addContext(chip) {
    this._putContext(chip);
    this._renderContext();
    return this;
  }

  /**
   * Removes a context chip. Emits nothing.
   * @param {string} id
   * @returns {this}
   */
  removeContext(id) {
    this._context = this._context.filter((chip) => chip.id !== String(id));
    this._renderContext();
    return this;
  }

  /** @returns {ContextChip[]} The context chips. */
  getContext() {
    return this._context.map((chip) => ({ ...chip }));
  }

  /** @returns {QueuedMessage[]} Copies of the queued messages, the next to be sent first. */
  getQueue() {
    return this._queue.map(copyQueued);
  }

  /**
   * Removes every queued message. Emits `dequeue` for each, with `reason: 'cleared'`. Stop does not
   * do this: call it from a `stop` listener to drop what was waiting along with the run.
   * @returns {this}
   * @fires Composer#dequeue
   */
  clearQueue() {
    const { queue, items } = emptyQueue(this._queue);
    if (!items.length) return this;
    this._queue = queue;
    this._renderQueue();
    for (const item of items) this._emitDequeue(item, 'cleared');
    return this;
  }

  /**
   * Removes one queued message. Emits `dequeue` with `reason: 'removed'`. An id that is not queued,
   * because the message has been sent, say, changes nothing.
   * @param {string} id
   * @returns {this}
   * @fires Composer#dequeue
   */
  removeQueued(id) {
    const { queue, item } = removeFromQueue(this._queue, String(id));
    if (!item) return this;
    this._queue = queue;
    this._renderQueue();
    this._emitDequeue(item, 'removed');
    return this;
  }

  /**
   * Removes what the composer drew and the launcher it opened, drops the queue, gives up a
   * recording and releases the microphone, and stops listening. The application's `controls` leave
   * with the composer's markup; destroying them is the application's.
   * @returns {void}
   */
  destroy() {
    if (this._destroyed) return;
    this._discardRecording({ silent: true });
    this._clip = null;
    this._destroyed = true;
    this._queue = [];
    for (const entry of this._files) releaseFile(entry);
    this._releaseQueueRoving();
    this._mentionSequence += 1;
    this._observer?.disconnect();
    this._observer = null;
    this._position?.destroy();
    this._position = null;
    this._releaseSuggestions();
    this._launcher?.destroy();
    this._launcher = null;
    this._confirm?.destroy();
    this._confirm = null;
    for (const { avatar } of this._mentionFaces.values()) avatar.destroy();
    this._mentionFaces.clear();
    super.destroy();
    if (this._original) restoreTarget(this.el, this._original);
  }

  /* ------------------------------------------------------------------ text -- */

  /** @private @returns {void} */
  _onInput() {
    this._showRefused('');
    if (this._recordFailed) {
      this._recordFailed = false;
      this._syncHint();
    }
    this._afterTextChange();
    this._updateMentions();
    this.emit('input', { text: this._input.value });
  }

  /** @private @returns {void} */
  _afterTextChange() {
    this._takeBack();
    this._autosize();
    this._syncSend();
    this._saveDraft();
  }

  /** @private @returns {void} */
  _saveDraft() {
    if (!this._draft) return;
    const key = String(this.options.draftKey);
    if (this._input.value) this._draft.set(key, this._input.value);
    else this._draft.remove(key);
  }

  /** Grows the text with its content, between `minRows` and `maxRows`. @private @returns {void} */
  _autosize() {
    const input = this._input;
    if (!input.isConnected || typeof getComputedStyle !== 'function') return;
    input.style.blockSize = 'auto';
    const style = getComputedStyle(input);
    const fontSize = parseFloat(style.fontSize) || 16;
    const lineHeight = parseFloat(style.lineHeight) || fontSize * 1.5;
    const padding = (parseFloat(style.paddingBlockStart) || 0) + (parseFloat(style.paddingBlockEnd) || 0);
    const border = (parseFloat(style.borderBlockStartWidth) || 0) + (parseFloat(style.borderBlockEndWidth) || 0);
    const { height, scrolls } = autosizeHeight(input.scrollHeight, {
      lineHeight, padding, border, minRows: this._rows.min, maxRows: this._rows.max
    });
    input.style.blockSize = `${height}px`;
    input.dataset.scrolls = String(scrolls);
  }

  /* ------------------------------------------------------------------ keys -- */

  /**
   * @private
   * @param {KeyboardEvent} event
   * @returns {void}
   */
  _onKeydown(event) {
    if (event.isComposing || event.keyCode === 229) return;
    const mention = this._mention;
    if (mention) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const step = event.key === 'ArrowDown' ? 1 : -1;
        const count = mention.rows.length;
        // With none highlighted, down goes to the first row and up to the last.
        this._highlight(mention.index < 0 ? (step > 0 ? 0 : count - 1) : (mention.index + step + count) % count);
        return;
      }
      if (mention.index >= 0 && (event.key === 'Enter' || event.key === 'Tab') && !event.shiftKey && !event.altKey
        && !event.metaKey && !event.ctrlKey) {
        event.preventDefault();
        this._pickMention(mention.index);
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        this._closeMentions();
        return;
      }
    }
    const plain = !event.shiftKey && !event.altKey && !event.metaKey && !event.ctrlKey;
    if (isSubmitKey(event, this._submitKey)) {
      event.preventDefault();
      this._send();
    } else if (event.key === 'Escape' && this._recording) {
      event.preventDefault();
      this._discardRecording();
    } else if (event.key === 'Escape' && this._waiting) {
      event.preventDefault();
      this._takeBack(true);
    } else if (event.key === 'Escape' && this._busy && this._stoppable) {
      event.preventDefault();
      this._stop();
    } else if (event.key === 'ArrowUp' && plain && this._input.value === '') {
      event.preventDefault();
      this.emit('historyprevious', {});
    } else if (event.key === '/' && plain && this._input.value === '' && this._commands) {
      event.preventDefault();
      this._openCommands();
    }
  }

  /* ------------------------------------------------------------- send/stop -- */

  /**
   * The message as it stands in the composer, or null when there is nothing to send.
   * @private
   * @returns {ComposerSendDetail|null}
   */
  _message() {
    const text = this._input.value.trim();
    const files = this.getFiles();
    if (!text && !files.length && !this._sendable) return null;
    const trigger = this._mentionSource?.trigger ?? '@';
    return {
      text,
      files,
      attachments: this.getAttachments(),
      mentions: mentionsInText(text, this._mentions, trigger).map((item) => ({ ...item })),
      context: this.getContext()
    };
  }

  /** @private @returns {void} @fires Composer#send @fires Composer#queue */
  _send() {
    // A recording is finished with Record or thrown away with Esc before anything is sent, and a
    // finished one is attached first.
    if (this._disabled || this._recording || this._clip) return;
    if (this._busy && !this.options.queue) return;
    const detail = this._message();
    if (!detail) return;
    if (this._files.some((entry) => entry.status === 'error')) {
      this._refuseFailed();
      return;
    }
    if (this._isHeldBack()) {
      this._wait();
      return;
    }
    if (this._busy) {
      this._enqueue();
      return;
    }
    const event = this.emit('send', detail, { honorDomCancellation: true });
    if (event.defaultPrevented || this._destroyed) return;
    this.clear();
  }

  /**
   * Whether the message in the box has to wait: for a file on its way, for the hold to end, or for
   * a run to end that nothing can queue behind. A hold does not keep a message from being queued.
   * @private
   * @returns {boolean}
   */
  _isHeldBack() {
    if (this._files.some(isPending)) return true;
    return this._busy ? !this.options.queue : this._held;
  }

  /** Keeps the message in the box until nothing holds it, and says so once. @private @returns {void} */
  _wait() {
    if (this._waiting) return;
    this._waiting = true;
    this._refused = '';
    this._recordFailed = false;
    this._syncSend();
    this._syncHint();
    this._announce(this._quietHint(), true);
  }

  /**
   * Stops the message in the box from going by itself: it has changed, or the reader asked.
   * @private
   * @param {boolean} [spoken=false] Whether the status says so, for a reader who changed nothing.
   * @returns {void}
   */
  _takeBack(spoken = false) {
    if (!this._waiting) return;
    this._waiting = false;
    this._syncSend();
    this._syncHint();
    this._announce(spoken ? this.msg('composer.notSent') : '', spoken);
  }

  /** Says which files keep the message from going. It no longer waits for them. @private @returns {void} */
  _refuseFailed() {
    this._takeBack();
    const failed = this._files.filter((entry) => entry.status === 'error').map((entry) => entry.file);
    this._showRefused(this.msg('composer.failed', this._fileNames(failed)));
  }

  /**
   * Sends what had to wait, once nothing holds it: first the queued message an end of busy owed,
   * then the message in the box. That one joins the queue behind any that are still in it.
   * @private
   * @returns {void}
   * @fires Composer#send
   * @fires Composer#queue
   * @fires Composer#dequeue
   */
  _resume() {
    let behind = false;
    if (this._sendOwed && !this._busy && !this._held && !this._disabled) {
      this._sendOwed = false;
      this._sendNextQueued();
      behind = this._queue.length > 0;
    }
    // A `send` listener may get here while a queued message is going; what is left goes after it.
    if (!this._waiting || this._sendingQueued || this._destroyed || this._disabled || this._isHeldBack()) return;
    this._takeBack();
    if (behind && !this._busy) this._enqueue();
    else this._send();
  }

  /** @private @returns {void} @fires Composer#stop */
  _stop() {
    if (!this._busy || !this._stoppable) return;
    this.emit('stop', {});
  }

  /**
   * The Send button's glyph, text, name and readiness. With `sendLabel` the text is visible and is
   * the name; without it the button is a glyph named by `aria-label` alone. While the message waits
   * the glyph is a spinner.
   * @private
   * @returns {void}
   */
  _syncSend() {
    const button = /** @type {HTMLButtonElement} */ (this.refs.send);
    const busy = this._busy && this._stoppable;
    const waiting = this._waiting && !busy;
    const mode = busy ? 'stop' : 'send';
    const drawn = `${mode}\n${this._submitKey}\n${this._sendLabel}\n${waiting}`;
    if (drawn !== this._sendDrawn) {
      this._sendDrawn = drawn;
      const chord = this._submitKey === 'mod+enter' ? 'Mod+Enter' : 'Enter';
      const apple = isApplePlatform();
      const name = busy ? this.msg('composer.stop') : (this._sendLabel || this.msg('composer.send'));
      const keys = busy ? 'Escape' : (chord === 'Enter' ? 'Enter' : `${apple ? 'Meta' : 'Control'}+Enter`);
      const shown = keyLabels(busy ? 'Escape' : chord, { apple }).join(apple ? '' : '+');
      button.dataset.mode = mode;
      const glyph = waiting ? spinner({ size: 'sm', kind: 'current' }) : icon(busy ? 'square' : 'arrow-up', { size: ICON_SIZE.control });
      if (waiting) button.setAttribute('aria-busy', 'true');
      else button.removeAttribute('aria-busy');
      if (this._sendLabel) button.replaceChildren(glyph, h('span', { class: 'zx-composer__send-label' }, name));
      else button.replaceChildren(glyph);
      button.setAttribute('aria-label', name);
      button.setAttribute('aria-keyshortcuts', keys);
      button.title = `${name} (${shown})`;
    }
    // Never disabled while the composer is live: a disabled button drops the focus it holds.
    const empty = !this._input.value.trim() && !this._files.length && !this._sendable;
    const idle = empty || waiting || Boolean(this._recording || this._clip) || (this._busy && !this.options.queue);
    button.setAttribute('aria-disabled', String(!busy && idle));
  }

  /**
   * The quiet text beside Send: the files that were not attached or failed, else why the queue
   * refused, else that the microphone is not available, else that the message waits and why, else
   * the application's.
   * @private
   * @returns {void}
   */
  _syncHint() {
    const hint = /** @type {HTMLElement} */ (this.refs.hint);
    hint.textContent = this._refused || (this._queueRefused
      ? this.msg('composer.queueFull', this._queueLimit)
      : (this._recordFailed ? this.msg('composer.recordFailed') : this._quietHint()));
    hint.toggleAttribute('data-refused', Boolean(this._refused));
    hint.hidden = !hint.textContent;
  }

  /** That the message waits, the hold's own hint, or the application's. @private @returns {string} */
  _quietHint() {
    const parts = [this._waiting ? this.msg('composer.waiting') : '', this._held ? this._heldHint : ''];
    return parts.filter(Boolean).join(' · ') || this._hint;
  }

  /**
   * Says which files were not attached in place of the hint, and aloud; an empty text takes it back.
   * @private
   * @param {string} text
   * @returns {void}
   */
  _showRefused(text) {
    if (!text && !this._refused) return;
    this._refused = text;
    this._syncHint();
    if (text) this._announce(text, true);
  }

  /** Disabled state on the text and the buttons. @private @returns {void} */
  _syncState() {
    const disabled = this._disabled;
    this._input.disabled = disabled;
    // A data attribute, for the styles alone: the controls the application placed in the bar stay
    // operable, so the root must not tell assistive technology that everything in it is off.
    if (disabled) this.el.setAttribute('data-disabled', 'true');
    else this.el.removeAttribute('data-disabled');
    // The application's controls are its own to turn off.
    for (const button of this.el.querySelectorAll('.zx-composer__frame button:not(.zx-composer__controls *)')) {
      /** @type {HTMLButtonElement} */ (button).disabled = disabled;
    }
    this._renderTools();
    this._renderFiles();
    this._renderContext();
  }

  /**
   * The accessible name for a `label` option: the text given, or the `composer.label` message.
   * @private
   * @param {string|null|undefined} label
   * @returns {string}
   */
  _labelText(label) {
    return String(label ?? this.msg('composer.label'));
  }

  /* ----------------------------------------------------------------- tools -- */

  /**
   * Draws the extra tools, and puts the focus back on the tool that held it.
   * @private
   * @returns {void}
   */
  _renderTools() {
    const box = /** @type {HTMLElement} */ (this.refs.tools);
    const active = /** @type {HTMLElement|null} */ (box.ownerDocument.activeElement);
    const focused = active && box.contains(active) ? active.dataset.tool ?? null : null;
    box.hidden = this._tools.length === 0;
    box.replaceChildren(...this._tools.map((tool) => {
      const button = iconButton(tool.icon, tool.label, 'tool');
      button.dataset.tool = tool.id;
      if (typeof tool.pressed === 'boolean') button.setAttribute('aria-pressed', String(tool.pressed));
      if (typeof tool.expanded === 'boolean') button.setAttribute('aria-expanded', String(tool.expanded));
      if (tool.controls) button.setAttribute('aria-controls', String(tool.controls));
      button.disabled = this._disabled || Boolean(tool.disabled);
      return button;
    }));
    if (focused === null) return;
    const next = this._toolButton(focused);
    if (next && !next.disabled) next.focus();
    else if (!this._input.disabled) this._input.focus();
  }

  /**
   * @private
   * @param {string} id
   * @returns {HTMLButtonElement|null}
   */
  _toolButton(id) {
    const buttons = /** @type {HTMLButtonElement[]} */ (Array.from(this.refs.tools.children));
    return buttons.find((button) => button.dataset.tool === id) ?? null;
  }

  /**
   * @private
   * @param {MouseEvent} event
   * @returns {void}
   * @fires Composer#tool
   */
  _onToolClick(event) {
    const button = /** @type {HTMLButtonElement|null} */ (/** @type {Element|null} */ (event.target)?.closest?.('[data-tool]'));
    if (!button || button.disabled || this._disabled) return;
    const tool = this._tools.find((entry) => entry.id === button.dataset.tool);
    if (!tool) return;
    this.emit('tool', { id: tool.id, tool: { ...tool } });
  }

  /* -------------------------------------------------------------- mentions -- */

  /**
   * Opens, filters or closes the suggestions from the word the caret is in.
   * @private
   * @returns {void}
   */
  _updateMentions() {
    const source = this._mentionSource;
    const input = this._input;
    if (!source || this._disabled || input.selectionStart !== input.selectionEnd) {
      this._closeMentions();
      return;
    }
    const caret = input.selectionStart ?? input.value.length;
    const found = mentionQuery(input.value, caret, source.trigger);
    if (!found) {
      this._closeMentions();
      return;
    }
    this._mentionSequence += 1;
    const sequence = this._mentionSequence;
    /** @param {unknown} items */
    const apply = (items) => {
      if (sequence !== this._mentionSequence || this._destroyed) return;
      this._showMentions(found, caret, Array.isArray(items) ? items.filter(isMentionItem) : []);
    };
    if (typeof source.items !== 'function') {
      apply(filterMentions(source.items, found.query));
      return;
    }
    let result;
    try {
      result = source.items(found.query);
    } catch {
      apply([]);
      return;
    }
    if (result && typeof (/** @type {Promise<unknown>} */ (result)).then === 'function') {
      /** @type {Promise<MentionItem[]>} */ (result).then(apply, () => apply([]));
    } else {
      apply(result);
    }
  }

  /**
   * Draws the matches and, below them, the actions. Actions alone are not highlighted: what was typed
   * may be no mention at all, and Enter has to go on sending it.
   * @private
   * @param {{start: number, query: string}} found Where the trigger is, and what follows it.
   * @param {number} end Caret offset.
   * @param {MentionItem[]} items
   * @returns {void}
   */
  _showMentions({ start, query }, end, items) {
    const actions = this._mentionSource?.actions ?? [];
    /** @type {SuggestionRow[]} */
    const rows = [
      ...items.map((item) => ({ id: `item ${item.id}`, item, action: null })),
      ...actions.map((action) => ({ id: `action ${action.id}`, item: null, action }))
    ];
    if (!rows.length) {
      this._closeMentions();
      return;
    }
    const list = /** @type {HTMLElement} */ (this.refs.list);
    // Opened again while leaving: the exit reverses from where it got to.
    if (!this._position) this._releaseSuggestions();
    const highlighted = this._mention?.rows[this._mention.index]?.id;
    const kept = rows.findIndex((row) => row.id === highlighted);
    const index = kept >= 0 ? kept : (items.length ? 0 : -1);
    this._mention = { start, end, query, rows, index };
    const options = rows.map((row, at) => this._suggestion(row, at));
    // With actions the matches scroll on their own above them, so the actions stay in view.
    list.replaceChildren(...(actions.length ? [
      items.length ? h('div', { class: 'zx-composer__matches' }, ...options.slice(0, items.length)) : null,
      h('div', { class: 'zx-composer__actions' }, ...options.slice(items.length))
    ].filter((node) => node !== null) : options));
    if (!this._position) {
      list.hidden = false;
      this._position = position(/** @type {HTMLElement} */ (this.refs.frame), list, {
        placement: 'top-start', offset: 6, flip: true
      });
    } else {
      this._position?.update();
    }
    this._input.setAttribute('aria-autocomplete', 'list');
    this._input.setAttribute('aria-controls', list.id);
    if (index < 0) this._input.removeAttribute('aria-activedescendant');
    else this._highlight(index);
    this._announce(rows.length === 1 ? this.msg('composer.match') : this.msg('composer.matches', rows.length));
  }

  /**
   * One row of the suggestions: something to mention, or an action.
   * @private
   * @param {SuggestionRow} row
   * @param {number} index
   * @returns {HTMLElement}
   */
  _suggestion({ item, action }, index) {
    const { label, description, icon: glyph } = /** @type {MentionItem|MentionAction} */ (item ?? action);
    const face = item ? this._mentionFace(item) : null;
    const word = face?.getActivityWord() ?? null;
    return h('div', {
      class: 'zx-composer__option', role: 'option', id: `${this.refs.list.id}-${index}`,
      ariaSelected: 'false', dataset: { index: String(index) },
      // An agent's activity is in its face and dot; the name says it too, after the label.
      ariaLabel: word ? [String(label), word, description ? String(description) : null].filter(Boolean).join(', ') : null
    },
    face ? face.toElement() : glyph ? icon(glyph, { size: ICON_SIZE.control }) : null,
    h('span', { class: 'zx-composer__option-text' },
      h('span', { class: 'zx-composer__option-label' }, String(label)),
      description ? h('span', { class: 'zx-composer__option-description' }, String(description)) : null));
  }

  /**
   * @private
   * @param {number} index
   * @returns {void}
   */
  _highlight(index) {
    const mention = this._mention;
    if (!mention || !mention.rows[index]) return;
    mention.index = index;
    const options = /** @type {HTMLElement[]} */ (Array.from(this.refs.list.querySelectorAll('[role="option"]')));
    options.forEach((option, at) => option.setAttribute('aria-selected', String(at === index)));
    this._input.setAttribute('aria-activedescendant', options[index].id);
    options[index].scrollIntoView?.({ block: 'nearest' });
  }

  /**
   * The AgentAvatar an agent mention draws, kept per item id and rebuilt only when the item changes.
   * @private
   * @param {MentionItem} item
   * @returns {AgentAvatar|null}
   */
  _mentionFace(item) {
    const options = agentAvatarOptions(item.agent || null, { size: 'sm', label: null, animate: false },
      { fallback: { name: String(item.label) }, carry: AGENT_ITEM_KEYS });
    if (!options) return null;
    const key = String(item.id);
    const signature = JSON.stringify(options);
    let entry = this._mentionFaces.get(key);
    if (!entry || entry.signature !== signature) {
      entry?.avatar.destroy();
      entry = { signature, avatar: new AgentAvatar(null, options) };
      this._mentionFaces.set(key, entry);
    }
    return entry.avatar;
  }

  /**
   * Closes the suggestions. The text, the keys and assistive technology see them closed at once;
   * the list keeps its options and its place until its exit is over.
   * @private
   * @returns {void}
   */
  _closeMentions() {
    this._mentionSequence += 1;
    if (!this._mention && !this._position) return;
    this._mention = null;
    this._leaving = this._position;
    this._position = null;
    this._leaving?.hide();
    this._cancelRelease?.();
    this._cancelRelease = afterMotion(/** @type {HTMLElement} */ (this.refs.list), () => this._releaseSuggestions());
    this._input.removeAttribute('aria-autocomplete');
    this._input.removeAttribute('aria-controls');
    this._input.removeAttribute('aria-activedescendant');
    this._announce('');
  }

  /**
   * Empties and hides suggestions that have left, and restores what positioning changed on them.
   * @private
   * @returns {void}
   */
  _releaseSuggestions() {
    this._cancelRelease?.();
    this._cancelRelease = null;
    const leaving = this._leaving;
    this._leaving = null;
    if (!leaving) return;
    leaving.destroy();
    const list = /** @type {HTMLElement} */ (this.refs.list);
    list.hidden = true;
    list.replaceChildren();
  }

  /**
   * Picks a row: writes the mention where it was typed, or takes what was typed away and reports the
   * action, with the caret where the mention was.
   * @private
   * @param {number} index
   * @returns {void}
   * @fires Composer#mention
   * @fires Composer#mentionaction
   */
  _pickMention(index) {
    const mention = this._mention;
    const row = mention?.rows[index];
    if (!mention || !row) return;
    if (row.item) {
      this._writeMention(row.item, mention.start, mention.end);
      return;
    }
    const input = this._input;
    const action = /** @type {MentionAction} */ (row.action);
    input.setRangeText('', mention.start, mention.end, 'end');
    this._closeMentions();
    this._afterTextChange();
    this.emit('mentionaction', { id: action.id, query: mention.query, action: { ...action } });
    this.emit('input', { text: input.value });
  }

  /**
   * Writes `@<label> ` over a stretch of the text and records the item.
   * @private
   * @param {MentionItem} item
   * @param {number} start
   * @param {number} end
   * @returns {void}
   * @fires Composer#mention
   */
  _writeMention(item, start, end) {
    const input = this._input;
    const trigger = this._mentionSource?.trigger ?? '@';
    const before = input.value.slice(0, start);
    // A mention opens a word: right after a letter it would mention nobody.
    const text = `${before && !/\s$/.test(before) ? ' ' : ''}${trigger}${item.label} `;
    const rest = input.value.slice(end).replace(/^ /, '');
    input.value = `${before}${text}${rest}`;
    const caret = start + text.length;
    input.setSelectionRange(caret, caret);
    this._closeMentions();
    this._mentions = [...this._mentions.filter((entry) => String(entry.id) !== String(item.id)), item];
    this._afterTextChange();
    this.emit('mention', { item: { ...item } });
    this.emit('input', { text: input.value });
  }

  /**
   * Sets the polite status, once per change.
   * @private
   * @param {string} text
   * @param {boolean} [again=false] Whether the same text is news again: a no-break space then tells
   * it apart from the last time, because a live region says nothing about a text that did not change.
   * @returns {void}
   */
  _announce(text, again = false) {
    const spoken = again && text === this._announced ? `${text}\u00A0` : text;
    if (spoken === this._announced) return;
    this._announced = spoken;
    this.refs.status.textContent = spoken;
  }

  /* ----------------------------------------------------------------- queue -- */

  /**
   * Holds the message back until the agent is no longer busy, or refuses it at the limit: the
   * message then stays where it was written.
   * @private
   * @returns {void}
   * @fires Composer#queue
   */
  _enqueue() {
    const message = this._message();
    if (!message) return;
    const { queue, item } = addToQueue(this._queue, { id: uid('zx-composer-queued'), ...message }, this._queueLimit);
    if (!item) {
      this._queueRefused = true;
      this._refused = '';
      this._syncHint();
      this._announce(this.msg('composer.queueFull', this._queueLimit), true);
      return;
    }
    this._queue = queue;
    this.clear();
    this._renderQueue();
    this._announce(this.msg('composer.queued'), true);
    this.emit('queue', { item: copyQueued(item), items: this.getQueue() });
  }

  /**
   * Sends the first queued message for an end of busy. A `send` listener that ends busy again,
   * before it returns, does not send from inside this one: the next message goes when it is done.
   * @private
   * @returns {void}
   */
  _sendNextQueued() {
    if (this._sendingQueued) {
      this._busyEndedAgain = true;
      return;
    }
    this._sendingQueued = true;
    do {
      this._busyEndedAgain = false;
      this._sendQueued();
    } while (this._busyEndedAgain);
    this._sendingQueued = false;
  }

  /**
   * Sends the first queued message, unless it must wait. What is being written stays: it is not the
   * message that goes. A prevented `send` was not sent, so the message stays first in line.
   * @private
   * @returns {void}
   * @fires Composer#send
   * @fires Composer#dequeue
   */
  _sendQueued() {
    if (this._busy || this._destroyed) return;
    if (this._disabled || this._held) {
      this._sendOwed = true;
      return;
    }
    const { queue, item } = takeNext(this._queue);
    if (!item) return;
    this._queue = queue;
    const { id, ...message } = copyQueued(item);
    const event = this.emit('send', { ...message, queued: true }, { honorDomCancellation: true });
    if (this._destroyed) return;
    if (event.defaultPrevented) this._queue = [item, ...this._queue];
    this._renderQueue();
    if (!event.defaultPrevented) this._emitDequeue(item, 'sent');
  }

  /**
   * @private
   * @param {QueuedMessage} item
   * @param {ComposerDequeueDetail['reason']} reason
   * @returns {void}
   * @fires Composer#dequeue
   */
  _emitDequeue(item, reason) {
    this.emit('dequeue', { item: copyQueued(item), items: this.getQueue(), reason });
  }

  /**
   * Takes a queued message back into the composer, asking first when that would replace what is
   * being written. The message may have been sent while the question was open; nothing happens then.
   * @private
   * @param {string} id
   * @returns {Promise<void>}
   * @fires Composer#dequeue
   * @fires Composer#input
   */
  async _editQueued(id) {
    if (this._input.value.trim() || this._files.length) {
      if (this._confirm) return;
      const doc = this.el.ownerDocument;
      const before = new Set(doc.querySelectorAll('dialog'));
      let replace = false;
      try {
        const answer = Dialog.confirm({
          title: this.msg('composer.queueReplaceTitle'),
          message: this.msg('composer.queueReplaceMessage'),
          okLabel: this.msg('composer.queueReplaceConfirm'),
          danger: true
        });
        // The question is created and opened synchronously; keep it so destroy() can close it.
        const opened = [...doc.querySelectorAll('dialog')].find((element) => !before.has(element));
        this._confirm = opened ? /** @type {Dialog|null} */ (Dialog.from(opened)) : null;
        replace = await answer;
      } finally {
        this._confirm = null;
      }
      if (!replace || this._destroyed) return;
    }
    const { queue, item } = removeFromQueue(this._queue, id);
    if (!item) return;
    this._queue = queue;
    this._setFiles(item.attachments.map((attachment) => fileEntry(attachment.id, attachment.file, attachment)));
    this._showRefused('');
    this.setValue(item.text);
    this._mentions = item.mentions.map((mention) => ({ ...mention }));
    this._renderQueue();
    this._input.focus();
    this._emitDequeue(item, 'edited');
    this.emit('input', { text: this._input.value });
  }

  /**
   * @private
   * @param {MouseEvent} event
   * @returns {void}
   */
  _onQueueClick(event) {
    const button = /** @type {HTMLElement|null} */ (/** @type {Element|null} */ (event.target)?.closest?.('[data-queue-action]'));
    const row = /** @type {HTMLElement|null} */ (button?.closest('[data-queued]') ?? null);
    if (!button || !row || this._disabled) return;
    if (button.dataset.queueAction === 'edit') this._editQueued(String(row.dataset.queued));
    else this.removeQueued(String(row.dataset.queued));
  }

  /**
   * Delete on a focused row removes it. The arrow keys inside a row belong to its toolbar.
   * @private
   * @param {KeyboardEvent} event
   * @returns {void}
   */
  _onQueueKeydown(event) {
    if (event.key !== 'Delete' || event.shiftKey || event.altKey || event.metaKey || event.ctrlKey || this._disabled) return;
    const row = /** @type {HTMLElement|null} */ (/** @type {Element|null} */ (event.target)?.closest?.('[data-queued]'));
    if (!row) return;
    event.preventDefault();
    this.removeQueued(String(row.dataset.queued));
  }

  /**
   * Draws the queue, and keeps the focus in it: on the same button of the same row, on the row now
   * in that place when the row has gone, and in the text when no row is left.
   * @private
   * @returns {void}
   */
  _renderQueue() {
    if (!this.options.queue) return;
    const list = /** @type {HTMLElement} */ (this.refs.queueList);
    const active = /** @type {HTMLElement|null} */ (list.ownerDocument.activeElement);
    const focused = active && list.contains(active) ? active : null;
    const focusedRow = /** @type {HTMLElement|null} */ (focused?.closest('[data-queued]') ?? null);
    const place = focusedRow ? Array.from(list.children).indexOf(focusedRow) : -1;

    this._releaseQueueRoving();
    /** @type {HTMLElement} */ (this.refs.queue).hidden = this._queue.length === 0;
    this.refs.queueLabel.textContent = this.msg('composer.queue', this._queue.length);
    list.replaceChildren(...this._queue.map((item) => this._queueRow(item)));
    this._queueRoving = /** @type {HTMLElement[]} */ (Array.from(list.querySelectorAll('[role="toolbar"]')))
      .map((toolbar) => rovingTabindex(toolbar, '[data-queue-action]', { orientation: 'horizontal' }));

    if (this._queueRefused && !isQueueFull(this._queue, this._queueLimit)) {
      this._queueRefused = false;
      this._syncHint();
    }
    if (!focused || !focusedRow) return;
    const rows = /** @type {HTMLElement[]} */ (Array.from(list.children));
    const row = rows.find((entry) => entry.dataset.queued === focusedRow.dataset.queued)
      ?? rows[Math.min(place, rows.length - 1)];
    const next = /** @type {HTMLElement|null} */ (row?.querySelector(`[data-queue-action="${focused.dataset.queueAction}"]`) ?? null);
    if (next) next.focus();
    else this._input.focus();
  }

  /**
   * One queued message on one line: its text, or the names of its files when it has none, and a
   * toolbar named by that line.
   * @private
   * @param {QueuedMessage} item
   * @returns {HTMLElement}
   */
  _queueRow(item) {
    const textId = uid('zx-composer-queued-text');
    const count = item.files.length;
    return h('li', { class: 'zx-composer__queued', dataset: { queued: item.id } },
      h('span', { class: 'zx-composer__queued-text', id: textId },
        item.text || item.files.map((file) => file.name).join(', ') || this.msg('composer.queueEmpty')),
      item.text && count
        ? h('span', { class: 'zx-composer__queued-meta' },
          count === 1 ? this.msg('composer.queueFile') : this.msg('composer.queueFiles', count))
        : null,
      h('div', { class: 'zx-composer__queued-actions', role: 'toolbar', 'aria-labelledby': textId },
        this._queueButton('edit', this.msg('composer.queueEdit')),
        this._queueButton('remove', this.msg('composer.queueRemove'))));
  }

  /**
   * @private
   * @param {'edit'|'remove'} action
   * @param {string} label
   * @returns {HTMLElement}
   */
  _queueButton(action, label) {
    return h('button', {
      type: 'button',
      class: 'zx-icon-btn zx-composer__queued-action',
      disabled: this._disabled,
      dataset: { queueAction: action }
    }, label);
  }

  /** @private @returns {void} */
  _releaseQueueRoving() {
    for (const roving of this._queueRoving) roving.destroy();
    this._queueRoving = [];
  }

  /* -------------------------------------------------------------- commands -- */

  /**
   * Opens the commands in a launcher, created on first use.
   * @private
   * @returns {void}
   * @fires Composer#command
   */
  _openCommands() {
    if (!this._commands || this._disabled || this._destroyed) return;
    this._closeMentions();
    // A list to pick from, with nothing to lose: a press outside it closes it.
    this._launcher ??= new Launcher(null, {
      items: orderedCommands(this._commands),
      shortcut: false,
      lightDismiss: true,
      scope: this.el,
      label: this.msg('composer.commands'),
      placeholder: this.msg('composer.commandsPlaceholder'),
      onselect: (event) => {
        const item = event.detail.item;
        this.emit('command', { item: item[COMMAND_SOURCE] ?? item });
      }
    });
    this._launcher.open();
  }

  /* ----------------------------------------------------------------- files -- */

  /**
   * @private
   * @param {File[]} files
   * @param {boolean} fromPicker Whether the files came through the file input, which applied
   * `accept` already.
   * @param {boolean} [voice=false] Whether the file is a voice message the composer recorded, which
   * neither `attachments` nor `accept` holds back.
   * @returns {void}
   * @fires Composer#attach
   */
  _addFiles(files, fromPicker, voice = false) {
    if ((!this.options.attachments && !voice) || this._disabled) return;
    const limit = Number(this.options.maxFiles) || 0;
    const room = Math.max(0, limit - this._files.length);
    const given = files.filter((file) => file && typeof file === 'object');
    const { accept, maxFileSize } = this.options;
    const accepted = given.filter((file) => fromPicker || voice || acceptsFile(file, accept));
    const wrongType = given.filter((file) => !accepted.includes(file));
    const tooLarge = accepted.filter((file) => isTooLarge(file, maxFileSize));
    // A file that is too large takes no place from one that is not.
    const fitting = accepted.filter((file) => !tooLarge.includes(file));
    const taken = fitting.slice(0, room);
    const tooMany = fitting.slice(room);
    const refused = [
      wrongType.length ? this.msg('composer.refusedType', this._fileNames(wrongType)) : '',
      tooLarge.length ? this.msg('composer.refusedSize', formatFileSize(maxFileSize, { standard: 'si' }), this._fileNames(tooLarge)) : '',
      tooMany.length ? this.msg('composer.refusedLimit', limit, this._fileNames(tooMany)) : ''
    ].filter(Boolean).join(' · ');
    if (taken.length) {
      const entries = taken.map((file) => fileEntry(uid('zx-composer-file'), file));
      // The listener starts the uploads, so `setFile()` has to know the files before they are in.
      const outer = this._incoming;
      this._incoming = [...outer, ...entries];
      const event = this.emit('attach', { files: [...taken], attachments: entries.map(attachmentOf) });
      if (this._destroyed) return;
      const kept = entries.filter((entry) => this._incoming.includes(entry));
      this._incoming = outer;
      if (!event.defaultPrevented && kept.length) {
        this._takeBack();
        this._setFiles([...this._files, ...kept]);
        this._syncSend();
      }
    }
    this._showRefused(refused);
  }

  /**
   * Names a few files, or counts many.
   * @private
   * @param {File[]} files
   * @returns {string}
   */
  _fileNames(files) {
    const names = files.map(fileName).filter(Boolean);
    if (files.length <= NAMED_FILES && names.length === files.length) return names.join(', ');
    return files.length === 1 ? this.msg('composer.queueFile') : this.msg('composer.queueFiles', files.length);
  }

  /**
   * @private
   * @param {ClipboardEvent} event
   * @returns {void}
   */
  _onPaste(event) {
    const files = Array.from(event.clipboardData?.files ?? []);
    if (!files.length || !this.options.attachments || this._disabled) return;
    // A copied file also carries its name as text; a copied selection that includes an image
    // keeps its text.
    if (!Array.from(event.clipboardData?.types ?? []).includes('text/plain')) event.preventDefault();
    this._addFiles(files, false);
  }

  /**
   * @private
   * @param {DragEvent} event
   * @returns {void}
   */
  _onDrag(event) {
    if (this._disabled || !Array.from(event.dataTransfer?.types ?? []).includes('Files')) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
    this._setDropping(true);
  }

  /**
   * @private
   * @param {DragEvent} event
   * @returns {void}
   */
  _onDrop(event) {
    this._setDropping(false);
    const files = Array.from(event.dataTransfer?.files ?? []);
    if (this._disabled || !files.length) return;
    event.preventDefault();
    this._addFiles(files, false);
    this._input.focus();
  }

  /**
   * @private
   * @param {boolean} dropping
   * @returns {void}
   */
  _setDropping(dropping) {
    if (dropping) this.el.setAttribute('data-state', 'dropping');
    else if (this.el.getAttribute('data-state') === 'dropping') this.el.removeAttribute('data-state');
  }

  /* -------------------------------------------------------------- controls -- */

  /**
   * Puts the application's controls in their place at the end of the bar, the nodes alone.
   * @private
   * @param {unknown} nodes
   * @returns {void}
   */
  _placeControls(nodes) {
    const box = /** @type {HTMLElement} */ (this.refs.controls);
    const list = [...new Set(Array.isArray(nodes) ? nodes : [])].filter((node) => typeof Node === 'function' && node instanceof Node);
    this._controls = list.map((node) => ({ node, order: 0 }));
    box.replaceChildren(...list);
    box.hidden = list.length === 0;
  }

  /* ----------------------------------------------------------------- voice -- */

  /**
   * Record starts a voice message; pressed again it stops it, or gives it up while the microphone
   * is still being asked for.
   * @private
   * @returns {void}
   */
  _onRecordClick() {
    // A press while the last clip is still being handed over waits for it.
    if (this._disabled || this._clip) return;
    const recording = this._recording;
    if (!recording) this._startRecording();
    else if (recording.recorder) this._finishRecording();
    else this._discardRecording();
  }

  /**
   * Asks for the microphone and starts the recorder. The button is pressed at once; a recording
   * given up while the question is open releases the microphone as soon as it answers.
   * @private
   * @returns {Promise<void>}
   * @fires Composer#record
   */
  async _startRecording() {
    /** @type {NonNullable<Composer['_recording']>} */
    const session = { stream: null, recorder: null, chunks: [], started: 0, timer: 0 };
    this._recording = session;
    this._takeBack();
    this._showRefused('');
    if (this._recordFailed) {
      this._recordFailed = false;
      this._syncHint();
    }
    this._syncRecord();
    this._syncSend();
    /** @type {MediaStream} */
    let stream;
    /** @type {MediaRecorder} */
    let recorder;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (error) {
      if (this._recording === session) this._recordingFailed(error);
      return;
    }
    if (this._recording !== session || this._destroyed) {
      stopTracks(stream);
      return;
    }
    try {
      recorder = new MediaRecorder(stream);
      this.listen(recorder, 'dataavailable', (event) => {
        const data = /** @type {BlobEvent} */ (event).data;
        if (data?.size) session.chunks.push(data);
      });
      // The recorder ends when Record is pressed again — and on its own, when the microphone goes
      // away. Either way its `stop` is where the clip is complete.
      this.listen(recorder, 'stop', () => this._recorderStopped(session), { once: true });
      this.listen(recorder, 'error', (event) => this._recorderFailed(session, /** @type {any} */ (event).error ?? event));
      recorder.start();
    } catch (error) {
      stopTracks(stream);
      this._recordingFailed(error);
      return;
    }
    session.stream = stream;
    session.recorder = recorder;
    session.started = Date.now();
    session.timer = window.setInterval(() => this._syncTimer(), RECORDING_TICK);
    this._syncRecord();
    this._announce(this.msg('composer.recording'));
    this.emit('record', { state: 'started' });
  }

  /**
   * Stops the recorder and releases the microphone. The clip is attached once the recorder has
   * handed over the last of it (`_recorderStopped()`); until then nothing is sent.
   * @private
   * @returns {void}
   */
  _finishRecording() {
    const session = this._recording;
    const recorder = session?.recorder;
    if (!session || !recorder) return;
    this._recording = null;
    this._clip = session;
    window.clearInterval(session.timer);
    session.duration = Math.max(0, (Date.now() - session.started) / 1000);
    // The recorder hands over what it holds before it stops, so the microphone goes at once; a
    // composer destroyed before that attaches nothing.
    if (recorder.state !== 'inactive') recorder.stop();
    stopTracks(session.stream);
    this._syncRecord();
    this._syncSend();
  }

  /**
   * The recorder has stopped and the clip is complete: it is attached, unless a `record` listener
   * prevents it. A recorder that stopped on its own — the microphone went away — is finished the
   * same way with what it recorded, or reported as failed when that is nothing. A recording that
   * was discarded stops here too, and is ignored.
   * @private
   * @param {NonNullable<Composer['_recording']>} session The recording the recorder belongs to.
   * @returns {void}
   * @fires Composer#record
   * @fires Composer#attach
   */
  _recorderStopped(session) {
    if (this._destroyed) return;
    if (this._recording === session) {
      this._recording = null;
      window.clearInterval(session.timer);
      session.duration = Math.max(0, (Date.now() - session.started) / 1000);
      stopTracks(session.stream);
      if (!session.chunks.length) {
        this._recordingFailed(new DOMException('The recording ended without a clip', 'InvalidStateError'));
        return;
      }
    } else if (this._clip !== session) return;
    this._clip = null;
    const recorder = /** @type {MediaRecorder} */ (session.recorder);
    const { type, extension } = recordingType(recorder.mimeType || session.chunks[0]?.type);
    this._recordings += 1;
    const name = `${this.msg('composer.recordFile', this._recordings)}.${extension}`;
    const file = new File(session.chunks, name, { type });
    const event = this.emit('record', { state: 'stopped', file, duration: session.duration ?? 0 }, { honorDomCancellation: true });
    if (!this._destroyed && !event.defaultPrevented) {
      const before = this._files.length;
      this._addFiles([file], true, true);
      if (this._files.length > before) this._announce(this.msg('composer.recorded'));
    }
    if (this._destroyed) return;
    this._syncRecord();
    this._syncSend();
  }

  /**
   * The recorder reported an error: a running recording fails as a missing microphone does, and
   * one already stopped gives up its clip.
   * @private
   * @param {NonNullable<Composer['_recording']>} session The recording the recorder belongs to.
   * @param {unknown} error
   * @returns {void}
   * @fires Composer#record
   */
  _recorderFailed(session, error) {
    if (this._destroyed || (this._recording !== session && this._clip !== session)) return;
    window.clearInterval(session.timer);
    stopTracks(session.stream);
    if (this._clip === session) this._clip = null;
    this._recordingFailed(error);
  }

  /**
   * Throws the recording away and releases the microphone. Silent, as on destroy, it changes
   * nothing else and emits nothing.
   * @private
   * @param {{silent?: boolean}} [options]
   * @returns {void}
   * @fires Composer#record
   */
  _discardRecording({ silent = false } = {}) {
    const session = this._recording;
    if (!session) return;
    this._recording = null;
    window.clearInterval(session.timer);
    if (session.recorder && session.recorder.state !== 'inactive') {
      try { session.recorder.stop(); } catch { /* The recorder has already ended with its stream. */ }
    }
    stopTracks(session.stream);
    if (silent) return;
    this._syncRecord();
    this._syncSend();
    this._announce(this.msg('composer.recordDiscarded'));
    this.emit('record', { state: 'discarded' });
  }

  /**
   * The microphone was refused, is missing, or would not record: the button is released and the
   * hint says so until the next input or press.
   * @private
   * @param {unknown} error
   * @returns {void}
   * @fires Composer#record
   */
  _recordingFailed(error) {
    this._recording = null;
    this._recordFailed = true;
    this._syncHint();
    this._syncRecord();
    this._syncSend();
    this._announce(this.msg('composer.recordFailed'));
    this.emit('record', { state: 'failed', error });
  }

  /**
   * The Record button's state, glyph and readiness, and the elapsed time beside it. A full set of
   * attachments leaves no room for a clip; a button that loses its readiness with the focus on it
   * hands the focus to the text.
   * @private
   * @returns {void}
   */
  _syncRecord() {
    const button = /** @type {HTMLButtonElement|undefined} */ (this.refs.record);
    if (!button) return;
    const recording = this._recording;
    button.setAttribute('aria-pressed', String(Boolean(recording)));
    const glyph = recording ? 'square' : String(this.options.icons?.record || 'microphone');
    if (button.dataset.glyph !== glyph) {
      button.dataset.glyph = glyph;
      button.replaceChildren(icon(glyph, { size: ICON_SIZE.control }));
    }
    const full = this._files.length >= (Number(this.options.maxFiles) || 0);
    const disabled = this._disabled || (!recording && full);
    if (disabled && !button.disabled && button === button.ownerDocument.activeElement && !this._input.disabled) {
      this._input.focus();
    }
    button.disabled = disabled;
    const timer = /** @type {HTMLElement} */ (this.refs.timer);
    timer.hidden = !recording?.recorder;
    this._syncTimer();
  }

  /** Redraws the elapsed time of the recording. @private @returns {void} */
  _syncTimer() {
    const recording = this._recording;
    const text = /** @type {HTMLElement|undefined} */ (this.refs.timerText);
    if (!text || !recording?.recorder) return;
    const elapsed = formatElapsed((Date.now() - recording.started) / 1000);
    if (text.textContent !== elapsed) text.textContent = elapsed;
  }

  /* ----------------------------------------------------------------- chips -- */

  /**
   * @private
   * @param {ContextChip} chip
   * @returns {void}
   */
  _putContext(chip) {
    if (!chip || typeof chip !== 'object' || chip.id == null || chip.label == null) return;
    const entry = { ...chip, id: String(chip.id), label: String(chip.label) };
    const index = this._context.findIndex((item) => item.id === entry.id);
    if (index >= 0) this._context[index] = entry;
    else this._context.push(entry);
  }

  /**
   * Replaces the attached files, and lets go of those that leave.
   * @private
   * @param {FileEntry[]} files
   * @returns {void}
   */
  _setFiles(files) {
    for (const entry of this._files) if (!files.includes(entry)) releaseFile(entry);
    this._files = files;
    this._renderFiles();
  }

  /**
   * Draws the attached files. A chip that is there stays the same element, so it keeps its focus and
   * its picture; new ones go to the end, which is where files are added.
   * @private
   * @returns {void}
   */
  _renderFiles() {
    const list = /** @type {HTMLElement} */ (this.refs.files);
    list.hidden = this._files.length === 0;
    const chips = this._files.map((entry) => {
      entry.chip ??= this._chip({ kind: 'file', id: entry.id, label: fileName(entry.file), glyph: 'file', meta: '' });
      this._syncFile(entry);
      return entry.chip;
    });
    for (const chip of Array.from(list.children)) {
      if (!chips.includes(/** @type {HTMLElement} */ (chip))) chip.remove();
    }
    for (const chip of chips) if (chip.parentNode !== list) list.append(chip);
    this._syncRecord();
  }

  /**
   * The word a file's chip shows for its status: the application's, else FileItem's. Empty for a file
   * that is there.
   * @private
   * @param {FileEntry} entry
   * @returns {string}
   */
  _fileWord(entry) {
    const key = STATUS_KEYS[entry.status];
    return entry.statusLabel ?? (key ? this.msg(key) : '');
  }

  /**
   * Brings a file's chip in step with its state: the picture, spinner or glyph; the size, or the
   * status in a word with its percentage; Retry on a failure; and the line of progress.
   * @private
   * @param {FileEntry} entry
   * @returns {void}
   */
  _syncFile(entry) {
    const chip = entry.chip;
    if (!chip) return;
    const { file, status, progress } = entry;
    const name = fileName(file);
    const pending = isPending(entry);
    const measured = pending && progress !== null;
    if (status === 'ready') delete chip.dataset.status;
    else chip.dataset.status = status;

    // A picture is asked for once, and one that could not be drawn is not asked for again.
    if (this.options.thumbnails && !entry.thumbnail && !entry.url && /^image\//.test(file.type)) entry.url = URL.createObjectURL(file);
    const source = entry.thumbnail ?? entry.url ?? '';
    const shown = source && source !== entry.broken ? source : (pending && !measured ? 'spinner' : 'glyph');
    if (shown !== entry.shown) {
      entry.shown = shown;
      const visual = shown === 'glyph' ? icon('file', { size: ICON_SIZE.chip })
        : shown === 'spinner' ? spinner({ size: 'sm', kind: 'current' })
          : h('img', { class: 'zx-composer__thumb', src: shown, alt: '', draggable: 'false' });
      chip.firstElementChild?.replaceWith(visual);
    }

    const word = this._fileWord(entry);
    const size = Number.isFinite(file.size) ? formatFileSize(file.size, { decimals: 0, standard: 'si' }) : '';
    const text = word ? [word, measured ? formatPercent(progress / 100) : ''].filter(Boolean).join(' ') : size;
    const remove = /** @type {HTMLButtonElement} */ (chip.querySelector('[data-remove]'));
    let meta = chip.querySelector('.zx-composer__chip-meta');
    if (!text) meta?.remove();
    else {
      if (!meta) {
        meta = h('span', { class: 'zx-composer__chip-meta' });
        chip.querySelector('.zx-composer__chip-label')?.after(meta);
      }
      if (meta.textContent !== text) meta.textContent = text;
    }

    const retry = /** @type {HTMLButtonElement|null} */ (chip.querySelector('[data-retry]'));
    if (status === 'error' && entry.retry) {
      if (!retry) {
        remove.before(h('button', {
          type: 'button', class: 'zx-icon-btn zx-composer__remove', title: this.msg('composer.retry', name),
          ariaLabel: this.msg('composer.retry', name), disabled: this._disabled, dataset: { retry: entry.id }
        }, icon('reload', { size: ICON_SIZE.chip })));
      } else retry.disabled = this._disabled;
    } else if (retry) {
      if (retry === chip.ownerDocument.activeElement) remove.focus();
      retry.remove();
    }
    remove.disabled = this._disabled;

    let track = /** @type {HTMLElement|null} */ (chip.querySelector('[role="progressbar"]'));
    if (!measured) track?.remove();
    else {
      if (!track) {
        track = h('span', { class: 'zx-composer__chip-progress', role: 'progressbar', ariaValuemin: '0', ariaValuemax: '100' });
        chip.append(track);
      }
      track.setAttribute('aria-label', `${name}: ${word}`);
      track.setAttribute('aria-valuenow', String(Math.round(progress)));
      track.style.setProperty('--zx-composer-progress', String(progress / 100));
    }
  }

  /** @private @returns {void} */
  _renderContext() {
    const list = /** @type {HTMLElement} */ (this.refs.context);
    list.hidden = this._context.length === 0;
    list.replaceChildren(...this._context.map((chip) => this._chip({
      kind: 'context', id: chip.id, label: chip.label, glyph: chip.icon ?? null, meta: ''
    })));
  }

  /**
   * @private
   * @param {{kind: 'file'|'context', id: string, label: string, glyph: string|null, meta: string}} chip
   * @returns {HTMLElement}
   */
  _chip({ kind, id, label, glyph, meta }) {
    return h('li', { class: 'zx-composer__chip', dataset: { kind, id } },
      glyph ? icon(glyph, { size: ICON_SIZE.chip }) : null,
      h('span', { class: 'zx-composer__chip-label' }, label),
      meta ? h('span', { class: 'zx-composer__chip-meta' }, meta) : null,
      h('button', {
        type: 'button',
        class: 'zx-icon-btn zx-composer__remove',
        ariaLabel: this.msg('composer.remove', label),
        disabled: this._disabled,
        dataset: { remove: id, kind }
      }, icon('x', { size: ICON_SIZE.chip })));
  }

  /**
   * Removes the chip whose button was pressed, and keeps the focus in the list; or reports Retry on a
   * file that failed.
   * @private
   * @param {MouseEvent} event
   * @returns {void}
   * @fires Composer#remove
   * @fires Composer#retry
   */
  _onChipClick(event) {
    const retry = /** @type {HTMLElement|null} */ (/** @type {Element|null} */ (event.target)?.closest?.('[data-retry]'));
    const failed = retry && !this._disabled ? this._files.find((item) => item.id === retry.dataset.retry) : null;
    if (failed) this.emit('retry', { id: failed.id, file: failed.file, attachment: attachmentOf(failed) });
    const button = /** @type {HTMLElement|null} */ (/** @type {Element|null} */ (event.target)?.closest?.('[data-remove]'));
    if (!button || this._disabled) return;
    const id = String(button.dataset.remove);
    const kind = button.dataset.kind === 'context' ? 'context' : 'file';
    const list = /** @type {HTMLElement} */ (kind === 'file' ? this.refs.files : this.refs.context);
    const buttons = Array.from(list.querySelectorAll('[data-remove]'));
    const place = buttons.indexOf(button);
    /** @type {ComposerRemoveDetail} */
    let detail;
    if (kind === 'file') {
      const entry = this._files.find((item) => item.id === id);
      if (!entry) return;
      this._takeBack();
      this._setFiles(this._files.filter((item) => item !== entry));
      this._showRefused('');
      this._syncSend();
      detail = { kind, id, file: entry.file };
    } else {
      const chip = this._context.find((item) => item.id === id);
      if (!chip) return;
      this._takeBack();
      this.removeContext(id);
      detail = { kind, id, chip: { ...chip } };
    }
    const rest = /** @type {HTMLElement[]} */ (Array.from(list.querySelectorAll('[data-remove]')));
    (rest[Math.min(place, rest.length - 1)] ?? this._input).focus();
    this.emit('remove', /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (detail)));
  }
}

/**
 * An attached file as the composer keeps it: the file and its state, the chip that draws it, the
 * object URL made for its picture, what the chip shows in front of the name, and a picture that
 * turned out not to be one.
 * @typedef {import('./files.js').FileState & {id: string, file: File, chip: HTMLElement|null,
 *   url: string|null, shown: string, broken: string|null}} FileEntry
 */

/**
 * A row of the suggestions: something to mention, or an action.
 * @typedef {{id: string, item: MentionItem|null, action: MentionAction|null}} SuggestionRow
 */

/**
 * @param {string} id
 * @param {File} file
 * @param {Partial<import('./files.js').FileState>} [state] The state it comes back with.
 * @returns {FileEntry}
 */
function fileEntry(id, file, state) {
  return { ...fileState(null, state), id, file, chip: null, url: null, shown: 'glyph', broken: null };
}

/**
 * What the application is told of an attached file.
 * @param {FileEntry} entry
 * @returns {ComposerFile}
 */
function attachmentOf({ id, file, status, progress, statusLabel, thumbnail }) {
  return { id, file, status, progress, statusLabel, thumbnail };
}

/** Lets go of a file that leaves the composer. @param {FileEntry} entry @returns {void} */
function releaseFile(entry) {
  if (entry.url) {
    // A picture still loading would look for a URL that is gone.
    entry.chip?.querySelector('img')?.removeAttribute('src');
    URL.revokeObjectURL(entry.url);
  }
  entry.url = null;
  entry.chip = null;
}

/** @param {File} file @returns {string} */
function fileName(file) {
  return String(file.name ?? '').trim();
}

/**
 * A quiet icon button in the composer's bar.
 * @param {string} name Icon name.
 * @param {string} label Accessible name.
 * @param {string} action What it does, for styling.
 * @returns {HTMLButtonElement}
 */
function iconButton(name, label, action) {
  return /** @type {HTMLButtonElement} */ (h('button', {
    type: 'button',
    class: 'zx-icon-btn zx-composer__tool',
    ariaLabel: label,
    title: label,
    dataset: { action }
  }, icon(name, { size: ICON_SIZE.control })));
}

/**
 * A copy of a queued message that shares nothing with the queue but its files.
 * @param {QueuedMessage} item
 * @returns {QueuedMessage}
 */
function copyQueued(item) {
  return {
    ...item,
    files: [...item.files],
    attachments: item.attachments.map((attachment) => ({ ...attachment })),
    mentions: item.mentions.map((mention) => ({ ...mention })),
    context: item.context.map((chip) => ({ ...chip }))
  };
}

/**
 * The send key an option names; anything but `'mod+enter'` is `'enter'`.
 * @param {unknown} value
 * @returns {'enter'|'mod+enter'}
 */
function submitKeyOf(value) {
  return value === 'mod+enter' ? 'mod+enter' : 'enter';
}

/**
 * The visible Send text a `sendLabel` option asks for; empty keeps Send icon-only.
 * @param {unknown} value
 * @returns {string}
 */
function sendLabelText(value) {
  return value == null ? '' : String(value).trim();
}

/**
 * @param {ComposerOptions['mentions']} mentions
 * @returns {{trigger: string, items: NonNullable<MentionSource['items']>, actions: MentionAction[]}|null}
 */
function normalizeMentionSource(mentions) {
  if (!mentions || typeof mentions !== 'object') return null;
  const given = Array.isArray(mentions.items) || typeof mentions.items === 'function' ? mentions.items : null;
  const actions = (Array.isArray(mentions.actions) ? mentions.actions : [])
    .filter(isMentionItem).map((action) => ({ ...action, id: String(action.id) }));
  if (!given && !actions.length) return null;
  const trigger = typeof mentions.trigger === 'string' && mentions.trigger ? mentions.trigger : '@';
  return { trigger, items: given ?? [], actions };
}

/**
 * @param {unknown} item
 * @returns {item is MentionItem}
 */
function isMentionItem(item) {
  return Boolean(item) && typeof item === 'object'
    && /** @type {MentionItem} */ (item).id != null && /** @type {MentionItem} */ (item).label != null;
}

/**
 * Lower case without accents, for matching.
 * @param {unknown} value
 * @returns {string}
 */
function fold(value) {
  return String(value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/**
 * @param {MentionItem} item
 * @param {string} needle Folded query.
 * @returns {number} 0 label prefix, 1 word prefix, 2 label substring, 3 id prefix or a word of the
 * description, 4 no match.
 */
function mentionRank(item, needle) {
  const label = fold(item.label);
  if (label.startsWith(needle)) return 0;
  if (words(item.label).some((word) => word.startsWith(needle))) return 1;
  if (label.includes(needle)) return 2;
  if (fold(item.id).startsWith(needle) || words(item.description).some((word) => word.startsWith(needle))) return 3;
  return 4;
}

/**
 * The folded words of a text.
 * @param {unknown} value
 * @returns {string[]}
 */
function words(value) {
  return fold(value).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}

/**
 * Copies of the commands that keep the application's order among equally ranked results (the
 * launcher otherwise sorts them by label), each remembering the item it was made from.
 * @param {LauncherItem[]} items
 * @returns {LauncherItem[]}
 */
function orderedCommands(items) {
  return items.filter((item) => item && typeof item === 'object').map((item, index) => ({
    ...item,
    itemOrder: item.itemOrder ?? index,
    items: Array.isArray(item.items) ? orderedCommands(item.items) : item.items,
    [COMMAND_SOURCE]: item
  }));
}

/**
 * Whether the page can record a voice message: a recorder, and a microphone it may ask for — which
 * a page not served securely does not have.
 * @returns {boolean}
 */
function canRecord() {
  const devices = globalThis.navigator?.mediaDevices;
  return typeof globalThis.MediaRecorder === 'function' && typeof devices?.getUserMedia === 'function';
}

/**
 * Ends every track of a stream, which releases the microphone and puts out the browser's
 * recording indicator.
 * @param {MediaStream|null|undefined} stream
 * @returns {void}
 */
function stopTracks(stream) {
  for (const track of stream?.getTracks() ?? []) track.stop();
}

/** @returns {boolean} Whether the platform's command modifier is Cmd. */
function isApplePlatform() {
  const nav = globalThis.navigator;
  if (!nav) return false;
  const platform = /** @type {{userAgentData?: {platform?: string}}} */ (nav).userAgentData?.platform || nav.platform || '';
  return /mac|iphone|ipad|ios/i.test(platform);
}

/** Fired when the message is sent; preventable, which keeps the text and files. @event Composer#send @type {CustomEvent<ComposerSendDetail>} */
/** Fired when Stop is pressed, or Escape in the text while the agent works and the reader may stop it. @event Composer#stop @type {CustomEvent<Record<string, never>>} */
/** Fired when the reader changes the text. @event Composer#input @type {CustomEvent<{text: string}>} */
/** Fired before files are attached; preventable. @event Composer#attach @type {CustomEvent<ComposerAttachDetail>} */
/** Fired when Retry is pressed on a file that failed; the composer changes nothing itself. @event Composer#retry @type {CustomEvent<ComposerRetryDetail>} */
/** Fired after the reader removes an attachment or a context chip. @event Composer#remove @type {CustomEvent<ComposerRemoveDetail>} */
/** Fired when a suggestion is picked. @event Composer#mention @type {CustomEvent<{item: MentionItem}>} */
/** Fired when a row of `mentions.actions` is picked. @event Composer#mentionaction @type {CustomEvent<ComposerMentionActionDetail>} */
/** Fired when a command is chosen. @event Composer#command @type {CustomEvent<{item: LauncherItem}>} */
/** Fired when one of the extra tools is pressed; the composer changes nothing itself. @event Composer#tool @type {CustomEvent<ComposerToolDetail>} */
/** Fired when a message is added to the queue. @event Composer#queue @type {CustomEvent<ComposerQueueDetail>} */
/** Fired when a message leaves the queue: sent, removed, taken back to edit, or cleared. @event Composer#dequeue @type {CustomEvent<ComposerDequeueDetail>} */
/** Fired for ArrowUp on an empty text. @event Composer#historyprevious @type {CustomEvent<Record<string, never>>} */
/** Fired when a voice message starts, stops, is discarded, or finds no microphone; preventable when it stops, which keeps the clip out of the message. @event Composer#record @type {CustomEvent<ComposerRecordDetail>} */
