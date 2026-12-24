// @ts-check
/**
 * What an attached file's state means for the Composer, as pure functions: they know nothing of the
 * chip that draws it, nor of the message it goes with.
 */

/** @typedef {import('../file-item/file-item.js').FileStatus} FileStatus */

/**
 * The state of an attached file.
 * @typedef {Object} FileState
 * @property {FileStatus} status Where the file is.
 * @property {number|null} progress Completed percentage, 0 to 100, or null when it is not known.
 * @property {string|null} statusLabel The application's word for the status, or null for the usual one.
 * @property {string|null} thumbnail Image URL the application gave, or null.
 * @property {boolean} retry Whether a failed file offers Retry.
 */

/**
 * The word each status shows, as FileItem names it. A file that is there shows its size instead.
 * @type {Readonly<Record<FileStatus, string|null>>}
 */
export const STATUS_KEYS = Object.freeze({
  ready: null,
  success: null,
  temporary: 'fileItem.status.temporary',
  waiting: 'fileItem.status.waiting',
  uploading: 'fileItem.status.uploading',
  processing: 'fileItem.status.processing',
  error: 'fileItem.status.error'
});

/**
 * Whether a file is still on its way, so the message it belongs to has to wait.
 * @param {{status: string}} file
 * @returns {boolean}
 */
export function isPending(file) {
  return file.status === 'waiting' || file.status === 'uploading' || file.status === 'processing';
}

/**
 * Whether a status is one a file can have.
 * @param {unknown} status
 * @returns {status is FileStatus}
 */
export function isFileStatus(status) {
  return typeof status === 'string' && Object.hasOwn(STATUS_KEYS, status);
}

/**
 * The state after a change. A key left out, or `undefined`, is kept, and so is the status when the
 * new one does not exist. A status that changes starts afresh: the label and the progress of the last
 * one do not describe it, and a failure can be retried unless it says otherwise.
 * @param {FileState|null} state The state as it is, or null for a file just attached.
 * @param {Partial<FileState>} [change]
 * @returns {FileState}
 */
export function fileState(state, change = {}) {
  /** @type {FileState} */
  const next = {
    status: 'ready', progress: null, statusLabel: null, thumbnail: null, retry: true, ...(state ?? {})
  };
  if (isFileStatus(change.status) && change.status !== next.status) {
    next.status = change.status;
    next.progress = null;
    next.statusLabel = null;
    next.retry = true;
  }
  if (change.progress !== undefined) {
    const progress = change.progress === null ? NaN : Number(change.progress);
    next.progress = Number.isFinite(progress) ? Math.min(100, Math.max(0, progress)) : null;
  }
  if (change.statusLabel !== undefined) next.statusLabel = change.statusLabel === null ? null : String(change.statusLabel);
  if (change.thumbnail !== undefined) next.thumbnail = change.thumbnail ? String(change.thumbnail) : null;
  if (change.retry !== undefined) next.retry = change.retry !== false;
  return next;
}

/**
 * Whether a file is larger than a limit. No limit, or one that is not a positive number, allows any.
 * @param {{size?: number}} file
 * @param {unknown} limit Bytes.
 * @returns {boolean}
 */
export function isTooLarge(file, limit) {
  const bytes = Number(limit);
  return bytes > 0 && Number(file?.size) > bytes;
}
