// PalDuo visual effects: border glow that follows the pointer, and a glowing cursor.
// Mouse only. Touch screens and "reduce motion" keep the normal cursor.
(() => {
  // 1. Border glow and landing parallax. One update per frame (requestAnimationFrame), not per mouse event.
  let pe = null, queued = false;
  function paint() {
    queued = false; const e = pe; if (!e) return;
    const card = e.target.closest?.(".bento > .card");
    if (card) {
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - r.left}px`);
      card.style.setProperty("--my", `${e.clientY - r.top}px`);
    }
    const auth = e.target.closest?.(".auth");
    if (auth) {
      auth.style.setProperty("--px", (e.clientX / innerWidth - 0.5).toFixed(3));
      auth.style.setProperty("--py", (e.clientY / innerHeight - 0.5).toFixed(3));
    }
  }
  document.addEventListener("pointermove", (e) => { pe = e; if (!queued) { queued = true; requestAnimationFrame(paint); } }, { passive: true });

  // 2. Glowing cursor
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (!fine.matches) return;
  const root = document.documentElement;
  const dot = document.createElement("div"); dot.className = "cur-dot";
  const halo = document.createElement("div"); halo.className = "cur-halo";
  document.body.append(halo, dot);
  let x = -100, y = -100, hx = -100, hy = -100, running = false, lastT = null;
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
    if (e.pointerType !== "mouse") { root.classList.remove("has-cursor"); lastT = null; return; }
    x = e.clientX; y = e.clientY;
    if (e.target !== lastT) { // the classes change only when the pointer goes onto a new element
      lastT = e.target; const t = !!e.target.closest?.(TEXT);
      root.classList.add("has-cursor"); root.classList.toggle("cur-text", t); root.classList.toggle("cur-link", !t && !!e.target.closest?.(LINK));
    }
    if (!running) { running = true; requestAnimationFrame(loop); }
  }, { passive: true });
  document.addEventListener("pointerdown", () => root.classList.add("cur-down"));
  document.addEventListener("pointerup", () => root.classList.remove("cur-down"));
  document.documentElement.addEventListener("mouseleave", () => { root.classList.remove("has-cursor"); lastT = null; });
  window.addEventListener("blur", () => { root.classList.remove("has-cursor"); lastT = null; });
})();
