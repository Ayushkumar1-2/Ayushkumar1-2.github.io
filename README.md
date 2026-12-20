# Ayush Kumar: portfolio

The source of [ayushkumar1-2.github.io](https://ayushkumar1-2.github.io/), my portfolio as a QA engineer. It is a static site, and a change goes live only if every test passes.

![The homepage: my name beside a grid of passed checks](docs/screenshot.png)

## Run it locally

You need Node.js 22 or later.

```
npm install
npx playwright install chromium
npm run dev
```

The site opens at http://localhost:4321.

## Update the content

All text lives in [`src/data/profile.json`](src/data/profile.json).

1. Edit the file and check the result with `npm run dev`.
2. Run `npm run assets` to regenerate the resume PDF and the link preview image.
3. Commit and push to `main`. The tests run, then the site deploys.
4. If the screenshot tests fail because you meant to change how the page looks, open **Actions > Update visual baselines > Run workflow**. It retakes the screenshots, commits them and deploys again. Look through the images in that commit to confirm they are what you wanted.

## Tests

| Command | What it checks |
|---|---|
| `npm run check` | Types |
| `npm test` | Everything below in one run: functional, UX, accessibility and screenshot tests |
| `npm run test:functional` | Pages, links, navigation, theme, resume, metadata, no sideways scroll |
| `npm run test:ux` | Keyboard use, tap targets, mobile menu, reduced motion, no-JavaScript mode, and axe-core in both themes |
| `npm run test:visual` | Each section against saved screenshots at 375, 768 and 1440px in both themes |
| `npm run links` | Links inside the built site |
| `npm run scan` | Personal data and secrets in the source, the built site and the git history |
| `npm run lighthouse` | Lighthouse scores of 95 or more, LCP under 2s and CLS under 0.05 |

Run `npm run build` first. The tests use the built site, not the development server.

The committed baselines are taken on Linux, the same as CI, because text renders differently on each system. On Windows or macOS, run `npm run baselines` once to create your own local set. Git ignores it.

## How it deploys

[`deploy.yml`](.github/workflows/deploy.yml) runs on every push to `main`: type check, build, privacy scan, link check and tests. If they pass, it publishes to GitHub Pages and then tests the live site.

## Built with

[Astro](https://astro.build), plain CSS and a little TypeScript, with no tracking. Tested with [Playwright](https://playwright.dev) and [axe-core](https://github.com/dequelabs/axe-core). Built with Claude Code.

## Licence

The code is under the [MIT licence](LICENSE). The text, resume and images are © Ayush Kumar and are not covered by it. The fonts, Archivo and JetBrains Mono, are under the SIL Open Font License; see [`public/fonts`](public/fonts).
