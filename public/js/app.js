// PalDuo app: screens, actions, and forms.
// Uses globals from config.js, utils.js, icons.js, backend.js (loaded before this file).
(() => {
/* ================================================================== */
/* State                                                               */
/* ================================================================== */
let B; // backend
const S = {
  user: null, profile: null, ledgers: [], myInvites: [], ready: false,
  allBills: {}, ledgerId: null, data: { days: [], expenses: [], savings: [], bills: [], sentInvites: [] },
  ui: { period: "week", anchor: today(), dailyDate: today(), saveTab: "deposit", hMonth: "", hYear: "", hCat: "all", authTab: "signin", ledgerFilter: "all", paidMonth: today().slice(0, 7), slide: 0, day: today() },
};
let globalSubs = [], ledgerSubs = [], lastKey = "", motionKey = "", motionAt = 0, sideAt = 0;
let billSubs = {}; let remindedThisLoad = false;
const $app = document.getElementById("app");
const $overlay = document.getElementById("overlay");
 
/* ================================================================== */
/* Helpers                                                             */
/* ================================================================== */
let toastTimer;
function toast(msg, isErr = false) {
  document.querySelector(".toast")?.remove();
  const t = document.createElement("div");
  t.className = "toast" + (isErr ? " err" : "");
  t.setAttribute("role", "status");
  t.innerHTML = icon(isErr ? "alert" : "check", 18) + `<span>${esc(msg)}</span>`;
  document.body.appendChild(t);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.remove(), 3200);
}
function friendly(e) {
  const map = {
    "auth/popup-closed-by-user": "You closed the sign-in window.",
    "auth/popup-blocked": "Your browser blocked the sign-in window. Allow pop-ups and try again.",
    "auth/invalid-credential": "Wrong email or password.",
    "auth/wrong-password": "Wrong email or password.",
    "auth/user-not-found": "No account has this email.",
    "auth/email-already-in-use": "This email already has an account. Sign in instead.",
    "auth/weak-password": "Use 8 or more characters for the password.",
    "auth/credential-already-in-use": "Another account already uses this password sign-in.",
    "auth/unauthorized-domain": "This website address is not approved in Firebase. Add it in Authentication > Settings > Authorized domains.",
    "auth/operation-not-supported-in-this-environment": "Google sign-in needs a web server. Run the start script, then open http://localhost:8080.",
    "auth/invalid-email": "This email address is not valid.",
    "auth/missing-email": "Type your email first.",
    "auth/too-many-requests": "Too many tries. Wait a few minutes, then try again.",
    "auth/network-request-failed": "No internet connection. Check your connection, then try again.",
    "auth/operation-not-allowed": "This sign-in method is off. Turn it on in Firebase: Authentication > Sign-in method.",
    "permission-denied": "You do not have permission to do this.",
  };
  return map[e?.code] || e?.message || "Something went wrong.";
}
async function run(fn, okMsg) {
  try { await fn(); if (okMsg) toast(okMsg); return true; }
  catch (e) { console.error(e); toast(friendly(e), true); return false; }
}
function modal(html, onMount) {
  $overlay.innerHTML = `<div class="modal-bg"><div class="card modal" role="dialog" aria-modal="true">${html}</div></div>`;
  const bg = $overlay.firstElementChild;
  bg.addEventListener("click", (e) => { if (e.target === bg) closeModal(); });
  onMount?.(bg.firstElementChild);
  bg.querySelector("input")?.focus();
}
const closeModal = () => { $overlay.innerHTML = ""; };
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && $overlay.innerHTML) closeModal(); });
function confirmBox({ title, text, okText = "Yes", danger = false, typeWord = "" }) {
  return new Promise((resolve) => {
    modal(`<div class="row">${tile(danger ? "alert" : "check", danger ? "#ff8a7a" : "#facc15", 44)}<h2>${esc(title)}</h2></div>
      <p class="muted">${text}</p>
      ${typeWord ? `<label>Type <b class="gold">${typeWord}</b> to continue<input id="cf-word" autocomplete="off" autocapitalize="characters" placeholder="${typeWord}"></label>` : ""}
      <div class="row end"><button data-x="no" class="b-ghost">Cancel</button>
      <button data-x="yes" class="${danger ? "b-danger" : "b-gold"}" ${typeWord ? "disabled" : ""}>${esc(okText)}</button></div>`, (m) => {
      const yes = m.querySelector('[data-x="yes"]');
      m.querySelector("#cf-word")?.addEventListener("input", (e) => { yes.disabled = e.target.value.trim().toUpperCase() !== typeWord.toUpperCase(); });
      m.querySelector('[data-x="no"]').onclick = () => { closeModal(); resolve(false); };
      yes.onclick = () => { closeModal(); resolve(true); };
    });
  });
}
const MAX_MEMBERS = 2; // PalDuo is for two partners
const empty = (ic, text) => `<div class="empty">${icon(ic, 26)}<span>${text}</span></div>`;
const head = (eyebrow, title, sub, right = "") => `<div class="head"><div>
    ${eyebrow ? `<div class="eyebrow">${eyebrow}</div>` : ""}<h1>${title}</h1>${sub ? `<p class="muted" style="margin-top:6px">${sub}</p>` : ""}</div>${right}</div>`;
 
const ledger = () => S.ledgers.find((f) => f.id === S.ledgerId);
const fpath = (sub) => `ledgers/${S.ledgerId}/${sub}`;
const memberIds = () => ledger()?.members || [];
const info = (uid) => ledger()?.memberInfo?.[uid] || { name: "Former partner" };
const myInfo = () => ({ name: S.profile?.username || S.user.displayName, photo: S.profile?.photo ?? S.user.photoURL ?? "", email: S.user.email });
function allowanceFor(uid, date) {
  const d = S.data.days.find((x) => x.id === `${date}_${uid}`);
  return d ? num(d.allowance) : num(info(uid).allowance);
}
function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}
 
/* ================================================================== */
/* Routing & subscriptions                                             */
/* ================================================================== */
function route() {
  const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  if (parts[0] === "profile") return { name: "profile" };
  if ((parts[0] === "l" || parts[0] === "f") && parts[1]) return { name: parts[2] || "overview", ledgerId: parts[1] };
  return { name: "home" };
}
function openLedger(id) {
  if (S.ledgerId === id) return;
  ledgerSubs.forEach((u) => u()); ledgerSubs = [];
  S.ledgerId = id;
  S.data = { days: [], expenses: [], savings: [], bills: [], sentInvites: [] };
  if (!id) return;
  for (const sub of ["days", "expenses", "savings", "bills"]) {
    ledgerSubs.push(B.db.watch(fpath(sub), (docs) => { S.data[sub] = docs; render(); }));
  }
  ledgerSubs.push(B.db.watch("invites", (docs) => { S.data.sentInvites = docs; render(); }, ["ledgerId", "==", id]));
}
window.addEventListener("hashchange", () => { render(); window.scrollTo(0, 0); });
 
async function onAuth(user) {
  globalSubs.forEach((u) => u()); globalSubs = []; openLedger(null);
  Object.values(billSubs).forEach((u) => u()); billSubs = {}; S.allBills = {}; remindedThisLoad = false;
  S.user = user; S.profile = null; S.ledgers = []; S.myInvites = []; S.ready = !user;
  if (!user) { sideAt = 0; render(); return; }
  const uref = `users/${user.uid}`;
  const existing = await B.db.get(uref).catch(() => null);
  if (!existing) await B.db.set(uref, { username: user.displayName, email: user.email, photo: user.photoURL || "", createdAt: Date.now() });
  globalSubs.push(B.db.watch("users", (docs) => { S.profile = docs.find((d) => d.id === user.uid) || S.profile; render(); }, ["email", "==", user.email]));
  globalSubs.push(B.db.watch("ledgers", (docs) => { S.ledgers = docs.sort((a, b) => a.createdAt - b.createdAt); S.ready = true; syncBillWatches(); render(); }, ["members", "array-contains", user.uid]));
  globalSubs.push(B.db.watch("invites", (docs) => { S.myInvites = docs; render(); }, ["toEmail", "==", user.email]));
}
 
/* ---------------- bill reminders ---------------- */
// Every ledger's bills are watched, so reminders cover all ledgers.
function syncBillWatches() {
  const ids = new Set(S.ledgers.map((f) => f.id));
  for (const id of Object.keys(billSubs)) if (!ids.has(id)) { billSubs[id](); delete billSubs[id]; delete S.allBills[id]; }
  for (const id of ids) if (!billSubs[id]) {
    billSubs[id] = B.db.watch(`ledgers/${id}/bills`, (docs) => { S.allBills[id] = docs; afterBills(); render(); });
  }
}
const REMIND_DAYS = 3;
const billName = (b) => (b.title && b.title !== b.category ? b.title : b.category);
function dueText(days) {
  if (days < 0) return `overdue by ${-days} ${days === -1 ? "day" : "days"}`;
  if (days === 0) return "due today";
  if (days === 1) return "due tomorrow";
  return `due in ${days} days`;
}
function reminders(ledgerId) {
  const t = today(), lim = addDays(t, REMIND_DAYS), out = [];
  for (const f of S.ledgers) {
    if (ledgerId && f.id !== ledgerId) continue;
    for (const b of S.allBills[f.id] || []) if (!b.paid && b.dueDate <= lim) out.push({ ...b, ledgerId: f.id, ledgerName: f.name, days: daysBetween(t, b.dueDate) });
  }
  return out.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}
