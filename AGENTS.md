# Project guide for coding agents

Static company website, generated at build time. Read [DEVELOPMENT.md](DEVELOPMENT.md) for structure, languages and deployment.

## Commands

```sh
npm ci
npm run dev     # build and serve at http://127.0.0.1:4187
npm run build   # regenerate dist/
npm run check   # routes, links, languages, fonts, assets, metadata
```

Run `npm run build` and then `npm run check` before every commit. Pushing to `main` deploys the site.

## Rules that are easy to miss

- `dist/` is generated. Edit `src/`, `public/` or `scripts/`, never `dist/`.
- Chinese is the editorial source. A copy change must reach all nine languages, with locale keys and array order unchanged.
- Simplified Chinese is generated from Traditional Chinese with OpenCC; do not write it by hand.
- Arabic is right-to-left. Use logical CSS properties and check desktop, tablet and mobile after copy changes.
- The site also hosts app support, privacy and account-deletion pages. App stores link to them, so keep their addresses stable.
- New glyphs need font coverage; `npm run check` reports missing ones. See [ASSETS.md](ASSETS.md).
- This repository is public. Do not commit credentials, private documents or internal notes.
