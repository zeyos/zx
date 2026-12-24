import { Dialog, Modal, button, h } from '../../src/index.js';

/**
 * @param {string} title
 * @param {string} text
 * @param {() => void} close
 * @returns {HTMLElement}
 */
function card(title, text, close) {
  return h('div', { style: { display: 'grid', gap: 'var(--zx-space-4)' } },
    h('h2', { style: { margin: '0' } }, title),
    h('p', { style: { margin: '0' } }, text),
    button({ label: 'Close', onclick: close }));
}

/**
 * Names whatever currently holds focus, for the focus example's log.
 * @param {Element|null} element
 * @returns {string}
 */
function describeFocus(element) {
  if (!element || element === document.body) return 'the document — nothing';
  return element.textContent?.trim() || element.tagName.toLowerCase();
}

export default {
  title: 'Modal',
  group: 'Overlays',
  blurb: 'A bare top-layer surface you fill yourself — Dialog’s unopinionated sibling, for '
    + 'overlays that supply their own chrome. It is accessible on its own: focus is contained, '
    + 'placed and returned without a wrapper around it.',

  examples: [
    {
      title: 'Focus',
      blurb: 'The panel is a native <dialog> shown with showModal(), so focus containment, the '
        + 'inertness of the page behind it and the modal semantics are the browser’s — there is '
        + 'no trap to install. Modal adds the two the platform leaves out: initial focus on the '
        + 'first control rather than on the panel, and focus back on the element that opened it '
        + 'however the overlay closes — button, Escape, backdrop, or close().',
      render: ({ cleanup, log }) => {
        const modal = new Modal(null, { width: 460, lightDismiss: true });
        modal.setContent(h('div', { style: { display: 'grid', gap: 'var(--zx-space-4)' } },
          h('h2', { style: { margin: '0' } }, 'Focus is contained'),
          h('p', { style: { margin: '0' } },
            'Tab cycles inside this panel. Close it any way you like — focus returns to the '
            + 'button you opened it from.'),
          h('label', { class: 'demo-field' },
            h('span', {}, 'Reference'), h('input', { value: 'INV-2481' })),
          button({ label: 'Close', onclick: () => modal.close('button') })));

        // Registered after the component's own restore, so this reads the settled answer.
        modal.on('close', () => log(`focus returned to: ${describeFocus(document.activeElement)}`));
        cleanup(() => modal.destroy());
        return ['Open from here', 'or from here'].map((label) =>
          button({ label, onclick: () => modal.open() }));
      }
    },
    {
      title: 'Dismissal',
      blurb: 'Escape closes a modal by default. lightDismiss: true adds the backdrop click, and '
        + 'closable: false blocks Escape for a modal that must be resolved deliberately — the two '
        + 'are configured separately, so "backdrop yes, Escape no" is expressible.',
      render: ({ cleanup, log }) => {
        const basic = new Modal(null, { width: 460 });
        basic.setContent(card('Basic modal', 'Escape closes this modal.', () => basic.close('button')));

        const light = new Modal(null, { width: 460, lightDismiss: true });
        light.setContent(card('Light dismiss',
          'Click the shaded backdrop, press Escape, or use the button.', () => light.close('button')));

        const locked = new Modal(null, { width: 460, closable: false, lightDismiss: true });
        locked.setContent(card('Non-closable',
          'Escape is blocked; backdrop dismissal is still on.', () => locked.close('explicit button')));

        const modals = { basic, 'light-dismiss': light, 'non-closable': locked };
        for (const [name, modal] of Object.entries(modals)) {
          modal.on('open', () => log(`${name}: open`));
          modal.on('close', ({ detail }) => log(`${name}: close (${detail.result ?? 'dismissed'})`));
        }
        cleanup(() => Object.values(modals).forEach((modal) => modal.destroy()));
        return Object.entries(modals).map(([name, modal]) =>
          button({ label: `Open ${name}`, onclick: () => modal.open() }));
      }
    },
    {
      title: 'Filling a phone screen',
      blurb: 'fullscreen: "auto" fills the screen while the window is narrower than 640px, opaque and '
        + 'clear of the notch, and floats above that. fullscreen: "always" fills any screen. setSize() '
        + 'changes the width of a floating panel, open or closed.',
      render: ({ cleanup }) => {
        const modal = new Modal(null, { width: 420, fullscreen: 'auto' });
        modal.setContent(h('div', { style: { display: 'grid', gap: 'var(--zx-space-4)' } },
          h('h2', { style: { margin: '0' } }, 'Delivery note'),
          h('p', { style: { margin: '0' } }, 'Narrow the window below 640px, and the panel fills it.'),
          h('div', { class: 'demo-row' },
            button({ label: 'Wider', onclick: () => modal.setSize(640) }),
            button({ label: 'Narrower', onclick: () => modal.setSize(420) }),
            button({ label: 'Close', kind: 'primary', onclick: () => modal.close() }))));
        cleanup(() => modal.destroy());
        return button({ label: 'Open delivery note', onclick: () => modal.open() });
      }
    },
    {
      title: 'When it has gone',
      blurb: 'close says what was decided, while the panel is still on its way out. closed follows '
        + 'when the exit is over, with the same result: the moment to empty the panel or free what it '
        + 'held, and the last event before destroyOnClose removes it.',
      render: ({ cleanup, log }) => {
        const modal = new Modal(null, { width: 460 });
        const fill = () => modal.setContent(card('Report', 'The content stays until the panel has gone.',
          () => modal.close('read')));
        modal.on('close', ({ detail }) => log(`close (${detail.result ?? 'dismissed'}): still on screen`));
        modal.on('closed', () => { modal.setContent(null); log('closed: gone, and emptied'); });
        cleanup(() => modal.destroy());
        return button({ label: 'Open report', onclick: () => { fill(); modal.open(); } });
      }
    },
    {
      title: 'Stacked overlays',
      blurb: 'Both Modal and Dialog live in the browser’s top layer, so they stack by open order '
        + 'without any z-index bookkeeping — and Escape unwinds them one at a time, closing the '
        + 'confirmation before the modal underneath it.',
      render: ({ cleanup, log }) => {
        const modal = new Modal(null, { width: 500 });
        modal.setContent(h('div', { style: { display: 'grid', gap: 'var(--zx-space-4)' } },
          h('h2', { style: { margin: '0' } }, 'Nested top-layer overlays'),
          h('p', { style: { margin: '0' } },
            'Open a Dialog.confirm above this modal. Escape closes only the confirmation first.'),
          h('div', { class: 'demo-row' },
            button({
              label: 'Open confirmation',
              kind: 'primary',
              onclick: async () => log(`confirm → ${await Dialog.confirm({
                title: 'Nested confirmation',
                message: 'This dialog is stacked above the still-open modal.'
              })}`)
            }),
            button({ label: 'Close modal', onclick: () => modal.close() }))));
        cleanup(() => modal.destroy());
        return button({ label: 'Open parent modal', kind: 'primary', onclick: () => modal.open() });
      }
    }
  ]
};
