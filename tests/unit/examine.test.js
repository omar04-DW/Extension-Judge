import { openArchive } from "../../src/lib/archive.js";
import { examine } from "../../src/lib/examine.js";
import { judge } from "../../src/lib/judge.js";
import { equal, ok, rejects, test } from "./harness.js";

const bytesOf = async (blob) => new Uint8Array(await blob.arrayBuffer());
const encode = (text) => new TextEncoder().encode(text);

function record(signature, size, values) {
  const view = new DataView(new ArrayBuffer(size));
  view.setUint32(0, signature, true);
  for (const [offset, value, wide] of values) wide ? view.setUint32(offset, value, true) : view.setUint16(offset, value, true);
  return new Uint8Array(view.buffer);
}

/** A small zip writer. Checksums are left out: the reader does not need them. */
async function zip(files, comment = "") {
  const [parts, index] = [[], []];
  let at = 0;
  for (const [name, content] of Object.entries(files)) {
    const [label, raw] = [encode(name), typeof content === "string" ? encode(content) : content];
    const data = await bytesOf(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate-raw"))).blob());
    const local = record(0x04034b50, 30, [[8, 8], [18, data.length, true], [22, raw.length, true], [26, label.length]]);
    index.push(record(0x02014b50, 46, [[10, 8], [20, data.length, true], [24, raw.length, true], [28, label.length], [42, at, true]]), label);
    parts.push(local, label, data);
    at += 30 + label.length + data.length;
  }
  const size = index.reduce((sum, part) => sum + part.length, 0);
  const count = Object.keys(files).length;
  return new Blob([...parts, ...index, record(0x06054b50, 22, [[8, count], [10, count], [12, size, true], [16, at, true], [20, comment.length]]), comment]);
}

const manifest = (extra = {}) => JSON.stringify({ manifest_version: 3, name: "Essai", version: "2.1", ...extra });
const ids = ({ evidence }) => evidence.map(({ id }) => id).sort();

test("reads a manifest and its access to pages", async () => {
  const { facts, signature, fileCount } = await examine(await zip({ "manifest.json": manifest({ permissions: ["tabs"], content_scripts: [{ matches: ["*://*/*"], js: ["a.js"] }] }), "a.js": "let a = 1;" }, "a comment"));
  equal([facts.name, facts.version, facts.permissions, facts.hosts], ["Essai", "2.1", ["tabs"], ["*://*/*"]]);
  equal(judge(facts).reach, "all");
  equal([signature, fileCount], [null, 1]);
  equal(judge(facts).traits.hat, 1, "a file never has a known origin");
});

test("old manifests mix sites and permissions", async () => {
  const { facts } = await examine(await zip({ "manifest.json": manifest({ manifest_version: 2, permissions: ["cookies", "https://a.example/*"] }) }));
  equal([facts.permissions, facts.hosts], [["cookies"], ["https://a.example/*"]]);
});

test("translated names, comments and a byte order mark", async () => {
  const { facts } = await examine(await zip({
    "manifest.json": `\uFEFF// note\n${manifest({ name: "__MSG_appName__", default_locale: "fr" })}`,
    "_locales/fr/messages.json": JSON.stringify({ appname: { message: "Beau nom" } }),
  }));
  equal(facts.name, "Beau nom");
});

test("an extension kept inside a folder", async () => {
  const { facts, evidence } = await examine(await zip({ "app-main/manifest.json": manifest({ content_scripts: [{ matches: ["https://a.example/*"], js: ["/page.js"] }] }), "app-main/page.js": "\n\ndocument.cookie" }));
  equal(facts.name, "Essai");
  equal(evidence[0].raw, "page.js, ligne 3");
});

test("finds the clues in the code and says where", async () => {
  const code = "const a = 1;\naddEventListener('keydown', save);\nconst field = document.querySelector('input[type=\"password\"]');\neval(a);\nfetch('https://collecte.example/p');";
  const result = await examine(await zip({
    "manifest.json": manifest({ content_scripts: [{ matches: ["<all_urls>"], js: ["a.js"] }] }), "a.js": code,
    "page.html": "<script src=\"https://cdn.example/x.js\"></script>",
    "b.js": Array.from({ length: 30 }, (_, index) => `_0x${(index + 4096).toString(16)}`).join("+"),
  }));
  equal(ids(result), ["code-dynamic", "code-keys", "code-password", "code-scrambled", "page-remote"]);
  equal(result.evidence.find(({ id }) => id === "code-keys").raw, "a.js, ligne 2");
  equal(result.addresses, ["cdn.example", "collecte.example"]);
  equal(judge(result.facts, result.evidence).traits.hat, 2);
});

test("keyboard shortcuts in the extension's own pages are not held against it", async () => {
  equal(ids(await examine(await zip({ "manifest.json": manifest(), "options.js": "addEventListener('keydown', go); document.cookie" }))), []);
});

test("refuses what is not an extension, in clear words", async () => {
  await rejects(examine(new Blob(["bonjour, ceci est un simple texte"])), /pas une extension/);
  await rejects(examine(new Blob([])), /pas une extension/);
  await rejects(examine(await zip({ "readme.txt": "x" })), /Aucun manifest/);
  await rejects(examine(await zip({ "manifest.json": "{oops" })), /illisible/);
  await rejects(examine(await zip({ "manifest.json": "null" })), /illisible/);
});

test("odd manifests do not break the reading", async () => {
  const { facts } = await examine(await zip({ "manifest.json": manifest({ permissions: "tabs", content_scripts: [null, { js: "a" }], update_url: 4, host_permissions: [3, "https://*/*"] }) }));
  equal([facts.permissions, facts.hosts, facts.updateUrl], [[], ["https://*/*"], ""]);
});

test("a cut or altered archive gives an error, never a freeze", async () => {
  const bytes = await bytesOf(await zip({ "manifest.json": manifest(), "a.js": "x".repeat(5000) }));
  for (let seed = 0; seed < 300; seed++) {
    const copy = bytes.slice(0, seed % 3 ? bytes.length : (seed * 7) % bytes.length);
    if (seed % 3) copy[(seed * 31) % copy.length] ^= 255;
    await examine(new Blob([copy])).catch((error) => ok(error instanceof Error));
  }
});

test("a zip bomb is stopped", async () => {
  const archive = await openArchive(await zip({ "manifest.json": manifest(), "a.js": new Uint8Array(210e6) }));
  await rejects(archive.text("a.js"), /énorme/);
});

// A .crx file, written from the public format description.
const varint = (value) => (value < 128 ? [value] : [(value & 127) | 128, ...varint(value >>> 7)]);
const field = (number, bytes) => [...varint(number * 8 + 2), ...varint(bytes.length), ...bytes];

async function crx(archive) {
  const algorithm = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
  const keys = await crypto.subtle.generateKey({ ...algorithm, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }, true, ["sign", "verify"]);
  const publicKey = new Uint8Array(await crypto.subtle.exportKey("spki", keys.publicKey));
  const id = new Uint8Array(await crypto.subtle.digest("SHA-256", publicKey)).slice(0, 16);
  const signedHeader = new Uint8Array(field(1, id));
  const size = new Uint8Array(new Uint32Array([signedHeader.length]).buffer);
  const signed = await bytesOf(new Blob(["CRX3 SignedData\0", size, signedHeader, archive]));
  const signature = new Uint8Array(await crypto.subtle.sign(algorithm, keys.privateKey, signed));
  const header = new Uint8Array([...field(2, [...field(1, publicKey), ...field(2, signature)]), ...field(10000, signedHeader)]);
  return bytesOf(new Blob(["Cr24", new Uint8Array(new Uint32Array([3, header.length]).buffer), header, archive]));
}

test("checks the signature of a .crx and notices one changed byte", async () => {
  const bytes = await crx(await zip({ "manifest.json": manifest(), "a.js": "1" }));
  const good = await examine(new Blob([bytes]));
  equal([good.signature.valid, good.facts.id.length, ids(good)], [true, 32, []]);
  // The date field of the first file: harmless for the zip, fatal for the signature.
  const start = 12 + new DataView(bytes.buffer).getUint32(8, true);
  bytes[start + 10] ^= 1;
  const bad = await examine(new Blob([bytes]));
  equal([bad.signature.valid, ids(bad)], [false, ["signature"]]);
});
