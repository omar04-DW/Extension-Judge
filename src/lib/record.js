// The criminal record of each extension: what was seen, what changed, what the
// user decided. Pure functions over plain objects, so everything can be tested.
//
// case = { id, facts, firstSeen, present, events[], ruling, reopened }

import { HARMLESS } from "./permissions.js";
import { judge, reachOf } from "./judge.js";

const MAX_EVENTS = 200;
const REACH = { none: 0, some: 1, all: 2 };

export const DECISIONS = { kept: "Gardée", suspended: "Désactivée", expelled: "Désinstallée" };

const added = (before, after) => after.filter((item) => !before.includes(item));

/** Differences between two observations. `serious` ones give or hide power. */
export function compare(before, after) {
  const changes = [];
  const push = (kind, data, serious = false) => changes.push({ kind, ...data, serious });
  if (before.version !== after.version) push("updated", { from: before.version, to: after.version });
  if (before.name !== after.name) push("renamed", { from: before.name, to: after.name }, true);

  const gained = added(before.permissions, after.permissions);
  if (gained.length) push("gained", { items: gained }, gained.some((name) => !HARMLESS.has(name)));
  const lost = added(after.permissions, before.permissions);
  if (lost.length) push("lost", { items: lost });

  const [oldReach, newReach] = [reachOf(before), reachOf(after)];
  if (REACH[newReach] > REACH[oldReach]) push("reach", { from: oldReach, to: newReach }, true);
  else {
    const sites = added(before.hosts, after.hosts);
    if (sites.length && newReach !== "all") push("sites", { items: sites }, true);
    if (REACH[newReach] < REACH[oldReach]) push("reach", { from: oldReach, to: newReach });
  }

  if (before.updateUrl !== after.updateUrl) push("source", { from: before.updateUrl, to: after.updateUrl }, true);
  if (before.installType !== after.installType) push("origin", { from: before.installType, to: after.installType }, after.installType === "sideload");
  if (before.enabled !== after.enabled) push(after.enabled ? "enabled" : "disabled", { reason: after.disabledReason });
  return changes;
}

const withEvents = (record, events) => ({ ...record, events: [...record.events, ...events].slice(-MAX_EVENTS) });

/**
 * Updates every case with a new observation.
 * @returns {{cases: object, alerts: {id: string, kind: "new"|"reopened"}[]}}
 */
export function observe(cases, observed, now, { first = false } = {}) {
  const next = { ...cases };
  const alerts = [];
  for (const facts of observed) {
    const known = next[facts.id];
    if (!known) {
      next[facts.id] = { id: facts.id, facts, firstSeen: now, present: true, events: [{ kind: first ? "seen" : "installed", at: now, to: facts.version }], ruling: null, reopened: null };
      if (!first) alerts.push({ id: facts.id, kind: "new" });
      continue;
    }
    const changes = compare(known.facts, facts);
    const events = changes.map(({ serious, ...change }) => ({ ...change, at: now }));
    if (!known.present) events.unshift({ kind: "returned", at: now, to: facts.version });
    const serious = changes.filter((change) => change.serious);
    const reopen = Boolean(known.ruling) && (serious.length > 0 || (!known.present && known.ruling.decision === "expelled"));
    let record = { ...known, facts, present: true };
    if (events.length) record = withEvents(record, events);
    if (reopen) {
      const reasons = [...(known.reopened?.reasons ?? []), ...(known.present ? [] : ["returned"]), ...serious.map((change) => change.kind)];
      record = { ...record, reopened: { at: known.reopened?.at ?? now, reasons: [...new Set(reasons)] } };
      if (!known.reopened) alerts.push({ id: facts.id, kind: "reopened" });
    }
    next[facts.id] = record;
  }
  const present = new Set(observed.map((facts) => facts.id));
  for (const record of Object.values(next)) {
    if (record.present && !present.has(record.id)) next[record.id] = { ...withEvents(record, [{ kind: "removed", at: now }]), present: false, reopened: null };
  }
  return { cases: next, alerts };
}

/** The user is the judge: this only writes down the ruling. */
export function rule(record, decision, note, now) {
  if (!Object.hasOwn(DECISIONS, decision)) throw new Error("Décision inconnue");
  const text = String(note ?? "").trim().slice(0, 500);
  return {
    ...withEvents(record, [{ kind: "ruled", at: now, decision, note: text }]),
    // The facts are kept to show the portrait from before, if the case is reopened.
    ruling: { decision, note: text, at: now, facts: record.facts },
    reopened: null,
  };
}

/** @returns "reopened", "waiting", "ruled" or "minor" (little power, or none while disabled) */
export function statusOf(record, verdict = judge(record.facts)) {
  if (record.reopened) return "reopened";
  if (record.ruling) return "ruled";
  return record.facts.enabled && verdict.score >= 40 ? "waiting" : "minor";
}

export const needsRuling = (record, verdict) => record.present && ["reopened", "waiting"].includes(statusOf(record, verdict));

const REACH_TEXT = { none: "aucun site", some: "certains sites", all: "tous les sites" };
const ORIGIN_TEXT = { admin: "administrateur", development: "chargement manuel", normal: "boutique", sideload: "un autre programme", other: "inconnue" };

/** A sentence for each event of the record. */
export function describe(event) {
  const list = (items) => items.slice(0, 5).join(", ") + (items.length > 5 ? ` et ${items.length - 5} de plus` : "");
  switch (event.kind) {
    case "seen": return `Première observation, version ${event.to}`;
    case "installed": return `Installée, version ${event.to}`;
    case "returned": return `Réinstallée, version ${event.to}`;
    case "removed": return "Désinstallée";
    case "updated": return `Mise à jour, ${event.from} vers ${event.to}`;
    case "renamed": return `A changé de nom, avant : ${event.from}`;
    case "gained": return `Nouvelles permissions : ${list(event.items)}`;
    case "lost": return `Permissions abandonnées : ${list(event.items)}`;
    case "sites": return `Nouveaux sites : ${list(event.items)}`;
    case "reach": return `Accès aux pages : ${REACH_TEXT[event.from]}, maintenant ${REACH_TEXT[event.to]}`;
    case "source": return "A changé de serveur de mise à jour";
    case "origin": return `Origine modifiée : ${ORIGIN_TEXT[event.to] ?? event.to}`;
    case "enabled": return "Activée";
    case "disabled": return event.reason === "permissions_increase" ? "Bloquée par le navigateur, elle demande plus de permissions" : "Désactivée";
    case "ruled": return `Ta décision : ${DECISIONS[event.decision].toLowerCase()}${event.note ? `, ${event.note}` : ""}`;
    default: return "Événement inconnu";
  }
}

export const REASONS = {
  renamed: "elle a changé de nom",
  gained: "elle a pris de nouvelles permissions",
  sites: "elle a accès à de nouveaux sites",
  reach: "elle a accès à plus de pages",
  source: "elle a changé de serveur de mise à jour",
  origin: "elle a été réinstallée par un autre programme",
  returned: "elle est revenue après avoir été désinstallée",
};
