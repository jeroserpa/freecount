# Freecount — Product Specification

A private expense tracker for a couple (2 users), replacing Tricount.
Installable PWA, used primarily on phones, right after paying.

Status: **draft v1** — to be agreed before any code is written.

---

## 1. Goals & non-goals

### Goals
- Log an expense in **< 10 seconds** from a phone, right after paying.
- **One continuous ledger** — no more "one Tricount per month". Filter by any month / date range.
- Track **personal expenses too** (private), without polluting the shared balance.
- Settle the shared balance **proportionally to income** (monthly, with an optional yearly adjustment).
- Support **recurring expenses**, **custom splits**, and **refunds**.
- A proper **analytics** page.

### Non-goals (v1)
- More than 2 users / multiple households / friends groups.
- Multiple currencies (EUR only).
- Bank synchronisation / receipt OCR.
- Native iOS/Android apps.

---

## 2. Users & privacy

- Exactly **two users** (a "household"). Once both accounts exist, the database refuses any new sign-up.
- **Personal entries are private**: only their owner can see them (enforced in the database, not just hidden in the UI).
- **Shared entries** (anything that affects the balance) are visible to both.
- **Incomes are visible to both** — unavoidable, since the split ratio reveals them anyway.

---

## 3. Entries

Everything in the ledger is an **entry**. An entry has:

| Field | Notes |
|---|---|
| kind | `expense` or `refund` (money coming back, e.g. electricity overpayment refund) |
| amount | Positive, in EUR, stored as integer cents |
| date | Day the money moved (no time needed) |
| paid by / received by | One of the two users |
| category | User-editable list (see §4) |
| split type | See below |
| note | Optional **name** ("Supermarket", "Netflix"), shown as the entry's title (falls back to the category) |
| recurring template | Optional link, if generated from a recurring expense |

### 3.1 Split types

| Split type | Meaning | Affects balance? | Visible to |
|---|---|---|---|
| **Personal** | Only concerns the payer | No | Owner only |
| **Shared** *(default)* | Split using the **period ratio** (50/50 or income-based), resolved when the period closes | Yes | Both |
| **Custom** | Explicit split: percentages (e.g. 70/30) or fixed amounts | Yes | Both |
| **For the other** | Paid by me, 100% for the other person | Yes | Both |

Key design rule: **"Shared" entries are not divided when they are entered.**
They are divided when the period is closed, using that period's ratio. That is what makes
income-based splitting possible, since incomes are only known at the end of the month.

### 3.2 Refunds

A refund is money **received** (e.g. the electricity company pays back an overcharge).

- It records **who received the money** (same field as "paid by" on an expense) and has the same split types.
- In the balance it is a **negative expense** for the receiver: whoever received it is holding money that is
  partly the other's, so they owe the other person their share.
- The refund is independent of the original expense: it does not matter who paid the original bill,
  only who received the refund.

Example (shared, 50/50 ratio):
| Entry | Effect on balance |
|---|---|
| She pays electricity €200 | I owe her €100 |
| Company refunds €60 **to me** | I owe her €30 more → I owe her €130 |
| *(alternative)* Company refunds €60 **to her** | She owes me €30 → I owe her €70 |

In every case the net shared electricity cost is €140, split €70 / €70.
- Refunds are, by default, in a dedicated **"Refunds ↩️" category**, so they are easy to find.
  The user may instead pick the original category (e.g. "Utilities") to get *net* utility spend in analytics.
  Both work in the balance; only analytics differ.

### 3.3 Settlements

A **settlement** is a transfer between the two users ("I sent her €257") that pays off the balance.
It is not an expense and never appears in spending analytics.

---

## 4. Categories

- Fully editable by the users: **name, emoji icon, colour**, order, archive (hide without deleting history).
- Categories are shared by both users (used for both shared and personal entries).
- Optional **monthly budget** per category (for analytics — see §7).
- Seeded defaults (editable): 🛒 Groceries, 🏠 Rent, 💡 Utilities, 🍽️ Restaurants, 🚆 Transport,
  🎉 Leisure, 🏥 Health, 🧴 Household, 🎁 Gifts, ✈️ Travel, ↩️ Refunds, 📦 Other.

---

## 5. Periods, income & the balance

### 5.1 Periods
- A **period** is a calendar month.
- States: `open` → `closed`. Entries that affect the balance (everything except *Personal*) in a closed month
  are **locked**, and so are its incomes; editing requires reopening the month, which drops its ratio snapshot
  until it is closed again. Personal entries stay editable (they never affect the balance).

### 5.2 Ratio modes
Chosen **globally** (household setting), can be changed at any time; the mode in force is **snapshotted**
into each period when it closes:
- **50/50**
- **Income-proportional** — ratio = my income / (my income + her income)
- **Fixed manual** — e.g. 60/40 (stored as the share of one named person)

