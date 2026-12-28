// Lines and curves on the map, in metres. x goes to the east, z to the south. Streets, cars and people all move along these.

/** A line to go along. at(s) is the spot after s metres. Before the beginning and after the end it goes straight on. */
export class Line {
  constructor(points) {
    this.points = points.filter((p, n) => !n || Math.hypot(p[0] - points[n - 1][0], p[1] - points[n - 1][1]) > 0.001);
    if (this.points.length < 2) this.points = [points[0], [points[0][0] + 0.01, points[0][1]]];
    this.sums = [0];
    for (let n = 1; n < this.points.length; n++) this.sums.push(this.sums[n - 1] + Math.hypot(this.points[n][0] - this.points[n - 1][0], this.points[n][1] - this.points[n - 1][1]));
    this.length = this.sums.at(-1);
  }
  at(s) {
    const { points, sums } = this; let n = 1;
    if (points.length > 24) { let a = 1, b = points.length - 1; while (a < b) { const m = (a + b) >> 1; if (sums[m] < s) a = m + 1; else b = m; } n = a; }
    else while (n < points.length - 1 && sums[n] < s) n++;
    const a = points[n - 1], b = points[n], t = (s - sums[n - 1]) / (sums[n] - sums[n - 1]);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }
  /** The way it goes after s metres. */
  dir(s) { const a = this.at(s - 1), b = this.at(s + 1); return unit(b[0] - a[0], b[1] - a[1]); }
  /** The place on the line that is nearest to a spot: { s, away } */
  near(x, z) {
    let best = { s: 0, away: Infinity };
    for (let n = 1; n < this.points.length; n++) {
      const [ax, az] = this.points[n - 1], [bx, bz] = this.points[n], long = this.sums[n] - this.sums[n - 1];
      const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / long ** 2)), away = Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z);
      if (away < best.away) best = { s: this.sums[n - 1] + t * long, away };
    }
    return best;
  }
  /** The part between two places on it, with a point about every `step` metres. */
  part(from, to, step = 2.5) { const n = Math.max(1, Math.round(Math.abs(to - from) / step)); return Array.from({ length: n + 1 }, (_, k) => this.at(from + (to - from) * k / n)); }
}
export const unit = (x, z) => { const l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
/** What is to the right of somebody who goes this way. */
export const right = ([x, z]) => [-z, x];
export const add = ([x, z], [dx, dz], much = 1) => [x + dx * much, z + dz * much];
/** How far you have to turn from one way to another. Above 0 is to the right. */
export const angle = (a, b) => Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]);

/** A street seen from its middle: u is how far along it, v how far to its right. at() turns that into a spot on the map, uv() back again. */
export class Axis {
  constructor(line, zero) { this.line = line; this.zero = zero; }
  dir(u) { return this.line.dir(u + this.zero); }
  at(u, v) { return add(this.line.at(u + this.zero), right(this.dir(u)), v); }
  uv(x, z) { const { s } = this.line.near(x, z), [px, pz] = this.line.at(s), [rx, rz] = right(this.line.dir(s)); return [s - this.zero, (x - px) * rx + (z - pz) * rz]; }
}

/** From a to b around a corner, as round as there is room for. */
export function bend(a, corner, b, most = 12) {
  const la = Math.hypot(corner[0] - a[0], corner[1] - a[1]), lb = Math.hypot(b[0] - corner[0], b[1] - corner[1]), r = Math.min(la, lb, most);
  if (r < 0.3) return [a, corner, b];
  const h = [(corner[0] - a[0]) / la, (corner[1] - a[1]) / la], k = [(b[0] - corner[0]) / lb, (b[1] - corner[1]) / lb], out = [a];
  for (let n = 0; n <= 8; n++) { const t = n / 8 * Math.PI / 2, u = Math.sin(t) - 1, v = 1 - Math.cos(t); out.push([corner[0] + (h[0] * u + k[0] * v) * r, corner[1] + (h[1] * u + k[1] * v) * r]); }
  return [...out, b];
}
/** From a to b softly to the side, such as into another lane. `alongX`: the street goes from west to east. */
export function glide(a, b, alongX) {
  return Array.from({ length: 9 }, (_, n) => { const t = n / 8, s = t * t * (3 - 2 * t); return [a[0] + (b[0] - a[0]) * (alongX ? t : s), a[1] + (b[1] - a[1]) * (alongX ? s : t)]; });
}
/** Where two lines meet that go through a and b. */
export function meet(a, da, b, db) {
  const c = da[0] * db[1] - da[1] * db[0]; if (Math.abs(c) < 0.05) return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  return add(a, da, ((b[0] - a[0]) * db[1] - (b[1] - a[1]) * db[0]) / c);
}

