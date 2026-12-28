// Runs the show: decides which pictures are on screen, moves the robots, and
// slows down by itself when the computer cannot follow.

import { TRAITS } from "../lib/permissions.js";
import { h } from "../ui/dom.js";
import { apply, chain, clamp, ease, lookAt, mix, move, multiply, perspective, smooth, turnY } from "./math.js";
import { Renderer } from "./renderer.js";
import { build, buildEmpty, lightOf, TRAIT_ORDER } from "./robot.js";

const FROZEN = 2.6;
const views = new Set();
const pointer = { x: 0, y: 0, last: -1e9 };
const memory = new Map();
const models = new Map();

let renderer;
let motion = !matchMedia("(prefers-reduced-motion: reduce)").matches;
let handle = 0;
let count = 0;
let previous = 0;
let buildsLeft = 0;
/** 0 is the best picture, 2 the lightest one, 3 stands still. */
let tier = 0;
let slow = 0;

const NOBODY = { eyes: 0, ears: 0, nose: 0, mouth: 0, hands: 0, hat: 0 };

function engine() {
  if (renderer === undefined) {
    try {
      renderer = new Renderer();
      if (renderer.software) tier = 3;
    } catch {
      renderer = null;
    }
  }
  return renderer;
}

export function setMotion(wanted) {
  motion = wanted && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.documentElement.classList.toggle("still", !motion);
  wake();
}

export const hasMotion = () => motion;
const moving = () => motion && tier < 3;

/** Asks for one new picture, of this view or of all of them. */
export function wake(view) {
  for (const each of view ? [view] : views) each.dirty = true;
  if (!handle && views.size) handle = requestAnimationFrame(frame);
}

function modelOf(id, traits) {
  const key = `${id}|${TRAIT_ORDER.map((name) => traits[name]).join("")}`;
  let model = models.get(key);
  if (!model) {
    if (buildsLeft <= 0) return null;
    buildsLeft--;
    // Every facet costs time when the processor draws alone.
    const fineness = renderer.software ? 0.5 : 1;
    model = id ? build(id, traits, fineness) : buildEmpty(fineness);
    models.set(key, model);
  }
  if (!model.gpu || model.gpu.generation !== renderer.generation) model.gpu = renderer.upload(model.mesh);
  model.used = count;
  return model;
}

function tidy() {
  if (models.size <= 48) return;
  for (const [key, model] of models) {
    if (count - model.used < 240) continue;
    renderer.release(model.gpu);
    models.delete(key);
  }
}

function frame(now) {
  handle = 0;
  const gap = now - previous;
  previous = now;
  count++;
  buildsLeft = 2;
  const weight = gap > 120 ? 0.25 : 0.04;
  if (gap < 2000) slow = slow * (1 - weight) + (gap > 30 ? weight : 0);
  // A computer without a real graphics card ends up with still pictures.
  if (slow > 0.8 && moving()) {
    tier++;
    slow = 0;
    for (const view of views) view.dirty = true;
  }
  const live = moving();
  const dt = live ? clamp(gap / 1000, 0.001, 0.05) : 0.05;
  let shown = 0;
  let missing = false;
  for (const view of views) {
    if (!view.element.isConnected) {
      // A page redrawn twice in a row can drop a picture that was never shown.
      if (view.attached || ++view.waited > 60) forget(view);
      continue;
    }
    view.attached = true;
    if (!view.visible) continue;
    shown++;
    // A still picture is drawn once, then left alone.
    if (!live && !view.dirty) continue;
    // Small pictures move at half speed: nobody sees it, the battery does.
    if (live && (view.small || tier === 2) && (count + shown) % 2) continue;
    if (view.draw(now, view.small || tier === 2 ? dt * 2 : dt) === false) missing = true;
    else view.dirty = false;
  }
  tidy();
  if ((live && shown) || missing) handle = requestAnimationFrame(frame);
}

const sizes = new ResizeObserver((entries) => {
  for (const { target, contentRect } of entries) {
    const view = target.view;
    if (!view) continue;
    Object.assign(view, { width: contentRect.width, height: contentRect.height });
    wake(view);
  }
});

const screen = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    if (!target.view) continue;
    target.view.visible = isIntersecting;
    if (isIntersecting) wake(target.view);
  }
}, { rootMargin: "80px" });

function watch(view) {
  view.canvas.view = view;
  views.add(view);
  sizes.observe(view.canvas);
  screen.observe(view.canvas);
}

function forget(view) {
  views.delete(view);
  sizes.unobserve(view.canvas);
  screen.unobserve(view.canvas);
}

