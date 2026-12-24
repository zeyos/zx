import { h } from '../../core/dom.js';
import { icon as createIcon } from '../../core/icons.js';
import { kbd } from '../kbd/kbd.js';
import { spinner } from '../loading/spinner.js';
import { isTruncated } from '../truncate/truncate.js';

/**
 * @typedef {{label:string,keys?:string}|{label?:string,keys:string}} ButtonShortcut Visible hint
 *   and ARIA key combination; the host binds the action. `label` is drawn as keycaps by `kbd()` — a
 *   chord such as `'Mod+K'` shows the platform's glyphs — and `keys` goes to `aria-keyshortcuts` as
 *   written. Without a `label` the hint shows `keys`.
 */

/**
 * @typedef {Object} ButtonOptions
 * @property {string} [label=''] Visible button label.
 * @property {string|null} [icon=null] Icon name from `icons.js`.
 * @property {'default'|'primary'|'danger'|'ghost'} [kind='default'] Visual intent.
 * @property {'md'|'sm'} [size='md'] Control size.
 * @property {boolean} [disabled=false] Whether the button is disabled.
 * @property {boolean} [busy=false] Whether the button is working on its action — see
 *   `setButtonBusy()`.
 * @property {string} [title] Native title text.
 * @property {boolean} [truncate=false] Keeps the button within its container: a label that does not
 *   fit ends in an ellipsis, and the whole label is the tooltip while it is cut. A `title` or a
 *   shortcut hint of the button's own stays.
 * @property {ButtonShortcut|string} [shortcut] Keyboard hint; does not register a keyboard handler.
 *   A string is the visible hint alone.
 * @property {(event: MouseEvent) => void} [onclick] Click callback.
 */

/** @type {Readonly<ButtonOptions>} */
const defaults = Object.freeze({
  label: '',
  icon: null,
  kind: 'default',
  size: 'md',
  disabled: false
});

/**
 * Creates a styled native button.
 * @param {ButtonOptions} [opts={}] Button options.
 * @returns {HTMLButtonElement}
 */
export function button(opts = {}) {
  const options = { ...defaults, ...opts };
  const shortcut = readShortcut(options.shortcut);
  const element = /** @type {HTMLButtonElement} */ (h('button', {
    class: 'zx-btn',
    type: 'button',
    disabled: Boolean(options.disabled),
    title: options.title ?? (shortcut ? `${options.label} (${shortcut.label})` : undefined),
    ariaKeyshortcuts: shortcut?.keys,
    dataset: {
      kind: normalizeKind(options.kind),
      size: normalizeSize(options.size)
    }
  }));

  if (options.icon) {
    element.append(createIcon(options.icon, { size: 16 }));
  }
  if (options.label !== '') {
    element.append(h('span', { class: 'zx-btn__label' }, String(options.label)));
  }
  if (shortcut) element.append(shortcutHint(shortcut.label));
  if (!options.label && options.title) element.setAttribute('aria-label', options.title);
  if (typeof options.onclick === 'function') element.onclick = options.onclick;
  if (options.busy) setButtonBusy(element, true);
  if (options.truncate) truncateLabel(element);
  return element;
}

/**
 * Groups buttons into a joined control.
 * @param {HTMLButtonElement[]} buttons Buttons to group.
 * @returns {HTMLDivElement}
 */
export function buttonGroup(buttons) {
  const group = /** @type {HTMLDivElement} */ (h('div', {
    class: 'zx-btn-group',
    role: 'group'
  }));
  group.append(...buttons);
  return group;
}

/**
 * Marks a button as working on its action, or done. A busy button shows a spinner before its
 * label, announces `aria-busy`, and ignores activation — but stays focusable, unlike a disabled
 * one, so focus does not fall to the page while the work runs and the reader hears it finish.
 * Works on any `.zx-btn`, including one the application built itself.
 * @param {HTMLButtonElement} element
 * @param {boolean} busy
 * @returns {HTMLButtonElement} The same button.
 */
