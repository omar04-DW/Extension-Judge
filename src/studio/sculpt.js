// Builds shapes as triangles. Everything ends up in one mesh, where each point
// knows its material, the bone that moves it and the trait it belongs to.

import { apply, identity, normalize } from "./math.js";

const power = (value, exponent) => Math.sign(value) * Math.abs(value) ** exponent;

export class Sculpt {
  /** @param fineness 1 for every facet, 0.5 for half as many in each direction */
  constructor(fineness = 1) {
    this.fineness = fineness;
    this.points = [];
    this.normals = [];
    this.paint = [];
    this.finish = [];
    this.tags = [];
    this.index = [];
    this.glows = [];
    this.pen = { bone: 0, trait: 9, at: identity() };
  }

  /** Everything added after this call follows this bone and this trait. */
  on(bone, trait = 9) {
    this.pen = { bone, trait, at: identity() };
    return this;
  }

  at(matrix) {
    this.pen.at = matrix;
    return this;
  }

  /** @param material { color, metal, rough, glow, kind } */
  add(point, normal, material) {
    const { at, bone, trait } = this.pen;
    this.points.push(...apply(at, point).slice(0, 3));
    this.normals.push(...normalize(apply(at, normal, 0)));
    this.paint.push(...material.color);
    this.finish.push(material.metal ?? 0, material.rough ?? 0.5, material.glow ?? 0, material.kind ?? 0);
    this.tags.push(bone, trait);
    return this.points.length / 3 - 1;
  }

  grid(columns, rows, build) {
    columns = Math.max(8, Math.round(columns * this.fineness));
    if (rows > 1) rows = Math.max(6, Math.round(rows * this.fineness));
    const first = this.points.length / 3;
    for (let row = 0; row <= rows; row++) for (let column = 0; column <= columns; column++) build(column / columns, row / rows);
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const a = first + row * (columns + 1) + column;
        const b = a + columns + 1;
        this.index.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
    return this;
  }

  /** From a ball (1, 1) to a box with soft edges (0.3, 0.3). */
  pebble([rx, ry, rz], [e1, e2], material, detail = 40, [from, to] = [0, 1]) {
    return this.grid(detail, Math.round(detail * 0.7), (u, v) => {
      const [a, b] = [(u * 2 - 1) * Math.PI, (from + (to - from) * v - 0.5) * Math.PI];
      const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.max(0, Math.cos(b)), Math.sin(b)];
      const ring = power(cb, e1);
      const slope = power(cb, 2 - e1);
      this.add([rx * ring * power(sa, e2), ry * power(sb, e1), rz * ring * power(ca, e2)],
        [(slope * power(sa, 2 - e2)) / rx, power(sb, 2 - e1) / ry, (slope * power(ca, 2 - e2)) / rz], material);
    });
  }

  /** Turns a profile [radius, height] around the vertical axis. Sharp corners stay sharp.
   *  Below 1, `roundness` turns the circle into a square with soft corners. */
  lathe(profile, material, detail = 48, roundness = 1) {
    const facing = profile.slice(1).map(([r, y], index) => normalize([y - profile[index][1], profile[index][0] - r, 0]));
    const soft = (a, b) => (b && a[0] * b[0] + a[1] * b[1] > 0.75 ? normalize([a[0] + b[0], a[1] + b[1], 0]) : a);
    facing.forEach((normal, index) => {
      const ends = [soft(normal, facing[index - 1]), soft(normal, facing[index + 1])];
      this.grid(detail, 1, (u, v) => {
        const angle = u * Math.PI * 2;
        const [r, y] = profile[index + v];
        const [out, up] = ends[v];
        const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
        this.add([r * power(sin, roundness), y, r * power(cos, roundness)], [out * power(sin, 2 - roundness), up, out * power(cos, 2 - roundness)], material);
      });
    });
    return this;
  }

  torus(radius, thickness, material, detail = 48) {
    return this.grid(detail, 10, (u, v) => {
      const [a, b] = [u * Math.PI * 2, v * Math.PI * 2];
      const out = Math.cos(b);
      this.add([(radius + thickness * out) * Math.sin(a), thickness * Math.sin(b), (radius + thickness * out) * Math.cos(a)], [out * Math.sin(a), Math.sin(b), out * Math.cos(a)], material);
    });
  }

  /** A rounded rod along the vertical axis, starting at the origin. */
  rod(radius, length, material, detail = 16) {
    const cap = [0, 0.38, 0.71, 0.92, 1].map((r) => [r, Math.sqrt(1 - r * r)]);
    return this.lathe([...cap.map(([r, h]) => [r * radius, -h * radius]), ...cap.toReversed().map(([r, h]) => [r * radius, length + h * radius])], material, detail);
  }

  /** A soft halo in front of a light. */
  halo(point, size, color, strength) {
    const { at, bone, trait } = this.pen;
    this.glows.push(...apply(at, point).slice(0, 3), size, ...color, strength, bone, trait);
    return this;
  }

  done() {
    return {
      points: new Float32Array(this.points), normals: new Float32Array(this.normals), paint: new Float32Array(this.paint),
      finish: new Float32Array(this.finish), tags: new Float32Array(this.tags), index: new Uint32Array(this.index), glows: new Float32Array(this.glows),
    };
  }
}
