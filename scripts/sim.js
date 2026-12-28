// The people of a family, seen from close by: one soft body with bones in it, so that they can sit, lie, cook and dance. The small figures on the streets are in people.js.
// All sizes are metres. They look toward +z, and their left side is at +x.
import * as THREE from 'three';
import { SKIN, TOPS, LEGS } from './people.js';

export const HAIR = ['Short', 'Side part', 'Long', 'Bun', 'Curly', 'Shaved', 'Cap'], HAIR_COLORS = ['#2a201a', '#4a3020', '#7a4e2c', '#b08a50', '#8c3f22', '#c9c5bd', '#5b5f66'], CLOTHES = ['T-shirt', 'Sweater', 'Long coat'];
export { LEGS, SKIN, TOPS };
const NAMES = ['Anna', 'Ben', 'Clara', 'David', 'Ella', 'Felix', 'Grace', 'Henry', 'Ivy', 'Jonas', 'Kira', 'Leo', 'Maya', 'Noah', 'Olive', 'Paul', 'Rosa', 'Sam', 'Tilda', 'Victor', 'Wendy', 'Yusuf', 'Zoe', 'Omar', 'Lin', 'Priya', 'Mateo', 'Aiko'], FAMILIES = ['Miller', 'Garcia', 'Winter', 'Okafor', 'Rossi', 'Lindgren', 'Tanaka', 'Hoffmann', 'Silva', 'Novak', 'Baker', 'Kaya', 'Marsh', 'Dubois', 'Patel', 'Moreau'];
const any = (list, dice) => list[Math.floor(dice() * list.length)], some = (list, dice) => Math.floor(dice() * list.length);
/** Somebody made up by luck. All numbers point into the lists above. */
export const randomMember = (child = false, dice = Math.random, taken = []) => { const left = NAMES.filter((n) => !taken.includes(n)); return { name: any(left.length ? left : NAMES, dice), child, wide: some([0, 1], dice), hair: some(HAIR, dice), hairColor: Math.floor(dice() * (child ? 5 : 7)), skin: some(SKIN, dice), clothes: Math.floor(dice() * (child ? 2 : 3)), top: some(TOPS, dice), legs: some(LEGS, dice) }; };
export const randomFamily = (dice = Math.random) => { const members = []; for (const child of [false, false, true]) members.push(randomMember(child, dice, members.map((m) => m.name))); members[2].skin = members[0].skin; return { name: any(FAMILIES, dice), members }; };

// ---- the body ----
const BONES = { hips: [null, 0, 0.95, 0], spine: ['hips', 0, 1.08, 0], chest: ['spine', 0, 1.26, 0], head: ['chest', 0, 1.47, 0], thighL: ['hips', 0.09, 0.92, 0], thighR: ['hips', -0.09, 0.92, 0], shinL: ['thighL', 0.095, 0.5, 0], shinR: ['thighR', -0.095, 0.5, 0], footL: ['shinL', 0.098, 0.08, 0], footR: ['shinR', -0.098, 0.08, 0], armL: ['chest', 0.185, 1.395, 0], armR: ['chest', -0.185, 1.395, 0], foreL: ['armL', 0.225, 1.13, 0], foreR: ['armR', -0.225, 1.13, 0], handL: ['foreL', 0.24, 0.89, 0], handR: ['foreR', -0.24, 0.89, 0] };
const LIST = Object.keys(BONES), hue = new THREE.Color();

