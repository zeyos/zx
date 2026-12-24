// @ts-check
import { Component } from '../../core/component.js';
import { h, restoreTarget, snapshotTarget } from '../../core/dom.js';
import { ACTIVITY, AGENT_MESSAGES, normalizeActivity } from '../../internal/agent-model.js';
import { normalizePhase, presencePhase, trackPresence } from '../../internal/presence-loop.js';
import { syncAvatarBadge } from '../../internal/avatar-badge.js';
import { AGENT_PRESET_PX, agentFace, agentTraits, faceExpression } from './agent-face.js';

export { AGENT_BODIES, AGENT_EXPRESSIONS, AGENT_EYES, AGENT_MOUTHS, agentFace, agentTraits } from './agent-face.js';

/** @typedef {import('./agent-face.js').AgentBody} AgentBody */
/** @typedef {import('./agent-face.js').AgentEyes} AgentEyes */
/** @typedef {import('./agent-face.js').AgentMouth} AgentMouth */
/** @typedef {import('./agent-face.js').AgentExpression} AgentExpression */
/** @typedef {import('./agent-face.js').AgentTraits} AgentTraits */
/** @typedef {import('./agent-face.js').AgentShape} AgentShape */
/** @typedef {import('../avatar/avatar.js').AvatarTone} AvatarTone */
/** @typedef {import('../../internal/agent-model.js').AgentActivity} AgentActivity */
/** @typedef {import('../../internal/avatar-badge.js').AvatarBadge} AvatarBadge */
/** @typedef {'flat'|'soft'} AgentMaterial */

/**
 * @typedef {Object} AgentAvatarOptions
 * @property {string|null} [seed=null] The agent's stable identity — an id. Every trait is derived
 * from it, so renaming an agent does not change its face. `null` uses `name`.
 * @property {string} [name=''] The agent's name; the seed when `seed` is null.
 * @property {AvatarTone|null} [tone=null] Colour from the tone palette; `null` derives it from the
 * seed with `avatarTone()`, so the face matches an initials tile keyed the same way.
 * @property {AgentBody|null} [body=null] The silhouette, instead of the derived one: one of the
 * fourteen in {@link AGENT_BODIES}.
 * @property {AgentEyes|null} [eyes=null] The eye shape, instead of the derived one: one of the six
 * in {@link AGENT_EYES} — `round`, `oval` and `square` with pupils, `dot`, `capsule` and `pixel`
 * solid.
 * @property {0|1|2|null} [spacing=null] How far apart the eyes sit — narrow, middle, wide —
 * instead of the derived spacing.
 * @property {AgentMouth|null} [mouth=null] The mouth's style — `smile`, `grin` or `cat` — instead
 * of the derived one; `none` draws eyes only.
 * @property {boolean|null} [cheeks=null] Whether the face blushes when it is calm, happy or
 * listening, instead of the derived choice. With `tone`, `body`, `eyes`, `spacing` and `mouth` it
 * gives back a look kept from {@link AgentAvatar#getTraits}.
 * @property {AgentMaterial} [material='flat'] How the body is painted. `flat` is the tone's solid
 * fill; `soft` adds a quiet vertical ramp — a touch lighter at the top, deeper at the foot, the plain
 * tone across the eyes — from 28px up. Below 28px, when offline, in print and in forced colours a
 * soft body is drawn flat.
 * @property {string|number} [size='md'] Preset — `sm` 24px, `md` 32px, `lg` 40px at the default
 * spacing unit — or a pixel size. Small sizes draw less: no mouth or pupils below 20px, no blush
 * below 28px, larger eyes at 24px and below.
 * @property {string|null} [label=null] Accessible label; null makes the avatar decorative.
 * @property {AgentActivity|null} [activity=null] What the agent is doing. The eyes take the
 * activity's expression, the activity dot shows it, and its word joins the accessible name.
 * @property {string|null} [activityLabel=null] The activity's word, when the default is not the one
 * to show.
 * @property {AgentExpression|null} [expression=null] What the face shows, instead of the activity's
 * expression: `happy` when a run finished or a person arrives, `listening` while a person types to
 * the agent, or any activity's own (`calm`, `thinking`, `focused`, `alert`, `worried`, `asleep`).
 * The dot and the accessible name still follow `activity`; the expression is never the only signal.
 * @property {boolean} [indicator=true] Whether to draw the activity dot. Without it, show the
 * activity's word nearby: the expression alone is a weaker signal.
 * @property {AvatarBadge|null} [badge=null] A small disc with an icon at the lower end corner, for
 * what the agent did, in a history. It stands in the place of the activity dot, whose word stays in
 * the accessible name.
 * @property {boolean} [animate=false] Moves the avatar with its activity in the shared presence loop
 * (as Avatar does) and lets its eyes blink, drift and scan. Motion is never the only signal and
 * stops under reduced motion. While it is on, the root's `transform` belongs to the loop.
 * @property {number|null} [phase=null] Where in its activity's cycle the avatar moves, as a fraction
 * from 0 up to 1. `null` derives one from the seed.
 * @property {Record<string, string>|Record<string, Record<string, string>>} [msg] Localized
 * messages: the activity words, `agent.activity.<activity>`.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

/** The values `set()` accepts. */
const SETTABLE = Object.freeze(['seed', 'name', 'tone', 'body', 'eyes', 'spacing', 'mouth', 'cheeks', 'material', 'size',
  'label', 'activity', 'activityLabel', 'expression', 'indicator', 'badge', 'animate', 'phase']);

