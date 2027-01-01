# Cliux from the terminal

`cliux` is the command line of [Cliux](https://cliux.com), a website builder for agencies, freelancers and people with a site of their own. This repository holds two packages:

| Package | |
|---|---|
| [`@cliux/cli`](packages/cli) | The command `cliux` |
| [`@cliux/create-plugin`](packages/create-plugin) | `npm create @cliux/plugin`, the shortest way to a new plugin |

## Start

With [Homebrew](https://brew.sh), on a Mac or on Linux. It brings what is needed, and completion with Tab:

```bash
brew install cliuxcom/tap/cliux
```

With npm, on any system. You need [Node.js](https://nodejs.org) 22.12 or newer:

```bash
npm install --global @cliux/cli
```

Then `cliux` alone shows where to begin.

Or without installing anything:

```bash
npx @cliux/cli --help
```

**A plugin on your own computer**, without an account and without the internet:

```bash
cliux plugins init --name "Opening hours" --kind both
cd opening-hours
cliux plugins dev --open
```

A page opens with your plugin in it, in the same kind of frame Cliux gives it, with the same rules. Change a file, save, and it is there. When it is ready:

```bash
cliux plugins pack
```

With an account, the same folder goes to Cliux: `cliux plugins create` once, then `cliux plugins upload`, `test` on a site of your agency, and `submit` for review. `cliux plugins publish` hands you a link: it goes live when you confirm it on Cliux, and by nothing else.

**The code of a website**, in files, seen as you write it:

```bash
cliux login
cliux link
cliux code pull
cliux dev --open
```

The website opens at an address of your own computer with your files in it, and follows every change you save. When it is right, `cliux code push` sends it, and `cliux publish` hands you the link that puts it live. `cliux code check` looks for mistakes, with or without an account.

**All your sites at a glance**: `cliux` alone.

Your sites are on the left, and what waits to be published is beside them. The arrows choose one, and a key does the rest: `p` publishes, `o` opens the website, `e` its editor, `?` shows every key. Each key runs a command you could have typed, so a publish is confirmed on Cliux from here as well.

**A form delivery**, tried against your own program:

```bash
CLIUX_WEBHOOK_SECRET=… cliux webhooks send http://localhost:3000/hook
```

Every command is in [docs/commands.md](docs/commands.md).

## What it does on your computer

- It sends no statistics and has none.
- It never updates itself, and nothing runs when it is installed. When an answer of Cliux says that a newer version is out, you are told once a day, with the command that gets it. Nothing is asked for that.
- It reads and writes in the folder you name. `plugins dev` keeps what your plugin saved in `.cliux/` there.
- `dev` and `plugins dev` listen on `127.0.0.1` only. Nobody else in your network can open them.
- `dev` sends your code to Cliux to have the page drawn, and Cliux saves none of it. What you try on the page, a form or an order, stays on your computer.
- The secret of a delivery is read from the environment and shown nowhere.

It speaks English and Turkish: the language of your computer, or `--lang tr`. The names of commands and everything in `--json` are English in both.

## For scripts and AI agents

What is written to a file, to another program or in a build is plain text without lines or colours. `CLIUX_PLAIN=1` asks for the same at a terminal, which also suits a screen reader. `NO_COLOR` leaves out only the colours.

`--json` gives one document with a `reason` that does not change, `cliux commands --json` lists the commands, and `cliux commands <command> --json` tells all about one. See [how a command answers](docs/commands.md#how-a-command-answers).

## In a build

With a key you make on Cliux, the same commands run where nobody is signed in: see [In GitHub Actions](docs/github.md).

## Something is wrong?

Open an [issue](https://github.com/Cliuxcom/cli/issues). For a security problem, see [SECURITY.md](SECURITY.md). For your account, [write to us](https://cliux.com/company/contact). We take no code from outside yet, see [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

[Apache 2.0](LICENSE). It covers these programs and not the Cliux product, and gives no right to the name Cliux or its logo. See [NOTICE](NOTICE). A plugin you start with `plugins init` is yours alone.
