// How to read a face: one line per part, from harmless to powerful.

import { TRAITS } from "../lib/permissions.js";
import { bust } from "../studio/studio.js";
import { h } from "../ui/dom.js";

const EXPLAIN = {
  eyes: "L’accès aux pages. C’est le pouvoir le plus important : une page peut contenir tes messages, ta banque ou un mot de passe.",
  ears: "Le suivi de ta navigation : onglets ouverts, historique, échanges avec les sites.",
  nose: "L’accès à tes affaires : cookies, presse-papiers, favoris, téléchargements, position.",
  mouth: "Le pouvoir de changer ce que tu vois : ajouter du code, bloquer ou réécrire des requêtes.",
  hands: "Le contrôle du navigateur ou du PC : connexion, réglages, autres extensions, programmes installés.",
  hat: "L’origine. Le chapeau baissé cache d’où elle vient : autre programme, mises à jour hors boutique, code brouillé.",
};

const CALM = { eyes: 0, ears: 0, nose: 0, mouth: 0, hands: 0, hat: 0 };

export function legendView() {
  return [
    h("div", { class: "page-head" }, h("div", null, h("h1", null, "Un visage se lit comme une liste de pouvoirs"),
      h("p", { class: "soft" }, "La lumière a un sens : glace pour calme, ambre pour moyen, rouge pour puissant. La forme et la peinture de la tête servent seulement à reconnaître chaque extension."))),
    h("ul", { class: "legend" }, Object.entries(TRAITS).map(([key, { name, levels }]) =>
      h("li", null,
        h("div", null, h("h2", null, name), h("p", { class: "soft" }, EXPLAIN[key])),
        h("ul", null, levels.map((text, level) => h("li", { "data-spot": key, "data-level": level }, bust("robot", { ...CALM, [key]: level }, [8, 45, 85][level], { key: `${key}${level}`, small: true, delay: level * 0.15 }).element, h("p", null, text))))))),
  ];
}
