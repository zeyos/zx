// @ts-check
/**
 * What an overlay is to everybody but the eye while its exit plays.
 *
 * A closed overlay stays drawn for a moment, and its options and buttons with it. Browsers leave a
 * closing popover out of their accessibility tree, but whatever reads the document itself still finds
 * them: a test that asks for an option by role gets the one of the list that just closed beside that
 * of the list that just opened. `aria-hidden` says for all of them that the overlay is gone.
 * @module zx/core/leaving
 */

/** Elements that are leaving, each with the way back. @type {WeakMap<Element, () => void>} */
const leaving = new WeakMap();

/**
 * Hides an element from assistive technology while its exit plays. Focus inside it is waited for:
 * browsers refuse `aria-hidden` around the focused element, so it is set once focus has left.
 * Calling this again for an element that is leaving already does nothing.
 * @param {Element} element The overlay, just closed.
 * @returns {void}
 */
export function hideLeaving(element) {
  if (leaving.has(element)) return;
  const before = element.getAttribute('aria-hidden');
  const waiting = new AbortController();
  let hidden = false;
  const hide = () => {
    waiting.abort();
    hidden = true;
    element.setAttribute('aria-hidden', 'true');
  };
  leaving.set(element, () => {
    waiting.abort();
    if (!hidden) return;
    if (before === null) element.removeAttribute('aria-hidden');
    else element.setAttribute('aria-hidden', before);
  });

  if (!holdsFocus(element)) hide();
  else {
    element.addEventListener('focusout', (event) => {
      const next = /** @type {Node|null} */ (/** @type {FocusEvent} */ (event).relatedTarget);
      if (!next || !element.contains(next)) hide();
    }, { signal: waiting.signal });
  }
}

/**
 * Takes `hideLeaving()` back: the exit is over, or the overlay opens again. The attribute returns to
 * what it was. Does nothing for an element that is not leaving.
 * @param {Element} element The overlay.
 * @returns {void}
 */
export function endLeaving(element) {
  const restore = leaving.get(element);
  leaving.delete(element);
  restore?.();
}

/** @param {Element} element @returns {boolean} Whether focus is on the element or inside it. */
function holdsFocus(element) {
  const root = /** @type {Document|ShadowRoot} */ (element.getRootNode?.());
  const active = root?.activeElement ?? null;
  return active !== null && element.contains(active);
}
