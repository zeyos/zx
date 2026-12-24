import { Composer, MenuButton, button, h } from '../../src/index.js';

// The agents "@" can mention. The composer filters them as the reader types; `items` may also be
// a function that answers a query itself, synchronously or with a Promise.
function agents() {
  return [
    { id: 'finance', label: 'Finance agent', description: 'Invoices, payments and cash forecasts', agent: { seed: 'agt-finance', tone: 'violet' } },
    { id: 'sales', label: 'Sales agent', description: 'Pipeline, quotes and renewals', agent: { seed: 'agt-sales', tone: 'orange', activity: 'working' } },
    { id: 'support', label: 'Support agent', description: 'Tickets, returns and replies', agent: { seed: 'agt-support', tone: 'teal' } }
  ];
}

// The commands "/" opens, as Launcher items. An item with `items` opens a page of its own; the
// application decides what a command does when the composer reports it.
function commands() {
  return [
    { id: 'summarize', label: 'Summarize the conversation', icon: 'list' },
    { id: 'reminder', label: 'Draft a payment reminder', icon: 'mail' },
    { id: 'prompts', label: 'Saved prompts', icon: 'book', placeholder: 'Search saved prompts', items: [
      { id: 'overdue', label: 'Overdue invoices', value: 'Which invoices are more than 14 days overdue?' },
      { id: 'forecast', label: 'Cash forecast', value: 'Forecast our cash position for the next four weeks.' },
      { id: 'churn', label: 'Accounts at risk', value: 'Which accounts have not ordered since the summer?' }
    ] }
  ];
}

// What the message is about: the records selected beside the conversation. `ref` is the
// application's own data; the composer hands it back in `send` without reading it.
function selection() {
  return [{ id: 'selection', label: '3 invoices', icon: 'file', ref: { invoices: [2041, 2042, 2045] } }];
}

// The models the picker in the composer's bar offers. Picking one updates the composer in place:
// its placeholder and note name the model, and what was written, attached and focused stays.
function models() {
  return [
    { ID: 'halden-3', name: 'Halden 3', description: 'Balanced for everyday work' },
    { ID: 'halden-3-swift', name: 'Halden 3 Swift', description: 'Fastest answers' },
    { ID: 'halden-3-deep', name: 'Halden 3 Deep', description: 'Reasons step by step first' }
  ];
}

// Further buttons in the bar. A boolean `pressed` makes a toggle; the composer only reports a
// press, and the application decides what it means — here, flipping the toggle.
function tools() {
  return [
    { id: 'web', label: 'Web search', icon: 'search', pressed: true },
    { id: 'parameters', label: 'Parameters', icon: 'gear' }
  ];
}

// How long the simulated agent below stays busy with each message, in milliseconds.
const RUN_MS = 4000;

// The records the action at the foot of the "@" list finds. An application opens its own picker here;
// the example takes the first record that matches what was typed.
function records() {
  return [
    { id: 'order-4711', label: 'Order 4711', description: 'Northwind, open' },
    { id: 'invoice-2041', label: 'Invoice 2041', description: 'Overdue since Monday' }
  ];
}

// Stands in for the application's upload. It reports the progress in percent, then calls `done`, or
// `failed` with the reason for a name that starts with "broken" the first time it is tried.
const tried = new WeakSet();
function upload(file, { progress, done, failed }) {
  let percent = 0;
  const timer = setInterval(() => {
    percent += 10;
    const breaks = file.name.startsWith('broken') && !tried.has(file) && percent > 50;
    if (percent < 100 && !breaks) {
      progress(percent);
      return;
    }
    clearInterval(timer);
    tried.add(file);
    if (breaks) failed('Connection lost');
    else done();
  }, 250);
  return () => clearInterval(timer);
}

