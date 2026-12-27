// Studio lighting on the graphics card: two large soft lights, a rim light, real
// shadows, and reflections of the room in the glass and the metal.

import { BONES } from "./robot.js";

const SKIN = `#version 300 es
precision highp float;
uniform mat4 uBones[${BONES}];
uniform mat4 uModel, uView;
`;

export const SHADOW = {
  vertex: `${SKIN}
layout(location=0) in vec3 aPoint;
layout(location=4) in vec2 aTag;
void main() { gl_Position = uView * uModel * uBones[int(aTag.x)] * vec4(aPoint, 1.); }`,
  fragment: `#version 300 es
precision mediump float;
void main() {}`,
};

export const ROBOT = {
  vertex: `${SKIN}
uniform mat4 uLight;
layout(location=0) in vec3 aPoint;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec3 aPaint;
layout(location=3) in vec4 aFinish;
layout(location=4) in vec2 aTag;
out vec3 vWorld, vNormal, vLocal, vPaint;
out vec4 vShade;
flat out vec4 vFinish;
flat out float vTrait;
void main() {
  mat4 bone = uModel * uBones[int(aTag.x)];
  vec4 world = bone * vec4(aPoint, 1.);
  vWorld = world.xyz;
  vNormal = mat3(bone) * aNormal;
  vLocal = aPoint;
  vPaint = aPaint;
  vFinish = aFinish;
  vTrait = aTag.y;
  vShade = uLight * world;
  gl_Position = uView * world;
}`,
  fragment: `#version 300 es
precision highp float;
precision highp sampler2DShadow;
uniform sampler2DShadow uShadow;
uniform vec3 uEye, uKey, uScoreColor;
uniform float uScore, uTime, uDim, uMirror, uFade;
uniform float uSpot[6];
in vec3 vWorld, vNormal, vLocal, vPaint;
in vec4 vShade;
flat in vec4 vFinish;
flat in float vTrait;
out vec4 color;

const float PI = 3.14159265;

float softbox(vec3 r, vec3 dir, vec2 size, float blur) {
  float d = dot(r, dir);
  if (d <= 0.) return 0.;
  vec3 right = normalize(cross(vec3(0., 1., 0.), dir));
  vec2 p = abs(vec2(dot(r, right), dot(r, cross(dir, right))) / d);
  vec2 q = 1. - smoothstep(max(size - blur, 0.), size + blur, p);
  return q.x * q.y;
}

vec3 room(vec3 r, float rough) {
  float blur = mix(.03, 1.1, rough);
  vec3 c = mix(vec3(.012, .014, .016), vec3(.075, .088, .092), smoothstep(-.5, 1., r.y));
  c += vec3(1., .97, .92) * 2.6 * softbox(r, normalize(vec3(-.65, .75, .75)), vec2(.42, .3), blur) * (1. - rough * .55);
  c += vec3(.72, .92, 1.) * 1.9 * softbox(r, normalize(vec3(1., .2, .35)), vec2(.1, .8), blur) * (1. - rough * .5);
  c += vec3(.8, .95, 1.) * 1.6 * softbox(r, normalize(vec3(-.9, .35, -.8)), vec2(.3, .8), blur);
  return c;
}

float shadow() {
  vec3 p = vShade.xyz / vShade.w * .5 + .5;
  if (any(lessThan(p, vec3(0.))) || any(greaterThan(p, vec3(1.)))) return 1.;
  vec2 texel = 1.4 / vec2(textureSize(uShadow, 0));
  float light = 0.;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) light += texture(uShadow, vec3(p.xy + vec2(x, y) * texel, p.z - .0022));
  return light / 9.;
}

// ACES filmic curve, so bright lights keep their colour.
vec3 film(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }

void main() {
  vec3 V = normalize(uEye - vWorld);
  vec3 N = normalize(vNormal);
  vec3 flatNormal = cross(dFdx(vWorld), dFdy(vWorld));
  if (dot(flatNormal, V) < 0.) flatNormal = -flatNormal;
  if (dot(N, flatNormal) < 0.) N = -N;

  float metal = vFinish.x, rough = vFinish.y, glow = vFinish.z;
  vec3 paint = vPaint;
  vec3 light = vec3(0.);
  if (vFinish.w > 1.5) {
    // The ring of the pedestal, filled like a dial, starting at the front.
    float turn = fract(atan(vLocal.x, vLocal.z) / (2. * PI) + 1.);
    float lit = 1. - smoothstep(uScore - .004, uScore + .004, turn);
    float mark = smoothstep(.06, .1, abs(fract(turn * 50.) - .5) * 2. );
    paint = vec3(.02);
    light = mix(vec3(.018, .022, .022), uScoreColor * 1.7, lit) * mark;
  } else if (vFinish.w > .5) {
    // A lens: dark pupil, a bright iris with blades, a dark edge.
    vec3 p = normalize(vLocal);
    float r = length(p.xy) + step(p.z, 0.) * 2.;
    float blades = .72 + .28 * sin(atan(p.y, p.x) * 9. + uTime * .6);
    float pupil = .26 + .035 * sin(uTime * 1.9);
    float iris = smoothstep(pupil, pupil + .05, r) * (1. - smoothstep(.62, .72, r));
    float rim = smoothstep(.6, .64, r) * (1. - smoothstep(.68, .72, r));
    light = vPaint * glow * (iris * blades * 1.5 + rim * 1.2 + (1. - smoothstep(0., .09, r)) * 1.6);
    paint = vec3(.006);
    metal = .1;
  } else if (glow > 0.) {
    light = vPaint * glow * 1.7;
    paint = vPaint * .12;
  }

  float facing = max(dot(N, V), 0.);
  vec3 base = mix(vec3(.04), paint, metal);
  vec3 fresnel = base + (max(vec3(1. - rough), base) - base) * pow(1. - facing, 5.);
  float shade = shadow();
  float key = max(dot(N, uKey), 0.) * shade;
  vec3 diffuse = paint * (1. - metal) * (key * vec3(1., .96, .9) * 1.55 + mix(vec3(.05, .055, .06), vec3(.2, .23, .25), N.y * .5 + .5));
  diffuse += paint * (1. - metal) * vec3(.6, .85, 1.) * .5 * pow(max(dot(N, normalize(vec3(.9, .1, .1))), 0.), 1.5);
  vec3 H = normalize(uKey + V);
  float a = rough * rough + .01;
  float nh = max(dot(N, H), 0.);
  float spread = a * a / (PI * pow(nh * nh * (a * a - 1.) + 1., 2.));
  vec3 shine = fresnel * room(reflect(-V, N), rough) * mix(.45, 1., shade) + fresnel * min(spread, 12.) * key * .3;
  // Painted shells carry a thin layer of varnish.
  if (metal < .2 && glow == 0.) shine += (.04 + .5 * pow(1. - facing, 5.)) * room(reflect(-V, N), .06) * .55;

  float chosen = vTrait < 5.5 ? uSpot[int(vTrait)] : 0.;
  float quiet = mix(1., .2, uDim * (1. - chosen));
  light *= mix(quiet, 1., chosen);
  // Lights are added after the film curve, and keep their hue when they are too bright.
  float peak = max(light.r, max(light.g, light.b));
  light = light / max(peak, 1.) + .1 * max(peak - 1.2, 0.);
  vec3 c = min(film((diffuse + shine) * quiet) + light, 1.);
  c = pow(c, vec3(1. / 2.2));
  float alpha = uFade;
  if (uMirror > .5) alpha *= .3 * exp(-max(-2. - vWorld.y, 0.) * 1.5);
  color = vec4(c * alpha, alpha);
}`,
};