class Body {
  constructor() { this.points = []; this.colors = []; this.bones = []; this.weights = []; this.faces = []; }
  /** One point. `on` says which bones it follows: [[name, how much], ...] */
  dot(x, y, z, on) { this.points.push(x, y, z); this.colors.push(hue.r, hue.g, hue.b); for (let k = 0; k < 4; k++) { this.bones.push(on[k] ? LIST.indexOf(on[k][0]) : 0); this.weights.push(on[k]?.[1] ?? 0); } return this.points.length / 3 - 1; }
  skin(grid, sides, close) { for (let r = 0; r + 1 < grid.length; r++) for (let k = 0; k < sides; k++) { const m = (k + 1) % sides; this.faces.push(grid[r][k], grid[r][m], grid[r + 1][m], grid[r][k], grid[r + 1][m], grid[r + 1][k]); } if (close) for (const [ring, up] of [[grid[0], false], [grid.at(-1), true]]) for (let k = 1; k + 1 < sides; k++) this.faces.push(ring[0], ...(up ? [ring[k], ring[k + 1]] : [ring[k + 1], ring[k]])); }
  /** Rings from the bottom to the top: [height, half width, half depth, x, z, bones]. */
  tube(color, rings, sides = 12) { hue.set(color); this.skin(rings.map(([y, rx, rz, x, z, on]) => Array.from({ length: sides }, (_, k) => { const t = k / sides * Math.PI * 2; return this.dot(x + Math.sin(t) * rx, y, z + Math.cos(t) * rz, on); })), sides, true); return this; }
  /** Something round. `shape(nx, ny, nz)` may give another size for every direction. */
  ball(color, [x, y, z], [rx, ry, rz], bone, shape = () => 1, sides = 14, rows = 9) {
    hue.set(color); const on = [[bone, 1]];
    this.skin(Array.from({ length: rows + 1 }, (_, r) => { const a = (r / rows - 0.5) * Math.PI, ny = Math.sin(a), c = Math.max(0.02, Math.cos(a)); return Array.from({ length: sides }, (_, k) => { const t = k / sides * Math.PI * 2, nx = Math.sin(t) * c, nz = Math.cos(t) * c, s = shape(nx, ny, nz), [sx, sy, sz] = Array.isArray(s) ? s : [s, s, s]; return this.dot(x + nx * rx * sx, y + ny * ry * sy, z + nz * rz * sz, on); }); }), sides, true); return this;
  }
  done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.points, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.bones, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.weights, 4)); g.setIndex(this.faces); g.computeVertexNormals(); return g; }
}
const step = (a, b, n) => { const t = Math.max(0, Math.min(1, (n - a) / (b - a))); return t * t * (3 - 2 * t); };

