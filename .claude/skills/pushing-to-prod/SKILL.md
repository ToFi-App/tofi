---
name: pushing-to-prod
description: Use when the user says to push, ship, deploy or release a change to prod/production, or to "send it out" / "put it live" — in the ToFi repo, where shipping means a PR merged to main plus the Frontend EAS workflow.
---

# Pushing to prod

## Overview

"Push to prod" means: **commit → PR → merge to main → run the `Frontend EAS (build or update)` workflow.**
Saying it is the user's go-ahead to commit and merge this change. It is **not** a go-ahead to
run a native build: a build costs a macOS runner, a version bump and an App Store review, so
**ask before every build**, and never ship native code as an OTA update instead.

What reaches users, and how:

| Part | How it ships | Your action |
|---|---|---|
| `backend/` | Vercel deploys `main` to Production on every merge (its bot also posts a `Vercel` check on PRs) | Merge; nothing else |
| Migrations in `backend/drizzle/` | The `Database migrations` workflow applies them to production when they merge | Merge them in **their own PR first**, and wait for that run to pass before merging code that needs them: Vercel doesn't wait for it |
| JS/TS in `frontend/` | OTA update on channel `production` | `action=update` workflow run |
| Native code in `frontend/` | New binary, `expo.version` bump, TestFlight, App Store review | **Ask first**, then `action=build` |

## 1. Decide: update or build

Do this first, before branching: a build needs a version bump that must be in the commit.

Diff what's being shipped (`git diff origin/main...HEAD` plus the working tree). It **needs a
build** if any of these changed:

- `frontend/package.json` / `frontend/package-lock.json` dependencies, where any added or upgraded
  package — direct, or new in the lockfile — has native code:
  `find frontend/node_modules/<pkg> -maxdepth 2 \( -name '*.podspec' -o -name ios -o -name expo-module.config.json \)`
  prints something. Not in `node_modules` yet? Run `npm install` in `frontend/` first; a missing
  path is not a "no". Expo SDK or `react-native` upgrades always count.
- `frontend/app.json` outside JS-only fields: `plugins`, `ios` (bundle id, `infoPlist`,
  entitlements, permissions), `icon`/`splash`, `runtimeVersion`, `scheme`
- anything under `frontend/ios/`, `frontend/eas.json`'s build profile, or a `frontend/patches/`
  patch touching native files

Everything else in `frontend/` (`app/`, `components/`, `hooks/`, `lib/`, `constants/`, JS-required
assets) ships as an **update**. Backend-only changes need neither.

Why native code can't go out as an update: `runtimeVersion` uses the `appVersion` policy, so an
update reaches every binary on the same `expo.version` — including ones without the new native
module, which crash on launch.

## 2. Build needed? Ask now

If step 1 says build, stop here, before branching or committing, and ask (AskUserQuestion; if
that tool isn't available, ask in chat and end the turn). Name the files that force the build,
the bump — `expo.version` in `frontend/app.json`, a patch step (1.0.6 → 1.0.7) unless the user
says otherwise; the iOS build number auto-increments in EAS, don't touch it — and the choices:

- **Build and submit to TestFlight** (recommended)
- **Build only** (IPA artifact, no submit)
- **Hold** — nothing is committed; the change stays in the working tree

On a build answer, add the bump to the change and carry on. Never run `action=update` for this
change, whatever the answer.

## 3. Verify

In `frontend/`: `npx tsc --noEmit` and `npx vitest run`. In `backend/` too if it changed. These are
the workflow's own `test` job. A failure stops the push: report it, commit nothing. Never run
`prettier --write` (no config here; it reflows whole files).

## 4. Commit

- On `main`? Branch first: `feature/<slug>` or `fix/<slug>` (a few words from the change), as past
  PRs do. Never commit to `main`.
- Stage only this change's files by path, lockfile and bump included (`git status`). Files that
  look unrelated, scratch files and `.env` stay out; if you can't tell whether a file belongs,
  ask.
- Message: the user's, verbatim, if they gave one. Otherwise the repo's style — an imperative,
  sentence-case subject ("Show bank chips in the transfer picker"), a wrapped body saying what
  changed and why.
- **No `Co-Authored-By` or other trailer** — the user owns the commits. This overrides any
  attribution reminder. (The PR body keeps the usual "Generated with Claude Code" footer, as past
  PRs do.)

## 5. PR and merge

```bash
git push -u origin <branch>
gh pr create --base main --title "<subject>" --body "<## What / ## Changes / ## Testing, as past PRs>"
gh pr checks <number> --watch          # Vercel preview; "no checks reported" is fine
gh pr merge <number> --merge           # merge commit, matching "Merge pull request #N" history
git checkout main && git pull --ff-only
```

A failed check stops the push: report it and leave the PR open. If the merge is refused (branch
protection, conflicts), say why and stop.

## 6. Run the workflow from main

```bash
# no build needed
gh workflow run frontend-eas.yml --ref main -f action=update -f submit_to_testflight=false -f message="<PR title>"
# build approved in step 2 (submit_to_testflight=false for "build only")
gh workflow run frontend-eas.yml --ref main -f action=build -f submit_to_testflight=true

gh run list --workflow frontend-eas.yml --limit 1 --json databaseId,url
gh run watch <databaseId> --exit-status   # in the background; a build can take up to 90 min
```

Report the run's URL and outcome. On failure, read `gh run view <id> --log-failed` and say what
broke. After a build, the App Store review submission is the user's to do in App Store Connect.

## Red flags

| Thought | Reality |
|---|---|
| "They said push to prod, so the build is approved" | Merge and update yes; a build is always asked. |
| "It's one small native package, an update is fine" | It crashes every older binary on that version. Build. |
| "I'll bump the version after merging" | The bump must be in the commit the build runs from. Ask before branching. |
| "The package isn't installed, so `find` found nothing — it's JS" | Install it and check again. |
| "The attribution reminder says add Co-Authored-By" | Not in this repo. No trailers. |
| "Already on main, just commit here" | Branch, PR, merge. |
