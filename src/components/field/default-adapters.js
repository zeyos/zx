/**
 * The field types that are there without being asked for, beyond the native ones in `field.js`. Field
 * calls this once, before it first reads or changes its registry.
 *
 * Here there are none, so a component imported from its own file brings no control it does not draw.
 * In the bundles built from `src/index.js` this function is `registerFieldAdapters()`
 * (`tools/bundle-options.js`): there Field brings them all, and an application without a field none.
 * @returns {void}
 */
export function registerDefaultAdapters() {}
