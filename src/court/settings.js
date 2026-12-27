import { inspectAll, removeAll, updateSettings } from "../lib/store.js";
import { download, h, toast } from "../ui/dom.js";

function eraseButton() {
  let armed = false;
  const button = h("button", { type: "button", id: "erase", onclick: async () => {
    if (!armed) {
      armed = true;
      button.textContent = "Confirmer, tout effacer";
      return;
    }
    await removeAll();
    // The extensions are still here, so a new record starts right away.
    await inspectAll();
    toast("Casiers effacés, la surveillance repart de zéro");
  }, onblur: () => {
    armed = false;
    button.textContent = "Tout effacer";
  } }, "Tout effacer");
  return button;
}

function saveFile(state) {
  const date = new Date().toISOString().slice(0, 10);
  download(`casiers-${date}.json`, `${JSON.stringify({ format: "extension-judge", version: 1, exportedAt: new Date().toISOString(), cases: state.cases }, null, 2)}\n`, "application/json");
}

export function settingsView({ state }) {
  const row = (title, text, control) => h("div", { class: "setting" }, h("div", null, h("h3", null, title), h("p", { class: "soft" }, text)), control);
  return [
    h("div", { class: "page-head" }, h("h1", null, "Réglages")),
    h("div", { class: "settings" },
      row(h("label", { for: "notify" }, "Me prévenir"), "Quand une extension puissante arrive, ou quand une extension déjà jugée prend plus de pouvoir.",
        h("input", { type: "checkbox", id: "notify", checked: state.settings.notify, onchange: ({ target }) => updateSettings({ notify: target.checked }) })),
      row(h("label", { for: "motion" }, "Animer les robots"), "À couper sur un ordinateur lent ou pour économiser la batterie. Si ton système demande moins d’animations, elles sont déjà coupées.",
        h("input", { type: "checkbox", id: "motion", checked: state.settings.motion, onchange: ({ target }) => updateSettings({ motion: target.checked }) })),
      row("Exporter les casiers", "Un fichier JSON avec chaque extension, ses changements et tes décisions.",
        h("button", { type: "button", id: "export", onclick: () => saveFile(state) }, "Exporter")),
      row("Effacer les casiers", "Supprime l’historique et tes décisions. Tes extensions ne sont pas touchées.", eraseButton())),
    h("p", { class: "muted" }, "Tout reste dans ce navigateur. Extension Judge n’a aucun accès à Internet ni à tes pages."),
  ];
}
