// Fills the guide with the real thing: robots from the 3D engine, scores and
// evidence from the judge. Nothing here is typed by hand, so nothing can drift.

import { judge, LEVEL_NAMES } from "/src/lib/judge.js";
import { TRAITS } from "/src/lib/permissions.js";
import { build, lightOf, TRAIT_ORDER } from "/src/studio/robot.js";
import { chain, lookAt, move, multiply, perspective, turnY } from "/src/studio/math.js";
import { Renderer } from "/src/studio/renderer.js";
import { h, logo } from "/src/ui/dom.js";
import { evidenceList, toneOf } from "/src/ui/parts.js";

const EVERY = ["<all_urls>"];
const facts = (name, permissions, hosts, more) => ({
  id: name, name, version: "1.0.0", enabled: true, installType: "normal", updateUrl: "",
  permissions, hosts, hiddenReach: "none", hiddenWarnings: [], otherWarnings: [], ...more,
});

// The invented extensions of the README pictures.
const CAST = {
  "Bloqueur Tranquille": facts("Bloqueur Tranquille", ["declarativeNetRequest", "storage"], []),
  "Carnet d’onglets": facts("Carnet d’onglets", ["tabs", "tabGroups", "bookmarks"], []),
  "Mode Nuit Partout": facts("Mode Nuit Partout", [], [], { hiddenReach: "all" }),
  "Mode Nuit Partout 2": facts("Mode Nuit Partout", ["storage", "history", "cookies", "tabs"], EVERY),
  "Coffre à Clés": facts("Coffre à Clés", ["nativeMessaging", "clipboardWrite", "storage", "idle"], ["https://*/*"]),
  "Tunnel Fjord VPN": facts("Tunnel Fjord VPN", ["proxy", "webRequest", "privacy", "storage"], EVERY),
  "Coupon Malin": facts("Coupon Malin", ["cookies", "tabs", "webRequest", "scripting", "storage"], EVERY, { installType: "sideload" }),
};
const verdicts = Object.fromEntries(Object.entries(CAST).map(([name, item]) => [name, judge(item)]));

const renderer = new Renderer();
const SHARP = 2.4;
const PAGE = "#090b0c";
const PANEL = "#121617";

function actor(id, traits, score, place, { dim = 0, spot = "", look = [0, 0] } = {}) {
  const robot = build(id, traits);
  const spots = Float32Array.from(TRAIT_ORDER, (name) => (name === spot ? 1 : 0));
  return {
    gpu: renderer.upload(robot.mesh), model: place, score: score / 100, scoreColor: lightOf(score), spots, dim, fade: 1, time: 2.6,
    bones: robot.pose({ time: 2.6, boot: 1, look, alert: 0, tip: 0, pop: [1, 1, 1, 1, 1, 1] }),
  };
}

/** Draws once, melts the edges into the paper, and leaves a light JPEG for the PDF. */
async function print(canvas, actors, shot, { paper = PAGE, fade = [0, 0, 0], label = "" } = {}) {
  const box = { width: canvas.offsetWidth, height: canvas.offsetHeight };
  const [width, height] = [Math.round(box.width * SHARP), Math.round(box.height * SHARP)];
  Object.assign(canvas, { width, height });
  renderer.draw(actors, { width, height, ...shot(width / height) });
  const context = canvas.getContext("2d");
  renderer.copyTo(context, width, height);
  const [top, bottom, side] = fade;
  const melt = (x, y, from, to) => {
    const shade = context.createLinearGradient(0, 0, x, y);
    shade.addColorStop(0, from ? "transparent" : "#000");
    if (from) shade.addColorStop(from, "#000");
    if (to) shade.addColorStop(1 - to, "#000");
    shade.addColorStop(1, to ? "transparent" : "#000");
    context.globalCompositeOperation = "destination-in";
    context.fillStyle = shade;
    context.fillRect(0, 0, width, height);
  };
  if (top || bottom) melt(0, height, top, bottom);
  if (side) melt(width, 0, side, side);
  context.globalCompositeOperation = "destination-over";
  context.fillStyle = paper;
  context.fillRect(0, 0, width, height);
  const image = h("img", { class: `${canvas.className} picture`, alt: label, src: canvas.toDataURL("image/jpeg", 0.92) });
  await image.decode();
  canvas.replaceWith(image);
}

/** The camera of the extension: height, distance, turn. */
const camera = ([aim, near], far, stage) => (ratio) => {
  const eye = [0, aim + 0.36 * near + (1 - near) * 0.05 + 0.75 * near, far * near * Math.max(1, 0.8 / ratio)];
  return { eye, view: multiply(perspective(0.46, ratio, 0.5, 40), lookAt(eye, [0, aim, 0])), mirror: stage, beam: stage ? { model: move(0, 0, 0), power: 1 } : null };
};

