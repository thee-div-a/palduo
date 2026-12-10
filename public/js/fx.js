// PalDuo visual effects: border glow that follows the pointer, and a glowing cursor.
// Mouse only. Touch screens and "reduce motion" keep the normal cursor.
(() => {
  // 1. Border glow: tell the card under the pointer where the pointer is.
  let lastCard = null;
  document.addEventListener("pointermove", (e) => {
    const card = e.target.closest?.(".bento > .card");
    if (lastCard && lastCard !== card) lastCard = null;
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty("--mx", `${e.clientX - r.left}px`);
    card.style.setProperty("--my", `${e.clientY - r.top}px`);
    lastCard = card;
  }, { passive: true });

  // Parallax: the landing coin moves a little with the pointer.
  document.addEventListener("pointermove", (e) => {
    const auth = document.querySelector(".auth");
    if (!auth) return;
    auth.style.setProperty("--px", (e.clientX / innerWidth - 0.5).toFixed(3));
    auth.style.setProperty("--py", (e.clientY / innerHeight - 0.5).toFixed(3));
  }, { passive: true });

  // 2. Glowing cursor
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (!fine.matches) return;
  const root = document.documentElement;
  const dot = document.createElement("div"); dot.className = "cur-dot";
  const halo = document.createElement("div"); halo.className = "cur-halo";
  document.body.append(halo, dot);
  let x = -100, y = -100, hx = -100, hy = -100, running = false;
  const TEXT = "input:not([type=date]):not([type=checkbox]):not([type=file]):not([type=range]), textarea, [contenteditable=true]";
  const LINK = "a, button, label, select, [data-action], input[type=date], input[type=checkbox], .ledger-card";
  function loop() {
    hx += (x - hx) * (calm.matches ? 1 : 0.2);
    hy += (y - hy) * (calm.matches ? 1 : 0.2);
    dot.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    halo.style.transform = `translate3d(${hx}px, ${hy}px, 0)`;
    if (Math.abs(x - hx) > 0.1 || Math.abs(y - hy) > 0.1) requestAnimationFrame(loop); else running = false;
  }
  document.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") { root.classList.remove("has-cursor"); return; }
    x = e.clientX; y = e.clientY;
    root.classList.add("has-cursor");
    root.classList.toggle("cur-text", !!e.target.closest?.(TEXT));
    root.classList.toggle("cur-link", !e.target.closest?.(TEXT) && !!e.target.closest?.(LINK));
    if (!running) { running = true; requestAnimationFrame(loop); }
  }, { passive: true });
  document.addEventListener("pointerdown", () => root.classList.add("cur-down"));
  document.addEventListener("pointerup", () => root.classList.remove("cur-down"));
  document.documentElement.addEventListener("mouseleave", () => root.classList.remove("has-cursor"));
  window.addEventListener("blur", () => root.classList.remove("has-cursor"));
})();
