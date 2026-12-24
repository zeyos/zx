import assert from 'node:assert/strict';
import test from 'node:test';
import { STATUS_KEYS, fileState, isFileStatus, isPending, isTooLarge } from '../../src/components/composer/files.js';
import { defaultMessages } from '../../src/core/messages.js';

test('a file just attached is ready, with nothing else to say', () => {
  assert.deepEqual(fileState(null), { status: 'ready', progress: null, statusLabel: null, thumbnail: null, retry: true });
});

test('what is left out of a change is kept', () => {
  const state = fileState(null, { status: 'uploading', progress: 40, thumbnail: '/t/1.png' });
  assert.deepEqual(fileState(state, { progress: 55 }), { ...state, progress: 55 });
  assert.deepEqual(fileState(state, { status: 'uploading', progress: undefined }), state);
  assert.deepEqual(fileState(state, {}), state);
});

test('a new status drops what described the last one, unless it comes with its own', () => {
  const failed = fileState(null, { status: 'error', statusLabel: 'Too large', retry: false, thumbnail: '/t/1.png' });
  assert.deepEqual(fileState(failed, { status: 'uploading' }), {
    status: 'uploading', progress: null, statusLabel: null, thumbnail: '/t/1.png', retry: true
  });
  const uploading = fileState(failed, { status: 'uploading', progress: 10, statusLabel: 'Sending' });
  assert.equal(uploading.progress, 10);
  assert.equal(uploading.statusLabel, 'Sending');
  assert.equal(fileState(uploading, { status: 'processing' }).progress, null);
});

test('a status that does not exist changes nothing', () => {
  const state = fileState(null, { status: 'uploading', progress: 40 });
  assert.deepEqual(fileState(state, { status: /** @type {any} */ ('done') }), state);
  assert.equal(isFileStatus('done'), false);
  assert.equal(isFileStatus('toString'), false);
  assert.equal(isFileStatus(undefined), false);
});

test('progress is a percentage or not known', () => {
  assert.equal(fileState(null, { progress: 140 }).progress, 100);
  assert.equal(fileState(null, { progress: -3 }).progress, 0);
  assert.equal(fileState(null, { progress: /** @type {any} */ ('12') }).progress, 12);
  assert.equal(fileState(null, { progress: /** @type {any} */ ('soon') }).progress, null);
  assert.equal(fileState(fileState(null, { progress: 12 }), { progress: null }).progress, null);
});

test('only a file on its way holds the message', () => {
  assert.deepEqual(Object.keys(STATUS_KEYS).filter((status) => isPending({ status })), ['waiting', 'uploading', 'processing']);
});

test('every word a status shows is in the catalogue', () => {
  for (const [status, key] of Object.entries(STATUS_KEYS)) {
    if (key) assert.ok(defaultMessages[key], status);
  }
});

test('a file is too large only over a limit that is one', () => {
  assert.equal(isTooLarge({ size: 1001 }, 1000), true);
  assert.equal(isTooLarge({ size: 1000 }, 1000), false);
  for (const limit of [null, undefined, 0, -1, NaN, 'many']) assert.equal(isTooLarge({ size: 1e9 }, limit), false, String(limit));
  assert.equal(isTooLarge({}, 1000), false);
});
