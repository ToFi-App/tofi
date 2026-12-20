---
name: previewing-frontend-changes
description: Use in a cloud session (CLAUDE_CODE_REMOTE=true) when the user asks to screenshot, run, preview or "show" a ToFi frontend change — a screen, component, sheet, setting or visual tweak in frontend/ — so they can see what it looks like. Renders the real components on Expo web with sample data, since a cloud session can't sign in.
---

# Previewing frontend changes in a cloud session

## Overview

The real app can't run here: every screen past login needs a Supabase session and the backend,
and a cloud container has neither (no credentials, no database). So the app is shown by:

1. a **temporary route**, `frontend/app/dev-preview.tsx`, that renders the **real components** the
   change touches, fed with **sample data** run through the app's real logic;
2. **Expo web** serving it, with placeholder env so the root layout boots;
3. **Playwright** screenshotting it at iPhone size;
4. **deleting the route** before anything is committed.

This shows layout, colors, copy and states faithfully. It does not show real account data,
native-only rendering (iOS switches, Liquid Glass, native tabs), or navigation between screens:
say so when sending the screenshots.

If the session isn't a cloud one (`CLAUDE_CODE_REMOTE` unset), the developer can run the real
app themselves; offer this route only if they ask.

## Steps

Paths below are from the repo root; `S=.claude/skills/previewing-frontend-changes`, and `OUT` is
the scratchpad (never the repo).

1. **Write the preview page.** `cp $S/templates/dev-preview.tsx frontend/app/dev-preview.tsx` and
   adapt it to the change. The template shows the three shapes that come up:
   - a **card or grid** rebuilt from the screen's real parts (`CalendarView`) — import the
     screen's own child components rather than restyling a copy;
   - a **bottom sheet** (`SheetView`) — `BottomSheet` renders on web when `visible` starts true;
   - a **Settings screen** (`SettingsView`) — import its default export and put a stand-in title
     above it, since there's no navigation header.
   Pick views with query params (`?view=…`) so one server run covers every shot. A screen that
   reads data hooks (`useTransactionFeed`, tRPC queries) can't render here: render the component
   under it instead, passing sample props.
2. **Typecheck it:** `cd frontend && npx tsc --noEmit -p .`. Needs `backend/node_modules` too
   (tRPC types come from the backend): `npm ci` in `backend/` if errors mention "router collides".
3. **Start Expo web:** `$S/scripts/start-web.sh /dev-preview`. Installs frontend deps if missing,
   stops a server it started before, and waits (1–2 min on first bundle) until the route answers.
4. **Screenshot:** `node $S/scripts/screenshot.js $OUT 'name=/dev-preview?view=x[@x,y,w,h]' …`.
   Crop with `@x,y,w,h` (CSS pixels) to the part that changed.
5. **Look at every image** (Read it). Check for the gotchas below before sending anything.
6. **Send** with SendUserFile (`display: 'render'`), in one call, with a caption naming what each
   shows. In the reply, say they're the real components on Expo web with sample data, not the
   signed-in app, and name any native difference that matters (e.g. iOS draws its own switch).
7. **Clean up:** `pkill -f "expo start --web --port 8081"`, `rm frontend/app/dev-preview.tsx`,
   and confirm `git status` shows nothing from the preview.

## Sample data

- **Feed rows:** use the template's `feedRow(date, amount, categoryId, extra?)`. It fills every
  `FeedItem` field, so rows go through `aggregateMonth`, `applyCalendarFilter` etc. like real
  ones. Amounts follow the feed convention: **positive is money out**, negative is money in.
- **Make it realistic:** include one outsized day (rent, a paycheck) among ordinary ones; a lot
  of visual problems only show up with a skewed month.
- **Category icons** must be real slugs from `frontend/lib/categories/icons.ts`
  (`food-and-drink`, `bills-and-utilities`, …), or every chip shows a "?".
- **Saved preferences** (MMKV, `lib/storage/preferences.ts`) start empty in every screenshot run,
  since each one opens a fresh browser. To show a non-default setting, set it from a query param
  in the page (e.g. call the setting's hook setter in a `useEffect` keyed on `?mode=`).

## Gotchas

| Symptom | Cause | Fix |
|---|---|---|
| Screenshots don't show an edit | Metro runs with `CI=1`, no file watching | Re-run `start-web.sh` after every edit |
| Red "[budget-alert-task-registration…]" toast at the bottom | Background tasks don't exist on web | Crop it out; it's not from the change |
| "?" icons on categories | Sample category `icon` isn't a known slug | Use slugs from `lib/categories/icons.ts` |
| Console warnings about `shadow*` / `pointerEvents` | react-native-web deprecations | Ignore |
| Blank page, or `page errors:` printed | The page threw (often a hook needing auth/data) | Read the error; render the component below the hook |
| A switch's "off" state looks odd | Web draws its own switch, not iOS's | Mention it; don't restyle for web |

## Don't

- **Commit `dev-preview.tsx`**, or leave it behind: it's an unauthenticated route in the app.
- **Add real credentials** or a `.env` to get past login — placeholders are enough for this route.
- **Present sample data as the user's**, or a web render as the iOS app, without saying so.
- **Restyle a copy** of the component for the screenshot: import the real one, or the picture
  shows something that doesn't ship.
