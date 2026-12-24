// @ts-check
/**
 * A navigation tree as Launcher items, so a Launcher can browse and search it: for an application
 * that puts its navigation in its own Launcher.
 */

import { isFolderDestination } from '../../internal/app-rail.js';

/** @typedef {import('../../internal/app-rail.js').AppNavItem} AppNavItem */
/** @typedef {import('../../internal/app-rail.js').AppNavInput} AppNavInput */
/** @typedef {import('../launcher/launcher.js').LauncherItem} LauncherItem */

/**
 * @typedef {Object} AppNavLauncherOptions
 * @property {string|number|null} [active=null] The current destination's id; its entry is marked
 *   `current`.
 * @property {string} [separator=' › '] Joins folder labels in a result's path.
 */

/**
 * Turns a navigation tree — or any subtree, such as a section's children — into Launcher items.
 *
 * Folders become pages: while the search field is empty a level shows its own folders and
 * destinations (`when: 'empty'`), and while it holds a query it shows every destination below that
 * level (`when: 'query'`), each with its folder path as `description` (and, with the folders' and its
 * own `keywords`, as `keywords`, so a folder's name finds what it holds) and grouped by its section, or else by its top-level folder.
 * A section is neither a page nor a row: its label groups its entries, and its children stay at its
 * level, as in the menu. A folder is only a folder — the menu opens it rather than going there —
 * unless its item says `destination`: then it is also the first entry of its own page, and a query
 * finds it. Every other item is a destination. Entries carry their place in the menu as
 * `itemOrder`, so a level browses in the menu's order and equally good matches keep it.
 *
 * Entries keep the destination's own `id` and carry it as `value`, so a chosen result is handed
 * to `AppSidebar.activate()`; links and callbacks are not copied. Only icon names are carried — a
 * node or a factory belongs to the menu.
 * @param {AppNavInput[]} items Navigation items.
 * @param {AppNavLauncherOptions} [options={}]
 * @returns {LauncherItem[]}
 */
export function appNavLauncherItems(items, options = {}) {
  const { active = null, separator = ' › ' } = options;
  const context = { active: active == null ? null : String(active), separator };
  // A section's `id` is never read here — `atLevel()` opens a section up into its rows — so a
  // heading written without one is read as any other item.
  return levelItems(/** @type {AppNavItem[]} */ (Array.isArray(items) ? items : []), context);
}

/**
 * One level: its folders and destinations to browse, then everything below it to search.
 * @param {AppNavItem[]} items
 * @param {{active: string|null, separator: string}} context
 * @param {AppNavItem[]} [lead=[]] The folder this level is the page of, when it is somewhere to go.
 * @returns {LauncherItem[]}
 */
function levelItems(items, context, lead = []) {
  // `itemOrder` keeps the menu's order wherever Launcher's ranking ties — all of it while browsing.
  const led = lead.map((item) => ({ item, path: [], words: [], group: null }));
  const browse = [...led, ...atLevel(items, null)].map(({ item, group }, itemOrder) => (isFolder(item) && !lead.includes(item)
    ? withGroup({
      ...appearance(item),
      id: item.id,
      label: String(item.label),
      when: 'empty',
      itemOrder,
      items: levelItems(item.children ?? [], context, isFolderDestination(item) ? [item] : [])
    }, group)
    : entry(item, context, { when: 'empty', group, itemOrder })));
  const search = [...led, ...below(items, [], [], null)]
    .map(({ item, path, words, group }, itemOrder) => entry(item, context, { when: 'query', group, path, words, itemOrder }));
  return [...browse, ...search];
}

/**
 * The items a level shows, sections opened up: each with the section label that groups it.
 * @param {AppNavItem[]} items
 * @param {string|null} group
 * @returns {Array<{item: AppNavItem, group: string|null}>}
 */
function atLevel(items, group) {
  return items.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    if (item.section) return atLevel(item.children ?? [], String(item.label));
    return [{ item, group }];
  });
}

/**
 * Every destination at or below a level, with the folder labels between the level and it.
 * @param {AppNavItem[]} items
 * @param {string[]} path
 * @param {string[]} words What finds everything at this level: the folders' labels and keywords.
 * @param {string|null} group
 * @returns {Array<{item: AppNavItem, path: string[], words: string[], group: string|null}>}
 */
function below(items, path, words, group) {
  return atLevel(items, group).flatMap(({ item, group: owner }) => (isFolder(item)
    ? [
      ...(isFolderDestination(item) ? [{ item, path, words, group: owner }] : []),
      ...below(item.children ?? [], [...path, String(item.label)],
        [...words, String(item.label), ...keywordsOf(item)], owner ?? String(item.label))
    ]
    : [{ item, path, words, group: owner }]));
}

/**
 * @param {AppNavItem} item
 * @param {{active: string|null, separator: string}} context
 * @param {{when: 'empty'|'query', group: string|null, itemOrder: number, path?: string[], words?: string[]}} placement
 * @returns {LauncherItem}
 */
function entry(item, context, { when, group, itemOrder, path = [], words = [] }) {
  /** @type {LauncherItem} */
  const result = { ...appearance(item), id: item.id, label: String(item.label), value: item.id, when, itemOrder };
  if (path.length) result.description = path.join(context.separator);
  const keywords = [...words, ...keywordsOf(item)];
  if (keywords.length) result.keywords = keywords;
  if (context.active !== null && String(item.id) === context.active) result.current = true;
  return withGroup(result, group);
}

/** @param {AppNavItem} item @returns {string[]} */
function keywordsOf(item) {
  return /** @type {string[]} */ ([]).concat(item.keywords ?? []).map(String);
}

/** @param {AppNavItem} item @returns {Partial<LauncherItem>} What an entry shows of its item. */
function appearance(item) {
  /** @type {Partial<LauncherItem>} */
  const shown = {};
  if (typeof item.icon === 'string') shown.icon = item.icon;
  if (item.agent) shown.agent = item.agent;
  if (item.badge != null && item.badge !== '') shown.badge = item.badge;
  if (item.disabled) shown.disabled = true;
  return shown;
}

/** @param {LauncherItem} item @param {string|null} group @returns {LauncherItem} */
function withGroup(item, group) {
  if (group) item.group = group;
  return item;
}

/** @param {AppNavItem} item @returns {boolean} Whether the menu opens it rather than going to it. */
function isFolder(item) {
  return !item.section && Array.isArray(item.children) && item.children.length > 0;
}
