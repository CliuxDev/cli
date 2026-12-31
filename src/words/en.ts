// SPDX-License-Identifier: Apache-2.0
type Facts = Record<string, string | number>
const many = (count: number, one: string, more = `${one}s`) => `${count} ${count === 1 ? one : more}`

/**
 * Every sentence the program says, in English. `tr.ts` holds the same keys.
 * Names of commands, flags and refusals, and everything in `--json`, are not
 * sentences and stay as they are.
 */
export const en = {
  failed: 'Not done.',
  next: 'Next:',

  help: {
    about: 'Cliux from the terminal: build plugins, check page code, try form deliveries.',
    usage: 'Usage:',
    command: 'command',
    flags: 'flags',
    flagsTitle: 'Flags',
    commands: 'Commands',
    everywhere: 'With every command',
    examples: 'Examples',
    unless: 'if left out:',
    more: 'More about one: cliux <command> --help',
    shared: { help: 'Show the help of a command', json: 'Answer with one JSON document, for a program', lang: 'Speak this language', version: 'Show the version' },
  },

  commands: {
    'plugins init': {
      summary: 'Start a new plugin in a folder of its own',
      input: { folder: 'Where to put it; named after the plugin if left out', name: 'What the plugin is called', kind: 'What it shows: something on a page, a screen in the console, or both' },
    },
    'plugins dev': {
      summary: 'Try a plugin on this computer, without an account',
      input: { folder: 'The folder of the plugin', port: 'The port of the page; the first free one from 4600 if left out', open: 'Open the page in your browser' },
    },
    'plugins check': {
      summary: 'Check a plugin the way the upload does',
      input: { folder: 'The folder of the plugin', slug: 'The id the plugin has on Cliux', after: 'The last version you uploaded' },
    },
    'plugins pack': {
      summary: 'Check a plugin and pack it for the upload',
      input: { folder: 'The folder of the plugin', out: 'The zip to write; <id>-<version>.zip if left out', slug: 'The id the plugin has on Cliux', after: 'The last version you uploaded' },
    },
    'code check': {
      summary: 'Check page code before it reaches a site',
      input: { folder: "The folder of the site's code" },
    },
    'webhooks send': {
      summary: 'Send a signed test delivery to a program on this computer',
      input: { url: 'The address of your program, on this computer', body: 'A JSON file to send in place of the example', dryRun: 'Show what would be sent, and send nothing' },
    },
    'webhooks verify': {
      summary: 'Check the signature of a delivery you received',
      input: { signature: 'What the X-Cliux-Signature header held', body: 'The file with the body as it came; - for standard input', tolerance: 'How old it may be, in seconds; 0 takes only this second' },
    },
    doctor: { summary: 'Look at this computer for what the program needs', input: {} },
    completion: { summary: 'Write a script that completes commands with the Tab key', input: { shell: 'Your shell' } },
    commands: { summary: 'List every command; with --json, with its input and output', input: {} },
  },

  usage: {
    unknownCommand: (said: string) => (said ? `There is no command "${said}".` : 'A command is missing.'),
    groupAlone: (group: string) => `"${group}" needs a word after it.`,
    unknownFlag: (flag: string, close: string | null) => `There is no flag ${flag} here.${close ? ` Did you mean ${close}?` : ''}`,
    flagValue: (flag: string) => `The value of ${flag} is missing, or it takes none.`,
    tooMany: (word: string) => `"${word}" is one word too many.`,
    missing: (name: string) => `${name} is missing.`,
    oneOf: (name: string, choices: string) => `${name} is one of: ${choices}.`,
    badValue: (name: string, value: string) => `"${value}" does not fit ${name}.`,
  },

  refusals: {
    usage: ({ what }: Facts) => String(what),
    cancelled: () => 'You stopped it. Nothing was changed.',
    unexpected: ({ report }: Facts) => `Something went wrong in the program itself. A report is in ${report}. It was sent to nobody; attach it if you write to us.`,
    check_failed: ({ count }: Facts) => `${many(Number(count), 'thing')} to put right.`,
    check_unavailable: ({ why }: Facts) => `It could not be checked: ${why}`,
    folder_not_empty: ({ folder }: Facts) => `There is something in ${folder} already. Name another folder.`,
    folder_missing: ({ folder }: Facts) => `There is no folder ${folder}.`,
    cannot_write: ({ file, why }: Facts) => `${file} could not be written: ${why}`,
    manifest_invalid: ({ why }: Facts) => `manifest.json cannot be used yet: ${why}`,
    port_in_use: ({ port }: Facts) => `Another program uses port ${port}.`,
    not_local: ({ url }: Facts) => `${url} is not on this computer. A test delivery goes to localhost only.`,
    no_answer: ({ url, why }: Facts) => `Nothing answered at ${url}: ${why}`,
    receiver_refused: ({ status }: Facts) => `Your program answered ${status}. Cliux counts only 200 to 299 as received.`,
    signature_mismatch: ({ why }: Facts) => String(why),
    not_healthy: ({ names }: Facts) => `To put right: ${names}.`,
  },

  init: {
    name: 'What is the plugin called?',
    nameExample: 'Price list',
    nameLength: '2 to 60 letters',
    kind: 'What does it show?',
    kinds: { both: 'Something on a page, and a screen in the console to manage it', widget: 'Something on a page', console: 'A screen in the console' },
    noSlug: (name: string) => `"${name}" gives no id of at least 3 letters or digits, or one that Cliux keeps for itself. Choose another name.`,
    done: (name: string, folder: string) => `${name} is ready in ${folder}.`,
    next: 'Next:',
  },

  check: {
    errors: 'Keeps the version out',
    warnings: 'The reviewer will see',
    advice: 'The upload does not look at this, a visitor will',
    leftOut: (names: string) => `Not in the zip: ${names}`,
    taken: (name: string, version: string, files: number, kib: number) => `The upload takes ${name} ${version}: ${many(files, 'file')}, ${kib} KiB.`,
    finding: (what: string): string => what,
  },

  pack: {
    needsZip: '--out names a file that ends in .zip.',
    notInside: 'Write the zip outside the folder of the plugin, or it goes into the next one.',
    otherFile: 'a file that is no zip has this name',
    done: 'Packed:',
  },

  dev: {
    ready: 'Your plugin is at',
    stop: 'It follows every change you save. Ctrl+C stops it.',
    changed: (errors: number, warnings: number) => `Changed. ${errors ? `${many(errors, 'thing')} to put right.` : 'The upload would take it.'}${warnings ? ` ${many(warnings, 'warning')}.` : ''}`,
  },

  devPage: {
    surface: 'What to show',
    widget: 'On the page',
    console: 'In the console',
    width: 'Width',
    computer: 'Computer',
    phone: 'Phone',
    reload: 'Reload',
    broken: 'manifest.json cannot be used yet',
    settings: 'Settings',
    mode: 'Where it is shown',
    modes: { published: 'On the published site', editor: 'In the editor', preview: 'In the preview' },
    mood: 'How Cliux answers',
    moods: { normal: 'As usual', slow: 'After 3 seconds', silent: 'Not at all', 'read-only': 'The person may only look', full: 'The storage is full', failing: 'With an error' },
    upload: 'Upload',
    taken: 'The upload would take it.',
    errors: 'Keeps the version out',
    warnings: 'The reviewer will see',
    advice: 'A visitor will notice',
    data: 'Saved data',
    noData: 'Nothing yet',
    clearData: 'Delete all',
    log: 'Calls',
    unanswered: 'no answer',
    offered: 'The plugin offers a link:',
    close: 'Close',
    siteName: 'Example site',
  },

  code: {
    errors: 'To put right',
    warnings: 'Worth a look',
    nothing: 'There is no code here.',
    clean: (files: number) => `${many(files, 'file')}, nothing to put right.`,
    noElements: 'The names of the elements were not checked: this folder does not know the pages of the site.',
    rules: {
      syntax: ({ why }: Facts) => `does not run: ${why}`,
      too_large: ({ kb, most }: Facts) => `is ${kb} KB, over ${most} KB`,
      module_name: ({ name }: Facts) => `"${name}" is no name for a module: up to 60 letters, digits, dot, hyphen and _, no folders`,
      secret: ({ whose }: Facts) => `holds a key (${whose}). Every visitor can read the code of a page; delete the key where it was made`,
      import_backend: ({ from }: Facts) => `imports ${from}. Code on the server cannot be used from here`,
      import_unknown: ({ from }: Facts) => `imports ${from}. A page can import only from public/`,
      import_missing: ({ from }: Facts) => `imports ${from}, and there is no such file`,
      unknown_call: ({ call }: Facts) => `${call} does not exist`,
      unknown_kind: ({ kind, kinds }: Facts) => `$w('${kind}') finds nothing. An element is '#its name', a kind is one of: ${kinds}`,
      unknown_element: ({ element }: Facts) => `there was no element ${element} when the code was last fetched`,
      link: () => 'is a link to another file. It is not read and not sent',
    },
  },

  webhook: {
    needsSecret: (name: string) => `Put the signing secret of the connection into ${name}. It is never taken as a flag.`,
    badBody: (file: string, why: string) => `${file} cannot be used: ${why}`,
    needsBody: 'Give the body with --body <file>, or pipe it in.',
    tooSlow: (seconds: number) => `no answer within ${seconds} seconds`,
    sent: (url: string, status: number, milliseconds: number) => `${url} answered ${status} in ${milliseconds} ms.`,
    valid: (seconds: number) => `The signature is right. It was signed ${many(seconds, 'second')} ago.`,
    verdicts: {
      valid: '',
      not_a_signature: 'This is not a signature of Cliux. It looks like t=1767200000,v1=...',
      other_secret_or_body: 'The signature does not fit. Either the secret is another one, or the body is not the one that came, to the byte.',
      too_old: 'The signature is right, but too old. Somebody may be sending an old delivery again.',
      from_the_future: 'The signature is right, but from the future. Check the clock of this computer.',
    },
  },

  doctor: { cliux: 'cliux', node: 'Node', system: 'System', files: 'Files of the program', settings: 'Folder for settings', language: 'Language', terminal: 'Terminal', proxy: 'Proxy', certificates: 'Extra certificates' },
}
