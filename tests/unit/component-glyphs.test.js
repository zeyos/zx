/**
 * The component pictograms (`website/component-glyphs.js`) are a second list of the component
 * pages, with a title and a group for each, so the landing page can lay them out without loading
 * ninety demo modules. A second list drifts: this holds it to the documentation's registry and to
 * what each demo module declares, and holds every pictogram to the shape notation and its grid.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  COMPONENT_GLYPHS, COMPONENT_GROUPS, GLYPH_VIEW, parseGlyph
} from '../../website/component-glyphs.js';

const read = (path) => readFileSync(fileURLToPath(new URL(`../../${path}`, import.meta.url)), 'utf8');

/** The ids `website/docs.js` builds a component page for. */
const pageIds = /const COMPONENT_IDS = \[([\s\S]*?)\];/.exec(read('website/docs.js'))[1]
  .match(/'[^']+'/g).map((quoted) => quoted.slice(1, -1));

/** @param {string} id @returns {{title: string, group: string}} What the demo module declares. */
function declared(id) {
  const source = read(`website/demos/${id}.demo.js`);
  const module = source.slice(source.indexOf('export default'));
  return { title: /title: '([^']+)'/.exec(module)[1], group: /group: '([^']+)'/.exec(module)[1] };
}

test('every component page has a pictogram, and no pictogram is left without a page', () => {
  assert.deepEqual(Object.keys(COMPONENT_GLYPHS).sort(), [...pageIds].sort());
});

test('the groups list every page once, in the group its demo module declares', () => {
  const grouped = COMPONENT_GROUPS.flatMap(([, ids]) => ids);
  assert.deepEqual([...grouped].sort(), [...pageIds].sort());
  assert.equal(new Set(grouped).size, grouped.length, 'a page is listed twice');
  for (const [group, ids] of COMPONENT_GROUPS) {
    for (const id of ids) assert.equal(declared(id).group, group, `${id} is in the wrong group`);
  }
});

test('each pictogram carries the title its page has', () => {
  for (const id of pageIds) assert.equal(COMPONENT_GLYPHS[id][0], declared(id).title, id);
});

test('every pictogram parses and stays on its grid', () => {
  for (const [id, [, shapes]] of Object.entries(COMPONENT_GLYPHS)) {
    const parsed = parseGlyph(shapes);
    assert.ok(parsed.length > 0 && parsed.length <= 12, `${id}: ${parsed.length} shapes`);
    for (const { tag, attributes } of parsed) {
      const box = tag === 'rect'
        ? [+attributes.x, +attributes.y, +attributes.x + +attributes.width, +attributes.y + +attributes.height]
        : tag === 'circle'
          ? [+attributes.cx - +attributes.r, +attributes.cy - +attributes.r, +attributes.cx + +attributes.r, +attributes.cy + +attributes.r]
          : tag === 'line' ? [
            Math.min(+attributes.x1, +attributes.x2), Math.min(+attributes.y1, +attributes.y2),
            Math.max(+attributes.x1, +attributes.x2), Math.max(+attributes.y1, +attributes.y2)
          ] : null;
      if (!box) continue;
      assert.ok(box[0] >= 1 && box[1] >= 1 && box[2] <= GLYPH_VIEW.width - 1 && box[3] <= GLYPH_VIEW.height - 1,
        `${id}: a ${tag} leaves the grid (${box.join(', ')})`);
    }
  }
});

test('the notation rejects what it does not define', () => {
  assert.throws(() => parseGlyph('rx 1 2 3 4'), /Unknown paint/);
  assert.throws(() => parseGlyph('qa 1 2 3'), /Unknown shape/);
  assert.throws(() => parseGlyph('ra 1 2 3'), /takes 4 numbers/);
});