/** How long one blink cycle takes, in seconds; the phase offsets the eyes within it. */
const BLINK_PERIOD = 5.2;

/** The smallest rendered size a soft body is drawn at; below it the ramp is too small to read. */
const SOFT_MIN_PX = 28;

/**
 * The soft ramp's stops, top to bottom: offset and the part that colours it in the stylesheet.
 * The light stop sits above the eye row and the plain tone across it, so white eyes keep the
 * contrast they have on the flat fill.
 * @type {ReadonlyArray<readonly [number, string]>}
 */
const SOFT_STOPS = Object.freeze([[0, 'stop-lit'], [0.25, 'stop-base'], [0.55, 'stop-base'], [1, 'stop-shade']]);

/**
 * The blush's stops, centre to edge: it fades out instead of ending in an outline.
 * @type {ReadonlyArray<readonly [number, string]>}
 */
const BLUSH_STOPS = Object.freeze([[0, 'blush-core'], [0.55, 'blush-core'], [1, 'blush-edge']]);

/**
 * A generated face for an agent without a picture: a coloured geometric silhouette with eyes that
 * take the agent's activity, deterministic from the agent's seed.
 * @extends {Component<AgentAvatarOptions>}
 */
export class AgentAvatar extends Component {
  static cssName = 'agent-avatar';

  /** @type {Readonly<AgentAvatarOptions>} */
  static defaults = {
    seed: null,
    name: '',
    tone: null,
    body: null,
    eyes: null,
    spacing: null,
    mouth: null,
    cheeks: null,
    material: 'flat',
    size: 'md',
    label: null,
    activity: null,
    activityLabel: null,
    expression: null,
    indicator: true,
    badge: null,
    animate: false,
    phase: null,
    msg: AGENT_MESSAGES
  };

  /** @returns {HTMLElement} */
  render() {
    this._createdRoot = this.el === null;
    const root = /** @type {HTMLElement} */ (this.el ?? h('span'));
    this.el = root;
    this._original = this._createdRoot ? null : snapshotTarget(root);
    /** @type {Record<string, any>} */
    this._state = {};
    for (const key of SETTABLE) this._state[key] = this.options[key] ?? AgentAvatar.defaults[key];
    /** @type {AgentTraits|null} */
    this._traits = null;
    /** Document-unique ids for the soft ramp and the blush, so two avatars never share a paint server. */
    const suffix = uniqueSuffix();
    this._paintId = `zx-agent-avatar-soft-${suffix}`;
    this._blushId = `zx-agent-avatar-blush-${suffix}`;
    this._destroyed = false;
    /** @type {import('../../internal/presence-loop.js').PresenceHandle|null} */
    this._presence = null;

    const face = document.createElementNS(SVG_NS, 'svg');
    face.setAttribute('class', 'zx-agent-avatar__face');
    face.setAttribute('viewBox', '0 0 64 64');
    face.setAttribute('aria-hidden', 'true');
    face.setAttribute('focusable', 'false');
    this.refs.face = face;
    const dot = h('span', { ref: 'activity', class: 'zx-agent-avatar__activity', ariaHidden: 'true', hidden: true });
    root.replaceChildren(face, dot);
    this._sync();
    return root;
  }

