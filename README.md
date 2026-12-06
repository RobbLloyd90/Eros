# Eros

A mobile-first personal budgeting app built with React, TypeScript, and Vite, packaged for
Android with Capacitor. It tracks monthly incoming, outgoings, savings, credit/debt, goals, and a
food budget. Data is stored locally on the device.

- [Getting started](#getting-started)
- [Running the app](#running-the-app)
- [Testing](#testing)
- [Linting and formatting](#linting-and-formatting)
- [Building for Android](#building-for-android)
- [Importing historic budgeting data](#importing-historic-budgeting-data)

## Getting started

Requirements: Node.js 20.19+ or 22.12+ (required by Vite; developed on Node 24) and npm.

```bash
npm install --legacy-peer-deps
```

`--legacy-peer-deps` is currently required: `eslint-plugin-react` has not yet declared support
for ESLint 10, so a plain `npm install` fails with an `ERESOLVE` error.

## Running the app

```bash
npm run dev        # or: make start
```

Open the URL Vite prints (usually http://localhost:5173). For the intended layout, use your
browser's device toolbar at a mobile portrait size such as 390 × 844.

In development mode the app logs in automatically as a **Developer** profile (PIN `1234`) seeded
with sample data. Production and Android builds always start at the lock screen with no demo data.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server with hot reload |
| `npm run build` | Type-check and create a production build in `dist/` |
| `npm run preview` | Serve the production build locally |

## Testing

Tests use Jest and jsdom and live in `tests/`, mirroring the `src/` layout.

```bash
npm test                      # run the whole suite once (or: make test)
npm run test:watch            # re-run affected tests on save
npm run test:coverage         # run with a coverage report
npx jest tests/utils          # run one folder
npx jest -t "parseMonthKey"   # run tests whose name matches
```

`npm run test:coverage` prints a summary and writes an HTML report to
`coverage/lcov-report/index.html`.

Tests that depend on today's date freeze the clock with `jest.useFakeTimers()` and
`jest.setSystemTime(...)`, so they keep passing as the real date moves on. Follow the same
pattern for any new date-sensitive test.

## Linting and formatting

```bash
npm run lint       # ESLint, strict: zero warnings allowed (or: make lint)
npm run format     # Prettier, rewrites src/ in place (or: make format)
npx tsc -b         # type-check only, without building
```

Lint fails on any warning (`--max-warnings 0`). The codebase currently has existing lint errors,
mostly `no-explicit-any`, so `npm run lint` exits with errors. To check only the files you
changed, pass them directly, for example `npx eslint src/hooks/useLedgerData.ts`.

## Building for Android

```bash
npm run android:sync      # build the web app and copy it into the Android project
npm run android:open      # open the project in Android Studio
npm run android:release   # build a signed release APK
```

The release APK is saved to `android/app/build/outputs/apk/release/app-release.apk`. It is only
signed if `android/keystore.properties` exists. Without that file the build produces
`app-release-unsigned.apk` instead, which Android won't install.

### Installing on a phone without the Play Store

This puts the signed release APK straight onto your phone (sideloading). You need Developer
options turned on, and `adb` installed on the computer (it comes with Android Studio's platform
tools).

1. **Build the APK.** From the project root:

   ```bash
   npm run android:release
   ```

   Check that `android/app/build/outputs/apk/release/app-release.apk` exists. If you only see
   `app-release-unsigned.apk`, signing isn't set up. See [Signing setup](#signing-setup).

2. **Turn on USB debugging.** On the phone, go to **Settings → System → Developer options** and
   switch on **USB debugging**. The menu path varies by manufacturer.

3. **Connect the phone.** Plug it in with a USB cable that carries data, not just charge. If the
   phone asks what the USB connection is for, choose **File transfer**. When **Allow USB
   debugging?** appears, tick **Always allow from this computer** and tap **Allow**.

4. **Check the computer can see the phone:**

   ```bash
   adb devices
   ```

   The phone should be listed with `device` next to it. If it says `unauthorized`, unlock the
   phone and accept the prompt from step 3. If nothing is listed, try another cable or USB port.

5. **Install the app:**

   ```bash
   adb install -r android/app/build/outputs/apk/release/app-release.apk
   ```

   `-r` replaces an existing install and keeps its data, so the same command works for updates.
   When you see `Success`, open **Eros** from the app drawer.

**Without a cable:** copy `app-release.apk` to the phone (for example through Google Drive, email,
or USB file transfer) and tap it in the **Files** app. The first time, Android asks you to allow
that app to **Install unknown apps**. Allow it, go back, and tap **Install**. If Play Protect
warns that the app is unrecognised, tap **More details → Install anyway**.

#### Installing updates

- Rebuild with `npm run android:release` and run the same `adb install -r` command. Your data is
  kept.
- Every update must be signed with the **same keystore**. If the key changes, Android refuses the
  update with `INSTALL_FAILED_UPDATE_INCOMPATIBLE`. The only fix is to uninstall the app, which
  **deletes all app data**. Export a backup from **Settings → Data Backup** before doing that.
- Back up `android/app/release-key.keystore` and `android/keystore.properties` somewhere safe
  outside the repository. Both are git-ignored, so if you lose them you can't update the
  installed app.
- To label versions, increase `versionCode` (a whole number) and `versionName` in
  [`android/app/build.gradle`](android/app/build.gradle) before building. If `versionCode` is lower
  than the installed version, the install fails with `INSTALL_FAILED_VERSION_DOWNGRADE`.

#### Signing setup

Only needed if `android/keystore.properties` doesn't exist yet. Generate a key once:

```bash
keytool -genkey -v -keystore android/app/release-key.keystore \
  -alias eros -keyalg RSA -keysize 2048 -validity 10000
```

Then create `android/keystore.properties`. `storeFile` is relative to `android/app/`:

```properties
storeFile=release-key.keystore
storePassword=<your keystore password>
keyAlias=eros
keyPassword=<your key password>
```

### Biometrics

Users turn on fingerprint sign-in in **Settings → Sign-in options → Set up biometrics**, then use
the fingerprint button on the lock screen. The PIN always works as well.

- **Android app:** uses the phone's own fingerprint prompt (`@capgo/capacitor-native-biometric`).
  The phone must have a screen lock and at least one fingerprint set up in its Settings.
  Android's in-app WebView doesn't support WebAuthn, which is why the app uses the native prompt.
- **Browser (`npm run dev`):** uses WebAuthn, such as Windows Hello or Touch ID. This needs a
  secure page (`https://` or `localhost`). Biometrics set up in the Android app can't be used in a
  browser, and the reverse is also true.

After adding or updating a Capacitor plugin, run `npm run android:sync` so Android picks it up.

## Importing historic budgeting data

You can load past months from an Excel spreadsheet: **Settings → Data Backup → Import**, then
choose an `.xlsx` file. Entries are added to the month given on each row, and a summary is shown
afterwards.

Import supports five sections: **Incoming**, **Outgoings**, **Savings**, **Credit Debt**, and
**Food Budget**. Goals, settings, and themes are not imported. To restore a complete profile,
use **Import Backup File** with a JSON backup instead.

### Workbook layout

- Save the file as **Excel Workbook (`.xlsx`)**. The older `.xls` format and CSV are not supported.
- Use **one worksheet per section**, named as in the table below. Names are not case-sensitive,
  and spaces or punctuation are ignored, so `Credit Debt`, `credit/debt`, and `CREDIT-DEBT` all
  work.
- **Row 1 must be the header row.** Columns can be in any order, and header capitalisation and
  spacing don't matter.
- Every sheet must have a **Month** column, so each row says which month it belongs to. One sheet
  can cover many months.
- You only need to include the sections you want to import. Other worksheets (notes, totals, and
  so on) are ignored.

### Required columns

A sheet is imported only if it has **all** of its required columns. If any are missing, the
whole sheet is skipped and the summary lists the missing columns.

| Worksheet name | Also accepted | Required columns |
| --- | --- | --- |
| `Incoming` | `Income`, `Inflows` | Entry Name, Category, Expected, Actual, Month |
| `Outgoings` | `Outgoing`, `Outflows` | Entry Name, Category, Expected, Actual, Month |
| `Savings` | | Entry Name, Current Balance, Contribution, Interest Earned, Month (Category is optional) |
| `Credit Debt` | `Credit`, `Debt` | Entry Name, Remaining Loan Value, Min Payment, Interest Accrued, Actual Payment, Month |
| `Food Budget` | `Food` | Store Name, Item Description, Category, Payment Method, Price, Month |

Alternative header spellings that are also recognised: `Name` (for Entry Name), `Gategory`
(for Category), `Minimum Payment`, `Remainig Loan Value`, `Store`, `Item`, and `Method`.

### Example sheets

**Incoming**

| Entry Name | Category | Expected | Actual | Month |
| --- | --- | --- | --- | --- |
| Salary | Salary | 2000 | 2000 | 2026-05 |
| Freelance | Freelance | 300 | 275.50 | 2026-05 |

**Outgoings**

| Entry Name | Category | Expected | Actual | Month |
| --- | --- | --- | --- | --- |
| Rent | Housing | 900 | 900 | 2026-05 |
| Electricity | Utilities | 60 | 64.20 | 2026-05 |

**Savings**

| Entry Name | Category | Current Balance | Contribution | Interest Earned | Month |
| --- | --- | --- | --- | --- | --- |
| Moneybox | Lifetime ISA | 4000 | 200 | 12.50 | 2026-05 |
| NEST | Pension | 12000 | 150 | 0 | 2026-05 |

**Credit Debt**

| Entry Name | Remaining Loan Value | Min Payment | Interest Accrued | Actual Payment | Month |
| --- | --- | --- | --- | --- | --- |
| Credit Card | 1200 | 35 | 18.40 | 100 | 2026-05 |

**Food Budget**

| Store Name | Item Description | Category | Payment Method | Price | Month |
| --- | --- | --- | --- | --- | --- |
| Tesco | Weekly shop | Food | Debit | 54.20 | 2026-05 |
| Cafe Nero | Latte | Coffee | Credit | 3.40 | 2026-05 |

### Cell values

| Column | What's accepted |
| --- | --- |
| **Month** | `2026-05`, `2026-05-14`, `05/2026`, `01/05/2026` (UK day-first), `May 2026`, `May-26`, or a cell formatted as an Excel date. Only the year and month are used. |
| **Amounts** | Plain numbers or text such as `£1,200.50`. Brackets mean negative: `(12.50)` → -12.50. Values are rounded to the nearest penny. A blank amount is treated as 0, except **Price**, which is required. |
| **Payment Method** | Anything containing `cash` or `debit` becomes **Debit / Cash**; anything containing `credit` becomes **Credit**. Other values are rejected. |
| **Entry Name / Item Description** | Required. Rows without them are reported and skipped. |
| **Category** | Optional for Incoming, Outgoings, and Savings. On Savings the column itself can be left out, and values are matched to the app's savings categories regardless of capitalisation, including abbreviations such as `LISA`, `JISA`, `S&S`, and `S&S ISA`. **Required for Food Budget**: a food row with a blank category is reported and skipped. Any text is accepted, such as `Coffee` or a custom category like `Takeaway`. |
| **Store Name** | Optional; may be left blank. |

### What happens on import

- Each row is added to the month in its **Month** column. Months that don't exist in the app yet
  are created.
- **Food items** are dated the **1st of that month** and keep the category from the sheet.
- **Outgoings** are tagged **fixed**. Nothing is marked as recurring; edit an entry in the app
  afterwards if it should repeat.
- **Incoming, Outgoings, and Food Budget** rows belong only to their own month; nothing is
  copied into other months. A row that already exists in that month is skipped, so importing the
  same file twice is safe. It counts as existing if that month already has an entry in the same
  section with the same name (not case-sensitive), or for food the same store, item, and price.
  Repeated identical rows in one file are all imported (for example, two £3.40 lattes in the
  same month), as long as they aren't already in the app.
- **Savings and Credit Debt** rows are treated as accounts that continue month to month:
  - A savings account is the same account in every month if it has the same **Entry Name and
    Category** (not case-sensitive; abbreviations like `LISA` match `Lifetime ISA`). One bank can
    hold several accounts, for example an ISA and a regular saver. A debt is the same account if it
    has the same **Entry Name**.
  - **The spreadsheet replaces savings and debt for every month it covers.** After importing,
    that month's savings and debt are exactly the accounts on the sheet. Any other savings or
    debt already in that month (old imports, entries added by hand, or copies carried over from
    the previous month) is removed and can't be carried back in. Incoming, Outgoings, Food,
    goals, and months the sheet doesn't cover are not touched.
  - Each account keeps one identity across all months, so it is never duplicated when you open a
    month. If the account was already in that month, it keeps its identity and your own settings
    (interest rate, recurring contribution, payment date, links to goals) while taking the
    sheet's values.
  - If the sheet has **two rows for the same account in the same month**, the later row is used
    and the summary lists the row that was ignored.
  - If an account is **missing from a month**, from its first appearance up to the last month on
    that sheet, it is kept with **0 values**. Months before an account first appears are left
    alone.
  - **Category typos are fixed** when the same account name in the month before or after has a
    similar, more common spelling that isn't already used in this month (for example
    `Reagular Saver` becomes `Regular Saver`). Each correction is listed in the import summary.
- **Invalid rows don't stop the import.** Valid rows are added, and the summary lists every
  skipped sheet and every rejected row with its spreadsheet row number. Fix those rows and
  import the file again; already-imported rows will be skipped.

### Before you import

1. Check each worksheet name matches a section in the table above.
2. Check row 1 of each sheet contains every required column, including **Month**.
3. Make sure the month format is unambiguous. Prefer `2026-05` or a real Excel date cell.
4. Export a backup first (**Settings → Export My Data**) so you can restore if needed.