const canNotify = () => { try { return "Notification" in window && window.isSecureContext !== false; } catch { return false; } };
function notifyReminders() {
  if (!canNotify() || Notification.permission !== "granted") return;
  const KEY = `palduo-notified-${S.user?.uid}`; let seen = {};
  try { seen = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  const t = today();
  for (const r of reminders()) {
    if (seen[r.id] === t) continue; // one alert per bill per day
    seen[r.id] = t;
    try { new Notification(`${billName(r)} is ${dueText(r.days)}`, { body: `${money(r.amount)} · ${r.ledgerName}`, icon: "logo.svg", tag: r.id }); } catch {}
  }
  try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch {}
}
function afterBills() {
  if (Object.keys(S.allBills).length < S.ledgers.length) return; // wait for all ledgers
  notifyReminders();
  const n = reminders().length;
  if (n && !remindedThisLoad) { remindedThisLoad = true; setTimeout(() => toast(`${n} ${n === 1 ? "bill is" : "bills are"} due soon. Check your reminders.`), 600); }
}
setInterval(notifyReminders, 60 * 60 * 1000); // check again every hour while PalDuo is open
function reminderCard(ledgerId) {
  const list = reminders(ledgerId);
  if (!list.length) return "";
  const perm = canNotify() ? Notification.permission : "unsupported";
  return `<section class="card gilt c12">
    <div class="card-h"><h3>${icon("bell", 16)} Bill reminders</h3>
      ${perm === "default" ? `<button class="b-sm" data-action="enable-alerts">${icon("bell", 15)} Turn on browser alerts</button>` : perm === "granted" ? `<span class="chip green">${icon("check", 12)} Browser alerts on</span>` : ""}</div>
    <div class="list">${list.map((r) => `<a class="item" href="${tabHref(r.ledgerId, "bills")}">${catTile(r.category, 38)}
      <div class="grow"><p class="t">${esc(billName(r))}</p><p class="s">${ledgerId ? "" : esc(r.ledgerName) + " · "}${prettyDate(r.dueDate)}</p></div>
      <span class="chip ${r.days < 0 ? "red" : "gold"}">${dueText(r.days)}</span><span class="amt">${money(r.amount)}</span></a>`).join("")}</div>
  </section>`;
}
 
/* ================================================================== */
/* Render                                                              */
/* ================================================================== */
function render() {
  // When the app stays open past midnight, move "today" views to the new day.
  if (S.ui.day !== today()) {
    if (S.ui.anchor === S.ui.day) S.ui.anchor = today();
    if (S.ui.dailyDate === S.ui.day) S.ui.dailyDate = today();
    S.ui.day = today();
  }
  const r = route();
  const key = location.hash + "|" + S.ui.dailyDate + "|" + S.ui.period + S.ui.anchor + S.ui.saveTab + S.ui.authTab + S.ui.ledgerFilter + S.ui.paidMonth + S.ui.hMonth + S.ui.hYear + S.ui.hCat;
  const keep = {}; let focusId = null;
  if (key === lastKey) { // keep what the user is typing when live data arrives
    $app.querySelectorAll("input[id], select[id], textarea[id]").forEach((el) => { if (el.type !== "file") keep[el.id] = el.type === "checkbox" ? el.checked : el.value; });
    focusId = document.activeElement?.id;
  }
  lastKey = key;
 
  if (!S.user) { $app.innerHTML = viewAuth(); return; }
  if (!S.ready) { $app.innerHTML = `<div class="loader">${logoMark(64)}<span>Opening your ledgers…</span></div>`; return; }
  if (r.ledgerId) {
    if (!S.ledgers.some((f) => f.id === r.ledgerId)) { location.hash = "#/"; return; }
    openLedger(r.ledgerId);
  } else openLedger(null);
 
  const views = { profile: viewProfile, overview: viewOverview, daily: viewDaily, savings: viewSavings, bills: viewBills, members: viewMembers };
  const body = (views[r.name] || viewHome)();
  $app.innerHTML = `<div class="shell">${sidebar(r)}<div>${mobileTop(r)}<main class="main" id="main">${verifyBanner()}${body}</main></div></div>${mobileNav(r)}`;
 
  for (const [id, v] of Object.entries(keep)) {
    const el = document.getElementById(id);
    if (el) { if (el.type === "checkbox") el.checked = v; else el.value = v; }
  }
  if (focusId) document.getElementById(focusId)?.focus();
  syncDebtFields();
  ambient(); // soft gold lights and a slow shine on every box, like the landing page
  // play the motion on a page or tab change. If live data re-draws the page during the motion, continue it.
  const now = performance.now();
  if (key !== motionKey) { motionKey = key; motionAt = now; enterMotion(0); }
  else if (now - motionAt < 2000) enterMotion(now - motionAt);
}
/* Page motion: the landing-page entrance, used on every page */
function ambient() {
  document.querySelectorAll("#main .bento > .card").forEach((c, i) => {
    if (c.querySelector(":scope > .hero-art")) return;
    const r = (n) => ((i + 1) * n * 9301 + 49297) % 233280 / 233280; // fixed "random" value for each box
    c.insertAdjacentHTML("afterbegin", `<div class="hero-art amb" aria-hidden="true" style="--sd:${(r(3) * -12).toFixed(1)}s">
      <i class="mote m1" style="left:${(55 + r(5) * 38).toFixed(0)}%;top:${(8 + r(7) * 30).toFixed(0)}%;animation-delay:${(r(11) * -14).toFixed(1)}s"></i>
      <b class="sheen"></b></div>`);
    ambientSeen.observe(c.firstElementChild);
  });
}
// pause the motion in boxes that are not on the screen
const ambientSeen = "IntersectionObserver" in window
  ? new IntersectionObserver((list) => list.forEach((e) => e.target.classList.toggle("off", !e.isIntersecting)))
  : { observe() {} };
document.addEventListener("visibilitychange", () => document.documentElement.classList.toggle("hidden", document.hidden));
function enterMotion(elapsed) {
  const main = document.getElementById("main"); if (!main) return;
  const now = performance.now();
  if (!sideAt) sideAt = now;
  const side = now - sideAt;
  if (side < 1200) {
    const el = document.querySelector(".side-in"); el?.style.setProperty("--t", side + "ms"); el?.classList.add("enter-side");
    el?.querySelectorAll(".nav a, .nav-sec, .me").forEach((a, i) => { a.style.setProperty("--d", Math.min(i + 1, 10)); a.classList.add("enter-in"); });
  }
  main.style.setProperty("--t", elapsed + "ms");
  const cards = [main.querySelector(".head"), ...main.querySelectorAll(".bento > .card")].filter(Boolean);
  cards.forEach((el, i) => {
    el.style.setProperty("--d", Math.min(i, 10)); el.classList.add("enter");
    // the rows inside each box come in after the box
    [...el.querySelectorAll(".item, .cat-row, .trio > *, .list > *, form > label, .row.between")].slice(0, 8)
      .forEach((x, j) => { x.style.setProperty("--d", Math.min(i, 10) + 2 + j * 0.6); x.classList.add("enter-in"); });
  });
  main.classList.add("entering");
  clearTimeout(enterMotion.timer);
  enterMotion.timer = setTimeout(() => document.getElementById("main")?.classList.remove("entering"), 2400 - elapsed);
}
 
const LEDGER_TABS = [["overview", "overview", "Overview"], ["daily", "sun", "Daily"], ["savings", "piggy", "Savings"], ["bills", "receipt", "Bills"], ["members", "users", "Partners"]];
const tabHref = (fid, k) => `#/l/${fid}${k === "overview" ? "" : "/" + k}`;
 
function sidebar(r) {
  const me = myInfo();
  return `<aside class="side"><nav class="card side-in" aria-label="Main">
    <a href="#/">${brand(38)}</a>
    <div class="nav">
      <a href="#/" class="${r.name === "home" ? "on" : ""}">${icon("home")}<span>Home</span>${S.myInvites.length + reminders().length ? `<span class="chip gold count">${S.myInvites.length + reminders().length}</span>` : ""}</a>
    </div>
    <div class="nav-sec"><span>Shared ledgers</span><button class="b-ghost" data-action="new-ledger" aria-label="New ledger" title="New ledger">${icon("plus", 16)}</button></div>
    <div class="nav">
      ${S.ledgers.map((f) => {
        const open = f.id === r.ledgerId;
        return `<a href="${tabHref(f.id, "overview")}" class="${open && r.name === "overview" ? "on" : ""}">${icon("ledger")}<span>${esc(f.name)}</span></a>
        ${open ? `<div class="sub">${LEDGER_TABS.slice(1).map(([k, ic, l]) => `<a href="${tabHref(f.id, k)}" class="${r.name === k ? "on" : ""}">${icon(ic, 16)}<span>${l}</span>${k === "bills" && reminders(f.id).length ? `<span class="chip gold count">${reminders(f.id).length}</span>` : ""}</a>`).join("")}</div>` : ""}`;
      }).join("") || `<p class="tiny faint" style="padding:4px 12px">No ledgers yet.</p>`}
    </div>
    <div class="me">
      ${avatar(me, 38)}
      <div class="grow"><b>${esc(me.name)}</b><p class="tiny faint">${esc(me.email)}</p></div>
      <a href="#/profile" class="btn b-ghost b-icon b-sm ${r.name === "profile" ? "on" : ""}" aria-label="Profile and settings" title="Profile and settings">${icon("settings", 17)}</a>
      <button class="b-ghost b-icon b-sm" data-action="logout" aria-label="Log out" title="Log out">${icon("logout", 17)}</button>
    </div>
  </nav></aside>`;
}
function mobileTop(r) {
  const f = r.ledgerId && ledger();
  return `<header class="mtop">
    <a href="#/">${logoMark(32)}</a>
    <div class="grow" style="overflow:hidden">${f ? `<p class="tiny faint">Shared ledger</p><b style="white-space:nowrap">${esc(f.name)}</b>` : `<span class="wordmark">Pal<b>Duo</b></span>`}</div>
    ${S.myInvites.length ? `<a href="#/" class="chip gold">${icon("mail", 14)} ${S.myInvites.length}</a>` : ""}
    <a href="#/profile" aria-label="Profile">${avatar(myInfo(), 34)}</a>
  </header>`;
}
function mobileNav(r) {
  const items = r.ledgerId
    ? LEDGER_TABS.map(([k, ic, l]) => [tabHref(r.ledgerId, k), ic, l, r.name === k])
    : [["#/", "home", "Home", r.name === "home"], ["#/profile", "user", "Profile", r.name === "profile"]];
  return `<nav class="mnav" aria-label="Sections">${items.map(([h, ic, l, on]) => `<a href="${h}" class="${on ? "on" : ""}">${icon(ic, 20)}<span>${l}</span></a>`).join("")}</nav>`;
}
 
/* ---------------- auth ---------------- */
function viewAuth() {
  const signup = S.ui.authTab === "signup";
  return `<div class="auth"><div class="bento">
    <section class="card felt c7 hero">
      <div class="hero-art" aria-hidden="true"><div class="coin-big">${logoMark(380)}</div><i class="mote m1"></i><i class="mote m2"></i><i class="mote m3"></i></div>
      <div class="rise" style="--d:0">${brand(46)}</div>
      <h1 class="rise" style="--d:1">Money is easier<br><span class="shine">together.</span></h1>
      <p class="muted rise" style="--d:2;max-width:44ch;font-size:1.02rem">Paldo starts with two. Manage your finances together.</p>
      <div class="feat">
        ${[["ledger", "#facc15", "Shared Ledgers", "Create a ledger and invite your partner. Be financially responsible."],
           ["sun", "#fde047", "Daily Allowance", "Allowance, expenses, and what is left, for each person."],
           ["piggy", "#7fe3b8", "Savings and Debt", "Save, take out, or borrow with a fixed or weekly interest."],
           ["receipt", "#a3e635", "Expected Expenses", "Record bills and see what is due next."]].map(([ic, c, t, d], i) =>
          `<div class="rise" style="--d:${3 + i}">${tile(ic, c, 40)}<div><b>${t}</b><p class="small muted">${d}</p></div></div>`).join("")}
      </div>
    </section>
    <section class="card c5 rise" style="--d:2;padding:28px;gap:16px">
      <div><h2 style="font-size:1.5rem">${signup ? "Create your account" : "Welcome back"}</h2></div>
      ${DEMO ? `<div class="note">${icon("sparkle", 16)}<span><b>Demo mode.</b> Firebase is not set up yet, so sign-in is simulated. Data stays in this browser only.</span></div>` : ""}
      <button class="b-google" data-action="google">
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
        Continue with Google</button>
      <div class="divider">or use your email</div>
      <form data-form="${signup ? "signup" : "signin"}" class="stack" style="gap:12px">
        ${signup ? `<label>Username<input id="au-name" name="name" required maxlength="40" autocomplete="nickname"></label>` : ""}
        <label>Email<input id="au-email" name="email" type="email" required autocomplete="email"></label>
        <label>Password<input id="au-pw" name="pw" type="password" required minlength="${signup ? 8 : 6}" autocomplete="${signup ? "new-password" : "current-password"}"></label>
        <button class="b-gold" type="submit">${signup ? "Create account" : "Sign in"}</button>
      </form>
      ${signup ? "" : `<p class="small" style="text-align:center;margin-top:-6px"><a href="#" data-action="forgot-pw" class="muted" style="font-weight:600">Forgot password?</a></p>`}
      <p class="small muted" style="text-align:center">${signup ? "Do you have an account?" : "New to PalDuo?"}
        <a href="#" data-action="auth-tab" class="gold" style="font-weight:700">${signup ? "Sign in" : "Create an account"}</a></p>
    </section>
  </div></div>`;
}
 
/* An email/password account must confirm its email before it can join a ledger (the security rules check this too). */
function verifyBanner() {
  if (!REQUIRE_EMAIL_VERIFICATION || B.mode === "demo" || !S.user || S.user.emailVerified || !S.user.providers.includes("password")) return "";
  return `<div class="note verify-note">${icon("mail", 16)}<span class="grow"><b>Check your email.</b> We sent a link to ${esc(S.user.email)}. Click it to verify your account. You need this to join a partner's ledger.</span>
    <button class="b-sm" data-action="verify-send">Send again</button><button class="b-sm b-green" data-action="verify-check">I clicked the link</button></div>`;
}
 
/* ---------------- home ---------------- */
/* Home filter: all ledgers, the ones I own, or the ones where I am the partner */
const isOwner = (f) => f.ownerId === S.user.uid;
function shownLedgers() {
  const k = S.ui.ledgerFilter;
  return S.ledgers.filter((f) => k === "owner" ? isOwner(f) : k === "partner" ? !isOwner(f) : true);
}
function ledgerFilterBar() {
  const n = { all: S.ledgers.length, owner: S.ledgers.filter(isOwner).length, partner: S.ledgers.filter((f) => !isOwner(f)).length };
  const shown = shownLedgers().length;
  return `<div class="ledger-bar c12"><h3>${icon("ledger", 16)} Your ledgers</h3>
    <div class="seg" role="group" aria-label="Show ledgers">${[["all", "All"], ["owner", "Owner"], ["partner", "Partner"]].map(([k, l]) =>
      `<button class="${S.ui.ledgerFilter === k ? "on" : ""}" data-action="ledger-filter" data-f="${k}" aria-pressed="${S.ui.ledgerFilter === k}">${l} <span class="faint num">${n[k]}</span></button>`).join("")}</div></div>
    ${shown ? "" : `<p class="c12 small muted" style="padding:0 4px">${S.ui.ledgerFilter === "owner" ? "You do not own a ledger yet." : "You are not a partner in another person's ledger yet."}</p>`}`;
}
function viewHome() {
  const me = myInfo();
  return head(`${icon("calendar", 16)} ${esc(parse(today()).toLocaleDateString(LOCALE, { weekday: "long", month: "long", day: "numeric" }))}`,
      `${greeting()}, ${esc(me.name.split(" ")[0])}`, "",
      `<button class="b-gold" data-action="new-ledger">${icon("plus", 17)} New ledger</button>`) +
  `<div class="bento">
    ${reminderCard()}
    ${S.myInvites.length ? `<section class="card gilt c12"><div class="card-h"><h3>${icon("mail", 16)} Invitations for you</h3></div>
      <div class="list">${S.myInvites.map((iv) => `<div class="item">${tile("ledger", "#facc15", 40)}
        <div class="grow"><p class="t"><span class="muted">${esc(iv.fromName)} invited you to</span> ${esc(iv.ledgerName)}</p><p class="s">${esc(new Date(iv.createdAt).toLocaleString(LOCALE))}</p></div>
        <button class="b-sm b-green" data-action="accept-invite" data-id="${iv.id}">${icon("check", 16)} Accept</button>
        <button class="b-sm b-ghost" data-action="decline-invite" data-id="${iv.id}">Decline</button></div>`).join("")}</div></section>` : ""}
    ${S.ledgers.length ? ledgerFilterBar() : ""}
    ${shownLedgers().map((f, i) => {
      const ids = f.members || []; const owner = f.ownerId === S.user.uid;
      return `<a class="card ledger-card felt c4" href="${tabHref(f.id, "overview")}">
        <div class="row between"><span class="fi">${icon("ledger", 22)}</span>
          <span class="chip ${owner ? "gold" : "green"}">${icon(owner ? "crown" : "user", 12)} ${owner ? "Owner" : "Partner"}</span></div>
        <div><h2 style="font-size:1.35rem">${esc(f.name)}</h2><p class="small muted" style="margin-top:4px">${ids.length === 1 ? "Only you. Invite your partner." : "You and your partner"}</p></div>
        <div class="row between"><div class="avatars">${ids.map((u) => avatar(f.memberInfo?.[u], 32)).join("")}</div><span class="gold">${icon("arrowR", 20)}</span></div>
      </a>`;
    }).join("")}
    <section class="card c4" style="border-style:dashed;justify-content:center">
      <span class="fi" style="background:rgba(127,227,184,.12);color:var(--g-300)">${icon("plus", 22)}</span>
      <div><h2>New shared ledger</h2></div>
      <form data-form="new-ledger" class="row"><input id="nf-name" name="name" placeholder="Ledger's name" required maxlength="50" aria-label="Ledger name"><button class="b-gold" type="submit">Create</button></form>
    </section>
    ${!S.ledgers.length ? `<section class="card c8"><div class="card-h"><h3>${icon("sparkle", 16)} How to start</h3></div>
      <div class="list">
        ${[["1", "Make a ledger for your home or your goal."], ["2", "Open Partners and invite your partner by email."], ["3", "Each of you logs a daily allowance and expenses."]].map(([n, t]) =>
          `<div class="item"><span class="tile num" style="--c:#facc15;--s:32px;font-weight:700">${n}</span><span>${t}</span></div>`).join("")}
      </div>
      ${DEMO ? `<p class="small gold">Demo: invite duke@demo.palduo, then log out and sign in as Duke to accept.</p>` : ""}</section>` : ""}
  </div>`;
}
 
/* ---------------- overview (day / week / month) ---------------- */
function periodNav() {
  const { period, anchor } = S.ui;
  return `<div class="row wrap">
    <div class="seg" role="tablist">${["day", "week", "month"].map((p) => `<button data-action="period" data-p="${p}" class="${period === p ? "on" : ""}">${p[0].toUpperCase() + p.slice(1)}</button>`).join("")}</div>
    <div class="row" style="gap:6px"><button class="b-icon" data-action="shift" data-d="-1" aria-label="Previous">${icon("chevL")}</button>
      <b class="num" style="min-width:150px;text-align:center;font-size:1rem">${esc(periodLabel(period, anchor))}</b>
      <button class="b-icon" data-action="shift" data-d="1" aria-label="Next">${icon("chevR")}</button>
      <button class="b-sm b-ghost" data-action="go-today"></button></div></div>`;
}
function ring(pct, over) {
  const r = 58, c = 2 * Math.PI * r, v = Math.min(100, pct);
  return `<svg viewBox="0 0 140 140" aria-hidden="true">
    <defs><linearGradient id="ringG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${over ? "#ffb27a" : "#34c38a"}"/><stop offset="1" stop-color="${over ? "#ff8a7a" : "#facc15"}"/></linearGradient></defs>
    <circle class="track" cx="70" cy="70" r="${r}" fill="none" stroke="rgba(1,14,9,.5)" stroke-width="12"/>
    <circle cx="70" cy="70" r="${r}" fill="none" stroke="url(#ringG)" stroke-width="12" stroke-linecap="round" stroke-dasharray="${(c * v) / 100} ${c}"/></svg>`;
}
function viewOverview() {
  const f = ledger();
  const { period, anchor } = S.ui;
  const { start, end } = periodRange(period, anchor);
  const exps = S.data.expenses.filter((e) => e.date >= start && e.date <= end);
  const ids = memberIds();
  const per = ids.map((uid) => {
    const mine = exps.filter((e) => e.uid === uid);
    const spent = sum(mine, (e) => e.amount);
    // Count a day's allowance when the day has started, or when the person already logged that day
    // (a saved allowance or an expense). This keeps allowance and spending on the same days.
    const logged = (d) => mine.some((e) => e.date === d) || S.data.days.some((x) => x.id === `${d}_${uid}`);
    const allowance = sum(dateList(start, end).filter((d) => d <= today() || logged(d)), (d) => allowanceFor(uid, d));
    return { uid, spent, allowance, left: num(allowance - spent) };
  });
  const spent = sum(per, (p) => p.spent), allowance = sum(per, (p) => p.allowance), left = num(allowance - spent);
  const pct = allowance ? (spent / allowance) * 100 : (spent ? 100 : 0);
 
  const trendDays = period === "day" ? dateList(addDays(anchor, -6), anchor) : dateList(start, end);
  const trend = trendDays.map((d) => ({ d, v: sum(S.data.expenses.filter((e) => e.date === d), (e) => e.amount) }));
  // Many bars (a month): label every 5th bar and today only, so the numbers never overlap.
  const tIdx = trendDays.indexOf(today());
  const showLbl = (i) => trendDays.length <= 10 || i === tIdx || (i % 5 === 0 && Math.abs(i - tIdx) > 1 && i < trendDays.length - 2) || i === trendDays.length - 1 && Math.abs(i - tIdx) > 1;
  const maxV = Math.max(...trend.map((t) => t.v), 0);
  const avg = sum(trend, (t) => t.v) / Math.max(1, trend.filter((t) => t.d <= today() || t.v > 0).length);
  const lbl = (d) => period === "month" ? String(parse(d).getDate()) : parse(d).toLocaleDateString("en", { weekday: "short" }).slice(0, 2);
 
  const cats = Object.entries(groupBy(exps, (e) => e.category)).map(([c, list]) => [c, sum(list, (e) => e.amount)]).sort((a, b) => b[1] - a[1]);
  const maxC = Math.max(1, ...cats.map((c) => c[1]));
  const sv = savingsSummary();
  const upcoming = S.data.bills.filter((b) => !b.paid).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  // unpaid bills due by the end of this period; overdue bills are still due, so they count too
  const dueList = upcoming.filter((b) => b.dueDate <= end && (b.dueDate >= start || b.dueDate < today()));
  const dueInPeriod = sum(dueList, (b) => b.amount);
  const byDate = Object.entries(groupBy(exps, (e) => e.date)).sort((a, b) => b[0].localeCompare(a[0]));
  const word = { day: "today", week: "this week", month: "this month" }[period];
 
  return head(`${icon("overview", 16)} Overview`, esc(f.name), "", `<div class="row wrap">${periodNav()}<button class="b-gold" data-action="report">${icon("receipt", 16)} Report</button></div>`) + `
  <div class="bento">
    ${reminderCard(f.id)}
    <section class="card felt c5">
      <div class="card-h"><h3>Spent ${anchor === today() || period !== "day" ? word : "on this day"}</h3><span class="chip ${left < 0 ? "red" : "green"}">${left < 0 ? "Over allowance" : "Within allowance"}</span></div>
      <div class="row" style="gap:22px;flex-wrap:wrap">
        <div class="ring">${ring(pct, left < 0)}<div class="c"><span class="num" style="font-size:1.6rem;font-weight:600">${Math.round(pct)}%</span><span class="tiny faint">used</span></div></div>
        <div class="stack grow" style="gap:12px">
          <span class="n-xl">${moneyHTML(spent)}</span>
          <div class="row between small"><span class="muted">Allowance</span><span class="num">${money(allowance)}</span></div>
          <div class="row between small"><span class="muted">Left</span><b class="num ${left < 0 ? "red" : "gold"}">${money(left)}</b></div>
        </div>
      </div>
    </section>
    <section class="card c7">
      <div class="card-h"><h3>${icon("trend", 16)} ${period === "day" ? "Spending, last 7 days" : period === "week" ? "Spending per day (week)" : "Spending per day (month)"}</h3></div>
      <div class="bars">${trend.map((t, i) => `<div class="b ${t.d === today() ? "now" : ""}${t.v ? "" : " zero"}" title="${shortDate(t.d)}: ${money(t.v)}"><i style="height:${maxV ? (t.v / maxV) * 100 : 0}%;--i:${i}"></i><span${showLbl(i) ? "" : ' class="skip"'}>${lbl(t.d)}</span></div>`).join("")}</div>
    </section>
    ${per.map((p) => {
      const i = info(p.uid); const pp = p.allowance ? Math.min(100, (p.spent / p.allowance) * 100) : 0;
      return `<section class="card c${per.length === 1 ? 12 : per.length === 2 ? 6 : 4}">
        <div class="row">${avatar(i, 44)}<div class="grow"><b>${esc(i.name)}</b><p class="tiny faint">${p.uid === S.user.uid ? "You" : "Partner"}</p></div>
          <div style="text-align:right"><span class="n-lg">${moneyHTML(p.spent)}</span><p class="tiny faint">spent</p></div></div>
        <div class="meter ${p.left < 0 ? "over" : ""}"><i style="width:${pp}%"></i></div>
        <div class="row between small"><span class="muted">Allowance <span class="num">${money(p.allowance)}</span></span><b class="num ${p.left < 0 ? "red" : "green"}">${money(p.left)} left</b></div>
      </section>`;
    }).join("")}
    <section class="card c6">
      <div class="card-h"><h3>${icon("wallet", 16)} By category</h3></div>
      ${cats.length ? `<div class="stack">${cats.map(([c, v]) => `<div class="cat-row">${catTile(c, 30)}<span>${esc(c)}</span><div class="meter"><i style="width:${(v / maxC) * 100}%"></i></div><b class="num">${money(v)}</b></div>`).join("")}</div>` : empty("wallet", `No expenses ${word}.`)}
    </section>
    <a class="card gilt c3" href="${tabHref(f.id, "savings")}">
      <div class="card-h"><h3>${icon("piggy", 16)} Savings</h3><span class="gold">${icon("arrowR", 16)}</span></div>
      <span class="n-lg">${moneyHTML(sv.balance)}</span>
      <p class="small muted">Open debt <b class="num gold">${money(sv.openDebt)}</b></p>
    </a>
    <a class="card gilt c3" href="${tabHref(f.id, "bills")}">
      <div class="card-h"><h3>${icon("receipt", 16)} Bills due</h3><span class="gold">${icon("arrowR", 16)}</span></div>
      <span class="n-lg">${moneyHTML(dueInPeriod)}</span>
      ${billSlides(upcoming, "Next", false, false)}
    </a>
    <section class="card c12">
      <div class="card-h"><h3>${icon("receipt", 16)} Expenses ${word}</h3><a href="${tabHref(f.id, "daily")}">${icon("plus", 14)} Add expense</a></div>
      ${byDate.length ? byDate.map(([d, list]) => `<div class="day-h"><span>${prettyDate(d)}</span><span class="num">${money(sum(list, (e) => e.amount))}</span></div>
        <div class="list">${list.sort((a, b) => b.createdAt - a.createdAt).map((e) => expenseItem(e)).join("")}</div>`).join("") : empty("receipt", "No expenses yet. Add one in Daily.")}
    </section>
  </div>`;
}
function expenseItem(e, canDelete = false) {
  return `<div class="item">${catTile(e.category, 38)}
    <div class="grow"><p class="t">${esc(e.note || e.category)}</p><p class="s">${esc(e.category)} · ${esc(info(e.uid).name)}</p></div>
    <span class="amt">${money(e.amount)}</span>
    ${canDelete ? `<div class="acts"><button class="b-ghost b-icon b-sm" data-action="del-expense" data-id="${e.id}" aria-label="Delete expense" title="Delete">${icon("trash", 16)}</button></div>` : ""}</div>`;
}
 
/* ---------------- daily ---------------- */
function viewDaily() {
  const d = S.ui.dailyDate;
  const ids = memberIds().slice().sort((a, b) => (a === S.user.uid ? -1 : b === S.user.uid ? 1 : 0));
  const nav = `<div class="row" style="gap:6px"><button class="b-icon" data-action="day-shift" data-d="-1" aria-label="Previous day">${icon("chevL")}</button>
      <input type="date" id="daily-date" value="${d}" style="width:auto" data-change="daily-date" aria-label="Date">
      <button class="b-icon" data-action="day-shift" data-d="1" aria-label="Next day">${icon("chevR")}</button>
      <button class="b-sm b-ghost" data-action="day-today">Today</button></div>`;
  return head(`${icon("sun", 16)} Daily Expenses`, d === today() ? "Today" : esc(prettyDate(d)), "", nav) +
  `<div class="bento">${ids.map((uid) => {
    const me = uid === S.user.uid; const i = info(uid);
    const allowance = allowanceFor(uid, d);
    const list = S.data.expenses.filter((e) => e.uid === uid && e.date === d).sort((a, b) => b.createdAt - a.createdAt);
    const spent = sum(list, (e) => e.amount); const left = num(allowance - spent);
    const pct = allowance ? Math.min(100, (spent / allowance) * 100) : (spent ? 100 : 0);
    // both cards use the same design; a partner's controls show, but only the owner of the card can use them
    const k = me ? "" : "p-"; const lock = me ? "" : " disabled";
    return `<section class="card felt c6">
      <div class="row">${avatar(i, 46)}<div class="grow"><h2>${esc(i.name)}</h2><p class="small muted">${me ? "You" : "Partner"} · ${prettyDate(d)}</p></div><span class="chip ${me ? "gold" : "green"}">${me ? "You" : "Partner"}</span></div>
      <div class="trio">
        <div class="well"><span class="label">Allowance</span><span class="n-md">${moneyHTML(allowance)}</span></div>
        <div class="well"><span class="label">Expenses</span><span class="n-md">${moneyHTML(spent)}</span></div>
        <div class="well" style="${left < 0 ? "border-color:rgba(255,138,122,.4)" : "border-color:rgba(250,204,21,.3)"}"><span class="label">Amount left</span><span class="n-md ${left < 0 ? "red" : "gold"}">${moneyHTML(left)}</span></div>
      </div>
      <div class="meter ${left < 0 ? "over" : ""}"><i style="width:${pct}%"></i></div>
      <fieldset class="card-forms"${lock}>
        <form ${me ? `data-form="allowance"` : `onsubmit="return false"`} class="fgrid">
          <label>Allowance for this day<input id="${k}al-${d}" name="allowance" type="number" min="0" step="0.01" value="${allowance || ""}" placeholder="0.00" required inputmode="decimal"></label>
          <label class="check"><input id="${k}al-def" name="def" type="checkbox"> Use every day</label>
          <button type="submit">${icon("check", 16)} Save allowance</button></form>
        <form ${me ? `data-form="expense"` : `onsubmit="return false"`} class="fgrid" style="border-top:1px solid var(--line);padding-top:14px">
          <label>Category<select id="${k}ex-cat" name="category" required><option value="" disabled selected>Select</option>${EXPENSE_CATEGORIES.map((c) => `<option>${esc(c)}</option>`).join("")}</select></label>
          <label>Amount<input id="${k}ex-amt" name="amount" type="number" min="0.01" step="0.01" required placeholder="0.00" inputmode="decimal"></label>
          <label>Note<input id="${k}ex-note" name="note" maxlength="80" placeholder="(Optional)"></label>
          <button class="b-gold" type="submit">${icon("plus", 16)} Add expense</button></form>
        ${me ? "" : `<p class="tiny muted lock-note">${icon("alert", 13)} Only ${esc(i.name)} can change this card.</p>`}
      </fieldset>
      <div class="list">${list.length ? list.map((e) => expenseItem(e, me)).join("") : empty("receipt", me ? "No expenses for this day yet." : "No expenses for this day.")}</div>
    </section>`;
  }).join("")}</div>`;
}
 
/* ---------------- savings & debt ---------------- */
const memberByName = (n) => memberIds().map(info).find((i) => i.name?.toLowerCase() === String(n).toLowerCase());
const borrowerOf = (l) => (l.borrower || "").trim() || info(l.uid).name;
function savingsSummary(s = S.data.savings) {
  const t = (type) => sum(s.filter((x) => x.type === type), (x) => x.amount);
  const loans = s.filter((x) => x.type === "loan").map((l) => ({ ...l, who: borrowerOf(l), st: loanStatus(l, s.filter((r) => r.type === "repay" && r.loanId === l.id)) }));
  return {
    deposits: t("deposit"), withdrawals: t("withdraw"),
    balance: num(t("deposit") + t("repay") - t("withdraw") - t("loan")),
    loans, openDebt: sum(loans.filter((l) => !l.st.settled), (l) => l.st.balance),
    interestEarned: sum(loans, (l) => Math.max(0, Math.min(l.st.paid, l.st.total) - l.amount)),
  };
}
function interestText(l) {
  if (l.interestMode === "fixed") return `${money(l.rate)} fixed interest`;
  if (l.interestMode === "weekly") return `+${num(l.rate)}% of the amount owed each week unpaid${l.dueDate ? ` after ${shortDate(l.dueDate)}` : ""}`;
  return "No interest";
}
function viewSavings() {
  const sv = savingsSummary();
  const tab = S.ui.saveTab;
  const ids = memberIds();
  const TYPE = { deposit: ["in", "#7fe3b8", "Saved", "green", "+"], withdraw: ["out", "#ff8a7a", "Took out", "red", "−"], loan: ["coins", "#facc15", "Debt", "gold", "−"], repay: ["check", "#facc15", "Paid debt", "gold", "+"] };
  const HCATS = [["all", "clock", "All", ""], ["deposit", "in", "Deposit", "green"], ["withdraw", "out", "Withdraw", "red"], ["debt", "coins", "Debt", "gold"]];
  const catOf = (x) => (x.type === "loan" ? "debt" : x.type);
  const allHistory = S.data.savings.filter((x) => x.type !== "repay").sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt));
  const history = allHistory.filter((x) => (!S.ui.hYear || String(x.date).startsWith(S.ui.hYear)) && (!S.ui.hMonth || String(x.date).startsWith(S.ui.hMonth)) && (S.ui.hCat === "all" || catOf(x) === S.ui.hCat));
  const hDates = [today(), ...allHistory.map((x) => String(x.date))];
  const hYears = [...new Set(hDates.map((d) => d.slice(0, 4)))].filter((y) => /^\d{4}$/.test(y)).sort().reverse();
  const hMonths = [...new Set(hDates.map((d) => d.slice(0, 7)))].filter((m) => /^\d{4}-\d{2}$/.test(m) && S.ui.hYear && m.startsWith(S.ui.hYear)).sort().reverse();
  const hMonthName = (ym) => new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1, 1).toLocaleDateString(LOCALE, { month: "long" });
  const filtered = !!S.ui.hYear || !!S.ui.hMonth || S.ui.hCat !== "all";
  const open = sv.loans.filter((l) => !l.st.settled).length;
  return head(`${icon("piggy", 16)} Savings Tracker`, "Savings", "") + `
  <div class="bento">
    <section class="card felt c5 r2">
      <div class="card-h"><h3>Shared balance</h3><span class="chip green">${icon("users", 12)} ${ids.length} saving</span></div>
      <span class="n-xl">${moneyHTML(sv.balance)}</span>
      <div class="list">
        <div class="item">${tile("in", "#7fe3b8", 34)}<span class="grow">Total saved</span><b class="amt green">${money(sv.deposits)}</b></div>
        <div class="item">${tile("out", "#ff8a7a", 34)}<span class="grow">Taken out</span><b class="amt red">−${money(sv.withdrawals)}</b></div>
        <div class="item">${tile("coins", "#facc15", 34)}<span class="grow">Open debt</span><b class="amt gold">${money(sv.openDebt)}</b></div>
        <div class="item">${tile("percent", "#facc15", 34)}<span class="grow">Interest collected</span><b class="amt gold">${money(sv.interestEarned)}</b></div>
      </div>
      ${(() => {
        const open = sv.loans.filter((l) => !l.st.settled);
        if (!open.length) return "";
        const by = Object.entries(groupBy(open, (l) => l.who)).map(([n, ls]) => [n, sum(ls, (l) => l.st.balance)]).sort((a, b) => b[1] - a[1]);
        return `<div class="card-h" style="margin-top:4px"><h3>Debt by person</h3></div>` + by.map(([n, v]) => `<div class="row">${avatar(memberByName(n) || { name: n }, 32)}<span class="grow">${esc(n)}</span><b class="num gold">${money(v)}</b></div>`).join("");
      })()}
      <div class="card-h" style="margin-top:4px"><h3>Total deposited by each person</h3></div>
      ${ids.map((uid) => {
        const mine = S.data.savings.filter((x) => x.uid === uid);
        const total = num(sum(mine.filter((x) => x.type === "deposit"), (x) => x.amount));
        return `<div class="row">${avatar(info(uid), 32)}<span class="grow">${esc(info(uid).name)}</span><b class="num green">${money(total)}</b></div>`;
      }).join("")}
    </section>
    <section class="card c7 r2">
      <div class="seg" style="align-self:flex-start">
        ${[["deposit", "in", "Deposit", "green"], ["withdraw", "out", "Withdraw", "red"], ["loan", "coins", "Debt", "gold"]].map(([k, ic, l, c]) => `<button data-action="save-tab" data-t="${k}" class="cat-${c} ${tab === k ? "on" : ""}">${icon(ic, 16)} ${l}</button>`).join("")}
      </div>
      ${tab === "loan" ? `
            <form data-form="loan" class="fgrid">
        <label>Borrower<input id="ln-who" name="borrower" maxlength="40" placeholder="Name" autocomplete="off"></label>
        <label>Amount<input id="ln-amt" name="amount" type="number" min="0.01" step="0.01" required placeholder="0.00" inputmode="decimal"></label>
        <label>Date<input id="ln-date" name="date" type="date" value="${today()}" required></label>
        <label>Reason<input id="ln-note" name="note" maxlength="80" placeholder="(Optional)"></label>
        <label>Pay back by<input id="ln-due" name="dueDate" type="date"></label>
        <label>Interest<select id="ln-mode" name="interestMode" data-change="debt-mode">
          <option value="none">No interest</option><option value="fixed">Fixed amount (₱)</option><option value="weekly">Weekly percent (%)</option></select></label>
        <label id="ln-rate-wrap"><span id="ln-rate-lbl">Interest</span><input id="ln-rate" name="rate" type="number" min="0" step="0.01" placeholder="5" inputmode="decimal"></label>
        <button class="b-gold" type="submit">${icon("coins", 16)} Record debt</button>
      </form>
      <p id="ln-help" class="small gold"></p>` : `
            <form data-form="${tab}" class="fgrid">
        <label>Amount<input id="sv-amt" name="amount" type="number" min="0.01" step="0.01" required placeholder="0.00" inputmode="decimal"></label>
        <label>Date<input id="sv-date" name="date" type="date" value="${today()}" required></label>
        <label>Note<input id="sv-note" name="note" maxlength="80" placeholder="${tab === "deposit" ? "(Optional)" : "(Optional)"}"></label>
        <button class="${tab === "deposit" ? "b-green" : "b-red"}" type="submit">${icon(tab === "deposit" ? "in" : "out", 16)} ${tab === "deposit" ? "Add to savings" : "Take out"}</button>
      </form>`}
      <div class="card-h" style="margin-top:6px"><h3>${icon("coins", 16)} Debt</h3><span class="chip ${open ? "gold" : "green"}">${open} open</span></div>
      <div class="list">${open ? sv.loans.filter((l) => !l.st.settled).sort((a, b) => b.date.localeCompare(a.date)).map((l) => {
        const overdue = !l.st.settled && l.dueDate && l.dueDate < today();
        return `<div class="item" style="flex-wrap:wrap;align-items:flex-start">
          ${avatar(memberByName(l.who) || { name: l.who }, 36)}
          <div class="grow" style="min-width:180px"><p class="t">${esc(l.who)}${l.note ? ` · <span class="muted" style="font-weight:500">${esc(l.note)}</span>` : ""}</p>
            <p class="s">${shortDate(l.date)} · ${interestText(l)}${l.dueDate ? ` · due ${shortDate(l.dueDate)}` : ""}</p>
            <p class="tiny muted" style="margin-top:4px">Borrowed <span class="num">${money(l.amount)}</span> · Interest <span class="num">${money(l.st.interest)}</span> · Paid <span class="num">${money(l.st.paid)}</span>
            ${l.st.nextIncrease ? ` · <span class="gold">grows again ${relDay(l.st.nextIncrease)}</span>` : ""}</p></div>
          <div class="stack" style="align-items:flex-end;gap:6px">
            <span class="chip ${l.st.settled ? "green" : overdue ? "red" : "gold"}">${l.st.settled ? "Paid" : overdue ? "Overdue" : "Open"}</span>
            ${l.st.settled ? `<span class="amt faint">${money(l.st.total)}</span>` : `<span class="amt gold">${money(l.st.balance)} left</span>`}</div>
          <div class="row end" style="width:100%;gap:6px">
            ${l.st.settled ? "" : `<form data-form="repay" data-loan="${l.id}" class="row" style="gap:6px"><input id="rp-${l.id}" name="amount" type="number" min="0.01" step="0.01" placeholder="Amount" style="width:130px;min-height:34px" required aria-label="Payment amount"><button class="b-sm b-gold" type="submit">Pay</button><button class="b-sm" type="button" data-action="repay-all" data-id="${l.id}" data-amt="${l.st.balance}">Pay all</button></form>`}
            <button class="b-sm b-ghost b-icon" data-action="del-loan" data-id="${l.id}" aria-label="Delete debt" title="Delete">${icon("trash", 16)}</button></div>
        </div>`;
      }).join("") : empty("coins", sv.loans.length ? "No open debt. Paid debts are in History." : "No debt.")}</div>
    </section>
    <section class="card c12">
      <div class="card-h"><h3>${icon("clock", 16)} History</h3><span class="chip">${filtered ? `${history.length} of ${allHistory.length}` : allHistory.length} records</span></div>
      <div class="hist-filter">
        <select id="hf-year" data-change="hist-year" aria-label="Year" class="month-pick">
          <option value="" ${S.ui.hYear ? "" : "selected"}>All years</option>
          ${hYears.map((y) => `<option value="${y}" ${y === S.ui.hYear ? "selected" : ""}>${y}</option>`).join("")}</select>
        <select id="hf-month" data-change="hist-month" aria-label="Month" class="month-pick" ${S.ui.hYear ? "" : `disabled title="Choose a year first"`}>
          <option value="" ${S.ui.hMonth ? "" : "selected"}>All months</option>
          ${hMonths.map((m) => `<option value="${m}" ${m === S.ui.hMonth ? "selected" : ""}>${esc(hMonthName(m))}</option>`).join("")}</select>
        <div class="seg" role="group" aria-label="Filter by category">
          ${HCATS.map(([k, ic, l, c]) => `<button data-action="hist-cat" data-c="${k}" class="${c ? "cat-" + c : ""} ${S.ui.hCat === k ? "on" : ""}">${icon(ic, 16)} ${l}</button>`).join("")}
        </div>
      </div>
      <div class="list">${history.length ? history.slice(0, 50).map((x) => {
        const [ic, c, l, cls, sign] = TYPE[x.type];
        const ln = x.type === "loan" ? sv.loans.find((y) => y.id === x.id) : null;
        const paidLoan = !!ln?.st.settled;
        const debtLine = !ln ? "" : paidLoan
          ? `<p class="s gold">Paid on ${prettyDate(ln.st.settledOn)}</p>`
          : `<p class="s gold">${ln.st.paid ? `Paid so far ${money(ln.st.paid)} · ` : ""}<b>${money(ln.st.balance)} left</b></p>`;
        return `<div class="item">${tile(ic, c, 38)}
          <div class="grow"><p class="t">${l}${x.type === "loan" ? ` · ${esc(borrowerOf(x))}` : x.type === "repay" && S.data.savings.find((y) => y.id === x.loanId) ? ` · ${esc(borrowerOf(S.data.savings.find((y) => y.id === x.loanId)))}` : ""}${x.note ? ` · <span class="muted" style="font-weight:500">${esc(x.note)}</span>` : ""}</p><p class="s">${esc(info(x.uid).name)} · ${prettyDate(x.date)}</p>${debtLine}</div>
          ${paidLoan ? `<span class="chip gold">${icon("check", 12)} Paid</span>` : ln ? `<span class="chip gold">Open</span>` : ""}
          <b class="amt ${cls}" ${ln ? `style="text-align:right;white-space:normal" title="Debt + interest = total"` : ""}>${ln ? `${money(ln.amount)} + ${money(ln.st.interest)} = ${money(ln.st.total)}` : `${sign}${money(x.amount)}`}</b>
          ${x.type === "loan" || x.uid === S.user.uid ? `<div class="acts"><button class="b-ghost b-icon b-sm" data-action="edit-saving" data-id="${x.id}" aria-label="Edit record" title="Edit">${icon("pen", 16)}</button></div>` : ""}
          ${paidLoan ? `<div class="acts"><button class="b-ghost b-icon b-sm" data-action="del-loan" data-id="${x.id}" aria-label="Delete debt" title="Delete">${icon("trash", 16)}</button></div>` : ""}
          ${x.type !== "loan" && x.uid === S.user.uid ? `<div class="acts"><button class="b-ghost b-icon b-sm" data-action="del-saving" data-id="${x.id}" aria-label="Delete record" title="Delete">${icon("trash", 16)}</button></div>` : ""}</div>`;
      }).join("") : empty("piggy", filtered ? "No records match this filter." : "No savings yet. Add your first amount above.")}</div>
    </section>
  </div>`;
}
function syncDebtFields() {
  const mode = document.getElementById("ln-mode");
  if (!mode) return;
  const wrap = document.getElementById("ln-rate-wrap"), rate = document.getElementById("ln-rate"), help = document.getElementById("ln-help");
  const none = mode.value === "none";
  wrap.style.opacity = none ? .4 : 1; rate.disabled = none; rate.required = !none;
  document.getElementById("ln-rate-lbl").textContent = mode.value === "weekly" ? "Percent per week (%)" : "Interest amount (₱)";
  rate.placeholder = mode.value === "weekly" ? "Input interest" : "Input interest";
  help.textContent = mode.value === "fixed" ? "Fixed: You set the interest in pesos. It is added one time."
    : mode.value === "weekly" ? "Weekly: At the end of each full week that the debt is not paid, the percent is added to the full amount owed, including past interest."
    : "";
}
 
