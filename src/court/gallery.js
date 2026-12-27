// The courtroom: the accused stand on a round floor, the worst one in the light.

import { DECISIONS } from "../lib/record.js";
import { bust, emptyBust, tribunal } from "../studio/studio.js";
import { day, h, icon, plural } from "../ui/dom.js";
import { caseRoute, gauge, open, powerText, reopenedText, toneOf } from "../ui/parts.js";

let query = "";
/** The robot in the light stays there when the page is redrawn. */
let chosen = "";

const plain = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const link = (record) => h("a", { href: `#${caseRoute(record.id)}`, id: `case-${record.id}` }, record.facts.name);

function stage(items, title, since, judging) {
  let index = Math.max(0, items.findIndex(({ record }) => record.id === chosen));
  const about = h("div", { class: "about" });
  const names = h("ul", { class: "bench" }, judging && items.map(({ record, verdict, status }, place) =>
    h("li", { class: "accused", "data-name": plain(record.facts.name), "data-tone": toneOf(verdict.score), onmouseenter: () => aim(place), onmouseleave: () => clearTimeout(aiming), onfocusin: () => focus(place) },
      h("h3", null, link(record)),
      h("p", { class: "muted" }, status === "reopened" ? "Affaire rouverte" : powerText(verdict)),
      h("i", { class: "bar", "aria-hidden": "true" }))));
  [...names.children].forEach((node, place) => node.style.setProperty("--score", items[place].verdict.score / 100));

  const floor = tribunal(items.map(({ record, verdict }) => ({ id: record.id, traits: verdict.traits, score: verdict.score })), {
    onfocus: (next) => { index = next; tell(); },
    onopen: ({ id }) => { location.hash = caseRoute(id); },
  });

  function tell() {
    const { record, verdict, status } = items[index];
    chosen = record.id;
    about.replaceChildren(...[
      h("h2", null, record.facts.name),
      h("p", null, verdict.summary),
      status === "reopened" && h("p", { class: "reopened" }, reopenedText(record)),
      gauge(verdict),
    ].filter(Boolean));
    [...names.children].forEach((node, place) => node.classList.toggle("lit", place === index));
    where.textContent = `${index + 1} sur ${items.length}`;
    openCase.href = `#${caseRoute(record.id)}`;
    [previous.disabled, next.disabled] = [index === 0, index === items.length - 1];
  }

  function focus(place) {
    if (place === index) return;
    index = place;
    floor?.focus(place);
    tell();
  }

  // Crossing the names on the way to a button must not turn the whole room.
  let aiming = 0;
  function aim(place) {
    clearTimeout(aiming);
    aiming = setTimeout(focus, 140, place);
  }

  const where = h("span", { class: "muted" });
  const openCase = h("a", { class: "button primary" }, "Ouvrir le dossier");
  const previous = h("button", { type: "button", class: "round", "aria-label": "Extension précédente", onclick: () => focus(index - 1) }, icon("back"));
  const next = h("button", { type: "button", class: "round", "aria-label": "Extension suivante", onclick: () => focus(index + 1) }, icon("next"));
  const node = h("section", { class: `stage${floor ? "" : " flat"}`, "aria-label": judging ? "À juger" : "Extensions installées" },
    floor?.element,
    h("div", { class: "desk" },
      h("div", null, h("h1", null, title), h("p", { class: "soft" }, since)),
      about,
      h("div", { class: "actions" }, openCase, items.length > 1 && [previous, next, where])),
    judging && names);
  tell();
  if (index) floor?.focus(index);
  return { node, focus };
}

function known({ record, verdict, status }) {
  let note = powerText(verdict);
  if (!record.present) note = `Partie le ${day(record.events.findLast((event) => event.kind === "removed")?.at ?? record.firstSeen)}`;
  else if (status === "ruled") note = `${DECISIONS[record.ruling.decision]} le ${day(record.ruling.at)}`;
  else if (!record.facts.enabled) note = "Désactivée";
  return h("li", { class: "known lean", "data-hover": "", "data-name": plain(record.facts.name) },
    bust(record.id, verdict.traits, verdict.score, { key: "card", label: record.facts.name, small: true }).element,
    h("h3", null, link(record)), h("p", { class: "muted" }, note));
}

function section(title, items, name = "crowd") {
  if (!items.length) return null;
  return h("section", { "aria-label": title }, h("h2", null, title), h("ul", { class: name }, items.map(known)));
}

function filter(root, focus) {
  let found = 0;
  let first = -1;
  for (const item of root.querySelectorAll("[data-name]")) {
    item.hidden = !item.dataset.name.includes(plain(query));
    if (!item.hidden) found++;
  }
  root.querySelectorAll(".accused").forEach((item, place) => { if (first < 0 && !item.hidden) first = place; });
  if (query && first >= 0) focus(first);
  for (const group of root.querySelectorAll("section:not(.stage)")) group.hidden = !group.querySelector("li:not([hidden])");
  root.querySelector(".nothing").hidden = found > 0;
}

export function galleryView({ state }) {
  const all = open(state.cases);
  const present = all.filter(({ record }) => record.present);
  const waiting = present.filter(({ status }) => status === "reopened" || status === "waiting");
  if (!present.length && !all.length) {
    return h("div", { class: "empty" }, emptyBust({ orbit: true }).element, h("h1", null, "Personne à la barre"),
      h("p", { class: "soft" }, "Tu n’as aucune autre extension. Dès que tu en ajoutes une, son robot apparaît ici."),
      h("a", { class: "button", href: "#examiner" }, "Examiner un fichier"));
  }
  const title = waiting.length ? `${plural(waiting.length, "extension")} ${waiting.length > 1 ? "attendent" : "attend"} ta décision` : "Aucune affaire en attente";
  const since = `${plural(present.length, "extension")} sous surveillance depuis le ${day(state.since)}`;
  const cast = waiting.length ? waiting : present;
  const scene = cast.length ? stage(cast, title, since, waiting.length > 0) : { node: h("div", { class: "page-head" }, h("h1", null, title)), focus: () => {} };
  const search = h("input", { type: "search", id: "search", placeholder: "Chercher un nom", "aria-label": "Chercher un nom", value: query });
  const root = h("div", null,
    scene.node,
    all.length > 5 && h("div", { class: "tools" }, search),
    section("Déjà jugées", present.filter(({ status }) => status === "ruled")),
    section("Sans histoire", present.filter(({ status }) => status === "minor")),
    section("Parties", all.filter(({ record }) => !record.present), "crowd gone"),
    h("p", { class: "nothing soft", hidden: true }, "Aucune extension ne porte ce nom"));
  search.addEventListener("input", () => {
    query = search.value;
    filter(root, scene.focus);
  });
  if (all.length <= 5) query = "";
  if (query) filter(root, scene.focus);
  return root;
}
