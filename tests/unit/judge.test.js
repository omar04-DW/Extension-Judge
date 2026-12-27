import { coversEverything, judge, severityOf } from "../../src/lib/judge.js";
import { HARMLESS, PERMISSIONS, TRAITS } from "../../src/lib/permissions.js";
import { equal, ok, test } from "./harness.js";

export const facts = (change = {}) => ({
  id: "abc", name: "Essai", version: "1.0", description: "", enabled: true, mayDisable: true, disabledReason: "", installType: "normal",
  updateUrl: "https://clients2.google.com/service/update2/crx", permissions: [], hosts: [], hiddenReach: "none", hiddenWarnings: [], otherWarnings: [], ...change,
});

const ids = (verdict) => verdict.evidence.map((item) => item.id);

test("every permission has a known trait, a weight and an explanation", () => {
  for (const [name, item] of Object.entries(PERMISSIONS)) {
    ok(Object.hasOwn(TRAITS, item.trait), name);
    ok(item.weight > 0 && item.weight < 1, name);
    ok(item.title && item.why.endsWith("."), name);
    ok(!HARMLESS.has(name), `${name} is in both lists`);
  }
});

test("recognises the patterns that cover every site", () => {
  for (const pattern of ["<all_urls>", "*://*/*", "https://*/*", "http://*/", "https://*.com/*", "https://*:*/*"]) ok(coversEverything(pattern), pattern);
  for (const pattern of ["https://example.com/*", "https://*.example.com/*", "moz-extension://1/*", "file:///*"]) ok(!coversEverything(pattern), pattern);
});

test("no permission means a calm face and a score of zero", () => {
  const verdict = judge(facts({ permissions: ["storage", "alarms"] }));
  equal(verdict.score, 0);
  equal(verdict.level, "low");
  equal(verdict.traits, { eyes: 0, ears: 0, nose: 0, mouth: 0, hands: 0, hat: 0 });
  equal(verdict.harmless, ["storage", "alarms"]);
});

test("the score stays within 100, even with everything", () => {
  const verdict = judge(facts({ permissions: Object.keys(PERMISSIONS), hosts: ["<all_urls>"], installType: "sideload" }));
  ok(verdict.score >= 99 && verdict.score <= 100);
  ok(Object.values(verdict.traits).every((level) => level === 2));
});

test("more power never lowers the score", () => {
  let previous = -1;
  const permissions = [];
  for (const name of Object.keys(PERMISSIONS)) {
    permissions.push(name);
    const { score } = judge(facts({ permissions: [...permissions], hosts: ["https://a.example/*"] }));
    ok(score >= previous, name);
    previous = score;
  }
});

test("cookies alone are asleep, cookies with every site open sessions", () => {
  const alone = judge(facts({ permissions: ["cookies"] }));
  equal(alone.score, 0);
  equal(alone.evidence[0].weight, 0);
  const some = judge(facts({ permissions: ["cookies"], hosts: ["https://a.example/*"] }));
  const all = judge(facts({ permissions: ["cookies"], hosts: ["<all_urls>"] }));
  ok(some.score < all.score);
  ok(ids(all).includes("combo-session") && !ids(some).includes("combo-session"));
  ok(all.summary.includes("copier tes connexions"));
});

test("hidden access to every page counts as much as a declared one", () => {
  const declared = judge(facts({ hosts: ["<all_urls>"] }));
  const hidden = judge(facts({ hiddenReach: "all", hiddenWarnings: ["Lire tout"] }));
  equal(hidden.score, declared.score);
  equal(hidden.traits.eyes, 2);
  ok(hidden.evidence[0].why.includes("n’apparaît pas"));
});

test("unknown permissions are shown, not ignored", () => {
  const verdict = judge(facts({ permissions: ["brandNewPower"] }));
  equal(verdict.evidence[0].raw, "brandNewPower");
  ok(verdict.score > 0);
});

test("only an update server outside the stores is suspicious", () => {
  for (const updateUrl of ["", "https://clients2.google.com/service/update2/crx", "https://edge.microsoft.com/extensionwebstorebase/v1/crx"]) equal(judge(facts({ updateUrl })).traits.hat, 0, updateUrl);
  for (const updateUrl of ["https://updates.example/crx", "https://clients2.google.com.evil.example/service/update2/crx", "http://clients2.google.com/service/update2/crx"]) equal(judge(facts({ updateUrl })).traits.hat, 2, updateUrl);
});

test("internal addresses of Firefox are not sites", () => {
  equal(judge(facts({ hosts: ["moz-extension://1234/*"] })).reach, "none");
});

test("weights have three strengths", () => equal([0.5, 0.3, 0.1, 0.05].map(severityOf), ["heavy", "heavy", "medium", "light"]));