/* ---------------- bills / expected expenses ---------------- */
function viewBills() {
  const t = today(), ms = monthStart(t), me = monthEnd(t);
  const bills = S.data.bills;
  const unpaid = bills.filter((b) => !b.paid).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const overdue = unpaid.filter((b) => b.dueDate < t);
  const upcoming = unpaid.filter((b) => b.dueDate >= t);
  // Recently paid: filter by the month the bill was paid ("all" shows every paid bill)
  const pm = S.ui.paidMonth;
  const allPaid = bills.filter((b) => b.paid).sort((a, b) => (b.paidOn || "").localeCompare(a.paidOn || ""));
  const paid = pm === "all" ? allPaid : allPaid.filter((b) => (b.paidOn || "").slice(0, 7) === pm);
  const monthName = (ym) => new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1, 1).toLocaleDateString(LOCALE, { month: "long", year: "numeric" });
  const months = [...new Set([t.slice(0, 7), pm, ...allPaid.map((b) => (b.paidOn || "").slice(0, 7))])].filter((m) => /^\d{4}-\d{2}$/.test(m)).sort().reverse();
  const monthPick = `<select id="paid-month" data-change="paid-month" aria-label="Month paid" class="month-pick">
      <option value="all" ${pm === "all" ? "selected" : ""}>All months</option>
      ${months.map((m) => `<option value="${m}" ${m === pm ? "selected" : ""}>${esc(monthName(m))}</option>`).join("")}</select>`;
  const dueMonth = sum(unpaid.filter((b) => b.dueDate >= ms && b.dueDate <= me), (b) => b.amount);
  const paidMonth = sum(bills.filter((b) => b.paid && b.paidOn >= ms && b.paidOn <= me), (b) => b.amount);
  const who = (b) => !b.assignee || b.assignee === "shared" ? "Shared" : info(b.assignee).name;
  const item = (b) => `<div class="item">${catTile(b.category, 38)}
      <div class="grow"><p class="t">${esc(billName(b))}</p>
        <p class="s ${!b.paid && b.dueDate < t ? "red" : ""}">${b.paid ? `Paid ${shortDate(b.paidOn)}` : `Due ${prettyDate(b.dueDate)}, ${relDay(b.dueDate)}`} · ${esc(who(b))}</p></div>
      <span class="amt">${money(b.amount)}</span>
      ${b.paid ? `<button class="b-sm b-ghost" data-action="unpay-bill" data-id="${b.id}">${icon("undo", 15)} Undo</button>` : `<button class="b-sm b-green" data-action="pay-bill" data-id="${b.id}">${icon("check", 15)} Paid</button>`}
      <div class="acts"><button class="b-ghost b-icon b-sm" data-action="del-bill" data-id="${b.id}" aria-label="Delete bill" title="Delete">${icon("trash", 16)}</button></div></div>`;
  const block = (title, ic, list, emptyText, extra = "") => `<div class="card-h"><h3>${icon(ic, 16)} ${title}</h3>${extra}<span class="num small faint">${money(sum(list, (b) => b.amount))}</span></div>
      <div class="list">${list.length ? list.map(item).join("") : empty("check", emptyText)}</div>`;
  return head(`${icon("receipt", 16)} Expected expenses`, "Bills", "") + `
  <div class="bento">
    ${reminderCard(S.ledgerId)}
    <section class="card felt c3"><div class="card-h"><h3>Due this month</h3></div><span class="n-lg">${moneyHTML(dueMonth)}</span></section>
    <section class="card c3"><div class="card-h"><h3>Paid this month</h3></div><span class="n-lg green">${moneyHTML(paidMonth)}</span></section>
    <section class="card ${overdue.length ? "warn" : ""} c3"><div class="card-h"><h3>Overdue</h3>${overdue.length ? `<span class="red">${icon("alert", 16)}</span>` : ""}</div><span class="n-lg ${overdue.length ? "red" : ""}">${moneyHTML(sum(overdue, (b) => b.amount))}</span><p class="tiny faint">${overdue.length} ${overdue.length === 1 ? "bill" : "bills"}</p></section>
    <section class="card gilt c3"><div class="card-h"><h3>${unpaid.length > 1 ? "Next bills" : "Next bill"}</h3></div>${unpaid.length ? billSlides(unpaid, "", true) : `<span class="n-md" style="font-family:var(--display)">None</span><p class="small muted">No unpaid bills.</p>`}</section>
    <section class="card c12">
      <div class="card-h"><h3>${icon("plus", 16)} Add a bill</h3></div>
      <form data-form="bill" class="fgrid">
        <label>Category<select id="bl-cat" name="category">${BILL_CATEGORIES.map((c) => `<option>${esc(c)}</option>`).join("")}</select></label>
        <label>Amount<input id="bl-amt" name="amount" type="number" min="0" step="0.01" required placeholder="0.00" inputmode="decimal"></label>
        <label>Due date<input id="bl-due" name="dueDate" type="date" value="${t}" required></label>
        <label>Who pays<select id="bl-who" name="assignee"><option value="shared">Shared</option>${memberIds().map((u) => `<option value="${u}">${esc(info(u).name)}</option>`).join("")}</select></label>
        <button class="b-gold" type="submit">${icon("plus", 16)} Add bill</button>
      </form>
    </section>
    <section class="card c7">
      ${overdue.length ? block("Overdue", "alert", overdue, "") : ""}
      ${block("Upcoming", "calendar", upcoming, "No upcoming bills.")}
    </section>
    <section class="card c5">${block("Recently paid", "check", paid, pm === "all" ? "No paid bills yet." : `No bills paid in ${esc(monthName(pm))}.`, monthPick)}</section>
  </div>`;
}
 
 
/* Upcoming bills as a slideshow: one bill at a time, the next one slides in every few seconds. */
function billSlides(list, prefix = "", big = false, dots = true) {
  if (!list.length) return big ? "" : `<p class="small muted">No unpaid bills.</p>`;
  const n = list.length, at = S.ui.slide % n;
  const slide = (b, k) => `<div class="slide ${k === at ? "on" : ""}" aria-hidden="${k === at ? "false" : "true"}">
      ${big ? `<span class="n-md" style="font-family:var(--display)">${esc(billName(b))}</span><p class="small muted">${money(b.amount)}, ${relDay(b.dueDate)}</p>`
            : `<p class="small muted">${prefix} <b class="num gold">${esc(billName(b))} ${money(b.amount)}</b> ${relDay(b.dueDate)}</p>`}</div>`;
  return `<div class="slides ${big ? "big" : ""}" data-count="${n}">${list.map(slide).join("")}</div>
    ${n > 1 && dots ? `<div class="dots">${list.map((_, k) => `<i class="${k === at ? "on" : ""}"></i>`).join("")}</div>` : ""}`;
}
// a new day starts while the app is open: draw the page again for the new day
setInterval(() => { if (S.user && S.ui.day !== today()) render(); }, 60000);
// move every slideshow on the page to the next bill (no full re-draw)
setInterval(() => {
  if (document.hidden) return;
  const shows = [...document.querySelectorAll(".slides")].filter((el) => +el.dataset.count > 1 && !el.closest(".card:hover"));
  if (!shows.length) return;
  S.ui.slide++;
  shows.forEach((el) => {
    const at = S.ui.slide % +el.dataset.count;
    [...el.children].forEach((c, k) => { c.classList.toggle("on", k === at); c.setAttribute("aria-hidden", k === at ? "false" : "true"); });
    el.nextElementSibling?.classList.contains("dots") && [...el.nextElementSibling.children].forEach((d, k) => d.classList.toggle("on", k === at));
  });
}, 3500);
 
