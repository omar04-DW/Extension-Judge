// One graphics context for the whole page. Browsers limit how many can exist, so
// every picture is drawn here in turn, then copied to its own canvas.

import { identity, lookAt, multiply, normalize, orthographic } from "./math.js";
import { BEAM, HALO, ROBOT, SHADOW } from "./shaders.js";
import { Sculpt } from "./sculpt.js";

const KEY = normalize([-0.5, 0.85, 0.75]);
const SHADOW_SIZE = 1024;

function compile(gl, { vertex, fragment }) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
    throw new Error(gl.getAttachedShaders(program).map((shader) => gl.getShaderInfoLog(shader)).join("\n") || gl.getProgramInfoLog(program));
  }
  const places = {};
  for (let index = 0; index < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); index++) {
    const name = gl.getActiveUniform(program, index).name.replace("[0]", "");
    places[name] = gl.getUniformLocation(program, name);
  }
  return { program, places };
}

export class Renderer {
  /** Throws when the computer has no WebGL 2: the page then shows text instead. */
  constructor() {
    this.canvas = document.createElement("canvas");
    const gl = this.canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!gl) throw new Error("WebGL 2 indisponible");
    this.gl = gl;
    /** True when the processor does the work of a missing graphics card. */
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    this.software = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    this.generation = 0;
    this.canvas.addEventListener("webglcontextlost", (event) => event.preventDefault());
    this.canvas.addEventListener("webglcontextrestored", () => this.prepare());
    this.prepare();
  }

  prepare() {
    const { gl } = this;
    this.generation++;
    this.shadow = compile(gl, SHADOW);
    this.robot = compile(gl, ROBOT);
    this.halo = compile(gl, HALO);
    this.beam = compile(gl, BEAM);
    this.depth = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.depth);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW_SIZE, SHADOW_SIZE);
    for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
    this.target = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.depth, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const light = new Sculpt();
    light.lathe([[1.9, -1.99], [0.35, 5]], { color: [1, 1, 1] }, 48).lathe([[2.9, -1.99], [0, -1.99]], { color: [1, 1, 1] }, 48);
    this.light = this.upload(light.done());
  }

  attribute(place, data, size, stride = 0, offset = 0) {
    const { gl } = this;
    if (data) {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    }
    gl.enableVertexAttribArray(place);
    gl.vertexAttribPointer(place, size, gl.FLOAT, false, stride, offset);
    return gl.getParameter(gl.ARRAY_BUFFER_BINDING);
  }

  upload(mesh) {
    const { gl } = this;
    const body = gl.createVertexArray();
    gl.bindVertexArray(body);
    const buffers = [["points", 3], ["normals", 3], ["paint", 3], ["finish", 4], ["tags", 2]].map(([name, size], place) => this.attribute(place, mesh[name], size));
    const index = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.index, gl.STATIC_DRAW);
    const halos = gl.createVertexArray();
    gl.bindVertexArray(halos);
    buffers.push(index, this.attribute(0, mesh.glows, 4, 40, 0));
    this.attribute(1, null, 4, 40, 16);
    this.attribute(2, null, 2, 40, 32);
    gl.bindVertexArray(null);
    return { body, halos, buffers, count: mesh.index.length, haloCount: mesh.glows.length / 10, generation: this.generation };
  }

  release({ body, halos, buffers, generation }) {
    if (generation !== this.generation) return;
    this.gl.deleteVertexArray(body);
    this.gl.deleteVertexArray(halos);
    for (const buffer of buffers) this.gl.deleteBuffer(buffer);
  }

  /**
   * @param actors [{ gpu, bones, model, score, scoreColor, spots, dim, fade, time }]
   * @param shot { width, height, eye, view, center, span, mirror, beam }
   */
  draw(actors, { width, height, eye, view, center = [0, -0.3, 0], span = 5, mirror = false, beam = null }) {
    const { gl, canvas } = this;
    if (gl.isContextLost()) return false;
    if (canvas.width < width || canvas.height < height) {
      canvas.width = Math.max(canvas.width, width);
      canvas.height = Math.max(canvas.height, height);
    }
    const far = KEY.map((value, axis) => center[axis] + value * 10);
    const light = multiply(orthographic(span, 5, 1, 20), lookAt(far, center));

    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.target);
    gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE);
    gl.disable(gl.SCISSOR_TEST);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.shadow.program);
    gl.uniformMatrix4fv(this.shadow.places.uView, false, light);
    for (const actor of actors) this.body(this.shadow.places, actor, actor.model);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const { places } = this.robot;
    gl.useProgram(this.robot.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.depth);
    gl.uniform1i(places.uShadow, 0);
    gl.uniform3fv(places.uEye, eye);
    gl.uniform3fv(places.uKey, KEY);
    gl.uniformMatrix4fv(places.uView, false, view);
    gl.uniformMatrix4fv(places.uLight, false, light);
    // Drawn upside down under the floor: a cheap and exact reflection.
    if (mirror) {
      gl.uniform1f(places.uMirror, 1);
      const flip = [1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, -3.98, 0, 1];
      for (const actor of actors) this.look(places, actor, multiply(flip, actor.model));
    }
    gl.uniform1f(places.uMirror, 0);
    for (const actor of actors) this.look(places, actor, actor.model);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.depthMask(false);
    if (beam) {
      gl.useProgram(this.beam.program);
      gl.uniformMatrix4fv(this.beam.places.uView, false, view);
      gl.uniformMatrix4fv(this.beam.places.uModel, false, beam.model);
      gl.uniform3fv(this.beam.places.uEye, eye);
      gl.uniform1f(this.beam.places.uPower, beam.power);
      gl.bindVertexArray(this.light.body);
      gl.drawElements(gl.TRIANGLES, this.light.count, gl.UNSIGNED_INT, 0);
    }
    gl.useProgram(this.halo.program);
    gl.uniformMatrix4fv(this.halo.places.uView, false, view);
    gl.uniform1f(this.halo.places.uHeight, height);
    for (const { gpu, bones, model, spots, dim, fade } of actors) {
      if (!gpu.haloCount) continue;
      gl.uniformMatrix4fv(this.halo.places.uBones, false, bones);
      gl.uniformMatrix4fv(this.halo.places.uModel, false, model);
      gl.uniform1fv(this.halo.places.uSpot, spots);
      gl.uniform1f(this.halo.places.uDim, dim);
      gl.uniform1f(this.halo.places.uFade, fade);
      gl.bindVertexArray(gpu.halos);
      gl.drawArrays(gl.POINTS, 0, gpu.haloCount);
    }
    gl.depthMask(true);
    gl.bindVertexArray(null);
    return true;
  }

  look(places, actor, model) {
    const { gl } = this;
    gl.uniform1f(places.uScore, actor.score);
    gl.uniform3fv(places.uScoreColor, actor.scoreColor);
    gl.uniform1fv(places.uSpot, actor.spots);
    gl.uniform1f(places.uDim, actor.dim);
    gl.uniform1f(places.uFade, actor.fade);
    gl.uniform1f(places.uTime, actor.time);
    this.body(places, actor, model);
  }

  body(places, { gpu, bones }, model = identity()) {
    const { gl } = this;
    gl.uniformMatrix4fv(places.uBones, false, bones);
    gl.uniformMatrix4fv(places.uModel, false, model);
    gl.bindVertexArray(gpu.body);
    gl.drawElements(gl.TRIANGLES, gpu.count, gl.UNSIGNED_INT, 0);
  }

  /** Copies the finished picture. */
  copyTo(context, width, height) {
    context.globalCompositeOperation = "copy";
    context.drawImage(this.canvas, 0, this.canvas.height - height, width, height, 0, 0, width, height);
  }
}
