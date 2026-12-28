// The accused. Every extension becomes a robot whose parts are its real powers:
// lenses read pages, dishes follow browsing, a probe searches your things, a
// speaker rewrites what you see, hands hold the controls, a hat hides an origin.
// The identifier picks the head and the paint, so a robot never changes on its own.

import { chain, clamp, grow, identity, move, multiply, snap, turnX, turnY, turnZ } from "./math.js";
import { Sculpt } from "./sculpt.js";

export const TRAIT_ORDER = ["eyes", "ears", "nose", "mouth", "hands", "hat"];
const [EYES, EARS, NOSE, MOUTH, HANDS, HAT] = [0, 1, 2, 3, 4, 5];

const BONE = { base: 0, head: 1, hat: 2, barrel: 3, ball: 5, upper: 7, lower: 9, ear: 11, nose: 13, bar: 16, hand: 25 };
const BARS = 9;
const PER_HAND = 9;
export const BONES = BONE.hand + PER_HAND * 2;

/** Light has one meaning everywhere: ice is calm, amber is medium, red is powerful. */
export const LIGHTS = [[0.36, 0.82, 0.74], [1, 0.4, 0.035], [1, 0.05, 0.02]];
export const lightOf = (score) => LIGHTS[score >= 70 ? 2 : score >= 40 ? 1 : 0];

const SHELLS = [[0.74, 0.75, 0.73], [0.66, 0.55, 0.4], [0.24, 0.3, 0.32], [0.36, 0.46, 0.4], [0.58, 0.36, 0.25], [0.82, 0.84, 0.86], [0.44, 0.48, 0.52], [0.5, 0.5, 0.36]];

function hash(text) {
  let value = 2166136261;
  for (let index = 0; index < text.length; index++) value = Math.imul(value ^ text.charCodeAt(index), 16777619);
  return value >>> 0;
}

