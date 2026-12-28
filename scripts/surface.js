// One material for everything that is built. It draws brick, siding, roof shingles, glass and so on by itself (GLSL, the language of the graphics card),
// so no pictures are needed and it stays sharp up close. kit.js says for each side of a building which of them it is.
import * as THREE from 'three';
import { METRE } from './world.js';

export const PLAIN = 0, SIDING = 1, BRICK = 2, SHINGLES = 3, ROUGH = 4, GLASS = 5, ASPHALT = 6, GRAVEL = 7, PLANKS = 8, RIBS = 9, SIGN = 10, STRIPES = 11, LEAVES = 12, LAMP = 13, BLINK = 14;
// For the inside of family homes. PANE is a window seen from inside, GRAIN is the wood of furniture
export const PARQUET = 15, TILES = 16, CLOTH = 17, PAPER = 18, PANE = 19, GRAIN = 20;
// Floors, wallpapers and roofs of family homes
export const HERRING = 21, CHECKER = 22, MARBLE = 23, STONE = 24, DOTS = 25, FERN = 26, PANELS = 27, MOSAIC = 28, LOGS = 29, CLAY = 30, SEAMS = 31, STRAW = 32, WATER = 33, FIRE = 34;
export const KIND = { PLAIN, SIDING, BRICK, SHINGLES, ROUGH, GRAVEL, PLANKS, PARQUET, TILES, CLOTH, PAPER, GRAIN, HERRING, CHECKER, MARBLE, STONE, DOTS, FERN, PANELS, MOSAIC, LOGS, CLAY, SEAMS, STRAW, WATER };      // by name, for catalog.js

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
  /** The colour of window bars, packed into one number by shell.js. Nothing: white. */
  vec3 kBars(float c) { if (c <= 0.0) return vec3(0.72, 0.71, 0.68); float n = floor(c * 4096.0 + 0.5); return pow(vec3(floor(n / 256.0), mod(floor(n / 16.0), 16.0), mod(n, 16.0)) / 15.0, vec3(2.2)); }
  float kLine(float at, float every, float wide, float soft) { float d = abs(fract(at / every - 0.5) - 0.5) * every; return mix(1.0 - smoothstep(wide * 0.5, wide * 0.5 + soft, d), wide / every, smoothstep(0.2, 0.5, soft / every)); }
  // Turns the surface a little, as if it had this height (in metres).
  vec3 kBump(vec3 n, vec3 spot, float high) { vec3 a = dFdx(spot), b = dFdy(spot), r = cross(b, n), s = cross(n, a); float k = dot(a, r); return normalize(abs(k) * n - sign(k) * (dFdx(high) * r + dFdy(high) * s)); }`;

const LOOK = `
  vec3 kInk = vColor.rgb; int kKind = int(kLook.x + 0.5), kSlot = int(kLook.y + 0.5);
  if (kKind != ${GLASS} && kKind != ${PANE}) kInk = kSlot == 1 ? kPaintA : kSlot == 2 ? kPaintB : kSlot == 3 ? kPaintC : kInk;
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
    kInk = mix(inner, shop ? vec3(0.05) : kBars(vColor.b), bar); kGlow *= 1.0 - bar; kRough = mix(car ? 0.2 : 0.07, 0.5, bar);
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
  else if (kKind == ${PARQUET}) {
    float row = floor(kAt.y / 0.13), x = kAt.x + kLuck(vec2(row, 9.0)) * 1.3, near = 1.0 - smoothstep(0.04, 0.16, kSoft.y), one = kLuck(vec2(floor(x / 1.3), row)), l = max(kLine(kAt.y, 0.13, 0.008, kSoft.y), kLine(x, 1.3, 0.008, kSoft.x));
    kTone = mix(1.0, 0.82 + 0.34 * one, near) * mix(1.0, 0.9 + 0.2 * kNoise(vec2(x * 2.0 + one * 30.0, kAt.y * 60.0)), near) * (1.0 - 0.4 * l); kHigh = -0.004 * l; kRough = 0.5;
  }
  else if (kKind == ${TILES}) { float l = max(kLine(kAt.x, 0.4, 0.014, kSoft.x), kLine(kAt.y, 0.4, 0.014, kSoft.y)), one = kLuck(floor(kAt / 0.4)); kTone = (0.93 + 0.12 * one) * (0.95 + 0.1 * kOld) * (1.0 - 0.3 * l); kHigh = -0.004 * l; kRough = mix(0.32, 0.9, l); }
  else if (kKind == ${CLOTH}) { float near = 1.0 - smoothstep(0.004, 0.02, kSoft.x); kTone = (0.92 + 0.16 * kOld) * mix(1.0, 0.86 + 0.28 * kNoise(kAt * 160.0), near); kRough = 1.0; }
  else if (kKind == ${PAPER}) { kTone = mix(1.0, mix(0.9, 1.06, smoothstep(0.49 - kSoft.x * 5.0, 0.51 + kSoft.x * 5.0, abs(fract(kAt.x / 0.2) - 0.5) * 2.0)), 1.0 - smoothstep(0.05, 0.15, kSoft.x)); kRough = 0.9; }
  else if (kKind == ${GRAIN}) { float near = 1.0 - smoothstep(0.01, 0.05, max(kSoft.x, kSoft.y)); kTone = (0.93 + 0.14 * kOld) * mix(1.0, 0.86 + 0.28 * kNoise(vec2(kAt.x * 2.2, kAt.y * 45.0) + kLook2 * 7.0), near); kRough = 0.6; }
  else if (kKind == ${PANE}) {      // daylight falls in. The vertex colour says how big the window is, like for GLASS
    vec2 size = vColor.rg * 10.0, e = min(kAt, size - kAt); float bar = max(1.0 - smoothstep(0.045, 0.045 + kSoft.x, min(e.x, e.y)), 1.0 - smoothstep(0.02, 0.02 + kSoft.x, abs(kAt.x - size.x * 0.5)));
    vec3 day = mix(vec3(0.36, 0.44, 0.34), vec3(0.62, 0.74, 0.82), smoothstep(size.y * 0.25, size.y * 0.55, kAt.y)); kInk = mix(day * 0.4, kBars(vColor.b), bar); kGlow = day * (1.0 - bar) * 0.75; kRough = 0.3;
  }
  else if (kKind == ${HERRING}) {      // short boards in a zigzag
    float s = 0.12, near = 1.0 - smoothstep(0.03, 0.12, kSoft.y), u = kAt.x / s, v = kAt.y / s, i = floor(u), j = floor(v), m = mod(i - j, 6.0); bool flat_ = m < 2.5; vec2 id = flat_ ? vec2(i - m, j) : vec2(i, j - (5.0 - m) + 100.0), f = vec2(fract(u), fract(v));
    float a = flat_ ? min(f.y, 1.0 - f.y) : min(f.x, 1.0 - f.x), one = kLuck(id), l = (1.0 - smoothstep(0.03, 0.03 + kSoft.x / s, a)) * near; vec2 g = flat_ ? kAt : kAt.yx; kTone = mix(1.0, (0.82 + 0.34 * one) * (0.92 + 0.16 * kNoise(vec2(g.x * 3.0 + one * 30.0, g.y * 60.0))), near) * (1.0 - 0.4 * l); kRough = 0.5;
  }
  else if (kKind == ${CHECKER}) { vec2 c = floor(kAt / 0.35); float dark = mod(c.x + c.y, 2.0), l = max(kLine(kAt.x, 0.35, 0.01, kSoft.x), kLine(kAt.y, 0.35, 0.01, kSoft.y)); kInk = mix(kInk, kInk * vec3(0.17, 0.18, 0.19), mix(dark, 0.5, smoothstep(0.1, 0.35, kSoft.x))); kTone = 0.94 + 0.1 * kOld; kTone *= 1.0 - 0.2 * l; kRough = 0.28; }
  else if (kKind == ${MARBLE}) { float n = kCloud(kAt * 1.3 + 9.0), v = abs(sin((kAt.x * 0.8 + kAt.y * 1.7 + n * 5.0) * 2.2)), l = max(kLine(kAt.x, 0.8, 0.008, kSoft.x), kLine(kAt.y, 0.8, 0.008, kSoft.y)); kTone = (0.97 + 0.08 * n) * (1.0 - 0.22 * (1.0 - smoothstep(0.0, 0.16, v))) * (1.0 - 0.25 * l); kRough = 0.18; }
  else if (kKind == ${STONE}) {      // stones of different size
    vec2 p = kAt / 0.42, c = floor(p); float a = 9.0, b = 9.0; vec2 id = c; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = c + vec2(x, y), q = g + 0.2 + 0.6 * vec2(kLuck(g), kLuck(g + 31.0)); float d = length(p - q); if (d < a) { b = a; a = d; id = g; } else if (d < b) b = d; }
    float l = 1.0 - smoothstep(0.04, 0.1 + kSoft.x * 3.0, b - a), near = 1.0 - smoothstep(0.1, 0.4, kSoft.x); kTone = mix(1.0, 0.76 + 0.5 * kLuck(id + 5.0), near) * (0.88 + 0.24 * kOld) * (1.0 - 0.45 * l * near); kHigh = -0.02 * l; kRough = 0.92;
  }
  else if (kKind == ${DOTS}) { vec2 p = kAt / 0.14; p.x += mod(floor(p.y), 2.0) * 0.5; kInk = mix(kInk, vec3(0.82, 0.8, 0.74), (1.0 - smoothstep(0.14, 0.17 + kSoft.x * 6.0, length(fract(p) - 0.5))) * 0.75 * (1.0 - smoothstep(0.03, 0.1, kSoft.x))); kRough = 0.9; }
  else if (kKind == ${FERN}) {      // leaves in rows
    vec2 p = kAt / 0.3; p.x += mod(floor(p.y), 2.0) * 0.5; vec2 f = fract(p) - 0.5; float turn = kLuck(floor(p)) * 6.28, c = cos(turn), s = sin(turn); f = mat2(c, -s, s, c) * f; float w = 0.15 * (1.0 - pow(abs(f.y) / 0.42, 2.0)), leaf = (1.0 - smoothstep(w - 0.01, w + 0.01 + kSoft.x * 3.0, abs(f.x))) * step(abs(f.y), 0.42), vein = 1.0 - smoothstep(0.0, 0.02, min(abs(f.x), abs(fract((f.y + abs(f.x)) * 9.0) - 0.5) * 0.11 - 0.012));
    kTone = mix(1.0, mix(0.74, 0.86, clamp(vein, 0.0, 1.0)), leaf * (1.0 - smoothstep(0.05, 0.16, kSoft.x))); kRough = 0.9;
  }
  else if (kKind == ${PANELS}) { float x = abs(fract(kAt.x / 0.5) - 0.5) * 0.5, y = kAt.y, top = smoothstep(1.0, 1.01, y) * (1.0 - smoothstep(1.06, 1.07, y)), in_ = step(x, 0.17) * step(0.18, y) * step(y, 0.9), edge = in_ * (1.0 - step(x, 0.15) * step(0.2, y) * step(y, 0.88)); if (y > 1.065) kInk = mix(kInk, vec3(0.72, 0.70, 0.64), 0.55); kTone = 1.0 - 0.2 * edge - 0.12 * top; kHigh = -0.01 * in_ + 0.012 * top; kRough = 0.6; }
  else if (kKind == ${MOSAIC}) { float l = max(kLine(kAt.x, 0.1, 0.008, kSoft.x), kLine(kAt.y, 0.1, 0.008, kSoft.y)), one = kLuck(floor(kAt / 0.1)); kTone = mix(1.0, 0.86 + 0.26 * one, 1.0 - smoothstep(0.04, 0.12, kSoft.x)); kInk = mix(kInk, vec3(0.74, 0.74, 0.71), l * 0.6); kHigh = -0.003 * l; kRough = mix(0.22, 0.9, l); }
  else if (kKind == ${LOGS}) { float r = fract(kAt.y / 0.24), round_ = sqrt(max(0.0, 1.0 - pow(r * 2.0 - 1.0, 2.0))); kTone = (0.55 + 0.5 * round_) * (0.85 + 0.3 * kNoise(vec2(kAt.x * 1.4, kAt.y * 26.0))) * (0.9 + 0.2 * kLuck(vec2(floor(kAt.y / 0.24), 2.0))); kHigh = 0.05 * round_; kRough = 0.85; }
  else if (kKind == ${CLAY}) { float row = floor(kAt.y / 0.34), l = kLine(kAt.y, 0.34, 0.03, kSoft.y), w = abs(sin(kAt.x / 0.22 * 3.1416)), near = 1.0 - smoothstep(0.05, 0.2, kSoft.x), one = kLuck(vec2(floor(kAt.x / 0.22), row)); kTone = mix(0.9, (0.62 + 0.42 * w) * (0.84 + 0.32 * one), near) * (1.0 - 0.35 * l) * (0.85 + 0.3 * kOld); kHigh = 0.03 * w * near; kRough = 0.8; }
  else if (kKind == ${SEAMS}) { float l = kLine(kAt.x, 0.45, 0.03, kSoft.x); kTone = (0.94 + 0.1 * kOld) * (1.0 + 0.25 * l); kHigh = 0.02 * l; kRough = 0.42; }
  else if (kKind == ${STRAW}) { float near = 1.0 - smoothstep(0.02, 0.1, kSoft.x); kTone = (0.72 + 0.5 * kOld) * mix(1.0, 0.7 + 0.6 * kNoise(vec2(kAt.x * 60.0, kAt.y * 5.0)), near) * (1.0 - 0.3 * kLine(kAt.y, 0.55, 0.05, kSoft.y)); kHigh = 0.02 * kOld; kRough = 1.0; }
  else if (kKind == ${WATER}) {      // light dances on the ground of a pool
    float t = kTime * 0.45; vec2 p = kAt * 1.7 + vec2(kNoise(kAt * 1.1 + t), kNoise(kAt * 1.1 - t + 5.0)) * 0.9; float a = 9.0, b = 9.0; vec2 c = floor(p); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = c + vec2(x, y), q = g + 0.5 + 0.4 * sin(t * 2.0 + 6.28 * vec2(kLuck(g), kLuck(g + 17.0))); float d = length(p - q); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    float net = 1.0 - smoothstep(0.0, 0.16, b - a), l = max(kLine(kAt.x, 0.5, 0.02, kSoft.x), kLine(kAt.y, 0.5, 0.02, kSoft.y)); kInk = kInk * (0.8 + 0.25 * kCloud(kAt * 0.8 + t)) * (1.0 - 0.1 * l) + vec3(0.16, 0.2, 0.18) * net * net; kRough = 0.06; kHigh = 0.012 * kNoise(kAt * 3.0 + t * 1.5); }
  else if (kKind == ${FIRE}) { float n = kNoise(vec2(kAt.x * 14.0, kAt.y * 9.0 - kTime * 3.2)) * 0.6 + kNoise(vec2(kAt.x * 30.0, kAt.y * 20.0 - kTime * 5.0)) * 0.4; kInk = mix(vec3(0.75, 0.13, 0.02), vec3(1.0, 0.72, 0.22), n); kGlow = kInk * (0.8 + 1.6 * n); kRough = 1.0; }
  if (kKind >= ${SIDING} && kKind <= ${ROUGH} && kKind != ${SHINGLES}) kTone *= 0.86 + 0.14 * smoothstep(0.0, 0.9, kAt.y);       // rain splashes dirt against the foot of a wall
  diffuseColor.rgb = kInk * kTone;`;

/** The signs of all shops, painted into one picture: one line for each. */
const signs = { value: null };
/** Seconds, for water and fire. homes.js counts it up. */
export const clock = { value: 0 };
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
  uniforms: { kSigns: signs, kTime: clock },
  shape: more.shape,
  vertexTop: `attribute vec3 look, paintA, paintB, paintC; varying vec3 kPaintA, kPaintB, kPaintC; varying vec2 kLook, kUv; varying float kLook2, kOwn; ${more.vertexTop ?? ''}`,
  vertex: 'kLook = look.xy; kLook2 = look.z; kUv = uv; kPaintA = paintA; kPaintB = paintB; kPaintC = paintC; kOwn = fract(instanceMatrix[3].x * 0.137 + instanceMatrix[3].z * 0.311);',
  top: 'uniform sampler2D kSigns; uniform float kTime; varying vec3 kPaintA, kPaintB, kPaintC; varying vec2 kLook, kUv; varying float kLook2, kOwn;',
  color: LOOK,
  rough: 'roughnessFactor = kRough;',
  normal: `if (kKind != ${GLASS}) normal = kBump(normal, -vViewPosition, kHigh * ${METRE.toFixed(2)}); else normal = normalize(normal + (vec3(kLuck(vec2(kLook2, 1.0)), kLuck(vec2(kLook2, 2.0)), kLuck(vec2(kLook2, 3.0))) - 0.5) * 0.05);`,
  glow: 'totalEmissiveRadiance += kGlow;',
});