/** Part of a circle: begins at a in direction `d` and ends at b. */
export function arc(a, d, b) {
  const c = [b[0] - a[0], b[1] - a[1]], turn = angle(d, c), far = Math.hypot(...c); if (Math.abs(turn) < 0.01) return [a, b];
  const r = far / (2 * Math.sin(turn)), n = Math.max(2, Math.ceil(Math.abs(r * turn * 2) / 2.5)), side = right(d);
  return Array.from({ length: n + 1 }, (_, k) => { const t = 2 * turn * k / n; return [a[0] + r * (Math.sin(t) * d[0] + (1 - Math.cos(t)) * side[0]), a[1] + r * (Math.sin(t) * d[1] + (1 - Math.cos(t)) * side[1])]; });
}
/** A soft curve that begins at a in direction `da` and arrives at b in direction `db`. */
export function curve(a, da, b, db) {
  const far = Math.hypot(b[0] - a[0], b[1] - a[1]), p = add(a, da, far * 0.4), q = add(b, db, -far * 0.4), n = Math.max(4, Math.ceil(far / 1.5));
  return Array.from({ length: n + 1 }, (_, k) => { const t = k / n, u = 1 - t; return [0, 1].map((i) => u * u * u * a[i] + 3 * u * u * t * p[i] + 3 * u * t * t * q[i] + t * t * t * b[i]); });
}
/** Makes the corners of a line round. */
export function round(points, radius) {
  const out = [points[0]];
  for (let n = 1; n + 1 < points.length; n++) {
    const p = points[n], a = points[n - 1], b = points[n + 1], h = unit(p[0] - a[0], p[1] - a[1]), k = unit(b[0] - p[0], b[1] - p[1]), turn = angle(h, k), t = Math.tan(Math.abs(turn) / 2);
    if (Math.abs(turn) < 0.01) { out.push(p); continue; }
    const room = Math.min(radius * t, Math.hypot(p[0] - a[0], p[1] - a[1]) * (n > 1 ? 0.5 : 1), Math.hypot(b[0] - p[0], b[1] - p[1]) * (n + 2 < points.length ? 0.5 : 1)), r = room / t;
    out.push(...arc(add(p, h, -room), h, add(p, k, room)).filter(() => r > 0));
  }
  return [...out, points.at(-1)];
}
/** The radius of the tightest bend in a line. */
export function tightest(line) {
  let least = Infinity;
  for (let s = 2.5; s < line.length - 2.5; s += 1.5) { const a = line.at(s - 2.5), b = line.at(s), c = line.at(s + 2.5), t = Math.abs(angle([b[0] - a[0], b[1] - a[1]], [c[0] - b[0], c[1] - b[1]])); if (t > 0.001) least = Math.min(least, 2.5 / t); }
  return least;
}
/** Where two lines cross: [how far along the first, how far along the second], for every crossing. */
export function crossings(p, q) {
  const out = [];
  for (let n = 1; n < p.points.length; n++) for (let m = 1; m < q.points.length; m++) {
    const [ax, az] = p.points[n - 1], [bx, bz] = p.points[n], [cx, cz] = q.points[m - 1], [dx, dz] = q.points[m];
    if (Math.max(ax, bx) < Math.min(cx, dx) || Math.min(ax, bx) > Math.max(cx, dx) || Math.max(az, bz) < Math.min(cz, dz) || Math.min(az, bz) > Math.max(cz, dz)) continue;
    const k = (bx - ax) * (dz - cz) - (bz - az) * (dx - cx); if (Math.abs(k) < 1e-9) continue;
    const t = ((cx - ax) * (dz - cz) - (cz - az) * (dx - cx)) / k, u = ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / k;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) out.push([p.sums[n - 1] + t * (p.sums[n] - p.sums[n - 1]), q.sums[m - 1] + u * (q.sums[m] - q.sums[m - 1])]);
  }
  return out;
}