### 5.3 Monthly income
- At (or after) the end of each month, each user enters their **net income for that month**.
- If a user hasn't entered it, the app falls back to their **reference income** (a default monthly amount set in settings) and marks the ratio as *estimated*.
- If an income is still unknown (no entry and no reference income), the month uses 50/50, marked *estimated*.
- An entered income of 0 is valid (that person bears 0% of that month's shared entries).

### 5.4 Closing a period
1. App shows: total shared spend, incomes, the resulting ratio, what each should have paid vs actually paid.
2. Result: *"You owe her €257"* (including any unpaid balance carried from earlier periods).
3. Users confirm → period is **closed**, ratio snapshotted.
4. The transfer is recorded as a **settlement** (can be recorded later; unpaid balances carry over).

### 5.5 Running balance (open period)
The balance shown everywhere is the total over the whole history: closed months use their snapshot ratio,
open months use a ratio computed live from the current mode and the incomes entered (with the fallbacks above).
It is labelled "estimate" when an open month uses an estimated ratio.

### 5.6 Yearly adjustment (optional)
Monthly incomes fluctuate (bonuses, 13th month, etc.). Optionally, once a year:
1. Each user enters their **actual yearly net income**.
2. The app recomputes the whole year's shared spend with the **yearly ratio**, compares with what the
   monthly ratios produced, and shows the difference: *"With the yearly ratio, she owes you €184 more."*
3. Confirming creates an **adjustment** line added to the balance (settled like any other balance).
4. One adjustment per year; it can be updated (e.g. after closing the remaining months) or removed.

Only "Shared" entries are affected by ratios; Custom and "For the other" entries are never re-divided.

### 5.7 Rounding
All amounts in integer cents. When a split produces a fractional cent, the remainder is assigned
deterministically (to the payer), so both users always see identical numbers.

---

## 6. Recurring expenses

- Templates: amount, category, split type, payer, note, schedule (monthly on day N; yearly; every N weeks/months).
- Two independent switches per template:
  - **Add automatically** — on: the entry is added on its date (rent, subscriptions); off: a "to confirm"
    reminder asks for the real amount (electricity, water).
  - **Notify us** — push notification when it is added (both people) or due (reminder). Off: silent.
- Listed on Home (next ones due + monthly commitment) and in full under Recurring, where each can be edited.
- Templates can be paused, edited (future occurrences only), or ended (optional end date).
- Create one from Settings → Recurring, or tick **Repeat** when adding an expense (that expense becomes the
  first occurrence).
- Confirming a reminder with a different amount makes it the suggestion for the next one. Reminders can be skipped.
- An *auto* occurrence falling in a closed month becomes a reminder instead (closed months are locked).
- Personal templates are private, like personal entries.
- Monthly schedules on the 29th–31st fall on the last day of shorter months, without drifting.
- Used by analytics for **fixed vs variable** spend and a next-month **forecast**.

---

## 7. Analytics

One filter row scopes the whole page: **scope** (*My costs* = my share of shared entries + my personal ones;
*Shared* = household shared spending, full amounts) and **range** (3 / 6 / 12 months). Each user sees shared data
+ **their own** personal data only (RLS). The page starts at the first month with data, so months before you
started using the app don't count as €0 in averages.

- **KPI tiles** for the selected month: total vs the average of the earlier months in range, fixed (recurring)
  share, personal total (My costs) or who paid (Shared), and my ratio for the month.
- **Forecast**: next month's spending already committed by recurring expenses.
- **Spending per month**: column chart (tap a month to select it), with a table view.
- **Categories** of the selected month: bars with the comparison to the earlier-months average; tapping a
  category filters the whole page to it (its trend over time).
- **Budgets**: optional monthly budget per category for *shared* spending; shown with % used and an
  "over budget" warning in the Shared scope.
- **Who paid** the shared spending of the month.
- **My share** of shared expenses per month (ratio history).
- **Export**: CSV of the range from Stats, or of everything from Settings (UTF-8 with BOM, spreadsheet-safe);
  plus a full JSON backup of everything visible (categories, months, incomes, transfers, recurring, adjustments).

---

## 8. Screens (v1)

1. **Home** — live balance ("You owe her €42 · estimate"), this month's shared total, pending recurring reminders, last entries.
2. **Quick add** (big "+" button, always reachable) — amount keypad → category grid (emojis) → save.
   Defaults: paid by me, today, *Shared*. Split, date, note, refund toggle one tap away.
3. **Ledger** — list grouped by day, by month, filter by shared/personal and category, search on note, category
   or amount. Tap to edit.
4. **Balance** — total balance, months (open/closed, month page with incomes and close/reopen), transfers,
   yearly adjustment.
5. **Stats** — see §7.
6. **Settings** (⚙️ on Home) — profile, household, split mode & reference income, categories (with budgets),
   recurring expenses, export.

---

## 9. Non-functional requirements

- **Offline**: can add/edit entries without network; syncs automatically when back online.
- **Real-time**: an entry added by one user appears on the other's phone within seconds.
- **Installable** on iOS and Android home screens; feels like a native app (no browser chrome).
  On Android, long-pressing the app icon offers shortcuts: Add expense, Balance, Ledger.
- **Fast**: quick-add usable within ~1s of opening the app.
- **Data ownership**: full CSV export; the database is ours (Postgres).
- **Cost**: free hosting tiers.
- **Language**: UI in English for v1 (i18n-ready).

---

## 10. Notifications

Opt-in per device (Settings → Notifications). A device is notified when the partner adds a shared expense,
refund or transfer, when a month is closed, when a recurring bill needs confirming, and when a recurring expense
is added automatically. Personal entries never notify anyone. Tapping a notification opens the related screen.

## 11. Open / later
- Attach receipt photo to an entry.
- Configurable period length (other than calendar month).
