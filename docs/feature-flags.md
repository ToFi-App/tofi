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

The app's flags only hide things. Anything the backend must refuse needs its own check there,
against the same flag:

```ts
import { isFeatureEnabled, SUBSCRIPTION_MODEL_FLAG } from '../lib/featureFlags.js'

if (await isFeatureEnabled(SUBSCRIPTION_MODEL_FLAG, { userId, email })) { … }
```

That asks PostHog each time and counts as a flag request, so use it on rare actions such as linking
a bank, never on something every screen loads. It also reads as off when PostHog is unreachable, so
don't let it guard anything that must keep working once started.

## `subscription-model`

Checked in both the app and the backend. Off, the app works as it did before subscriptions. The plan
itself, its setup and its launch steps are in [subscriptions.md](subscriptions.md).

| Where | What it turns on |
| --- | --- |
| Backend | Starting a connection on ToFi's Plaid key, and requiring `own-plaid-keys` to add your own keys. |
| App | Asking again while a new brokerage loads, the messages about missing holdings and trades, leaving an account without holdings out of the chart, reloading investments on pull to refresh, and asking once more for two years of deposits. |
| App | The plan: the trial step in onboarding, the plan card in Settings and the paywall, connecting banks and investments separately with their limits, the unlink warning, and Net Worth without a bank. |
| App | The tour before sign-in and in Settings. Signed-out people have no email to match, so the first only shows once the flag is on for everyone. |

Connections already on ToFi's key are read, repaired and removed whatever the flag says, so turning
it off never strands one that is being billed.

## `own-plaid-keys`

Only matters where `subscription-model` is on. It lets someone new use their own Plaid keys instead of a
plan, so target it by email. The app shows the option and the backend checks again when keys are saved.
Turning it off takes nothing away: keys already saved keep working and can still be updated.

## `sandbox-plaid-keys`

Checked in the backend only. It lets someone choose Plaid's sandbox when they first save their own keys;
everyone else gets production only. Target it by email. Where `subscription-model` is on, they need
`own-plaid-keys` too. Turning it off takes nothing away: sandbox keys already saved keep working and can
still be updated. A local backend ignores it and always uses the sandbox.

## `new-tabs`

App only. The redesigned Home, Calendar, Net Worth and Settings tabs, and Home's Expenses and Income pages
([design.md](design.md), "Redesigned tabs"). The tour shows them in the same look. Off,
they're all as they were. The other pages and sheets they open are the same either way.

To see it without PostHog, run demo mode with `EXPO_PUBLIC_DEMO_FLAGS=new-tabs` ([demo-mode.md](demo-mode.md)).

## `winter-ui`

App only. Snow falling over every screen from December to February, once signed in, and snow on the hills where `new-tabs`
is on too. Without `new-tabs` there are no hills, so only the snow falls. Left on, it does nothing the rest of the year.

## How it's wired

- `lib/featureFlags/client.ts` creates the one PostHog client, configured for flags only: no
  app lifecycle events, no session replay, no screen or touch capture, no event per flag read, no
  GeoIP lookup. Its cache lives in its own MMKV store, so last launch's flags are available on the
  first frame.
- `hooks/useFeatureFlagIdentity.ts` (mounted in `app/_layout.tsx`) follows Supabase auth. On
  sign-in it identifies the user to PostHog by their Supabase user id, with their lowercased email
  as a person property, and sends the email with flag requests so targeting works on the very
  first fetch. On sign-out it resets, so the next account on the device starts with no flags.
- `backend/src/lib/featureFlags.ts` asks PostHog's `/flags` endpoint directly, with the user id
  and lowercased email from the verified sign-in token, and gives up after two seconds.
- What reaches PostHog: the user id and email on sign-in, and the flag requests themselves.
  Nothing about transactions or accounts.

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

The backend reads the same two values as `POSTHOG_KEY` and `POSTHOG_HOST`:

- **Vercel → project → Environment variables:** add both to Production.
- **Locally:** `npm run db:start` copies them from `frontend/.env`.

Leaving the key unset is safe: every flag reads as off and nothing is sent.
