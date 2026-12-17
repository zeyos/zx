// @ts-check
/**
 * Equality checks over the small collections components keep for their state — selections,
 * hidden fields, orders — so a setter can tell a real change from a repeat and stay silent.
 */

/**
 * Whether two sets hold the same members, in any order.
 * @param {Set<unknown>} left One set.
 * @param {Set<unknown>} right The other.
 * @returns {boolean}
 */
export function sameSet(left, right) {
  return left.size === right.size && [...left].every((value) => right.has(value));
}

/**
 * Whether two arrays hold the same entries in the same order, compared with `Object.is`.
 * @param {unknown[]} left One array.
 * @param {unknown[]} right The other.
 * @returns {boolean}
 */
export function sameArray(left, right) {
  return left.length === right.length && left.every((value, index) => Object.is(value, right[index]));
}

/**
 * Whether two values are the same ID: the same scalar, or arrays and plain objects with the same
 * content, whatever the order of their keys. Any other object is only itself.
 * @param {unknown} left
 * @param {unknown} right
 * @returns {boolean}
 */
export function sameValue(left, right) {
  if (Object.is(left, right)) return true;
  if (Array.isArray(left) && Array.isArray(right)) {
    return left.length === right.length && left.every((value, index) => sameValue(value, right[index]));
  }
  if (!isPlainObject(left) || !isPlainObject(right)) return false;
  const keys = Object.keys(left);
  return keys.length === Object.keys(right).length
    && keys.every((key) => Object.hasOwn(right, key) && sameValue(left[key], right[key]));
}

/** @param {unknown} value @returns {value is Record<string, unknown>} */
function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === null || prototype === Object.prototype;
}