export default {
  title: 'Composer',
  group: 'Agents',
  api: ['Composer'],
  blurb: 'The message box of an agent conversation: a growing text with Send and Stop, attachments '
    + 'that show their upload, @-mentions, / commands, context chips, messages that wait or queue, '
    + 'controls of your own, and voice messages.',
  examples: [
    {
      title: 'Chat composer',
      blurb: 'Enter sends and Shift+Enter breaks the line. Type @ to mention an agent and / on an '
        + 'empty text for commands; paste or drop files to attach them. Sending makes the agent '
        + 'busy: Send becomes Stop, and Escape in the text stops it too. The unsent text is kept '
        + 'as a draft across reloads.',
      layout: 'stack',
      width: '640px',
      render: ({ cleanup, log }) => {
        const composer = new Composer(null, {
          placeholder: 'Ask anything — @ to mention an agent, / for commands',
          attachments: true,
          mentions: { items: agents() },
          commands: commands(),
          context: selection(),
          draftKey: 'docs-composer',
          note: 'Agents ask before they send anything or change a record.',
          onsend: ({ detail }) => {
            const mentioned = detail.mentions.map((item) => item.label).join(', ') || 'no one';
            log(`send "${detail.text}" · ${detail.files.length} files · mentions ${mentioned} · context ${detail.context.map((chip) => chip.label).join(', ') || 'none'}`);
            composer.setBusy(true);
          },
          onstop: () => {
            log('stop');
            composer.setBusy(false);
          },
          onmention: ({ detail }) => log(`mention ${detail.item.label}`),
          oncommand: ({ detail }) => {
            log(`command ${detail.item.id}`);
            if (typeof detail.item.value === 'string') composer.setValue(detail.item.value).focus();
          },
          onattach: ({ detail }) => log(`attach ${detail.files.map((file) => file.name).join(', ')}`),
          onremove: ({ detail }) => log(`remove ${detail.kind} ${detail.id}`),
          onhistoryprevious: () => log('historyprevious')
        });
        cleanup(() => composer.destroy());
        return [
          composer.toElement(),
          h('div', { class: 'demo-row' },
            button({ label: 'Toggle busy', onclick: () => composer.setBusy(!composer.isBusy()) }),
            button({ label: 'Add context', onclick: () => composer.addContext({ id: 'quarter', label: 'Q3 report', icon: 'table' }) }),
            button({ label: 'Remove context', onclick: () => composer.removeContext('selection').removeContext('quarter') }))
        ];
      }
    },
    {
      title: 'Queued messages',
      blurb: 'With queue: true, the send key holds a message back while the agent works: send one, '
        + 'then send two more within the four seconds it stays busy. Each waits above the text with '
        + 'Edit and Remove, and each end of busy sends the first of them, with queued: true in its '
        + 'detail. Tab reaches a row, the arrow keys move between its two buttons, and Delete removes '
        + 'it. Stop keeps the queue, so the next message goes when the run has stopped; clearQueue() '
        + 'empties it. queueLimit: 3 refuses a fourth, and the hint says why.',
      layout: 'stack',
      width: '640px',
      render: ({ cleanup, log }) => {
        let run = 0;
        const composer = new Composer(null, {
          placeholder: 'Message the agent, and queue the next while it works',
          queue: true,
          queueLimit: 3,
          onsend: ({ detail }) => {
            log(`send "${detail.text}"${detail.queued ? ' · queued' : ''}`);
            composer.setBusy(true);
            run = setTimeout(() => composer.setBusy(false), RUN_MS);
          },
          onstop: () => {
            log('stop');
            clearTimeout(run);
            composer.setBusy(false);
          },
          onqueue: ({ detail }) => log(`queue "${detail.item.text}" · ${detail.items.length} waiting`),
          ondequeue: ({ detail }) => log(`dequeue "${detail.item.text}" · ${detail.reason} · ${detail.items.length} waiting`)
        });
        cleanup(() => {
          clearTimeout(run);
          composer.destroy();
        });
        return [
          composer.toElement(),
          h('div', { class: 'demo-row' }, button({ label: 'Clear queue', onclick: () => composer.clearQueue() }))
        ];
      }
    },
    {
      title: 'Files on their way',
      blurb: 'attach reports an id for each file, and setFile(id, …) says where its upload is: a '
        + 'percentage, a word of your own, or a failure with Retry. Send does not have to wait for '
        + 'it: press it while a file is uploading and the message goes by itself when the last one is '
        + 'ready. Changing the message or Escape takes it back. thumbnails draws pictures as '
        + 'themselves, and maxFileSize refuses a file over 5 MB by name.',
      layout: 'stack',
      width: '640px',
      render: ({ cleanup, log }) => {
        const running = new Map();
        const start = (id, file) => {
          composer.setFile(id, { status: 'uploading', progress: 0 });
          running.set(id, upload(file, {
            progress: (percent) => composer.setFile(id, { progress: percent }),
            done: () => composer.setFile(id, { status: 'ready' }),
            failed: (reason) => composer.setFile(id, { status: 'error', statusLabel: reason })
          }));
        };
        const composer = new Composer(null, {
          placeholder: 'Attach a file, and send without waiting for it',
          attachments: true,
          thumbnails: true,
          maxFileSize: 5_000_000,
          onattach: ({ detail }) => detail.attachments.forEach(({ id, file }) => start(id, file)),
          onretry: ({ detail }) => start(detail.id, detail.file),
          onremove: ({ detail }) => running.get(detail.id)?.(),
          onsend: ({ detail }) => log(`send "${detail.text}" · ${detail.attachments.map(({ file }) => file.name).join(', ') || 'no files'}`)
        });
        const example = (name, bytes = 48_000) => new File([new Uint8Array(bytes)], name);
        cleanup(() => {
          for (const stop of running.values()) stop();
          composer.destroy();
        });
        return [
          composer.toElement(),
          h('div', { class: 'demo-row' },
            button({ label: 'Attach a file', onclick: () => composer.addFiles([example('offer.pdf')]) }),
            button({ label: 'One that fails', onclick: () => composer.addFiles([example('broken-scan.pdf')]) }),
            button({ label: 'One too large', onclick: () => composer.addFiles([example('film.mov', 6_000_000)]) }))
        ];
      }
    },
    {
      title: 'Messages that wait',
      blurb: 'setHeld(true, { hint }) makes messages wait while the application gets something ready, '
        + 'without turning the text off: change the mode, then press Enter at once. The message stays '
        + 'in the box and goes when the mode is saved. In a shared conversation, '
        + 'setBusy(true, { stoppable: false }) stands for somebody else\'s run: Send stays Send and '
        + 'queues, and there is no Stop.',
      layout: 'stack',
      width: '640px',
      render: ({ cleanup, log }) => {
        let saving = 0;
        const composer = new Composer(null, {
          placeholder: 'Change the mode, and send right after',
          queue: true,
          onsend: ({ detail }) => log(`send "${detail.text}"${detail.queued ? ' · queued' : ''}`),
          onqueue: ({ detail }) => log(`queue "${detail.item.text}"`)
        });
        const other = button({
          label: 'Run by someone else',
          onclick: () => {
            const busy = !composer.isBusy();
            composer.setBusy(busy, { stoppable: false });
            other.setAttribute('aria-pressed', String(busy));
          }
        });
        other.setAttribute('aria-pressed', 'false');
        cleanup(() => {
          clearTimeout(saving);
          composer.destroy();
        });
        return [
          composer.toElement(),
          h('div', { class: 'demo-row' },
            button({
              label: 'Change the mode',
              onclick: () => {
                clearTimeout(saving);
                composer.setHeld(true, { hint: 'Saving the mode' }).focus();
                saving = setTimeout(() => composer.setHeld(false), 3000);
              }
            }),
            other)
        ];
      }
    },
    {
      title: 'Features of your own',
      blurb: 'mentions.actions puts rows at the foot of the @ list that do something instead of '
        + 'writing a mention: type @47 and pick "Find a record…". What was typed goes, the '
        + 'mentionaction event hands it over, and insertMention() writes what was found where the '
        + 'mention stood. addControl() adds one control to the bar, in its order, so two features '
        + 'need not know of each other; removeControl() takes it out again.',
      layout: 'stack',
      width: '640px',
      render: ({ cleanup, log }) => {
        const composer = new Composer(null, {
          placeholder: 'Type @47 to find a record',
          mentions: { items: agents(), actions: [{ id: 'find', label: 'Find a record…', icon: 'search' }] },
          onmentionaction: ({ detail }) => {
            log(`mentionaction ${detail.id} "${detail.query}"`);
            const found = records().find((record) => record.label.includes(detail.query)) ?? records()[0];
            composer.insertMention(found);
          },
          onsend: ({ detail }) => log(`send "${detail.text}" · mentions ${detail.mentions.map((item) => item.id).join(', ') || 'no one'}`)
        });
        const model = button({ label: 'Halden 3', kind: 'ghost', size: 'sm' });
        const mode = button({ label: 'Ask first', kind: 'ghost', size: 'sm' });
        composer.addControl(model, { order: 20 });
        const toggle = button({
          label: 'Toggle the mode control',
          onclick: () => {
            if (composer.getControls().includes(mode)) composer.removeControl(mode);
            else composer.addControl(mode, { order: 10 });
          }
        });
        composer.addControl(mode, { order: 10 });
        cleanup(() => composer.destroy());
        return [composer.toElement(), h('div', { class: 'demo-row' }, toggle)];
      }
    },
    {
      title: 'Tools and model',
      blurb: 'tools adds icon buttons to the bar, each reported as a tool event; a boolean pressed '
        + 'makes one a toggle, and setToolPressed() flips it. controls puts controls of your own at '
        + 'the end of the bar, before Send: here a ghost MenuButton that picks the model. The '
        + 'composer only places them, and never disables or destroys them. Picking another model '
        + 'calls update(), which changes the placeholder and note in place: the text, its caret and '
        + 'the focus stay.',
      layout: 'stack',
      width: '640px',
      render: ({ cleanup, log }) => {
        const first = models()[0];
        const picker = new MenuButton(null, { label: first.name, kind: 'ghost', placement: 'top-end' });
        const pick = (model) => {
          picker.setLabel(model.name);
          // The visible name, with what it chooses, for a screen reader.
          picker.toElement().setAttribute('aria-label', `Model: ${model.name}`);
          picker.setItems(models().map((entry) => ({
            label: entry.name, description: entry.description, value: entry.ID,
            role: 'menuitemradio', checked: entry.ID === model.ID
          })));
        };
        pick(first);
        const composer = new Composer(null, {
          placeholder: `Message ${first.name}`,
          note: `${first.name} can make mistakes. Check figures before you share them.`,
          tools: tools(),
          controls: [picker.toElement()],
          ontool: ({ detail }) => {
            if (typeof detail.tool.pressed === 'boolean') {
              composer.setToolPressed(detail.id, !detail.tool.pressed);
              log(`tool ${detail.id} ${detail.tool.pressed ? 'off' : 'on'}`);
            } else {
              log(`tool ${detail.id}`);
            }
          },
          onsend: ({ detail }) => log(`send "${detail.text}"`)
        });
        picker.on('select', ({ detail }) => {
          const model = models().find((entry) => entry.ID === detail.value) ?? first;
          pick(model);
          composer.update({
            placeholder: `Message ${model.name}`,
            note: `${model.name} can make mistakes. Check figures before you share them.`
          });
          log(`update ${model.name}`);
        });
        cleanup(() => {
          composer.destroy();
          picker.destroy();
        });
        return composer.toElement();
      }
    },
    {
      title: 'Voice messages',
      blurb: 'With voice: true, Record asks for the microphone and records, with the time beside it. '
        + 'Pressed again, it attaches the clip as an audio file ("Voice message 1.webm"); Esc throws '
        + 'it away. Each step arrives as a record event, and preventing the stopped one keeps the '
        + 'clip out, for an application that transcribes instead. Where the page cannot record, '
        + 'there is no button.',
      layout: 'stack',
      width: '640px',
      render: ({ cleanup, log }) => {
        const composer = new Composer(null, {
          placeholder: 'Type, or record a voice message',
          voice: true,
          onrecord: ({ detail }) => {
            const clip = detail.file ? ` ${detail.file.name} · ${detail.duration?.toFixed(1)} s` : '';
            log(`record ${detail.state}${clip}`);
          },
          onattach: ({ detail }) => log(`attach ${detail.files.map((file) => `${file.name} (${file.type})`).join(', ')}`),
          onsend: ({ detail }) => log(`send "${detail.text}" · ${detail.files.length} files`)
        });
        cleanup(() => composer.destroy());
        return composer.toElement();
      }
    },
    {
      title: 'Instruction style',
      blurb: 'With submitKey: \'mod+enter\', Enter breaks the line and Cmd+Enter (Ctrl+Enter '
        + 'elsewhere) sends, for longer instructions written over several lines. minRows: 3 keeps '
        + 'room for them from the start, and sendLabel names the button "Start task" (its word '
        + 'hides in a narrow composer, and stays its name).',
      layout: 'stack',
      width: '640px',
      render: ({ cleanup, log }) => {
        const composer = new Composer(null, {
          label: 'Instructions',
          placeholder: 'Describe the task for the agent',
          submitKey: 'mod+enter',
          hint: 'Enter adds a line',
          minRows: 3,
          maxRows: 8,
          sendLabel: 'Start task',
          oninput: ({ detail }) => log(`input ${detail.text.length} characters`),
          onsend: ({ detail }) => {
            log(`send ${detail.text.split('\n').length} lines`);
            composer.setBusy(true);
          },
          onstop: () => {
            log('stop');
            composer.setBusy(false);
          }
        });
        cleanup(() => composer.destroy());
        return composer.toElement();
      }
    }
  ]
};
