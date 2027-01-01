# Commands

Written from the program by `node tools/docs.ts`. The same is in `cliux <command> --help`. For a program, `cliux commands --json` lists them and `cliux commands <command> --json` tells all about one, with the schemas of what goes in and comes out.

- [`cliux login`](#cliux-login)
- [`cliux logout`](#cliux-logout)
- [`cliux whoami`](#cliux-whoami)
- [`cliux profiles list`](#cliux-profiles-list)
- [`cliux profiles use`](#cliux-profiles-use)
- [`cliux sites list`](#cliux-sites-list)
- [`cliux link`](#cliux-link)
- [`cliux status`](#cliux-status)
- [`cliux open`](#cliux-open)
- [`cliux preview`](#cliux-preview)
- [`cliux publish`](#cliux-publish)
- [`cliux versions list`](#cliux-versions-list)
- [`cliux rollback`](#cliux-rollback)
- [`cliux plugins init`](#cliux-plugins-init)
- [`cliux plugins dev`](#cliux-plugins-dev)
- [`cliux plugins check`](#cliux-plugins-check)
- [`cliux plugins pack`](#cliux-plugins-pack)
- [`cliux plugins create`](#cliux-plugins-create)
- [`cliux plugins upload`](#cliux-plugins-upload)
- [`cliux plugins test`](#cliux-plugins-test)
- [`cliux plugins submit`](#cliux-plugins-submit)
- [`cliux plugins withdraw`](#cliux-plugins-withdraw)
- [`cliux plugins publish`](#cliux-plugins-publish)
- [`cliux plugins status`](#cliux-plugins-status)
- [`cliux plugins list`](#cliux-plugins-list)
- [`cliux code pull`](#cliux-code-pull)
- [`cliux code diff`](#cliux-code-diff)
- [`cliux code push`](#cliux-code-push)
- [`cliux code check`](#cliux-code-check)
- [`cliux dev`](#cliux-dev)
- [`cliux content pull`](#cliux-content-pull)
- [`cliux content diff`](#cliux-content-diff)
- [`cliux content push`](#cliux-content-push)
- [`cliux seo review`](#cliux-seo-review)
- [`cliux export`](#cliux-export)
- [`cliux changes list`](#cliux-changes-list)
- [`cliux changes undo`](#cliux-changes-undo)
- [`cliux deliveries list`](#cliux-deliveries-list)
- [`cliux deliveries resend`](#cliux-deliveries-resend)
- [`cliux webhooks send`](#cliux-webhooks-send)
- [`cliux webhooks verify`](#cliux-webhooks-verify)
- [`cliux agents setup`](#cliux-agents-setup)
- [`cliux doctor`](#cliux-doctor)
- [`cliux completion`](#cliux-completion)
- [`cliux commands`](#cliux-commands)

## How a command answers

- The result goes to standard output, everything else to standard error.
- It ends with 0 when it is done, 1 when it was refused or found something, 2 when it was typed wrong and 130 when it was stopped with Ctrl+C.
- With `--json` there is one document: `{"status":"ok","data":…}` or `{"status":"failed","reason":…,"message":…,"next":…,"retryable":…}`. A command that keeps running writes one line for each thing that happens.
- `reason` and the names in `data` do not change within a version number's first digit. `message` is for people: it follows the language and may be put better.

## What a command asks before it changes something

`cliux commands --json` gives each command one of these numbers under `approval`. The server holds to the same, whatever is typed.

1. Reads, or changes only this computer or a draft on Cliux. It asks nothing.
2. Shows what it is about to change and asks; --yes answers. The first time a site is changed from this computer it asks for that site as well, which its name in `cliux link` or in --sites answers and --yes does not.
3. Takes effect at once, without a publish: --allow-live says that this is wanted, beside --yes.
4. What visitors will see waits for a person, who approves it on a page of Cliux. No flag does. Drafts are only asked about, as under 2, and what needs no publish is sent as under 3.

## Why it did not

| Reason | Try the same again? |
|---|---|
| `usage` | No, change something first |
| `cancelled` | No, change something first |
| `unexpected` | No, change something first |
| `check_failed` | No, change something first |
| `check_unavailable` | No, change something first |
| `folder_not_empty` | No, change something first |
| `folder_missing` | No, change something first |
| `cannot_write` | No, change something first |
| `manifest_invalid` | No, change something first |
| `port_in_use` | Yes, later |
| `not_local` | No, change something first |
| `no_answer` | Yes, later |
| `receiver_refused` | Yes, later |
| `signature_mismatch` | No, change something first |
| `not_healthy` | No, change something first |
| `not_linked` | No, change something first |
| `linked_elsewhere` | No, change something first |
| `project_invalid` | No, change something first |
| `local_changes` | No, change something first |
| `unsafe_name` | No, change something first |
| `changed_online` | No, change something first |
| `older_commit` | No, change something first |
| `history_needed` | No, change something first |
| `live_change` | No, change something first |
| `partly_sent` | Yes, later |
| `module_in_use` | No, change something first |
| `too_large` | No, change something first |
| `unsupported_page` | No, change something first |
| `stopped_at` | No, change something first |
| `site_unconfirmed` | No, change something first |
| `not_signed_in` | No, change something first |
| `login_cancelled` | No, change something first |
| `code_expired` | No, change something first |
| `access_denied` | No, change something first |
| `read_only` | No, change something first |
| `place_closed` | No, change something first |
| `place_not_allowed` | No, change something first |
| `not_found` | No, change something first |
| `not_published` | No, change something first |
| `nothing_changed` | No, change something first |
| `draft_changed` | Yes, later |
| `terms_needed` | No, change something first |
| `slug_taken` | No, change something first |
| `upload_refused` | No, change something first |
| `not_your_site` | No, change something first |
| `listing_incomplete` | No, change something first |
| `not_approved_yet` | No, change something first |
| `plan_required` | No, change something first |
| `version_gone` | No, change something first |
| `changed_since` | No, change something first |
| `already_undone` | No, change something first |
| `cannot` | No, change something first |
| `declined` | No, change something first |
| `not_approved` | No, change something first |
| `publish_failed` | Yes, later |
| `wait_timeout` | Yes, later |
| `cli_closed` | No, change something first |
| `upgrade_required` | No, change something first |
| `rate_limited` | Yes, later |
| `busy` | Yes, later |
| `offline` | Yes, later |
| `server_away` | Yes, later |
| `outcome_unknown` | No, change something first |
| `refused` | No, change something first |

## cliux login

```
Sign in, in your browser

Usage: cliux login [flags]

Flags
  --port <value>  The port your browser comes back to; any free one if left out

With every command
  --profile <name>  Use this account of yours, for this one command
  -h, --help        Show the help of a command
  --json            Answer with one JSON document, for a program
  --lang <en|tr>    Speak this language
  -v, --version     Show the version

Examples
  cliux login
  cliux login --profile work
```

## cliux logout

```
Sign this computer out

Usage: cliux logout [flags]

Flags
  --all  Every account on this computer

With every command
  --profile <name>  Use this account of yours, for this one command
  -h, --help        Show the help of a command
  --json            Answer with one JSON document, for a program
  --lang <en|tr>    Speak this language
  -v, --version     Show the version

Examples
  cliux logout
  cliux logout --all
```

## cliux whoami

```
Show who you are signed in as, and what this may reach

Usage: cliux whoami

With every command
  --profile <name>  Use this account of yours, for this one command
  -h, --help        Show the help of a command
  --json            Answer with one JSON document, for a program
  --lang <en|tr>    Speak this language
  -v, --version     Show the version

Examples
  cliux whoami
  cliux whoami --json
```

## cliux profiles list

```
List the accounts on this computer

Usage: cliux profiles list

With every command
  -h, --help      Show the help of a command
  --json          Answer with one JSON document, for a program
  --lang <en|tr>  Speak this language
  -v, --version   Show the version

Examples
  cliux profiles list
```

## cliux profiles use

```
Choose the account the next commands use

Usage: cliux profiles use <name>

  <name>  The name of the account

With every command
  -h, --help      Show the help of a command
  --json          Answer with one JSON document, for a program
  --lang <en|tr>  Speak this language
  -v, --version   Show the version

Examples
  cliux profiles use work
```

## cliux sites list

```
List the sites you chose for this computer

Usage: cliux sites list [search]

  [search]  Only sites and websites with this in their name

With every command
  --profile <name>  Use this account of yours, for this one command
  -h, --help        Show the help of a command
  --json            Answer with one JSON document, for a program
  --lang <en|tr>    Speak this language
  -v, --version     Show the version

Examples
  cliux sites list
  cliux sites list bakery --json
```

## cliux link

```
Say which website this folder is for

Usage: cliux link [flags]

Flags
  --site <value>     The site, by its name or id
  --website <value>  The website, by its name or id

With every command
  --profile <name>  Use this account of yours, for this one command
  -h, --help        Show the help of a command
  --json            Answer with one JSON document, for a program
  --lang <en|tr>    Speak this language
  -v, --version     Show the version

Examples
  cliux link
  cliux link --site "Bakery" --website "Main website"
```

## cliux status

```
Show whether a website is live, and what is not live yet

Usage: cliux status [flags]

Flags
  --site <value>     The site, by its name or id, in place of the one this folder is for
  --website <value>  The website, by its name or id
  --sites <value>    These sites, by name or id, with commas between them
  --all-sites        Every website this computer may reach, one line each

With every command
  --profile <name>  Use this account of yours, for this one command
  -h, --help        Show the help of a command
  --json            Answer with one JSON document, for a program
  --lang <en|tr>    Speak this language
  -v, --version     Show the version

Examples
  cliux status
  cliux status --all-sites
  cliux status --sites Bakery,Clinic
  cliux status --site "Bakery" --json
```

## cliux open

```
Open the website, its console or its editor in your browser

Usage: cliux open [what] [flags]

  [what]  What to open: console, editor or site (if left out: console)

Flags
  --site <value>     The site, by its name or id, in place of the one this folder is for
  --website <value>  The website, by its name or id

With every command
  --profile <name>  Use this account of yours, for this one command
  -h, --help        Show the help of a command
  --json            Answer with one JSON document, for a program
  --lang <en|tr>    Speak this language
  -v, --version     Show the version

Examples
  cliux open
  cliux open editor
```

## cliux preview

```
Make a link that shows what is saved to whoever has it

Usage: cliux preview [page] [flags]

  [page]  The page it opens at, by its address or name; the home page if left out

Flags
  --days <value>     How many days it works (if left out: 7)
  --dry-run          Only say what would be done; nothing is changed
  -y, --yes          Go on without asking
  --site <value>     The site, by its name or id, in place of the one this folder is for
  --website <value>  The website, by its name or id

With every command
  --profile <name>  Use this account of yours, for this one command
  -h, --help        Show the help of a command
  --json            Answer with one JSON document, for a program
  --lang <en|tr>    Speak this language
  -v, --version     Show the version

Examples
  cliux preview
  cliux preview about --days 30 --yes
```

## cliux publish

```
Ask for what is saved to go live; you approve it on Cliux

What goes live is everything that is saved on the website, whoever saved it: --dry-run lists it. The command ends as soon as it has the page to approve it on; --wait stays until visitors see the result.

Usage: cliux publish [flags]

Flags
  --wait             Wait until it is approved and live
  --timeout <value>  How many minutes to wait (if left out: 10)
  --open             Open the page to approve it on in your browser
  --dry-run          Only list what would go live
  --site <value>     The site, by its name or id, in place of the one this folder is for
  --website <value>  The website, by its name or id

With every command
  --profile <name>  Use this account of yours, for this one command
  -h, --help        Show the help of a command
  --json            Answer with one JSON document, for a program
  --lang <en|tr>    Speak this language
  -v, --version     Show the version

Examples
  cliux publish
  cliux publish --wait
  cliux publish --dry-run --json
```

## cliux versions list

```
List the last times the website was published

Usage: cliux versions list [flags]

Flags
  --site <value>     The site, by its name or id, in place of the one this folder is for
  --website <value>  The website, by its name or id

With every command
  --profile <name>  Use this account of yours, for this one command
  -h, --help        Show the help of a command
  --json            Answer with one JSON document, for a program
  --lang <en|tr>    Speak this language
  -v, --version     Show the version

Examples
  cliux versions list
```

## cliux rollback

```
Ask for an earlier version to go live again; you approve it on Cliux

Usage: cliux rollback <version> [flags]

  <version>  Its number; see: cliux versions list

Flags
  --wait             Wait until it is approved and live
  --timeout <value>  How many minutes to wait (if left out: 10)
  --open             Open the page to approve it on in your browser
  --dry-run          Only say what would be done; nothing is changed
  --site <value>     The site, by its name or id, in place of the one this folder is for
  --website <value>  The website, by its name or id

With every command
  --profile <name>  Use this account of yours, for this one command
  -h, --help        Show the help of a command
  --json            Answer with one JSON document, for a program
  --lang <en|tr>    Speak this language
  -v, --version     Show the version

Examples
  cliux rollback 12
  cliux rollback 12 --wait
```

## cliux plugins init

```
Start a new plugin in a folder of its own

Usage: cliux plugins init [folder] [flags]

  [folder]  Where to put it; named after the plugin if left out

Flags
  --name <value>                What the plugin is called
  --kind <widget|console|both>  What it shows: something on a page, a screen in the console, or both

With every command
  -h, --help      Show the help of a command
  --json          Answer with one JSON document, for a program
  --lang <en|tr>  Speak this language
  -v, --version   Show the version

Examples
  cliux plugins init
  cliux plugins init price-list --name "Price list" --kind both
```

## cliux plugins dev

```
Try a plugin on this computer, without an account

Usage: cliux plugins dev [folder] [flags]

  [folder]  The folder of the plugin (if left out: .)

Flags
  --port <value>  The port of the page; the first free one from 4600 if left out
  --open          Open the page in your browser

With every command
  -h, --help      Show the help of a command
  --json          Answer with one JSON document, for a program
  --lang <en|tr>  Speak this language
  -v, --version   Show the version

Examples
  cliux plugins dev
  cliux plugins dev price-list --port 4700 --open
```

## cliux plugins check

```
Check a plugin the way the upload does

Usage: cliux plugins check [folder] [flags]

  [folder]  The folder of the plugin (if left out: .)

Flags
  --slug <value>   The id the plugin has on Cliux
  --after <value>  The last version you uploaded

With every command
  -h, --help      Show the help of a command
  --json          Answer with one JSON document, for a program
  --lang <en|tr>  Speak this language
  -v, --version   Show the version

Examples
  cliux plugins check
  cliux plugins check price-list --after 1.0.0
```

## cliux plugins pack

```
Check a plugin and pack it for the upload

Usage: cliux plugins pack [folder] [flags]

  [folder]  The folder of the plugin (if left out: .)

Flags
  --out <value>    The zip to write; <id>-<version>.zip beside the folder of the plugin if left out
  --slug <value>   The id the plugin has on Cliux
  --after <value>  The last version you uploaded

With every command
  -h, --help      Show the help of a command
  --json          Answer with one JSON document, for a program
  --lang <en|tr>  Speak this language
  -v, --version   Show the version

Examples
  cliux plugins pack
  cliux plugins pack price-list --out price-list.zip
```

## cliux plugins create

```
Make the plugin of this folder one of your agency, on Cliux

Usage: cliux plugins create [folder] [flags]

  [folder]  The folder of the plugin (if left out: .)

Flags
  --slug <value>    Its id on Cliux; the one in manifest.json if left out
  --name <value>    What it is called; the name in manifest.json if left out
  --agency <value>  The agency that makes it, by its name or id
  --dry-run         Only say what would be done; nothing is changed

With every command
  --profile <name>  Use this account of yours, for this one command
  -h, --help        Show the help of a command
  --json            Answer with one JSON document, for a program
  --lang <en|tr>    Speak this language
  -v, --version     Show the version

Examples
  cliux plugins create
  cliux plugins create --slug price-list --name "Price list"
```

## cliux plugins upload

```
Check a plugin and upload it as a new version

Usage: cliux plugins upload [source] [flags]

  [source]  The folder of the plugin, or a zip of it (if left out: .)

Flags
  --dry-run         Only say what would be done; nothing is changed
  --slug <value>    The id the plugin has on Cliux, in place of the one in manifest.json here
  --agency <value>  The agency that makes it, by its name or id

With every command
  --profile <name>  Use this account of yours, for this one command
  -h, --help        Show the help of a command
  --json            Answer with one JSON document, for a program
  --lang <en|tr>    Speak this language
  -v, --version     Show the version

Examples
  cliux plugins upload
  cliux plugins upload price-list-1.2.0.zip
```

## cliux plugins test

```
Put a version on a site of your agency, for the people who sign in there

The site is one of the agency that makes the plugin. The first time this computer changes a site it asks whether it is the right one; where nobody can answer, say so before it with: cliux link --site <site>

Usage: cliux plugins test [version] [flags]

  [version]  Its number; the newest one if left out

Flags
  --site <value>    The site, by its name or id
  --remove          Take it off the site again
  --dry-run         Only say what would be done; nothing is changed
  --yes             Go on without asking
  --slug <value>    The id the plugin has on Cliux, in place of the one in manifest.json here
  --agency <value>  The agency that makes it, by its name or id

With every command
  --profile <name>  Use this account of yours, for this one command
  -h, --help        Show the help of a command
  --json            Answer with one JSON document, for a program
  --lang <en|tr>    Speak this language
  -v, --version     Show the version

Examples
  cliux plugins test --site "Our demo"
  cliux plugins test 1.2.0 --site "Our demo" --yes
  cliux plugins test --site "Our demo" --remove
```

## cliux plugins submit

```
Send a version to the Cliux review team

Usage: cliux plugins submit [version] [flags]

  [version]  Its number; the newest draft if left out

Flags
  --dry-run         Only say what would be done; nothing is changed
  --yes             Go on without asking
  --slug <value>    The id the plugin has on Cliux, in place of the one in manifest.json here
  --agency <value>  The agency that makes it, by its name or id

With every command
  --profile <name>  Use this account of yours, for this one command
  -h, --help        Show the help of a command
  --json            Answer with one JSON document, for a program
  --lang <en|tr>    Speak this language
  -v, --version     Show the version

Examples
  cliux plugins submit
  cliux plugins submit 1.2.0 --yes
```

## cliux plugins withdraw

```
Take a version back from the review team

Usage: cliux plugins withdraw [version] [flags]

  [version]  Its number; the one in review if left out

Flags
  --dry-run         Only say what would be done; nothing is changed
  --yes             Go on without asking
  --slug <value>    The id the plugin has on Cliux, in place of the one in manifest.json here
  --agency <value>  The agency that makes it, by its name or id

With every command
  --profile <name>  Use this account of yours, for this one command
  -h, --help        Show the help of a command
  --json            Answer with one JSON document, for a program
  --lang <en|tr>    Speak this language
  -v, --version     Show the version

Examples
  cliux plugins withdraw
  cliux plugins withdraw 1.2.0 --yes
```

## cliux plugins publish

```
Ask for an approved version to go live; you confirm it on Cliux

Usage: cliux plugins publish [version] [flags]

  [version]  Its number; the newest approved one if left out

Flags
  --wait             Wait until it is approved and live
  --timeout <value>  How many minutes to wait (if left out: 10)
  --open             Open the page to approve it on in your browser
  --dry-run          Only say what would be done; nothing is changed
  --slug <value>     The id the plugin has on Cliux, in place of the one in manifest.json here
  --agency <value>   The agency that makes it, by its name or id

With every command
  --profile <name>  Use this account of yours, for this one command
  -h, --help        Show the help of a command
  --json            Answer with one JSON document, for a program
  --lang <en|tr>    Speak this language
  -v, --version     Show the version

Examples
  cliux plugins publish
  cliux plugins publish 1.2.0 --wait
```

## cliux plugins status

```
Show where each version stands and what the reviewers wrote

Usage: cliux plugins status [flags]

Flags
  --slug <value>    The id the plugin has on Cliux, in place of the one in manifest.json here
  --agency <value>  The agency that makes it, by its name or id

With every command
  --profile <name>  Use this account of yours, for this one command
  -h, --help        Show the help of a command
  --json            Answer with one JSON document, for a program
  --lang <en|tr>    Speak this language
  -v, --version     Show the version

Examples
  cliux plugins status
  cliux plugins status --slug price-list --json
```

## cliux plugins list

```
List the plugins your agency makes

Usage: cliux plugins list [flags]

Flags
  --agency <value>  Only this agency, by its name or id

With every command
  --profile <name>  Use this account of yours, for this one command
  -h, --help        Show the help of a command
  --json            Answer with one JSON document, for a program
  --lang <en|tr>    Speak this language
  -v, --version     Show the version

Examples
  cliux plugins list
  cliux plugins list --json
```

## cliux code pull

```
Bring the website's code into this folder

Usage: cliux code pull [flags]

Flags
  --overwrite  Take what is on Cliux, also where the file was changed here

With every command
  --profile <name>  Use this account of yours, for this one command
  -h, --help        Show the help of a command
  --json            Answer with one JSON document, for a program
  --lang <en|tr>    Speak this language
  -v, --version     Show the version

Examples
  cliux code pull
  cliux code pull --json
```

## cliux code diff

```
Show how the code here differs from the one on Cliux

Usage: cliux code diff [files...]

  [files...]  Only these files or folders

With every command
  --profile <name>  Use this account of yours, for this one command
  -h, --help        Show the help of a command
  --json            Answer with one JSON document, for a program
  --lang <en|tr>    Speak this language
  -v, --version     Show the version

Examples
  cliux code diff
  cliux code diff code/pages/about.js
  cliux code diff --json
```

## cliux code push

```
Send the code that was changed here to Cliux, all of it or none

The files lie where "cliux code pull" puts them:

  code/masterPage.js        runs on every page
  code/pages/<page>.js      runs on that page
  code/public/<name>.js     what several of them share: export it here,
                            and there: import { price } from 'public/<name>'

A new file in code/public/ is a new module. A page is made in the editor, and its file is there from then on.

Usage: cliux code push [files...] [flags]

  [files...]  Only these files or folders

Flags
  --sites <value>           Send these modules to exactly these sites, by name or id, with commas between them; the site of this folder only if it is named too
  --delete-module <value>   Delete a module on Cliux whose file is gone here
  --replace-online <value>  Write over what was changed on Cliux; takes the word `code diff` ends with
  --unchecked               Send it although there is something to put right
  --dry-run                 Only list what would be sent
  --yes                     Go on without asking

With every command
  --profile <name>  Use this account of yours, for this one command
  -h, --help        Show the help of a command
  --json            Answer with one JSON document, for a program
  --lang <en|tr>    Speak this language
  -v, --version     Show the version

Examples
  cliux code push
  cliux code push code/pages/about.js --yes
  cliux code push code/public/prices.js --sites Bakery,Clinic
  cliux code push --dry-run --json
```

## cliux code check

```
Check page code before it reaches a site

Usage: cliux code check [folder]

  [folder]  The folder of the site's code (if left out: .)

With every command
  -h, --help      Show the help of a command
  --json          Answer with one JSON document, for a program
  --lang <en|tr>  Speak this language
  -v, --version   Show the version

Examples
  cliux code check
  cliux code check client-site --json
```

## cliux dev

```
Open the website on this computer, with the code of this folder in it

Usage: cliux dev [flags]

Flags
  --port <value>  The port of the website; the first free one from 4600 if left out
  --open          Open it in your browser

With every command
  --profile <name>  Use this account of yours, for this one command
  -h, --help        Show the help of a command
  --json            Answer with one JSON document, for a program
  --lang <en|tr>    Speak this language
  -v, --version     Show the version

Examples
  cliux dev
  cliux dev --open
  cliux dev --port 4700 --json
```

## cliux content pull

```
Bring the site's content into this folder: posts, items, products, translations, moved addresses, menu, search texts

Usage: cliux content pull [what...] [flags]

  [what...]  Only these: posts, collections, products, translations, redirects, menu, seo, theme

Flags
  --overwrite  Take what is on Cliux, also where the entry was changed here

With every command
  --profile <name>  Use this account of yours, for this one command
  -h, --help        Show the help of a command
  --json            Answer with one JSON document, for a program
  --lang <en|tr>    Speak this language
  -v, --version     Show the version

Examples
  cliux content pull
  cliux content pull posts products
  cliux content pull --json
```

## cliux content diff

```
Show how the content here differs from the one on Cliux

Usage: cliux content diff [what...]

  [what...]  Only these kinds, files or folders

With every command
  --profile <name>  Use this account of yours, for this one command
  -h, --help        Show the help of a command
  --json            Answer with one JSON document, for a program
  --lang <en|tr>    Speak this language
  -v, --version     Show the version

Examples
  cliux content diff
  cliux content diff posts
  cliux content diff content/products/loaf.json --json
```

## cliux content push

```
Send the content that was changed here to Cliux, and say when each takes effect

What is new is a new file, and has no id. A post is content/posts/<address>.md:

  ---
  title: Rye bread
  ---

  Its text, in Markdown.

An item is one more { "values": { … } } in content/collections/<name>/items.json; fields.json beside it says what it can hold. A product is content/products/<name>.json, made like the others there. A line [[keep …]] in a post stands for something a text cannot hold: leave it in its place.

Usage: cliux content push [what...] [flags]

  [what...]  Only these kinds, files or folders

Flags
  --replace-online <value>  Write over what was changed on Cliux; takes the word `content diff` ends with
  --allow-live              Send what takes effect at once too, without a publish: products, moved addresses, words of the shop
  --dry-run                 Try it on Cliux and list what would be sent; nothing is changed
  --yes                     Go on without asking
  --wait                    Wait until it is approved and live
  --timeout <value>         How many minutes to wait (if left out: 10)
  --open                    Open the page to approve it on in your browser

With every command
  --profile <name>  Use this account of yours, for this one command
  -h, --help        Show the help of a command
  --json            Answer with one JSON document, for a program
  --lang <en|tr>    Speak this language
  -v, --version     Show the version

Examples
  cliux content push
  cliux content push posts --yes
  cliux content push content/products/loaf.json --allow-live
  cliux content push --dry-run --json
```

## cliux seo review

```
Show what a search engine would miss on the saved pages: titles, descriptions, texts for pictures

Usage: cliux seo review [flags]

Flags
  --site <value>     The site, by its name or id, in place of the one this folder is for
  --website <value>  The website, by its name or id
  --sites <value>    These sites, by name or id, with commas between them
  --all-sites        Every site this computer may reach

With every command
  --profile <name>  Use this account of yours, for this one command
  -h, --help        Show the help of a command
  --json            Answer with one JSON document, for a program
  --lang <en|tr>    Speak this language
  -v, --version     Show the version

Examples
  cliux seo review
  cliux seo review --all-sites
  cliux seo review --sites Bakery,Clinic --json
```

## cliux export

```
Write the pages, the code and the content into a folder, to keep; it cannot be put back

Usage: cliux export [folder] [flags]

  [folder]  A new folder; named after the site and the day if left out

Flags
  --site <value>     The site, by its name or id, in place of the one this folder is for
  --website <value>  The website, by its name or id

With every command
  --profile <name>  Use this account of yours, for this one command
  -h, --help        Show the help of a command
  --json            Answer with one JSON document, for a program
  --lang <en|tr>    Speak this language
  -v, --version     Show the version

Examples
  cliux export
  cliux export backup/december
  cliux export --site "Bakery" --json
```

## cliux changes list

```
List what the command line changed on a site in the last 30 days

Usage: cliux changes list [flags]

Flags
  --limit <value>  How many, the newest first (if left out: 50)
  --site <value>   The site, by its name or id, in place of the one this folder is for

With every command
  --profile <name>  Use this account of yours, for this one command
  -h, --help        Show the help of a command
  --json            Answer with one JSON document, for a program
  --lang <en|tr>    Speak this language
  -v, --version     Show the version

Examples
  cliux changes list
  cliux changes list --site "Bakery" --json
```

## cliux changes undo

```
Put back what one of those changes was before

Usage: cliux changes undo <change> [flags]

  <change>  Its id; see: cliux changes list

Flags
  --allow-live    Also where it takes effect at once, without a publish
  --dry-run       Try it on Cliux and say what would go back; nothing is changed
  --yes           Go on without asking
  --site <value>  The site, by its name or id, in place of the one this folder is for

With every command
  --profile <name>  Use this account of yours, for this one command
  -h, --help        Show the help of a command
  --json            Answer with one JSON document, for a program
  --lang <en|tr>    Speak this language
  -v, --version     Show the version

Examples
  cliux changes undo 5f0c2a4e-8f0b-4f0e-9a57-2f6f0f6f3c11
  cliux changes undo 5f0c2a4e-8f0b-4f0e-9a57-2f6f0f6f3c11 --dry-run
  cliux changes undo 5f0c2a4e-8f0b-4f0e-9a57-2f6f0f6f3c11 --yes --allow-live
```

## cliux deliveries list

```
List what the forms of a site sent to other programs, and what did not get through

Usage: cliux deliveries list [form] [flags]

  [form]  Only this form, by its name or id

Flags
  --state <waiting|sent|failed>  Only these: waiting, sent or failed
  --limit <value>                How many of each site, the newest first (if left out: 50)
  --site <value>                 The site, by its name or id, in place of the one this folder is for
  --sites <value>                These sites, by name or id, with commas between them
  --all-sites                    Every site this computer may reach

With every command
  --profile <name>  Use this account of yours, for this one command
  -h, --help        Show the help of a command
  --json            Answer with one JSON document, for a program
  --lang <en|tr>    Speak this language
  -v, --version     Show the version

Examples
  cliux deliveries list
  cliux deliveries list Contact --state failed
  cliux deliveries list --all-sites --state failed --json
```

## cliux deliveries resend

```
Send again what did not get through

Usage: cliux deliveries resend [deliveries...] [flags]

  [deliveries...]  Their ids; see: cliux deliveries list

Flags
  --all-failed    All that failed
  --form <value>  With --all-failed: only those of this form
  --site <value>  The site, by its name or id, in place of the one this folder is for
  --dry-run       Only list what would be sent
  --yes           Go on without asking

With every command
  --profile <name>  Use this account of yours, for this one command
  -h, --help        Show the help of a command
  --json            Answer with one JSON document, for a program
  --lang <en|tr>    Speak this language
  -v, --version     Show the version

Examples
  cliux deliveries resend 0b7c1f52-5a35-4a0e-9d0c-3f1d7f1f7a10
  cliux deliveries resend --all-failed --form Contact
  cliux deliveries resend --all-failed --dry-run
```

## cliux webhooks send

```
Send a signed test delivery to a program on this computer

Usage: cliux webhooks send <url> [flags]

  <url>  The address of your program, on this computer

Flags
  --body <value>  A JSON file to send in place of the example
  --dry-run       Show what would be sent, and send nothing

With every command
  -h, --help      Show the help of a command
  --json          Answer with one JSON document, for a program
  --lang <en|tr>  Speak this language
  -v, --version   Show the version

Examples
  CLIUX_WEBHOOK_SECRET=... cliux webhooks send http://localhost:3000/hook
  cliux webhooks send http://localhost:3000/hook --body answers.json --dry-run
```

## cliux webhooks verify

```
Check the signature of a delivery you received

Usage: cliux webhooks verify [flags]

Flags
  --signature <value>  What the X-Cliux-Signature header held
  --body <value>       The file with the body as it came; - for standard input (if left out: -)
  --tolerance <value>  How old it may be, in seconds; 0 takes only this second (if left out: 300)

With every command
  -h, --help      Show the help of a command
  --json          Answer with one JSON document, for a program
  --lang <en|tr>  Speak this language
  -v, --version   Show the version

Examples
  CLIUX_WEBHOOK_SECRET=... cliux webhooks verify --signature "t=1767200000,v1=..." --body body.json
```

## cliux agents setup

```
Show how to connect an AI app on this computer to Cliux

Usage: cliux agents setup

With every command
  -h, --help      Show the help of a command
  --json          Answer with one JSON document, for a program
  --lang <en|tr>  Speak this language
  -v, --version   Show the version

Examples
  cliux agents setup
  cliux agents setup --json
```

## cliux doctor

```
Look at this computer for what the program needs

Usage: cliux doctor

With every command
  -h, --help      Show the help of a command
  --json          Answer with one JSON document, for a program
  --lang <en|tr>  Speak this language
  -v, --version   Show the version

Examples
  cliux doctor
```

## cliux completion

```
Write a script that completes commands with the Tab key

Usage: cliux completion <shell>

  <shell>  Your shell

With every command
  -h, --help      Show the help of a command
  --json          Answer with one JSON document, for a program
  --lang <en|tr>  Speak this language
  -v, --version   Show the version

Examples
  cliux completion zsh > "${fpath[1]}/_cliux"
  source <(cliux completion bash)
  cliux completion fish > ~/.config/fish/completions/cliux.fish
```

## cliux commands

```
List every command, or tell all about one

Usage: cliux commands [name...] [flags]

  [name...]  A command, or the first word of several

Flags
  --full  With --json: all about every command

With every command
  -h, --help      Show the help of a command
  --json          Answer with one JSON document, for a program
  --lang <en|tr>  Speak this language
  -v, --version   Show the version

Examples
  cliux commands
  cliux commands --json
  cliux commands content push --json
  cliux commands --json --full
```
