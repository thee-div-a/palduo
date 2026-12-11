# PalDuo

PalDuo is a website for people who manage money together, for example couples or housemates.

- Sign in with Google (or email and password).
- Shared ledgers for two partners. Each ledger has 2 people only: you and the partner you invite by email. On Home, filter your ledgers by Owner or Partner.
- Overview by day, week, and month.
- Daily Expenses: allowance for the day, expenses (category, amount), amount left.
- Savings Tracker: add savings, take out, and debt from savings with interest. Each debt has a borrower name.
  - **Fixed amount:** you set the interest in pesos. It is added one time. ₱1,000 + ₱50 = ₱1,050.
  - **Weekly percent (compound):** you set a percent. At the end of each full week that the debt is not paid,
    the percent is added to the full amount that is still owed, including the interest from past weeks.
    The count starts on the pay-back date (or on the borrow date if you do not set one).
    A partial payment makes the amount owed smaller, so the interest after it is calculated on the smaller amount.
- Expected Expenses: bills (the category is the bill name) with amount, due date, and who pays.
- Bill reminders 3 days before each due date. Each bill is one time: click "Paid" when you pay it, and "Undo" if you clicked by mistake. The same bill cannot be added or paid two times.
- Reports: on a ledger's Overview, click "Report". Choose Day, Week, Month, Year, or Everything, then download an Excel file (.xlsx, 6 sheets) or a simple PDF. For the PDF, your browser opens its print window at once: choose "Save as PDF".
- Daily: both partner cards have the same layout. You can change only your own card; your partner's card is read-only for you.
- Bills: "Recently paid" has a month filter. Choose a month (or "All months") to see the bills that you paid in that month and their total.
- Savings: when a debt is fully paid, it leaves the Debt list and stays in History with a "Paid" label.
- Profile: change photo, username, password. Log out. Delete account.
- Light mode and dark mode. Use the sun or moon button (sidebar, top bar, or sign-in page). PalDuo keeps your choice.

The site is plain HTML, CSS, and JavaScript. It has no build step.
The backend is **Firebase** (Authentication + Cloud Firestore). The free Spark plan is sufficient.

## Files

```
public/index.html        Page shell (double-click to open)
public/logo.svg          Logo and favicon
public/css/styles.css    Design
public/js/config.js      Firebase keys, currency, categories  <-- you edit this
public/js/backend.js     Firebase and demo backends
public/js/app.js         Screens and actions
public/js/utils.js       Dates, money, debt interest
public/js/icons.js       Icon set and logo drawing
public/js/fx.js          Glowing cursor and card border glow
brand/                   Logo files and previews
firestore.rules          Database security rules
firebase.json            Firebase Hosting and Firestore settings
start-windows.bat        Starts a local server (Windows)
start-mac-linux.sh       Starts a local server (Mac, Linux)
```

## Run it now (no setup)

PalDuo works at once in **demo mode**. You do not need Firebase for this.

- **Fastest:** double-click `public/index.html`. It opens in your browser.
- **With a local server** (needed later for real Google sign-in and browser alerts):
  - Windows: double-click `start-windows.bat`
  - Mac or Linux: run `./start-mac-linux.sh`
  - Then open `http://localhost:8080`. (Python 3 or Node.js must be installed.)

In demo mode, sign-in is simulated and the data stays only in this browser (localStorage).
The demo accounts are **Jazylle** (`jazylle@demo.palduo`) and **Duke** (`duke@demo.palduo`).
To test two people, sign in as Jazylle, make a ledger, and invite `duke@demo.palduo`.
Then log out, sign in as Duke, and accept the invitation.

Demo mode starts when `apiKey` in `public/js/config.js` is empty.

## Bill reminders

PalDuo reminds you when a bill is due in 3 days or less, or is overdue. It reminds both partners in the ledger. The "Bills due" box and the "Next bills" slideshow use the same bills.