/** Each part has its own dice: a new probe must not change the head. */
export function dice(id, part) {
  let seed = hash(`${id}/${part}`);
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lookOf(id) {
  const roll = dice(id, "head");
  const between = (low, high) => low + (high - low) * roll();
  const corners = [[0.98, 0.98], [0.72, 0.9], [0.42, 0.5], [0.62, 0.62]][Math.floor(roll() * 4)];
  const size = [between(0.8, 0.96), between(0.82, 0.98), between(0.8, 0.88)];
  const shell = SHELLS[Math.floor(roll() * SHELLS.length)];
  return { corners, size, shell, crest: Math.floor(roll() * 4), phase: roll() * 40, pace: between(0.85, 1.15), gap: between(0.27, 0.32) };
}

/** How far the front of a pebble is at this place. */
function front([rx, ry, rz], [e1, e2], x, y) {
  const side = Math.max(0, 1 - Math.abs(y / ry) ** (2 / e1)) ** (e1 / e2) - Math.abs(x / rx) ** (2 / e2);
  return rz * Math.max(0, side) ** (e2 / 2);
}

const forward = turnX(Math.PI / 2);
const DARK = { color: [0.035, 0.04, 0.045], metal: 0.3, rough: 0.45 };

/** The pedestal. Its ring of light is the score: a full circle would be 100. */
function pedestal(sculpt) {
  sculpt.on(BONE.base).at(move(0, -1.98, 0))
    .lathe([[0, 0], [1.2, 0], [1.24, 0.04], [1.24, 0.17], [1.19, 0.22], [1.16, 0.22], [1.16, 0.18], [1.02, 0.18], [1.02, 0.22], [0, 0.22]], { ...DARK, rough: 0.35 }, 72);
  sculpt.at(move(0, -1.785, 0)).lathe([[1.155, 0], [1.025, 0]], { color: [1, 1, 1], rough: 0.4, glow: 1, kind: 2 }, 96);
}

/** Nobody has arrived yet. */
export function buildEmpty(fineness) {
  const sculpt = new Sculpt(fineness);
  pedestal(sculpt);
  const still = new Float32Array(BONES * 16);
  for (let bone = 0; bone < BONES; bone++) still.set(identity(), bone * 16);
  return { mesh: sculpt.done(), pose: () => still };
}

/** @returns the mesh of one robot and the function that moves it */
export function build(id, traits, fineness) {
  const look = lookOf(id);
  const { size, corners, shell } = look;
  const sculpt = new Sculpt(fineness);
  const paint = { color: shell, metal: 0.05, rough: 0.32 };
  const dark = DARK;
  const steel = { color: [0.42, 0.44, 0.46], metal: 1, rough: 0.28 };
  const glass = { color: [0.008, 0.01, 0.012], metal: 0.1, rough: 0.08 };
  const lamp = (level, glow = 1) => ({ color: LIGHTS[level], rough: 0.4, glow: level ? glow : glow * 0.45 });

  pedestal(sculpt);
  // Shoulders and neck
  sculpt.at(move(0, -1.5, 0)).pebble([0.98, 0.36, 0.5], [0.7, 0.8], paint);
  sculpt.at(move(0, -1.5, 0)).pebble([0.5, 0.385, 0.56], [0.5, 0.5], dark, 40);
  sculpt.at(chain(move(0, -1.42, 0.55), forward)).lathe([[0, 0.05], [0.07, 0.05], [0.09, 0.03], [0.09, -0.05]], steel, 24);
  for (const side of [-1, 1]) sculpt.at(chain(move(side * 0.93, -1.5, 0), turnZ(Math.PI / 2))).lathe([[0, 0.1], [0.17, 0.1], [0.2, 0.06], [0.2, -0.06], [0.17, -0.1], [0, -0.1]], steel, 32);
  sculpt.at(move(0, -1.2, 0)).lathe([[0.44, -0.06], [0.44, 0.04], [0.4, 0.08], [0.3, 0.08]], steel);
  for (let ring = 0; ring < 5; ring++) sculpt.at(move(0, -1.1 + ring * 0.075, 0)).torus(0.25, 0.045, dark, 32);

  // Head: a painted shell, a glass face, a seam and two screws
  sculpt.on(BONE.head).pebble(size, corners, paint, 56);
  const face = [size[0] * 0.79, size[1] * 0.66, size[2] * 0.84];
  const faceCorners = [Math.min(corners[0], 0.7), Math.min(corners[1], 0.75)];
  const [faceY, faceZ] = [-0.03, 0.17];
  sculpt.at(move(0, faceY, faceZ)).pebble(face, faceCorners, glass, 48);
  sculpt.at(move(0, faceY, faceZ - 0.035)).pebble(face.map((value, axis) => value * [1.055, 1.07, 0.99][axis]), faceCorners, steel, 48);
  sculpt.at(chain(turnX(Math.PI / 2), move(0, -0.22, 0))).pebble([size[0] * 1.004, 0.012, size[1] * 1.004], [0.4, corners[0]], dark, 48);
  const spot = (x, y) => faceZ + front(face, faceCorners, x, y - faceY);

  // Without a hat, the top of the head helps to recognise each robot.
  if (traits.hat === 0) {
    const top = size[1];
    if (look.crest === 0) sculpt.at(move(0, top - 0.06, -0.05)).pebble([0.055, 0.2, 0.42], [0.8, 0.9], steel, 24);
    else if (look.crest === 1) sculpt.at(move(0, top - 0.04, 0)).lathe([[0.2, 0], [0.2, 0.06], [0.15, 0.1], [0, 0.12]], steel, 32);
    else if (look.crest === 2) {
      sculpt.at(chain(move(0.24, top - 0.12, -0.1), turnZ(-0.16))).rod(0.022, 0.42, steel, 10);
      sculpt.at(chain(move(0.24, top - 0.12, -0.1), turnZ(-0.16), move(0, 0.46, 0))).pebble([0.05, 0.05, 0.05], [1, 1], { ...paint, rough: 0.2 }, 16);
    } else for (const x of [-0.16, 0, 0.16]) sculpt.at(chain(move(x, top * 0.93 - Math.abs(x) * 0.1, 0))).pebble([0.035, 0.1, 0.34], [0.6, 0.7], dark, 20);
  }

  // Eyes: camera lenses behind metal lids
  const eyeRadius = [0.17, 0.19, 0.26][traits.eyes];
  const eyeX = traits.eyes === 2 ? Math.max(look.gap, 0.3) : look.gap;
  const eyeZ = spot(eyeX, 0.09) - eyeRadius * [0.55, 0.45, 0.2][traits.eyes];
  for (const eye of [0, 1]) {
    const r = eyeRadius;
    sculpt.on(BONE.barrel + eye, EYES).at(forward).lathe([[r * 1.06, -r], [r * 1.24, -r], [r * 1.26, r * 0.32], [r * 1.18, r * 0.42], [r * 1.06, r * 0.42], [r * 1.04, r * 0.2]], steel, 40);
    if (traits.eyes === 2) sculpt.at(chain(move(0, 0, r * 0.12), forward)).torus(r * 1.27, r * 0.07, lamp(2, 1.4), 40);
    sculpt.on(BONE.ball + eye, EYES).pebble([r, r, r], [1, 1], { color: LIGHTS[traits.eyes], rough: 0.06, glow: traits.eyes ? 1 : 0.3, kind: 1 }, 32);
    if (traits.eyes) sculpt.halo([0, 0, r * 1.25], r * [0, 4.4, 6][traits.eyes], LIGHTS[traits.eyes], [0, 0.22, 0.42][traits.eyes]);
    sculpt.on(BONE.upper + eye, EYES).pebble([r * 1.05, r * 1.05, r * 1.05], [1, 1], paint, 28, [0.5, 1]);
    sculpt.on(BONE.lower + eye, EYES).pebble([r * 1.05, r * 1.05, r * 1.05], [1, 1], paint, 28, [0, 0.5]);
  }

  // Ears: from a plain cap to a turning dish
  for (const ear of [0, 1]) {
    sculpt.on(BONE.head, EARS).at(chain(move((ear ? 1 : -1) * (size[0] - 0.03), 0, 0), turnZ(ear ? -Math.PI / 2 : Math.PI / 2))).lathe([[0.24, -0.06], [0.24, 0.05], [0.2, 0.09], [0.12, 0.09], [0.12, 0.06], [0, 0.06]], steel, 32);
    sculpt.on(BONE.ear + ear, EARS);
    if (traits.ears === 1) {
      sculpt.rod(0.03, 0.42, steel, 12).at(move(0, 0.48, 0)).pebble([0.075, 0.075, 0.075], [1, 1], lamp(1, 1.3), 18).halo([0, 0, 0.05], 0.5, LIGHTS[1], 0.35);
    } else if (traits.ears === 2) {
      const bowl = Array.from({ length: 9 }, (_, step) => [step / 8, (step / 8) ** 2]).map(([r, h]) => [r * 0.62, h * 0.24]);
      sculpt.rod(0.05, 0.22, steel, 12);
      sculpt.at(chain(move(0, 0.34, 0), forward)).lathe([...bowl.toReversed().map(([r, h]) => [r, h]), ...bowl.map(([r, h]) => [r + 0.02, h - 0.035])], paint, 48);
      sculpt.at(chain(move(0, 0.34, 0.24), forward)).torus(0.63, 0.022, lamp(2, 1.3), 56);
      sculpt.at(chain(move(0, 0.34, 0), forward)).rod(0.018, 0.34, steel, 8);
      sculpt.at(move(0, 0.34, 0.38)).pebble([0.06, 0.06, 0.06], [1, 1], lamp(2, 1.6), 16).halo([0, 0, 0.06], 0.7, LIGHTS[2], 0.45);
    }
  }

  // Nose: a sensor, then a telescopic probe
  const noseZ = spot(0, -0.12);
  sculpt.on(BONE.nose, NOSE).at(forward);
  if (traits.nose === 0) sculpt.lathe([[0.055, -0.1], [0.055, 0.02], [0.04, 0.035], [0, 0.035]], steel, 20);
  else if (traits.nose === 1) {
    sculpt.lathe([[0.12, -0.1], [0.12, 0.06], [0.085, 0.16], [0.06, 0.18]], steel, 28);
    sculpt.lathe([[0.062, 0.175], [0.04, 0.2], [0, 0.205]], lamp(1, 1.2), 24).halo([0, 0.24, 0], 0.4, LIGHTS[1], 0.3);
  } else {
    sculpt.lathe([[0.15, -0.1], [0.15, 0.2], [0.13, 0.23], [0.1, 0.23]], paint, 32);
    sculpt.at(chain(forward, move(0, 0.17, 0))).torus(0.15, 0.014, dark, 32);
    sculpt.on(BONE.nose + 1, NOSE).at(forward).lathe([[0.105, -0.3], [0.105, 0.2], [0.09, 0.22], [0.07, 0.22]], steel, 32);
    sculpt.on(BONE.nose + 2, NOSE).at(forward).lathe([[0.072, -0.3], [0.072, 0.16], [0.11, 0.2], [0.11, 0.27], [0.08, 0.3], [0.06, 0.3]], dark, 32);
    sculpt.lathe([[0.062, 0.298], [0.04, 0.318], [0, 0.325]], lamp(2, 1.6), 24).halo([0, 0.38, 0], 0.75, LIGHTS[2], 0.5);
  }

  // Mouth: a speaker. Its bars move when it can rewrite what you see.
  const mouthY = -0.37;
  const mouthWidth = [0.16, 0.24, 0.34][traits.mouth];
  if (traits.mouth === 2) sculpt.on(BONE.head, MOUTH).at(move(0, mouthY, spot(0, mouthY) - 0.05)).pebble([0.42, 0.155, 0.075], [0.35, 0.45], steel, 32).halo([0, 0, 0.12], 1.05, LIGHTS[2], 0.26);
  for (let bar = 0; bar < BARS; bar++) {
    const thickness = traits.mouth === 2 ? 0.027 : traits.mouth ? 0.02 : 0.021;
    sculpt.on(BONE.bar + bar, MOUTH).pebble([thickness, 0.1, 0.03], [0.3, 0.3], lamp(traits.mouth, traits.mouth === 2 ? 1.5 : 0.9), 12);
  }

  // Hands: they float, like everything the robot can reach without touching
  const handCount = traits.hands;
  for (let hand = 0; hand < handCount; hand++) {
    const first = BONE.hand + (traits.hands === 1 ? 1 : hand) * PER_HAND;
    sculpt.on(first, HANDS).pebble([0.21, 0.075, 0.2], [0.55, 0.6], paint, 28);
    sculpt.at(chain(move(0, 0, -0.2), forward)).lathe([[0.09, -0.16], [0.13, -0.14], [0.13, 0], [0.1, 0.04]], steel, 24);
    sculpt.at(move(0, 0.066, 0)).lathe([[0.085, 0], [0.085, 0.02], [0.06, 0.03], [0, 0.03]], lamp(traits.hands, 1.2), 24).halo([0, 0.06, 0], 0.55, LIGHTS[traits.hands], 0.3);
    for (let finger = 0; finger < 4; finger++) {
      const bone = first + 1 + finger * 2;
      sculpt.on(bone, HANDS).at(forward).rod(0.048, 0.17, dark, 14);
      sculpt.at(chain(move(0, 0, 0.1))).pebble([0.06, 0.055, 0.075], [0.7, 0.7], paint, 16);
      sculpt.on(bone + 1, HANDS).at(turnZ(Math.PI / 2)).lathe([[0, 0.055], [0.05, 0.055], [0.05, -0.055], [0, -0.055]], steel, 16);
      sculpt.at(forward).rod(0.04, 0.17, paint, 14);
    }
  }

  // Hat: the brighter its band, the less we know where the robot comes from
  const hatY = size[1] * (traits.hat === 2 ? 0.47 : 0.6);
  if (traits.hat) {
    const around = size[0] * (1 - (hatY / size[1]) ** (2 / corners[0])) ** (corners[0] / 2) + 0.05;
    const tall = Math.max(0.6, size[1] - hatY + 0.2);
    const brim = around + (traits.hat === 2 ? 0.52 : 0.36);
    const felt = { color: [0.05, 0.055, 0.06], metal: 0.55, rough: 0.38 };
    sculpt.on(BONE.hat, HAT).at(grow(1, 1, size[2] / size[0] + 0.06))
      .lathe([[0, tall * 0.88], [around * 0.35, tall * 0.94], [around * 0.62, tall], [around * 0.8, tall * 0.96], [around * 0.88, tall * 0.84], [around, 0.05], [around + 0.03, 0.02], [brim - 0.1, 0.0], [brim - 0.03, 0.035], [brim, 0.05], [brim, 0.02], [brim - 0.1, -0.035], [around, -0.03]], felt, 72, corners[1])
      .lathe([[around * 0.988 + 0.012, 0.07], [around * 0.975 + 0.016, 0.17]], lamp(traits.hat, traits.hat === 2 ? 1.3 : 0.6), 72, corners[1]);
    if (traits.hat === 2) sculpt.halo([0, 0.12, around + 0.1], 1.4, LIGHTS[2], 0.18);
  }

  /** @param state { time, boot, look: [x, y], alert, tip, pop: number[6] }. `tip` lifts the hat. */
  function pose(state) {
    const t = state.time * look.pace + look.phase;
    const wake = snap(state.boot);
    const bones = new Array(BONES).fill(null);
    const pop = (trait) => grow(Math.max(0.0001, state.pop[trait]));
    const tip = state.tip ?? 0;
    const nod = traits.hat === 2 ? Math.max(0, Math.sin(t * 0.55)) ** 12 : 0;
    const sleepy = traits.eyes === 0 ? 0.1 : 0;

    bones[BONE.base] = move(0, 0, 0);
    const yaw = Math.sin(t * 0.43) * 0.14 + state.look[0] * 0.45;
    const pitch = Math.sin(t * 0.31 + 2) * 0.05 + state.look[1] * 0.26 + sleepy + nod * 0.16 + (1 - state.boot) * 0.5;
    const head = chain(move(0, Math.sin(t * 1.25) * 0.018 - (1 - wake) * 0.35, state.alert * 0.1), turnY(yaw), turnX(pitch), turnZ(Math.sin(t * 0.37 + 1) * 0.045));
    bones[BONE.head] = head;
    bones[BONE.hat] = chain(head, move(0, hatY + (1 - state.boot) * 1.2 + tip * 0.34, -tip * 0.18), turnX((traits.hat === 2 ? 0.17 : -0.1) + nod * 0.13 - tip * 0.5), turnZ(traits.hat === 2 ? -0.05 : 0.07), pop(HAT));

    // Lenses look around quickly, stop, then jump somewhere else, like real eyes.
    const beat = Math.floor(t * 0.9);
    const glance = (step) => [Math.sin(step * 12.9) * 0.36, Math.sin(step * 78.2) * 0.16];
    const jump = clamp((t * 0.9 - beat) * 7);
    const [from, to] = [glance(beat - 1), glance(beat)];
    const scan = traits.eyes === 2 ? 1 : traits.eyes === 1 ? 0.45 : 0;
    const eyeYaw = (from[0] + (to[0] - from[0]) * jump) * scan * (1 - Math.abs(state.look[0]) * 0.6) + state.look[0] * 0.35;
    const eyePitch = (from[1] + (to[1] - from[1]) * jump) * scan + state.look[1] * 0.25;
    const cycle = (t % 4.6) / 4.6;
    const blink = traits.eyes && cycle > 0.955 ? Math.sin(((cycle - 0.955) / 0.045) * Math.PI) : 0;
    const open = [0.02, 0.62, 1.32][traits.eyes] * (1 - blink) * clamp(state.boot * 2 - 1) + (traits.eyes === 2 ? state.alert * 0.12 : traits.eyes ? state.alert * 0.35 : 0);
    for (const eye of [0, 1]) {
      const place = chain(head, move((eye ? 1 : -1) * eyeX, 0.09, eyeZ + (traits.eyes === 2 ? state.alert * 0.06 + Math.sin(t * 2.1) * 0.012 : 0)), pop(EYES));
      bones[BONE.barrel + eye] = place;
      bones[BONE.ball + eye] = chain(place, turnY(eyeYaw), turnX(eyePitch));
      bones[BONE.upper + eye] = multiply(place, turnX(-open));
      bones[BONE.lower + eye] = multiply(place, turnX(open * 0.8));
    }

    for (const ear of [0, 1]) {
      const side = ear ? 1 : -1;
      const sweep = traits.ears === 2 ? Math.sin(t * 0.8 + ear * 1.7) * 0.75 + side * 0.35 : 0;
      const lean = traits.ears === 2 ? -side * 1.02 : -side * ((traits.hat ? 1.3 : 0.5) + Math.sin(t * 2.2 + ear) * 0.05);
      bones[BONE.ear + ear] = chain(head, move(side * (size[0] + 0.03), traits.hat ? -0.2 : 0.03, 0), turnZ(lean), turnY(sweep), pop(EARS));
    }

    const reach = traits.nose === 2 ? 0.13 + Math.sin(t * 1.05) * 0.09 + state.alert * 0.12 : 0;
    const sniff = traits.nose === 2 ? Math.sin(t * 5.3) * 0.022 : 0;
    const nose = chain(head, move(0, -0.12, noseZ - 0.02), turnY(Math.sin(t * 0.7) * 0.12 * (traits.nose === 2)), turnX(0.08 + sniff), pop(NOSE));
    bones[BONE.nose] = nose;
    bones[BONE.nose + 1] = multiply(nose, move(0, 0, 0.12 + reach));
    bones[BONE.nose + 2] = multiply(nose, move(0, 0, 0.26 + reach * 2.1));

    const talk = 0.55 + 0.45 * Math.sin(t * 1.3) * Math.sin(t * 0.47);
    for (let bar = 0; bar < BARS; bar++) {
      const x = (bar / (BARS - 1) - 0.5) * 2 * mouthWidth;
      const middle = 1 - Math.abs(x / mouthWidth) * 0.55;
      const height = traits.mouth === 2 ? 0.18 + talk * middle * (0.55 + 0.55 * Math.sin(t * 11 + bar * 1.9) * Math.sin(t * 6.3 + bar * 0.8)) : traits.mouth ? 0.24 + 0.14 * middle * (1 + Math.sin(t * 2.4 + bar * 0.9)) : 0.13;
      bones[BONE.bar + bar] = chain(head, move(x, mouthY, spot(x, mouthY) + (traits.mouth === 2 ? 0.035 : 0)), pop(MOUTH), grow(1, height, 1));
    }

    for (const hand of [0, 1]) {
      const side = hand ? 1 : -1;
      const first = BONE.hand + hand * PER_HAND;
      const busy = traits.hands === 2;
      const float = Math.sin(t * 1.1 + hand * 2) * 0.05;
      const palm = chain(move(side * (busy ? 0.96 : 1), (busy ? -0.93 : -1.16) + float - (1 - wake) * 0.8, busy ? 0.72 + Math.sin(t * 0.9 + hand * 3) * 0.06 : 0.62), turnY(-side * 0.28), turnZ(side * 0.14 + Math.sin(t * 0.8 + hand) * 0.08), turnX(0.12), pop(HANDS), grow(busy ? 1.12 : 0.92));
      bones[first] = palm;
      for (let finger = 0; finger < 4; finger++) {
        const thumb = finger === 3;
        const play = busy ? 0.5 + 0.5 * Math.sin(t * 3.1 - finger * 0.95 + hand * 2.4) : Math.max(0, Math.sin(t * 2.6 - finger * 0.7)) ** 3;
        const base = thumb ? chain(palm, move(-side * 0.2, -0.01, 0.02), turnY(-side * 0.95)) : chain(palm, move((finger - 1) * 0.135, 0, 0.18), turnY((finger - 1) * 0.13));
        const curl = 0.22 + play * (busy ? 0.55 : 0.35);
        bones[first + 1 + finger * 2] = multiply(base, turnX(curl));
        bones[first + 2 + finger * 2] = chain(base, turnX(curl), move(0, 0, 0.22), turnX(curl * 0.9 + 0.25));
      }
    }
    const flat = new Float32Array(BONES * 16);
    bones.forEach((bone, index) => flat.set(bone, index * 16));
    return flat;
  }

  return { mesh: sculpt.done(), pose };
}
