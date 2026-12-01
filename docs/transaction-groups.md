# Design: Transaction groups

Status: implemented. Scope: let the user put expenses and incomes (Venmo, Zelle, cash) under a named
**group** (a trip, a night out, a shared dinner), see them together, and mark the group resolved
once everyone has paid them back. Lives in the Calendar tab.

Mockups: the "Transaction Groups" design canvas (7 screens, plus a row of alternatives considered for the entry point). Screen numbers below refer to it.

## Problem

Shared spending is spread across days, accounts and categories, and so are the Venmos and Zelles
that pay it back. Nothing in ToFi today shows a trip as one thing, so the user can't easily see:

- what the whole trip cost them once friends paid them back;
- which trips are still waiting on money.

## Concepts

| Term | Meaning |
|---|---|
| **Group** | A named set of transactions. Name, colour, icon. |
| **Member** | A transaction in a group: an expense or an income. A transaction belongs to **at most one** group. |
| **Out / In / Net** | Sum of member expenses / sum of member incomes / `In − Out`. Net is what the group cost the user. |
| **Group dates** | First to last **expense** date, worked out from the members. Never shown to the user; used only for the calendar underline. Incomes never stretch the range. |
| **Active** | Default for a new group. Shown in the Groups card, its transactions kept out of the day cards. |
| **Resolved** | The user tapped "Mark resolved". Leaves the Groups card; its transactions go back to their own days on the Calendar, each with a pill naming the group. |

Status is set **by hand**: the app does not try to work out whether everyone has paid. The group
page shows Out / In / Net, which is enough for the user to judge. "Reopen" moves a resolved group
back to Active.

## Data model

Two new tables. Only IDs and names the user entered are stored, which keeps the
"raw financial data never persists" rule (`docs/architecture.md`, constraint 4).

```sql
CREATE TABLE transaction_groups (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES auth.users(id),
  name         text NOT NULL,
  color        text NOT NULL,          -- hex, same convention as categories.color
  icon         text,                   -- icon slug, same set as categories
  resolved_at  timestamptz,            -- null = Active
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE transaction_group_members (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                uuid NOT NULL REFERENCES auth.users(id),
  group_id               uuid NOT NULL REFERENCES transaction_groups(id) ON DELETE CASCADE,
  plaid_transaction_id   text,         -- same id space transfers' *_plaid_transaction_id uses
  manual_transaction_id  uuid REFERENCES manual_transactions(id) ON DELETE CASCADE,
  created_at             timestamptz NOT NULL DEFAULT now(),
  CHECK ((plaid_transaction_id IS NOT NULL) <> (manual_transaction_id IS NOT NULL))
);
-- One group per transaction.
CREATE UNIQUE INDEX ON transaction_group_members (user_id, plaid_transaction_id)  WHERE plaid_transaction_id IS NOT NULL;
CREATE UNIQUE INDEX ON transaction_group_members (user_id, manual_transaction_id) WHERE manual_transaction_id IS NOT NULL;
```

Both tables get the user-scoped RLS policy every other table has (`auth.uid() = user_id`).

**Linked paybacks join automatically.** An income linked as a reimbursement to a member expense
counts as part of that group without a member row of its own (`effectiveGroupIdByItemId`), so a
reimbursed expense never shows at full cost inside its group. It is derived from the link: unlinking
the reimbursement takes the payback out, and a payback the user put in another group stays there.
Its Group field says which group it's in and why, instead of offering chips.

Whether a member is an expense or an income is not stored; it comes from the transaction's sign in
the feed, like everywhere else.

### What cannot be a member

- Transfer legs (`account_transfer`, `credit_card_payment`) and swept/excluded rows. They are not
  spending or income, and putting them in a group would make its totals wrong. They get no
  checkbox in the Add transactions picker.

### Keeping IDs valid

- **Pending to posted.** When a pending Plaid transaction settles, it gets a new ID.
  `transactions.migrateIds` already repoints `transaction_overrides` and `transfers`; it must also
  repoint `transaction_group_members.plaid_transaction_id`. Without this, every transaction added
  to a group while still pending would drop out of the group on settlement.