  /**
   * Replaces identity and presentation values: any option but `msg`.
   * @param {Partial<AgentAvatarOptions>} values New values.
   * @returns {this}
   */
  set(values = {}) {
    if (!values || typeof values !== 'object') return this;
    for (const key of SETTABLE) {
      if (Object.hasOwn(values, key)) this._state[key] = values[key];
    }
    this._sync();
    return this;
  }

  /**
   * Sets what the agent is doing and, optionally, the word for it. `null` clears the activity. An
   * `expression` set before is cleared too, so the face shows the new activity; set one again, or
   * use `set({activity, expression})`, to keep showing it.
   * @param {AgentActivity|null} activity
   * @param {string|null} [label=null] The word, when the default is not the one to show.
   * @returns {this}
   */
  setActivity(activity, label = null) {
    this._state.activity = activity;
    this._state.activityLabel = label;
    this._state.expression = null;
    this._sync();
    return this;
  }

  /**
   * What the agent is doing.
   * @returns {AgentActivity|null} The activity, or null without one.
   */
  getActivity() {
    return normalizeActivity(this._state.activity);
  }

  /**
   * The localized word for the current activity — `activityLabel` when set — or null without an
   * activity. A host that draws the avatar inside a control of its own adds it to that control's
   * name, as AppSidebar and ModuleBar do.
   * @returns {string|null}
   */
  getActivityWord() {
    return this._activityWord();
  }

  /**
   * The traits the face is drawn from, so an application can store them — to keep a look across a
   * rename, or to settle a collision between two agents once — and give them back as the `tone`,
   * `body`, `eyes`, `spacing`, `mouth` and `cheeks` options.
   * @returns {AgentTraits}
   */
  getTraits() {
    return { ...(this._traits ?? this._resolveTraits()) };
  }

  /**
   * Leaves the presence loop and restores an enhanced target or removes an owned root. Safe to call
   * more than once: only the first call restores, so a target its owner has reused is left alone.
   * @returns {void}
   */
  destroy() {
    if (this._destroyed) return;
    this._destroyed = true;
    this._presence?.untrack();
    this._presence = null;
    super.destroy();
    if (!this._createdRoot) restoreTarget(this.el, this._original);
  }

  /** @returns {AgentTraits} */
  _resolveTraits() {
    const { seed, name, tone, body, eyes, spacing, mouth, cheeks } = this._state;
    const key = seed == null || String(seed).trim() === '' ? name : seed;
    return agentTraits(key, { tone, body, eyes, spacing, mouth, cheeks });
  }

  /** @returns {number} The rendered size the level of detail is picked for. */
  _px() {
    const size = this._state.size;
    if (typeof size === 'number' && Number.isFinite(size)) return Math.max(1, size);
    return AGENT_PRESET_PX[/** @type {'sm'|'md'|'lg'} */ (size)] ?? AGENT_PRESET_PX.md;
  }

