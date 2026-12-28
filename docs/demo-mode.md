# Demo mode

The real app over made-up data: no server, no sign-in, nothing from your own account. It's for
taking App Store screenshots and making previews, and only runs in a dev build on a simulator.

```bash
npm run demo                              # from frontend/
npm run demo -- --device "iPhone 17 Pro"  # default: the newest Pro Max
npm run demo -- --build                   # after a native change
```

It uses its own Metro port, so it can run beside `npm start`. Edits work and last until the app
restarts. Open the app any other way and it's back to normal, with your own sign-in and data as
you left them. Connecting a bank and deleting the account are off.

Feature flags read as off. To show some as on, name them, with commas between:

```bash
EXPO_PUBLIC_DEMO_FLAGS=new-tabs,year-wrap npm run demo
```

## Screenshots

```bash
npm run screenshots                            # every scene
npm run screenshots -- 03-calendar 04-group
npm run screenshots -- /settings               # any page, by its address
npm run screenshots -- --here split-dinner     # whatever the open demo is showing now
```

The app opens once and is stepped from screen to screen, with a 9:41 status bar and a full battery.
Each scene is one line in `frontend/lib/demo/scenes.ts`; add one there to keep a picture for good.
`--here` needs `npm run demo` open on the same simulator.

Pictures go to `frontend/screenshots/<simulator>/`. Pro Max ones (the default) go to the App Store
pages instead, once those are set up.

## App Store pages

The pages are designed and exported outside this repo, in `~/tofi-app-store-pages`. The
`taking-app-store-screenshots` skill sets that up and has the steps
(`.claude/skills/taking-app-store-screenshots/SKILL.md`).

## Changing the data

- **The person's spending, trips and paybacks:** `lib/sampleData/spending.ts`
- **Shops and employers:** `lib/sampleData/merchants.ts`
- **Accounts, budgets and groups:** `lib/sampleData/index.ts`
- **Investments:** `lib/sampleData/investments.ts`
- **Today's date:** `lib/sampleData/today.ts`. Everything else is placed relative to it.

Keep every bank, shop and person made up. When a screen calls a new backend procedure, answer it in
`lib/demo/server.ts`; until then the app says which one is missing.

## Keeping it out of releases

Everything is behind `lib/demo/index.ts`, which a release build drops. The made-up data itself is
the exception: the tour (`components/tour`) plays on it, so it ships. `npm run check:demo-leak`
bundles a release and fails if any demo code is inside. The EAS workflow runs it before every build
and update.
