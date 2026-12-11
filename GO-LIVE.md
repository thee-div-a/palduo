# PalDuo: go live (step by step)

Read this once. Then do each step in order. After each step, check the "Expected" line.

## Where is your data now?

- Today PalDuo runs in **demo mode**. This is because `apiKey` in `public/js/config.js` is empty.
- In demo mode, data stays only in your own browser (localStorage). There is **no database**.
- Other people cannot see it. If you clear the browser data, the data is gone.
- After you do the steps below, PalDuo uses **Firebase**. Firebase stores every account (Authentication) and every record (Cloud Firestore database): ledgers, expenses, allowances, savings, debts, bills, invitations, profiles.

## What you need

- A Google account.
- A computer with Node.js 18 or newer. Get it at https://nodejs.org (choose "LTS").
- The `palduo` folder (unzip `palduo.zip`).

## Step 1. Make the Firebase project

1. Open https://console.firebase.google.com and sign in.
2. Click **Create a project**. Name: `palduo`. Click **Continue**.
3. Turn off Google Analytics (you do not need it). Click **Create project**. Click **Continue** when it is ready.

Expected: you see the project home page.

## Step 2. Add a web app and copy the keys

1. On the project home page, click the **web icon** (`</>`).
2. App nickname: `PalDuo`. Do **not** tick "Firebase Hosting" here. Click **Register app**.
3. You see a block of code with `firebaseConfig`. Keep this page open.
4. Open `public/js/config.js` in a text editor.
5. Copy each value into the same name: `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`. Keep the quote marks. Save the file.

Expected: `apiKey` in `config.js` starts with `AIza`.

Note: these web keys are **not secret**. The security rules (Step 5) protect the data. Never put a "service account" file or a password in this folder.

## Step 2b. Already done? (your project: `palduo2026`)

Your keys are already in `public/js/config.js`. Do not paste the `import` lines or `getAnalytics`. PalDuo loads Firebase by itself. Analytics is not used.

## Step 3. Turn on sign-in

1. In the left menu, click **Build > Authentication**. Click **Get started**.
2. Click **Sign-in method**. Click **Email/Password**. Turn on the first switch ("Email/Password"). Leave "Email link" off. Click **Save**.
3. Click **Google**. Turn it on. Choose a support email. Click **Save**. (PalDuo shows a "Continue with Google" button and also email sign-up. Turn on both. If you skip Google, that button shows an error.)
4. Click **Settings > Authorized domains**. Check that `localhost` and `<project-id>.web.app` are in the list. If you use your own domain later, click **Add domain**.

Expected: "Email/Password" shows **Enabled** in the list.

## Step 4. Make the database

1. Click **Build > Firestore Database**. Click **Create database**.
2. Choose a location near your users (for example `asia-southeast1`). You cannot change it later. Click **Next**.
3. Choose **Start in production mode**. Click **Create**.

Expected: you see an empty database with a **Data** tab.

## Step 5. Put the rules and indexes in the database

You use the Firebase CLI (command line tool).

1. Open a terminal in the `palduo` folder.
   - Windows: open the folder, click the address bar, type `cmd`, press Enter.
   - Mac: right-click the folder, choose "New Terminal at Folder".
2. Run: `npm install -g firebase-tools`
   Expected: no red errors. Check with `firebase --version`. It shows a number.
3. Run: `firebase login`. A browser opens. Sign in with the same Google account.
   Expected: the terminal says "Success! Logged in as ...".
4. Run: `firebase use --add`. Choose your `palduo` project. Alias: type `default`. Press Enter.
   Expected: "Now using alias default".
5. Run: `firebase deploy --only firestore`
   Expected: "Deploy complete!" The rules in `firestore.rules` and the indexes in `firestore.indexes.json` are now live. (PalDuo needs no extra indexes, so the index file is empty on purpose.)

The rules do this:
- Only the 2 people in a ledger can read or change it.
- A ledger cannot have more than 2 people.
- A person can join only with an invitation to their email, and only after they verify that email.
- A person changes only their own allowance and their own expenses.
- Bad data is refused (wrong type, negative amount, very long text, wrong interest type).

## Step 6. Test on your computer

1. Run `./start-mac-linux.sh` (Mac, Linux) or double-click `start-windows.bat` (Windows).
2. Open `http://localhost:8080`.

Expected: you see the sign-in page. It has no "demo accounts" list.
Important: do **not** double-click `index.html` now. Firebase sign-in does not work from `file://`. Always use `http://localhost:8080`.

## Step 7. Put the website online (free)

1. In the terminal, run: `firebase deploy --only hosting`
2. Open the link that the terminal shows: `https://<project-id>.web.app`.

Expected: the same sign-in page, now on the internet. To update later, change the files and run `firebase deploy` again.

Other free hosts (Netlify, Cloudflare Pages, GitHub Pages) also work. Upload the `public` folder. Then add the new domain in **Authentication > Settings > Authorized domains**.