  /** @returns {void} */
  _sync() {
    const root = /** @type {HTMLElement} */ (this.el);
    const { size } = this._state;
    const traits = this._resolveTraits();
    this._traits = traits;
    const activity = normalizeActivity(this._state.activity);
    root.dataset.tone = traits.tone;
    root.dataset.size = typeof size === 'number' ? 'custom' : (['sm', 'md', 'lg'].includes(size) ? size : 'md');
    if (typeof size === 'number' && Number.isFinite(size)) {
      root.style.setProperty('--zx-agent-avatar-size', `${Math.max(1, size)}px`);
    } else {
      root.style.removeProperty('--zx-agent-avatar-size');
    }
    if (activity) root.dataset.activity = activity;
    else delete root.dataset.activity;
    const expression = faceExpression(activity, this._state.expression);
    root.dataset.expression = expression;

    const face = /** @type {SVGSVGElement} */ (this.refs.face);
    const soft = this._state.material === 'soft' && this._px() >= SOFT_MIN_PX && activity !== 'offline';
    const shapes = agentFace(traits, activity, this._px(), expression);
    face.replaceChildren(...shapes.map(drawShape));
    /** @type {import('./agent-face.js').AgentShape[]} */
    const paints = [];
    if (soft) {
      paints.push({
        tag: 'linearGradient', part: null,
        attrs: { id: this._paintId, gradientUnits: 'userSpaceOnUse', x1: 0, y1: 4, x2: 0, y2: 60 },
        children: SOFT_STOPS.map(([offset, part]) => ({ tag: 'stop', part, attrs: { offset } }))
      });
    }
    if (face.querySelector('.zx-agent-avatar__cheek')) {
      paints.push({
        tag: 'radialGradient', part: null, attrs: { id: this._blushId },
        children: BLUSH_STOPS.map(([offset, part]) => ({ tag: 'stop', part, attrs: { offset } }))
      });
      root.style.setProperty('--zx-agent-avatar-blush', `url("#${this._blushId}")`);
    } else {
      root.style.removeProperty('--zx-agent-avatar-blush');
    }
    if (paints.length) face.prepend(drawShape({ tag: 'defs', part: null, attrs: {}, children: paints }));
    if (soft) {
      root.dataset.material = 'soft';
      root.style.setProperty('--zx-agent-avatar-paint', `url("#${this._paintId}") var(--zx-agent-avatar-solid)`);
    } else {
      root.dataset.material = 'flat';
      root.style.removeProperty('--zx-agent-avatar-paint');
    }

    const dot = /** @type {HTMLElement} */ (this.refs.activity);
    const word = this._activityWord();
    const badge = syncAvatarBadge(root, this._state.badge);
    dot.hidden = !activity || !this._state.indicator || badge !== null;
    if (word) dot.setAttribute('title', word);
    else dot.removeAttribute('title');

    const label = this._state.label;
    if (label) {
      root.setAttribute('role', 'img');
      root.setAttribute('aria-label', [String(label), word, badge?.label].filter(Boolean).join(', '));
      root.removeAttribute('aria-hidden');
    } else {
      root.removeAttribute('role');
      root.removeAttribute('aria-label');
      root.setAttribute('aria-hidden', 'true');
    }
    this._syncMotion(activity);
  }

  /** The word for the current activity, or null without one. @returns {string|null} */
  _activityWord() {
    const activity = normalizeActivity(this._state.activity);
    if (!activity) return null;
    return this._state.activityLabel ? String(this._state.activityLabel) : this.msg(ACTIVITY[activity].key);
  }

  /**
   * Joins, follows, or leaves the shared presence loop, and offsets the eyes' own animations.
   * @param {AgentActivity|null} activity
   * @returns {void}
   */
  _syncMotion(activity) {
    const root = /** @type {HTMLElement} */ (this.el);
    const animate = Boolean(this._state.animate) && activity !== null;
    const phase = normalizePhase(this._state.phase) ?? presencePhase(this._seedKey());
    if (animate) {
      root.dataset.animate = '';
      root.style.setProperty('--zx-agent-avatar-delay', `${-(phase * BLINK_PERIOD).toFixed(2)}s`);
    } else {
      delete root.dataset.animate;
      root.style.removeProperty('--zx-agent-avatar-delay');
    }
    if (!animate) {
      this._presence?.untrack();
      this._presence = null;
    } else if (this._presence) {
      this._presence.set(activity, { phase });
    } else {
      this._presence = trackPresence(root, activity, { phase });
    }
  }

  /** @returns {string} */
  _seedKey() {
    const { seed, name } = this._state;
    return seed == null || String(seed).trim() === '' ? String(name ?? '') : String(seed);
  }
}

/**
 * Builds one shape of {@link agentFace} as an SVG element.
 * @param {AgentShape} shape
 * @returns {SVGElement}
 */
function drawShape(shape) {
  const element = /** @type {SVGElement} */ (document.createElementNS(SVG_NS, shape.tag));
  if (shape.part) element.setAttribute('class', `zx-agent-avatar__${shape.part}`);
  for (const [name, value] of Object.entries(shape.attrs)) element.setAttribute(name, String(value));
  if (shape.children) element.append(...shape.children.map(drawShape));
  return element;
}

/**
 * A random suffix for an element id: a whole UUID where the platform has one (secure contexts), else
 * 128 bits from `getRandomValues`, else four `Math.random()` draws — never a short value that two
 * of many avatars on one page could share.
 * @returns {string}
 */
function uniqueSuffix() {
  const crypto = globalThis.crypto;
  if (typeof crypto?.randomUUID === 'function') return crypto.randomUUID();
  if (typeof crypto?.getRandomValues === 'function') {
    return Array.from(crypto.getRandomValues(new Uint32Array(4)), (part) => part.toString(36)).join('-');
  }
  return Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 10)).join('-');
}