function makeBody(m) {
  const b = new Body(), skin = SKIN[m.skin], top = TOPS[m.top], legs = LEGS[m.legs], hair = HAIR_COLORS[m.hairColor], w = m.child ? 0.94 : m.wide ? 1.08 : 0.94, shoe = '#2b2723', coat = m.clothes === 2, long = m.clothes > 0;
  // Legs and shoes
  for (const [s, L] of [[1, 'L'], [-1, 'R']]) {
    const th = `thigh${L}`, sh = `shin${L}`, ft = `foot${L}`;
    b.tube(legs, [[0.07, 0.045, 0.05, s * 0.098, -0.005, [[sh, 0.7], [ft, 0.3]]], [0.2, 0.047, 0.054, s * 0.097, -0.008, [[sh, 1]]], [0.36, 0.055, 0.062, s * 0.096, -0.008, [[sh, 1]]], [0.45, 0.056, 0.06, s * 0.095, 0, [[sh, 0.75], [th, 0.25]]], [0.51, 0.06, 0.065, s * 0.094, 0.004, [[sh, 0.5], [th, 0.5]]], [0.57, 0.064, 0.07, s * 0.093, 0.004, [[sh, 0.2], [th, 0.8]]], [0.72, 0.075, 0.084, s * 0.09, 0, [[th, 1]]], [0.86, 0.084, 0.1, s * 0.084, 0, [[th, 0.75], ['hips', 0.25]]], [0.95, 0.08, 0.1, s * 0.074, 0, [[th, 0.3], ['hips', 0.7]]]]);
    b.ball(shoe, [s * 0.1, 0.045, 0.045], [0.05, 0.05, 0.135], ft, (x, y, z) => [1, y < 0 ? 0.9 : 1 - 0.35 * step(0, 0.9, z), 1], 12, 7);
  }
  // Trunk: hips in the colour of the trousers, the shirt above
  b.tube(legs, [[0.84, 0.12, 0.09, 0, 0, [['hips', 1]]], [0.93, 0.158 * (m.wide ? 1 : 1.03), 0.112, 0, 0, [['hips', 1]]], [1.03, 0.14, 0.1, 0, 0, [['hips', 0.6], ['spine', 0.4]]]], 14);
  const hem = coat ? [[0.66, 0.19, 0.15, 0, 0.005, [['hips', 0.4], ['thighL', 0.3], ['thighR', 0.3]]], [0.8, 0.18, 0.138, 0, 0.004, [['hips', 0.7], ['thighL', 0.15], ['thighR', 0.15]]]] : [];
  b.tube(top, [...hem, [0.92, 0.174, 0.13, 0, 0, [['hips', 1]]], [1.0, 0.152, 0.112, 0, 0, [['hips', 0.65], ['spine', 0.35]]], [1.1, 0.145 * w, 0.106, 0, 0, [['spine', 0.8], ['hips', 0.2]]], [1.2, 0.155 * w, 0.112, 0, 0.004, [['spine', 0.55], ['chest', 0.45]]], [1.3, 0.17 * w, 0.115, 0, 0.004, [['chest', 1]]], [1.38, 0.175 * w, 0.102, 0, 0, [['chest', 1]]], [1.43, 0.14 * w, 0.085, 0, -0.004, [['chest', 1]]], [1.465, 0.07, 0.066, 0, -0.004, [['chest', 0.8], ['head', 0.2]]]], 16);
  // Arms
  for (const [s, L] of [[1, 'L'], [-1, 'R']]) {
    const up = `arm${L}`, fo = `fore${L}`, x = (n) => s * n * (0.5 + w * 0.5), arm = (y0, y1, color, fat) => { const rings = [[0.86, 0.026, 0.03, 0.241, [[fo, 0.5], [`hand${L}`, 0.5]]], [0.98, 0.034, 0.037, 0.234, [[fo, 1]]], [1.08, 0.038, 0.04, 0.228, [[fo, 0.8], [up, 0.2]]], [1.13, 0.039, 0.041, 0.225, [[fo, 0.5], [up, 0.5]]], [1.18, 0.041, 0.043, 0.221, [[fo, 0.2], [up, 0.8]]], [1.3, 0.047, 0.05, 0.207, [[up, 1]]], [1.385, 0.052, 0.056, 0.188, [[up, 0.8], ['chest', 0.2]]], [1.425, 0.036, 0.042, 0.165, [[up, 0.4], ['chest', 0.6]]]].filter(([y]) => y >= y0 && y <= y1); b.tube(color, rings.map(([y, rx, rz, a, on]) => [y, rx + fat, rz + fat, x(a), 0, on]), 10); };
    if (long) arm(0.8, 2, top, 0.007); else { arm(1.17, 2, top, 0.01); arm(0.8, 1.32, skin, 0); }
    b.ball(skin, [x(0.243), 0.81, 0.006], [0.022, 0.062, 0.04], `hand${L}`, undefined, 10, 6).ball(skin, [x(0.232), 0.835, 0.04], [0.013, 0.034, 0.014], `hand${L}`, undefined, 7, 4);
  }
  // Neck and head
  b.tube(skin, [[1.42, 0.05, 0.052, 0, -0.004, [['chest', 0.8], ['head', 0.2]]], [1.49, 0.045, 0.049, 0, 0, [['chest', 0.3], ['head', 0.7]]], [1.55, 0.046, 0.052, 0, 0.004, [['head', 1]]]], 12);
  const c = [0, 1.62, 0.012], face = (x, y, z) => [1 - 0.24 * step(0, -1, y), 1, z > 0 ? 1 - 0.08 * step(0.2, -0.9, y) : 1 + 0.06 * step(-0.6, 0.4, y)];
  b.ball(skin, c, [0.076, 0.112, 0.093], 'head', face, 20, 14);
  for (const s of [-1, 1]) {
    b.ball(skin, [s * 0.077, 1.612, 0.004], [0.011, 0.026, 0.017], 'head', undefined, 8, 5);
    b.ball('#e9e6df', [s * 0.029, 1.633, 0.092], [0.0135, 0.0085, 0.008], 'head', undefined, 10, 5).ball('#2a221d', [s * 0.029, 1.633, 0.0985], [0.0065, 0.0075, 0.004], 'head', undefined, 8, 4);
    b.ball(m.hair === 6 ? '#3a2c20' : hair, [s * 0.03, 1.654, 0.0975], [0.018, 0.0035, 0.005], 'head', undefined, 8, 3);
  }
  b.ball(skin, [0, 1.607, 0.106], [0.0115, 0.022, 0.015], 'head', (x, y) => 1 - 0.4 * step(0, 1, y), 8, 6);
  hue.set(skin).lerp(new THREE.Color('#9c4a42'), 0.5); b.ball(`#${hue.getHexString()}`, [0, 1.569, 0.0925], [0.021, 0.0055, 0.007], 'head', undefined, 10, 4);
  // Hair is a second skin around the head. Where there is none, it hides inside
  const cap = (color, fat, front, back) => b.ball(color, c, [0.076, 0.112, 0.093], 'head', (x, y, z) => { const line = z > 0 ? back + (front - back) * step(-0.05, 0.5, z) : back, on = step(line - 0.1, line + 0.08, y), f = face(x, y, z), k = 0.86 + (fat - 0.86) * on; return f.map((n) => n * k); }, 26, 20);
  if (m.hair === 0) cap(hair, 1.11, 0.42, -0.3);
  if (m.hair === 1) { cap(hair, 1.13, 0.42, -0.36); b.ball(hair, [0.022, 1.717, 0.04], [0.062, 0.028, 0.066], 'head'); }
  if (m.hair === 2) { cap(hair, 1.14, 0.46, -0.6); b.tube(hair, [[1.36, 0.05, 0.016, 0, -0.112, [['chest', 0.6], ['head', 0.4]]], [1.44, 0.082, 0.03, 0, -0.094, [['head', 0.7], ['chest', 0.3]]], [1.54, 0.088, 0.05, 0, -0.055, [['head', 1]]], [1.64, 0.084, 0.05, 0, -0.04, [['head', 1]]]], 12); }
  if (m.hair === 3) { cap(hair, 1.1, 0.44, -0.4); b.ball(hair, [0, 1.7, -0.105], [0.042, 0.04, 0.036], 'head'); }
  if (m.hair === 4) { cap(hair, 1.12, 0.44, -0.4); for (let n = 0; n < 26; n++) { const y = 0.98 - n / 25 * 1.3, r = Math.sqrt(Math.max(0, 1 - y * y)), t = n * 2.4, z = Math.cos(t) * r; if (z > 0.35 && y < 0.5) continue; b.ball(hair, [c[0] + Math.sin(t) * r * 0.084, c[1] + y * 0.12, c[2] + z * 0.1], [0.031, 0.031, 0.031], 'head', undefined, 8, 5); } }
  if (m.hair === 5) cap(new THREE.Color(hair).lerp(new THREE.Color(skin), 0.45), 1.025, 0.45, -0.25);
  if (m.hair === 6) { cap('#3a2c20', 1.06, 0.4, -0.3); cap(top, 1.15, 0.4, 0.12); b.ball(top, [0, 1.665, 0.125], [0.068, 0.007, 0.062], 'head'); }
  return b.done();
}

