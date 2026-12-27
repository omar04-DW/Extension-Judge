// Turns raw facts about an extension into evidence, a score and a portrait.
// Pure functions. The score measures what an extension could do, never what
// it does or what its author wants.

import { HARMLESS, PERMISSIONS } from "./permissions.js";

const STORES = [
  /^https:\/\/clients2\.google(?:usercontent)?\.com\/service\/update2\/crx/,
  /^https:\/\/edge\.microsoft\.com\/extensionwebstorebase\//,
  /^https:\/\/extension-updates\.opera\.com\//,
  /^https:\/\/(?:versioncheck(?:-bg)?\.)?addons\.mozilla\.org\//,
];

/** "https://*.com/*" covers every .com site, so it counts as every site. */
export function coversEverything(pattern) {
  if (pattern === "<all_urls>") return true;
  const host = /^(?:\*|https?|wss?):\/\/([^/]*)/.exec(pattern)?.[1];
  if (!host) return false;
  const name = host.replace(/:(?:\d+|\*)$/, "");
  return name === "*" || /^\*\.[a-z-]+$/i.test(name);
}

/** Only real sites: browsers also list their own internal addresses here. */
export const siteOf = (pattern) => /^(?:\*|https?|wss?|ftp|file):\/\/([^/]*)/.exec(pattern)?.[1] ?? "";

export const isSite = (pattern) => pattern === "<all_urls>" || /^(?:\*|https?|wss?|ftp|file):\/\//.test(pattern);

export function reachOf(facts) {
  const sites = facts.hosts.filter(isSite);
  if (facts.hiddenReach === "all" || sites.some(coversEverything)) return "all";
  return sites.length || facts.hiddenReach === "some" ? "some" : "none";
}

function siteEvidence(facts, reach) {
  if (reach === "none") return [];
  const hidden = facts.hiddenReach === "all" || (facts.hiddenReach === "some" && !facts.hosts.some(isSite));
  const note = hidden ? " Cet accès n’apparaît pas dans la liste des permissions : il a été retrouvé grâce à l’avertissement du navigateur." : "";
  if (reach === "all") {
    return [{
      id: "sites-all", trait: "eyes", weight: 0.55, title: "Lire et modifier toutes tes pages",
      why: `Banque, e-mails, réseaux sociaux : elle peut voir ce que tu vois et ce que tu tapes.${note}`,
      raw: hidden ? "accès caché" : facts.hosts.filter(coversEverything).join(", "),
    }];
  }
  const names = [...new Set(facts.hosts.filter(isSite).map(siteOf).filter(Boolean))];
  return [{
    id: "sites-some", trait: "eyes", weight: Math.min(0.3, 0.1 + 0.02 * names.length),
    title: names.length > 1 ? `Lire et modifier ${names.length} sites` : "Lire et modifier un site précis",
    why: `Elle n’a accès qu’aux sites indiqués, pas aux autres.${note}`,
    raw: names.slice(0, 6).join(", ") + (names.length > 6 ? ` et ${names.length - 6} de plus` : "") || facts.hiddenWarnings.join(", "),
  }];
}

function permissionEvidence(facts, reach) {
  return facts.permissions.filter((name) => !HARMLESS.has(name)).map((name) => {
    const known = PERMISSIONS[name];
    if (!known) {
      return { id: name, trait: "hands", weight: 0.05, title: "Permission peu connue", why: "Extension Judge ne connaît pas cette permission. Cherche son nom dans la documentation du navigateur.", raw: name };
    }
    const { scoped, ...rest } = known;
    if (!scoped || reach === "all") return { id: name, ...rest, raw: name };
    if (reach === "some") return { id: name, ...rest, weight: rest.weight / 3, why: `${rest.why} Ici, seulement sur les sites autorisés.`, raw: name };
    return { id: name, ...rest, weight: 0, why: "Sans effet pour l’instant : elle n’a accès à aucun site.", raw: name };
  });
}

function combinedEvidence(facts, reach) {
  const has = (name) => facts.permissions.includes(name);
  const found = [];
  if (reach === "all" && has("cookies")) {
    found.push({ id: "combo-session", trait: "nose", weight: 0.3, title: "Pourrait entrer dans tes comptes", why: "Toutes les pages et tous les cookies : ensemble, ces deux pouvoirs suffisent pour copier une session ouverte.", raw: "tous les sites + cookies" });
  }
  if (reach === "all" && has("nativeMessaging")) {
    found.push({ id: "combo-native", trait: "hands", weight: 0.15, title: "Peut faire sortir ce qu’elle lit", why: "Ce qu’elle voit dans tes pages peut être transmis à un programme de ton PC. C’est courant pour un gestionnaire de mots de passe.", raw: "tous les sites + nativeMessaging" });
  }
  if (reach === "all" && has("management")) {
    found.push({ id: "combo-disarm", trait: "hands", weight: 0.15, title: "Peut désarmer tes protections", why: "Elle lit toutes tes pages et peut désactiver un bloqueur ou un antivirus.", raw: "tous les sites + management" });
  }
  return found;
}

