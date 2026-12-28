// The land: meadows, lawns, streets and the colours of the zones. It is one big sheet, and the graphics card draws every street and line on it.
// What it has to draw where stands in a tiny picture with one dot for each square of the map. Your own roads and their lots come from ownground.js.
import * as THREE from 'three';
import { Script, scene, ui, clamp } from 'spritez';
import { COLS, MAIN_ROW, NONE, ROWS } from './map.js';
import { OwnGround, Ribbon } from './ownground.js';
import { special } from './surface.js';
import { HALF, LOT, METRE, hills, world } from './world.js';

const WIDE = 760;           // of the whole land, far beyond the map
/** How high the land is. The map itself is flat, and hills begin a bit outside of it. */
export function heightAt(x, z) {
  const out = Math.hypot(Math.max(0, Math.abs(x) - HALF[0] - 6), Math.max(0, Math.abs(z) - HALF[1] - 6)), rise = clamp(out / 150, 0, 1) ** 1.6;
  if (!rise) return 0;
  const road = clamp((Math.abs(z) - 5) / 45, 0, 1), high = hills(x / 70 + 9, z / 70 + 4) * 30 + hills(x / 27, z / 27) * 7 - 5;
  return Math.max(0, rise * high * road * road * (3 - 2 * road));
}

// The highway: two lanes in each direction, grass in the middle, and a short extra lane in front of every crossing for turning left.
// Its measures are the same as in roads.js: the lanes lie 5 and 8.6 metres from the middle, the one for turning left 1.5 metres.
const HIGHWAY = `
    float hy = abs(p.y), away = p.y > 0.0 ? 1.0 : -1.0, column = floor((float(c.x) + 3.5) / 7.0) * 7.0, qx = p.x - (column - ${((COLS - 1) / 2).toFixed(1)}) * 14.0; bool open = gOpen(int(column));
    float u = fract(t.x), inE = gOpen(c.x + 1) ? -0.3 : gOpen(c.x + 2) ? mix(2.6, -0.3, smoothstep(0.0, 0.75, u)) : 2.6, inW = gOpen(c.x - 1) ? -0.3 : gOpen(c.x - 2) ? mix(2.6, -0.3, smoothstep(0.0, 0.75, 1.0 - u)) : 2.6;
    float d = min(max(inE - p.y, p.y - 12.9), max(inW + p.y, -p.y - 12.9)), grain = 0.8 + 0.4 * small; vec4 arm = gRead(ivec2(int(column), p.y > 0.0 ? ${MAIN_ROW + 1} : ${MAIN_ROW - 1})); bool side = open && int(arm.b * 255.0 + 0.5) > 15;
    if (open) d = min(d, max(abs(qx) - 7.0, hy - 12.9));
    if (side) { float s = max(abs(qx) - 4.5, 10.0 - hy), h = clamp(0.5 + 0.5 * (s - d) / 5.0, 0.0, 1.0), both = mix(s, d, h) - 5.0 * h * (1.0 - h); d = mix(d, both, step(0.5, arm.a)); }
    vec3 tar = vec3(0.066, 0.066, 0.068) * (0.8 + 0.4 * mid) * mix(1.0, 0.75 + 0.5 * kNoise(p * 19.0), fine), white = vec3(0.64, 0.63, 0.59) * (0.8 + 0.3 * small), yellow = vec3(0.55, 0.36, 0.06) * (0.8 + 0.3 * small);
    tar *= 1.0 + 0.16 * (smoothstep(0.8, 0.2, abs(abs(hy - 5.0) - 0.85)) + smoothstep(0.8, 0.2, abs(abs(hy - 8.6) - 0.85)));      // wheels polish it
    bool inside1 = open && abs(qx) < 7.1; float inner1 = p.y > 0.0 ? inE : inW, along = qx * away;      // along: below 0 is before the crossing, as a driver sees it
    float mark = 0.0;
    if (!inside1 && hy < 12.9) {
      mark = max(smoothstep(0.09 + soft, 0.09, abs(hy - 10.5)), smoothstep(0.07 + soft, 0.07, abs(hy - 6.8)) * smoothstep(1.6 + soft, 1.6, abs(fract(p.x / 10.0) - 0.5) * 10.0));
      float turn = smoothstep(2.4, 1.0, inner1); mark = max(mark, turn * smoothstep(0.07 + soft, 0.07, abs(hy - 3.2)));
      if (open && along < 0.0) mark = max(mark, smoothstep(0.25 + soft, 0.25, abs(along + 7.7)) * step(inner1 + 0.3, p.y * away) * step(hy, 10.5));
      tar = mix(tar, white, mark * 0.85); float edge1 = p.y * away - inner1 - 0.55; tar = mix(tar, yellow, smoothstep(0.08 + soft, 0.08, abs(edge1)) * 0.9);
    }
    if (inside1 && hy < 12.9) tar = mix(tar, white, smoothstep(0.9 + soft, 0.9, abs(abs(qx) - 5.95)) * mix(smoothstep(0.25 - soft, 0.25 + soft, abs(fract(p.y) - 0.5)), 0.5, smoothstep(0.2, 0.5, soft)) * 0.85);
    if (side && hy > 12.9) {
      tar = mix(tar, white, smoothstep(0.22 + soft, 0.22, abs(hy - 14.6)) * step(0.2, -qx * -away * -1.0) * step(abs(qx), 4.2) * 0.85);
      tar = mix(tar, yellow, smoothstep(0.075 + soft, 0.075, abs(qx)) * step(15.2, hy) * 0.9);
    }
    vec3 verge = mix(vec3(0.23, 0.21, 0.17) * grain, grass * 0.9, smoothstep(0.25, 0.9, d + small * 0.5));
    if (side) { float w = max(abs(abs(qx) - 5.95) - 0.75, 12.9 - hy); vec3 walk = vec3(0.31, 0.298, 0.274) * grain * (1.0 - 0.22 * kLine(p.y, 1.5, 0.03, soft)); verge = mix(verge, walk, smoothstep(soft, -soft, w) * arm.a); }
    if (hy < 4.0) verge = mix(vec3(0.42, 0.41, 0.385) * grain, verge, smoothstep(0.25 - soft, 0.25 + soft, d));      // the strip in the middle has a kerb
    ink = mix(tar, verge, smoothstep(-soft, soft, d)); kRough = mix(0.88, 0.96, step(0.0, d)); kHigh = -0.12 * smoothstep(0.1, -0.05, d);`;

