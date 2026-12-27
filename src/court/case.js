// One case: the robot, the evidence, the decision and the record.

import { api, canAct } from "../lib/browser.js";
import { judge } from "../lib/judge.js";
import { DECISIONS, describe, statusOf } from "../lib/record.js";
import { saveRuling } from "../lib/store.js";
import { day, h, icon, moment, toast } from "../ui/dom.js";
import { bust } from "../studio/studio.js";
import { evidenceList, gauge, harmlessNote, reopenedText, traitList } from "../ui/parts.js";

/** Notes being typed survive a refresh of the page. */
const drafts = new Map();

const ORIGIN = { admin: "Imposée par l’administrateur", development: "Chargée à la main", normal: "Installée par toi, depuis une boutique ou un fichier", sideload: "Installée par un autre programme", other: "Inconnue" };

async function decide(record, decision) {
  const { id, facts } = record;
  try {
    // The browser asks for confirmation itself before removing anything.
    if (decision === "expelled") await api.management.uninstall(id, { showConfirmDialog: true });
    else if (canAct && facts.mayDisable && facts.enabled !== (decision === "kept")) await api.management.setEnabled(id, decision === "kept");
  } catch {
    toast(decision === "expelled" ? "Désinstallation annulée, l’affaire reste ouverte" : "Le navigateur a refusé ce changement");
    return;
  }
  await saveRuling(id, decision, drafts.get(id));
  drafts.delete(id);
  toast(`Décision notée au casier : ${DECISIONS[decision].toLowerCase()}`);
}

function decision(record, status) {
  const { facts } = record;
  const button = (kind, label, primary = false) => h("button", { type: "button", class: primary && "primary", id: `rule-${kind}`, onclick: () => decide(record, kind) }, label);
  const acting = canAct && facts.mayDisable;
  const heading = { reopened: "Affaire rouverte", waiting: "Ta décision", minor: "Ta décision", ruled: `${DECISIONS[record.ruling?.decision]} le ${record.ruling ? day(record.ruling.at) : ""}` }[status];
  return h("section", { class: "decision", "aria-label": "Décision" },
    h("h2", null, heading),
    status === "reopened" && h("p", { class: "reopened" }, reopenedText(record).replace("Affaire rouverte : ", "Depuis ta décision, ")),
    status === "ruled" && record.ruling.note && h("p", { class: "soft" }, `Ta note : ${record.ruling.note}`),
    h("label", { for: "note" }, "Pourquoi ?"),
    h("input", { id: "note", type: "text", maxlength: 500, autocomplete: "off", placeholder: "Facultatif, par exemple : utile au travail", value: drafts.get(record.id) ?? "", oninput: ({ target }) => drafts.set(record.id, target.value) }),
    h("div", { class: "actions" },
      facts.enabled ? button("kept", "Garder", true) : button("kept", acting ? "Réactiver" : "Garder", true),
      acting && button("suspended", facts.enabled ? "Désactiver" : "Laisser désactivée"),
      acting && button("expelled", "Désinstaller")),
    !canAct && h("p", { class: "muted" }, "Firefox ne laisse pas une extension en désactiver une autre. Pour le faire, ouvre le menu de Firefox, puis Extensions. Le casier le notera tout seul."),
    canAct && !facts.mayDisable && h("p", { class: "muted" }, "Ton administrateur impose cette extension, tu ne peux pas la retirer d’ici."));
}

function robots(record, verdict) {
  const { id, facts, ruling, reopened } = record;
  const before = reopened && ruling?.facts ? judge(ruling.facts) : null;
  if (!before || JSON.stringify(before.traits) === JSON.stringify(verdict.traits)) {
    return h("div", { class: "drawing", "data-spot": "" }, bust(id, verdict.traits, verdict.score, { key: "case", label: facts.name, orbit: true }).element);
  }
  return h("div", { class: "pair" },
    h("figure", null, bust(id, before.traits, before.score, { key: "before", label: `${facts.name} avant`, orbit: true }).element, h("figcaption", { class: "muted" }, `Le ${day(ruling.at)}, ${before.score} sur 100`)),
    h("figure", { "data-spot": "" }, bust(id, verdict.traits, verdict.score, { key: "after", label: `${facts.name} maintenant`, orbit: true, from: before.traits }).element, h("figcaption", { class: "muted" }, `Maintenant, ${verdict.score} sur 100`)));
}

export function caseView({ state, argument }) {
  const record = Object.hasOwn(state.cases, argument) ? state.cases[argument] : null;
  const back = h("a", { class: "back", href: "#galerie" }, icon("back"), "Galerie");
  if (!record) return [back, h("h1", null, "Dossier introuvable"), h("p", { class: "soft" }, "Cette extension n’a pas de casier ici.")];
  const { facts } = record;
  const verdict = judge(facts);
  const status = statusOf(record, verdict);
  return h("div", { "data-case": record.id }, back,
    h("div", { class: "case" },
      h("div", { class: "side" }, robots(record, verdict), traitList(verdict.traits)),
      h("div", { class: "file" },
        h("div", { class: "title" }, h("h1", null, facts.name), h("p", { class: "verdict" }, verdict.summary), gauge(verdict),
          h("p", { class: "muted" }, `Version ${facts.version}${record.present ? facts.enabled ? "" : " · Désactivée" : " · Désinstallée"}`)),
        record.present && decision(record, status),
        h("section", { "aria-label": "Preuves" }, h("h2", null, "Preuves"), evidenceList(verdict), harmlessNote(verdict),
          h("p", { class: "muted" }, "Les preuves montrent ce qu’elle peut faire, pas ce qu’elle fait. Une extension puissante peut être honnête.")),
        h("section", { "aria-label": "Casier" }, h("h2", null, "Casier"),
          h("ol", { class: "history" }, record.events.toReversed().map((event) => h("li", null, h("time", { class: "muted", datetime: new Date(event.at).toISOString() }, moment(event.at)), h("span", null, describe(event)))))),
        h("section", { "aria-label": "Identité" }, h("h2", null, "Identité"),
          h("dl", { class: "identity" },
            h("div", null, h("dt", null, "Origine"), h("dd", null, ORIGIN[facts.installType] ?? ORIGIN.other)),
            facts.description && h("div", null, h("dt", null, "Se présente comme"), h("dd", null, facts.description)),
            h("div", null, h("dt", null, "Identifiant"), h("dd", null, h("code", null, record.id))),
            facts.hosts.length > 0 && h("div", null, h("dt", null, "Sites déclarés"), h("dd", null, h("code", null, facts.hosts.slice(0, 30).join(", "), facts.hosts.length > 30 ? ` et ${facts.hosts.length - 30} de plus` : ""))))))));
}