function originEvidence(facts) {
  const found = [];
  if (facts.installType === "sideload") {
    found.push({ id: "sideload", trait: "hat", weight: 0.35, title: "Installée par un autre programme", why: "Tu ne l’as pas ajoutée depuis la boutique. Un logiciel l’a posée dans ton navigateur.", raw: "installType : sideload" });
  } else if (facts.installType === "development") {
    found.push({ id: "development", trait: "hat", weight: 0.15, title: "Chargée à la main", why: "Elle n’est passée par aucune boutique, donc par aucun contrôle. C’est normal si c’est toi qui l’as ajoutée.", raw: "installType : development" });
  } else if (facts.installType === "file") {
    found.push({ id: "file", trait: "hat", weight: 0.05, title: "Reçue sous forme de fichier", why: "Rien ne dit d’où vient ce fichier. Une signature valide prouve qu’il n’a pas changé, pas que son auteur est honnête.", raw: "fichier local" });
  }
  if (facts.updateUrl && !STORES.some((store) => store.test(facts.updateUrl))) {
    found.push({ id: "update-url", trait: "hat", weight: 0.35, title: "Mises à jour hors boutique", why: "Son code peut changer sans contrôle, depuis un serveur choisi par son auteur.", raw: facts.updateUrl });
  }
  for (const text of facts.otherWarnings) {
    found.push({ id: `warning-${text}`, trait: "hands", weight: 0.1, title: "Autre pouvoir annoncé par le navigateur", why: `Le navigateur prévient : «\u00a0${text}\u00a0».`, raw: "avertissement d’installation" });
  }
  return found;
}

/** Independent powers add up without ever passing 1. */
const combine = (items) => 1 - items.reduce((left, item) => left * (1 - item.weight), 1);

const LEVELS = [
  [70, "extreme"],
  [40, "high"],
  [15, "medium"],
  [0, "low"],
];

export const LEVEL_NAMES = { extreme: "Pouvoir très élevé", high: "Pouvoir élevé", medium: "Pouvoir modéré", low: "Pouvoir faible" };

const levelOf = (score) => LEVELS.find(([from]) => score >= from)[1];

function traitsOf(evidence, reach) {
  const traits = { eyes: { none: 0, some: 1, all: 2 }[reach] };
  for (const name of ["ears", "nose", "mouth", "hands", "hat"]) {
    const power = combine(evidence.filter((item) => item.trait === name));
    traits[name] = power >= 0.3 ? 2 : power >= 0.04 ? 1 : 0;
  }
  return traits;
}

/** One sentence: the most telling power, in words anybody understands. */
function summaryOf(facts, reach, evidence) {
  const has = (id) => evidence.some((item) => item.id === id && item.weight > 0);
  if (has("combo-session")) return "Peut lire toutes tes pages et copier tes connexions ouvertes";
  if (has("debugger")) return "Peut prendre le contrôle complet de tes onglets";
  if (reach === "all" && has("proxy")) return "Peut lire toutes tes pages et détourner ta connexion";
  if (reach === "all") return facts.hiddenReach === "all" ? "Peut lire toutes tes pages, sans l’afficher dans ses permissions" : "Peut lire et modifier toutes tes pages";
  if (has("proxy") || has("vpnProvider")) return "Peut faire passer ta connexion par son serveur";
  if (has("history")) return "Peut lire tout ton historique";
  const [first] = evidence.filter((item) => item.weight >= 0.04 && PERMISSIONS[item.id]);
  if (reach === "some") return "N’a accès qu’à certains sites";
  if (first) return `Peut ${first.title[0].toLowerCase()}${first.title.slice(1)}`;
  return "N’a presque aucun pouvoir";
}

/**
 * @param facts see lib/browser.js
 * @param extra evidence found elsewhere, for example in the code of a file
 */
export function judge(facts, extra = []) {
  const reach = reachOf(facts);
  const evidence = [...siteEvidence(facts, reach), ...permissionEvidence(facts, reach), ...combinedEvidence(facts, reach), ...originEvidence(facts), ...extra]
    .sort((a, b) => b.weight - a.weight);
  const score = Math.round(combine(evidence) * 100);
  return {
    score,
    level: levelOf(score),
    reach,
    evidence,
    traits: traitsOf(evidence, reach),
    harmless: facts.permissions.filter((name) => HARMLESS.has(name)),
    summary: summaryOf(facts, reach, evidence),
  };
}

export const severityOf = (weight) => (weight >= 0.3 ? "heavy" : weight >= 0.1 ? "medium" : "light");