/* ---------------- partners ---------------- */
function viewMembers() {
  const f = ledger(); const owner = f.ownerId === S.user.uid;
  return head(`${icon("users", 16)} Partners`, "People in this ledger", "") + `
  <div class="bento">
    <section class="card c7">
      <div class="card-h"><h3>${icon("users", 16)} Partners</h3><span class="chip ${memberIds().length >= MAX_MEMBERS ? "green" : ""}">${memberIds().length} of ${MAX_MEMBERS}</span></div>
      <div class="list">${memberIds().map((uid) => { const i = info(uid); return `<div class="item">${avatar(i, 42)}
        <div class="grow"><p class="t">${esc(i.name)}${uid === S.user.uid ? ` <span class="faint" style="font-weight:500">(you)</span>` : ""}</p><p class="s">${esc(i.email || "")}</p></div>
        <span class="chip ${uid === f.ownerId ? "gold" : "green"}">${icon(uid === f.ownerId ? "crown" : "user", 12)} ${uid === f.ownerId ? "Owner" : "Partner"}</span>
        ${owner && uid !== S.user.uid ? `<button class="b-sm b-danger" data-action="remove-member" data-id="${uid}">Remove</button>` : ""}</div>`; }).join("")}</div>
      ${S.data.sentInvites.length ? `<div class="card-h" style="margin-top:6px"><h3>${icon("clock", 16)} Waiting for an answer</h3></div><div class="list">${S.data.sentInvites.map((iv) => `<div class="item">${tile("mail", "#facc15", 36)}<span class="grow t">${esc(iv.toEmail)}</span><button class="b-sm b-ghost" data-action="cancel-invite" data-id="${iv.id}">${icon("x", 15)} Cancel</button></div>`).join("")}</div>` : ""}
    </section>
    <section class="card gilt c5">
      <div class="card-h"><h3>${icon("mail", 16)} Invite your partner</h3></div>
      ${memberIds().length >= MAX_MEMBERS ? `<div class="empty">${icon("users", 26)}<span>This ledger is full. A ledger has ${MAX_MEMBERS} people only.</span></div>`
        : S.data.sentInvites.length ? `<div class="empty">${icon("clock", 26)}<span>Waiting for ${esc(S.data.sentInvites[0].toEmail)}. Cancel the invitation to invite another person.</span></div>`
        : `<form data-form="invite" class="stack"><input id="iv-email" name="email" type="email" required placeholder="name@gmail.com" aria-label="Email"><button class="b-gold" type="submit">${icon("mail", 16)} Send invitation</button></form>
      ${DEMO ? `<p class="tiny gold">Demo: jazylle@demo.palduo or duke@demo.palduo</p>` : ""}`}
    </section>
    <section class="card c6">
      <div class="card-h"><h3>${icon("pen", 16)} Ledger name</h3></div>
      <form data-form="rename-ledger" class="row"><input id="rf-name" name="name" required maxlength="50" value="${esc(f.name)}" aria-label="Ledger name"><button type="submit">Save</button></form>
    </section>
    <section class="card warn c6">
      <div class="card-h"><h3 class="red">${icon("alert", 16)} ${owner ? "Delete ledger" : "Leave ledger"}</h3></div>
      <p class="small muted">${owner ? "This deletes the ledger and all its records for both partners." : "You lose access to this ledger. Your past records stay."}</p>
      <button class="b-danger" style="align-self:flex-start" data-action="${owner ? "delete-ledger" : "leave-ledger"}">${owner ? "Delete this ledger" : "Leave this ledger"}</button>
    </section>
  </div>`;
}
 