- **Retraction.** No cleanup needed. A member whose transaction is gone from the feed is simply
  skipped by `summarizeGroup`, so it counts nowhere and shows nowhere. (Unlike a transfer, an
  orphan member can't hide real spending.)
- **Manual delete.** `ON DELETE CASCADE` removes the member row.
- **Deleting a group** removes its member rows only. The transactions are untouched.

## Effect on existing totals

- **Home, budgets and category totals: unchanged.** Each member keeps its own category and date
  there. Groups do not net incomes against expenses for budgets; the existing reimbursement link is
  still the way to do that, and it works the same whether or not the transactions are grouped.
- **Calendar day totals and shading follow the rows on screen.** Day IN/OUT, day shading
  (`daySquares.ts`) and the Calendar's month total count only what the day cards show (UI §2):
  - **Active group:** its members are not in the day cards, so they count nowhere on the Calendar
    yet. They are visible in the Groups card and on the group page.
  - **Resolved group:** every member counts on its own day, exactly as if it were not grouped.

## API

New tRPC router `transactionGroups` (`backend/src/routers/transactionGroups.ts`), all
`protectedProcedure`, with a user-scoped repository like the other CRUD routers:

| Procedure | Input | Notes |
|---|---|---|
| `list` | – | Groups plus their member rows. The client derives everything else. |
| `create` | name, color, icon | Creates an empty group; transactions are added with `addMembers`. |
| `update` | id, name?, color?, icon? | |
| `delete` | id | |
| `addMembers` | groupId, members[] | Fails with a clear error if any transaction is already in another group, naming it. |
| `removeMembers` | groupId, member ids[] | |
| `resolve` / `reopen` | id | Sets / clears `resolved_at`. |

## Client derivation

`frontend/lib/groups/groupSummary.ts`, pure and unit-tested like `aggregateMonth.ts`:

```ts
groupSummary(group, members, feedById) => {
  items: FeedItem[],            // members found in the feed, date-sorted
  out, in, net,                 // from each item's own amount (see below)
  firstDate, lastDate,          // expense dates only
  status: 'active' | 'resolved',
}
```

Out and In use each transaction's **raw amount**, not `netAmount`. If a grouped expense also has a
reimbursement link to a grouped Venmo, using `netAmount` would count the payback twice.

Hook: `useTransactionGroups()` (query + mutations, same pattern as `useTransfers`). The feed
resolver adds `groupId` to each `FeedItem` so the Calendar can pull members out without a second
lookup.

For the Calendar, a step after the feed is resolved (`lib/groups/calendarFeed.ts`) drops every
member of an **Active** group. Members of a **Resolved** group pass through unchanged; their
`groupId` is what the row reads to draw the group pill.

Everything downstream (`groupByDay`, `dayTotals`, `daySquares`, the calendar filter) then works
unchanged. Only the Calendar tab applies this step; Home, budgets and category screens use the
plain feed.

## UI

### 1. Calendar tab: Groups card (screens 1, 4)

A card above the first day card, scrolling with the list. New groups are created from the "+"
menu (§4), not from this card.

- **Active groups only, in every month, until resolved.** No month label, even for a group from
  an earlier month.
- **Each row:** icon, name, transaction count, Net (e.g. −$759)
  under it, and a `›` chevron at the right so it reads as tappable. Tap opens the group page.
- **Totals are always whole-group,** never the visible month's slice.
- **No active groups (screen 5):** the card is not shown at all; the list starts with the day
  cards. Creating a group is always possible from the "+" menu (§4). No Resolved list: a resolved
  group leaves this card and its transactions go back into the day cards (§2).
- The Calendar filter does not hide the card; the day cards follow the filter as today.

### 2. Day cards (screens 1, 4)

**Active group: not in the day cards.**
- Its transactions are left out of the day cards entirely, until it is resolved.
- Adding a transaction to a group removes it from its day card at once; removing it from the
  group puts it back.

**Resolved group: its transactions are back on their own days, each with a group pill.**
- Every member shows as a normal row on its own date (Trader Joe's on Dec 5, Sam's Zelle on
  Dec 6), with its own amount and category.
- Under the amount, a small pill in the group colour reading "Group: <name> ›" ("Group: Holiday
  party ›"). Tapping the pill opens the group page; tapping the rest of the row opens the
  transaction editor as today.
- A payback that's in the group through the expense it reimbursed shows only the group pill, not
  the reimbursement pill as well: the purple icon and amount already mark it as a reimbursement.
- Day IN/OUT and shading count these rows as normal.
- Reopening the group takes its transactions out of the day cards again and puts it back in the
  Groups card.

### 3. Calendar grid

- Active groups: a 3px underline in the group colour under each cell from the group's first to
  last expense date. This is the only mark an active group leaves on the grid.
- Resolved groups: no underline. Their transactions shade their own days as normal.
- Two active groups on one day: the underline splits into two segments.

### 4. Creating a group and adding to it (screens 2, 3, 5, 6, 7)

- **"+" menu (screens 5, 6):** the Calendar tab's header button is a "+" (`useCreateFlow`)
  and is the app's only write button: Home no longer has one. It opens a small anchored menu (`components/groups/CreateMenu.tsx`, built
  like the month picker's popover): "New transaction" and "New group" (with a NEW tag and the
  line "Keep a trip's spending and paybacks together").
  - **New-feature dot:** a small teal dot on the "+" button until the user opens the menu once.
    Opening the menu clears it for good (`useGroupsMenuSeen`, an MMKV preference). The NEW tag
    shows on that first opening only.
  - "New transaction" does what the old pen button did.
- **New group** (`NewGroupSheet`): from the "+" menu. It asks for a name, a
  colour and an icon. The colour is a row of swatches (`GROUP_PALETTE`, no violet, so a group pill
  never looks like the reimbursement purple), starting on one picked automatically. Behind the `group-emoji` flag, the icon is an
  emoji: a button opens the phone's keyboard, and the first emoji typed becomes the icon
  (`GroupEmojiButton`, `lib/groups/emoji.ts`), stored as the emoji itself. It starts on none, the
  generic group symbol. Both are optional. Then it opens the new, empty group
  page (screen 7).
- **Add transactions** (button on the group page, next to "Mark resolved") opens a full-height
  picker:
  - Recent transactions, newest first, in day cards with a checkbox on each row. Expenses and
    incomes (Venmo, Zelle, cash) alike. Tap rows to select several.
  - A search field at the top (merchant name, note, amount) for older transactions; the list
    pages further back as you scroll.
  - Rows already in another group are dimmed, show "In <group name>" and can't be selected.
    Transfers are left out.
  - A footer sums the selection ("$1,120.00 out" and "$70.00 in" as two separate labels, per
    design.md's no-dot-separator rule) above an "Add N transactions" button, which returns to the
    group page. The list shows 60 rows at a time with "Show more".
- The transaction sheets (`TransactionDetailSheet`, and `ManualTransactionSheet` when editing)
  get a **Group** field (`GroupField`): chips for "None", each active group, and the
  transaction's own group if resolved. Applied on tap, not with Save, since membership is its own
  write. This is also how a transaction is removed from a group (pick "None").

### 5. Group page (screen 2)

A bottom sheet over the Calendar (`components/groups/GroupSheet.tsx`), the way category and
account details open, with the picker pushed inside it as a second view.


- **Header:** back, name, status pill (amber "Active" / green "Resolved"), transaction count. No date range.
- **List:** every member in day cards, expenses and incomes together, rows as on the Calendar tab
  (built with `DayGroupedTransactions` on the group's items). Tapping a row opens the transaction
  editor.
- **Totals card** under the header, styled like the summary row under the Calendar tab's month
  grid (`MonthCalendar`): Income (left, `text-income`), Expenses (centre, `text-expense`),
  Balance (right, `text-textPrimary`), labels in `font-sansMed text-xs`, amounts in
  `font-display text-md` through `formatAmount`, on a `rounded-xl bg-surface` card with
  `shadow.sm`.
- **Empty group (screen 7),** right after "+ New group": the totals card at $0.00 and, instead
  of day cards, an empty state ("No transactions yet. Add the expenses and Venmos from this
  trip.") with a large "Add transactions" button. "Mark resolved" is hidden until the group has
  at least one transaction.
- **Actions:** "Add transactions" (opens the picker, §4) and "Mark resolved" (or "Reopen" once
  resolved). The header's "…" button offers Rename (iOS), Change colour (Colour & icon with the
  `group-emoji` flag on), and Delete group. Colour
  & icon opens the same swatches and emoji button as the New group sheet, each applied as it's picked, with the
  group's badge and pill as a preview. One item for both keeps Android's menu within the three
  buttons its alerts allow.
- **Opening a group from the transaction editor:** a payback that's in a group through its expense
  shows "Group: <name> ›" under its amount instead of the Group field. Tapping it closes the editor
  and opens the group page. The group page is mounted once for the whole tab tree
  (`AppGroupSheet`), so this works from every screen the editor opens on.

## Edge cases

| Case | Behaviour |
|---|---|
| Grouped transaction is later marked as a transfer | Not allowed: the transfer sheet asks to remove it from the group first. |
| Pending transaction | Can be added; the amount updates when it posts; ID migrates (see above). |
| Group with only incomes | Allowed (e.g. collecting money for a gift). |
| Venmo arrives after the group is resolved | User adds it through the editor's Group field. It shows on its own day with the group pill. |
| Trip spans two months (Oct 30 – Nov 2) | While active: underline in both months, Groups card in both. Once resolved: each transaction back in its own month. |
| Account filter on Calendar | Day cards follow it. Group totals always use every account. |
| Masked amounts | All group amounts respect the existing `$****` masking. |

## Build order

1. Migration + repository + `transactionGroups` router + RLS, with router tests.
2. Extend `transactions.migrateIds` and the orphan sweep to cover group members.
3. `groupSummary.ts` + tests (totals, raw-amount rule, dates, cross-month).
4. `useTransactionGroups`, `groupId` on `FeedItem`.
5. Group page, reachable from the transaction editor's Group field.
6. "+" menu with the new-feature dot, "New group", and the Add transactions picker.
7. Calendar: Groups card, `calendarFeed.ts` (hide active members), group pill on resolved
   members' rows, grid underline.

Each step ships on its own; 1–5 give a working feature with the editor as the only entry point.

## Not in this version

- **Tracking who owes what** or how much is expected back. Resolving is by hand.
- **Matching paybacks to specific expenses** from the group. The existing reimbursement link
  still exists for budget netting.
- **Group budgets** ("Japan: $2,000").
- **Automatic grouping** by date range or location.
- **Nested groups.**