// ---- how they move ----
// A pose says how far every joint is bent, in degrees. `h` is how high the seat or bed is, `t` the time, `walk` where in the step they are.
const wave = (t, speed, size, off = 0) => Math.sin(t * speed + off) * size, ARMS = { aLz: 6, aRz: -6 };
const seated = (h) => ({ y: h + 0.085 - 0.92, tL: -88, tR: -88, kL: 86, kR: 86, spine: 3 });
const POSES = {
  stand: (t) => ({ ...ARMS, aLx: wave(t, 1.3, 1.5), aRx: wave(t, 1.3, 1.5, 1), eL: -8, eR: -8, chest: wave(t, 1.7, 0.8), headY: wave(t, 0.37, 14) * Math.max(0, wave(t, 0.23, 1)) }),
  walk: (t, h, s, k) => { const a = Math.sin(s), l = Math.max(0, Math.cos(s)), r = Math.max(0, -Math.cos(s)); return { y: (Math.abs(Math.cos(s)) - 0.6) * 0.03 * k, tL: -26 * a * k, tR: 26 * a * k, kL: (6 + 46 * l) * k, kR: (6 + 46 * r) * k, fL: -6 * k, fR: -6 * k, aLx: 24 * a * k, aRx: -24 * a * k, aLz: 5, aRz: -5, eL: -10 - 12 * k, eR: -10 - 12 * k, spine: 2 * k, hipsY: 5 * a * k, chestY: -8 * a * k }; },
  carry: (t, h, s, k) => ({ ...POSES.walk(t, h, s, k), aLx: -32, aRx: -32, aLz: 0, aRz: 0, eL: -62, eR: -62, chestY: 0 }),
  sit: (t, h) => ({ ...seated(h), aLx: -28, aRx: -28, aLz: 5, aRz: -5, eL: -48, eR: -48, spine: -4 + wave(t, 1.5, 0.6), headY: wave(t, 0.31, 16) * Math.max(0, wave(t, 0.17, 1)) }),
  read: (t, h) => ({ ...(h ? seated(h) : {}), aLx: -38, aRx: -38, aLz: -6, aRz: 6, eL: -70, eR: -70, neck: 24, headY: wave(t, 0.8, 4) }),
  eat: (t, h) => { const up = Math.max(0, Math.sin(t * 1.6)) ** 2; return { ...(h ? seated(h) : {}), aLx: -34, aLz: 0, eL: -62, aRx: -34 - 22 * up, aRz: 4, eR: -62 - 52 * up, neck: 12 - 6 * up }; },
  type: (t, h) => ({ ...seated(h), spine: 4, aLx: -40, aRx: -40, aLz: -2, aRz: 2, eL: -52 + wave(t, 11, 3), eR: -52 + wave(t, 13, 3, 1), neck: 6, headY: wave(t, 0.5, 5) }),
  work: (t) => ({ spine: 8, chest: 6, neck: 18, aLx: -34 + wave(t, 3.1, 5), aRx: -36 + wave(t, 4.3, 7, 1), aLz: -4, aRz: 6, eL: -58, eR: -54 + wave(t, 4.3, 12) }),
  brush: (t) => ({ spine: 4, neck: 6, aLx: 0, aLz: 6, eL: -10, aRx: -58, aRz: -26, eR: -118 + wave(t, 14, 5), headY: wave(t, 1.1, 6) }),
  comb: (t, h) => ({ ...seated(h), spine: 2, neck: 4, aLx: -24, aLz: 4, eL: -40, aRx: -70, aRz: -30, eR: -112 + wave(t, 3, 12), headY: wave(t, 1.1, 8) }),
  kneel: (t) => ({ y: -0.43, tL: -82, tR: 6, kL: 92, kR: 84, fR: 40, spine: 22, chest: 8, neck: 8, aLx: -48 + wave(t, 2.7, 8), aRx: -46 + wave(t, 3.3, 9, 1), aLz: -4, aRz: 4, eL: -28, eR: -30 }),
  floor: (t) => ({ y: 0.1 - 0.92, tL: -78, tR: -78, tLz: 34, tRz: -34, kL: 122, kR: 122, spine: 6, aLx: -34, aRx: -34, aLz: 12, aRz: -12, eL: -40, eR: -40, headY: wave(t, 0.4, 8) }),
  lie: (t, h) => ({ y: h + 0.115, flat: 1, aLx: wave(t, 1.1, 1), aRx: wave(t, 1.1, 1), aLz: 12, aRz: -10, eL: -34, eR: -8, tLz: 4, tRz: -4, neck: 10, chest: wave(t, 1.1, 1), headY: 16 }),
  bath: (t, h) => ({ y: h + 0.1 - 0.92, back: 38, tL: -66, tR: -58, kL: 52, kR: 44, aLx: 10, aRx: 10, aLz: 34, aRz: -34, eL: -34, eR: -34, neck: 16, headY: wave(t, 0.4, 10) }),
  shower: (t) => ({ aLx: -150 + wave(t, 5, 8), aRx: -150 + wave(t, 5, 8, 2), aLz: -8, aRz: 8, eL: -92, eR: -92, neck: -8 }),
  talk: (t, h) => ({ ...(h ? seated(h) : {}), aLz: 6, aRz: -8, aLx: -20 - 16 * Math.max(0, wave(t, 1.9, 1)), eL: -58 + wave(t, 2.7, 16), aRx: -16 - 22 * Math.max(0, wave(t, 1.3, 1, 2)), eR: -52 + wave(t, 2.3, 20, 1), neck: wave(t, 2.2, 5), headY: wave(t, 0.9, 6), hipsY: wave(t, 0.8, 3) }),
  dance: (t) => { const b = t * 4.6, a = Math.sin(b / 2); return { y: -0.05 + Math.abs(Math.sin(b)) * 0.045, hipsZ: a * 7, chestZ: -a * 8, hipsY: Math.sin(b / 4) * 24, tL: -14 - 12 * Math.max(0, a), tR: -14 - 12 * Math.max(0, -a), kL: 26 + 18 * Math.max(0, a), kR: 26 + 18 * Math.max(0, -a), aLz: 34 + 18 * a, aRz: -34 + 18 * a, aLx: -46 - 24 * a, aRx: -46 + 24 * a, eL: -78, eR: -78, neck: Math.sin(b) * 6 }; },
  lounge: (t, h) => ({ y: h + 0.1 - 0.92, back: 24, tL: -66, tR: -60, kL: 64, kR: 52, aLx: -14, aRx: -20, aLz: 22, aRz: -22, eL: -30, eR: -44, neck: 14, headY: wave(t, 0.3, 14) }),
  guitar: (t) => ({ spine: 3, tL: -6, kL: 8, neck: 12, headY: 14 + wave(t, 0.7, 6), aLx: -34, aLz: 34, eL: -72 + wave(t, 1.1, 5), aRx: 4, aRz: -10, eR: -92 + wave(t, 9, 9), hipsY: wave(t, 1.6, 4), chestZ: wave(t, 1.6, 2) }),
  drum: (t, h) => ({ ...seated(h), spine: 6, tLz: 14, tRz: -14, aLx: -30 - 16 * Math.max(0, wave(t, 7, 1)), aRx: -30 - 16 * Math.max(0, wave(t, 7, 1, 3.1)), aLz: 10, aRz: -10, eL: -56 - 26 * Math.max(0, wave(t, 7, 1)), eR: -56 - 26 * Math.max(0, wave(t, 7, 1, 3.1)), neck: 8 + wave(t, 7, 4), headY: wave(t, 0.9, 12) }),
  paint: (t) => ({ spine: 3, aRx: -66 + wave(t, 1.3, 14), aRz: 6 + wave(t, 0.9, 12), eR: -36 + wave(t, 2.1, 10), aLx: -20, aLz: 8, eL: -70, neck: 4, headY: wave(t, 0.4, 8), hipsY: wave(t, 0.5, 5) }),
  run: (t) => { const q = POSES.walk(t, 0, t * 8.6, 1); return { ...q, y: Math.abs(Math.cos(t * 8.6)) * 0.05 - 0.03, tL: q.tL * 1.4 - 8, tR: q.tR * 1.4 - 8, kL: q.kL * 1.4 + 8, kR: q.kR * 1.4 + 8, eL: -84, eR: -84, spine: 8 }; },
  lift: (t) => { const up = (0.5 - Math.cos(t * 1.7) / 2) ** 0.7; return { tL: -8 * (1 - up), tR: -8 * (1 - up), kL: 14 * (1 - up), kR: 14 * (1 - up), y: -0.02 * (1 - up), aLx: -48 - 122 * up, aRx: -48 - 122 * up, aLz: 6, aRz: -6, eL: -118 + 108 * up, eR: -118 + 108 * up, neck: -6 * up }; },
  yoga: (t) => { const a = 0.5 + 0.5 * Math.sin(t * 0.42), b = 0.5 + 0.5 * Math.sin(t * 0.21 + 1); return { y: -0.17 * a, tL: -52 * a, kL: 56 * a, tR: 26 * a, kR: 6 * a, tRz: -34 * b * (1 - a), aLx: -170 * (1 - b), aRx: -170 * (1 - b), aLz: 8 + 80 * b, aRz: -8 - 80 * b, eL: -4, eR: -4, neck: -6 }; },
  think: (t, h) => ({ ...seated(h), spine: 12, aRx: -44, aRz: 14, eR: -112, aLx: -30 - 20 * Math.max(0, wave(t, 0.7, 1)) ** 3, aLz: -4, eL: -54, neck: 16, headY: wave(t, 0.5, 6) }),
  ride: (t, h) => ({ ...seated(h), back: 9 * Math.sin(t * 3), tLz: 16, tRz: -16, tL: -64, tR: -64, kL: 78, kR: 78, aLx: -58, aRx: -58, eL: -22, eR: -22, neck: wave(t, 3, 5) }),
  soak: (t, h) => ({ y: h + 0.1 - 0.92, back: 16, tL: -78, tR: -78, kL: 66, kR: 66, aLx: -10, aRx: -10, aLz: 62, aRz: -62, eL: -30, eR: -30, neck: -8, headY: wave(t, 0.4, 16) }),
  jump: (t) => { const b = Math.abs(Math.sin(t * 2.9)); return { y: b * 0.62 - 0.1 * (1 - b), tL: -20 * (1 - b), tR: -20 * (1 - b), kL: 34 * (1 - b), kR: 34 * (1 - b), aLx: -40 - 110 * b, aRx: -40 - 110 * b, aLz: 20, aRz: -20, eL: -30, eR: -30 }; },
  throw: (t) => { const p = (t * 0.42) % 1, up = p < 0.3 ? 0 : p < 0.42 ? (p - 0.3) / 0.12 : p < 0.62 ? 1 : Math.max(0, 1 - (p - 0.62) / 0.15); return { tL: -16 * (1 - up), tR: -16 * (1 - up), kL: 28 * (1 - up), kR: 28 * (1 - up), y: -0.03 * (1 - up) + 0.1 * up * (p < 0.5 ? 1 : 0), aLx: -56 - 100 * up, aRx: -56 - 100 * up, aLz: -10, aRz: 10, eL: -84 + 72 * up, eR: -84 + 72 * up, neck: -14 }; },
  // On the stomach in the water: `flat` -1 turns them face down, head first
  swim: (t) => { const p = 0.5 - 0.5 * Math.cos(t * 2.4); return { y: 0.05, z: -0.85, flat: -1, aLx: -172 + 46 * p, aRx: -172 + 46 * p, aLz: 8 + 58 * p, aRz: -8 - 58 * p, eL: -20, eR: -20, tL: wave(t, 7, 9), tR: -wave(t, 7, 9), kL: 8, kR: 8, neck: -44 }; },
};
/** What somebody holds while they do this. */
export const HANDS = { guitar: 'guitar', drum: 'sticks', paint: 'brush', lift: 'weight', throw: 'ball' };
export const POSE_NAMES = Object.keys(POSES);
const ANGLE = Math.PI / 180;

