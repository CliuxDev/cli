// SPDX-License-Identifier: Apache-2.0
import { typed } from '../cli/text.ts'
import { KINDS } from '../content/kinds.ts'
import { whyOf } from './why.ts'

type Facts = Record<string, string | number>
/** A website that is called what its site is called is named once. */
const placed = (website: string, site: string) => (website === site ? `"${site}"` : `"${website}" of ${site}`)
const many = (count: number, one: string, more = `${one}s`) => `${count} ${count === 1 ? one : more}`

// What the same flag means in every command that takes it.
const SITE = 'The site, by its name or id, in place of the one this folder is for'
const WEBSITE = 'The website, by its name or id'
const YES = 'Go on without asking'
const SITES = 'These sites, by name or id, with commas between them'
const ALL_SITES = 'Every site this computer may reach'
const SLUG = 'The id the plugin has on Cliux, in place of the one in manifest.json here'
const AGENCY = 'The agency that makes it, by its name or id'
const DRY = 'Only say what would be done; nothing is changed'
const WAITING = { wait: 'Wait until it is approved and live', timeout: 'How many minutes to wait', open: 'Open the page to approve it on in your browser' }
const NOT_FOUND = {
  website: 'That website is no longer there.',
  page: 'There is no such page, or more than one is called that.',
  item: 'The collection of that page has no such item.',
  version: 'There is no such version.',
  approval: 'This computer asked for nothing by that name.',
  form: 'There is no such form here, or more than one is called that.',
  change: 'The command line made no such change here in the last 30 days.',
  plugin: 'The agency has no plugin by that id.',
  page_file: 'A file belongs to no page of the website. `cliux code pull` lists the file each page has.',
}

/** Why a file could not be written, and why Cliux could not be reached: what the codes of a computer mean. */
const NO_ACCESS = 'you may not write there. Change who may, or use another folder'
const NOT_WRITTEN = { EACCES: NO_ACCESS, EPERM: NO_ACCESS, EROFS: 'nothing can be written on that disk. Use another folder', ENOSPC: 'the disk is full. Make room and run it again', ENOTDIR: 'a file has the name of one of its folders. Move it away', EISDIR: 'a folder has this name. Move it away', link: 'a link there leads somewhere else. Put a folder in its place', moved: 'it was changed a moment ago' }
const NO_NAME = 'its address could not be looked up'
const BETWEEN = 'something on this network stands in between. Put its certificate into a file and name it in NODE_EXTRA_CA_CERTS'
const NOT_REACHED = { ENOTFOUND: NO_NAME, EAI_AGAIN: NO_NAME, ENETUNREACH: 'there is no network', EHOSTUNREACH: 'there is no network', ETIMEDOUT: 'it took too long', UND_ERR_CONNECT_TIMEOUT: 'it took too long', ECONNREFUSED: 'the connection was refused', ECONNRESET: 'the connection broke', UND_ERR_SOCKET: 'the connection broke', SELF_SIGNED_CERT_IN_CHAIN: BETWEEN, DEPTH_ZERO_SELF_SIGNED_CERT: BETWEEN, UNABLE_TO_GET_ISSUER_CERT_LOCALLY: BETWEEN, UNABLE_TO_VERIFY_LEAF_SIGNATURE: BETWEEN }

const HISTORY = {
  no_git: () => 'this folder is in no Git repository, or in one without a commit.',
  uncommitted: () => 'that was sent from changes that were never committed as they were.',
  shallow: () => 'this copy of the repository has only part of its history.',
  unknown: (commit: string) => `commit ${commit} is not in this repository.`,
}

// What somebody has to know before they use a command and cannot see from its flags.
const ABOUT = {
  publish: `What goes live is everything that is saved on the website, whoever saved it: --dry-run lists it. The command ends as soon as it has the page to approve it on; --wait stays until visitors see the result.`,
  pluginsTest: `The site is one of the agency that makes the plugin. The first time this computer changes a site it asks whether it is the right one; where nobody can answer, say so before it with: cliux link --site <site>`,
  codePush: `The files lie where "cliux code pull" puts them:

  code/masterPage.js        runs on every page
  code/pages/<page>.js      runs on that page
  code/public/<name>.js     what several of them share: export it here,
                            and there: import { price } from 'public/<name>'

A new file in code/public/ is a new module. A page is made in the editor, and its file is there from then on.`,
  contentPush: `What is new is a new file, and has no id. A post is content/posts/<address>.md:

  ---
  title: Rye bread
  ---

  Its text, in Markdown.

An item is one more { "values": { … } } in content/collections/<name>/items.json; fields.json beside it says what it can hold. A product is content/products/<name>.json, made like the others there. A line [[keep …]] in a post stands for something a text cannot hold: leave it in its place.`,
}

/**
 * Every sentence the program says, in English. `tr.ts` holds the same keys.
 * Names of commands, flags and refusals, and everything in `--json`, are not
 * sentences and stay as they are.
 */