/* ---------------- profile ---------------- */
function viewProfile() {
  const me = myInfo();
  const hasPw = S.user.providers.includes("password");
  const google = S.user.providers.includes("google.com");
  return head(`${icon("settings", 16)} Profile`, "Profile and settings", "") + `
  <div class="bento">
    <section class="card felt c4 r2" style="align-items:center;text-align:center;justify-content:center">
      <div style="position:relative">${avatar(me, 128)}
        <label class="btn b-gold b-icon" style="position:absolute;right:-4px;bottom:-4px;border-radius:50%;flex-direction:row" title="Change photo">${icon("camera", 18)}<input type="file" accept="image/*" data-change="photo" class="hidden" aria-label="Change photo"></label></div>
      <div><h2 style="font-size:1.45rem">${esc(me.name)}</h2><p class="small muted">${esc(me.email)}</p></div>
      <div class="row wrap" style="justify-content:center">${google ? `<span class="chip">Google</span>` : ""}${hasPw ? `<span class="chip">${icon("lock", 11)} Password</span>` : ""}</div>
      ${me.photo ? `<button class="b-sm b-ghost" data-action="remove-photo">${icon("trash", 15)} Remove photo</button>` : ""}
    </section>
    <section class="card c8">
      <div class="card-h"><h3>${icon("user", 16)} Username</h3></div>
      <form data-form="username" class="row"><input id="pf-name" name="name" required maxlength="40" value="${esc(me.name)}" aria-label="Username"><button class="b-gold" type="submit">Save</button></form>
    </section>
    <section class="card c8">
      <div class="card-h"><h3>${icon("lock", 16)} ${hasPw ? "Change password" : "Set a password"}</h3></div>
            <form data-form="password" class="fgrid">
        <label>New password<input id="pw1" name="pw1" type="password" minlength="8" required autocomplete="new-password"></label>
        <label>Confirm password<input id="pw2" name="pw2" type="password" minlength="8" required autocomplete="new-password"></label>
        <button type="submit">${hasPw ? "Change password" : "Set password"}</button>
      </form>
    </section>
    <section class="card warn c12">
      <div class="card-h"><h3 class="red">${icon("alert", 16)} Delete account</h3></div>
      <p class="small muted">This deletes your account and your profile. Ledgers that only you use are deleted. In shared ledgers, you are removed and your partner becomes the owner. You cannot undo this.</p>
      <button class="b-danger" class="b-sm b-danger" data-action="delete-account" style="align-self:flex-start">Delete my account</button>
    </section>
  </div>`;
}
 
/* ================================================================== */
/* Actions                                                             */
/* ================================================================== */
async function deleteLedgerData(fid, invites = S.data.sentInvites) {
  for (const sub of ["days", "expenses", "savings", "bills"]) {
    const docs = await B.db.list(`ledgers/${fid}/${sub}`);
    await Promise.all(docs.map((d) => B.db.remove(`ledgers/${fid}/${sub}/${d.id}`)));
  }
  await Promise.all(invites.filter((i) => i.ledgerId === fid).map((i) => B.db.remove(`invites/${i.id}`)));
  await B.db.remove(`ledgers/${fid}`);
}
async function updateMyInfoEverywhere(patch) {
  await Promise.all(S.ledgers.map((f) => {
    const data = {};
    for (const [k, v] of Object.entries(patch)) data[`memberInfo.${S.user.uid}.${k}`] = v;
    return B.db.update(`ledgers/${f.id}`, data);
  }));
}
async function createLedger(name) {
  const id = await B.db.add("ledgers", {
    name: name.trim(), ownerId: S.user.uid, members: [S.user.uid],
    memberInfo: { [S.user.uid]: { ...myInfo(), allowance: 0 } }, createdAt: Date.now(),
  });
  location.hash = `#/l/${id}`;
}
 
// Send an "you are invited" email with EmailJS. Returns true when sent. It never throws,
// because the invitation is already saved in the database.
async function sendInviteEmail(toEmail, ledgerName) {
  if (B.mode === "demo" || !EMAILJS.publicKey || !EMAILJS.serviceId || !EMAILJS.templateId) return false;
  try {
    const r = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        service_id: EMAILJS.serviceId, template_id: EMAILJS.templateId, user_id: EMAILJS.publicKey,
        template_params: { to_email: toEmail, from_name: myInfo().name, ledger_name: ledgerName, app_url: location.origin + location.pathname },
      }),
    });
    return r.ok;
  } catch { return false; }
}
 
// When a person leaves or is removed: take them out of members, and erase their email and photo from the
// ledger. Their name stays, so old expenses still show who paid.
const forgetMember = (uid) => ({
  members: B.db.arrayRemove(uid),
  [`memberInfo.${uid}.email`]: B.db.deleteField(),
  [`memberInfo.${uid}.photo`]: B.db.deleteField(),
});
 
