<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/pictures/cliux-dark.png">
  <img src="docs/pictures/cliux-light.png" width="142" alt="Cliux">
</picture>

# Cliux from the terminal

`cliux` is the command line of [Cliux](https://cliux.com), the website builder for agencies, freelancers and people with a site of their own. It brings the code and the content of a website to your computer as files, sends back what you changed, and builds plugins for the Cliux market.

[![check](https://github.com/CliuxDev/cli/actions/workflows/check.yml/badge.svg)](https://github.com/CliuxDev/cli/actions/workflows/check.yml)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/pictures/home-dark.png">
  <img src="docs/pictures/home-light.png" width="687" alt="The command cliux in a terminal: four websites on the left, and beside them what the chosen one has live, what is not live yet, and the keys that publish, send code and open the site.">
</picture>

> [!NOTE]
> **Version 1.0.0 is on its way.** It is not on Homebrew or npm yet, and signing in opens on the same day. Until this note is gone, a package with our name on it is not ours. Everything that needs no account runs today [from this source](#from-this-source).

## What it is for

| | |
|---|---|
| **Your sites at a glance** | `cliux` alone shows every site, what waits to be published, and a key for what is done most |
| **The code of a site** | Pull it into files, write in your own editor, see the site as you save, send it back |
| **Its content** | Posts as Markdown; items, products, translations and the menu as JSON or CSV |
| **Plugins** | Start one, try it on your own computer, send it to review and to the market |
| **Builds** | The same commands on every push, with a key you make on Cliux |
| **AI agents** | One JSON answer for each command, with reasons that keep their names |

It is free, and every Cliux account can use it. **Nothing goes live from a terminal alone:** `publish` lists what would change and hands you a link, and the site goes live when you approve it on Cliux.

## Install

With [Homebrew](https://brew.sh), on a Mac or on Linux. It brings everything that is needed:

```bash
brew install cliuxdev/tap/cliux
```

With npm, on macOS, Linux and Windows. You need [Node.js](https://nodejs.org) 22.12 or newer:

```bash
npm install --global @cliux/cli
```

## The code of a website

```bash
cliux login
cliux link
cliux code pull
cliux dev --open
```

`login` opens your browser, where you choose which sites this computer may reach. `link` says which of them this folder is for. `dev` opens the website at an address of your own computer with your files in it, and follows every change you save.

When it is right, send it and publish:

```bash
cliux code push
cliux publish
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/pictures/push-dark.png">
  <img src="docs/pictures/push-light.png" width="687" alt="cliux code push in a terminal: one changed file is shown, a question is answered with yes, the file is sent, and the next command is named.">
</picture>

If somebody changed the same file on Cliux in the meantime, nothing is overwritten: `code push` stops and says what changed. Content works the same way, with `cliux content pull`, `content diff` and `content push`.

## A plugin

Without an account and without the internet:

```bash
cliux plugins init --name "Opening hours" --kind both
cd opening-hours
cliux plugins dev --open
```

A page opens with your plugin in it, in the same kind of frame Cliux gives it, with the same rules. Change a file, save, and it is there. `cliux plugins check` says what the upload would say.

An agency sends it from the same folder: `plugins create` once, then `plugins upload`, `plugins test` on a site of its own, and `plugins submit` for review. `npm create @cliux/plugin` is the shortest way to a new one.

## The dashboard

Type `cliux` and nothing else. The arrows choose a site, and a key does the rest:

| Key | |
|---|---|
| `p` | Publish. You approve it on Cliux, as always |
| `o` `c` `e` | Open the website, its console or its editor |
| `v` | Make a preview link |
| `d` `s` | Compare the code of this folder, and send it |
| `/` | Find a site by its name |
| `?` | Every key |

Each key runs a command you could have typed, and shows which one.

## Scripts, builds and AI agents

`--json` gives one document, with a `reason` that does not change. `cliux commands --json` lists the commands, and `cliux commands <command> --json` tells all about one. What goes to a file, to another program or into a build is plain text without lines or colours; `CLIUX_PLAIN=1` asks for the same at a terminal, which also suits a screen reader.

In a build, nobody is signed in: a key you make on Cliux is read from `CLIUX_TOKEN`. There is a step for GitHub, with two workflows ready to copy, in [In GitHub Actions](docs/github.md).

Form deliveries can be tried against your own program with `cliux webhooks send` and `webhooks verify`.

**[Every command, with its flags and examples](docs/commands.md)**

## What it does on your computer

- **It sends no statistics** and has none.
- **Nothing runs when it is installed**, and it never updates itself. When an answer of Cliux says that a newer version is out, you are told once a day, with the command that gets it.
- **It stays in the folder you name.** It writes nothing through a link that leads out of it.
- **Your key is kept by your system**, in the keychain of macOS, in the secret store of Linux or protected by Windows, and is never printed. Where there is no such place, it lies in a file only you can read.
- **Your own servers stay yours.** `dev` and `plugins dev` listen on `127.0.0.1` only. What you try there, a form or an order, reaches nobody.
- **`dev` sends your code to Cliux** to have the page drawn, and Cliux saves none of it.

It reads no members, customers, orders, bookings or form answers. It speaks English and Turkish: the language of your computer, or `--lang tr`.

## From this source

You need Node.js 22.18 or newer here.

```bash
git clone https://github.com/CliuxDev/cli.git
cd cli
npm ci
npm run build
npm install --global ./packages/cli
```

`cliux plugins`, `cliux code check`, `cliux webhooks` and `cliux doctor` work without an account.

| Package | |
|---|---|
| [`@cliux/cli`](packages/cli) | The command `cliux` |
| [`@cliux/create-plugin`](packages/create-plugin) | `npm create @cliux/plugin` |

`npm run check` is everything we ask of a change. We take issues and, for now, no code from outside: see [CONTRIBUTING.md](CONTRIBUTING.md).

## Help

- Something is wrong, or missing: open an [issue](https://github.com/CliuxDev/cli/issues).
- A security problem: [SECURITY.md](SECURITY.md).
- Your account, your site or a payment: [write to us](https://cliux.com/company/contact).

## Licence

[Apache 2.0](LICENSE). It covers these programs and not the Cliux product, and gives no right to the name Cliux or its logo: see [NOTICE](NOTICE). A plugin you start with `plugins init` is yours alone.
