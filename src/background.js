// Background worker: watches for changes, updates the badge, warns the user.

import { api } from "./lib/browser.js";
import { judge } from "./lib/judge.js";
import { needsRuling, REASONS } from "./lib/record.js";
import { inspectAll, load, onChange } from "./lib/store.js";

const ALARM = "round";

async function updateBadge(cases) {
  const count = Object.values(cases).filter((record) => needsRuling(record)).length;
  await api.action.setBadgeBackgroundColor({ color: "#d8301f" });
  await api.action.setBadgeTextColor?.({ color: "#ffffff" });
  await api.action.setBadgeText({ text: count ? String(count) : "" });
}

async function warn({ id, kind }, cases) {
  const record = cases[id];
  const { score, summary } = judge(record.facts);
  if (kind === "new" && score < 40) return;
  await api.notifications.create(`case:${id}`, {
    type: "basic",
    iconUrl: api.runtime.getURL("icons/128.png"),
    title: kind === "new" ? `Nouvelle venue : ${record.facts.name}` : `Affaire rouverte : ${record.facts.name}`,
    message: kind === "new" ? summary : `Depuis ta décision, ${record.reopened.reasons.map((reason) => REASONS[reason]).join(", ")}.`,
  });
}

let running = null;

/** Events often come in bursts during an update: one round answers them all. */
function round() {
  running ??= (async () => {
    await new Promise((done) => setTimeout(done, 300));
    running = null;
    const { cases, alerts, settings } = await inspectAll();
    await updateBadge(cases);
    if (settings.notify) for (const alert of alerts) await warn(alert, cases);
  })();
  return running;
}

async function start() {
  await api.alarms.create(ALARM, { delayInMinutes: 1, periodInMinutes: 60 });
  await round();
}

api.runtime.onInstalled.addListener(start);
api.runtime.onStartup.addListener(start);
api.alarms.onAlarm.addListener(({ name }) => {
  if (name === ALARM) round();
});
for (const event of ["onInstalled", "onUninstalled", "onEnabled", "onDisabled"]) api.management[event].addListener(() => round());
onChange(async () => updateBadge((await load()).cases));
api.notifications.onClicked.addListener((id) => {
  if (!id.startsWith("case:")) return;
  api.notifications.clear(id);
  api.tabs.create({ url: `${api.runtime.getURL("court/court.html")}#dossier/${encodeURIComponent(id.slice(5))}` });
});
