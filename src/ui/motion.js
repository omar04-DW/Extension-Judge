// Small movements of the page itself: cards lean toward the pointer, figures count up.

import { hasMotion } from "../studio/studio.js";

let leaning = null;

const rest = () => {
  leaning?.style.removeProperty("--lean-x");
  leaning?.style.removeProperty("--lean-y");
  leaning = null;
};

export function leanCards() {
  addEventListener("pointermove", (event) => {
    const card = hasMotion() && event.pointerType !== "touch" ? event.target.closest?.(".lean") : null;
    if (card !== leaning) rest();
    if (!card) return;
    leaning = card;
    const box = card.getBoundingClientRect();
    card.style.setProperty("--lean-y", `${(((event.clientX - box.left) / box.width - 0.5) * 12).toFixed(2)}deg`);
    card.style.setProperty("--lean-x", `${((0.5 - (event.clientY - box.top) / box.height) * 10).toFixed(2)}deg`);
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", rest);
}

const shown = new WeakMap();

/** The real value is written at once for screen readers and tests, then animated by hand. */
export function countTo(node, value) {
  const from = shown.get(node) ?? 0;
  shown.set(node, value);
  node.setAttribute("aria-label", String(value));
  if (!hasMotion()) {
    node.textContent = String(value);
    return;
  }
  const start = performance.now();
  const step = (now) => {
    if (shown.get(node) !== value) return;
    const t = Math.min(1, (now - start) / 900);
    node.textContent = String(Math.round(from + (value - from) * (1 - (1 - t) ** 3)));
    if (t < 1) requestAnimationFrame(step);
  };
  node.textContent = String(from);
  requestAnimationFrame(step);
}
