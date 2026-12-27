import { Renderer } from "../../src/studio/renderer.js";
import { build, LIGHTS, TRAIT_ORDER } from "../../src/studio/robot.js";
import { chain, identity, lookAt, move, multiply, normalize, perspective, turnX, turnY, turnZ } from "../../src/studio/math.js";
import { bust } from "../../src/studio/studio.js";
import { equal, near, ok, test } from "./harness.js";

const calm = { eyes: 0, ears: 0, nose: 0, mouth: 0, hands: 0, hat: 0 };
const state = { time: 7.3, boot: 1, look: [0.4, -0.2], alert: 1, pop: [1, 1, 1, 1, 1, 1] };
const same = (a, b) => a.length === b.length && a.every((value, index) => value === b[index]);

/** The points of the mesh that belong to one trait. */
function part({ mesh }, trait) {
  const wanted = TRAIT_ORDER.indexOf(trait);
  return [...mesh.points].filter((_, index) => mesh.tags[Math.floor(index / 3) * 2 + 1] === wanted);
}

const uses = ({ mesh }, light) => {
  for (let index = 0; index < mesh.paint.length; index += 3) if (light.every((value, axis) => Math.abs(mesh.paint[index + axis] - value) < 1e-6)) return true;
  return false;
};

test("a turn does not change sizes, and an identity changes nothing", () => {
  const turned = chain(turnX(0.4), turnY(1.1), turnZ(-2));
  near(Math.hypot(...turned.slice(0, 3)), 1);
  equal(multiply(move(1, 2, 3), identity()), move(1, 2, 3));
  near(Math.hypot(...normalize([3, 4, 12])), 1);
});

test("the same extension always gets the same robot", () => {
  ok(same(build("abc", calm).mesh.points, build("abc", calm).mesh.points));
  ok(!same(build("abc", calm).mesh.points, build("abd", calm).mesh.points));
});

test("a new power changes its own part and leaves the others", () => {
  const [before, after] = [build("abc", calm), build("abc", { ...calm, ears: 2 })];
  ok(!same(part(before, "ears"), part(after, "ears")));
  for (const name of ["eyes", "nose", "mouth"]) ok(same(part(before, name), part(after, name)), name);
});

test("every combination of powers builds and moves without a broken number", () => {
  for (let code = 0; code < 729; code++) {
    const levels = [...code.toString(3).padStart(6, "0")].map(Number);
    const traits = Object.fromEntries(TRAIT_ORDER.map((name, index) => [name, levels[index]]));
    const { mesh, pose } = build(`id${code % 40}`, traits);
    const sum = (list) => list.reduce((total, value) => total + value, 0);
    ok(Number.isFinite(sum(mesh.points) + sum(mesh.normals) + sum(mesh.glows) + sum(pose(state))), `traits ${levels}`);
  }
});

test("red light is kept for the strongest powers", () => {
  ok(!uses(build("abc", { eyes: 1, ears: 1, nose: 1, mouth: 1, hands: 1, hat: 1 }), LIGHTS[2]));
  for (const name of TRAIT_ORDER) ok(uses(build("abc", { ...calm, [name]: 2 }), LIGHTS[2]), name);
});

test("the graphics card draws a robot", () => {
  const renderer = new Renderer();
  const { mesh, pose } = build("abc", { ...calm, eyes: 2 });
  const eye = [0, 0.7, 9];
  const view = multiply(perspective(0.46, 1, 0.5, 40), lookAt(eye, [0, -0.4, 0]));
  ok(renderer.draw([{ gpu: renderer.upload(mesh), bones: pose(state), model: identity(), score: 0.8, scoreColor: LIGHTS[2], spots: new Float32Array(6), dim: 0, fade: 1, time: 1 }], { width: 120, height: 120, eye, view }));
  const pixels = new Uint8Array(120 * 120 * 4);
  renderer.gl.readPixels(0, 0, 120, 120, renderer.gl.RGBA, renderer.gl.UNSIGNED_BYTE, pixels);
  equal(renderer.gl.getError(), 0);
  const filled = pixels.filter((value, index) => index % 4 === 3 && value > 200).length / 14400;
  ok(filled > 0.15 && filled < 0.8, `the robot covers ${filled}`);
});

test("the robot is described in words", () => {
  const { element, show } = bust("abc", calm, 3, { label: "Essai" });
  ok(element.getAttribute("aria-label").startsWith("Portrait de Essai : ne lit pas tes pages"));
  show({ ...calm, eyes: 2 }, 60);
  ok(element.getAttribute("aria-label").includes("lit toutes tes pages"));
  equal(element.dataset.eyes, "2");
});
