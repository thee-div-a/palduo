
const moneyFmt = new Intl.NumberFormat(LOCALE, { style: "currency", currency: CURRENCY });
const money = (n) => moneyFmt.format(Number(n) || 0);
// Money with a small currency sign and muted cents, for big numbers.
function moneyHTML(n) {
  const parts = moneyFmt.formatToParts(Number(n) || 0);
  let cur = "", int = "", dec = "", sign = "";
  for (const p of parts) {
    if (p.type === "currency") cur = p.value;
    else if (p.type === "minusSign") sign = "−";
    else if (p.type === "decimal" || p.type === "fraction") dec += p.value;
    else if (p.type === "integer" || p.type === "group") int += p.value;
  }
  return `<span class="money">${sign}<span class="cur">${cur}</span>${int}<span class="dec">${dec}</span></span>`;
}
const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0; };

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- dates (all as local "YYYY-MM-DD" strings) ---------- */
const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const today = () => ymd(new Date());
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);
const addMonths = (s, n) => {
  const d = parse(s); const day = d.getDate();
  d.setDate(1); d.setMonth(d.getMonth() + n);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last)); return ymd(d);
};
// Week starts on Monday.
const weekStart = (s) => { const d = parse(s); const wd = (d.getDay() + 6) % 7; return addDays(s, -wd); };
const monthStart = (s) => s.slice(0, 8) + "01";
const monthEnd = (s) => { const d = parse(monthStart(s)); return ymd(new Date(d.getFullYear(), d.getMonth() + 1, 0)); };

function periodRange(period, anchor) {
  if (period === "day") return { start: anchor, end: anchor };
  if (period === "week") { const s = weekStart(anchor); return { start: s, end: addDays(s, 6) }; }
  return { start: monthStart(anchor), end: monthEnd(anchor) };
}
function shiftPeriod(period, anchor, dir) {
  if (period === "day") return addDays(anchor, dir);
  if (period === "week") return addDays(anchor, 7 * dir);
  return addMonths(monthStart(anchor), dir);
}
function dateList(start, end) {
  const out = []; for (let d = start; d <= end; d = addDays(d, 1)) out.push(d); return out;
}
const fmt = (s, o) => parse(s).toLocaleDateString(LOCALE, o);
const prettyDate = (s) => fmt(s, { weekday: "short", month: "short", day: "numeric" });
const shortDate = (s) => fmt(s, { month: "short", day: "numeric" });
function periodLabel(period, anchor) {
  const { start, end } = periodRange(period, anchor);
  if (period === "day") return anchor === today() ? "Today · " + prettyDate(anchor) : fmt(anchor, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  if (period === "week") return `${shortDate(start)} – ${shortDate(end)}`;
  return fmt(start, { month: "long", year: "numeric" });
}
function relDay(s) {
  const n = daysBetween(today(), s);
  if (n === 0) return "today"; if (n === 1) return "tomorrow"; if (n === -1) return "yesterday";
  return n > 0 ? `in ${n} days` : `${-n} days ago`;
}

/* ---------- debt (loan from savings) ---------- */
// loan: { amount, date, interestMode: "none"|"fixed"|"weekly", rate, dueDate? }
// fixed  : "rate" is a peso amount. It is added one time.
// weekly : "rate" is a percent. At the end of each full week that the debt stays unpaid,
//          the percent is added to the whole amount still owed (compound interest).
//          Weeks count from the due date (or from the borrow date if no due date).
//          A payment lowers the amount owed, so later interest is on the smaller amount.
function loanStatus(loan, repayments) {
  const reps = repayments.slice().sort((a, b) => (a.date + a.createdAt).localeCompare(b.date + b.createdAt));
  const weekly = loan.interestMode === "weekly" && num(loan.rate) > 0;
  const rate = num(loan.rate) / 100;
  const from = loan.dueDate || loan.date;
  let interest = loan.interestMode === "fixed" ? num(loan.rate) : 0;
  let balance = num(num(loan.amount) + interest);
  let paid = 0, k = 1;
  // add the weekly interest for each week end on or before "upTo"
  const grow = (upTo) => {
    if (!weekly) return;
    while (addDays(from, k * 7) <= upTo) {
      const add = num(balance * rate);
      balance = num(balance + add); interest = num(interest + add); k++;
    }
  };
  for (const r of reps) {
    grow(r.date);
    paid = num(paid + num(r.amount));
    balance = num(balance - num(r.amount));
    if (balance <= 0.004) return { paid, interest, total: num(num(loan.amount) + interest), balance: 0, settled: true, settledOn: r.date };
  }
  grow(today());
  const nextIncrease = weekly ? addDays(from, k * 7) : null;
  return { paid, interest, total: num(num(loan.amount) + interest), balance, settled: false, nextIncrease };
}

/* ---------- misc ---------- */
const initials = (name) => (name || "?").trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
function avatar(info, size = 36) {
  const name = info?.name || "?";
  return info?.photo
    ? `<img class="avatar" style="--s:${size}px" src="${esc(info.photo)}" alt="${esc(name)}">`
    : `<span class="avatar" style="--s:${size}px">${esc(initials(name))}</span>`;
}

// Resize an image file to a small square JPEG data URL (fits in Firestore).
function resizeImage(file, size = 192) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas"); c.width = c.height = size;
      const s = Math.min(img.width, img.height);
      c.getContext("2d").drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => reject(new Error("This file is not an image."));
    img.src = URL.createObjectURL(file);
  });
}

const sum = (arr, f = (x) => x) => num(arr.reduce((a, x) => a + num(f(x)), 0));
const groupBy = (arr, f) => arr.reduce((m, x) => ((m[f(x)] ||= []).push(x), m), {});
