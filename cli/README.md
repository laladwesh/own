# laladwesh

Avinash Gupta's portfolio, from your terminal.

```
npx laladwesh
```

Built with [Ink](https://github.com/vadimdemedes/ink) (React for CLIs). No install needed — `npx`
downloads and runs it once.

## What it does

A small terminal app with five screens: home, case studies (list → detail), incidents
(list → detail), about/now, and contact. On start it fetches
[`https://avinashgupta.in/portfolio.json`](https://avinashgupta.in/portfolio.json) for the latest
numbers; if that fails (offline, DNS, whatever), it falls back to a copy bundled with the package.

## Keys

| Key | Does |
| --- | --- |
| `\u2191` `\u2193` / `j` `k` | Move the selection |
| `Enter` | Open the highlighted item |
| `o` | Open the current page in your browser |
| `q` / `Esc` | Back, or quit from the home screen |

## Safety

No telemetry, no tracking, no files written to your machine, and the only network call this
makes, ever, is fetching `portfolio.json` from avinashgupta.in.

## Developing

```
cd cli
npm install
node index.js
```

`npm run build-fallback` regenerates the bundled offline copy from the main site's own
build-time data (run from a full checkout of the repo — it reads from `../scripts/` one level up).
It also runs automatically before every `npm publish` (`prepublishOnly`).

## Publishing

Pushing a tag like `cli-v1.0.0` runs `.github/workflows/publish-cli.yml`, which publishes this
package to npm using the `NPM_TOKEN` repository secret. Nothing is published automatically
otherwise.
