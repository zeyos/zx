import { button, buttonGroup, h, setButtonLabel } from '../../src/index.js';

// Colours a reader can give a space: names of the tone palette.
function tones() {
  return ['blue', 'teal', 'green', 'amber', 'red', 'violet'];
}

export default {
  title: 'Button',
  group: 'Inputs',
  blurb: 'Factories that return a real <button>, in four weights and two sizes.',

  examples: [
    {
      title: 'Shortcut hints',
      blurb: 'A visible hint also supplies aria-keyshortcuts and hover text. The application owns keyboard dispatch and must bind only shortcuts it supports.',
      render: ({ cleanup, log }) => {
        const action = button({ label: 'Apply', kind: 'primary', shortcut: {label: 'Alt+Enter', keys: 'Alt+Enter'}, onclick: () => log('Applied') });
        const handle = (event) => {
          if (event.altKey && event.key === 'Enter' && !event.repeat) { event.preventDefault(); action.click(); }
        };
        action.addEventListener('keydown', handle);
        cleanup(() => action.removeEventListener('keydown', handle));
        return action;
      }
    },
    {
      title: 'Kinds',
      blurb: 'Four weights for four jobs: the neutral default, one primary action per screen, '
        + 'danger for destructive work, and ghost for toolbars and dense rows.',
      render: ({ log }) => [
        button({ label: 'Default', onclick: () => log('default clicked') }),
        button({ label: 'Primary', kind: 'primary', icon: 'plus', onclick: () => log('primary clicked') }),
        button({ label: 'Danger', kind: 'danger', onclick: () => log('danger clicked') }),
        button({ label: 'Ghost', kind: 'ghost', onclick: () => log('ghost clicked') })
      ]
    },
    {
      title: 'Sizes and icons',
      blurb: 'An icon-only button needs a title: it becomes both the tooltip and the accessible '
        + 'name, since there is no label to read.',
      render: () => [
        button({ label: 'Medium', size: 'md', icon: 'settings' }),
        button({ label: 'Small', size: 'sm', icon: 'filter' }),
        button({ icon: 'reload', title: 'Reload' }),
        button({ label: 'Disabled', disabled: true })
      ]
    },
    {
      title: 'A label that changes',
      blurb: 'setButtonLabel() changes the words and the icon of the same button, so it keeps its '
        + 'focus while Follow becomes Stop following. A button that shows only an icon takes the new words as '
        + 'its accessible name and tooltip.',
      render: ({ log }) => {
        let following = false;
        const toggle = (event) => {
          following = !following;
          setButtonLabel(event.currentTarget, following ? 'Stop following' : 'Follow', { icon: following ? 'x' : 'plus' });
          log(following ? 'following' : 'not following');
        };
        let shown = true;
        const eye = button({
          icon: 'eye', title: 'Hide details', kind: 'ghost',
          onclick: () => {
            shown = !shown;
            setButtonLabel(eye, shown ? 'Hide details' : 'Show details', { icon: shown ? 'eye' : 'eye-slash' });
            log(eye.getAttribute('aria-label'));
          }
        });
        return [button({ label: 'Follow', icon: 'plus', onclick: toggle }), eye];
      }
    },
    {
      title: 'A long label in a narrow place',
      blurb: 'With truncate the button stops at its container and the label ends in an ellipsis. '
        + 'The whole label is the tooltip while it is cut, and always the accessible name.',
      render: () => h('div', { style: { inlineSize: '224px', display: 'grid', gap: 'var(--zx-space-2)' } },
        button({ label: 'New maintenance agreement template', icon: 'plus', truncate: true }),
        button({ label: 'New note', icon: 'plus', truncate: true }))
    },
    {
      title: 'A button you draw yourself',
      blurb: 'Inside a scope every button gets the look of a control. data-zx-bare on the button takes '
        + 'it away, height, padding, border and fill, and leaves the cursor and the focus ring, so a '
        + 'swatch stays 24 pixels and needs no rules that undo anything.',
      render: ({ log }) => tones().map((tone) => h('button', {
        type: 'button',
        'data-zx-bare': '',
        ariaLabel: tone,
        style: {
          inlineSize: '24px', blockSize: '24px', borderRadius: '50%',
          backgroundColor: `var(--zx-color-tone-${tone}-solid)`
        },
        onclick: () => log(`colour → ${tone}`)
      }))
    },
    {
      title: 'Joined group',
      blurb: 'buttonGroup welds buttons into one control for mutually exclusive choices, so they '
        + 'read as a single segmented switch rather than three separate actions.',
      render: () => buttonGroup([
        button({ label: 'List', size: 'sm' }),
        button({ label: 'Grid', size: 'sm', kind: 'primary' }),
        button({ label: 'Map', size: 'sm' })
      ])
    },
    {
      title: 'Segmented view switch',
      blurb: 'A group whose buttons are toggles: the one you are in carries aria-pressed="true". '
        + 'It is a mode, not a pick, so it stays neutral — a stronger fill and a frame set it apart '
        + 'from its neighbours in both themes.',
      render: ({ log }) => {
        const select = (chosen) => segments.forEach((segment) => {
          segment.setAttribute('aria-pressed', String(segment === chosen));
        });
        const segments = ['Day', 'Week', 'Month'].map((label) => button({
          label,
          onclick: (event) => {
            select(event.currentTarget);
            log(`view → ${label}`);
          }
        }));
        select(segments[1]);
        return buttonGroup(segments);
      }
    }
  ]
};
