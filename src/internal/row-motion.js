// @ts-check
/**
 * The entrance a row gets when a branch reveals it, shared by TreeView and Table: both rebuild
 * their rows inside `flip()`, which moves the rows below a branch to their new places and hands the
 * rows it reveals to `enter`. A revealed row stays clear for the first 40% of that slide — while the
 * rows below pass over its place — then fades in and drops the last space step into place, landing
 * with the slide.
 */

import { animate } from '../core/motion.js';

/**
 * Makes the `enter` callback for one `flip()`: at most `max` rows enter, and any beyond appear as
 * they are (they are normally off screen). The hold has to end at 40% of the time, so the timing
 * is linear and the enter curve — read once from the container — shapes only the fade-in segment;
 * a curve over the whole effect would move the hold's end.
 * @param {Element} container Where the rows live: its `--zx-ease-enter` shapes the fade-in.
 * @param {{max?: number}} [options]
 * @returns {(element: Element) => void}
 */
export function rowEntrance(container, { max = 60 } = {}) {
  let entered = 0;
  const curve = globalThis.getComputedStyle?.(container).getPropertyValue('--zx-ease-enter').trim() || 'linear';
  return (element) => {
    if (entered >= max) return;
    entered += 1;
    const clear = { opacity: 0, translate: '0 calc(-1 * var(--zx-space-1))' };
    animate(element, [
      { ...clear, offset: 0 },
      { ...clear, offset: 0.4, easing: curve },
      { opacity: 1, translate: '0 0' }
    ], { duration: 'slow', easing: 'linear' });
  };
}
