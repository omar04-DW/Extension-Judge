// Judges an extension file before it is installed. Nothing in it is executed:
// the code is only read as text. The clues are signs to look at, not proof.

import { openArchive } from "./archive.js";
import { isSite, siteOf } from "./judge.js";

const clue = (id, trait, weight, title, why, pattern, where = "js") => ({ id, trait, weight, title, why, pattern, where });

const CLUES = [
  clue("code-remote", "hat", 0.35, "Charge du code depuis Internet", "Ce code peut changer à tout moment sans passer par la boutique. Les boutiques l’interdisent aujourd’hui.",
    /importScripts\s*\(\s*["'`]https?:|\.src\s*=\s*["'`]https?:\/\/[^"'`\s]{1,300}\.js\b/),
  clue("page-remote", "hat", 0.35, "Page avec un script venu d’Internet", "Ce code peut changer à tout moment sans passer par la boutique.",
    /<script[^>]{0,300}\ssrc\s*=\s*["']?https?:/i, "html"),
  clue("code-dynamic", "hat", 0.12, "Fabrique du code pendant son exécution", "Une partie du code n’existe qu’une fois l’extension lancée, donc on ne peut pas la lire ici. Certaines bibliothèques connues le font aussi.",
    /\beval\s*\(|\bnew\s+Function\s*\(/),
  clue("code-keys", "ears", 0.15, "Écoute le clavier dans les pages", "Utile pour des raccourcis, mais cela permet aussi de lire ce que tu tapes.",
    /addEventListener\s*\(\s*["'`]key(?:down|up|press)["'`]|\.onkey(?:down|up|press)\s*=/, "content"),
  clue("code-password", "nose", 0.15, "Cherche les champs de mot de passe", "Normal pour un gestionnaire de mots de passe, étonnant ailleurs.",
    /type\s*=\s*\\?["']?password/, "content"),
  clue("code-cookie", "nose", 0.1, "Lit les cookies de la page", "Elle utilise document.cookie dans les pages visitées.", /\bdocument\.cookie\b/, "content"),
];

const lineOf = (text, index) => {
  let line = 1;
  for (let at = text.indexOf("\n"); at !== -1 && at < index; at = text.indexOf("\n", at + 1)) line++;
  return line;
};

/** Machine-made names such as _0x3fa2c1 are the mark of a code scrambler. */
const isScrambled = (text) => (text.match(/\b_0x[0-9a-f]{4,}\b/g)?.length ?? 0) >= 20;

const NOT_CONTACTED = /(?:^|\.)(?:w3\.org|example\.(?:com|org)|schema\.org|mozilla\.org\/MPL)$/;

/** Addresses written in the code. Being written does not prove it is contacted. */
function addressesIn(text, found) {
  for (const [, host] of text.matchAll(/\b(?:https?|wss?):\/\/([a-z0-9-]{1,63}(?:\.[a-z0-9-]{1,63}){1,8})/gi)) {
    const name = host.toLowerCase();
    if (/\.[a-z][a-z0-9-]+$/.test(name) && !NOT_CONTACTED.test(name)) found.add(name);
  }
}

const parse = (text, message) => {
  try {
    // Browsers accept a byte order mark and full-line comments in a manifest.
    return JSON.parse(text.replace(/^\uFEFF/, "").replace(/^\s*\/\/.*$/gm, ""));
  } catch {
    throw new Error(message);
  }
};

const strings = (value) => (Array.isArray(value) ? value.filter((item) => typeof item === "string") : []);

async function translator(archive, manifest) {
  const file = await archive.text(`_locales/${manifest.default_locale}/messages.json`).catch(() => null);
  let messages = {};
  if (file) {
    try {
      messages = parse(file, "");
    } catch {
      // Without translations the raw key is shown.
    }
  }
  const find = (key) => Object.entries(messages).find(([name]) => name.toLowerCase() === key.toLowerCase())?.[1]?.message;
  return (value) => (typeof value === "string" ? value.replace(/__MSG_([\w@]+)__/g, (raw, key) => find(key) ?? raw) : "");
}

function factsOf(manifest, translate, id) {
  const declared = strings(manifest.permissions);
  const scripts = Array.isArray(manifest.content_scripts) ? manifest.content_scripts : [];
  const hosts = [...declared.filter(isSite), ...strings(manifest.host_permissions), ...scripts.flatMap((script) => strings(script?.matches))];
  return {
    id,
    name: translate(manifest.name) || "Extension sans nom",
    version: String(manifest.version_name ?? manifest.version ?? ""),
    description: translate(manifest.description),
    enabled: true, mayDisable: true, disabledReason: "",
    installType: "file",
    updateUrl: typeof manifest.update_url === "string" ? manifest.update_url : "",
    permissions: [...new Set(declared.filter((name) => !isSite(name)))].sort(),
    hosts: [...new Set(hosts.filter(isSite))].sort(),
    hiddenReach: "none", hiddenWarnings: [], otherWarnings: [],
  };
}

/** @param {Blob} blob @returns facts for judge(), extra evidence, and what the code mentions */
export async function examine(blob) {
  const archive = await openArchive(blob);
  // Some zips hold the extension inside a folder.
  const path = archive.names.filter((name) => /(?:^|\/)manifest\.json$/.test(name)).sort((a, b) => a.length - b.length)[0];
  if (!path) throw new Error("Aucun manifest.json, ce fichier n’est pas une extension");
  const root = path.slice(0, -"manifest.json".length);
  const inside = { ...archive, text: (name) => archive.text(root + name) };
  const manifest = parse(await inside.text("manifest.json"), "Le manifest.json de cette extension est illisible");
  if (!manifest || typeof manifest !== "object" || (!manifest.name && !manifest.version)) throw new Error("Le manifest.json de cette extension est illisible");

  const geckoId = (manifest.browser_specific_settings ?? manifest.applications)?.gecko?.id;
  const facts = factsOf(manifest, await translator(inside, manifest), archive.signature?.id ?? geckoId ?? "");

  const inPages = new Set((Array.isArray(manifest.content_scripts) ? manifest.content_scripts : []).flatMap((script) => strings(script?.js)).map((name) => root + name.replace(/^\.?\//, "")));
  const evidence = new Map();
  const addresses = new Set();
  const scrambled = [];
  const files = archive.names.filter((name) => name.startsWith(root) && /\.(?:m?js|html?)$/i.test(name));
  for (const name of files) {
    const text = await archive.text(name);
    const kind = /html?$/i.test(name) ? "html" : "js";
    for (const { pattern, where, ...item } of CLUES) {
      if (evidence.has(item.id) || (where === "content" ? !inPages.has(name) : where !== kind)) continue;
      const match = pattern.exec(text);
      if (match) evidence.set(item.id, { ...item, raw: `${name.slice(root.length)}, ligne ${lineOf(text, match.index)}` });
    }
    if (kind === "js" && isScrambled(text)) scrambled.push(name.slice(root.length));
    addressesIn(text, addresses);
  }
  if (scrambled.length) {
    evidence.set("code-scrambled", {
      id: "code-scrambled", trait: "hat", weight: 0.35, title: "Code brouillé volontairement",
      why: "Les noms ont été remplacés pour empêcher la lecture. Ce n’est pas la même chose qu’un code compressé, et le Chrome Web Store l’interdit.",
      raw: scrambled.slice(0, 3).join(", "),
    });
  }
  if (archive.signature && !archive.signature.valid) {
    evidence.set("signature", {
      id: "signature", trait: "hat", weight: 0.5, title: "Signature invalide",
      why: "Le contenu ne correspond pas à la signature de son auteur : le fichier a été modifié ou abîmé.", raw: "signature CRX3",
    });
  }
  return {
    facts,
    evidence: [...evidence.values()],
    signature: archive.signature,
    // Mozilla signs .xpi files inside the archive. This is reported, not verified.
    mozillaSeal: archive.names.includes(`${root}META-INF/mozilla.rsa`),
    addresses: [...addresses].sort(),
    optional: [...strings(manifest.optional_permissions), ...strings(manifest.optional_host_permissions)].map((item) => (isSite(item) ? siteOf(item) || "tous les sites" : item)),
    fileCount: files.length,
  };
}