const DRAW = `
  vec2 p = gSpot / ${METRE.toFixed(2)}, t = p / ${LOT.toFixed(1)} + vec2(${(COLS / 2).toFixed(1)}, ${(ROWS / 2).toFixed(1)}), q = (fract(t) - 0.5) * ${LOT.toFixed(1)};
  ivec2 c = ivec2(floor(t)); float soft = max(length(fwidth(p)) * 0.6, 0.012), kRough = 0.97, kHigh = 0.0; vec4 here = gRead(c);
  int code = int(here.r * 255.0 + 0.5), zone = code & 15, state = int(here.g * 255.0 + 0.5), ways = int(here.b * 255.0 + 0.5);
  // Is this a lot beside a road that you have built? Then its own numbers count, and q is turned like the lot
  bool picked = code > 15, mine = false; float seed = kLuck(vec2(c)), fade = here.a; vec4 own = vec4(20.0, 20.0, 3.5, 60.0);
  if (t.x > 0.0 && t.y > 0.0 && t.x < ${COLS}.0 && t.y < ${ROWS}.0) {
    own = textureLod(gRoads, t / vec2(${COLS}.0, ${ROWS}.0), 0.0); vec4 ids = texelFetch(gLotMap, ivec2(t * 20.0), 0) * 255.0 + 0.5;
    for (int k = 0; k < 2; k++) {
      int id = k == 0 ? int(ids.r) + int(ids.g) * 256 : int(ids.b) + int(ids.a) * 256; if (id == 0 || mine) continue;
      ivec2 row = ivec2(id % 32 * 2, id / 32); vec4 l = texelFetch(gLots, row, 0), m = texelFetch(gLots, row + ivec2(1, 0), 0); vec2 o = p - l.xy, b = vec2(o.x * l.z - o.y * l.w, o.x * l.w + o.y * l.z);
      if (max(abs(b.x), abs(b.y)) < 7.0) { mine = true; q = b; code = int(m.x + 0.5); zone = code & 15; picked = code > 15; state = int(m.y + 0.5); fade = m.z; seed = m.w; ways = 0; }
    }
  }
  float fine = 1.0 - smoothstep(0.03, 0.14, soft), wide = kCloud(p / 95.0), mid = kCloud(p / 21.0 + 5.0), small = kCloud(p / 3.1);
  // Grass: a photo in two sizes, so that nobody sees it repeat
  vec3 photo = mix(texture2D(gGrass, p / 4.3).rgb, texture2D(gGrass, vec2(p.y + p.x * 0.3, p.x - p.y * 0.3) / 15.0).rgb, 0.45);
  vec3 grass = photo * mix(vec3(1.75, 1.55, 1.25), vec3(1.15, 1.35, 1.0), smoothstep(0.3, 0.65, wide)) * (0.72 + 0.56 * mid) * (0.86 + 0.28 * small);
  vec3 ink = grass;
  // Around the map lie fields of farmers
  float out1 = max(abs(gSpot.x) - ${HALF[0].toFixed(1)}, abs(gSpot.y) - ${HALF[1].toFixed(1)});
  if (out1 > 0.0) {
    vec2 f = mat2(0.96, 0.28, -0.28, 0.96) * p / vec2(210.0, 150.0) + (kNoise(p / 260.0) - 0.5) * 0.5, one = floor(f), e = abs(fract(f) - 0.5); float kind = kLuck(one), rows = 0.93 + 0.07 * sin(dot(p, kind < 0.5 ? vec2(1.9, 0.6) : vec2(0.5, 1.8))) * fine;
    vec3 crop = kind < 0.3 ? vec3(0.30, 0.24, 0.10) : kind < 0.5 ? vec3(0.10, 0.15, 0.035) : kind < 0.62 ? vec3(0.15, 0.10, 0.06) : grass;
    crop = mix(crop * rows * (0.75 + 0.5 * mid), grass * 0.62, smoothstep(0.478, 0.49, max(e.x, e.y)));
    ink = mix(ink, crop, smoothstep(4.0, 9.0, out1) * smoothstep(9.0, 2.0, gHigh)); ink = mix(ink, grass * vec3(0.45, 0.55, 0.45), smoothstep(4.0, 12.0, gHigh));      // and woods on the hills
  }
  if (zone > 0 && (state == 1 || state == 2)) {
    vec3 earth = vec3(0.21, 0.15, 0.10) * (0.6 + 0.55 * mid + 0.35 * small);
    vec3 lawn = mix(photo, vec3(0.085, 0.115, 0.03), 0.45) * vec3(1.25, 1.5, 0.95) * (0.8 + 0.4 * small) * (0.88 + 0.24 * seed);
    vec3 paved = vec3(0.27, 0.258, 0.236) * (0.7 + 0.35 * small + 0.25 * mid) * (1.0 - 0.18 * max(kLine(q.x, 2.8, 0.04, soft), kLine(q.y, 2.8, 0.04, soft)));
    ink = state == 1 ? earth : zone == 1 ? mix(earth, lawn, fade) : mix(earth, paved, fade);
  }
  bool high = abs(p.y) < 21.0;      // the highway, with the grass beside it
  if (high) {
    ${HIGHWAY}
  }
  bool street = ways > 15 && !high, built = !street && !high && own.x < 2.4;
  if (street || built) {      // a street: d is how far it is to the edge of the asphalt, below 0 is on it
   float d = own.x, whites = 0.0, yellows = 0.0, slabs = kLine(own.z, 1.5, 0.03, soft); bool town = true, shops = false; vec3 beyond = ink;
   if (built) {      // a road that you have built
    yellows = smoothstep(0.075 + soft, 0.075, abs(own.y)) * smoothstep(1.5 + soft, 1.5, own.z) * smoothstep(7.5, 8.0, own.w) * step(d, -1.0);
    whites = smoothstep(0.9 + soft, 0.9, abs(own.w - 5.7)) * smoothstep(-0.45, -0.65, d) * mix(smoothstep(0.25 - soft, 0.25 + soft, abs(fract(own.y) - 0.5)), 0.5, smoothstep(0.2, 0.5, soft));
   } else {
    float n = gArm(vec2(q.x, -q.y), ways, 1), e = gArm(vec2(q.y, q.x), ways, 2), s = gArm(q, ways, 4), w = gArm(vec2(q.y, -q.x), ways, 8), u = min(e, w), k = 3.0; d = min(n, s);
    float h = clamp(0.5 + 0.5 * (u - d) / k, 0.0, 1.0), arms = float(((ways & 1) + ((ways >> 1) & 1) + ((ways >> 2) & 1) + ((ways >> 3) & 1)));
    d = d > 90.0 || u > 90.0 ? min(d, u) : mix(u, d, h) - k * h * (1.0 - h);
    if (arms < 1.5) d = min(d, length(q) - 5.2);
    bool flat1 = (ways & 15) == 10, up1 = (ways & 15) == 5;
    if (arms > 1.5 && arms < 2.5 && !flat1 && !up1) {      // a bend is round on the outside too
      vec2 inner = vec2((ways & 2) != 0 ? 4.5 : -4.5, (ways & 4) != 0 ? 4.5 : -4.5), from = (q - inner) * sign(inner); if (from.x < 0.0 && from.y < 0.0) d = max(d, length(from) - 9.0);
    }
    ivec2 look = ivec2(q.x > 0.0 ? 1 : -1, q.y > 0.0 ? 1 : -1);      // at a corner, the lot across it says whether there is a sidewalk
    if (flat1) look = ivec2(0, q.y > 0.0 ? 1 : -1); if (up1) look = ivec2(q.x > 0.0 ? 1 : -1, 0);
    int beside = int(gRead(c + look).r * 255.0 + 0.5) & 15; town = beside > 0 || own.x < 4.0; shops = beside == 2; beyond = grass * 0.95;
    slabs = max(kLine(p.x, 1.5, 0.03, soft), kLine(p.y, 1.5, 0.03, soft));
    if (flat1 || up1) { vec2 m = flat1 ? vec2(q.x, q.y) : vec2(q.y, q.x); yellows = smoothstep(0.075 + soft, 0.075, abs(m.y)) * smoothstep(1.5 + soft, 1.5, abs(abs(m.x) - 3.5)); if (!town) whites = smoothstep(0.06 + soft, 0.06, abs(d + 0.25)); }
    else if (arms > 2.5) {      // white stripes to walk over at a crossing
      vec2 m = abs(q.x) > abs(q.y) ? q : q.yx; int side = abs(q.x) > abs(q.y) ? (q.x > 0.0 ? 2 : 8) : (q.y > 0.0 ? 4 : 1);
      if ((ways & side) != 0) whites = smoothstep(0.9 + soft, 0.9, abs(abs(m.x) - 5.7)) * smoothstep(4.2, 4.0, abs(m.y)) * mix(smoothstep(0.25 - soft, 0.25 + soft, abs(fract(m.y / 1.0) - 0.5)), 0.5, smoothstep(0.2, 0.5, soft));
    }
   }
    float grain = 0.8 + 0.4 * small;
    vec3 tar = vec3(0.058, 0.058, 0.060) * (0.78 + 0.44 * mid) * mix(1.0, 0.75 + 0.5 * kNoise(p * 19.0), fine); tar *= 1.0 + 0.16 * smoothstep(0.9, 0.2, abs(abs(d + 3.05) - 0.8));      // wheels polish it
    vec3 walk = vec3(0.31, 0.298, 0.274) * grain * (1.0 - 0.22 * slabs), verge = d < 0.75 ? grass * 0.95 : beyond;
    vec3 road = town ? mix(verge, walk, max(smoothstep(0.7 - soft, 0.7 + soft, d) * smoothstep(2.2 + soft, 2.2 - soft, d), shops ? 1.0 : 0.0)) : mix(vec3(0.23, 0.20, 0.155) * grain, grass, smoothstep(0.5, 1.5, d + small * 0.7));
    if (town) road = mix(vec3(0.42, 0.41, 0.385) * grain, road, smoothstep(0.24 - soft, 0.24 + soft, d));      // the kerb
    vec3 white = vec3(0.62, 0.61, 0.57) * (0.75 + 0.35 * small), yellow = vec3(0.55, 0.36, 0.06) * (0.8 + 0.3 * small); tar = mix(mix(tar, yellow, yellows * 0.9), white, whites * 0.85);
    road = mix(tar, road, smoothstep(-soft, soft, d)); kHigh = -0.12 * smoothstep(0.1, -0.05, d); kRough = mix(0.88, 0.96, step(0.0, d));
    ink = mix(ink, road, street ? here.a : 1.0);
  }
  // Colours of the zones, and lines between the lots while a tool is in your hand
  vec3 shine = vec3(0.0); vec2 r = abs(q); float rim = 7.0 - max(r.x, r.y);
  bool lot = c.x >= 0 && c.y >= 0 && c.x < ${COLS} && c.y < ${ROWS} && c.x % 7 != 0 && c.y % 3 != 0 && !high && state != 3;
  if (mine || (lot && !built)) {
    bool endX = mine || (int(gRead(c + ivec2(q.x > 0.0 ? 1 : -1, 0)).r * 255.0 + 0.5) & 15) != zone, endZ = mine || (int(gRead(c + ivec2(0, q.y > 0.0 ? 1 : -1)).r * 255.0 + 0.5) & 15) != zone; float clear1 = mine ? smoothstep(2.0, 2.3, own.x) : 1.0;
    if (zone > 0) {
      vec3 hue = zone == 1 ? gHomes : gShops; float border = smoothstep(0.45 + soft, 0.45, min(endX ? 7.0 - r.x : 9.0, endZ ? 7.0 - r.y : 9.0)), a = state == 0 ? 0.13 + 0.07 * gLines : 0.2 * gLines;
      a = max(a, border * (state == 0 ? 0.95 : 0.9 * gLines)) * clear1; ink = mix(ink, hue, a); shine += hue * a * 0.1;
    }
    float line = smoothstep(0.10 + soft, 0.10, rim) * gLines * 0.30 * clear1; ink = mix(ink, vec3(1.0), line); shine += line * 0.1;
    if (picked) { float a = max(0.45, smoothstep(0.6 + soft, 0.6, rim)) * clear1; ink = mix(ink, gHue, a); shine += gHue * a * 0.3; }
  }
  diffuseColor.rgb = ink;`;

