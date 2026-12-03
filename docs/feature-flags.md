# Feature flags

Feature flags let a feature ship in the app but stay hidden until it's turned on for chosen
people (by email) or for everyone. They run on [PostHog](https://posthog.com)'s free plan, which
covers 1M flag requests a month.

## Turning a feature on for someone

1. In PostHog, go to **Feature flags → New feature flag**.
2. **Key:** the name the code checks, e.g. `group-colours`. Lowercase with dashes.
3. **Release conditions:** set the filter to **email**, the operator to **is one of**, and paste
   the emails, one per line, all lowercase.
   - Use the email the person signs in with. An Apple "Hide My Email" account signs in as an
     `…@privaterelay.appleid.com` address. Supabase shows each user's sign-in email under
     **Authentication → Users**.
   - Roll out to **100%** of the people that condition matches.
4. **Save.** People on the list get the feature the next time the app fetches flags, which it
   does on launch and on sign-in. No app update needed.

To launch for everyone, change the release condition to **All users** at 100%. Once a flag has
been on for everyone for a while, delete it from the code, then from PostHog.

## Using a flag in the code

```tsx
import { useFeatureFlag } from '@/lib/featureFlags/useFeatureFlag'

const showGroupColours = useFeatureFlag('group-colours')
```

The hook returns `false` until PostHog says otherwise. That covers no project key, no network on a
brand-new install, and a flag key that doesn't exist yet, so new code should always treat "off"
as the safe, existing behaviour.

Flags only hide things in the app. Anything the backend must refuse still needs its own check
there.

## How it's wired

- `lib/featureFlags/client.ts` creates the one PostHog client, configured for flags only: no
  app lifecycle events, no session replay, no screen or touch capture, no event per flag read, no
  GeoIP lookup. Its cache lives in its own MMKV store, so last launch's flags are available on the
  first frame.
- `hooks/useFeatureFlagIdentity.ts` (mounted in `app/_layout.tsx`) follows Supabase auth. On
  sign-in it identifies the user to PostHog by their Supabase user id, with their lowercased email
  as a person property, and sends the email with flag requests so targeting works on the very
  first fetch. On sign-out it resets, so the next account on the device starts with no flags.
- What reaches PostHog: the user id and email on sign-in, and the flag requests themselves.
  Nothing about transactions or accounts.

## `year-wrap`: the year-end recap

Turning `year-wrap` on shows the recap's banner on Home, and also **announces** it on each phone:

- **A notification**, once per recap year per install: "Your 2026 in ToFi is ready ✨". Tapping it
  opens the recap from whichever tab the app was on.
- **The red badge** on the app icon, and a red dot on the Home banner, until the recap is opened.

Nothing is sent from a server. Each phone notices the flag itself: straight away when the app is
open, or on its next background wake when it isn't (the same wake as the budget alerts, a few times
a day at iOS's discretion, and never if Background App Refresh is off). So the notification
arrives over a few hours, not at one moment. Only people who have allowed notifications get the
notification or the badge; the banner is there for everyone.

Turning the flag off again takes the badge down and hides the banner. The notification doesn't
come back if the flag is turned on a second time in the same recap year.

Code: `lib/yearWrap/announce.ts` (with the decisions in `lib/yearWrap/announcement.ts`),
`components/yearWrap/YearWrapHost.tsx`, and `runYearWrapCheck` in
`lib/background/budgetAlertTask.ts`.

## Configuration

Two values, both safe to ship in the app (PostHog's project key is designed to be public):

| Variable | Value |
| --- | --- |
| `EXPO_PUBLIC_POSTHOG_KEY` | The project API key, starting `phc_`, from PostHog **Settings → Project**. |
| `EXPO_PUBLIC_POSTHOG_HOST` | `https://us.i.posthog.com` or `https://eu.i.posthog.com`, matching the project's region. Defaults to US. |

They're inlined into the JavaScript bundle when it's built, so they need setting in every place
that builds one:

- **GitHub → repo Settings → Secrets and variables → Actions:** add both as repository secrets
  (or secrets on the `production` environment). The **EAS Update** job in
  `.github/workflows/frontend-eas.yml` passes them through.
- **expo.dev → project → Environment variables:** add both to the `production` environment, for
  App Store builds made with `eas build`.
- **Locally:** `frontend/.env` (see `.env.example`).

Leaving the key unset is safe: every flag reads as off and nothing is sent.
