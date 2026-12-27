import { judge } from "../../src/lib/judge.js";
import { compare, describe, needsRuling, observe, REASONS, rule, statusOf } from "../../src/lib/record.js";
import { equal, ok, test } from "./harness.js";
import { facts } from "./judge.test.js";

const kinds = (list) => list.map(({ kind }) => kind);
const strong = { permissions: ["cookies"], hosts: ["<all_urls>"] };
const start = (change) => observe({}, [facts(change)], 1000, { first: true }).cases;

test("the first round raises no alert, a later arrival does", () => {
  const { cases, alerts } = observe({}, [facts()], 1000, { first: true });
  equal(alerts, []);
  equal(cases.abc.events, [{ kind: "seen", at: 1000, to: "1.0" }]);
  equal(observe(cases, [facts(), facts({ id: "new" })], 2000).alerts, [{ id: "new", kind: "new" }]);
});

test("nothing is written when nothing changed", () => {
  const cases = start();
  equal(observe(cases, [facts()], 9000).cases, cases);
});

test("the order of permissions does not matter, their content does", () => {
  equal(compare(facts({ permissions: ["a", "b"] }), facts({ permissions: ["b", "a"] })), []);
  equal(compare(facts({ permissions: ["a"] }), facts({ permissions: ["b"] })), [{ kind: "gained", items: ["b"], serious: true }, { kind: "lost", items: ["a"], serious: false }]);
});

test("a plain update or a harmless permission does not reopen a case", () => {
  let cases = { abc: rule(start().abc, "kept", "", 2000) };
  let round = observe(cases, [facts({ version: "1.1", permissions: ["storage"] })], 3000);
  equal(round.alerts, []);
  equal(round.cases.abc.reopened, null);
  equal(kinds(round.cases.abc.events), ["seen", "ruled", "updated", "gained"]);
});

test("taking more power reopens the case once, and keeps the old facts", () => {
  let cases = { abc: rule(start().abc, "kept", " utile ", 2000) };
  equal(cases.abc.ruling.note, "utile");
  let round = observe(cases, [facts({ version: "2.0", ...strong })], 3000);
  equal(round.alerts, [{ id: "abc", kind: "reopened" }]);
  equal(round.cases.abc.reopened, { at: 3000, reasons: ["gained", "reach"] });
  equal(round.cases.abc.ruling.facts.permissions, []);
  round = observe(round.cases, [facts({ version: "2.0", ...strong, name: "Autre" })], 4000);
  equal(round.alerts, [], "already open");
  equal(round.cases.abc.reopened, { at: 3000, reasons: ["gained", "reach", "renamed"] });
  equal(rule(round.cases.abc, "suspended", "", 5000).reopened, null);
});

test("an extension that comes back after being expelled is judged again", () => {
  let cases = { abc: rule(start().abc, "expelled", "", 2000) };
  ({ cases } = observe(cases, [], 2100));
  equal(cases.abc.present, false);
  ok(!needsRuling(cases.abc));
  const round = observe(cases, [facts()], 3000);
  equal(round.alerts, [{ id: "abc", kind: "reopened" }]);
  equal(round.cases.abc.reopened.reasons, ["returned"]);
});

test("only powerful, enabled extensions wait for a decision", () => {
  equal(statusOf(start().abc), "minor");
  equal(statusOf(start(strong).abc), "waiting");
  equal(statusOf(start({ ...strong, enabled: false }).abc), "minor");
  equal(statusOf(rule(start(strong).abc, "kept", "", 2)), "ruled");
});

test("the record keeps the last 200 events", () => {
  let cases = start();
  for (let index = 0; index < 250; index++) ({ cases } = observe(cases, [facts({ version: String(index) })], index));
  equal(cases.abc.events.length, 200);
  equal(cases.abc.events.at(-1).to, "249");
});

test("every event and every reason has words", () => {
  const before = facts();
  const after = facts({ version: "2", name: "B", permissions: ["tabs"], hosts: ["https://a.example/*"], updateUrl: "https://x.example", installType: "sideload", enabled: false });
  const events = [...compare(before, after), ...compare(after, before), ...compare(facts({ hosts: ["https://a.example/*"] }), facts({ hosts: ["https://a.example/*", "https://b.example/*"] }))];
  for (const event of [...events, ...["seen", "installed", "returned", "removed"].map((kind) => ({ kind, to: "1" })), { kind: "ruled", decision: "kept", note: "" }]) {
    const text = describe(event);
    ok(text && !/undefined|inconnu$/i.test(text), `${event.kind}: ${text}`);
    if (event.serious) ok(REASONS[event.kind], event.kind);
  }
});

test("an unknown decision is refused", () => {
  let message = "";
  try {
    rule(start().abc, "constructor", "", 1);
  } catch (error) {
    ({ message } = error);
  }
  equal(message, "Décision inconnue");
});

test("a case judged from the record matches the live verdict", () => equal(judge(start(strong).abc.facts).score, judge(facts(strong)).score));
