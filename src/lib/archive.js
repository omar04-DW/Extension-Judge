// Reads .crx, .xpi and .zip files without any library. The file is hostile by
// default: every offset is checked and the unpacked size is limited.

const LIMITS = { file: 200e6, entries: 20_000, unpacked: 200e6 };

const fail = (message) => {
  throw new Error(message);
};

/** Tiny protobuf reader, enough for the header of a .crx file. */
function* fields(bytes) {
  let at = 0;
  const varint = () => {
    let value = 0;
    for (let shift = 0; shift < 35; shift += 7) {
      if (at >= bytes.length) fail("En-tête du fichier .crx illisible");
      const byte = bytes[at++];
      value += (byte & 127) * 2 ** shift;
      if (byte < 128) return value;
    }
    return fail("En-tête du fichier .crx illisible");
  };
  while (at < bytes.length) {
    const tag = varint();
    if (tag % 8 !== 2) fail("En-tête du fichier .crx illisible");
    const size = varint();
    if (at + size > bytes.length) fail("En-tête du fichier .crx illisible");
    yield [Math.floor(tag / 8), bytes.subarray(at, at + size)];
    at += size;
  }
}

/** Chrome writes identifiers with the letters a to p instead of 0 to f. */
const toId = (bytes) => [...bytes].map((byte) => String.fromCharCode(97 + (byte >> 4), 97 + (byte & 15))).join("");

/** The signature covers the header and the whole archive, so any change breaks it. */
async function checkSignature(header, archive) {
  let signedHeader = new Uint8Array();
  const proofs = [];
  for (const [number, value] of fields(header)) {
    if (number === 10000) signedHeader = value;
    if (number === 2) proofs.push(Object.fromEntries(fields(value)));
  }
  const id = [...fields(signedHeader)].find(([number]) => number === 1)?.[1];
  if (id?.length !== 16) return { id: null, valid: false };

  const intro = new TextEncoder().encode("CRX3 SignedData\0");
  const size = new Uint8Array(4);
  new DataView(size.buffer).setUint32(0, signedHeader.length, true);
  const signed = new Uint8Array(await new Blob([intro, size, signedHeader, archive]).arrayBuffer());
  for (const { 1: publicKey, 2: signature } of proofs) {
    if (!publicKey || !signature) continue;
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", publicKey));
    if (!id.every((byte, index) => byte === digest[index])) continue;
    try {
      const algorithm = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
      const key = await crypto.subtle.importKey("spki", publicKey, algorithm, false, ["verify"]);
      return { id: toId(id), valid: await crypto.subtle.verify(algorithm, key, signature, signed) };
    } catch {
      return { id: toId(id), valid: false };
    }
  }
  return { id: toId(id), valid: false };
}

async function inflate(data, budget) {
  const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
  const chunks = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    budget.left -= value.length;
    if (budget.left < 0) {
      await reader.cancel();
      fail("Ce fichier devient énorme une fois ouvert, l’analyse est arrêtée");
    }
    chunks.push(value);
  }
  return new Uint8Array(await new Blob(chunks).arrayBuffer());
}

function listZip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  const lowest = Math.max(0, end - 0xffff);
  while (end >= lowest && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < lowest) fail("Ce fichier n’est pas une extension");
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  if (count === 0xffff || count > LIMITS.entries) fail("Ce fichier contient trop d’éléments");
  const entries = new Map();
  const decoder = new TextDecoder();
  for (let index = 0; index < count; index++) {
    if (at + 46 > bytes.length || view.getUint32(at, true) !== 0x02014b50) fail("Ce fichier est abîmé");
    const [nameSize, extraSize, commentSize] = [28, 30, 32].map((offset) => view.getUint16(at + offset, true));
    const name = decoder.decode(bytes.subarray(at + 46, at + 46 + nameSize));
    entries.set(name, { method: view.getUint16(at + 10, true), size: view.getUint32(at + 20, true), start: view.getUint32(at + 42, true) });
    at += 46 + nameSize + extraSize + commentSize;
  }
  return { view, entries };
}

/** @returns {{names: string[], text: (name: string) => Promise<string>, signature: object|null}} */
export async function openArchive(blob) {
  if (blob.size > LIMITS.file) fail("Ce fichier dépasse 200 Mo");
  let bytes = new Uint8Array(await blob.arrayBuffer());
  let signature = null;
  if (bytes.length > 16 && String.fromCharCode(...bytes.subarray(0, 4)) === "Cr24") {
    const view = new DataView(bytes.buffer);
    if (view.getUint32(4, true) !== 3) fail("Ancien format .crx, que les navigateurs refusent aussi");
    const start = 12 + view.getUint32(8, true);
    if (start > bytes.length) fail("Ce fichier est abîmé");
    signature = await checkSignature(bytes.subarray(12, start), bytes.subarray(start));
    bytes = bytes.subarray(start);
  }
  if (bytes.length < 22) fail("Ce fichier n’est pas une extension");
  const { view, entries } = listZip(bytes);
  const budget = { left: LIMITS.unpacked };
  return {
    names: [...entries.keys()].filter((name) => !name.endsWith("/")),
    signature,
    async text(name) {
      const entry = entries.get(name);
      if (!entry) return null;
      if (entry.start + 30 > bytes.length || view.getUint32(entry.start, true) !== 0x04034b50) fail("Ce fichier est abîmé");
      const start = entry.start + 30 + view.getUint16(entry.start + 26, true) + view.getUint16(entry.start + 28, true);
      const data = bytes.subarray(start, start + entry.size);
      if (entry.method !== 0 && entry.method !== 8) fail("Compression inconnue");
      let content = data;
      if (entry.method === 8) {
        try {
          content = await inflate(data, budget);
        } catch (error) {
          if (error instanceof TypeError) fail("Ce fichier est abîmé");
          throw error;
        }
      }
      return new TextDecoder().decode(content);
    },
  };
}
