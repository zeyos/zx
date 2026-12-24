import { Dialog, badge, button, h } from '../../src/index.js';

/** Stands for the request that deletes the project: the first one fails. */
function projectService() {
  let tries = 0;
  return {
    async remove() {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      tries += 1;
      if (tries === 1) throw new Error('The server did not answer. Nothing was deleted.');
    }
  };
}

export default {
  title: 'Dialog',
  group: 'Overlays',
  blurb: 'A modal built on native <dialog>: focus trapping, Escape, and the top layer come from '
    + 'the platform, and Modal adds initial focus and the return to the opener on top of them. A '
    + 'button declared autofocus takes focus ahead of the header close button. Views swap a '
    + 'dialog’s contents in place; the static helpers return promises.',

  examples: [
    {
      title: 'Responsive sizes',
      blurb: 'sm, md, and lg cap the width against the viewport rather than fixing it, so a '
        + 'dialog fits a phone without a second layout. A button descriptor with action: "close" '
        + 'needs no handler of its own.',
      render: ({ cleanup }) => {
        const dialogs = ['sm', 'md', 'lg'].map((size) => new Dialog(null, {
          title: `${size.toUpperCase()} dialog`,
          size,
          content: `The ${size} preset demonstrates responsive maximum sizing.`,
          buttons: [{ label: 'Close', kind: 'primary', action: 'close', autofocus: true }]
        }));
        cleanup(() => dialogs.forEach((dialog) => dialog.destroy()));
        return dialogs.map((dialog, index) =>
          button({ label: `Open ${['sm', 'md', 'lg'][index]}`, onclick: () => dialog.open() }));
      }
    },
    {
      title: 'A form on a phone',
      blurb: 'fullscreen: "auto" fills the screen while the window is narrower than 640px; header and '
        + 'footer stay in place and the body scrolls. align: "start" sets a button apart from the '
        + 'answers, and updateButton() changes one in place. The title may be a node: here it carries '
        + 'a badge.',
      render: ({ cleanup, log }) => {
        const dialog = new Dialog(null, {
          title: h('span', { class: 'demo-row' }, 'New task', badge({ label: 'Draft' })),
          size: 'md',
          fullscreen: 'auto',
          content: h('div', { class: 'demo-stack' },
            h('label', { class: 'demo-field' }, h('span', {}, 'Title'), h('input', { autofocus: true })),
            h('label', { class: 'demo-field' }, h('span', {}, 'Description'), h('textarea', { rows: 5 }))),
          buttons: [
            {
              label: 'Save draft',
              align: 'start',
              action: () => {
                dialog.updateButton(0, { label: 'Draft saved' });
                log('draft saved');
              }
            },
            { label: 'Cancel', action: 'cancel' },
            {
              label: 'Create task',
              kind: 'primary',
              action: () => {
                dialog.updateButton(2, { busy: true });
                setTimeout(() => {
                  if (!dialog.isOpen()) return;
                  dialog.updateButton(2, { busy: false });
                  dialog.close('created');
                }, 1200);
              }
            }
          ],
          onclose: ({ detail }) => log(`close (${detail.result ?? 'dismissed'})`)
        });
        cleanup(() => dialog.destroy());
        return button({ label: 'New task…', kind: 'primary', onclick: () => dialog.open() });
      }
    },
    {
      title: 'A wizard built from views',
      blurb: 'addView() registers a named body, title, and button row; showView() swaps between '
        + 'them inside the one dialog. Nesting dialogs to make a wizard is what this avoids.',
      render: ({ cleanup }) => {
        const wizard = new Dialog(null, { title: 'Two-step wizard', size: 'sm' });
        wizard.addView('account', {
          title: 'Step 1 — Account',
          content: h('label', { class: 'demo-field' },
            h('span', {}, 'Account name'), h('input', { value: 'Acme GmbH' })),
          buttons: [
            { label: 'Cancel', action: 'cancel' },
            { label: 'Next', kind: 'primary', action: () => wizard.showView('review'), autofocus: true }
          ]
        });
        wizard.addView('review', {
          title: 'Step 2 — Review',
          content: h('p', { style: { margin: '0' } }, 'Review complete. Go back or finish.'),
          buttons: [
            { label: 'Back', action: () => wizard.showView('account') },
            { label: 'Finish', kind: 'primary', action: 'close', autofocus: true }
          ]
        });
        cleanup(() => wizard.destroy());
        return button({
          label: 'Start wizard',
          kind: 'primary',
          onclick: () => {
            wizard.showView('account');
            wizard.open();
          }
        });
      }
    },
    {
      title: 'Promise helpers',
      blurb: 'alert, confirm, and prompt replace the blocking browser primitives with awaitable '
        + 'dialogs that match the rest of the application. confirm resolves to a boolean, prompt '
        + 'to the string or null when dismissed. okLabel and cancelLabel name the buttons after '
        + 'the action instead of OK and Cancel.',
      render: ({ log }) => [
        button({
          label: 'alert',
          onclick: async () => {
            await Dialog.alert({ title: 'Saved', message: 'The record was saved.' });
            log('alert resolved');
          }
        }),
        button({
          label: 'confirm',
          onclick: async () => log(`confirm → ${await Dialog.confirm({
            title: 'Continue?',
            message: 'Confirm a regular action.'
          })}`)
        }),
        button({
          label: 'danger confirm',
          kind: 'danger',
          onclick: async () => log(`confirm → ${await Dialog.confirm({
            title: 'Delete record?',
            message: 'This demonstrates the danger action treatment.',
            okLabel: 'Delete',
            danger: true
          })}`)
        }),
        button({
          label: 'prompt',
          onclick: async () => log(`prompt → ${JSON.stringify(await Dialog.prompt({
            title: 'Name this view',
            message: 'Enter a short name.',
            value: 'Quarterly report',
            placeholder: 'View name',
            okLabel: 'Save view'
          }))}`)
        })
      ]
    },
    {
      title: 'Type to confirm',
      blurb: 'For a delete that cannot be undone, confirmText asks the reader to type the name '
        + 'first. Focus starts in the input, which is labelled "Type <name> to confirm"; the '
        + 'confirm button, and Enter, work only once the typed text matches exactly — spaces '
        + 'around it aside. Cancel and Escape resolve false as before.',
      render: ({ log }) => button({
        label: 'Delete project…',
        kind: 'danger',
        onclick: async () => log(`confirm → ${await Dialog.confirm({
          title: 'Delete project?',
          message: 'Website Redesign, its 48 tasks, and their files will be deleted for everyone. '
            + 'This cannot be undone.',
          confirmText: 'Website Redesign',
          okLabel: 'Delete project',
          danger: true
        })}`)
      })
    },
    {
      title: 'A confirmation that does the work',
      blurb: 'action runs when the reader confirms. The dialog stays open and busy until its promise '
        + 'settles, closes when it worked, and otherwise says why and lets the reader try again: here '
        + 'the first try fails. warning and consequences say what it means, and keys: true confirms '
        + 'with Mod+Enter from anywhere in the dialog.',
      render: ({ log }) => {
        const service = projectService();
        return button({
          label: 'Delete with its files…',
          kind: 'danger',
          onclick: async () => log(`confirm → ${await Dialog.confirm({
            title: 'Delete project?',
            message: 'Website Redesign will be deleted for everyone.',
            warning: 'This cannot be undone.',
            consequences: ['48 tasks and their comments', '112 files', 'The public link'],
            okLabel: 'Delete project',
            danger: true,
            keys: true,
            action: () => service.remove()
          })}`)
        });
      }
    }
  ]
};
