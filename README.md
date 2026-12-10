# PalDuo

PalDuo is a website for people who manage money together, for example couples or housemates.

- Green and yellow color palette, glassmorphism and bento layout.
- Sign in with Google (or email and password).
- Shared folders. You can invite other users by email.
- Overview by day, week, and month.
- Daily Expenses: allowance for the day, expenses (category, amount), amount left.
- Savings Tracker: add savings, take out, and utang (debt) from savings with interest.
  - **Fixed amount:** you set the interest in pesos. It is added one time. ₱1,000 + ₱50 = ₱1,050.
  - **Weekly percent:** you set a percent. It is added again for each full week that the utang is not paid. The count starts on the pay-back date (or on the borrow date if you do not set a pay-back date). ₱1,000 at 2% unpaid for 3 weeks = ₱1,060.
- Bill reminders 3 days before each due date (see below).
- Expected Expenses: bills (the category is the bill name) with due date, repeat (weekly, monthly, yearly), and who pays.
- Profile: change photo, username, password. Log out. Delete account.

The site is plain HTML, CSS, and JavaScript. It has no build step.
The backend is **Firebase** (Authentication + Cloud Firestore). The free Spark plan is sufficient.

## Files

```
public/index.html        Page shell (double-click to open)
public/logo.svg          Logo and favicon
public/js/icons.js       Icon set and logo drawing
public/css/styles.css    Design
public/js/config.js      Firebase keys, currency, categories  <-- you edit this
public/js/backend.js     Firebase and demo backends
public/js/app.js         Screens and actions
public/js/utils.js       Dates, money, utang interest
firestore.rules          Database security rules
firebase.json            Firebase Hosting and Firestore settings
```

## Run it now (no setup)

PalDuo works at once in **demo mode**. You do not need Firebase for this.

- **Fastest:** double-click `public/index.html`. It opens in your browser.
- **With a local server** (needed later for real Google sign-in):
  - Windows: double-click `start-windows.bat`
  - Mac or Linux: run `./start-mac-linux.sh`
  - Then open `http://localhost:8080`. (Python 3 or Node.js must be installed.)

In demo mode, sign-in is simulated and the data stays only in this browser (localStorage).
To test two people, sign in as Alex, make a folder, and invite `sam@demo.palduo`.
Then log out, sign in as Sam, and accept the invitation.

Demo mode starts when `apiKey` in `public/js/config.js` is empty.

## Bill reminders

PalDuo reminds you when a bill is due in 3 days or less, or is overdue. It reminds every member of the folder.

- In the app: a "Bill reminders" card on Home, Overview, and Bills, a count in the sidebar, and a short message when you open PalDuo.
- Browser alerts: click **Turn on browser alerts** and allow notifications. PalDuo then shows one alert per bill per day. It checks again every hour while PalDuo is open (also in a background tab).
- Limit: when PalDuo is fully closed, no alert comes. Alerts to a closed browser or phone need a server: Firebase Cloud Functions + Firebase Cloud Messaging (Blaze plan), or a daily email service. This is not included yet.
- Browser alerts need `http://localhost` or `https://`. They do not work when you double-click `index.html`. The in-app reminders work everywhere.
- To change 3 days, edit `REMIND_DAYS` in `public/js/app.js`.

## Brand

The logo is `public/logo.svg` (also drawn in `public/js/icons.js`). Preview: `brand/logo-preview.png`.
It is a thick gold coin that stands on its edge. Two faces that look at each other are cut through it,
so the coin is two halves that make one whole. Other concepts are in `brand/concepts/`.

- Green and yellow color palette, glassmorphism and bento layout.
- Sign in with Google (or email and password).
- Shared folders. You can invite other users by email.
- Overview by day, week, and month.
- Daily Expenses: allowance for the day, expenses (category, amount), amount left.
- Savings Tracker: add savings, take out, and utang (debt) from savings with interest.
  - **Fixed amount:** you set the interest in pesos. It is added one time. ₱1,000 + ₱50 = ₱1,050.
  - **Weekly percent:** you set a percent. It is added again for each full week that the utang is not paid. The count starts on the pay-back date (or on the borrow date if you do not set a pay-back date). ₱1,000 at 2% unpaid for 3 weeks = ₱1,060.
- Bill reminders 3 days before each due date (see below).
- Expected Expenses: bills (the category is the bill name) with due date, repeat (weekly, monthly, yearly), and who pays.
- Profile: change photo, username, password. Log out. Delete account.

The site is plain HTML, CSS, and JavaScript. It has no build step.
The backend is **Firebase** (Authentication + Cloud Firestore). The free Spark plan is sufficient.

## Files

```
public/index.html        Page shell (double-click to open)
public/logo.svg          Logo and favicon
public/js/icons.js       Icon set and logo drawing
public/css/styles.css    Design
public/js/config.js      Firebase keys, currency, categories  <-- you edit this
public/js/backend.js     Firebase and demo backends
public/js/app.js         Screens and actions
public/js/utils.js       Dates, money, utang interest
firestore.rules          Database security rules
firebase.json            Firebase Hosting and Firestore settings
```

## Run it now (no setup)

PalDuo works at once in **demo mode**. You do not need Firebase for this.

- **Fastest:** double-click `public/index.html`. It opens in your browser.
- **With a local server** (needed later for real Google sign-in):
  - Windows: double-click `start-windows.bat`
  - Mac or Linux: run `./start-mac-linux.sh`
  - Then open `http://localhost:8080`. (Python 3 or Node.js must be installed.)

