// PalDuo configuration.
//
// 1. Create a Firebase project (see README.md).
// 2. Paste your web app config below.
// 3. If apiKey stays empty, PalDuo runs in DEMO MODE:
//    data stays only in this browser (localStorage) and sign-in is simulated.

const firebaseConfig = {
  apiKey: "AIzaSyDgzHeegU0M_VbBQuJgHlPc-COrwfGI2Ck",
  authDomain: "palduo2026.firebaseapp.com",
  projectId: "palduo2026",
  storageBucket: "palduo2026.firebasestorage.app",
  messagingSenderId: "1034840237781",
  appId: "1:1034840237781:web:02bc705990d0663674a45c",
};

// Firebase JS SDK version loaded from the Google CDN.
const FIREBASE_SDK_VERSION = "12.19.0";

// For local tests only: true connects to the Firebase Emulator Suite on this computer
// (Auth on port 9099, Firestore on port 8085). It works only on localhost. Keep false for real use.
const USE_EMULATORS = false;

// Email verification. false = users do not need to click a link in an email. true = they must.
// If you change this, also change function verified() in firestore.rules, then deploy.
const REQUIRE_EMAIL_VERIFICATION = false;

// Invitation email (optional, free). Firebase cannot send "you are invited" emails by itself.
// PalDuo uses EmailJS (https://www.emailjs.com) for this. Leave the 3 values empty to turn it off.
// These 3 values are public by design (they are not passwords). See GO-LIVE.md, "Invitation emails".
const EMAILJS = {
  publicKey: "",
  serviceId: "",
  templateId: "",
};

// Money format. Change to "USD" / "en-US" etc. if you need.
const CURRENCY = "PHP";
const LOCALE = "en-PH";

const EXPENSE_CATEGORIES = [
  "Food", "Groceries", "Transport", "Bills", "Shopping",
  "Health", "Entertainment", "Rent", "Load / Internet", "Other",
];

const BILL_CATEGORIES = [
  "Rent", "Electricity", "Water", "Internet", "Phone",
  "Subscription", "Insurance", "Loan", "Tuition", "Other",
];