export const en = {
  failed: 'Not done.',
  stopped: 'Stopped.',
  next: 'Next:',

  yes: 'Yes',
  no: 'No',

  /** How long something took. */
  spent: (seconds: number): string => (seconds >= 60 ? `${Math.floor(seconds / 60)} min ${Math.floor(seconds % 60)} s` : Number.isInteger(seconds) ? `${seconds} s` : `${Math.max(0.1, seconds).toFixed(1)} s`),

  /** Under a question, and what came of it. */
  asked: {
    agree: (yes: string, no: string) => `${yes} is yes, ${no} is no. Enter takes the one that is marked.`,
    choose: 'Arrows and Enter. Esc stops it.',
    find: 'Write to find one. Arrows and Enter. Esc stops it.',
    write: 'Enter goes on. Esc stops it.',
    search: 'Find:',
    nothing: 'Nothing is called that.',
    more: (count: number) => `and ${count} more`,
    left: 'stopped',
  },

  /** What the program is doing, while somebody waits for it. */
  doing: {
    asking: 'Asking Cliux',
    sending: 'Telling Cliux',
    again: (tried: number, tries: number) => `The connection broke. Trying again (${tried} of ${tries})`,
    later: (seconds: number) => `Cliux is busy. Trying again in ${many(seconds, 'second')}`,
    each: (at: number, all: number, name: string) => `${at} of ${all}: ${name}`,
    reading: 'Reading the website',
    sendingCode: 'Sending the code',
    sendingContent: 'Sending the content',
    rehearsing: 'Trying it on Cliux, without changing anything',
    uploading: 'Uploading',
  },
  /** The same, when it is over. */
  did: {
    compared: 'Compared with Cliux',
    rehearsed: 'Tried on Cliux, and all of it would be taken',
  },

  help: {
    about: 'Cliux from the terminal: your sites, their code and content, and plugins.',
    usage: 'Usage:',
    command: 'command',
    flags: 'flags',
    flagsTitle: 'Flags',
    commands: 'Commands',
    everywhere: 'With every command',
    examples: 'Examples',
    unless: 'if left out:',
    value: 'value',
    /** What stands on the line without a flag, by its name in the program. */
    places: { change: 'change', deliveries: 'deliveries', files: 'files', folder: 'folder', form: 'form', name: 'name', page: 'page', search: 'search', shell: 'shell', source: 'source', url: 'url', version: 'version', what: 'what' } as Record<string, string>,
    more: `More about one: ${typed('cliux <command> --help')}`,
    list: `A line about each: ${typed('cliux commands')}`,
    groups: { start: 'Start', code: 'Code', content: 'Content', live: 'Going live', plugins: 'Plugins', records: 'Records', tools: 'Tools' },
    /** What the number under `approval` means, for whoever reads the list of commands as a program. */
    approval: {
      1: 'Reads, or changes only this computer or a draft on Cliux. It asks nothing.',
      2: 'Shows what it is about to change and asks; --yes answers. The first time a site is changed from this computer it asks for that site as well, which its name in `cliux link` or in --sites answers and --yes does not.',
      3: 'Takes effect at once, without a publish: --allow-live says that this is wanted, beside --yes.',
      4: 'What visitors will see waits for a person, who approves it on a page of Cliux. No flag does. Drafts are only asked about, as under 2, and what needs no publish is sent as under 3.',
    },
    shared: { help: 'Show the help of a command', json: 'Answer with one JSON document, for a program', lang: 'Speak this language', version: 'Show the version', profile: 'Use this account of yours, for this one command' },
  },

  commands: {
    login: { summary: 'Sign in, in your browser', input: { port: 'The port your browser comes back to; any free one if left out' } },
    logout: { summary: 'Sign this computer out', input: { all: 'Every account on this computer' } },
    whoami: { summary: 'Show who you are signed in as, and what this may reach', input: {} },
    'profiles list': { summary: 'List the accounts on this computer', input: {} },
    'profiles use': { summary: 'Choose the account the next commands use', input: { name: 'The name of the account' } },
    'sites list': { summary: 'List the sites you chose for this computer', input: { search: 'Only sites and websites with this in their name' } },
    link: { summary: 'Say which website this folder is for', input: { site: 'The site, by its name or id', website: 'The website, by its name or id' } },
    status: {
      summary: 'Show whether a website is live, and what is not live yet',
      input: { site: SITE, website: WEBSITE, sites: SITES, allSites: 'Every website this computer may reach, one line each' },
    },
    open: { summary: 'Open the website, its console or its editor in your browser', input: { what: 'What to open: console, editor or site', site: SITE, website: WEBSITE } },
    preview: {
      summary: 'Make a link that shows what is saved to whoever has it',
      input: { page: 'The page it opens at, by its address or name; the home page if left out', days: 'How many days it works', dryRun: DRY, yes: YES, site: SITE, website: WEBSITE },
    },
    publish: {
      summary: 'Ask for what is saved to go live; you approve it on Cliux',
      about: ABOUT.publish,
      input: { ...WAITING, dryRun: 'Only list what would go live', site: SITE, website: WEBSITE },
    },
    'versions list': { summary: 'List the last times the website was published', input: { site: SITE, website: WEBSITE } },
    rollback: {
      summary: 'Ask for an earlier version to go live again; you approve it on Cliux',
      input: { version: 'Its number; see: cliux versions list', ...WAITING, dryRun: DRY, site: SITE, website: WEBSITE },
    },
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
      input: { folder: 'The folder of the plugin', out: 'The zip to write; <id>-<version>.zip beside the folder of the plugin if left out', slug: 'The id the plugin has on Cliux', after: 'The last version you uploaded' },
    },
    'plugins create': {
      summary: 'Make the plugin of this folder one of your agency, on Cliux',
      input: { folder: 'The folder of the plugin', slug: 'Its id on Cliux; the one in manifest.json if left out', name: 'What it is called; the name in manifest.json if left out', agency: AGENCY, dryRun: DRY },
    },
    'plugins upload': {
      summary: 'Check a plugin and upload it as a new version',
      input: { source: 'The folder of the plugin, or a zip of it', dryRun: DRY, slug: SLUG, agency: AGENCY },
    },
    'plugins test': {
      summary: 'Put a version on a site of your agency, for the people who sign in there',
      about: ABOUT.pluginsTest,
      input: { version: 'Its number; the newest one if left out', site: 'The site, by its name or id', remove: 'Take it off the site again', dryRun: DRY, yes: YES, slug: SLUG, agency: AGENCY },
    },
    'plugins submit': {
      summary: 'Send a version to the Cliux review team',
      input: { version: 'Its number; the newest draft if left out', dryRun: DRY, yes: YES, slug: SLUG, agency: AGENCY },
    },
    'plugins withdraw': {
      summary: 'Take a version back from the review team',
      input: { version: 'Its number; the one in review if left out', dryRun: DRY, yes: YES, slug: SLUG, agency: AGENCY },
    },
    'plugins publish': {
      summary: 'Ask for an approved version to go live; you confirm it on Cliux',
      input: { version: 'Its number; the newest approved one if left out', ...WAITING, dryRun: DRY, slug: SLUG, agency: AGENCY },
    },
    'plugins status': { summary: 'Show where each version stands and what the reviewers wrote', input: { slug: SLUG, agency: AGENCY } },
    'plugins list': { summary: 'List the plugins your agency makes', input: { agency: 'Only this agency, by its name or id' } },
    'code pull': {
      summary: "Bring the website's code into this folder",
      input: { overwrite: 'Take what is on Cliux, also where the file was changed here' },
    },
    'code diff': {
      summary: 'Show how the code here differs from the one on Cliux',
      input: { files: 'Only these files or folders' },
    },
    'code push': {
      summary: 'Send the code that was changed here to Cliux, all of it or none',
      about: ABOUT.codePush,
      input: {
        files: 'Only these files or folders',
        sites: 'Send these modules to exactly these sites, by name or id, with commas between them; the site of this folder only if it is named too',
        deleteModule: 'Delete a module on Cliux whose file is gone here',
        replaceOnline: 'Write over what was changed on Cliux; takes the word `code diff` ends with',
        unchecked: 'Send it although there is something to put right',
        dryRun: 'Only list what would be sent',
        yes: YES,
      },
    },
    'content pull': {
      summary: "Bring the site's content into this folder: posts, items, products, translations, moved addresses, menu, search texts",
      input: { what: `Only these: ${KINDS.join(', ')}`, overwrite: 'Take what is on Cliux, also where the entry was changed here' },
    },
    'content diff': {
      summary: 'Show how the content here differs from the one on Cliux',
      input: { what: 'Only these kinds, files or folders' },
    },
    'content push': {
      summary: 'Send the content that was changed here to Cliux, and say when each takes effect',
      about: ABOUT.contentPush,
      input: {
        what: 'Only these kinds, files or folders',
        replaceOnline: 'Write over what was changed on Cliux; takes the word `content diff` ends with',
        allowLive: 'Send what takes effect at once too, without a publish: products, moved addresses, words of the shop',
        dryRun: 'Try it on Cliux and list what would be sent; nothing is changed',
        yes: YES,
        ...WAITING,
      },
    },
    'seo review': {
      summary: 'Show what a search engine would miss on the saved pages: titles, descriptions, texts for pictures',
      input: { site: SITE, website: WEBSITE, sites: SITES, allSites: ALL_SITES },
    },
    export: {
      summary: 'Write the pages, the code and the content into a folder, to keep; it cannot be put back',
      input: { folder: 'A new folder; named after the site and the day if left out', site: SITE, website: WEBSITE },
    },
    'changes list': {
      summary: 'List what the command line changed on a site in the last 30 days',
      input: { limit: 'How many, the newest first', site: SITE },
    },
    'changes undo': {
      summary: 'Put back what one of those changes was before',
      input: { change: 'Its id; see: cliux changes list', allowLive: 'Also where it takes effect at once, without a publish', dryRun: 'Try it on Cliux and say what would go back; nothing is changed', yes: YES, site: SITE },
    },
    'deliveries list': {
      summary: 'List what the forms of a site sent to other programs, and what did not get through',
      input: { form: 'Only this form, by its name or id', state: 'Only these: waiting, sent or failed', limit: 'How many of each site, the newest first', site: SITE, sites: SITES, allSites: ALL_SITES },
    },
    'deliveries resend': {
      summary: 'Send again what did not get through',
      input: { deliveries: 'Their ids; see: cliux deliveries list', allFailed: 'All that failed', form: 'With --all-failed: only those of this form', site: SITE, dryRun: 'Only list what would be sent', yes: YES },
    },
    'agents setup': { summary: 'Show how to connect an AI app on this computer to Cliux', input: {} },
    'code check': {
      summary: 'Check page code before it reaches a site',
      input: { folder: "The folder of the site's code" },
    },
    dev: {
      summary: 'Open the website on this computer, with the code of this folder in it',
      input: { port: 'The port of the website; the first free one from 4600 if left out', open: 'Open it in your browser' },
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
    commands: { summary: 'List every command, or tell all about one', input: { name: 'A command, or the first word of several', full: 'With --json: all about every command' } },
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
    notTogether: (one: string, other: string) => `${one} and ${other} do not go together.`,
  },

  /** After everything else, at most once a day. `how` is a command. */
  newer: (version: string, how: string) => `Cliux ${version} is out. To get it: ${how}`,

  refusals: {
    usage: ({ what }: Facts) => String(what),
    cancelled: ({ waits }: Facts): string => (waits ? `You stopped the waiting. What was asked for goes on. To see where it is: ${waits}` : 'You stopped it. Nothing was changed.'),
    unexpected: ({ report }: Facts) => `Something went wrong in the program itself. A report is in ${report}. It was sent to nobody; attach it if you write to us.`,
    check_failed: ({ count }: Facts) => `${many(Number(count), 'thing')} to put right.`,
    check_unavailable: ({ why }: Facts) => `It could not be checked: ${why}`,
    folder_not_empty: ({ folder }: Facts) => `There is something in ${folder} already. Name another folder.`,
    folder_missing: ({ folder }: Facts) => `There is no folder ${folder}.`,
    cannot_write: ({ file, why }: Facts) => `${file} could not be written: ${whyOf(NOT_WRITTEN, why)}.`,
    manifest_invalid: ({ why }: Facts) => `manifest.json cannot be used yet: ${why}`,
    port_in_use: ({ port }: Facts) => `Another program uses port ${port}. Close it, or name another port with --port.`,
    not_local: ({ url }: Facts) => `${url} is not on this computer. A test delivery goes to localhost only.`,
    no_answer: ({ url, why }: Facts) => `Nothing answered at ${url}: ${whyOf(NOT_REACHED, why)}. Start your program first.`,
    receiver_refused: ({ status }: Facts) => `Your program answered ${status}. Cliux counts only 200 to 299 as received.`,
    signature_mismatch: ({ why }: Facts) => String(why),
    not_healthy: ({ names }: Facts) => `To put right: ${names}.`,
    not_linked: () => 'This folder is not linked to a website yet. Link it, or name one with --site.',
    linked_elsewhere: ({ file }: Facts) => `This folder holds the code of another website, as ${file} says. Use another folder, or delete that file first.`,
    project_invalid: ({ file, why }: Facts) => `${file} cannot be used: ${why}. Put it back as it was, or delete it and begin anew.`,
    local_changes: ({ count, what }: Facts) => `${what === 'entry' ? many(Number(count), 'entry was', 'entries were') : many(Number(count), 'file was', 'files were')} changed here and on Cliux. Nothing was written. Look at the difference, then take what is on Cliux with --overwrite, or send yours.`,
    unsafe_name: ({ name }: Facts) => `A module on Cliux is called "${name}", and this computer cannot keep a file by that name beside the others. Rename it in the code panel. Nothing was written.`,
    changed_online: ({ count, what }: Facts) => `${what === 'entry' ? `${many(Number(count), 'entry was', 'entries were')} changed` : count ? `${many(Number(count), 'file was', 'files were')} changed` : 'It was changed'} on Cliux, and what is here does not have that yet. Nothing was sent.`,
    older_commit: ({ commit }: Facts) => `What is on Cliux was sent from a commit${commit ? ` (${commit})` : ''} that is not part of what you have here, so yours may be older. Nothing was sent.`,
    history_needed: ({ how, commit }: Facts) => `It cannot be told whether yours is newer than what is on Cliux: ${HISTORY[how as keyof typeof HISTORY](String(commit))} Nothing was sent.`,
    live_change: ({ count }: Facts) => `${many(Number(count), 'of these takes', 'of these take')} effect at once, without a publish. Nothing was changed. If that is what you want, add --allow-live.`,
    partly_sent: ({ why, done, left }: Facts) => `It stopped part of the way: ${why} Done: ${done}. Not done: ${left}. Run it again to send the rest.`,
    module_in_use: ({ module, files }: Facts) => `${module} is still imported by: ${files}. Take the import out there first. Nothing was sent.`,
    too_large: ({ what, file, kb, most }: Facts) => (what === 'file' ? `${file} is ${kb} KB. One file holds ${most} KB at most. Nothing was sent.` : `That is more than ${most} KB at once. Name some of the files, and send the others after them.`),
    unsupported_page: () => 'The pages of this website are made in a way the command line cannot work with yet. Change them in the editor.',
    stopped_at: ({ website, why, done, left }: Facts) => `It stopped at "${website}": ${why} Done before it: ${done}. Not done: ${left}.`,
    site_unconfirmed: ({ site }: Facts) => `Nothing on "${site}" was ever changed from this computer. Link its folder first, so that it is certain which site is meant.`,
    not_signed_in: () => 'You are not signed in here, or this sign-in has ended.',
    login_cancelled: () => 'Nobody said yes in the browser, so you are not signed in.',
    code_expired: () => 'The yes from the browser was too old or used before. Sign in again.',
    access_denied: ({ message }: Facts) => String(message ?? 'Your account may not do this there. Whoever the place belongs to can allow it.'),
    read_only: () => 'You let this computer only look. Sign in again and allow changes.',
    place_closed: () => 'The command line is switched off there. Whoever the place belongs to can switch it on, on the command line page of its settings.',
    place_not_allowed: () => 'This sign-in may not reach that place. Sign in again and choose it, or use another account.',
    not_found: ({ what }: Facts) => NOT_FOUND[what as keyof typeof NOT_FOUND] ?? 'What you named is not there.',
    not_published: ({ website }: Facts) => `${website} is not live yet, so there is nothing to open.`,
    nothing_changed: () => 'Everything saved is live already. There is nothing to publish.',
    draft_changed: () => 'Something was saved while you were looking. Run it again to see it.',
    terms_needed: ({ url }: Facts) => `The owner of the agency has to accept the developer agreement first: ${url}`,
    slug_taken: () => 'Another plugin has this id. Choose another one, and write it into manifest.json as well.',
    upload_refused: ({ message }: Facts) => String(message),
    not_your_site: () => 'A version can be tried only on a site of the agency that makes the plugin.',
    listing_incomplete: ({ url, missing }: Facts) => `What the market shows about the plugin is not finished:\n  ${missing}\nIt is filled in here: ${url}`,
    not_approved_yet: () => 'Only a version the Cliux review team approved can go live.',
    plan_required: () => 'The plan of this site does not include being online. Another plan is chosen on Cliux.',
    version_gone: () => 'That earlier version is no longer kept.',
    changed_since: () => 'Somebody has changed this since, so it stays as they left it.',
    already_undone: () => 'That change was taken back before.',
    cannot: ({ message }: Facts) => String(message ?? 'That cannot be done there as things are now.'),
    declined: () => 'You said no on Cliux, so nothing was done.',
    not_approved: ({ why }: Facts) => `It no longer waits for you, and nothing was done.${why ? ` ${why}` : ''} Run it again if you still want it.`,
    publish_failed: ({ why }: Facts) => `It did not go live. ${why || 'Visitors still see the website as it was.'}`,
    wait_timeout: ({ minutes }: Facts) => `Nobody decided within ${many(Number(minutes), 'minute')}. It still waits for you on Cliux.`,
    cli_closed: () => 'The command line is switched off at the moment. Try again later.',
    upgrade_required: ({ minimum }: Facts) => `This version is too old for Cliux now. It takes ${minimum} or newer.`,
    rate_limited: ({ seconds }: Facts) => `Too many requests.${seconds ? ` Try again in ${many(Number(seconds), 'second')}.` : ' Try again in a minute.'}`,
    busy: () => 'Another command of yours is still at work there. Try again in a moment.',
    offline: ({ why }: Facts) => `Cliux could not be reached: ${whyOf(NOT_REACHED, why)}. Look at your connection and try again.`,
    server_away: ({ status }: Facts) => `Cliux did not answer as it should${status ? ` (${status})` : ''}. Try again in a few minutes.`,
    outcome_unknown: () => 'The connection broke before the answer came, so it may have happened. Look before you do it again.',
    refused: ({ message }: Facts) => String(message),
  },

  login: {
    signingIn: 'Signing in',
    open: 'Your browser opens this page. Choose there what this computer may reach:',
    waits: 'Waiting for your yes. Ctrl+C stops it.',
    done: (email: string, device: string) => `Signed in as ${email}. On Cliux this computer is called "${device}".`,
    inFile: 'This system has no place of its own for keys, so yours lies in a file that only you can read.',
  },

  logout: {
    signingOut: 'Signing out',
    done: (profile: string) => `${profile} is signed out here.`,
    stillOpen: 'Cliux could not be told. Close this computer there as well: https://cliux.com/connect/computers',
  },

  whoami: {
    account: 'Account',
    computer: 'This computer',
    key: 'Key',
    profile: 'Name here',
    may: 'May',
    reads: 'look',
    writes: 'change things',
    publishes: 'publish without asking',
    until: 'Until',
    sites: 'Sites',
    agencies: 'Agencies',
    allSites: 'all its sites',
    itsPlugins: 'its plugins',
    none: 'none',
    day: (iso: string) => iso.slice(0, 10),
  },

  profiles: {
    none: `No account on this computer. Sign in with: ${typed('cliux login')}`,
    unknown: (name: string) => `There is no account "${name}" on this computer.`,
    used: (name: string) => `The next commands use ${name}.`,
  },

  sites: { none: 'No site fits.', readOnly: 'only to look at', notPublished: 'not published' },

  where: {
    noSites: 'This computer was given no site. Sign in again and choose one.',
    noWebsite: (site: string) => `"${site}" has no website yet.`,
    whichSite: 'Which site?',
    whichWebsite: (site: string) => `Which website of "${site}"?`,
    none: (flag: string, said: string) => `${flag}: nothing here is called "${said}".`,
    several: (flag: string, ids: string) => `${flag}: several are called that. Use the id: ${ids}`,
    first: (site: string, account: string) => `This is the first change of "${site}" from this computer, as ${account}.`,
    goOn: 'Go on?',
  },

  link: {
    done: (website: string, site: string, file: string) => `This folder is for ${placed(website, site)}. It is written in ${file}; keep it with your files.`,
    readOnly: 'This computer may only look at it.',
    above: 'That file is in a folder above this one, and every folder below it is for the same website.',
  },

  changes: {
    all: (pages: number) => `everything, ${many(pages, 'page')}`,
    page: { new: 'new', changed: 'changed', removed: 'taken off the site' },
    beside: 'Also',
    rest: 'everything else that is saved: header, footer, menu, colors and code',
    parts: { details: 'name, description or icon', look: 'colors', header: 'the header', footer: 'the footer', menu: 'the menu', phone: 'the phone bar', social: 'social links', code: 'code' },
  },

  /** What `cliux` alone opens: the sites, and what can be done with each. */
  home: {
    sites: (count: number) => many(count, 'site'),
    loading: 'Getting your sites',
    welcome: 'You are not signed in yet.',
    none: 'This computer was given no site. Sign in again and choose which it may reach.',
    small: (columns: number, rows: number) => `This window is too small. It takes ${columns} columns and ${rows} lines.`,
    never: 'never',
    today: (time: string) => `today, ${time}`,
    yesterday: (time: string) => `yesterday, ${time}`,
    allLive: 'Everything that is saved is live.',
    linked: 'This folder is for this website.',
    unsent: 'Not sent from this folder',
    codeFirst: 'The code of this folder is not sent yet. First: s',
    contentFirst: 'Content here is not sent yet: cliux content push',
    onlyLook: 'You may only look at this site from here.',
    notLinked: 'This folder is not for this website. In the folder of its code: cliux link',
    neverLive: 'It is not live yet, so there is nothing to open.',
    again: 'r asks again.',
    back: 'Enter goes back to your sites. q leaves.',
    arrows: 'up, down',
    jobs: { publish: 'Publish', site: 'Open the website', console: 'Open its console', editor: 'Open its editor', preview: 'Make a preview link', diff: 'Compare its code', push: 'Send its code' },
    short: { publish: 'publish', push: 'send code', site: 'open' },
    keys: { move: 'Another site', choose: 'choose', search: 'find', jobs: 'what to do', again: 'Ask again', help: 'keys', quit: 'leave', back: 'back', go: 'go', take: 'done' },
    ways: { login: 'Sign in', choose: 'Sign in again and choose sites', plugin: 'Try a plugin, without an account', commands: 'See every command', again: 'Try again', doctor: 'Look at this computer' },
  },

  status: {
    published: 'Published',
    notLive: 'Not live yet',
    code: 'Code',
    domains: 'Domains',
    waiting: 'Waits for you',
    nothing: 'nothing, all of it is live',
    here: 'This folder',
    unsent: (file: string, more: number) => `not sent yet: ${file}${more ? ` and ${many(more, 'more file', 'more files')}` : ''}`,
    unknown: 'could not be found out now',
    live: 'live',
    neverLive: 'not live yet',
    publishingNow: 'being published now',
    allLive: 'nothing new',
    waits: (count: number) => `${many(count, 'change')} not live yet`,
    broken: (count: number) => `${many(count, 'file')} of code does not run`,
    brokenAt: (file: string, line: number) => `${file}, line ${line}: a browser cannot read it`,
    toDecide: (count: number) => `${count} waiting for you`,
    domainStates: {
      working: 'connected',
      dns: 'its DNS records do not point at Cliux yet',
      certificate: 'its certificate is being made',
      connecting: 'being connected',
      error: 'connecting it failed',
      claimed: 'held until it is paid',
      buying: 'being bought',
      expiring: 'connected, runs out soon',
      grace: 'ran out, can still be renewed',
      expired: 'ran out',
      moving: 'being moved',
      suspended: 'suspended',
    },
  },

  preview: {
    question: (website: string, days: number) => `Make a link that shows what is saved on "${website}" to whoever has it, for ${many(days, 'day')}?`,
    about: (page: string, until: string) => `It opens at "${page}" and works until ${until}. Code does not run in it.`,
  },

  publish: {
    title: (website: string, site: string) => `Goes live on ${placed(website, site)}`,
    approve: 'Read it and approve it on Cliux. Nothing goes live before that.',
    waits: 'Waiting for your decision. Ctrl+C stops the waiting, not the request.',
    openUntil: (until: string) => `Open until ${until}`,
    unchanged: (website: string) => `Everything saved on "${website}" is live already.`,
    unsent: 'Changed in this folder, but not sent to Cliux:',
    running: 'It is on its way. Waiting until visitors see it.',
    started: (version: number) => `Version ${version} is on its way.`,
    live: (version: number | null, address: string | null) => `${version === null ? 'It' : `Version ${version}`} is live.${address ? ` ${address}` : ''}`,
  },

  /** What `--dry-run` says: the thing that was not done. */
  would: {
    nothing: 'Nothing was done.',
    rollback: (version: number) => `Version ${version} would be asked to go live again.`,
    preview: (website: string) => `A link that shows what is saved on "${website}" would be made.`,
    create: (name: string, slug: string, agency: string) => `${name} (${slug}) would become a plugin of ${agency}.`,
    upload: (slug: string, version: string, agency: string) => `${slug} ${version} would be uploaded for ${agency}.`,
    tryOut: (slug: string, version: string, site: string) => `${slug} ${version} would be put on "${site}" to try it.`,
    takeOff: (slug: string, site: string) => `The trial of ${slug} would be taken off "${site}", with what it stored there.`,
    submit: (slug: string, version: string) => `${slug} ${version} would be sent for review.`,
    withdraw: (slug: string, version: string) => `${slug} ${version} would be taken back from the review team.`,
    publishPlugin: (slug: string, version: string) => `You would be asked to let ${slug} ${version} onto the market.`,
  },

  rollback: { draftStays: 'What is saved stays as it is, so the next publish brings it back.' },

  versions: {
    none: 'It was never published.',
    current: 'visitors see this one',
    running: 'on its way',
    failed: (why: string) => `did not go live. ${why}`,
    what: { publish: 'published', rollback: 'put back', unpublish: 'taken offline' },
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
    notes: 'The upload does not look at this, a visitor will',
    leftOut: (names: string) => `Not in the zip: ${names}`,
    taken: (name: string, version: string, files: number, kib: number) => `Nothing to put right. ${name} ${version} can be uploaded: ${many(files, 'file')}, ${kib} KiB.`,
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

  local: {
    ready: (website: string, site: string) => `${placed(website, site)}, with the code of this folder, is at`,
    stop: 'It follows every change you save here, and saves nothing on Cliux. Ctrl+C stops it.',
    still: 'The design is what is saved on Cliux. Apps such as the shop, bookings and forms, and the phone menu, do not work in this view.',
    changed: (errors: number) => (errors ? `Changed. ${many(errors, 'thing')} to put right:` : 'Changed.'),
    kept: (what: string) => `${what} went no further than this computer: from this view nothing reaches the website.`,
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
    notes: 'A visitor will notice',
    data: 'Saved data',
    noData: 'Nothing yet',
    clearData: 'Delete all',
    log: 'Calls',
    unanswered: 'no answer',
    offered: 'The plugin offers a link:',
    notStarted: 'The plugin has not started. Its page has to load /api/plugin-sdk/v1.js. A browser that is part of another app may leave it empty; open this address in your own browser then.',
    close: 'Close',
    siteName: 'Example site',
  },

  plugins: {
    noAgency: 'This sign-in may not work with the plugins of an agency. Sign in again and choose them.',
    whichAgency: 'Which agency makes it?',
    noManifest: 'There is no manifest.json here. Go to the folder of the plugin, or name the plugin with --slug.',
    noSlug: 'it has no slug',
    notAZip: 'This is not a zip with a manifest.json in it.',
    zipTooLarge: (most: number) => `The zip is over ${most} MB.`,
    states: {
      plugin: { draft: 'draft', published: 'listed', unlisted: 'unlisted', suspended: 'suspended by Cliux', archived: 'archived' },
      version: { draft: 'draft', in_review: 'in review', changes_requested: 'changes requested', rejected: 'rejected', approved: 'approved', published: 'live', superseded: 'replaced', withdrawn: 'withdrawn by Cliux' },
    },
    none: 'No plugin yet.',
    liveIs: (version: string) => `${version} live`,
    termsWait: (url: string) => `The owner has not accepted the developer agreement yet: ${url}`,
    created: (name: string, slug: string, agency: string) => `${name} (${slug}) is now a plugin of ${agency}.`,
    listingThere: `Its description, pictures and price are filled in there. Send the code with: ${typed('cliux plugins upload')}`,
    uploaded: (slug: string, version: string, agency: string) => `${slug} ${version} is uploaded to ${agency}, as a draft.`,
    thenSubmit: `Try it on a site with: ${typed('cliux plugins test')}. Send it for review with: ${typed('cliux plugins submit')}`,
    notes: 'Also worth knowing',
    noVersions: `No version yet. Send one with: ${typed('cliux plugins upload')}`,
    older: (count: number) => `and ${many(count, 'older version')}`,
    triedOn: (sites: string) => `tried on ${sites}`,
    missing: 'Missing before a version can be sent for review',
    nothingToSend: (name: string) => `${name} has no draft that could be sent for review.`,
    submitQuestion: (name: string, version: string) => `Send ${name} ${version} for review? Its description and price go with it as they are now.`,
    submitted: (slug: string, version: string) => `${slug} ${version} is with the review team. You get a notice on Cliux when they have decided.`,
    noneInReview: (name: string) => `No version of ${name} is in review.`,
    withdrawQuestion: (name: string, version: string) => `Take ${name} ${version} back from the review team?`,
    withdrawn: (slug: string, version: string) => `${slug} ${version} is a draft again.`,
    live: (slug: string, version: string) => `${slug} ${version} is live.`,
    nothingToTry: (name: string) => `${name} has no version that could be tried.`,
    tryQuestion: (name: string, version: string, site: string) => `Put ${name} ${version} on "${site}" to try it?`,
    takeOffQuestion: (name: string, site: string) => `Take the trial of ${name} off "${site}", with what it stored there?`,
    tried: (slug: string, version: string, site: string) => `${slug} ${version} is on "${site}".`,
    takenOff: (slug: string, site: string) => `${slug} is not tried on "${site}" any more.`,
    whoSees: 'Only people who sign in to the site see it, in its editor and console. Visitors do not.',
  },

  code: {
    errors: 'To put right',
    warnings: 'Worth a look',
    nothing: 'There is no code here.',
    clean: (files: number) => `${many(files, 'file')}, nothing to put right.`,
    noElements: 'The names of the elements were not checked: this folder does not know the pages of the site.',
    rules: {
      syntax: ({ why }: Facts) => `does not run: ${why}. The mistake is on this line or just before it`,
      too_large: ({ kb, most }: Facts) => `is ${kb} KB, over ${most} KB`,
      module_name: ({ name }: Facts) => `"${name}" is no name for a module: up to 60 letters, digits, dot, hyphen and _, no folders`,
      secret: ({ whose }: Facts) => `holds a key (${whose}). Every visitor can read the code of a page; delete the key where it was made`,
      import_backend: ({ from }: Facts) => `imports ${from}. Code on the server cannot be used from here`,
      import_unknown: ({ from }: Facts) => `imports ${from}. A page can import only from public/`,
      import_unsent: ({ from }: Facts) => `imports ${from}, which is not on Cliux yet and not among the files that go`,
      import_missing: ({ from }: Facts) => `imports ${from}, and there is no such file`,
      unknown_call: ({ call, instead }: Facts) => `${call} does not exist${instead ? `. Perhaps ${instead} is meant` : ''}`,
      unknown_kind: ({ kind, kinds }: Facts) => `$w('${kind}') finds nothing. An element is '#its name', a kind is one of: ${kinds}`,
      unknown_element: ({ element }: Facts) => `there was no element ${element} when the code was last fetched`,
      link: () => 'is a link to another file. It is not read and not sent',
    },
  },

  content: {
    kinds: { posts: 'Posts', collections: 'Items', products: 'Products', translations: 'Translations', redirects: 'Moved addresses', menu: 'Menu', seo: 'Search results', theme: 'Look' },
    pullTitle: (website: string, site: string) => `The content of ${placed(website, site)}`,
    did: { written: (count: number) => `${count} brought here`, whole: 'brought here', removed: (count: number) => `${count} deleted here`, kept: (count: number) => `${count} only changed here`, same: (count: number) => `${count} the same` },
    kept: 'changed here, left as it is',
    removed: 'no longer on Cliux, deleted here',
    nothing: 'This site has no content yet.',
    notHere: 'made in a way the command line cannot work with yet',
    onlyRead: (kind: string) => `${kind}: it is only read here. Change it on Cliux.`,
    noFile: (name: string, kinds: string) => `${name} is no file of content/, and none of: ${kinds}.`,
    will: { now: 'Takes effect at once, without a publish:', approval: 'Waits for your approval on Cliux, then visitors see it:', publish: 'Visitors see after the next publish:', draft: 'Becomes a draft, which you publish on Cliux:' },
    done: { now: 'In effect already:', approval: 'Waits for your approval:', publish: `Visitors see it after: ${typed('cliux publish')}`, draft: 'Saved as a draft. You publish it on Cliux:' },
    approved: 'Approved, and visitors see it:',
    unseen: (website: string) => `"${website}" is not live yet, so visitors see none of this until you publish it.`,
    sentTitle: (website: string, site: string) => `Sent to ${placed(website, site)}`,
    question: (count: number) => `Send ${many(count, 'entry', 'entries')}?`,
    questionLive: (count: number) => `${many(count, 'of these takes', 'of these take')} effect at once, without a publish. Send them too?`,
    refused: 'Cliux did not take:',
    without: (kinds: string) => `Left out, because the pages of this website are made another way: ${kinds}.`,
    ignored: (files: string) => `Not content, and not sent: ${files}`,
    rules: {
      no_head: () => 'A post begins with a line of three dashes, its title and address below it, and three dashes again.',
      head_open: () => 'The second line of three dashes is missing.',
      head_line: () => 'This line is no "name: value".',
      head_twice: ({ name }: Facts) => `"${name}" is here twice.`,
      head_quotes: () => 'A quotation mark is missing, or something stands behind the last one.',
      head_value: () => 'A value is one line of text. Put it in quotation marks if it begins with a sign.',
      head_list: () => 'A list is written [one, two].',
      table_head: ({ names }: Facts) => `The first line has to be: ${names}`,
      table_quotes: () => 'A quotation mark that is opened here is never closed.',
      not_json: () => 'It cannot be read as JSON.',
      missing: ({ where }: Facts) => `${where} is missing.`,
      wrong_type: ({ where }: Facts) => `${where} is of the wrong type.`,
      wrong_value: ({ where }: Facts) => `${where || 'It'} cannot be used as it is.`,
      unknown_field: ({ where, name }: Facts) => `${where ? `${where}: ` : ''}there is no field "${name}". A name that begins with _ is a note.`,
      amount: ({ where }: Facts) => `${where} is written with two digits after a point: "129.90".`,
      move_type: () => 'The type is 301, 302, 307 or 308.',
      move_on: () => 'The last cell is true or false.',
      too_big: ({ most }: Facts) => `A file holds ${most} MB at most.`,
      same_id: ({ where, other }: Facts) => `${where ? `${where} ` : ''}has the id of ${other}. A new entry has none.`,
    },
  },

  sync: {
    pullTitle: (website: string, site: string) => `The code of ${placed(website, site)}`,
    pushTitle: (website: string, site: string) => `To ${placed(website, site)}`,
    did: { written: 'brought here', removed: 'deleted here, it is no longer on Cliux', kept: 'only changed here, left as it is', same: '', conflict: 'changed here and on Cliux' },
    moved: (was: string) => `was ${was}, it has another name on Cliux now`,
    same: (count: number) => `${many(count, 'file')} already the same.`,
    allSame: (count: number) => `${many(count, 'file')}, all the same as on Cliux.`,
    noCode: 'This website has no code yet.',
    empty: (count: number, files: string, more: number) => `No code yet in ${many(count, 'file')}: ${files}${more > 0 ? ` and ${more} more (${typed('cliux code pull --json')})` : ''}`,
    state: { here: 'changed here', new: 'only here', online: 'changed on Cliux, not here', only_online: 'only on Cliux', gone: 'no longer on Cliux', no_page: 'belongs to no page' },
    why: { changed: 'changed here and on Cliux', older: 'was sent to Cliux from a commit you do not have', no_history: 'cannot be told apart from an older one', gone: 'no longer on Cliux', no_page: 'belongs to no page' },
    changedBy: (when: string, by: string | null, from: string | null) => `Changed there on ${when}${by ? ` by ${by}` : ''}${from === 'cli' ? ', from the command line' : from === 'panel' ? ', in the code panel' : ''}`,
    noDifference: 'Nothing differs from what is on Cliux.',
    replaceWith: (word: string, command = 'code push') => `To write yours over what is on Cliux all the same: ${typed(`cliux ${command} --replace-online ${word}`)}`,
    what: { changed: 'changed', new: 'new', deleted: 'deleted' },
    question: (count: number, websites: string) => `Send ${many(count, 'file')} to ${websites}?`,
    nothingToSend: 'Nothing would be sent.',
    sent: (count: number, website: string, site: string) => `Sent to ${placed(website, site)}: ${many(count, 'file')}.`,
    nothingNew: (website: string, site: string) => `${placed(website, site)} has all of it already.`,
    behind: (website: string, files: string, command = 'code pull') => `Newer on "${website}" than here, and left alone: ${files}. Bring them with: ${typed(`cliux ${command}`)}`,
    notLive: `It is saved. Visitors see it after: ${typed('cliux publish')}`,
    notLiveThere: 'It is saved. Visitors see it after:',
    noFile: (name: string) => `There is no file ${name} in the code.`,
    onlyModules: (name: string) => `${name}: only a module, a .js file in public/ or canvas/, can go this way.`,
    twice: (name: string) => `${name} was named twice.`,
    stillHere: (name: string) => `${name} is still here. Delete the file first, or the next push brings it back.`,
    tooMany: (most: number) => `One push takes ${most} files. Name some of them, and send the others after them.`,
  },

  seo: {
    reviewed: (count: number) => many(count, 'page'),
    whole: 'The whole website',
    fine: 'Nothing to put right.',
  },

  archive: {
    first: 'An archive is for keeping and reading. Cliux has no way to put one back, so do not delete a site because you have it.',
    done: (website: string, site: string, folder: string) => `${placed(website, site)} is in ${folder}`,
    pages: 'Pages',
    code: 'Code',
    undrawn: (names: string) => `Named, but with no design to keep, because nobody has made them yet or they are made in another way: ${names}`,
    without: (what: string) => `Not in it, because this website keeps it in another way: ${what}`,
    readme: (website: string, site: string, day: string) => `# ${website}, ${site}

What was saved on Cliux on ${day}, published or not.

- \`pages/\`: how each page is made, as the editor keeps it
- \`code/\`: the code of the website
- \`content/\`: posts, items, products, translations and more
- \`archive.json\`: what is here, for a program

This is a copy to keep and to read. It cannot be put back, and pictures are in it only by their addresses. Members, customers, orders and answers to forms are not in it.
`,
  },

  undo: {
    none: 'The command line changed nothing here in the last 30 days.',
    more: 'There are older ones. --limit shows more.',
    takenBack: 'taken back',
    somebody: 'by somebody else',
    question: 'Put it back?',
    questionLive: 'It takes effect at once, without a publish. Is that right?',
    first: (count: number) => `The first ${count}:`,
    empty: 'nothing',
    wouldGo: (count: number) => `${many(count, 'thing')} would go back to what it was.`,
    back: (count: number) => `${many(count, 'thing')} went back to what it was.`,
    left: (count: number) => `${many(count, 'thing')} stays: somebody changed it since.`,
  },

  deliveries: {
    kinds: { webhook: 'webhook', slack: 'Slack', sheets: 'Google Sheets' },
    none: 'Nothing here.',
    noneIn: (count: number) => `Nothing in ${many(count, 'other site')}.`,
    more: 'There are older ones. --limit shows more.',
    sent: 'sent',
    waiting: 'waits to be sent',
    trying: (tries: number) => `tried ${many(tries, 'time')}, will be tried again`,
    failed: (tries: number) => `not sent after ${many(tries, 'try', 'tries')}`,
    question: (count: number) => `Send ${count === 1 ? 'it' : `these ${count}`} again?`,
    noneFailed: 'Nothing failed.',
    wouldGo: (count: number) => `${count} would be sent again.`,
    again: (count: number) => `${count} on the way again. ${typed('cliux deliveries list')} shows what comes of it.`,
    notFailed: 'did not fail: it is sent already, or is still being tried',
    notHere: 'is not of this site',
  },

  agents: {
    skills: 'Skills for an AI app',
    connector: 'The address an AI app connects to',
    type: 'What to type',
    inside: (app: string) => `in ${app}`,
    beside: `An AI app that works in a terminal can use this program as well. ${typed('cliux commands --json')} tells it what there is, and ${typed('cliux commands <command> --json')} all about one.`,
    alone: `An AI app that works in a terminal can use this program. ${typed('cliux commands --json')} tells it what there is, and ${typed('cliux commands <command> --json')} all about one.`,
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

  doctor: {
    whole: (count: string) => `${count} files, all as they were packed`,
    found: { none: 'none', interactive: 'somebody can answer', 'not interactive': 'nobody can answer' } as Record<string, string>,
    mend: { node: 'Install Node 22.12 or newer.', files: 'They are not as they were packed: install the program again.', settings: 'Nothing can be written there: change who may.', certificates: 'There is no such file: see what NODE_EXTRA_CA_CERTS says.' } as Record<string, string>,
    checks: { cliux: 'cliux', node: 'Node', system: 'System', files: 'Files of the program', settings: 'Folder for settings', language: 'Language', terminal: 'Terminal', proxy: 'Proxy', certificates: 'Extra certificates' } as Record<string, string>,
  },
}
