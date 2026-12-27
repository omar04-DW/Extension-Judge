// Storage. Every change goes through one lock, shared by the popup, the page and
// the background worker, so two of them can never overwrite each other.

import { api, scan } from "./browser.js";
import { observe, rule } from "./record.js";

const DEFAULTS = { cases: {}, settings: { notify: true, motion: true }, since: 0, alerted: null };

export async function load() {
  const data = { ...DEFAULTS, ...(await api.storage.local.get(Object.keys(DEFAULTS))) };
  return { ...data, settings: { ...DEFAULTS.settings, ...data.settings } };
}

const locked = (work) => navigator.locks.request("extension-judge", work);

/** Looks at every extension again and writes down what changed. */
export const inspectAll = () =>
  locked(async () => {
    const [state, facts] = await Promise.all([load(), scan()]);
    const now = Date.now();
    const { cases, alerts } = observe(state.cases, facts, now, { first: !state.since });
    // Nothing is written when nothing changed, so open pages do not redraw.
    if (!state.since || JSON.stringify(cases) !== JSON.stringify(state.cases)) await api.storage.local.set({ cases, since: state.since || now });
    return { cases, alerts, settings: state.settings };
  });

export const saveRuling = (id, decision, note = "") =>
  locked(async () => {
    const { cases } = await load();
    if (!cases[id]) return;
    await api.storage.local.set({ cases: { ...cases, [id]: rule(cases[id], decision, note, Date.now()) } });
  });

export const updateSettings = (change) =>
  locked(async () => {
    const { settings } = await load();
    await api.storage.local.set({ settings: { ...settings, ...change } });
  });

export const removeAll = () => locked(() => api.storage.local.clear());

export function onChange(listener) {
  api.storage.onChanged.addListener((changes, area) => area === "local" && (changes.cases || changes.settings) && listener());
}