addEventListener("pointermove", (event) => {
  if (event.pointerType !== "touch") Object.assign(pointer, { x: event.clientX, y: event.clientY, last: performance.now() });
}, { passive: true });
document.addEventListener("visibilitychange", () => wake());

/** Where the robot looks: at the pointer, or straight ahead when it rests. */
function gaze(state, canvas, now, dt, centerX = 0.5) {
  let [x, y] = [0, 0];
  // Being examined: it looks straight ahead.
  if (state.dim < 0.2 && now - pointer.last < 4000) {
    const box = canvas.getBoundingClientRect();
    x = clamp((pointer.x - box.left - box.width * centerX) / (innerWidth * 0.45), -1, 1);
    y = clamp((pointer.y - box.top - box.height * 0.4) / (innerHeight * 0.6), -1, 1);
  }
  state.look = [ease(state.look[0], x, 5, dt), ease(state.look[1], y, 5, dt)];
}

const newState = () => ({ boot: 0, score: 0, look: [0, 0], alert: 0, pop: [1, 1, 1, 1, 1, 1], spots: new Float32Array(6), dim: 0, tip: 0, camera: null, time: 0 });

class View {
  constructor(element, canvas) {
    Object.assign(this, { element, canvas, context: canvas.getContext("2d"), width: 0, height: 0, visible: false, attached: false, waited: 0, small: false, dirty: true });
  }

  /** The size of the picture in real pixels, or null when there is nothing to draw. */
  fit() {
    if (this.width < 2 || this.height < 2) return null;
    const ratio = Math.min(devicePixelRatio || 1, [2, 1.25, 1, renderer.software ? 0.75 : 1][tier]);
    const [width, height] = [Math.round(this.width * ratio), Math.round(this.height * ratio)];
    if (this.canvas.width !== width || this.canvas.height !== height) Object.assign(this.canvas, { width, height });
    return [width, height];
  }
}

/** Where the camera goes to show one trait: height, distance, turn. */
const CLOSER = { eyes: [0.02, 0.6, 0.24], ears: [0, 0.84, 0.3], nose: [-0.1, 0.62, -0.1], mouth: [-0.3, 0.56, 0.24], hands: [-0.9, 0.86, 0.3], hat: [0.5, 0.78, 0.1] };
const WIDE = [-0.36, 1, 0];

class Bust extends View {
  constructor(element, canvas, options) {
    super(element, canvas);
    Object.assign(this, options);
    this.wanted = this.traits;
    if (!memory.has(this.key)) memory.set(this.key, newState());
    this.state = memory.get(this.key);
    if (memory.size > 200) memory.delete(memory.keys().next().value);
    this.wait = this.delay ?? 0;
    this.spin = this.spinSpeed = 0;
    if (this.orbit) this.drag();
  }

  /** Changes the robot in front of the user: old parts fold in, new ones grow. */
  show(traits, score) {
    this.wanted = traits;
    this.score = score;
    wake(this);
  }

  drag() {
    let from = null;
    this.canvas.addEventListener("pointerdown", (event) => {
      from = event.clientX;
      this.canvas.setPointerCapture(event.pointerId);
    });
    this.canvas.addEventListener("pointermove", (event) => {
      if (from === null) return;
      this.spinSpeed = (event.clientX - from) * 0.011;
      this.spin += this.spinSpeed;
      from = event.clientX;
      wake(this);
    });
    for (const name of ["pointerup", "pointercancel"]) this.canvas.addEventListener(name, () => { from = null; });
  }