## Step 8. Test with two real emails

Use two emails you own: **A** and **B**.

1. Open the site. Click **Sign up**. Enter a name, email A, and a password (6+ characters). Click the button.
   Expected: you are in. A green bar says "verify your email".
2. Open your email A inbox (also check Spam). Click the link from Firebase.
   Expected: the page says "Your email has been verified".
3. Go back to PalDuo. Use the green bar to check again.
   Expected: the bar goes away.
4. Create a ledger. Add an allowance, an expense, a savings deposit, a debt (try "Weekly percent"), and a bill. Click **Paid** on the bill.
   Expected: each record appears at once.
5. Open **Firebase console > Firestore Database > Data**.
   Expected: you see `users`, `ledgers` (with `days`, `expenses`, `savings`, `bills`). This is your real data.
6. In the ledger, invite email B.
   Expected: "Invitation sent to ..." and the invite shows in the Firestore `invites` collection.
7. In another browser (or a private window), sign up with email B. Verify B in the same way.
8. On the home screen of B, click **Accept** on the invitation.
   Expected: B sees the same ledger and the same records. A sees B as the second person.
9. Try to invite a third email.
   Expected: PalDuo refuses. A ledger has 2 people only.
10. Close the browser. Open the site again and sign in.
    Expected: all data is still there. This proves that it is stored in the database.

## Email verification and password reset

- Verification: a new email/password user gets a verification email. Until they verify, they can use PalDuo, but they **cannot accept an invitation**. Google users are already verified.
- Password reset: on the sign-in page, click "Forgot password". Enter the email. Firebase sends a reset link. Expected: the email comes in less than 1 minute (check Spam).
- To change the email text: **Authentication > Templates**.
- Emails come from `noreply@<project-id>.firebaseapp.com`. They can go to Spam. A custom sender domain is optional.

## Free plan (Spark) limits

- Firestore: 1 GiB stored, 50,000 reads/day, 20,000 writes/day, 20,000 deletes/day.
- Authentication (email/password): free for 50,000 monthly active users.
- Hosting: 10 GB stored, 10 GB transfer per month.
- Firebase sends a limited number of emails per day (about 100 verification or reset emails a day on the free plan). For a big launch, move to the Blaze plan. Blaze has a free quota too, but needs a card. Set a **budget alert** in Google Cloud.
- If you pass a free limit, the app stops until the next day. Your data is not lost.
- Browser reminders work only while PalDuo is open. Reminders to a closed phone need Cloud Functions (Blaze plan). They are not included.

## Before you tell people about it

- Check that you did Step 5 (rules). Without rules, the database is closed and the app shows errors.
- Never change the rules to `allow read, write: if true`. That makes all data public.
- Add a privacy note if you collect real users' emails (for example in the Philippines, the Data Privacy Act applies).
- Back up the data now and then: Firebase console > Firestore > **Import/Export** (needs Blaze) or copy important records by hand.

## Invitation emails (free, no card)

Firebase cannot send "you are invited" emails. PalDuo uses **EmailJS** (free: 200 emails per month).
Without it, the invited person sees the invitation only after they open PalDuo and sign in with that email.

1. Go to https://www.emailjs.com. Click **Sign up free**. Verify your email.
2. **Email Services > Add New Service**. Choose **Gmail**. Click **Connect Account** and allow it. Click **Create Service**.
   Expected: you see a **Service ID** (for example `service_abc123`).
3. **Email Templates > Create New Template**. Set:
   - **To Email:** `{{to_email}}`
   - **Subject:** `{{from_name}} invited you to "{{ledger_name}}" on PalDuo`
   - **Content:**
     `Hi! {{from_name}} invited you to share the ledger "{{ledger_name}}" on PalDuo.`
     `1. Open {{app_url}}`
     `2. Sign up or sign in with THIS email address ({{to_email}}).`
     `3. Verify your email if PalDuo asks. Then click Accept on the invitation.`
   - Click **Save**. Expected: you see a **Template ID** (for example `template_xyz789`).
4. **Account > General**. Copy the **Public Key**.
5. Open `public/js/config.js`. Paste the 3 values into `EMAILJS`: `publicKey`, `serviceId`, `templateId`. Save.
6. Run `firebase deploy --only hosting`.
7. Test: invite your second email. Expected: the message "Invitation sent to ... We also sent an email." and the email arrives (check Spam).

Notes: the Public Key is public by design. It is not a password. In EmailJS, under **Account > Security**, you can add allowed domains (`palduo2026.web.app`). For more than 200 invitations a month, use a paid EmailJS plan, or Firebase "Trigger Email" extension (Blaze plan).

## Email verification is OFF

Users do not need to verify their email. To turn it on: set `REQUIRE_EMAIL_VERIFICATION = true` in `config.js`, set `function verified()` in `firestore.rules` to `request.auth.token.email_verified == true`, then run `firebase deploy`.
