// One material for everything that is built. It draws brick, siding, roof shingles, glass and so on by itself (GLSL, the language of the graphics card),
// so no pictures are needed and it stays sharp up close. kit.js says for each side of a building which of them it is.
import * as THREE from 'three';
import { METRE } from './world.js';

export const PLAIN = 0, SIDING = 1, BRICK = 2, SHINGLES = 3, ROUGH = 4, GLASS = 5, ASPHALT = 6, GRAVEL = 7, PLANKS = 8, RIBS = 9, SIGN = 10, STRIPES = 11, LEAVES = 12, LAMP = 13, BLINK = 14;

const proto = THREE.MeshStandardMaterial.prototype;
/** A material with extra code. `name` has to be different for every kind. */
export function special(name, options, { uniforms = {}, vertexTop = '', shape = '', vertex = '', top = '', color = '', rough = '', normal = '', glow = '' }) {
  const material = new THREE.MeshStandardMaterial(options);
  material.onBeforeCompile = function (shader, renderer) {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('void main() {', `${vertexTop}\nvoid main() {`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${shape}`).replace('#include <project_vertex>', `#include <project_vertex>\n${vertex}`);
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `${NOISE}\n${top}\nvoid main() {`)
      .replace('#include <color_fragment>', color)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${rough}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${normal}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${glow}`);
    proto.onBeforeCompile.call(this, shader, renderer);      // what Spritez itself does with every material
  };
  material.customProgramCacheKey = function () { return `${name} ${proto.customProgramCacheKey.call(this)}`; };
  return material;
}

const NOISE = `
  float kLuck(vec2 p) { vec3 a = fract(vec3(p.xyx) * 0.1031); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); }
  float kNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(kLuck(i), kLuck(i + vec2(1, 0)), f.x), mix(kLuck(i + vec2(0, 1)), kLuck(i + vec2(1, 1)), f.x), f.y); }
  float kCloud(vec2 p) { return kNoise(p) * 0.55 + kNoise(p * 2.13 + 7.7) * 0.3 + kNoise(p * 4.7 + 3.1) * 0.15; }
  // Thin lines that repeat. Far away many of them share one pixel, and there it is simply a little darker.
  float kLine(float at, float every, float wide, float soft) { float d = abs(fract(at / every - 0.5) - 0.5) * every; return mix(1.0 - smoothstep(wide * 0.5, wide * 0.5 + soft, d), wide / every, smoothstep(0.2, 0.5, soft / every)); }
  // Turns the surface a little, as if it had this height (in metres).
  vec3 kBump(vec3 n, vec3 spot, float high) { vec3 a = dFdx(spot), b = dFdy(spot), r = cross(b, n), s = cross(n, a); float k = dot(a, r); return normalize(abs(k) * n - sign(k) * (dFdx(high) * r + dFdy(high) * s)); }`;

const LOOK = `
  vec3 kInk = vColor.rgb; int kKind = int(kLook.x + 0.5), kSlot = int(kLook.y + 0.5);
  if (kKind != ${GLASS}) kInk = kSlot == 1 ? kPaintA : kSlot == 2 ? kPaintB : kSlot == 3 ? kPaintC : kInk;
  vec2 kAt = kUv; vec2 kSoft = max(fwidth(kUv), vec2(1e-4)); float kRough = 0.85, kHigh = 0.0, kTone = 1.0; vec3 kGlow = vec3(0.0);
  float kOld = kCloud(kAt * 0.45 + kOwn * 37.0);
  if (kKind == ${SIDING}) { float l = kLine(kAt.y, 0.2, 0.035, kSoft.y); kTone = (0.95 + 0.1 * kOld) * (1.0 - 0.34 * l); kHigh = -0.02 * l; kRough = 0.7; }
  else if (kKind == ${BRICK}) {
    float row = floor(kAt.y / 0.09), x = kAt.x + mod(row, 2.0) * 0.13, near = 1.0 - smoothstep(0.03, 0.12, kSoft.y);
    float m = max(kLine(kAt.y, 0.09, 0.016, kSoft.y), kLine(x, 0.26, 0.016, kSoft.x)), one = kLuck(vec2(floor(x / 0.26), row));
    kInk *= mix(1.0, 0.72 + 0.5 * one, near) * (0.88 + 0.24 * kOld); kInk = mix(kInk, vec3(0.42, 0.39, 0.35), m * 0.6); kHigh = -0.012 * m; kRough = 0.92;
  }
  else if (kKind == ${SHINGLES}) {
    float row = floor(kAt.y / 0.2), x = kAt.x + kLuck(vec2(row, 3.0)) * 0.7, near = 1.0 - smoothstep(0.08, 0.3, kSoft.y);
    float l = kLine(kAt.y, 0.2, 0.03, kSoft.y), one = kLuck(vec2(floor(x / 0.33), row));
    kTone = mix(1.0, 0.78 + 0.44 * one, near) * (1.0 - 0.35 * l) * (0.8 + 0.4 * kOld) * (0.94 + 0.12 * kNoise(vec2(kAt.x * 2.3, kAt.y * 0.12))); kHigh = -0.015 * l; kRough = 0.95;
  }
  else if (kKind == ${ROUGH}) { kTone = 0.86 + 0.28 * kOld; kTone *= mix(1.0, 0.94 + 0.12 * kNoise(kAt * 14.0), 1.0 - smoothstep(0.02, 0.1, kSoft.x)); kRough = 0.93; }
  else if (kKind == ${GLASS}) {      // here the vertex colour is not a colour: it says how wide and how high the window is
    vec2 size = vColor.rg * 10.0; float one = kLuck(vec2(kLook2, kOwn * 91.0)); vec2 e = min(kAt, size - kAt); bool shop = kSlot == 1, car = kSlot == 2;
    float every = shop ? size.x / max(1.0, floor(size.x / 1.7 + 0.5)) : size.x / max(1.0, floor(size.x / 0.95 + 0.4)), wide = shop ? 0.07 : 0.05;
    float bar = max(1.0 - smoothstep(wide, wide + kSoft.x, min(e.x, e.y)), kLine(kAt.x, every, wide, kSoft.x));
    if (!shop) bar = max(bar, 1.0 - smoothstep(wide * 0.5, wide * 0.5 + kSoft.y, abs(kAt.y - size.y * 0.52)));
    vec3 inner = vec3(0.018, 0.022, 0.026);
    if (shop) { float shelf = kNoise(vec2(kAt.x * 3.1 + kOwn * 50.0, floor(kAt.y / 0.5) * 7.0)); inner = mix(inner, vec3(0.17, 0.125, 0.075) * (0.35 + shelf), smoothstep(size.y, size.y * 0.25, kAt.y) * 0.85); kGlow = inner * 0.35; }
    else if (one < 0.42) inner = mix(inner, vec3(0.34, 0.32, 0.28), step(size.y * (0.35 + one), kAt.y));                               // a blind, half way down
    else if (one < 0.75) inner = mix(inner, vec3(0.30, 0.27, 0.24), smoothstep(0.30, 0.22, e.x / size.x) * 0.8);                        // curtains
    if (car) { inner = vec3(0.012, 0.014, 0.017); bar = 0.0; }
    kInk = mix(inner, shop ? vec3(0.05) : vec3(0.72, 0.71, 0.68), bar); kGlow *= 1.0 - bar; kRough = mix(car ? 0.2 : 0.07, 0.5, bar);
  }
  else if (kKind == ${ASPHALT}) { kTone = 0.75 + 0.5 * kOld; kTone *= mix(1.0, 0.8 + 0.4 * kNoise(kAt * 23.0), 1.0 - smoothstep(0.02, 0.08, kSoft.x)); kRough = 0.94; }
  else if (kKind == ${GRAVEL}) { kTone = (0.75 + 0.5 * kOld) * mix(1.0, 0.65 + 0.7 * kNoise(kAt * 16.0), 1.0 - smoothstep(0.02, 0.1, kSoft.x)); kRough = 1.0; }
  else if (kKind == ${PLANKS}) { float l = kLine(kAt.x, 0.16, 0.02, kSoft.x), one = kLuck(vec2(floor(kAt.x / 0.16), 5.0)); kTone = mix(1.0, 0.75 + 0.5 * one, 1.0 - smoothstep(0.05, 0.16, kSoft.x)) * (0.8 + 0.4 * kOld) * (1.0 - 0.5 * l); kRough = 0.9; }
  else if (kKind == ${RIBS}) { float l = kLine(kAt.y, 0.5, 0.04, kSoft.y); kTone = 1.0 - 0.32 * l; kHigh = -0.02 * l; kRough = 0.55; }
  else if (kKind == ${SIGN}) { kInk = texture2D(kSigns, kAt).rgb; kGlow = kInk * 0.12; kRough = 0.45; }
  else if (kKind == ${STRIPES}) { kInk = mix(kInk, vec3(0.75, 0.73, 0.68), step(0.5, fract(kAt.x / 0.9)) * (1.0 - smoothstep(0.3, 0.9, kSoft.x))); kRough = 0.8; }
  else if (kKind == ${LEAVES}) { kTone = 0.45 + 1.0 * kNoise(kAt * 5.0) * kNoise(kAt * 13.0 + 4.0) + 0.3 * kOld; kHigh = kNoise(kAt * 6.0) * 0.12; kRough = 1.0; }
  else if (kKind == ${LAMP}) { float on = max(kInk.r, max(kInk.g, kInk.b)); kGlow = kInk * smoothstep(0.45, 0.9, on) * 1.8; kRough = 0.4; }
  else if (kKind == ${BLINK}) { float on = kLook2 < 1.5 ? kPaintC.r : kPaintC.g; kInk = mix(vec3(0.3, 0.13, 0.03), vec3(1.0, 0.42, 0.04), on); kGlow = kInk * on * 1.6; kRough = 0.4; }
  if (kKind >= ${SIDING} && kKind <= ${ROUGH} && kKind != ${SHINGLES}) kTone *= 0.86 + 0.14 * smoothstep(0.0, 0.9, kAt.y);       // rain splashes dirt against the foot of a wall
  diffuseColor.rgb = kInk * kTone;`;

/** The signs of all shops, painted into one picture: one line for each. */
const signs = { value: null };
export function paintSigns(list) {
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d'), high = 128;
  canvas.width = 1024; canvas.height = high * list.length;
  list.forEach(({ text, back, ink, font }, n) => {
    g.fillStyle = back; g.fillRect(0, n * high, 1024, high);
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    let size = 88; do g.font = font.replace('$', size -= 2); while (g.measureText(text).width > 900);
    g.letterSpacing = '6px'; g.fillText(text, 515, (n + 0.53) * high);
  });
  signs.value = new THREE.CanvasTexture(canvas);
  signs.value.colorSpace = THREE.SRGBColorSpace; signs.value.anisotropy = 8;
}

/** The material of all buildings and cars. Every copy brings three colours of its own. */
export const surface = (name = 'city surface', more = {}) => special(name, { vertexColors: true }, {
  uniforms: { kSigns: signs },
  shape: more.shape,
  vertexTop: `attribute vec3 look, paintA, paintB, paintC; varying vec3 kPaintA, kPaintB, kPaintC; varying vec2 kLook, kUv; varying float kLook2, kOwn; ${more.vertexTop ?? ''}`,
  vertex: 'kLook = look.xy; kLook2 = look.z; kUv = uv; kPaintA = paintA; kPaintB = paintB; kPaintC = paintC; kOwn = fract(instanceMatrix[3].x * 0.137 + instanceMatrix[3].z * 0.311);',
  top: 'uniform sampler2D kSigns; varying vec3 kPaintA, kPaintB, kPaintC; varying vec2 kLook, kUv; varying float kLook2, kOwn;',
  color: LOOK,
  rough: 'roughnessFactor = kRough;',
  normal: `if (kKind != ${GLASS}) normal = kBump(normal, -vViewPosition, kHigh * ${METRE.toFixed(2)}); else normal = normalize(normal + (vec3(kLuck(vec2(kLook2, 1.0)), kLuck(vec2(kLook2, 2.0)), kLuck(vec2(kLook2, 3.0))) - 0.5) * 0.05);`,
  glow: 'totalEmissiveRadiance += kGlow;',
});