export function setButtonBusy(element, busy) {
  // One guard per button, installed on first use: a busy button swallows clicks — keyboard
  // activation included — before any of the application's own listeners see them.
  if (!element.hasAttribute('data-busy-guard')) {
    element.setAttribute('data-busy-guard', '');
    element.addEventListener('click', (event) => {
      if (element.getAttribute('aria-busy') !== 'true') return;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, { capture: true });
  }
  element.querySelector(':scope > .zx-btn__spinner')?.remove();
  if (busy) {
    element.setAttribute('aria-busy', 'true');
    element.setAttribute('aria-disabled', 'true');
    const ring = spinner({ size: 'sm', kind: 'current' });
    ring.classList.add('zx-btn__spinner');
    element.prepend(ring);
  } else {
    element.removeAttribute('aria-busy');
    element.removeAttribute('aria-disabled');
  }
  return element;
}

/**
 * Changes the words of a button and, with `icon`, its glyph, on the same element: focus, listeners,
 * the shortcut hint and a busy state stay. For a button with two states, such as Pause and Resume.
 *
 * A button that shows only an icon keeps showing only an icon: the label becomes its accessible name
 * and its tooltip. Where `aria-pressed` already tells the state, leave the label alone, or a screen
 * reader reads the state twice. Works on any `.zx-btn`; a MenuButton has `setLabel()` and `setIcon()`.
 * @param {HTMLElement} element
 * @param {string} label The new words.
 * @param {{icon?: string|null}} [options={}] `icon` replaces the glyph and `null` takes it away; left
 *   out, the glyph stays.
 * @returns {HTMLElement} The same button.
 */
export function setButtonLabel(element, label, options = {}) {
  const words = String(label ?? '');
  const shown = element.querySelector(':scope > .zx-btn__label');
  const glyph = element.querySelector(':scope > .zx-icon');
  const before = shown ? shown.textContent ?? '' : element.getAttribute('aria-label') ?? '';

  if (options && Object.hasOwn(options, 'icon') && options.icon !== undefined) {
    const next = options.icon ? createIcon(options.icon, { size: 16 }) : null;
    if (glyph && next) glyph.replaceWith(next);
    else if (glyph) glyph.remove();
    else if (next) {
      const spin = element.querySelector(':scope > .zx-btn__spinner');
      if (spin) spin.after(next);
      else element.prepend(next);
    }
  }

  const iconOnly = !shown && element.hasAttribute('aria-label');
  if (iconOnly) element.setAttribute('aria-label', words);
  else if (shown) shown.textContent = words;
  else {
    const text = h('span', { class: 'zx-btn__label' }, words);
    const hint = element.querySelector(':scope > .zx-btn__shortcut');
    if (hint) hint.before(text);
    else element.append(text);
  }

  // The tooltip follows where it was made of the label: alone, or before the key in brackets.
  const title = element.getAttribute('title');
  if (title !== null && before && title === before) element.setAttribute('title', words);
  else if (title !== null && before && title.startsWith(`${before} (`)) {
    element.setAttribute('title', words + title.slice(before.length));
  }
  return element;
}

/**
 * Cuts a label that does not fit and gives it back as the tooltip, asked for at the moment the
 * pointer arrives: a button has no `destroy()` that could stop an observer.
 * @param {HTMLButtonElement} element
 * @returns {void}
 */
function truncateLabel(element) {
  element.setAttribute('data-truncate', '');
  element.addEventListener('pointerenter', () => {
    const label = element.querySelector(':scope > .zx-btn__label');
    if (!label) return;
    const words = label.textContent ?? '';
    const title = element.getAttribute('title');
    if (title !== null && title !== words) return;
    if (isTruncated(label)) element.setAttribute('title', words);
    else element.removeAttribute('title');
  });
}

/**
 * Reads a shortcut as given: a string is what to show, and either half of the object stands in for
 * a missing label. Null when there is nothing to show.
 * @param {ButtonShortcut|string|null|undefined} shortcut
 * @returns {{label: string, keys: string|undefined}|null}
 */
function readShortcut(shortcut) {
  const given = typeof shortcut === 'string' ? { label: shortcut } : shortcut;
  const keys = /** @type {{keys?: string}|null|undefined} */ (given)?.keys || undefined;
  const label = given?.label || keys;
  return label ? { label: String(label), keys } : null;
}

/**
 * The visible key hint: small keycaps, hidden from assistive technology because the button
 * already announces its shortcut through `aria-keyshortcuts` and its title.
 * @param {string} label Key or chord to draw.
 * @returns {HTMLElement}
 */
function shortcutHint(label) {
  const hint = kbd(String(label), { size: 'sm' });
  hint.classList.add('zx-btn__shortcut');
  hint.setAttribute('aria-hidden', 'true');
  return hint;
}

/** @param {unknown} value @returns {'default'|'primary'|'danger'|'ghost'} */
function normalizeKind(value) {
  return ['primary', 'danger', 'ghost'].includes(String(value)) ?
    /** @type {'primary'|'danger'|'ghost'} */ (value) : 'default';
}

/** @param {unknown} value @returns {'md'|'sm'} */
function normalizeSize(value) {
  return value === 'sm' ? 'sm' : 'md';
}