const actions = {
  logout: () => run(() => B.auth.signOut()).then(() => { location.hash = "#/"; }),
  "forgot-pw": () => modal(`<div class="row">${tile("mail", "#7fe3b8", 44)}<div><h2>Reset your password</h2><p class="small muted">We send a reset link to your email.</p></div></div>
      <form id="fp-form" class="stack"><input name="email" type="email" required placeholder="Email" aria-label="Email" value="${esc(document.getElementById("au-email")?.value || "")}">
      <div class="row end"><button type="button" class="b-ghost" data-close>Cancel</button><button class="b-gold" type="submit">Send link</button></div></form>`, (m) => {
    m.querySelector("[data-close]").onclick = closeModal;
    m.querySelector("#fp-form").onsubmit = (e) => {
      e.preventDefault(); const email = new FormData(e.target).get("email").trim(); closeModal();
      if (B.mode === "demo") return toast("Demo mode: no email is sent.");
      // the same message for every email, so nobody can test which emails have an account
      run(() => B.auth.sendReset(email).catch((err) => { if (err.code !== "auth/user-not-found") throw err; }), `If ${email} has an account, a reset link is on its way. Check the spam folder too.`);
    };
  }),
  "verify-send": () => run(() => B.auth.sendVerify(), "Verification email sent. Check the spam folder too."),
  "verify-check": () => run(async () => {
    const u = await B.auth.reload();
    if (!u.emailVerified) throw new Error("Not verified yet. Click the link in the email, then try again.");
    S.user = u; render();
  }, "Your email is verified."),
  "auth-tab": () => { S.ui.authTab = S.ui.authTab === "signin" ? "signup" : "signin"; render(); },
  "new-ledger": () => modal(`<div class="row">${tile("ledger", "#facc15", 44)}<h2>New shared ledger</h2></div>
      <form id="nf-modal" class="stack"><input name="name" placeholder="Our Home" required maxlength="50" aria-label="Ledger name">
      <div class="row end"><button type="button" class="b-ghost" data-close>Cancel</button><button class="b-gold" type="submit">Create ledger</button></div></form>`, (m) => {
    m.querySelector("[data-close]").onclick = closeModal;
    m.querySelector("#nf-modal").onsubmit = (e) => { e.preventDefault(); const n = new FormData(e.target).get("name"); closeModal(); run(() => createLedger(n), "Ledger created."); };
  }),
  async google() {
    if (B.mode !== "demo") return run(() => B.auth.signInGoogle());
    modal(`<div class="row">${logoMark(44)}<div><h2>Choose an account</h2><p class="small muted">Demo mode. No real Google sign-in.</p></div></div>
      <div class="list">${[["Jazylle", "jazylle@demo.palduo"], ["Duke", "duke@demo.palduo"]].map(([n, e]) =>
        `<button class="item" style="text-align:left;min-height:60px;justify-content:flex-start" data-pick="${e}" data-name="${n}">${avatar({ name: n }, 38)}<span class="grow"><b style="display:block">${n}</b><span class="tiny faint">${e}</span></span>${icon("chevR", 18)}</button>`).join("")}</div>
      <div class="divider">or a new demo account</div>
      <form class="stack" id="demo-new"><input name="name" placeholder="Name" required aria-label="Name"><input name="email" type="email" placeholder="Email" required aria-label="Email"><button class="b-gold">Continue</button></form>`, (m) => {
      m.querySelectorAll("[data-pick]").forEach((b) => b.onclick = () => { closeModal(); run(() => B.auth.signInGoogle({ email: b.dataset.pick, name: b.dataset.name })); });
      m.querySelector("#demo-new").onsubmit = (e) => { e.preventDefault(); const fd = new FormData(e.target); closeModal(); run(() => B.auth.signInGoogle({ email: fd.get("email"), name: fd.get("name") })); };
    });
  },
  "enable-alerts": async () => {
    if (!canNotify()) return toast("This browser cannot show alerts.", true);
    try { await Notification.requestPermission(); } catch {}
    if (Notification.permission === "granted") { toast("Browser alerts are on."); notifyReminders(); }
    else toast("Alerts are blocked. Allow notifications for this site in your browser settings.", true);
    render();
  },
  period: (el) => { S.ui.period = el.dataset.p; render(); },
  shift: (el) => { S.ui.anchor = shiftPeriod(S.ui.period, S.ui.anchor, +el.dataset.d); render(); },
  report: () => openReport(),
  "ledger-filter": (el) => { S.ui.ledgerFilter = el.dataset.f; render(); },
  "go-today": () => { S.ui.anchor = today(); render(); },
  "day-shift": (el) => { S.ui.dailyDate = addDays(S.ui.dailyDate, +el.dataset.d); render(); },
  "day-today": () => { S.ui.dailyDate = today(); render(); },
  "save-tab": (el) => { S.ui.saveTab = el.dataset.t; render(); },
  "hist-cat": (el) => { S.ui.hCat = el.dataset.c; render(); },
  "edit-saving": (el) => {
    const x = S.data.savings.find((y) => y.id === el.dataset.id);
    if (!x) return;
    const ln = x.type === "loan" ? savingsSummary().loans.find((y) => y.id === x.id) : null;
    const paidOn = ln?.st.settled ? ln.st.settledOn : "";
    const kind = { deposit: "Edit deposit", withdraw: "Edit withdrawal", loan: "Edit debt", repay: "Edit debt payment" }[x.type];
    const [ic, c] = { deposit: ["in", "#7fe3b8"], withdraw: ["out", "#ff8a7a"], loan: ["coins", "#facc15"], repay: ["coins", "#facc15"] }[x.type];
    const btn = { deposit: "b-green", withdraw: "b-red", loan: "b-gold", repay: "b-gold" }[x.type];
    modal(`<div class="row">${tile(ic, c, 44)}<h2>${kind}</h2></div>
      <form data-form="edit-saving" class="stack" style="gap:12px"><input type="hidden" name="id" value="${esc(x.id)}">
        ${x.type === "loan" ? `<label>Debtor<input name="borrower" maxlength="40" value="${esc(x.borrower || "")}" placeholder="${esc(info(x.uid).name)}" autocomplete="off"></label>` : ""}
        <label>Amount<input name="amount" type="number" min="0.01" step="0.01" required value="${num(x.amount)}" inputmode="decimal"></label>
        <label>Date<input name="date" type="date" required value="${esc(x.date)}"></label>
        ${paidOn ? `<label>Paid on<input name="paidOn" type="date" required value="${esc(paidOn)}"></label>` : ""}
        <label>${x.type === "loan" ? "Reason" : "Note"}<input name="note" maxlength="80" value="${esc(x.note || "")}" placeholder="(Optional)"></label>
        <div class="row end"><button type="button" class="b-ghost" data-action="close-modal">Cancel</button><button class="${btn}" type="submit">${icon("check", 16)} Save changes</button></div>
      </form>`);
  },
  "close-modal": () => closeModal(),
  "del-expense": (el) => run(() => B.db.remove(fpath(`expenses/${el.dataset.id}`)), "Expense deleted."),
  "del-saving": async (el) => { if (await confirmBox({ title: "Delete this record?", text: "The savings balance changes.", okText: "Delete", danger: true })) run(() => B.db.remove(fpath(`savings/${el.dataset.id}`))); },
  async "del-loan"(el) {
    if (!await confirmBox({ title: "Delete this debt?", text: "This also deletes its payments.", okText: "Delete", danger: true })) return;
    const reps = S.data.savings.filter((x) => x.loanId === el.dataset.id);
    run(async () => { await Promise.all(reps.map((r) => B.db.remove(fpath(`savings/${r.id}`)))); await B.db.remove(fpath(`savings/${el.dataset.id}`)); });
  },
  "repay-all": (el) => run(() => B.db.add(fpath("savings"), { type: "repay", loanId: el.dataset.id, amount: num(el.dataset.amt), date: today(), uid: S.user.uid, note: "", createdAt: Date.now() }), "Debt fully paid."),
  async "pay-bill"(el) {
    if (el.disabled) return;
    el.disabled = true; // one click = one payment
    const b = S.data.bills.find((x) => x.id === el.dataset.id);
    await run(async () => {
      const cur = await B.db.get(fpath(`bills/${b.id}`)); // read the latest copy: the partner may have paid it already
      if (!cur) throw new Error("This bill was deleted.");
      if (cur.paid) throw new Error(`${billName(cur)} for ${shortDate(cur.dueDate)} is already paid.`);
      await B.db.update(fpath(`bills/${b.id}`), { paid: true, paidOn: today(), paidBy: S.user.uid });
    }, "Marked as paid.");
  },
  async "unpay-bill"(el) {
    const b = S.data.bills.find((x) => x.id === el.dataset.id);
    await run(async () => {
      await B.db.update(fpath(`bills/${b.id}`), { paid: false, paidOn: null, paidBy: null, nextId: null });
      // older bills (from the time bills could repeat): also take back the next bill that the payment added, if nobody paid it yet
      const nb = b.nextId && S.data.bills.find((x) => x.id === b.nextId);
      if (nb && !nb.paid && nb.prevId === b.id) await B.db.remove(fpath(`bills/${nb.id}`));
    }, "Payment undone.");
  },
  "del-bill": async (el) => { if (await confirmBox({ title: "Delete this bill?", text: "You cannot undo this.", okText: "Delete", danger: true })) run(() => B.db.remove(fpath(`bills/${el.dataset.id}`))); },
  async "accept-invite"(el) {
    const iv = S.myInvites.find((x) => x.id === el.dataset.id);
    await run(async () => {
      if (REQUIRE_EMAIL_VERIFICATION && B.mode !== "demo" && S.user.providers.includes("password") && !S.user.emailVerified) throw new Error("Verify your email first. Use the green bar at the top of the page.");
      const target = await B.db.get(`ledgers/${iv.ledgerId}`).catch(() => null); // Firebase: the rules also check this
      if (target && (target.members || []).length >= MAX_MEMBERS) throw new Error(`This ledger is full. A ledger has ${MAX_MEMBERS} people only.`);
      await B.db.update(`ledgers/${iv.ledgerId}`, { members: B.db.arrayUnion(S.user.uid), [`memberInfo.${S.user.uid}`]: { ...myInfo(), allowance: 0 } });
      await B.db.remove(`invites/${iv.id}`);
    }, `You joined ${iv.ledgerName}.`);
  },
  "decline-invite": (el) => run(() => B.db.remove(`invites/${el.dataset.id}`), "Invitation declined."),
  "cancel-invite": (el) => run(() => B.db.remove(`invites/${el.dataset.id}`), "Invitation cancelled."),
  async "remove-member"(el) {
    if (!await confirmBox({ title: `Remove ${info(el.dataset.id).name}?`, text: "They lose access to this ledger.", okText: "Remove", danger: true })) return;
    run(() => B.db.update(`ledgers/${S.ledgerId}`, forgetMember(el.dataset.id)), "Partner removed.");
  },
  async "leave-ledger"() {
    if (!await confirmBox({ title: "Leave this ledger?", text: "You need a new invitation to come back.", okText: "Leave", danger: true })) return;
    const fid = S.ledgerId; location.hash = "#/";
    run(() => B.db.update(`ledgers/${fid}`, forgetMember(S.user.uid)), "You left the ledger.");
  },
  async "delete-ledger"() {
    const f = ledger(); const invites = S.data.sentInvites;
    if (!await confirmBox({ title: `Delete ${f.name}?`, text: "All expenses, savings, and bills in this ledger are deleted for both partners.", okText: "Delete ledger", danger: true, typeWord: "DELETE" })) return;
    location.hash = "#/";
    run(() => deleteLedgerData(f.id, invites), "Ledger deleted.");
  },
  "remove-photo": () => run(async () => { await B.db.update(`users/${S.user.uid}`, { photo: "" }); await updateMyInfoEverywhere({ photo: "" }); }, "Photo removed."),
  async "delete-account"() {
    if (!await confirmBox({ title: "Delete your account?", text: "Your account and profile are deleted for good.", okText: "Delete my account", danger: true, typeWord: "DELETE" })) return;
    await run(async () => {
      const uid = S.user.uid;
      for (const f of S.ledgers) {
        const others = (f.members || []).filter((m) => m !== uid);
        if (!others.length) {
          S.ledgerId = f.id;
          await deleteLedgerData(f.id, []);
        } else {
          const patch = forgetMember(uid);
          if (f.ownerId === uid) patch.ownerId = others[0];
          await B.db.update(`ledgers/${f.id}`, patch);
        }
      }
      await Promise.all(S.myInvites.map((i) => B.db.remove(`invites/${i.id}`)));
      await B.db.remove(`users/${uid}`);
      await B.auth.deleteAccount();
      location.hash = "#/";
    }, "Your account is deleted.");
  },
};
 
/* ================================================================== */
/* Reports: PDF (print page in the PalDuo style) and Excel (.xlsx)     */
/* Both are made in the browser, with no outside library, so they     */
/* also work when index.html is opened by double-click.              */
/* ================================================================== */
const REPORT_RANGES = [["day", "Day"], ["week", "Week"], ["month", "Month"], ["year", "Year"], ["all", "Everything"]];
function loggedDates() {
  const d = S.data;
  return [...d.expenses.map((e) => e.date), ...d.days.map((x) => x.date || x.id.slice(0, 10)), ...d.savings.map((x) => x.date),
    ...d.bills.map((b) => b.dueDate), ...d.bills.map((b) => b.paidOn)].filter(Boolean).sort();
}
function reportRange(kind, anchor, end) {
  if (kind === "week" && end) { const [a, b] = end < anchor ? [end, anchor] : [anchor, end]; return { start: a, end: b, label: `${shortDate(a)} to ${shortDate(b)}` }; }
  if (kind === "month" && anchor.length === 7) anchor += "-01";
  if (kind === "year" && anchor.length === 4) anchor += "-01-01";
  if (kind === "year") { const y = anchor.slice(0, 4); return { start: `${y}-01-01`, end: `${y}-12-31`, label: y }; }
  if (kind === "all") {
    const ds = loggedDates(); const start = ds[0] || today(); const last = ds.at(-1) || today();
    return { start, end: last > today() ? last : today(), label: "Everything logged" };
  }
  const r = periodRange(kind, anchor);
  return { ...r, label: kind === "day" ? prettyDate(anchor) + ", " + anchor.slice(0, 4) : periodLabel(kind, anchor) };
}
const SAVE_TYPES = { deposit: "Saved", withdraw: "Taken out", loan: "Debt", repay: "Paid debt" };
function reportData(kind, anchor, end) {
  const f = ledger(); const R = reportRange(kind, anchor, end);
  const inR = (d) => !!d && d >= R.start && d <= R.end;
  const ids = memberIds();
  const exps = S.data.expenses.filter((e) => inR(e.date)).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
  const days = dateList(R.start, R.end);
  const allowRows = [];
  const per = ids.map((uid) => {
    const mine = exps.filter((e) => e.uid === uid);
    const logged = (d) => mine.some((e) => e.date === d) || S.data.days.some((x) => x.id === `${d}_${uid}`);
    let allowance = 0;
    for (const d of days) {
      if (!(d <= today() || logged(d))) continue;
      const a = allowanceFor(uid, d), sp = sum(mine.filter((e) => e.date === d), (e) => e.amount);
      allowance = num(allowance + a);
      if (a || sp) allowRows.push({ date: d, name: info(uid).name, allowance: a, spent: sp, left: num(a - sp) });
    }
    const spent = sum(mine, (e) => e.amount);
    return { uid, name: info(uid).name, role: f.ownerId === uid ? "Owner" : "Partner", spent, allowance, left: num(allowance - spent), exps: mine,
      days: allowRows.filter((a) => a.name === info(uid).name), pct: allowance ? Math.round((spent / allowance) * 100) : (spent ? 100 : 0) };
  });
  allowRows.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
  const cats = Object.entries(groupBy(exps, (e) => e.category)).map(([c, l]) => [c, sum(l, (e) => e.amount)]).sort((a, b) => b[1] - a[1]);
  // category x partner table
  const catRows = cats.map(([c, total]) => ({ cat: c, by: per.map((p) => sum(p.exps.filter((e) => e.category === c), (e) => e.amount)), total }));
  const sv = savingsSummary();
  const saves = S.data.savings.filter((x) => x.type !== "repay" && inR(x.date)).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt)
    .map((x) => ({ date: x.date, type: SAVE_TYPES[x.type] || x.type, who: x.type === "loan" ? borrowerOf(x) : info(x.uid).name, note: x.note || "", amount: num(x.amount), sign: x.type === "deposit" || x.type === "repay" ? 1 : -1 }));
  const debts = sv.loans.filter((l) => kind === "all" || (l.date <= R.end && (!l.st.settled || l.st.settledOn >= R.start)));
  const bills = S.data.bills.filter((b) => inR(b.dueDate) || (b.paid && inR(b.paidOn))).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const billStatus = (b) => b.paid ? `Paid ${shortDate(b.paidOn)}` : b.dueDate < today() ? "Overdue" : "Due";
  const who = (b) => !b.assignee || b.assignee === "shared" ? "Shared" : info(b.assignee).name;
  const spent = sum(per, (p) => p.spent), allowance = sum(per, (p) => p.allowance);
  return {
    f, R, per, exps, allowRows, cats, catRows, saves, debts, bills, billStatus, who,
    total: { spent, allowance, left: num(allowance - spent), pct: allowance ? Math.round((spent / allowance) * 100) : (spent ? 100 : 0) },
    savedIn: num(sum(saves.filter((x) => x.type === "Saved"), (x) => x.amount) - sum(saves.filter((x) => x.type === "Taken out"), (x) => x.amount)),
    balance: sv.balance, openDebt: sv.openDebt,
    billsPaid: sum(S.data.bills.filter((b) => b.paid && inR(b.paidOn)), (b) => b.amount),
    billsDue: sum(S.data.bills.filter((b) => !b.paid && inR(b.dueDate)), (b) => b.amount),
  };
}
const reportFile = (D, ext) => `PalDuo-${D.f.name.replace(/[^\w-]+/g, "-").replace(/^-|-$/g, "")}-${D.R.start}${D.R.end !== D.R.start ? "_to_" + D.R.end : ""}.${ext}`;
 
