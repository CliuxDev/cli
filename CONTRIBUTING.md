# Contributing

Thank you for looking. We take **issues** and, for now, no pull requests.

## A good issue

- What you typed, and what came back. With `--json` it is easier to read for us.
- The output of `cliux doctor`.
- What you expected.
- Nothing personal and no secrets: no names, addresses or keys of yours or of your customers.

## If you want to change it for yourself

```bash
npm ci
npm run check
```

`npm run check` is everything we ask of a change: types, the build, the tests and what the repository promises about itself. The tests open a browser; `npx playwright install chromium` fetches it once.