  step(now, dt) {
    const { state } = this;
    if (!moving()) {
      Object.assign(state, { boot: 1, time: FROZEN, score: this.score, look: [0, 0], alert: 0, pop: [1, 1, 1, 1, 1, 1] });
      this.traits = this.wanted;
    } else {
      state.time += dt;
      this.wait -= dt;
      if (this.wait <= 0) state.boot = clamp(state.boot + dt / 1.1);
      state.score = ease(state.score, this.wait <= 0 ? this.score : 0, 3.2, dt);
      state.alert = ease(state.alert, (this.host ??= this.element.closest("[data-hover]") ?? this.element).matches(":hover") ? 1 : 0, 7, dt);
      gaze(state, this.canvas, now, dt);
      const changing = TRAIT_ORDER.filter((name) => this.wanted[name] !== this.traits[name]);
      if (changing.length) {
        let folded = true;
        TRAIT_ORDER.forEach((name, index) => {
          if (changing.includes(name)) state.pop[index] = clamp(state.pop[index] - dt * 4);
          folded &&= !changing.includes(name) || state.pop[index] === 0;
        });
        if (folded) this.traits = this.wanted;
      } else state.pop = state.pop.map((size, index) => clamp(size + dt * (1.7 - index * 0.12)));
      if (Math.abs(this.spinSpeed) > 0.0005) this.spinSpeed *= Math.exp(-4 * dt);
    }
    const chosen = this.element.closest("[data-spot]")?.dataset.spot ?? "";
    const speed = moving() ? 6 : 1000;
    state.dim = ease(state.dim, chosen ? 1 : 0, speed, dt);
    TRAIT_ORDER.forEach((name, index) => { state.spots[index] = ease(state.spots[index], name === chosen ? 1 : 0, speed, dt); });
    // The hat hides the eyes: it goes up when another part is examined.
    state.tip = ease(state.tip, chosen && chosen !== "hat" ? 1 : 0, speed, dt);
    const goal = CLOSER[chosen] ?? WIDE;
    state.camera = state.camera ? state.camera.map((value, index) => ease(value, goal[index], moving() ? 4.5 : 1000, dt)) : [...goal];
  }

  draw(now, dt) {
    const size = this.fit();
    if (!size) return true;
    this.step(now, dt);
    const model = modelOf(this.id, this.traits);
    if (!model) return false;
    const { state } = this;
    const [width, height] = size;
    const [aim, near, turn] = state.camera;
    const growing = state.pop.map((value) => (value >= 1 ? 1 : value * (1 + Math.sin(value * Math.PI) * 0.35)));
    // Narrow pictures step back, so that ears and hands stay in the frame.
    const distance = (this.orbit ? 9.4 : 8.7) * near * Math.max(1, 0.8 / (width / height));
    const eye = [0, aim + 0.36 * near + (1 - near) * 0.05 + 0.75 * near, distance];
    const view = multiply(perspective(0.46, width / height, 0.5, 40), lookAt(eye, [0, aim, 0]));
    const drawn = renderer.draw([{
      gpu: model.gpu, bones: model.pose({ ...state, pop: growing }), model: turnY(-0.42 + turn + this.spin),
      score: state.score / 100, scoreColor: lightOf(this.score), spots: state.spots, dim: state.dim, fade: 1, time: state.time,
    }], { width, height, eye, view, mirror: Boolean(this.orbit), beam: this.orbit ? { model: move(0, 0, 0), power: 1 - state.dim * 0.7 } : null });
    if (drawn) renderer.copyTo(this.context, width, height);
    return true;
  }
}

const describe = (traits) => Object.entries(TRAITS).map(([name, { levels }]) => levels[traits[name]].toLowerCase()).join(", ");

/** Without a graphics card, six bars say the same thing. */
const plain = (traits) => h("div", { class: "plain", "aria-hidden": "true" }, TRAIT_ORDER.map((name) => h("i", { "data-level": traits[name] })));

/**
 * One robot.
 * @param options { key, label, from, small, orbit, delay }
 * @returns {{ element: HTMLElement, show: (traits: object, score: number) => void }}
 */
export function bust(id, traits, score, options = {}) {
  const canvas = h("canvas", { "aria-hidden": "true" });
  const element = h("div", options.label ? { class: "bust", role: "img" } : { class: "bust", "aria-hidden": "true" }, canvas);
  const tell = (now) => {
    for (const [name, level] of Object.entries(now)) element.dataset[name] = level;
    if (options.label) element.setAttribute("aria-label", `Portrait de ${options.label} : ${describe(now)}`);
  };
  tell(traits);
  if (!engine()) {
    element.replaceChildren(plain(traits));
    return { element, show: (now) => { tell(now); element.replaceChildren(plain(now)); } };
  }
  element.classList.toggle("lit", Boolean(options.orbit));
  const view = new Bust(element, canvas, { key: `${id}/${options.key ?? ""}`, id, traits: options.from ?? traits, score, ...options });
  if (options.from) view.show(traits, score);
  watch(view);
  return { element, show: (now, value) => { tell(now); view.show(now, value); } };
}

/** An empty pedestal. `show(score)` fills its ring. */
export function emptyBust(options = {}) {
  const canvas = h("canvas", null);
  const element = h("div", { class: "bust lit", "aria-hidden": "true" }, canvas);
  if (!engine()) return { element, show: () => {} };
  const view = new Bust(element, canvas, { key: "/empty", id: "", traits: NOBODY, score: 0, ...options });
  watch(view);
  return { element, show: (score) => view.show(NOBODY, score) };
}

