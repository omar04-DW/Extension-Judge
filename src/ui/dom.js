// Minimal DOM builder. Text always becomes a text node and there is no way to
// pass raw HTML, so the name of an extension can never inject markup here.

const SVG_NS = "http://www.w3.org/2000/svg";

function build(node, props, children) {
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else if (key === "value" || key === "checked") node[key] = value;
    else node.setAttribute(key, value === true ? "" : value);
  }
  node.append(...children.flat(4).filter((child) => child !== null && child !== undefined && child !== false));
  return node;
}

/** h("p", { class: "muted" }, "text", otherNode) */
export const h = (tag, props, ...children) => build(document.createElement(tag), props, children);
export const s = (tag, props, ...children) => build(document.createElementNS(SVG_NS, tag), props, children);

const PATHS = {
  back: "M19 12H5M11 6l-6 6 6 6",
  next: "M5 12h14M13 6l6 6-6 6",
  file: "M14 3H6v18h12V7l-4-4ZM14 3v4h4",
};

export const icon = (name) => s("svg", { class: "icon", viewBox: "0 0 24 24", "aria-hidden": "true" }, s("path", { d: PATHS[name] }));

/** The mark: two lenses under a low hat. */
export const logo = () =>
  s("svg", { class: "logo", viewBox: "0 0 24 24", "aria-hidden": "true" },
    s("path", { class: "logo-hat", d: "M6.5 9 7.6 3.6Q9.6 2 12 3.4 14.4 2 16.4 3.6L17.5 9H22v2.5H2V9Z" }),
    s("circle", { class: "logo-eye", cx: 7.5, cy: 17, r: 3.6 }), s("circle", { class: "logo-eye", cx: 16.5, cy: 17, r: 3.6 }),
    s("circle", { class: "logo-core", cx: 7.5, cy: 17, r: 1.3 }), s("circle", { class: "logo-core", cx: 16.5, cy: 17, r: 1.3 }));

let toastTimer = 0;

export function toast(message) {
  document.querySelector(".toast")?.remove();
  clearTimeout(toastTimer);
  const node = h("div", { class: "toast", role: "status" }, message);
  document.body.append(node);
  toastTimer = setTimeout(() => node.remove(), 5000);
}

export function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  h("a", { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export const plural = (count, one, many = `${one}s`) => `${count} ${count > 1 ? many : one}`;

const LONG = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" });
const PRECISE = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
export const day = (time) => LONG.format(time);
export const moment = (time) => PRECISE.format(time);
