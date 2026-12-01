import { appIcon } from '../src/index.js';

/**
 * The applications of a fictional workspace, shared by the demos that need a catalogue of them: a
 * launcher's tiles, an entity picker's row icons, a sidebar's modules. Each has an id, a label, a
 * bundled glyph, and an identity colour of its own; an application would read the same four from
 * wherever it keeps its navigation.
 */
export const DEMO_APPLICATIONS = Object.freeze([
  { id: 'messages', label: 'Messages', icon: 'mail', color: '#31a8e0' },
  { id: 'tasks', label: 'Tasks', icon: 'check', color: '#e2b301' },
  { id: 'calendar', label: 'Calendar', icon: 'calendar', color: '#bd1e32' },
  { id: 'contacts', label: 'Contacts', icon: 'book', color: '#8c6641' },
  { id: 'accounts', label: 'Accounts', icon: 'folder', color: '#bc3885' },
  { id: 'opportunities', label: 'Opportunities', icon: 'star', color: '#7b67ae' },
  { id: 'campaigns', label: 'Campaigns', icon: 'heart', color: '#f16528' },
  { id: 'billing', label: 'Billing', icon: 'file', color: '#535494' },
  { id: 'payments', label: 'Payments', icon: 'checked', color: '#4679c8' },
  { id: 'inventory', label: 'Inventory', icon: 'box-archive', color: '#064e4f' },
  { id: 'projects', label: 'Projects', icon: 'folder-open', color: '#db532d' },
  { id: 'tickets', label: 'Tickets', icon: 'tag', color: '#f04639' },
  { id: 'documents', label: 'Documents', icon: 'copy', color: '#808000' },
  { id: 'notes', label: 'Notes', icon: 'pencil', color: '#008853' }
]);

/**
 * Draws one application's identity: an AppIcon in its colour with its glyph. An id the catalogue
 * does not hold draws a neutral tile, so a demo never renders an empty slot.
 * @param {string} id Application id.
 * @param {import('../src/components/app-icon/app-icon.js').AppIconOptions} [options] AppIcon
 *   options; `icon`, `color`, and `label` override the catalogue's.
 * @returns {HTMLElement}
 */
export function demoAppIcon(id, options = {}) {
  const app = DEMO_APPLICATIONS.find((entry) => entry.id === id);
  return appIcon({
    icon: app?.icon ?? 'square',
    ...(app ? { color: app.color } : { tone: 'slate' }),
    label: app?.label ?? null,
    ...options
  });
}
