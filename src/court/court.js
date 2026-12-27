// The full page: a small router and the refresh of the current view.

import { inspectAll, load, onChange } from "../lib/store.js";
import { hasMotion, setMotion } from "../studio/studio.js";
import { h, logo } from "../ui/dom.js";
import { leanCards } from "../ui/motion.js";
import { caseView } from "./case.js";
import { examineView } from "./examine.js";
import { galleryView } from "./gallery.js";
import { legendView } from "./legend.js";
import { settingsView } from "./settings.js";

const VIEWS = {
  galerie: { title: "Galerie", render: galleryView },
  examiner: { title: "Examiner un fichier", render: examineView, still: true },
  portraits: { title: "Lire un visage", render: legendView, still: true },
  reglages: { title: "Réglages", render: settingsView },
  dossier: { render: caseView, parent: "galerie" },
};

const main = h("main", { id: "main", tabindex: "-1" });
const nav = h("nav", { "aria-label": "Pages" }, Object.entries(VIEWS).filter(([, view]) => view.title)
  .map(([route, view]) => h("a", { href: `#${route}`, "data-route": route }, view.title)));

function current() {
  const [route, ...rest] = location.hash.slice(1).split("/");
  let argument = "";
  try {
    argument = decodeURIComponent(rest.join("/"));
  } catch {
    // A broken address simply finds nothing.
  }
  return Object.hasOwn(VIEWS, route) ? { route, argument } : { route: "galerie", argument: "" };
}

let shown = "";

async function render(reason) {
  const { route, argument } = current();
  const view = VIEWS[route];
  // Pages that do not depend on stored data are never redrawn under the user.
  if (reason === "data" && view.still) return;
  const state = await load();
  const key = `${route}/${argument}`;
  if (key !== `${current().route}/${current().argument}`) return;
  setMotion(state.settings.motion);
  // Going to another page moves the camera; new data only updates the figures.
  if (shown && key !== shown && hasMotion() && document.startViewTransition) {
    await document.startViewTransition(() => draw(view, route, key, state, argument)).updateCallbackDone;
  } else draw(view, route, key, state, argument);
}

function draw(view, route, key, state, argument) {
  const focused = main.contains(document.activeElement) ? document.activeElement.id : "";
  const nodes = view.render({ state, argument });
  main.replaceChildren(...[nodes].flat().filter(Boolean));
  main.className = `view-${route}${key === shown ? "" : " enter"}`;
  for (const link of nav.children) {
    if (link.dataset.route === (view.parent ?? route)) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  document.title = `${main.querySelector("h1")?.textContent ?? "Galerie"} · Extension Judge`;
  if (key !== shown) {
    if (shown) {
      scrollTo(0, 0);
      main.focus({ preventScroll: true });
    }
    shown = key;
  } else if (focused) {
    document.getElementById(focused)?.focus({ preventScroll: true });
  }
}

document.body.append(h("header", null, h("a", { class: "brand", href: "#galerie" }, logo(), "Extension Judge"), nav), main);
leanCards();
addEventListener("hashchange", () => render("route"));
onChange(() => render("data"));
await inspectAll();
await render("start");