let cloth;      // one material for everybody
export class Sim {
  constructor(member) {
    this.member = member; this.object = new THREE.Group(); this.body = new THREE.Group(); this.object.add(this.body); this.now = {}; this.clock = (member.name.length * 7 + member.skin) % 10;
    cloth ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    this.bones = LIST.map((name) => Object.assign(new THREE.Bone(), { name })); this.bone = Object.fromEntries(this.bones.map((b) => [b.name, b]));
    for (const [name, [parent, x, y, z]] of Object.entries(BONES)) { const [px, py, pz] = parent ? BONES[parent].slice(1) : [0, 0, 0]; this.bone[name].position.set(x - px, y - py, z - pz); if (parent) this.bone[parent].add(this.bone[name]); }
    this.make(); this.size = member.child ? 0.7 : 0.97 + (member.name.length % 5) * 0.012; this.body.scale.setScalar(this.size); if (member.child) this.bone.head.scale.setScalar(1.24);
  }
  make() {
    this.mesh = new THREE.SkinnedMesh(makeBody(this.member), cloth); this.mesh.add(this.bone.hips); this.bone.hips.updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(this.bones), new THREE.Matrix4()); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.raycast = () => {}; this.mesh.userData.noShade = true; this.body.add(this.mesh);
    // What they can hold in their hands
    const box = (w, h, d, color, x = 0, y = 0, z = 0, rx = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.8 })); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; m.raycast = () => {}; return m; };
    this.things = { book: new THREE.Group().add(box(0.3, 0.012, 0.21, '#7c4a3b'), box(0.27, 0.02, 0.19, '#dcd6c4', 0, 0.012)), plate: new THREE.Group().add(Object.assign(new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.075, 0.022, 18), new THREE.MeshStandardMaterial({ color: '#dfe0dc', roughness: 0.4 })), { castShadow: true, raycast() {} }), box(0.08, 0.03, 0.06, '#a5643c', 0.02, 0.02, 0.01), box(0.05, 0.025, 0.06, '#7f9a45', -0.045, 0.02, -0.01)) };
    for (const [name, g] of Object.entries(this.things)) { g.position.set(0, name === 'book' ? -0.06 : -0.1, name === 'book' ? 0.38 : 0.36); if (name === 'book') g.rotation.x = 0.9; this.bone.chest.add(g); }
    const round = (r, h, color, x = 0, y = 0, z = 0, side = false) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 18), new THREE.MeshStandardMaterial({ color, roughness: 0.6 })); m.position.set(x, y, z); if (side) m.rotation.z = Math.PI / 2; m.castShadow = true; m.raycast = () => {}; return m; }, put = (name, bone, g, x, y, z) => { g.position.set(x, y, z); this.bone[bone].add(g); this.things[name] = g; };
    const guitar = new THREE.Group().add(round(0.17, 0.08, '#b9793f'), round(0.13, 0.08, '#b9793f', 0, 0, -0.2), round(0.045, 0.084, '#2a201a', 0, 0, -0.1), box(0.045, 0.03, 0.5, '#4a3020', 0, 0.03, -0.52), box(0.07, 0.03, 0.12, '#4a3020', 0, 0.03, -0.8)); guitar.rotation.set(Math.PI / 2, 0, -1.13, 'ZXY'); put('guitar', 'chest', guitar, -0.08, -0.22, 0.2);
    put('sticks', 'handR', new THREE.Group().add(box(0.014, 0.014, 0.36, '#c9ad84', 0, -0.06, 0.16)), 0, 0, 0); put('stick2', 'handL', new THREE.Group().add(box(0.014, 0.014, 0.36, '#c9ad84', 0, -0.06, 0.16)), 0, 0, 0); put('brush', 'handR', new THREE.Group().add(box(0.012, 0.012, 0.2, '#a57c50', 0, -0.08, 0.08), box(0.018, 0.018, 0.04, '#8c3d32', 0, -0.08, 0.19)), 0, 0, 0);
    put('weight', 'handR', new THREE.Group().add(round(0.014, 1.5, '#8f9497', 0, 0, 0, true), ...[-0.56, 0.56].map((x) => round(0.18, 0.06, '#33373a', x, 0, 0, true))), 0.24, -0.08, 0.02); put('ball', 'chest', new THREE.Group().add(new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), new THREE.MeshStandardMaterial({ color: '#b5653a', roughness: 0.8 }))), 0, 0.02, 0.42);
    for (const g of Object.values(this.things)) g.visible = false;
  }
  /** Other hair or clothes. */
  change(member) { this.member = member; this.mesh.geometry.dispose(); this.mesh.geometry = makeBody(member); }
  dispose() { this.object.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.skeleton.dispose(); for (const g of Object.values(this.things)) for (const m of g.children) { m.geometry.dispose(); m.material.dispose(); } }

  /** Moves everything a bit toward a pose. `soft` 0 is at once. */
  pose(name, dt, { high = 0, steps = 0, moving = 0, hold = null, soft = 9 } = {}) {
    this.clock += dt; const kid = this.size, h = high / kid, want = POSES[name](this.clock, h, steps, moving), { now, bone } = this, k = soft ? 1 - Math.exp(-soft * dt) : 1;
    for (const key of new Set([...Object.keys(now), ...Object.keys(want)])) now[key] = (now[key] ?? 0) + ((want[key] ?? 0) - (now[key] ?? 0)) * k;
    const g = (key) => (now[key] ?? 0) * ANGLE, flat = now.flat ?? 0, set = (b, x, y = 0, z = 0) => bone[b].rotation.set(x, y, z);
    // Lying down turns the whole body onto its back, feet first
    this.body.rotation.x = -flat * Math.PI / 2 - g('back'); const back = g('back'); this.body.position.set(0, (now.y ?? 0) * kid + (back ? 0.92 * kid * (1 - Math.cos(back)) : 0), (back ? 0.92 * kid * Math.sin(back) : 0) + (now.z ?? 0) * kid);
    set('hips', 0, g('hipsY'), g('hipsZ')); set('spine', g('spine')); set('chest', g('chest'), g('chestY'), g('chestZ')); set('head', g('neck'), g('headY'));
    for (const [L, x] of [['L', 1], ['R', -1]]) { set(`thigh${L}`, g(`t${L}`), 0, g(`t${L}z`)); set(`shin${L}`, g(`k${L}`)); set(`foot${L}`, g(`f${L}`)); bone[`arm${L}`].rotation.set(g(`a${L}x`), 0, g(`a${L}z`)); set(`fore${L}`, g(`e${L}`), 0, x * 0.02); }
    for (const [name, thing] of Object.entries(this.things)) thing.visible = hold === name || (name === 'stick2' && hold === 'sticks');
  }
}
