# Subscriptions

How ToFi's plan works, how to set it up, and the order to launch it in. Everything new is behind the
`subscription-model` flag ([feature-flags.md](feature-flags.md)).

## The plan

| | Connections | Price |
| --- | --- | --- |
| Free | None. Manual transactions, groups, reimbursements and Apple Card all work. | $0 |
| Trial, 2 weeks | 3 banks and 1 investment account in total | $0 |
| Paid | No advertised limit. The backend stops at 20 as a guard against abuse. | $4.99 a month or $49.99 a year |
| Own Plaid keys | No limit, on the user's own Plaid account | $0 |

- **The trial's limit counts connections made, not connections held.** Unlinking doesn't give one back,
  since Plaid charges for the month either way. Fixing a broken connection doesn't use one.
- **Connections are removed 3 days after a trial or plan ends**, so ToFi stops paying Plaid for them.
  Until then, subscribing brings the accounts straight back.
- **Own keys** stay with everyone who already uses them. Someone new can only
  add them with the `own-plaid-keys` flag on for their email.
- **Deleting a ToFi account doesn't cancel the subscription.** Only Apple can. The delete sheet offers
  Apple's cancel page first when a plan would renew.

## How it works

1. The app buys through the App Store using RevenueCat's SDK (`frontend/lib/subscription/purchases.ts`),
   signed in to RevenueCat as the user's Supabase id.
2. RevenueCat calls `POST /webhooks/revenuecat` on every change. The backend doesn't trust what the
   call says: it asks RevenueCat for that user's current state and saves it in `subscriptions`. The app
   also asks for this right after a purchase, so nobody waits on the webhook.
   RevenueCat doesn't say when a refunded plan ended, or whether an ended one was the trial. For those,
   ToFi keeps what it saved: the day it first heard, and the kind of plan it was.
3. `plan.get` tells the app the plan, the connections used, and whether the user is on their own keys.
   The backend checks the limits again when a connection is made.
4. Once a day Vercel calls `GET /cron/remove-ended-connections`. It checks RevenueCat again for each
   ended plan, then removes its connections. **It only counts them until `REMOVE_ENDED_CONNECTIONS` is
   `true`.** It never touches connections on a user's own keys.

Two days before a trial's first charge the phone shows a reminder, scheduled on the phone itself
(`frontend/lib/subscription/trialReminder.ts`) and taken back if the trial is cancelled. Sandbox trials last
minutes, so it never shows in TestFlight.

App versions built before the purchase SDK was added can't buy. They show "Update ToFi from the App
Store" instead.

## Setup

### App Store Connect
1. Accept the Paid Apps agreement and fill in the tax and bank details.
2. Apply for the Small Business Program (Apple takes 15% instead of 30%).
3. Create a subscription group with two auto-renewing products at the same level: monthly at $4.99 and
   annual at $49.99. One group means one trial per person, and lets them switch between the two.
4. Add an introductory offer to both: free, 2 weeks, new subscribers.

### RevenueCat
1. Add the iOS app and its App Store Connect credentials.
2. Create an entitlement with the identifier **`plan`** exactly, and attach both products.
3. Create an offering, make it current, and add the products as its **monthly** and **annual**
   packages.
4. Under **Integrations → Webhooks**, add `<backend URL>/webhooks/revenuecat`. Set its Authorization
   header to `Bearer ` followed by the value of `REVENUECAT_WEBHOOK_SECRET`.
5. Point Apple's App Store Server Notifications at the address RevenueCat gives, so cancellations and
   renewals arrive promptly.
6. Leave the restore behaviour on its default, which moves a purchase to the account restoring it. The
   trial connections already used move with it.

### Environment variables

| Where | Variable | Value |
| --- | --- | --- |
| Vercel, Production | `TOFI_PLAID_*` | ToFi's own Plaid keys, see `backend/.env.example` |
| Vercel, Production | `REVENUECAT_SECRET_KEY` | A **v2** secret key whose only permission is reading customer information |
| Vercel, Production | `REVENUECAT_PROJECT_ID` | The project's id, starting `proj` |
| Vercel, Production | `REVENUECAT_WEBHOOK_SECRET` | A long random string, also used in the webhook's header |
| Vercel, Production | `CRON_SECRET` | A long random string; Vercel sends it by itself |
| Vercel, Production | `POSTHOG_KEY`, `POSTHOG_HOST` | Without them the backend reads the flag as off |
| Vercel, Production | `REMOVE_ENDED_CONNECTIONS` | Leave unset until the last launch step |
| GitHub Actions and expo.dev, production | `EXPO_PUBLIC_REVENUECAT_IOS_KEY` | RevenueCat's public iOS key, starting `appl_` |

## Launch

1. **Database.** Merge the migration on its own. Merging applies it to production.
2. **Backend.** Set the variables above, then deploy. In Vercel, open the cron job and choose **Run**.
   It should answer 200 with its counts. This also proves the path works through the rewrite in
   `vercel.json`, which Vercel's docs don't say.
3. **App.** Raise `version` in `app.json`, then build and submit. The purchase SDK is native code, so it
   can't go out as an over-the-air update. Submit the subscription for review with the build, and turn
   the flag on for the review account so App Review can see the plan.
4. **Try it.** Use an account that has never saved Plaid keys, since one with its own keys never sees the
   plan, and add its email to the flag. On TestFlight: start a trial, connect a bank and an
   investment account, reach a limit, unlink one, cancel, let it run out (sandbox time is
   sped up), subscribe, restore, and delete the account.
5. **Everyone.** Once the new version is live, set the flag to all users. The tour before sign-in only
   appears from here on: before signing in there is no email to match.
6. **Cleanup.** Read a few days of the job's counts in the logs. If they match the plans that ended, set
   `REMOVE_ENDED_CONNECTIONS` to `true` and redeploy.

**To turn it off,** switch the flag off. Nobody new can connect on ToFi's key, and existing connections
keep working and stay removable. People already paying keep being charged by Apple until they cancel.
