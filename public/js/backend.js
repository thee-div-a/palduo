// Backend layer. Two implementations with the same interface:
//  - Firebase (Google sign-in + Firestore) when config.apiKey is set
//  - Demo (localStorage) when config.apiKey is empty
//
// Interface:
//  auth.onChange(cb)            cb(user|null)  user = {uid,email,displayName,photoURL,providers[]}
//  auth.signInGoogle()
//  auth.signInEmail(email, pw) / auth.signUpEmail(name, email, pw)
//  auth.signOut()
//  auth.setPassword(pw)         changes password, or adds one to a Google-only account
//  auth.updateProfile({displayName, photoURL})
//  auth.deleteAccount()
//  auth.sendVerify() / auth.sendReset(email) / auth.reload()   email checks and password reset
//  db.watch(colPath, cb, where?) where = [field, "==" | "array-contains", value]
//  db.list(colPath) / db.get(docPath) / db.add(colPath, data) / db.set(docPath, data, merge?)
//  db.update(docPath, data)     supports "a.b" paths and db.arrayUnion / arrayRemove / deleteField
//  db.remove(docPath)


const DEMO = !firebaseConfig.apiKey;

const UNION = "__union", REMOVE = "__remove", DELETE = "__delete";
const sentinels = {
  arrayUnion: (...values) => ({ [UNION]: values }),
  arrayRemove: (...values) => ({ [REMOVE]: values }),
  deleteField: () => ({ [DELETE]: true }),
};

async function createBackend() {
  return DEMO ? createDemoBackend() : createFirebaseBackend();
}

/* ------------------------------------------------------------------ */
/* Firebase                                                            */
/* ------------------------------------------------------------------ */
async function createFirebaseBackend() {
  const base = `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}`;
  const [{ initializeApp }, A, F] = await Promise.all([
    import(`${base}/firebase-app.js`),
    import(`${base}/firebase-auth.js`),
    import(`${base}/firebase-firestore.js`),
  ]);
  const app = initializeApp(firebaseConfig);
  const fa = A.getAuth(app);
  const fs = F.getFirestore(app);
  if (USE_EMULATORS && ["localhost", "127.0.0.1"].includes(location.hostname)) {
    A.connectAuthEmulator(fa, "http://127.0.0.1:9099", { disableWarnings: true });
    F.connectFirestoreEmulator(fs, "127.0.0.1", 8085);
  }
  const google = new A.GoogleAuthProvider();
  google.setCustomParameters({ prompt: "select_account" });

  const norm = (u) => u && {
    uid: u.uid,
    email: (u.email || "").toLowerCase(),
    displayName: u.displayName || (u.email || "").split("@")[0],
    photoURL: u.photoURL || "",
    providers: u.providerData.map((p) => p.providerId),
    emailVerified: !!u.emailVerified,
  };

  // Run an action. If Firebase asks for a recent login, sign in again and retry once.
  async function withRecentLogin(fn) {
    try { return await fn(); }
    catch (e) {
      if (e.code !== "auth/requires-recent-login") throw e;
      const u = fa.currentUser;
      if (u.providerData.some((p) => p.providerId === "google.com")) {
        await A.reauthenticateWithPopup(u, google);
      } else {
        const pw = window.prompt("For security, type your current password again:");
        if (!pw) throw new Error("Cancelled.");
        await A.reauthenticateWithCredential(u, A.EmailAuthProvider.credential(u.email, pw));
      }
      return fn();
    }
  }

  const conv = (data) => {
    const out = {};
    for (const [k, v] of Object.entries(data)) {
      if (v && typeof v === "object" && UNION in v) out[k] = F.arrayUnion(...v[UNION]);
      else if (v && typeof v === "object" && REMOVE in v) out[k] = F.arrayRemove(...v[REMOVE]);
      else if (v && typeof v === "object" && DELETE in v) out[k] = F.deleteField();
      else out[k] = v;
    }
    return out;
  };

  const auth = {
    onChange: (cb) => A.onAuthStateChanged(fa, (u) => cb(norm(u))),
    signInGoogle: () => A.signInWithPopup(fa, google),
    signInEmail: (email, pw) => A.signInWithEmailAndPassword(fa, email, pw),
    async signUpEmail(name, email, pw) {
      const cred = await A.createUserWithEmailAndPassword(fa, email, pw);
      await A.updateProfile(cred.user, { displayName: name });
      if (REQUIRE_EMAIL_VERIFICATION) await A.sendEmailVerification(cred.user).catch((e) => console.warn("verify email", e));
      await cred.user.reload();
    },
    sendVerify: () => A.sendEmailVerification(fa.currentUser),
    sendReset: (email) => A.sendPasswordResetEmail(fa, email),
    // after the user clicks the link in the email: read the new state, and get a new token so the security rules see it
    async reload() { await fa.currentUser.reload(); await fa.currentUser.getIdToken(true); return norm(fa.currentUser); },
    signOut: () => A.signOut(fa),
    setPassword(pw) {
      const u = fa.currentUser;
      const hasPw = u.providerData.some((p) => p.providerId === "password");
      return withRecentLogin(() => hasPw
        ? A.updatePassword(u, pw)
        : A.linkWithCredential(u, A.EmailAuthProvider.credential(u.email, pw)));
    },
    // Photo is stored in Firestore (users/{uid}.photo), not in Auth, because a
    // data URL is too long for the Auth photoURL field.
    updateProfile: ({ displayName }) => A.updateProfile(fa.currentUser, { displayName }),
    deleteAccount: () => withRecentLogin(() => A.deleteUser(fa.currentUser)),
    current: () => norm(fa.currentUser),
  };

  const db = {
    ...sentinels,
    watch(colPath, cb, whereClause) {
      let q = F.collection(fs, colPath);
      if (whereClause) q = F.query(q, F.where(...whereClause));
      // A new ledger can reach the server a moment after its first watch starts. Then the rules
      // refuse the watch once. Try again a few times before giving up.
      let unsub = null, stopped = false, tries = 0;
      const start = () => {
        unsub = F.onSnapshot(q,
          (snap) => { tries = 0; cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))); },
          (err) => {
            if (!stopped && err.code === "permission-denied" && tries < 4) { tries++; setTimeout(() => { if (!stopped) start(); }, 800 * tries); return; }
            console.error("watch", colPath, err); cb([]);
          });
      };
      start();
      return () => { stopped = true; unsub?.(); };
    },
    async list(colPath) {
      const snap = await F.getDocs(F.collection(fs, colPath));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    },
    async get(docPath) {
      const s = await F.getDoc(F.doc(fs, docPath));
      return s.exists() ? { id: s.id, ...s.data() } : null;
    },
    async add(colPath, data) { return (await F.addDoc(F.collection(fs, colPath), data)).id; },
    set: (docPath, data, merge = false) => F.setDoc(F.doc(fs, docPath), conv(data), { merge }),
    update: (docPath, data) => F.updateDoc(F.doc(fs, docPath), conv(data)),
    remove: (docPath) => F.deleteDoc(F.doc(fs, docPath)),
  };
  return { mode: "firebase", auth, db };
}

