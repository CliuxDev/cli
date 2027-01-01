# For AI agents that work in this repository

This is the source of the command line of Cliux. If you only want to use it, read [README.md](README.md) and run `cliux commands --json`.

## Where things are

| Path | |
|---|---|
| `src/commands/*.ts` | Each command, defined once: its name, input, output, what it may refuse. Help, completion, the checks of the input and `docs/commands.md` come from there |
| `src/work/*.ts` | What a command does. Loaded only when it runs |
| `src/home/` | What `cliux` alone opens. It does nothing itself: a key runs a command through `run` |
| `src/cli/blocks.ts` | What a command says is a list of blocks. `draw.ts` draws them for a person, `plain.ts` writes them for everything else |
| `src/words/` | Every sentence a person reads, English and Turkish |
| `src/cli/refusal.ts` | The reasons. Their names never change |
| `src/dev/`, `src/page/` | `plugins dev`: the server, the bridge to the plugin, and the page |
| `assets/check-plugin/` | What the upload would say about a plugin. Written in another repository of ours and copied here to the byte, so never change it here |
| `contract/`, `assets/sdk/` | Written from the product. Never change them here. `contract/bridge.json` is what the bridge of Cliux answered when it was asked; ours is held to it |

After any change: `npm run check`. After a change to a command: `node tools/docs.ts` first.

## How a command is written

- The result goes to standard output through `show`, everything else to standard error. `--json` is one document.
- A refusal is `new Refusal(reason, facts)`. The sentence for it stands in both languages.
- What came from a file or from the internet passes `shown` before it reaches a terminal. Do not write to `process.stdout` yourself.
- A secret comes from the environment, never from a flag.
- An address is never read from a file of the project.
- Nothing is sent anywhere without being asked for. There are no statistics.
- No new dependency at run time: what is needed is bundled, and its licence goes into `THIRD-PARTY.md` by itself.
- No long dash. Short sentences.
