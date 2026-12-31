# In GitHub Actions

The same commands, on every push, with nobody signed in.

## 1. A key

On Cliux, open the settings of the site, or of the agency for a plugin, and there **Command line**. **Create a key** asks where it is used, what it may do and after how many days it ends, and shows the key once.

- It can do what you can do there, and stops when you lose access. For a build that should outlive your own account, let the person who owns the site make it.
- *Make changes and publish without asking* is off until you choose it. Without it, `publish` ends with a link, and the site goes live when you say yes on Cliux.
- A plugin is never published by a key. That always takes a person.

Keep it in the repository under *Settings, Secrets and variables, Actions*, as `CLIUX_TOKEN`.

## 2. A website

`cliux link`, `cliux code pull` and `cliux content pull` once on your own computer, and commit what they wrote. Then, in `.github/workflows/website.yml`:

```yaml
name: website
on:
  push:
    branches: [main]
permissions:
  contents: read
concurrency:
  group: website
  cancel-in-progress: false
jobs:
  send:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          fetch-depth: 0
          persist-credentials: false
      - uses: Cliuxcom/cli@v1.0.0
        with:
          token: ${{ secrets.CLIUX_TOKEN }}
          run: |
            code push --yes
            content push --yes
            publish --wait
```

`fetch-depth: 0` brings the whole history. Without it nobody can tell an older commit from a newer one, and `code push` stops with `history_needed` rather than guess.

What it does when something is in the way:

| | |
|---|---|
| Somebody changed the same file on Cliux | It sends nothing, and says who and when (`changed_online`). Pull, merge, push again |
| An older commit runs after a newer one | It sends nothing (`older_commit`) |
| A product, a moved address or words of the shop changed | It sends nothing, because visitors see those at once. Add `--allow-live` to `content push` if you want that |
| Nothing changed | It is done, and nothing is published |
| The key may not publish without asking | `publish` ends with a link, which is also on the page of the run. Leave out `--wait`, or the job waits for you |

## 3. A plugin

In `.github/workflows/plugin.yml`, with the key of the agency that makes the plugin:

```yaml
name: plugin
on:
  push:
    tags: ['v*']
permissions:
  contents: read
jobs:
  upload:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false
      - uses: Cliuxcom/cli@v1.0.0
        with:
          token: ${{ secrets.CLIUX_TOKEN }}
          run: |
            plugins check
            plugins upload
            plugins submit --yes
```

When the review is through, `cliux plugins publish` on your own computer hands you the page to confirm it on.

## The step

| | |
|---|---|
| `token` | The key |
| `run` | The commands, one on a line, without the word `cliux`. A line that starts with `#` is left out. The first command that fails ends the step |
| `folder` | Where they run: the folder with `cliux.json`, or the one of the plugin. The top of the repository if left out |

It installs the version of `@cliux/cli` that belongs to it, so a build does not change on its own. What each command said is on the page of the run.

A tag can be moved, a commit cannot. To be sure that nobody changes the step under you, write the commit in place of the tag: `Cliuxcom/cli@<commit> # v1.0.0`.

## Anywhere else

Every other build works the same way. Set `CLIUX_TOKEN` from the secrets of the service, bring the whole history of the repository, and run:

```bash
npx --yes @cliux/cli@1.0.0 code push --yes
```

`cliux whoami` says which key it is and what it may do.
