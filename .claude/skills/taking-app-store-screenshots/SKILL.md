---
name: taking-app-store-screenshots
description: Use when making, retaking or changing ToFi's App Store screenshots or marketing pages — a headline, color, magnifier or layout on a page, a new page, a picture of an app screen, or sample data that shows in one.
---

# Taking ToFi's App Store screenshots

## Overview

Two tools, one after the other:

1. **Demo mode** (in this repo, `docs/demo-mode.md`) opens the real app on made-up data and takes a
   picture of each screen.
2. **The `app-store-screenshots` skill** (someone else's, installed for the user) is the editor that
   puts those pictures on designed pages and exports them.

**The editor never goes in this repo.** It is built in `~/tofi-app-store-pages`. The repo keeps only
ToFi's side: this skill's `pages/` (the design file and a few images) and `scripts/pages.mjs`.

## 1. Check the editor skill is installed

```bash
ls -d ~/.claude/skills/app-store-screenshots ~/.agents/skills/app-store-screenshots 2>/dev/null
```

If neither is there, **stop and ask the user to install it**, then go on once they have:

```bash
npx skills add ParthJadhav/app-store-screenshots --global
```

`--global` matters: without it, run from here, it installs into the ToFi repo.

Invoke `app-store-screenshots` before changing how a page looks, for its copy and layout rules. Skip
its setup steps and questions; the next step replaces them.

## 2. Set up the workspace

```bash
P=.claude/skills/taking-app-store-screenshots/scripts/pages.mjs   # from the repo root, Node 20+
node $P setup
```

It copies the installed editor, adds ToFi's pages, color theme and magnifier fix, and installs its
packages. An existing workspace is left alone.

## 3. Take the app's pictures

From `frontend/`, with an iPhone Pro Max simulator available:

```bash
npm run screenshots                 # every scene, about a minute
npm run screenshots -- 04-group     # just one
```

They land in the workspace, replacing the old ones under the same names, so every page updates.
Look at each picture before going on.

- **Another screen:** add a line to `frontend/lib/demo/scenes.ts`.
- **Different content:** edit `frontend/lib/sampleData/`, run `npx vitest run lib/sampleData lib/demo`, then retake
  **every** picture. Balances and totals run across screens, so retaking one leaves pages that disagree.
- Everyone and everything in the sample data is made up. Never use a real account.

## 4. Change the pages

The pages are `~/tofi-app-store-pages/app-store-screenshots.json`, under `slidesByDevice.iphone`. Edit
it with a JSON script, not find-and-replace. To edit by hand, run `bun dev` in the workspace and open
the address it prints. Both can be open at once: read the file again before each change, since the
user may have edited it in the browser.

- **A page explains itself.** If a picture uses color or a symbol to mean something, the page says
  what: the Calendar page has a key naming each category color, taken from the app's own colors.
- **Show what the feature is for.** The trip page has friends paying the user back, not only spending.
- **Magnifier (`callout`):** crop inside the app card's rounded corners, or its shadow shows as grey
  in the corners. Leave clear room between the text and the edges. Zoom can't go below 1.5; to fit
  more in, make the phone (`transforms.device`) narrower.

## 5. Export and check

```bash
node $P export
```

Pages go to `~/tofi-app-store-pages/out/pages/`, one folder per App Store size, with
`out/overview.png` showing them side by side. Look at the overview, then at full size at every page
you changed: text running past its card, grey lines, clipped edges. Send the user the changed pages
and the overview.

"Image(s) did not finish rendering" on a page whose picture plainly shows: the magnifier's backing
matches the picture behind it. See the magnifier patch in `pages.mjs`.

## 6. Save the design to the repo

```bash
node $P save
```

This updates `pages/` here. Commit only when the user asks. They upload to App Store Connect
themselves.
