import { AppIcon, appIcon, h } from '../../src/index.js';
import { DEMO_APPLICATIONS, demoAppIcon } from '../demo-applications.js';

export default {
  title: 'AppIcon',
  group: 'Layout',
  api: ['AppIcon'],
  blurb: 'A stable application identity with a centred white glyph, module colour, tile or circle geometry, accessible labeling, interaction-aware feedback, badges, selection state, and an optional CSS-first glass material.',
  examples: [
    {
      id: 'application-gallery',
      title: 'An application catalogue',
      blurb: 'One AppIcon per application: each takes its own colour and a consistently centred white glyph, here in the circle an application launcher uses. The catalogue is plain data — an id, a label, a glyph, and a colour.',
      render: () => h('div', {
        style: {
          display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(112px, 1fr))',
          gap: 'var(--zx-space-4)', inlineSize: '100%'
        }
      }, DEMO_APPLICATIONS.map((app) => h('div', {
        style: { display: 'grid', justifyItems: 'center', gap: 'var(--zx-space-2)', textAlign: 'center' }
      },
      demoAppIcon(app.id, { size: 44, shape: 'circle' }),
      h('span', { style: { fontSize: 'var(--zx-text-xs)', color: 'var(--zx-color-text-muted)' } }, app.label))))
    },
    {
      title: 'Material and state',
      blurb: 'AppIcon keeps a compact tile default, which suits entities and dense record rows; shape: "circle" is the vessel for an application. Glass uses shared material roles, and reduced-transparency preferences fall back to a solid identity surface.',
      render: ({ cleanup }) => {
        const icons = [
          new AppIcon(null, { icon: 'folder', color: '#bc3885', size: 48, label: 'Flat account', glass: false }),
          new AppIcon(null, { icon: 'calendar', color: '#bd1e32', size: 48, label: 'Calendar', glass: 'subtle', shape: 'circle' }),
          new AppIcon(null, { icon: 'file', color: '#535494', size: 48, label: 'Selected billing', selected: true, glass: 'strong', shape: 'circle' }),
          new AppIcon(null, { icon: 'info', color: '#31a8e0', size: 48, label: 'Messages, three unread', badge: 3 })
        ];
        cleanup(() => icons.forEach((item) => item.destroy()));
        return h('div', { class: 'demo-row' }, icons.map((item) => item.toElement()));
      }
    },
    {
      title: 'Theme tones',
      blurb: 'An application without a palette of its own can take identity from the theme: tone names one of the nine categorical tones and draws its solid fill, which keeps the white glyph readable in both themes. A literal color still wins when both are given.',
      render: ({ cleanup }) => {
        const tones = ['blue', 'teal', 'green', 'amber', 'orange', 'red', 'pink', 'violet', 'slate'];
        const icons = tones.map((tone) => new AppIcon(null, { icon: 'folder', tone, size: 40, label: `${tone} tone` }));
        cleanup(() => icons.forEach((item) => item.destroy()));
        return h('div', { class: 'demo-row' }, icons.map((item) => item.toElement()));
      }
    },
    {
      title: 'The appIcon() factory',
      blurb: 'appIcon(options) returns the element without an instance to keep, for an icon that is drawn once and never updated: a row in a list, a tile in a menu.',
      render: () => h('div', { class: 'demo-row' },
        appIcon({ size: 42, icon: 'folder-open', color: '#db532d', label: 'Projects' }),
        appIcon({ size: 42, icon: 'file', color: '#535494', label: 'Billing', shape: 'circle' }))
    }
  ]
};