const SPACE = 0.47;
const RADIUS = 6.4;

class Tribunal extends View {
  constructor(element, canvas, people, onfocus, onopen) {
    super(element, canvas);
    Object.assign(this, { people, onfocus, target: 0, at: motion ? -1.4 : 0, held: false });
    this.states = people.map(({ id }) => {
      const key = `${id}/tribunal`;
      if (!memory.has(key)) memory.set(key, newState());
      return memory.get(key);
    });
    if (this.states.some((state) => state.boot >= 1)) this.at = 0;
    let start = null;
    canvas.addEventListener("pointerdown", (event) => {
      start = { x: event.clientX, at: this.target, moved: false };
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener("pointermove", (event) => {
      if (!start) return;
      const shift = event.clientX - start.x;
      start.moved ||= Math.abs(shift) > 6;
      if (start.moved) this.focus(Math.round(start.at - shift / 180));
    });
    canvas.addEventListener("pointerup", (event) => {
      const picked = start && !start.moved ? this.pick(event) : -1;
      start = null;
      if (picked < 0) return;
      if (picked === this.target) onopen(people[picked]);
      else this.focus(picked);
    });
    canvas.addEventListener("pointercancel", () => { start = null; });
  }

  focus(index) {
    const next = clamp(index, 0, this.people.length - 1);
    if (next === this.target) return;
    this.target = next;
    this.onfocus(next);
    wake(this);
  }

  /** The robot under the pointer. */
  pick(event) {
    const box = this.canvas.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 2 - 1;
    let best = [-1, 0.22];
    this.people.forEach((_, index) => {
      const [px, , , w] = apply(this.view ?? [], apply(this.place(index), [0, 0, 0]));
      const distance = Math.abs(px / w - x);
      if (distance < best[1]) best = [index, distance];
    });
    return best[0];
  }

  place(index) {
    const angle = (index - this.at) * SPACE;
    return chain(move(Math.sin(angle) * RADIUS, 0, (Math.cos(angle) - 1) * RADIUS), turnY(-angle * 0.55 - 0.22));
  }

  draw(now, dt) {
    const size = this.fit();
    if (!size) return true;
    const [width, height] = size;
    this.at = moving() ? ease(this.at, this.target, 4.2, dt) : this.target;
    const wide = this.width > 860;
    const actors = [];
    let ready = true;
    this.people.forEach(({ id, traits, score }, index) => {
      const away = Math.abs(index - this.at);
      if (away > 3.4) return;
      const state = this.states[index];
      if (moving()) {
        state.time += dt;
        if (away < 2.6) state.boot = clamp(state.boot + dt / 1.2);
        state.score = ease(state.score, state.boot > 0.3 ? score : 0, 3, dt);
        state.alert = ease(state.alert, index === this.target ? 0.6 : 0, 5, dt);
        gaze(state, this.canvas, now, dt, wide ? 0.68 : 0.5);
      } else Object.assign(state, { time: FROZEN, boot: 1, score, look: [0, 0] });
      const model = modelOf(id, traits);
      if (!model) {
        ready = false;
        return;
      }
      actors.push({
        gpu: model.gpu, bones: model.pose(state), model: this.place(index), score: state.score / 100, scoreColor: lightOf(score),
        spots: state.spots, dim: 0.62 * smooth(0, 1, away), fade: 1 - smooth(2.2, 3.3, away), time: state.time,
      });
    });
    const eye = [0, 1.15, mix(11.4, 10.4, clamp(width / height - 1))];
    this.view = multiply(perspective(0.44, width / height, 0.5, 60, wide ? 0.36 : 0), lookAt(eye, [0, -0.68, 0]));
    // Far robots first: a fading one must not hide what stands behind it.
    actors.sort((a, b) => a.model[14] - b.model[14]);
    if (renderer.draw(actors, { width, height, eye, view: this.view, span: 8, mirror: true, beam: { model: move(0, 0, 0), power: 1.15 } })) renderer.copyTo(this.context, width, height);
    return ready;
  }
}

/**
 * All the accused, side by side on a round floor.
 * @param people [{ id, traits, score }]
 * @returns {{ element: HTMLElement, focus: (index: number) => void } | null} null without WebGL
 */
export function tribunal(people, { onfocus, onopen }) {
  if (!engine()) return null;
  const canvas = h("canvas", { "aria-hidden": "true" });
  const element = h("div", { class: "floor" }, canvas);
  const view = new Tribunal(element, canvas, people, onfocus, onopen);
  watch(view);
  return { element, focus: (index) => view.focus(index) };
}
