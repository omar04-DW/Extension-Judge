import { hiddenPowers } from "../../src/lib/browser.js";
import { equal, test } from "./harness.js";

const wording = { everything: "Lire toutes tes données", siteFrames: [{ start: "Lire tes données sur ", end: "" }, { start: "Lire tes données sur plusieurs sites", end: "" }] };
const look = (warnings, expected = [], hosts = []) => hiddenPowers({ warnings, expected, hosts, wording });

test("a content script on every page is found through the warning", () => {
  equal(look(["Lire toutes tes données"]), { hiddenReach: "all", hiddenWarnings: ["Lire toutes tes données"], otherWarnings: [] });
});

test("a declared access is not reported twice", () => {
  equal(look(["Lire toutes tes données"], ["Lire toutes tes données"], ["<all_urls>"]).hiddenReach, "none");
});

test("hidden access to a few sites is found too", () => {
  equal(look(["Lire tes données sur a.example"]).hiddenReach, "some");
  equal(look(["Lire tes données sur plusieurs sites"]).hiddenReach, "some");
});

test("works when the name of the site comes first, as in Japanese", () => {
  const japanese = { everything: "すべて", siteFrames: [{ start: "", end: " 上にある自分のデータの読み取りと変更" }] };
  const read = (text) => hiddenPowers({ warnings: [text], expected: [], hosts: [], wording: japanese });
  equal(read("journal.example 上にある自分のデータの読み取りと変更").hiddenReach, "some");
  equal(read("別の警告").otherWarnings, ["別の警告"]);
});

test("a warning nobody can explain is kept as such", () => {
  equal(look(["Lire tes marque-pages", "Autre chose"], ["Lire tes marque-pages"]).otherWarnings, ["Autre chose"]);
});

test("when the browser cannot explain the permissions, nothing is accused", () => {
  equal(look(["Lire tes marque-pages"], null), { hiddenReach: "none", hiddenWarnings: [], otherWarnings: [] });
  equal(look(["Lire toutes tes données"], null).hiddenReach, "all");
});

test("Firefox gives no warnings and that is fine", () => {
  equal(hiddenPowers({ warnings: [], expected: [], hosts: [], wording: null }).hiddenReach, "none");
});