/* ------------------------------------------------------------------ */
/* Demo (localStorage)                                                 */
/* ------------------------------------------------------------------ */
// localStorage can be missing or blocked (private mode, sandboxed frames). Fall back to memory.
const mem = {};
const store = {
  getItem: (k) => { try { return localStorage.getItem(k); } catch { return mem[k] ?? null; } },
  setItem: (k, v) => { try { localStorage.setItem(k, v); } catch { mem[k] = v; } },
  removeItem: (k) => { try { localStorage.removeItem(k); } catch { delete mem[k]; } },
};

function createDemoBackend() {
  const KEY = "palduo-demo-v1";
  const SESSION = "palduo-demo-session";
  // Older demo data used "folders". Move it to "ledgers" so no data is lost.
  const migrate = (st) => {
    for (const k of Object.keys(st.docs || {})) {
      const d = st.docs[k];
      if (k.startsWith("invites/") && d && "folderId" in d) { d.ledgerId = d.folderId; d.ledgerName = d.folderName; delete d.folderId; delete d.folderName; }
      if (k.startsWith("folders/")) { st.docs["ledgers/" + k.slice(8)] = d; delete st.docs[k]; }
    }
    return st;
  };
  const load = () => { try { return migrate(JSON.parse(store.getItem(KEY)) || { docs: {}, users: {} }); } catch { return { docs: {}, users: {} }; } };
  let state = load();
  const listeners = new Set();
  const authListeners = new Set();
  const save = () => { store.setItem(KEY, JSON.stringify(state)); listeners.forEach((l) => l()); };
  window.addEventListener("storage", (e) => {
    if (e.key === KEY) { state = load(); listeners.forEach((l) => l()); }
    if (e.key === SESSION) authListeners.forEach((l) => l(currentUser()));
  });

  const uidFor = (email) => "demo_" + email.replace(/[^a-z0-9]/gi, "_");
  function currentUser() {
    const email = store.getItem(SESSION);
    const u = email && state.users[email];
    return u ? { uid: u.uid, email, displayName: u.displayName, photoURL: "", providers: u.providers.slice(), emailVerified: true } : null;
  }
  const emit = () => { const u = currentUser(); authListeners.forEach((l) => l(u)); };
  function login(email) { store.setItem(SESSION, email); emit(); }
  const err = (code, message) => Object.assign(new Error(message), { code });

  const auth = {
    onChange(cb) { authListeners.add(cb); setTimeout(() => cb(currentUser())); return () => authListeners.delete(cb); },
    // Demo "Google" sign-in: the app shows an account picker and passes the result here.
    async signInGoogle(pick) {
      if (!pick) throw err("demo/no-pick", "Choose a demo account.");
      const email = pick.email.toLowerCase();
      if (!state.users[email]) state.users[email] = { uid: uidFor(email), displayName: pick.name, providers: ["google.com"], pw: null };
      save(); login(email);
    },
    async signInEmail(email, pw) {
      email = email.toLowerCase();
      const u = state.users[email];
      if (!u || u.pw !== pw) throw err("auth/invalid-credential", "Wrong email or password.");
      login(email);
    },
    async signUpEmail(name, email, pw) {
      email = email.toLowerCase();
      if (state.users[email]) throw err("auth/email-already-in-use", "This email already has an account.");
      if (pw.length < 6) throw err("auth/weak-password", "Use 6 or more characters.");
      state.users[email] = { uid: uidFor(email), displayName: name, providers: ["password"], pw };
      save(); login(email);
    },
    async signOut() { store.removeItem(SESSION); emit(); },
    async sendVerify() {},
    async sendReset() {},
    async reload() { return currentUser(); },
    async setPassword(pw) {
      if (pw.length < 6) throw err("auth/weak-password", "Use 6 or more characters.");
      const u = state.users[store.getItem(SESSION)];
      u.pw = pw; if (!u.providers.includes("password")) u.providers.push("password");
      save(); emit();
    },
    async updateProfile({ displayName }) {
      state.users[store.getItem(SESSION)].displayName = displayName; save(); emit();
    },
    async deleteAccount() {
      const email = store.getItem(SESSION);
      delete state.users[email]; save(); store.removeItem(SESSION); emit();
    },
    current: currentUser,
  };

  const clone = (o) => JSON.parse(JSON.stringify(o));
  const childrenOf = (colPath) => {
    const prefix = colPath + "/";
    return Object.entries(state.docs)
      .filter(([k]) => k.startsWith(prefix) && !k.slice(prefix.length).includes("/"))
      .map(([k, v]) => ({ id: k.slice(prefix.length), ...clone(v) }));
  };
  const match = (doc, w) => {
    if (!w) return true;
    const v = doc[w[0]];
    return w[1] === "array-contains" ? Array.isArray(v) && v.includes(w[2]) : v === w[2];
  };
  const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  function applyPath(obj, path, value) {
    const parts = path.split(".");
    let o = obj;
    for (const p of parts.slice(0, -1)) o = o[p] = o[p] && typeof o[p] === "object" ? o[p] : {};
    const last = parts.at(-1);
    if (value && typeof value === "object" && UNION in value) o[last] = [...new Set([...(o[last] || []), ...value[UNION]])];
    else if (value && typeof value === "object" && REMOVE in value) o[last] = (o[last] || []).filter((x) => !value[REMOVE].includes(x));
    else if (value && typeof value === "object" && DELETE in value) delete o[last];
    else o[last] = value;
  }

  const db = {
    ...sentinels,
    watch(colPath, cb, whereClause) {
      const run = () => cb(childrenOf(colPath).filter((d) => match(d, whereClause)));
      listeners.add(run); setTimeout(run);
      return () => listeners.delete(run);
    },
    async list(colPath) { return childrenOf(colPath); },
    async get(docPath) { const d = state.docs[docPath]; return d ? { id: docPath.split("/").at(-1), ...clone(d) } : null; },
    async add(colPath, data) { const id = newId(); state.docs[`${colPath}/${id}`] = clone(data); save(); return id; },
    async set(docPath, data, merge = false) {
      const target = merge ? clone(state.docs[docPath] || {}) : {};
      for (const [k, v] of Object.entries(data)) applyPath(target, k, v);
      state.docs[docPath] = target; save();
    },
    async update(docPath, data) {
      if (!state.docs[docPath]) throw err("not-found", "Not found.");
      for (const [k, v] of Object.entries(data)) applyPath(state.docs[docPath], k, v);
      save();
    },
    async remove(docPath) { delete state.docs[docPath]; save(); },
  };
  return { mode: "demo", auth, db };
}