- In the app: a "Bill reminders" card on Home, Overview, and Bills, a count in the sidebar, and a short message when you open PalDuo.
- Browser alerts: click **Turn on browser alerts** and allow notifications. PalDuo then shows one alert per bill per day. It checks again every hour while PalDuo is open (also in a background tab).
- Limit: when PalDuo is fully closed, no alert comes. Alerts to a closed browser or phone need a server: Firebase Cloud Functions + Firebase Cloud Messaging (Blaze plan). This is not included yet.
- Browser alerts need `http://localhost` or `https://`. They do not work when you double-click `index.html`. The in-app reminders work everywhere.
- To change 3 days, edit `REMIND_DAYS` in `public/js/app.js`.

## Brand

The logo is `public/logo.svg` (also drawn in `public/js/icons.js`). Preview: `brand/logo-preview.png`.
It is a thick gold coin that stands on its edge. Two faces that look at each other are cut through it,
so the coin is two halves that make one whole. Other concepts are in `brand/concepts/`.

- Deep emerald `#07150f` / `#179468` / `#2fbf8a` (prosperity)
- Soft brass gold `#e6bd57` / `#f0d083` (accent)
- Effects: card borders glow where the mouse is; a soft gold cursor follows the mouse. Touch screens and "reduce motion" keep the normal cursor. Text fields keep the normal text cursor. Scrollbars are hidden, but scrolling still works.
- Fonts: Outfit (titles and numbers), Plus Jakarta Sans (text). Without internet, the page uses system fonts.
- Icons: hand-made inline SVG in `public/js/icons.js`. No emoji, no icon download.

## Put the project on GitHub

Open a terminal in the `palduo` folder (the folder with this README), then run:

```
git init
git add .
git commit -m "PalDuo first version"
git branch -M main
git remote add origin https://github.com/<your-user>/palduo.git
git push -u origin main
```

If `git remote add` says "remote origin already exists", skip that line.
The `.gitignore` keeps logs, `node_modules`, `.env` files, and zip files out of the repository.
Note: the Firebase web keys in `public/js/config.js` are not secret. Firestore security rules protect the data.

## Set up Firebase (real sign-in and shared data)

Short version: see `GO-LIVE.md` (step by step, with the expected result of each step).

### 1. Make the Firebase project

1. Go to https://console.firebase.google.com and click **Create a project**. Name it `palduo`.
2. In the project, click the **Web** icon (`</>`) to add a web app. Name it `PalDuo`.
3. Copy the `firebaseConfig` values. Paste them into `public/js/config.js`.

### 2. Turn on sign-in

1. Go to **Build > Authentication > Get started**.
2. In **Sign-in method**, enable **Google**. Select a support email. Click **Save**.
3. Also enable **Email/Password**. (PalDuo uses it for "Set a password" and for email sign-in.)
4. In **Settings > Authorized domains**, make sure that your website domain is in the list.
   `localhost` and `<project-id>.web.app` are in the list by default.

### 3. Make the database

1. Go to **Build > Firestore Database > Create database**.
2. Select a location near you (for example `asia-southeast1`, Singapore).
3. Start in **production mode**.
4. Open the **Rules** tab. Replace all the text with the text in `firestore.rules`. Click **Publish**.

### 4. Test real sign-in on your computer

Google sign-in does not work when you double-click `index.html`. Use the start script and open `http://localhost:8080`.

### 5. Put the website online (Firebase Hosting)

1. Install Node.js. Then run `npm install -g firebase-tools`.
2. Run `firebase login`.
3. In the `palduo` folder, run `firebase use --add` and select your project.
4. Run `firebase deploy`.
   This uploads the `public` folder and the Firestore rules.
5. Open `https://<project-id>.web.app`.

## Notes

- Profile photos are made small (192 × 192 px) and kept in Firestore. You do not need Firebase Storage (Storage needs the paid Blaze plan).
- Google accounts have no PalDuo password. In **Profile**, a Google user can **Set a password**. After that, the user can also sign in with email and password.
- Firebase asks for a recent sign-in before it changes a password or deletes an account. PalDuo then opens the Google window again (or asks for the current password).
- Invitations: type the email of the other person's Google account. They see the invitation on their home screen when they sign in.
- Currency is Philippine peso (₱). To change it, edit `CURRENCY` and `LOCALE` in `config.js`.
- The Firebase SDK version is set in `config.js` (`FIREBASE_SDK_VERSION`). You can change it to a newer version.