export default class Ground extends Script {
  static props = { homesColor: '#ffc23d', shopsColor: '#3da5ff', clearColor: '#ff4a36', roadColor: '#dfe9f2', familyColor: '#6fd08a' };      // the colours of the zones, of "Clear", of a road that you are planning, and of a lot for a family of yours

  start() {
    world.ground = this;
    this.data = new Uint8Array(COLS * ROWS * 4);
    this.map = new THREE.DataTexture(this.data, COLS, ROWS);
    this.map.minFilter = this.map.magFilter = THREE.NearestFilter;
    const grass = new THREE.TextureLoader().load(ui.url('assets/surfaces/grass.webp'));
    grass.wrapS = grass.wrapT = THREE.RepeatWrapping; grass.colorSpace = THREE.SRGBColorSpace; grass.anisotropy = 8;
    const color = (c) => new THREE.Color(c);
    this.hues = { homes: color(this.homesColor), shops: color(this.shopsColor), clear: color(this.clearColor), road: color(this.roadColor), family: color(this.familyColor) };
    this.own = new OwnGround();
    this.look = { gMap: { value: this.map }, gRoads: { value: this.own.roadMap }, gLotMap: { value: this.own.lotMap }, gLots: { value: this.own.lotData }, gGrass: { value: grass }, gHomes: { value: this.hues.homes }, gShops: { value: this.hues.shops }, gHue: { value: color('#fff') }, gLines: { value: 0 } };
    const g = new THREE.PlaneGeometry(WIDE, WIDE, 190, 190).rotateX(-Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, heightAt(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    this.mesh = new THREE.Mesh(g, special('city ground', {}, {
      uniforms: this.look,
      vertexTop: 'varying vec2 gSpot; varying float gHigh;', vertex: 'gSpot = (modelMatrix * vec4(transformed, 1.0)).xz; gHigh = transformed.y;',
      top: `varying vec2 gSpot; varying float gHigh; uniform sampler2D gMap, gGrass, gRoads, gLotMap, gLots; uniform vec3 gHomes, gShops, gHue; uniform float gLines;
        vec4 gRead(ivec2 c) { if (c.x < 0 || c.y < 0 || c.x >= ${COLS} || c.y >= ${ROWS}) return vec4(0.0); return texelFetch(gMap, c, 0); }
        // One arm of a street, from the middle of the square to its edge (toward +y), 9 metres wide
        float gArm(vec2 q, int ways, int side) { if ((ways & side) == 0) return 99.0; return max(abs(q.x) - 4.5, -q.y - 4.5); }
        // Does a street cross the highway in this column?
        bool gOpen(int k) { return k >= 0 && k < ${COLS} && k % 7 == 0 && (int(gRead(ivec2(k, ${MAIN_ROW})).b * 255.0 + 0.5) & 5) != 0; }`,
      color: DRAW, rough: 'roughnessFactor = kRough;', normal: `normal = kBump(normal, -vViewPosition, kHigh * ${METRE.toFixed(2)});`, glow: 'totalEmissiveRadiance += shine;',
    }));
    this.mesh.receiveShadow = true; this.mesh.raycast = () => {};
    scene.three.add(this.mesh);
    // A red glass box over everything that "Clear" would take away
    this.box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: this.hues.clear, transparent: true, opacity: 0.3, depthWrite: false }));
    this.box.visible = false; this.box.raycast = () => {}; this.mesh.add(this.box);
    this.ribbon = new Ribbon(this.mesh); this.picked = []; this.pickedKey = '';
    this.fresh = new Map();      // squares that have just changed: they fade in
    this.shown = null;
  }
  onDestroy() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); for (const t of [this.map, this.own.roadMap, this.own.lotMap, this.own.lotData]) t.dispose(); }

  /** Lights up lots in the colour of a tool: 'homes', 'shops' or 'clear'. `box`: the rectangle that "Clear" is about, [x0, z0, x1, z1] in squares. */
  mark(tool, lots = [], box = null) {
    const key = `${tool} ${lots.join()}`; this.box.visible = !!box;
    if (key !== this.pickedKey) { this.pickedKey = key; for (const i of this.picked) this.pick(i, 0); this.picked = lots; for (const i of lots) this.pick(i, 16); if (tool) this.look.gHue.value.copy(this.hues[tool]); }
    if (!box) return;
    const [x0, x1] = [Math.min(box[0], box[2]), Math.max(box[0], box[2]) + 1], [z0, z1] = [Math.min(box[1], box[3]), Math.max(box[1], box[3]) + 1], side = LOT * METRE;
    this.box.scale.set((x1 - x0) * side, 11 * METRE, (z1 - z0) * side); this.box.position.set(((x0 + x1) / 2 - COLS / 2) * side, 0.02, ((z0 + z1) / 2 - ROWS / 2) * side);
  }
  pick(i, on) { if (i < COLS * ROWS) { this.data[i * 4] = (this.data[i * 4] & 15) + on; this.map.needsUpdate = true; } else this.showOwn(i); }
  /** Shows a planned road, or in red one that cannot be built or would be taken away. */
  plan(lines = [], spots = [], good = true) { const key = JSON.stringify([lines.map((l) => [l.length, l.points[0], l.points.at(-1)]), spots, good]); if (key !== this.planKey) { this.planKey = key; this.ribbon.show(lines, spots, this.hues[good ? 'road' : 'clear']); } }

  /** One lot beside your own roads. */
  showOwn(i) {
    const { city } = world.game, place = city.places.get(i), state = place ? (place.built < 1 ? 1 : 2) : 0; if (this.states.get(i) !== state && state) this.fresh.set(i, this.calm ? 1 : 0);
    this.states.set(i, state); this.own.set(i, city.zoneOf(i) + (this.picked.includes(i) ? 16 : 0), state, this.fresh.get(i) ?? 1);
  }

  lateUpdate(dt) {
    const { city, opened } = world.game, stamp = `${opened} ${city.built}`, { data } = this, lines = this.look.gLines;
    lines.value += ((world.tools?.tool ? 1 : 0) - lines.value) * Math.min(1, dt * 9);
    if (stamp !== this.shown) {
      const first = this.calm = !this.shown?.startsWith(`${opened} `), { own } = city, laid = `${opened} ${own.stamp}`;
      this.shown = stamp; this.pickedKey = ''; this.picked = [];
      if (laid !== this.laid) { if (first) this.own.forget(); this.laid = laid; this.own.drawRoads(own); this.own.drawLots(own); }
      if (first) { this.states = new Map(); this.fresh.clear(); }
      for (const i of this.own.slots.keys()) this.showOwn(i);
      for (let i = 0; i < COLS * ROWS; i++) {
        const place = city.places.get(i), now = [city.zone[i], place ? (place.built < 1 ? 1 : 2) : city.zone[i] === NONE && !city.open.has(i) ? 3 : 0, city.streets.has(i) ? 16 + city.ways(i) : 0], n = i * 4;
        if (data[n + 1] !== now[1] || (data[n + 2] > 0) !== (now[2] > 0)) this.fresh.set(i, first ? 1 : 0);
        data.set(now, n);
      }
      this.map.needsUpdate = true;
    }
    for (const [i, t] of this.fresh) { const n = Math.min(1, t + dt * 1.8); if (n >= 1) this.fresh.delete(i); else this.fresh.set(i, n); if (i < COLS * ROWS) { data[i * 4 + 3] = n * 255; this.map.needsUpdate = true; } else this.showOwn(i); }
  }
}
