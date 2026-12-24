// @ts-check
/**
 * The navigation tree as AppSidebar's navigation browser shows it, and how a query filters it:
 * which entries it keeps, which folders it opens, and which parts of a label it matched. Pure, so
 * the rules are unit tested apart from the dialog.
 */

import { isNavDestination } from '../../internal/app-rail.js';

/** @typedef {import('../../internal/app-rail.js').AppNavItem} AppNavItem */

/**
 * A row of the browser's tree: the TreeView node for one navigation item.
 * @typedef {Object} NavTreeNode
 * @property {string|number} id The item's own id.
 * @property {string} label The item's label.
 * @property {NavTreeNode[]} [children] A folder's entries.
 * @property {string|number} [badge] The item's count.
 * @property {boolean} [disabled] Whether the item is disabled.
 * @property {boolean} [context] In a query's result: a folder that did not match, kept for what it holds.
 * @property {AppNavItem} item The navigation item itself, for its icon and agent.
 */

/**
 * @typedef {Object} NavFilterResult
 * @property {NavTreeNode[]} items The rows a query keeps: every matching destination, with the
 *   folders above it.
 * @property {Array<string|number>} open The id of every folder kept, which the browser shows open.
 * @property {number} count How many destinations matched, folders that are somewhere to go included.
 * @property {string[]} words The query's words, folded as they are matched.
 */

/**
 * A navigation tree as TreeView nodes. Sections are opened up — their entries stand at the
 * section's own level, as in the menu — and a folder is an item with children.
 * @param {AppNavItem[]} items Navigation items, or a section's or folder's children.
 * @returns {NavTreeNode[]}
 */
export function navTree(items) {
  return (Array.isArray(items) ? items : []).flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    if (item.section) return navTree(item.children ?? []);
    /** @type {NavTreeNode} */
    const node = { id: /** @type {string|number} */ (item.id), label: String(item.label ?? ''), item };
    if (Array.isArray(item.children) && item.children.length > 0) node.children = navTree(item.children);
    if (item.badge != null && item.badge !== '') node.badge = item.badge;
    if (item.disabled) node.disabled = true;
    return [node];
  });
}

/**
 * Filters the tree for a query. The query's words are matched ignoring case and diacritics; a
 * destination matches when every word occurs in its own label or in the label of a folder above
 * it, so a folder's name finds everything it holds and "northwind offer" finds the offers filed
 * under Northwind. An item's `keywords` count as its label does. A folder that is somewhere to go
 * matches the same way; one kept only for what it holds is marked `context`. An empty query keeps the whole tree and opens nothing.
 * @param {NavTreeNode[]} nodes The tree, from `navTree()`.
 * @param {string} query What was typed.
 * @returns {NavFilterResult}
 */
export function filterNavTree(nodes, query) {
  const words = queryWords(query);
  if (words.length === 0) return { items: nodes, open: [], count: 0, words };
  /** @type {Array<string|number>} */
  const open = [];
  let count = 0;
  /** @param {NavTreeNode[]} level @param {string[]} path @returns {NavTreeNode[]} */
  const keep = (level, path) => level.flatMap((node) => {
    const haystack = [...path, ...[node.label].concat(node.item.keywords ?? []).map((text) => fold(String(text)).text)];
    const matches = words.every((word) => haystack.some((text) => text.includes(word)));
    if (matches && isNavDestination(node.item)) count += 1;
    if (!node.children) return matches ? [node] : [];
    // What a folder holds is found by the folder's words too, so a match keeps all of it.
    const kept = keep(node.children, haystack);
    if (kept.length === 0) return [];
    open.push(node.id);
    return [{ ...node, children: kept, context: !matches }];
  });
  return { items: keep(nodes, []), open, count, words };
}

/**
 * A query's words, folded the way labels are matched.
 * @param {string} query
 * @returns {string[]}
 */
export function queryWords(query) {
  return fold(String(query ?? '')).text.split(/\s+/u).filter(Boolean);
}

/**
 * A label cut into the runs a query matched and the runs between, for marking. Words are found
 * ignoring case and diacritics, and every occurrence is marked; overlapping matches merge.
 * @param {string} text The label.
 * @param {string[]} words Folded words, from `queryWords()` or `filterNavTree().words`.
 * @returns {Array<{text: string, match: boolean}>}
 */
export function markText(text, words) {
  const source = String(text ?? '');
  const { text: folded, starts, ends } = fold(source);
  /** @type {Array<[number, number]>} */
  const ranges = [];
  for (const word of words) {
    if (!word) continue;
    for (let at = folded.indexOf(word); at >= 0; at = folded.indexOf(word, at + 1)) {
      ranges.push([starts[at], ends[at + word.length - 1]]);
    }
  }
  if (ranges.length === 0) return source ? [{ text: source, match: false }] : [];
  ranges.sort((a, b) => a[0] - b[0]);
  /** @type {Array<[number, number]>} */
  const merged = [];
  for (const range of ranges) {
    const last = merged.at(-1);
    if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1]);
    else merged.push([...range]);
  }
  /** @type {Array<{text: string, match: boolean}>} */
  const runs = [];
  let cursor = 0;
  for (const [start, end] of merged) {
    if (start > cursor) runs.push({ text: source.slice(cursor, start), match: false });
    runs.push({ text: source.slice(start, end), match: true });
    cursor = end;
  }
  if (cursor < source.length) runs.push({ text: source.slice(cursor), match: false });
  return runs;
}

/**
 * Lower case without diacritics, with each folded unit's span in the original, so a match found
 * in the folded text marks the right characters of the label.
 * @param {string} text
 * @returns {{text: string, starts: number[], ends: number[]}}
 */
function fold(text) {
  let folded = '';
  /** @type {number[]} */
  const starts = [];
  /** @type {number[]} */
  const ends = [];
  let index = 0;
  for (const character of text) {
    const units = character.normalize('NFD').toLocaleLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
    for (let unit = 0; unit < units.length; unit += 1) {
      starts.push(index);
      ends.push(index + character.length);
    }
    folded += units;
    index += character.length;
  }
  return { text: folded, starts, ends };
}