/* ---------- PDF: a print page that looks like the app ---------- */
function reportHTML(D) {
  // A simple report: system fonts only (no web fonts to wait for), plain tables, no pictures.
  const m = (n) => esc(money(n));
  const P = D.per;
  const tbl = (cols, rows, empty, foot = "") => rows.length
    ? `<table><thead><tr>${cols.map(([h, r]) => `<th class="${r ? "r" : ""}">${h}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody>${foot}</table>`
    : `<p class="muted">${empty}</p>`;
  const range = `${esc(D.R.label)}${D.R.start !== D.R.end ? ` · ${esc(prettyDate(D.R.start))} to ${esc(prettyDate(D.R.end))}` : ""}`;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${esc(reportFile(D, "pdf").replace(/\.pdf$/, ""))}</title>
<style>
@page { size: A4; margin: 14mm; }
body { margin: 0; font: 10pt/1.45 system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif; color: #111; }
h1 { margin: 0; font-size: 16pt; } h2 { margin: 18px 0 6px; font-size: 12pt; color: #0f5a3f; border-bottom: 2px solid #0f5a3f; padding-bottom: 3px; }
h3 { margin: 12px 0 4px; font-size: 10pt; }
.muted { color: #666; } .red { color: #b3261e; } .green { color: #0f7a55; }
table { width: 100%; border-collapse: collapse; font-size: 9pt; }
th, td { text-align: left; padding: 4px 6px; border-bottom: 1px solid #ddd; vertical-align: top; }
th { font-size: 8pt; text-transform: uppercase; color: #555; }
tfoot td { font-weight: 700; border-top: 1px solid #999; }
.r { text-align: right; white-space: nowrap; } tr { break-inside: avoid; }
.foot { margin-top: 16px; font-size: 8pt; color: #888; }
</style></head><body>
<h1>PalDuo report · ${esc(D.f.name)}</h1>
<div class="muted">${range}</div>
 
<h2>Summary</h2>
${tbl([[""], ...P.map((p) => [esc(p.name), 1]), ["Both", 1]], [
  `<tr><td>Allowance</td>${P.map((p) => `<td class="r">${m(p.allowance)}</td>`).join("")}<td class="r">${m(D.total.allowance)}</td></tr>`,
  `<tr><td>Spent</td>${P.map((p) => `<td class="r">${m(p.spent)}</td>`).join("")}<td class="r">${m(D.total.spent)}</td></tr>`,
  `<tr><td>Left</td>${P.map((p) => `<td class="r ${p.left < 0 ? "red" : ""}">${m(p.left)}</td>`).join("")}<td class="r ${D.total.left < 0 ? "red" : ""}">${m(D.total.left)}</td></tr>`,
], "")}
<p>Savings balance: <b>${m(D.balance)}</b> · Saved in this range (net): <b>${m(D.savedIn)}</b> · Open debt: <b>${m(D.openDebt)}</b></p>
 
<h2>Expenses</h2>
${P.map((p) => `<h3>${esc(p.name)} (${esc(p.role)})</h3>${tbl([["Date"], ["Category"], ["Note"], ["Amount", 1]],
  p.exps.map((e) => `<tr><td>${esc(shortDate(e.date))}</td><td>${esc(e.category)}</td><td>${esc(e.note || "")}</td><td class="r">${m(e.amount)}</td></tr>`),
  "No expenses.", `<tfoot><tr><td colspan="3">Total</td><td class="r">${m(p.spent)}</td></tr></tfoot>`)}`).join("")}
 
<h2>Savings and debt</h2>
${[["Deposit", "Saved"], ["Withdraw", "Taken out"]].map(([title, type]) => {
  const rows = D.saves.filter((x) => x.type === type);
  return `<h3>${title}</h3>${tbl([["Date"], ["Person"], ["Note"], ["Amount", 1]],
    rows.map((x) => `<tr><td>${esc(shortDate(x.date))}</td><td>${esc(x.who)}</td><td>${esc(x.note)}</td><td class="r ${x.sign > 0 ? "green" : "red"}">${x.sign > 0 ? "+" : "−"}${m(x.amount)}</td></tr>`),
    `No ${title.toLowerCase()} records in this range.`, rows.length ? `<tfoot><tr><td colspan="3">Total</td><td class="r">${m(sum(rows, (x) => x.amount))}</td></tr></tfoot>` : "")}`;
}).join("")}
<h3>Debt</h3>${tbl([["Borrower"], ["Reason"], ["Borrowed on"], ["Borrowed", 1], ["Interest", 1], ["Total", 1], ["Paid", 1], ["Balance", 1], ["Date paid"], ["Status"]],
  D.debts.map((l) => `<tr><td>${esc(l.who)}</td><td>${esc(l.note || "")}</td><td>${esc(shortDate(l.date))}</td><td class="r">${m(l.amount)}</td><td class="r">${m(l.st.interest)}</td><td class="r">${m(l.st.total)}</td><td class="r">${m(l.st.paid)}</td><td class="r">${m(l.st.balance)}</td><td>${l.st.settled ? esc(shortDate(l.st.settledOn)) : "—"}</td><td>${l.st.settled ? "Paid" : "Open"}</td></tr>`), "No debt in this range.")}
 
<h2>Bills</h2>
${tbl([["Due"], ["Bill"], ["Who pays"], ["Amount", 1], ["Status"]],
  D.bills.map((b) => `<tr><td>${esc(shortDate(b.dueDate))}</td><td>${esc(billName(b))}</td><td>${esc(D.who(b))}</td><td class="r">${m(b.amount)}</td><td>${esc(D.billStatus(b))}</td></tr>`), "No bills in this range.")}
<p>Paid: <b>${m(D.billsPaid)}</b> · Still due: <b>${m(D.billsDue)}</b></p>
<div class="foot">Made on ${esc(new Date().toLocaleString(LOCALE))}</div>
</body></html>`;
}
function printReport(D) {
  document.getElementById("pd-print")?.remove();
  const fr = document.createElement("iframe");
  fr.id = "pd-print"; fr.setAttribute("aria-hidden", "true");
  fr.style.cssText = "position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none";
  fr.onload = () => {
    // no web fonts and no pictures, so the print window opens at once
    const w = fr.contentWindow;
    const old = document.title; document.title = w.document.title; // the saved file gets this name
    w.focus(); w.print();
    setTimeout(() => { document.title = old; }, 1000);
  };
  fr.srcdoc = reportHTML(D);
  document.body.append(fr);
}
 
/* ---------- Excel: a small .xlsx writer (zip + XML) ---------- */
const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zipStore(files, type) {
  const enc = new TextEncoder(), parts = [], central = []; let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name), data = enc.encode(f.text), crc = crc32(data);
    const lh = new DataView(new ArrayBuffer(30));
    [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x0800, 2], [8, 0, 2], [10, 0, 2], [12, 0x21, 2], [14, crc, 4], [18, data.length, 4], [22, data.length, 4], [26, name.length, 2], [28, 0, 2]]
      .forEach(([o, v, n]) => n === 4 ? lh.setUint32(o, v, true) : lh.setUint16(o, v, true));
    parts.push(new Uint8Array(lh.buffer), name, data);
    const ch = new DataView(new ArrayBuffer(46));
    [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x0800, 2], [10, 0, 2], [12, 0, 2], [14, 0x21, 2], [16, crc, 4], [20, data.length, 4], [24, data.length, 4],
      [28, name.length, 2], [30, 0, 2], [32, 0, 2], [34, 0, 2], [36, 0, 2], [38, 0, 4], [42, offset, 4]]
      .forEach(([o, v, n]) => n === 4 ? ch.setUint32(o, v, true) : ch.setUint16(o, v, true));
    central.push(new Uint8Array(ch.buffer), name);
    offset += 30 + name.length + data.length;
  }
  const size = central.reduce((a, p) => a + p.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, size, true); end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type });
}
// cell styles: 0 normal, 1 header, 2 money, 3 title, 4 total money, 5 total label, 6 muted
const xesc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
const colName = (i) => { let s = ""; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
function sheetXML(rows, widths) {
  const body = rows.map((row, r) => `<row r="${r + 1}">${row.map((cell, c) => {
    if (cell == null || cell === "") return "";
    const o = typeof cell === "object" ? cell : { v: cell };
    const ref = colName(c) + (r + 1), s = o.s ? ` s="${o.s}"` : "";
    return typeof o.v === "number" ? `<c r="${ref}"${s}><v>${o.v}</v></c>` : `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${xesc(o.v)}</t></is></c>`;
  }).join("")}</row>`).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${body}</sheetData></worksheet>`;
}
function xlsxBlob(sheets) {
  const M = "http://schemas.openxmlformats.org", n = sheets.length;
  const font = (o) => `<font>${o.b ? "<b/>" : ""}<sz val="${o.sz || 11}"/><color rgb="${o.c || "FF0D1F17"}"/><name val="Calibri"/></font>`;
  const fill = (rgb) => `<fill><patternFill patternType="solid"><fgColor rgb="${rgb}"/><bgColor indexed="64"/></patternFill></fill>`;
  // fonts: 0 normal, 1 white bold, 2 title, 3 bold, 4 muted, 5 section
  const fonts = [font({}), font({ b: 1, c: "FFFFFFFF" }), font({ b: 1, sz: 18, c: "FF0F5A3F" }), font({ b: 1 }), font({ sz: 10, c: "FF6B7A72" }), font({ b: 1, sz: 13, c: "FF0F5A3F" })];
  // fills: 0 none, 1 gray125, 2 green, 3 cream, 4 band
  const fills = [`<fill><patternFill patternType="none"/></fill>`, `<fill><patternFill patternType="gray125"/></fill>`, fill("FF179468"), fill("FFFBF1D6"), fill("FFF1F6F3")];
  const xf = (numFmt, f, fl, al = "") => `<xf numFmtId="${numFmt}" fontId="${f}" fillId="${fl}" borderId="${fl ? 1 : 0}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"${al ? ` applyAlignment="1"><alignment ${al}/></xf>` : "/>"}`;
  // styles: 0 normal, 1 header, 2 money, 3 title, 4 total money, 5 total label, 6 muted, 7 band text, 8 band money, 9 section, 10 header right
  const xfs = [xf(0, 0, 0), xf(0, 1, 2, 'vertical="center"'), xf(164, 0, 0), xf(0, 2, 0), xf(164, 3, 3), xf(0, 3, 3), xf(0, 4, 0), xf(0, 0, 4), xf(164, 0, 4), xf(0, 5, 0), xf(0, 1, 2, 'horizontal="right" vertical="center"')];
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="${M}/spreadsheetml/2006/main">
<numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;₱&quot;#,##0.00;[Red]-&quot;₱&quot;#,##0.00"/></numFmts>
<fonts count="${fonts.length}">${fonts.join("")}</fonts><fills count="${fills.length}">${fills.join("")}</fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FFE3EAE6"/></bottom><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="${xfs.length}">${xfs.join("")}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  const files = [
    { name: "[Content_Types].xml", text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="${M}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>` },
    { name: "_rels/.rels", text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${M}/package/2006/relationships"><Relationship Id="rId1" Type="${M}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { name: "xl/workbook.xml", text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="${M}/spreadsheetml/2006/main" xmlns:r="${M}/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${xesc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>` },
    { name: "xl/_rels/workbook.xml.rels", text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${M}/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${M}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${n + 1}" Type="${M}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
    { name: "xl/styles.xml", text: styles },
    ...sheets.map((s, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, text: sheetXML(s.rows, s.widths) })),
  ];
  return zipStore(files, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
}
function reportXLSX(D) {
  const P = D.per;
  const range = `${D.f.name} · ${D.R.label}${D.R.start !== D.R.end ? ` (${D.R.start} to ${D.R.end})` : ""}`;
  const top = (t) => [[{ v: t, s: 3 }], [{ v: range, s: 6 }], []];
  const section = (t) => [{ v: t, s: 9 }];
  // one table: header row, rows with soft bands, optional total row. money = indexes of money columns
  const table = (head, rows, money = [], total = null) => [
    head.map((h, i) => ({ v: h, s: money.includes(i) ? 10 : 1 })),
    ...rows.map((r, k) => r.map((v, i) => ({ v: money.includes(i) ? num(v) : (v ?? ""), s: money.includes(i) ? (k % 2 ? 8 : 2) : (k % 2 ? 7 : 0) }))),
    ...(rows.length ? [] : [[{ v: "Nothing in this range.", s: 6 }]]),
    ...(total ? [total.map((v, i) => ({ v: money.includes(i) ? num(v) : v, s: money.includes(i) ? 4 : 5 }))] : []),
  ];
  const names = P.map((p) => p.name);
  const summary = [
    ...top("PalDuo ledger report"),
    section("Partners"),
    ...table(["", ...names, "Both"], [
      ["Allowance", ...P.map((p) => p.allowance), D.total.allowance],
      ["Spent", ...P.map((p) => p.spent), D.total.spent],
      ["Left", ...P.map((p) => p.left), D.total.left],
    ], P.map((_, i) => i + 1).concat(P.length + 1)),
    ["", ...P.map((p) => ({ v: `${p.pct}% used`, s: 6 })), { v: `${D.total.pct}% used`, s: 6 }],
    [],
    section("Spending by category"),
    ...table(["Category", ...names, "Total"], D.catRows.map((c) => [c.cat, ...c.by, c.total]), P.map((_, i) => i + 1).concat(P.length + 1),
      ["Total", ...P.map((p) => p.spent), D.total.spent]),
    [],
    section("Savings, debt, and bills"),
    ...table(["Item", "Amount"], [["Saved in this range (net)", D.savedIn], ["Savings balance now", D.balance], ["Open debt now", D.openDebt],
      ["Bills paid in this range", D.billsPaid], ["Bills still due in this range", D.billsDue]], [1]),
  ];
  const used = new Set();
  const sheetName = (n) => { let b = (n || "Partner").replace(/[\[\]:*?/\\]/g, "").slice(0, 28) || "Partner", s = b, i = 2; while (used.has(s.toLowerCase()) || ["summary", "savings and debt", "bills"].includes(s.toLowerCase())) s = `${b} ${i++}`; used.add(s.toLowerCase()); return s; };
  const partnerSheet = (p) => {
    const ex = table(["Date", "Category", "Note", "Amount"], p.exps.map((e) => [e.date, e.category, e.note || "", e.amount]), [3], ["Total", "", "", p.spent]);
    const dy = table(["Date", "Allowance", "Spent", "Left"], p.days.map((a) => [a.date, a.allowance, a.spent, a.left]), [1, 2, 3], ["Total", p.allowance, p.spent, p.left]);
    // expenses on the left (A to D), days on the right (F to I)
    const rows = [...top(`${p.name} · ${p.role}`), [...section("Expenses"), "", "", "", "", ...section("By day")]];
    for (let k = 0; k < Math.max(ex.length, dy.length); k++) rows.push([...(ex[k] || ["", "", "", ""]).concat(Array(4).fill("")).slice(0, 4), "", ...(dy[k] || [])]);
    return { name: sheetName(p.name), widths: [12, 16, 28, 14, 3, 12, 14, 14, 14], rows };
  };
  const sheets = [
    { name: "Summary", widths: [30, ...P.map(() => 16), 16], rows: summary },
    ...P.map(partnerSheet),
    { name: "Savings and debt", widths: [14, 16, 22, 14, 14, 14, 14, 14, 14, 10], rows: [...top("Savings and debt"),
      ...[["Deposit", "Saved"], ["Withdraw", "Taken out"]].flatMap(([title, type]) => [section(title),
        ...table(["Date", "Person", "Note", "Amount"], D.saves.filter((x) => x.type === type).map((x) => [x.date, x.who, x.note, x.amount]), [3]), []]),
      section("Debt"),
      ...table(["Borrower", "Date borrowed", "Reason", "Borrowed", "Interest", "Total", "Paid", "Balance", "Date paid", "Status"],
        D.debts.map((l) => [l.who, l.date, l.note || "", l.amount, l.st.interest, l.st.total, l.st.paid, l.st.balance, l.st.settled ? l.st.settledOn : "", l.st.settled ? "Paid" : "Open"]), [3, 4, 5, 6, 7])] },
    { name: "Bills", widths: [12, 18, 14, 14, 16, 12], rows: [...top("Bills"),
      ...table(["Due", "Bill", "Who pays", "Amount", "Status"],
        D.bills.map((b) => [b.dueDate, billName(b), D.who(b), b.amount, D.billStatus(b)]), [3],
        ["Total", "", "", sum(D.bills, (b) => b.amount), ""])] },
  ];
  return xlsxBlob(sheets);
}
function download(blob, name) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function openReport() {
  let kind = ["day", "week", "month"].includes(S.ui.period) ? S.ui.period : "month";
    // From the first year with data (or 2026, when the app began) up to the current year. It grows by itself each January.
  const yNow = +today().slice(0, 4), yFirst = Math.min(2026, +(loggedDates()[0] || today()).slice(0, 4), yNow);
  const yearOpts = []; for (let y = yNow; y >= yFirst; y--) yearOpts.push([String(y), String(y)]);
  const monthOpts = Array.from({ length: 12 }, (_, i) => [String(i + 1).padStart(2, "0"), new Date(2000, i, 1).toLocaleDateString(LOCALE, { month: "long" })]);
  const ay = Math.min(yNow, Math.max(yFirst, +S.ui.anchor.slice(0, 4))).toString(), am = S.ui.anchor.slice(5, 7);
  const dd = (id, opts, val) => `<div class="dd" id="${id}" data-value="${val}"><button type="button" class="dd-btn" aria-haspopup="listbox">${esc((opts.find((o) => o[0] === val) || opts[0])[1])}</button>
    <div class="dd-list" role="listbox" hidden>${opts.map(([v, l]) => `<button type="button" role="option" data-v="${v}" class="${v === val ? "on" : ""}">${esc(l)}</button>`).join("")}</div></div>`;
  modal(`<div class="row">${tile("receipt", "#7fe3b8", 44)}<div><h2>Ledger report</h2><p class="small muted">${esc(ledger().name)}</p></div></div>
    <div class="stack">
      <div class="seg" id="rp-kind" role="group" aria-label="Range">${REPORT_RANGES.map(([k, l]) => `<button type="button" data-k="${k}" class="${k === kind ? "on" : ""}">${l}</button>`).join("")}</div>
      <div class="rp-area">
      <div id="rp-day-l" class="rp-f"><span>Date</span><input type="date" id="rp-date" value="${S.ui.anchor}"></div>
      <div id="rp-week-l" class="rp-pair"><div class="rp-f"><span>From</span><input type="date" id="rp-from" value="${weekStart(S.ui.anchor)}"></div><div class="rp-f"><span>To</span><input type="date" id="rp-to" value="${addDays(weekStart(S.ui.anchor), 6)}"></div></div>
      <div id="rp-month-l" class="rp-pair"><div class="rp-f"><span>Year</span>${dd("rp-my", yearOpts, ay)}</div><div class="rp-f"><span>Month</span>${dd("rp-mm", monthOpts, am)}</div></div>
      <div id="rp-year-l" class="rp-f"><span>Year</span>${dd("rp-year", yearOpts, ay)}</div>
      </div>
      <div class="row end rp-btns"><button type="button" class="b-danger" data-close>Cancel</button>
        <button type="button" class="b-excel" id="rp-xlsx">${icon("sheet", 16)} Excel</button><button type="button" class="b-pdf" id="rp-pdf">${icon("filePdf", 16)} PDF</button></div>
    </div>`, (m) => {
    const date = m.querySelector("#rp-date");
    const q = (id) => m.querySelector(id);
    const data = () => {
      if (kind === "week") { const a = q("#rp-from").value, b = q("#rp-to").value; if (!a || !b) throw new Error("Choose a start and an end date."); return reportData("week", a, b); }
      if (kind === "month") return reportData("month", `${q("#rp-my").dataset.value}-${q("#rp-mm").dataset.value}`);
      if (kind === "year") return reportData("year", q("#rp-year").dataset.value);
      return reportData(kind, date.value || today());
    };
    const show = () => {
      q("#rp-day-l").style.display = kind === "day" ? "" : "none";
      q("#rp-week-l").style.display = kind === "week" ? "" : "none";
      q("#rp-month-l").style.display = kind === "month" ? "" : "none";
      q("#rp-year-l").style.display = kind === "year" ? "" : "none";
    };
    m.querySelectorAll("#rp-kind button").forEach((b) => b.onclick = () => { kind = b.dataset.k; m.querySelectorAll("#rp-kind button").forEach((x) => x.classList.toggle("on", x === b)); show(); });
    date.onchange = show;
    m.querySelector("[data-close]").onclick = closeModal;
    m.querySelectorAll(".dd").forEach((box) => {
      const btn = box.querySelector(".dd-btn"), list = box.querySelector(".dd-list");
      const close = () => { list.hidden = true; box.classList.remove("open"); };
      btn.onclick = () => {
        const was = list.hidden;
        m.querySelectorAll(".dd-list").forEach((l) => { l.hidden = true; l.parentElement.classList.remove("open"); });
        if (was) { list.hidden = false; box.classList.add("open"); list.querySelector(".on")?.scrollIntoView({ block: "nearest" }); }
      };
      list.onclick = (e) => {
        const o = e.target.closest("[data-v]"); if (!o) return;
        box.dataset.value = o.dataset.v; btn.textContent = o.textContent;
        list.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === o)); close();
      };
    });
    const safe = (fn) => () => { try { fn(); } catch (e) { toast(friendly(e), true); } };
    m.querySelector("#rp-pdf").onclick = safe(() => { const D = data(); closeModal(); printReport(D); });
    m.querySelector("#rp-xlsx").onclick = safe(() => { const D = data(); download(reportXLSX(D), reportFile(D, "xlsx")); toast("Excel report downloaded."); });
    show();
  });
}
 
