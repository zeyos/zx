// @ts-check
import { h } from '../core/dom.js';
import { icon } from '../core/icons.js';

/** The kinds a badge's fill can take: Badge's own. */
const KINDS = Object.freeze(['neutral', 'accent', 'success', 'warning', 'danger', 'info']);

/**
 * A mark on an avatar: what happened, on the picture of who did it.
 * @typedef {Object} AvatarBadge
 * @property {string} icon Icon name.
 * @property {'neutral'|'accent'|'success'|'warning'|'danger'|'info'} [kind='neutral'] The fill, as on
 *   Badge.
 * @property {string|null} [label=null] What it means. It joins the accessible name of an avatar that
 *   has a `label`, and is the badge's tooltip. A decorative avatar has no name to join: there the text
 *   beside it says it.
 */

/**
 * Reads a badge as an application gives it.
 * @param {unknown} value
 * @returns {{icon: string, kind: string, label: string}|null} Null without an icon.
 */
export function normalizeAvatarBadge(value) {
  if (!value || typeof value !== 'object') return null;
  const source = /** @type {Record<string, unknown>} */ (value);
  const glyph = String(source.icon ?? '').trim();
  if (!glyph) return null;
  const kind = String(source.kind ?? 'neutral');
  return { icon: glyph, kind: KINDS.includes(kind) ? kind : 'neutral', label: String(source.label ?? '').trim() };
}

/**
 * Draws, updates or takes away the badge of an avatar's root. The styles are in `avatar.css`, for
 * Avatar and AgentAvatar alike.
 * @param {HTMLElement} root The avatar's root.
 * @param {unknown} value Badge as given, or null.
 * @returns {ReturnType<typeof normalizeAvatarBadge>} The badge that is shown.
 */
export function syncAvatarBadge(root, value) {
  const badge = normalizeAvatarBadge(value);
  root.querySelector(':scope > .zx-avatar__badge')?.remove();
  root.toggleAttribute('data-badge', badge !== null);
  if (badge) {
    root.append(h('span', {
      class: 'zx-avatar__badge', ariaHidden: 'true', title: badge.label || null, dataset: { kind: badge.kind }
    }, icon(badge.icon, { size: 16 })));
  }
  return badge;
}
