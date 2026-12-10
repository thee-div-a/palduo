// PalDuo configuration.
//
// 1. Create a Firebase project (see README.md).
// 2. Paste your web app config below.
// 3. If apiKey stays empty, PalDuo runs in DEMO MODE:
//    data stays only in this browser (localStorage) and sign-in is simulated.

const firebaseConfig = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: "",
};

// Firebase JS SDK version loaded from the Google CDN.
const FIREBASE_SDK_VERSION = "12.0.0";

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