const forms = {
  signin: (fd) => B.auth.signInEmail(fd.get("email").trim(), fd.get("pw")),
  signup: (fd) => B.auth.signUpEmail(fd.get("name").trim(), fd.get("email").trim(), fd.get("pw")),
  "new-ledger": (fd) => createLedger(fd.get("name")),
  async allowance(fd) {
    const v = num(fd.get("allowance"));
    await B.db.set(fpath(`days/${S.ui.dailyDate}_${S.user.uid}`), { uid: S.user.uid, date: S.ui.dailyDate, allowance: v });
    if (fd.get("def")) await B.db.update(`ledgers/${S.ledgerId}`, { [`memberInfo.${S.user.uid}.allowance`]: v });
    toast(fd.get("def") ? "Saved as your daily allowance." : "Allowance saved.");
  },
  expense: (fd) => !fd.get("category") ? Promise.reject(new Error("Select a category.")) : B.db.add(fpath("expenses"), {
    uid: S.user.uid, date: S.ui.dailyDate, category: fd.get("category"), amount: num(fd.get("amount")), note: fd.get("note").trim(), createdAt: Date.now(),
  }).then(() => toast("Expense added.")),
  async "edit-saving"(fd) {
    const x = S.data.savings.find((y) => y.id === fd.get("id"));
    if (!x) throw new Error("This record is gone.");
    const amt = num(fd.get("amount")), date = fd.get("date");
    if (!(amt > 0) || !date) throw new Error("Enter an amount and a date.");
    const patch = { amount: amt, date, note: fd.get("note").trim() };
    if (x.type === "loan") patch.borrower = fd.get("borrower").trim();
    let repPatch = null;
    if (x.type === "loan" && fd.get("paidOn")) {
      const reps = S.data.savings.filter((r) => r.type === "repay" && r.loanId === x.id).sort((a, b) => (a.date + a.createdAt).localeCompare(b.date + b.createdAt));
      const last = reps.at(-1);
      if (last && fd.get("paidOn") !== last.date) {
        if (fd.get("paidOn") < date) throw new Error("The paid date must be on or after the borrow date.");
        repPatch = { id: last.id, date: fd.get("paidOn") };
      }
    }
    const after = savingsSummary(S.data.savings.map((y) => (y.id === x.id ? { ...y, ...patch } : y)));
    if (after.balance < 0) throw new Error("The savings balance would be too low after this change.");
    await B.db.update(fpath(`savings/${x.id}`), patch);
    if (repPatch) await B.db.update(fpath(`savings/${repPatch.id}`), { date: repPatch.date });
    closeModal(); toast("Record updated.");
  },
  deposit: (fd) => B.db.add(fpath("savings"), { type: "deposit", uid: S.user.uid, amount: num(fd.get("amount")), date: fd.get("date"), note: fd.get("note").trim(), createdAt: Date.now() }).then(() => toast("Added to savings.")),
  withdraw(fd) {
    const amt = num(fd.get("amount"));
    if (amt > savingsSummary().balance) throw new Error("The savings balance is too low for this amount.");
    return B.db.add(fpath("savings"), { type: "withdraw", uid: S.user.uid, amount: amt, date: fd.get("date"), note: fd.get("note").trim(), createdAt: Date.now() }).then(() => toast("Taken out of savings."));
  },
  loan(fd) {
    const amt = num(fd.get("amount"));
    if (amt > savingsSummary().balance) throw new Error("The savings balance is too low for this debt.");
    const due = fd.get("dueDate");
    if (due && due < fd.get("date")) throw new Error("The pay-back date must be on or after the borrow date.");
    return B.db.add(fpath("savings"), {
      type: "loan", uid: S.user.uid, borrower: fd.get("borrower").trim() || myInfo().name, amount: amt, date: fd.get("date"), dueDate: due || null, note: fd.get("note").trim(),
      interestMode: fd.get("interestMode"), rate: fd.get("interestMode") === "none" ? 0 : num(fd.get("rate")), createdAt: Date.now(),
    }).then(() => toast("Debt recorded."));
  },
  repay(fd, form) {
    const l = savingsSummary().loans.find((x) => x.id === form.dataset.loan);
    const amt = Math.min(num(fd.get("amount")), l.st.balance);
    return B.db.add(fpath("savings"), { type: "repay", loanId: l.id, uid: S.user.uid, amount: amt, date: today(), note: "", createdAt: Date.now() })
      .then(() => toast(amt >= l.st.balance ? "Debt fully paid." : `Paid ${money(amt)}.`));
  },
  bill: (fd) => {
    // one bill per category and due date, so the same bill cannot be paid two times
    const dup = S.data.bills.find((b) => b.category === fd.get("category") && b.dueDate === fd.get("dueDate"));
    if (dup) throw new Error(`${billName(dup)} for ${shortDate(dup.dueDate)} is already in the list${dup.paid ? " (paid)" : ""}.`);
    return B.db.add(fpath("bills"), {
    title: fd.get("category"), category: fd.get("category"), amount: num(fd.get("amount")), dueDate: fd.get("dueDate"),
    assignee: fd.get("assignee"), paid: false, uid: S.user.uid, createdAt: Date.now(),
  }).then(() => toast("Bill added."));
  },
  async invite(fd) {
    const email = fd.get("email").trim().toLowerCase();
    const f = ledger();
    if (email === S.user.email) throw new Error("You are already in this ledger.");
    if (f.members.length >= MAX_MEMBERS) throw new Error(`This ledger is full. A ledger has ${MAX_MEMBERS} people only.`);
    if (S.data.sentInvites.length + f.members.length >= MAX_MEMBERS) throw new Error("You already invited a partner. Cancel that invitation first.");
    if (Object.entries(f.memberInfo || {}).some(([k, m]) => f.members.includes(k) && m.email === email)) throw new Error("This person is already a member.");
    await B.db.set(`invites/${f.id}_${email}`, { ledgerId: f.id, ledgerName: f.name, toEmail: email, fromUid: S.user.uid, fromName: myInfo().name, createdAt: Date.now() });
    const mailed = await sendInviteEmail(email, f.name);
    toast(mailed ? `Invitation sent to ${email}. We also sent an email.` : `Invitation saved for ${email}.${B.mode === "demo" || !EMAILJS.publicKey ? "" : " The email could not be sent. Ask them to sign in to PalDuo."}`);
  },
  "rename-ledger": (fd) => B.db.update(`ledgers/${S.ledgerId}`, { name: fd.get("name").trim() }).then(() => toast("Ledger name saved.")),
  async username(fd) {
    const name = fd.get("name").trim();
    await B.auth.updateProfile({ displayName: name });
    await B.db.update(`users/${S.user.uid}`, { username: name });
    await updateMyInfoEverywhere({ name });
    toast("Username saved.");
  },
  async password(fd) {
    if (fd.get("pw1") !== fd.get("pw2")) throw new Error("The two passwords are not the same.");
    await B.auth.setPassword(fd.get("pw1"));
    S.user = B.auth.current(); render();
    toast("Password saved.");
  },
};
 
/* ---------------- event wiring ---------------- */
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-action]");
  if (!el || !$app.contains(el)) return;
  e.preventDefault();
  actions[el.dataset.action]?.(el);
});
document.addEventListener("submit", async (e) => {
  const form = e.target.closest("form[data-form]");
  if (!form) return;
  e.preventDefault();
  const btn = form.querySelector('[type="submit"]'); if (btn) btn.disabled = true;
  // Live data can redraw the page during the save, so find inputs again by id after it.
  const clearIds = [...form.querySelectorAll("input[id]:not([type=date]):not([type=checkbox]), textarea[id]")].map((i) => i.id);
  const ok = await run(() => forms[form.dataset.form](new FormData(form), form));
  if (btn) btn.disabled = false;
  if (ok && !["allowance", "username", "rename-ledger", "signin", "signup"].includes(form.dataset.form)) {
    clearIds.forEach((id) => { const el = document.getElementById(id); if (el) el.value = ""; });
  }
});
document.addEventListener("change", (e) => {
  const t = e.target.dataset.change;
  if (t === "hist-month") { S.ui.hMonth = e.target.value; render(); }
  if (t === "hist-year") { S.ui.hYear = e.target.value; if (S.ui.hMonth && !S.ui.hMonth.startsWith(S.ui.hYear)) S.ui.hMonth = ""; render(); }
  if (t === "paid-month") { S.ui.paidMonth = e.target.value; render(); }
  if (t === "daily-date" && e.target.value) { S.ui.dailyDate = e.target.value; render(); }
  if (t === "debt-mode") syncDebtFields();
  if (t === "photo" && e.target.files[0]) {
    run(async () => {
      const photo = await resizeImage(e.target.files[0]);
      await B.db.update(`users/${S.user.uid}`, { photo });
      await updateMyInfoEverywhere({ photo });
    }, "Photo saved.");
  }
});
 
/* ---------------- start ---------------- */
(async () => {
  try {
    B = await createBackend();
    B.auth.onChange((u) => onAuth(u).catch((e) => { console.error(e); toast(friendly(e), true); }));
  } catch (e) {
    console.error(e);
    $app.innerHTML = `<div class="auth"><div class="card" style="max-width:480px">${logoMark(56)}<h2>PalDuo cannot start</h2><p class="muted">${esc(e.message)}</p><p class="small">Check js/config.js and your internet connection.</p></div></div>`;
  }
})();
})();
 