const WIDE = [-0.36, 1];
const CLOSER = { eyes: [0.02, 0.6, 0.24], ears: [0, 0.84, 0.3], nose: [-0.1, 0.62, -0.1], mouth: [-0.3, 0.56, 0.24], hands: [-0.9, 0.86, 0.3], hat: [0.5, 0.78, 0.1] };
const say = (traits) => Object.entries(TRAITS).map(([name, { levels }]) => levels[traits[name]].toLowerCase()).join(", ");

function portrait(canvas, name, paper) {
  const { traits, score } = verdicts[name];
  return print(canvas, [actor(CAST[name].name, traits, score, turnY(-0.42))], camera(WIDE, 9.4, true),
    { paper, fade: [0.14, 0.05, 0.1], label: `Robot de ${CAST[name].name} : ${say(traits)}` });
}

const EXPLAIN = {
  eyes: "Lit-elle tes pages ? C’est le pouvoir le plus important : messages, banque, mots de passe.",
  ears: "Suit-elle ta navigation : onglets, historique, échanges avec les sites ?",
  nose: "Fouille-t-elle dans tes affaires : cookies, presse-papiers, favoris, position ?",
  mouth: "Peut-elle changer ce que tu vois : ajouter du code, bloquer ou réécrire ?",
  hands: "Tient-elle les commandes : connexion, réglages, autres extensions, programmes ?",
  hat: "Cache-t-elle son origine : autre programme, mises à jour hors boutique, code brouillé ?",
};
const CALM = Object.fromEntries(TRAIT_ORDER.map((name) => [name, 0]));
const jobs = [];

for (const [key, { name, levels }] of Object.entries(TRAITS)) {
  document.querySelector("[data-faces]").append(h("li", null,
    h("div", null, h("h2", null, name), h("p", null, EXPLAIN[key])),
    h("ul", null, levels.map((text, level) => {
      const canvas = h("canvas");
      const traits = { ...CALM, [key]: level };
      // The pictures are wider than in the extension, so the camera can stay close.
      jobs.push(() => print(canvas, [actor("robot", traits, [8, 45, 85][level], turnY(-0.42 + CLOSER[key][2]), { dim: 1, spot: key })], camera(CLOSER[key], 8.7, false), { paper: PANEL }));
      return h("li", { "data-level": level }, canvas, h("p", null, text));
    }))));
}

const LADDER = [["Bloqueur Tranquille", "De 0 à 14"], ["Carnet d’onglets", "De 15 à 39"], ["Mode Nuit Partout", "De 40 à 69"], ["Coupon Malin", "De 70 à 100"]];
for (const [name, range] of LADDER) {
  const { score, level } = verdicts[name];
  const canvas = h("canvas");
  jobs.push(() => portrait(canvas, name, PANEL));
  document.querySelector("[data-ladder]").append(h("li", { "data-tone": toneOf(score) }, canvas, h("span", { class: "figure" }, String(score)), h("h3", null, LEVEL_NAMES[level]), h("p", null, range), h("p", null, name)));
}

for (const node of document.querySelectorAll("[data-evidence]")) node.append(evidenceList(verdicts[node.dataset.evidence]));
for (const node of document.querySelectorAll("[data-logo]")) node.prepend(logo());
for (const node of document.querySelectorAll("[data-caption]")) {
  const { score } = verdicts[node.dataset.caption];
  node.dataset.tone = toneOf(score);
  node.append(", ", h("b", null, `${score} sur 100`));
}
for (const canvas of document.querySelectorAll("[data-robot]")) jobs.push(() => portrait(canvas, canvas.dataset.robot, canvas.closest(".change, .memo") ? PANEL : PAGE));

// Page numbers of the contents, counted rather than typed.
const sheets = [...document.querySelectorAll(".sheet")];
for (const link of document.querySelectorAll(".contents a")) link.append(h("span", null, String(sheets.indexOf(document.querySelector(link.hash)) + 1)));

const scene = document.querySelector("[data-scene]");
jobs.push(() => {
  const names = scene.dataset.scene.split(", ");
  const actors = names.map((name, index) => {
    const side = index - 1;
    const { traits, score } = verdicts[name];
    return actor(name, traits, score, chain(move(side * 2.75, 0, -Math.abs(side) * 3), turnY(-0.24 - side * 0.3)), { dim: side ? 0.5 : 0, look: [-side * 0.2, 0] });
  });
  // Far robots first, as in the gallery.
  actors.sort((a, b) => a.model[14] - b.model[14]);
  const eye = [0, 1.05, 11];
  return print(scene, actors, (ratio) => ({ eye, view: multiply(perspective(0.5, ratio, 0.5, 60), lookAt(eye, [0, -0.35, 0])), span: 8, mirror: true, beam: { model: move(0, 0, 0), power: 1.15 } }),
    { fade: [0.2, 0.12, 0], label: "Trois robots sur leur socle lumineux" });
});

// French spacing: a sign never starts a line alone.
const words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
while (words.nextNode()) words.currentNode.data = words.currentNode.data.replace(/ ([:?;»])/g, "\u00a0$1").replace(/« /g, "«\u00a0");

await document.fonts.ready;
for (const job of jobs) await job();
document.documentElement.dataset.ready = "";
