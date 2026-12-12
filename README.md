# PalDuo

**Live site: https://palduo2026.web.app**

PalDuo is a shared money ledger for partners. Each person has an account. Together they share one ledger.
Both people see the same records, and each person changes only their own entries.

## What PalDuo does

- **Sign in.** Use Google, or an email and a password. Firebase Authentication keeps the accounts.
- **Shared ledgers.** A ledger has 2 people only: you and the partner you invite. On Home, filter your ledgers by Owner or Partner.
- **Invites.** Type your partner's email. They see the invitation on their Home screen when they sign in with that email. They click Accept. A third person cannot join. 
- **Overview.** See the money by day, week, or month.
- **Daily Expenses.** Set the allowance for the day. Add expenses (category and amount). PalDuo shows the amount that is left. Both partner cards have the same layout. You can change only your own card. Your partner's card is read-only for you.
- **Savings Tracker.** Add savings and take money out.
- **Debt.** Lend money from savings with interest. Each debt has a borrower name.
  - *Fixed amount:* you set the interest in pesos. It is added one time. Example: ₱1,000 + ₱50 = ₱1,050.
  - *Weekly percent (compound):* you set a percent. At the end of each full week that the debt is not paid, the percent is added to the full amount that is still owed. The count starts on the pay-back date (or on the borrow date if you do not set one). A partial payment makes the amount owed smaller, so the next interest uses the smaller amount.
  - *Paid history:* when a debt is fully paid, it leaves the Debt list and stays in History with a "Paid" label.
- **Bills (Expected Expenses).** Add a bill with a name, amount, due date, and who pays. Click "Paid" when you pay it. Click "Undo" if you made a mistake. The same bill cannot be added or paid two times. "Recently paid" has a **month filter**: choose a month (or "All months") to see the bills paid in that month and their total.
- **Bill reminders.** PalDuo reminds both partners 3 days before a bill is due, and when it is late. You see a reminder card, a count in the sidebar, and a short message when you open PalDuo. You can also turn on browser alerts (see "Bill reminders" below).
- **Reports.** On a ledger's Overview, click "Report". Choose Day, Week, Month, Year, or Everything. Then download an **Excel file** (.xlsx, 6 sheets) or a simple **PDF**. For the PDF, your browser opens its print window: choose "Save as PDF".
- **Profile.** Change your photo, username, and password. Log out. Delete your account.

## How it is built

- The site is plain HTML, CSS, and JavaScript. There is no build step.
- **Firebase Authentication** does sign-in.
- **Cloud Firestore** stores the data and keeps both partners in sync. Changes show on both screens at once.
- **Firebase Hosting** puts the site online.
- If `apiKey` in `public/js/config.js` is empty, PalDuo runs in **demo mode** (see "Run it on your computer").

## Files and folders

```
public/                  The website. Firebase Hosting uploads this folder.
  index.html             Page shell
  logo.svg               Logo and favicon
  css/styles.css         Design (light and dark mode)
  js/config.js           Firebase web keys, currency, EmailJS, settings  <-- you edit this
  js/backend.js          Firebase backend and demo backend
  js/app.js              Screens, actions, reminders, reports
  js/utils.js            Dates, money, debt interest
  js/icons.js            Icon set and logo drawing
  js/fx.js               Glowing cursor and card border glow
brand/                   Logo files, previews, other logo concepts
firestore.rules          Database security rules
firestore.indexes.json   Database indexes (empty on purpose)
firebase.json            Firebase Hosting and Firestore settings
GO-LIVE.md               Step-by-step guide to set up Firebase and go live
start-windows.bat        Starts a local server (Windows)
start-mac-linux.sh       Starts a local server (Mac, Linux)
```

## Run it on your computer

- **Fastest (demo mode only):** double-click `public/index.html`.
- **With a local server** (needed for real Google sign-in and browser alerts):
  - Windows: double-click `start-windows.bat`
  - Mac or Linux: run `./start-mac-linux.sh`
  - Open `http://localhost:8080`. Python 3 or Node.js must be installed.

Do not double-click `index.html` when Firebase is on. Firebase sign-in does not work from `file://`.

**Demo mode.** It starts when `apiKey` in `public/js/config.js` is empty. Sign-in is simulated and the data stays only in this browser (localStorage). 


## Privacy

- Only the 2 people in a ledger can read or change it. Firestore rules (`firestore.rules`) enforce this. They also refuse bad data, such as a wrong type or a negative amount.
- A person can join a ledger only with an invitation sent to their email.
- A person changes only their own allowance and their own expenses.
- PalDuo stores your name, email, small profile photo, and your money records in Firebase. It has no ads and no analytics.
- The Firebase web keys in `public/js/config.js` are not secret. The security rules protect the data. Never put a service account file, a password, or a `.env` file in this folder.
- Never change the rules to `allow read, write: if true`. That makes all data public.
- If you collect real users' emails, add a privacy note. In the Philippines, the Data Privacy Act applies.

## Free plan (Spark) limits

PalDuo runs on the free Firebase Spark plan. The main limits are:

- Firestore: 1 GiB stored, 50,000 reads per day, 20,000 writes per day.
- Authentication (email and password): free for 50,000 monthly active users.
- Hosting: 10 GB stored, 10 GB transfer per month.
- Firebase sends only about 100 verification or reset emails a day.
- If you pass a limit, the app stops until the next day. Your data is not lost.

## Bill reminders

PalDuo reminds you when a bill is due in 3 days or less, or is late. Both partners get the reminder.

- In the app: a "Bill reminders" card on Home, Overview, and Bills, a count in the sidebar, and a short message when you open PalDuo.
- Browser alerts: click **Turn on browser alerts** and allow notifications. It checks every hour while PalDuo is open.
- When PalDuo is fully closed, no alert comes.
- Browser alerts need `http://localhost` or `https://`. They do not work from `file://`.
- To change the 3 days, edit `REMIND_DAYS` in `public/js/app.js`.

## Brand

The logo is `public/logo.svg` (also drawn in `public/js/icons.js`). Preview: `brand/logo-preview.png`.
It is a thick gold coin that stands on its edge. Two faces that look at each other are cut through it,
so the coin is two halves that make one whole. Other concepts are in `brand/concepts/`.

- Deep emerald `#07150f` / `#179468` / `#2fbf8a` (prosperity)
- Soft brass gold `#e6bd57` / `#f0d083` (accent)
- Effects: card borders glow where the mouse is; a soft gold cursor follows the mouse. Touch screens and "reduce motion" keep the normal cursor. Text fields keep the normal text cursor. Scrollbars are hidden, but scrolling still works.
- Fonts: Outfit (titles and numbers), Plus Jakarta Sans (text). Without internet, the page uses system fonts.
- Icons: hand-made inline SVG in `public/js/icons.js`. No emoji, no icon download.

## Notes

- Profile photos are made small (192 × 192 px) and kept in Firestore.
- Google accounts have no PalDuo password. In **Profile**, a Google user can **Set a password**. After that, the user can also sign in with email and password.
- Firebase asks for a recent sign-in before it changes a password or deletes an account. PalDuo then opens the Google window again (or asks for the current password).
- Currency is the Philippine peso (₱).
- Email verification is set by `REQUIRE_EMAIL_VERIFICATION` in `config.js`. If you change it, also change `verified()` in `firestore.rules`, then deploy.
- The Firebase SDK version is set in `config.js` (`FIREBASE_SDK_VERSION`).
