// Judge an extension file before installing it. The file stays on the computer.

import { examine } from "../lib/examine.js";
import { judge } from "../lib/judge.js";
import { h, icon, plural } from "../ui/dom.js";
import { bust, emptyBust, hasMotion } from "../studio/studio.js";
import { evidenceList, gauge, harmlessNote, traitList } from "../ui/parts.js";

function signatureText({ signature, mozillaSeal }) {
  if (mozillaSeal) return "Présente, au format Mozilla. Firefox la vérifie à l’installation, pas Extension Judge";
  if (!signature) return "Aucune, il est impossible de savoir si le fichier a été modifié";
  return signature.valid ? "Valide, le fichier n’a pas été modifié depuis sa signature" : "Invalide";
}

function report(result, installed) {
  const { facts } = result;
  const verdict = judge(facts, result.evidence);
  const row = (name, value) => h("div", null, h("dt", null, name), h("dd", null, value));
  return h("div", { class: "case", "data-case": "file" },
    h("div", { class: "side" }, h("div", { class: "drawing", "data-spot": "" }, bust(facts.id || facts.name, verdict.traits, verdict.score, { key: "file", label: facts.name, orbit: true }).element), traitList(verdict.traits)),
    h("div", { class: "file" },
      h("div", { class: "title" }, h("h2", { class: "name", tabindex: "-1" }, facts.name), h("p", { class: "verdict" }, verdict.summary), gauge(verdict),
        h("p", { class: "muted" }, `Version ${facts.version}`)),
      h("section", { "aria-label": "Preuves" }, h("h2", null, "Preuves"), evidenceList(verdict), harmlessNote(verdict),
        h("p", { class: "muted" }, "Ces indices viennent d’une lecture du code, sans l’exécuter. Ils aident à décider, ils ne prouvent pas une intention.")),
      h("section", { "aria-label": "Fichier" }, h("h2", null, "Fichier"),
        h("dl", { class: "identity" },
          row("Signature", signatureText(result)),
          facts.id && row("Identifiant", h("code", null, facts.id)),
          installed && row("Déjà installée", `Version ${installed.facts.version}`),
          row("Code lu", plural(result.fileCount, "fichier")),
          result.optional.length > 0 && row("Peut demander plus tard", h("code", null, result.optional.join(", "))),
          row("Adresses citées dans le code", result.addresses.length
            ? h("code", null, result.addresses.slice(0, 40).join(", "), result.addresses.length > 40 ? ` et ${result.addresses.length - 40} de plus` : "")
            : "Aucune")))));
}

export function examineView({ state }) {
  const output = h("div", { class: "output", "aria-live": "polite" });
  const input = h("input", { type: "file", id: "file", accept: ".crx,.xpi,.zip" });
  let turn = 0;
  const read = async (file) => {
    if (!file) return;
    const mine = ++turn;
    output.replaceChildren(h("p", { class: "soft" }, `Lecture de ${file.name}`));
    let node;
    try {
      const result = await examine(file);
      node = report(result, Object.hasOwn(state.cases, result.facts.id) ? state.cases[result.facts.id] : null);
    } catch (error) {
      node = h("p", { class: "error", role: "alert" }, error.message);
    }
    // A slower, older file must not replace the newest one.
    if (mine !== turn) return;
    output.replaceChildren(node);
    output.scrollIntoView({ behavior: hasMotion() ? "smooth" : "auto" });
  };
  input.addEventListener("change", () => {
    read(input.files[0]);
    input.value = "";
  });
  // The pedestal waits for someone: its ring fills while a file is held above it.
  const place = emptyBust({ orbit: true });
  const over = (yes) => {
    zone.classList.toggle("over", yes);
    place.show(yes ? 100 : 0);
  };
  const zone = h("label", { class: "drop", for: "file",
    onmouseenter: () => place.show(100),
    onmouseleave: () => place.show(0),
    ondragover: (event) => { event.preventDefault(); over(true); },
    ondragleave: () => over(false),
    ondrop: (event) => { event.preventDefault(); over(false); read(event.dataTransfer.files[0]); },
  }, input, place.element, h("span", { class: "invite" }, icon("file"), h("span", null, h("strong", null, "Choisir un fichier"), " ou le déposer ici"), h("span", { class: "muted" }, ".crx, .xpi ou .zip")));
  return [
    h("div", { class: "page-head" }, h("div", null, h("h1", null, "Interroger une extension avant de la laisser entrer"),
      h("p", { class: "soft" }, "Son code est lu sur ton ordinateur, jamais exécuté ni envoyé"))),
    zone, output,
  ];
}