In demo mode, sign-in is simulated and the data stays only in this browser (localStorage).
To test two people, sign in as Alex, make a folder, and invite `sam@demo.palduo`.
Then log out, sign in as Sam, and accept the invitation.

Demo mode starts when `apiKey` in `public/js/config.js` is empty.

## Bill reminders

PalDuo reminds you when a bill is due in 3 days or less, or is overdue. It reminds every member of the folder.

- In the app: a "Bill reminders" card on Home, Overview, and Bills, a count in the sidebar, and a short message when you open PalDuo.
- Browser alerts: click **Turn on browser alerts** and allow notifications. PalDuo then shows one alert per bill per day. It checks again every hour while PalDuo is open (also in a background tab).
- Limit: when PalDuo is fully closed, no alert comes. Alerts to a closed browser or phone need a server: Firebase Cloud Functions + Firebase Cloud Messaging (Blaze plan), or a daily email service. This is not included yet.
- Browser alerts need `http://localhost` or `https://`. They do not work when you double-click `index.html`. The in-app reminders work everywhere.
- To change 3 days, edit `REMIND_DAYS` in `public/js/app.js`.

## Brand

The logo is `public/logo.svg` (also drawn in `public/js/icons.js`). Preview: `brand/logo-preview.png`.
It is a coin with a rim. A thin cut splits the face of the coin into two halves.
The cut is the outline of two faces that look at each other. Each half is one person, and together they make one coin.
It is flat and uses one color, so it stays clear from a 16px browser icon to a large sign. Use gold on green, or green on cream.

- Green and yellow color palette, glassmorphism and bento layout.
- Sign in with Google (or email and password).
- Shared folders. You can invite other users by email.
- Overview by day, week, and month.
- Daily Expenses: allowance for the day, expenses (category, amount), amount left.
- Savings Tracker: add savings, take out, and utang (debt) from savings with interest.
  - **Fixed amount:** you set the interest in pesos. It is added one time. ₱1,000 + ₱50 = ₱1,050.
  - **Weekly percent:** you set a percent. It is added again for each full week that the utang is not paid. The count starts on the pay-back date (or on the borrow date if you do not set a pay-back date). ₱1,000 at 2% unpaid for 3 weeks = ₱1,060.
- Bill reminders 3 days before each due date (see below).
- Expected Expenses: bills (the category is the bill name) with due date, repeat (weekly, monthly, yearly), and who pays.
- Profile: change photo, username, password. Log out. Delete account.

The site is plain HTML, CSS, and JavaScript. It has no build step.
The backend is **Firebase** (Authentication + Cloud Firestore). The free Spark plan is sufficient.

## Files

```
public/index.html        Page shell (double-click to open)
public/logo.svg          Logo and favicon
public/js/icons.js       Icon set and logo drawing
public/css/styles.css    Design
public/js/config.js      Firebase keys, currency, categories  <-- you edit this
public/js/backend.js     Firebase and demo backends
public/js/app.js         Screens and actions
public/js/utils.js       Dates, money, utang interest
firestore.rules          Database security rules
firebase.json            Firebase Hosting and Firestore settings
```

## Run it now (no setup)

PalDuo works at once in **demo mode**. You do not need Firebase for this.

- **Fastest:** double-click `public/index.html`. It opens in your browser.
- **With a local server** (needed later for real Google sign-in):
  - Windows: double-click `start-windows.bat`
  - Mac or Linux: run `./start-mac-linux.sh`
  - Then open `http://localhost:8080`. (Python 3 or Node.js must be installed.)

In demo mode, sign-in is simulated and the data stays only in this browser (localStorage).
To test two people, sign in as Alex, make a folder, and invite `sam@demo.palduo`.
Then log out, sign in as Sam, and accept the invitation.

Demo mode starts when `apiKey` in `public/js/config.js` is empty.

## Bill reminders

PalDuo reminds you when a bill is due in 3 days or less, or is overdue. It reminds every member of the folder.

- In the app: a "Bill reminders" card on Home, Overview, and Bills, a count in the sidebar, and a short message when you open PalDuo.
- Browser alerts: click **Turn on browser alerts** and allow notifications. PalDuo then shows one alert per bill per day. It checks again every hour while PalDuo is open (also in a background tab).
- Limit: when PalDuo is fully closed, no alert comes. Alerts to a closed browser or phone need a server: Firebase Cloud Functions + Firebase Cloud Messaging (Blaze plan), or a daily email service. This is not included yet.
- Browser alerts need `http://localhost` or `https://`. They do not work when you double-click `index.html`. The in-app reminders work everywhere.
- To change 3 days, edit `REMIND_DAYS` in `public/js/app.js`.

## Brand

The logo is `public/logo.svg` (also drawn in `public/js/icons.js`).
It is a gold coin. On its green face, two people face each other, like the portraits on old coins.
A small spark sits between them: the goal they share. The space between their faces makes a cup shape,
so the coin also "holds" what they build together.

- Green `#062a1c` / `#1fa06a` / `#34c38a` (prosperity)
- Gold `#facc15` / `#fde047` (accent)
- Fonts: Outfit (titles and numbers), Plus Jakarta Sans (text). Without internet, the page uses system fonts.
- Icons: hand-made inline SVG in `public/js/icons.js`. No emoji, no icon download.

## Set up Firebase (real Google sign-in and shared data)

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