export const HALO = {
  vertex: `${SKIN}
uniform float uHeight, uDim, uFade;
uniform float uSpot[6];
layout(location=0) in vec4 aPoint;
layout(location=1) in vec4 aColor;
layout(location=2) in vec2 aTag;
out vec4 vColor;
void main() {
  mat4 bone = uModel * uBones[int(aTag.x)];
  float size = length(bone[0].xyz);
  gl_Position = uView * bone * vec4(aPoint.xyz, 1.);
  gl_PointSize = clamp(uHeight * aPoint.w * size / gl_Position.w * 1.9, 0., 900.);
  vColor = vec4(aColor.rgb, aColor.a * uFade * mix(1., .05, uDim * (1. - uSpot[int(aTag.y)])));
}`,
  fragment: `#version 300 es
precision mediump float;
in vec4 vColor;
out vec4 color;
void main() {
  float d = length(gl_PointCoord - .5) * 2.;
  float light = pow(max(1. - d, 0.), 2.4) * vColor.a;
  color = vec4(vColor.rgb * light, 0.);
}`,
};

/** The beam above the accused and its pool of light on the floor. */
export const BEAM = {
  vertex: `#version 300 es
precision highp float;
uniform mat4 uView, uModel;
layout(location=0) in vec3 aPoint;
layout(location=1) in vec3 aNormal;
out vec3 vWorld, vNormal, vLocal;
void main() {
  vec4 world = uModel * vec4(aPoint, 1.);
  vWorld = world.xyz; vNormal = aNormal; vLocal = aPoint;
  gl_Position = uView * world;
}`,
  fragment: `#version 300 es
precision highp float;
uniform vec3 uEye;
uniform float uPower;
in vec3 vWorld, vNormal, vLocal;
out vec4 color;
void main() {
  float light;
  if (abs(vNormal.y) > .9) light = pow(max(1. - length(vLocal.xz) / 2.9, 0.), 2.) * .34;
  else {
    float edge = abs(dot(normalize(vNormal), normalize(uEye - vWorld)));
    light = pow(edge, 2.6) * smoothstep(-2., 1.2, vLocal.y) * (1. - smoothstep(2.4, 5., vLocal.y)) * .12;
  }
  color = vec4(vec3(.8, .93, .92) * light * uPower, 0.);
}`,
};
