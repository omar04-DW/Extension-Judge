// Pieces shared by several pages.

import { api } from "../lib/browser.js";
import { judge, LEVEL_NAMES, severityOf } from "../lib/judge.js";
import { TRAITS } from "../lib/permissions.js";
import { REASONS, statusOf } from "../lib/record.js";
import { wake } from "../studio/studio.js";
import { h, plural } from "./dom.js";
import { countTo } from "./motion.js";

export const courtUrl = (route) => `${api.runtime.getURL("court/court.html")}#${route}`;
export const caseRoute = (id) => `dossier/${encodeURIComponent(id)}`;

/** Everything a page needs to know about each case, worst first. */
export function open(cases) {
  return Object.values(cases)
    .map((record) => {
      const verdict = judge(record.facts);
      return { record, verdict, status: statusOf(record, verdict) };
    })
    .sort((a, b) => (b.status === "reopened") - (a.status === "reopened") || b.verdict.score - a.verdict.score || a.record.facts.name.localeCompare(b.record.facts.name, "fr"));
}

export const powerText = ({ level, score }) => `${LEVEL_NAMES[level]}, ${score} sur 100`;

export const reopenedText = (record) => `Affaire rouverte : ${record.reopened.reasons.map((reason) => REASONS[reason]).join(", ")}`;

/** Calm, medium or strong: the same three lights as on the robots. */
export const toneOf = (score) => (score >= 70 ? "strong" : score >= 40 ? "medium" : "calm");

/** The score, counting up. */
export function gauge(verdict) {
  const figure = h("span", { class: "figure", role: "img" });
  countTo(figure, verdict.score);
  return h("p", { class: "gauge", "data-tone": toneOf(verdict.score) }, figure, h("span", null, h("span", { class: "muted" }, "sur 100"), h("span", null, LEVEL_NAMES[verdict.level])));
}

const SEVERITY = { heavy: "Preuve lourde", medium: "Preuve moyenne", light: "Preuve légère" };

/** Pointing at a line of evidence brings the camera closer to that part. */
function pointAt(root, trait) {
  for (const node of root.querySelectorAll("[data-spot]")) {
    node.dataset.spot = trait;
  }
  wake();
}

const pointer = (trait) => ({
  onmouseenter: ({ currentTarget }) => pointAt(currentTarget.closest("[data-case]"), trait),
  onmouseleave: ({ currentTarget }) => pointAt(currentTarget.closest("[data-case]"), ""),
});

export function evidenceList(verdict) {
  const heavy = verdict.evidence.filter((item) => item.weight > 0);
  if (!heavy.length) return h("p", { class: "soft" }, "Aucune preuve retenue. Elle ne demande rien de sensible.");
  return h("ol", { class: "evidence" }, heavy.map((item) => {
    const severity = severityOf(item.weight);
    return h("li", { class: severity, "data-of": item.trait, ...pointer(item.trait) },
      h("span", { class: "weight", role: "img", "aria-label": SEVERITY[severity], title: SEVERITY[severity] }, h("i"), h("i"), h("i")),
      h("div", null, h("h3", null, item.title), h("p", { class: "soft" }, item.why), h("code", { class: "muted" }, item.raw)));
  }));
}

export function traitList(traits) {
  return h("dl", { class: "traits" }, Object.entries(TRAITS).map(([key, { name, levels }]) =>
    h("div", { "data-level": traits[key], ...pointer(key) }, h("dt", null, name), h("dd", null, levels[traits[key]]))));
}

export function harmlessNote(verdict) {
  const asleep = verdict.evidence.filter((item) => item.weight === 0).map((item) => item.raw);
  const names = [...verdict.harmless, ...asleep];
  return names.length ? h("p", { class: "muted" }, `${plural(names.length, "permission")} sans danger ici : `, h("code", null, names.join(", "))) : null;
}
