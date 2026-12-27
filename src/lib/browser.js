// The only file that asks the browser about other extensions.

import { coversEverything, isSite } from "./judge.js";

export const api = globalThis.browser ?? globalThis.chrome;

/** Firefox never lets an extension disable or remove another one. */
export const canAct = typeof api?.management?.getPermissionWarningsById === "function";

/** What the browser would say when installing this manifest, in its own language. */
async function warningsFor(manifest) {
  try {
    return await api.management.getPermissionWarningsByManifest(JSON.stringify({ manifest_version: 3, name: "probe", version: "1", ...manifest }));
  } catch {
    return null;
  }
}

/**
 * Chrome's list of permissions leaves out the sites reached by content scripts.
 * An extension can read every page and still show an empty list. The install
 * warnings do include them, but as translated text. So instead of guessing the
 * wording, ask Chrome how it says "every site", then one, two, three and four
 * sites, and compare.
 */
export async function learnWarnings() {
  if (!canAct) return null;
  const probes = ["probe-a.invalid", "probe-b.invalid", "probe-c.invalid", "probe-d.invalid"];
  const [everything, ...counts] = await Promise.all([
    warningsFor({ host_permissions: ["<all_urls>"] }),
    ...probes.map((_, index) => warningsFor({ host_permissions: probes.slice(0, index + 1).map((host) => `https://${host}/*`) })),
  ]);
  // The name of the site can come first, last or in the middle, depending on the language.
  const frames = counts.map((texts) => texts?.[0]?.split(/probe-[a-d]\.invalid/)).filter(Boolean)
    .map((parts) => ({ start: parts[0], end: parts.length > 1 ? parts.at(-1) : "" }));
  return { everything: everything?.[0] ?? null, siteFrames: frames.filter(({ start, end }) => start || end) };
}

/** Compares the warnings shown by the browser with those the known permissions explain. */
export function hiddenPowers({ warnings, expected, hosts, wording }) {
  const none = { hiddenReach: "none", hiddenWarnings: [], otherWarnings: [] };
  if (!wording) return none;
  const surprises = warnings.filter((text) => !expected?.includes(text));
  // Without a list of expected warnings, only the ones about sites can be trusted.
  const others = (known) => (expected ? surprises.filter((text) => !known(text)) : []);
  if (wording.everything && surprises.includes(wording.everything) && !hosts.some(coversEverything)) {
    return { hiddenReach: "all", hiddenWarnings: [wording.everything], otherWarnings: others((text) => text === wording.everything) };
  }
  const isSiteWarning = (text) => wording.siteFrames.some(({ start, end }) => text.startsWith(start) && text.endsWith(end));
  const sites = surprises.filter(isSiteWarning);
  return { hiddenReach: sites.length ? "some" : "none", hiddenWarnings: sites, otherWarnings: others((text) => text === wording.everything || isSiteWarning(text)) };
}

async function factsOf(info, wording) {
  const permissions = (info.permissions ?? []).filter((name) => typeof name === "string" && !name.startsWith("internal:"));
  const hosts = (info.hostPermissions ?? []).filter(isSite);
  let hidden = hiddenPowers({ wording: null });
  if (wording) {
    const [warnings, expected] = await Promise.all([
      api.management.getPermissionWarningsById(info.id).catch(() => []),
      warningsFor({ permissions, host_permissions: hosts }),
    ]);
    hidden = hiddenPowers({ warnings, expected, hosts, wording });
  }
  return {
    id: info.id,
    name: info.name || info.id,
    version: info.versionName || info.version || "",
    description: info.description ?? "",
    enabled: info.enabled,
    mayDisable: info.mayDisable !== false,
    disabledReason: info.enabled ? "" : info.disabledReason ?? "",
    installType: info.installType ?? "other",
    updateUrl: info.updateUrl ?? "",
    permissions: [...new Set(permissions)].sort(),
    hosts: [...new Set(hosts)].sort(),
    ...hidden,
  };
}

/** Facts about every other extension. Themes and web apps have no such powers. */
export async function scan() {
  const [all, wording] = await Promise.all([api.management.getAll(), learnWarnings()]);
  return Promise.all(all.filter((info) => info.type === "extension" && info.id !== api.runtime.id).map((info) => factsOf(info, wording)));
}
