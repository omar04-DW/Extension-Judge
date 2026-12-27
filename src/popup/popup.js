import { inspectAll } from "../lib/store.js";
import { bust, emptyBust, setMotion } from "../studio/studio.js";
import { h, logo, plural } from "../ui/dom.js";
import { caseRoute, courtUrl, gauge, open, reopenedText } from "../ui/parts.js";

const page = (route, label, name) => h("a", { class: name, href: courtUrl(route), target: "_blank", onclick: () => setTimeout(() => window.close(), 100) }, label);

const first = ({ record, verdict, status }) =>
  h("div", { class: "first", "data-hover": "" }, bust(record.id, verdict.traits, verdict.score, { label: record.facts.name, orbit: true }).element,
    h("div", { class: "about" }, h("h2", null, page(caseRoute(record.id), record.facts.name, "whole")), h("p", null, verdict.summary),
      status === "reopened" && h("p", { class: "reopened" }, reopenedText(record)), gauge(verdict)));

const small = ({ record, verdict }, index) =>
  h("li", { "data-hover": "" }, bust(record.id, verdict.traits, verdict.score, { label: record.facts.name, small: true, delay: 0.3 + index * 0.15 }).element,
    h("div", null, h("h2", null, page(caseRoute(record.id), record.facts.name, "whole")), h("p", { class: "muted" }, verdict.summary)));

const { cases, settings } = await inspectAll();
setMotion(settings.motion);
const present = open(cases).filter(({ record }) => record.present);
const waiting = present.filter(({ status }) => status === "reopened" || status === "waiting");
const title = waiting.length ? `${plural(waiting.length, "extension")} à juger` : present.length ? "Aucune affaire en attente" : "Personne à la barre";
const [top, ...others] = waiting.length ? waiting : present.slice(0, 1);

document.body.append(...[
  h("div", { class: "brand" }, logo(), "Extension Judge"),
  h("h1", null, title),
  top ? first(top) : h("div", { class: "nobody" }, emptyBust({ orbit: true }).element, h("p", { class: "soft" }, "Dès que tu ajoutes une extension, son robot apparaît ici.")),
  others.length > 0 && h("ul", { class: "rest" }, others.slice(0, 3).map(small)),
  others.length > 3 && h("p", { class: "muted more" }, `Et ${others.length - 3} de plus dans la galerie`),
  h("div", { class: "actions" }, page("galerie", "Ouvrir la galerie", "button primary"), page("examiner", "Examiner un fichier", "button")),
].filter(Boolean));
