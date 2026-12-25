/**
 * The esbuild options of everything in `dist/`, shared by `tools/build.js` and the tests that ask
 * what an application's bundler can do with the result.
 *
 * `dist/zx.esm.js` is one file, so a bundler drops what an application does not import statement by
 * statement, and keeps every statement that may do something when it runs. Three options are about
 * that; the sources mark the rest `@__PURE__`:
 *
 * - `dropLabels` leaves out the `ON_IMPORT:` statement of `src/index.js`, which registers the
 *   component-backed Field adapters.
 * - `fieldAdapters` lets Field register them itself, when it is first used. An application that draws
 *   no field then carries none of the controls behind them.
 * - `pure` says that freezing a table does nothing but make the table. esbuild writes the mark into
 *   the unminified bundles, where the application's bundler reads it. It also drops a bare
 *   `Object.freeze(value);`, so the sources only freeze within an expression
 *   (`tests/unit/package-treeshake.test.js`).
 */

/** Replaces the empty `default-adapters.js` of the sources by the full set. @type {import('esbuild').Plugin} */
const fieldAdapters = {
  name: 'field-adapters',
  setup(context) {
    context.onLoad({ filter: /[\\/]components[\\/]field[\\/]default-adapters\.js$/ }, () => ({
      contents: "export { registerFieldAdapters as registerDefaultAdapters } from './adapters.js';",
      loader: 'js'
    }));
  }
};

/** @type {import('esbuild').BuildOptions} */
export const bundleOptions = Object.freeze({
  bundle: true,
  platform: 'browser',
  target: 'es2022',
  dropLabels: ['ON_IMPORT'],
  pure: ['Object.freeze'],
  // Keep `@license` notices (the bundled Lucide glyphs are ISC) at the end of each bundle.
  legalComments: 'eof',
  plugins: [fieldAdapters]
});
