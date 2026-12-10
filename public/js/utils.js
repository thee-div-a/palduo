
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

/* ---------- utang (loan from savings) ---------- */
// loan: { amount, date, interestMode: "none"|"fixed"|"weekly", rate, dueDate? }
// fixed  : "rate" is a peso amount. It is added one time.
// weekly : "rate" is a percent of the amount. It is added for each full week it stays unpaid,
//          counted from the due date (or from the borrow date if no due date).
function interestAt(loan, onDate) {
  const rate = num(loan.rate) / 100;
  if (loan.interestMode === "fixed") return num(loan.rate);
  if (loan.interestMode === "weekly") {
    const from = loan.dueDate || loan.date;
    const weeks = Math.max(0, Math.floor(daysBetween(from, onDate) / 7));
    return num(loan.amount * rate * weeks);
  }
  return 0;
}
function loanStatus(loan, repayments) {
  const reps = repayments.slice().sort((a, b) => (a.date + a.createdAt).localeCompare(b.date + b.createdAt));
  let paid = 0;
  for (const r of reps) {
    paid = num(paid + num(r.amount));
    const due = num(loan.amount + interestAt(loan, r.date));
    if (paid >= due) return { paid, interest: interestAt(loan, r.date), total: due, balance: 0, settled: true, settledOn: r.date };
  }
  const interest = interestAt(loan, today());
  const total = num(loan.amount + interest);
  let nextIncrease = null;
  if (loan.interestMode === "weekly" && num(loan.rate) > 0) {
    const from = loan.dueDate || loan.date;
    const weeks = Math.max(0, Math.floor(daysBetween(from, today()) / 7));
    nextIncrease = daysBetween(from, today()) < 0 ? addDays(from, 7) : addDays(from, (weeks + 1) * 7);
  }
  return { paid, interest, total, balance: num(total - paid), settled: false, nextIncrease };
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
