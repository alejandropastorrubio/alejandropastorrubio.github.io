// Procedural brain: a signed distance field for the lobes, folded by noise.
// Used by the site (brain/app.js) and by tools/brain_points.js for the README artwork.
// Axes: x left/right, y up, z front.
const BrainShape = (() => {
  function rng(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // gradient noise
  const perm = new Uint8Array(512);
  {
    const r = rng(11), a = [...Array(256).keys()];
    for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    for (let i = 0; i < 512; i++) perm[i] = a[i & 255];
  }
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
  const mix = (a, b, t) => a + (b - a) * t;
  const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function grad(h, x, y, z) {
    h &= 15;
    const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z;
    return (h & 1 ? -u : u) + (h & 2 ? -v : v);
  }
  function noise(x, y, z) {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    x -= X; y -= Y; z -= Z;
    const u = fade(x), v = fade(y), w = fade(z), i = X & 255, j = Y & 255, k = Z & 255;
    const A = perm[i] + j, AA = perm[A] + k, AB = perm[A + 1] + k, B = perm[i + 1] + j, BA = perm[B] + k, BB = perm[B + 1] + k;
    return mix(
      mix(mix(grad(perm[AA], x, y, z), grad(perm[BA], x - 1, y, z), u), mix(grad(perm[AB], x, y - 1, z), grad(perm[BB], x - 1, y - 1, z), u), v),
      mix(mix(grad(perm[AA + 1], x, y, z - 1), grad(perm[BA + 1], x - 1, y, z - 1), u), mix(grad(perm[AB + 1], x, y - 1, z - 1), grad(perm[BB + 1], x - 1, y - 1, z - 1), u), v), w);
  }

  // [centre, radii] of the right side; the left side mirrors x
  const LOBES = [
    [[.33, .24, -.06], [.45, .53, .93]],   // parietal mass
    [[.29, .13, .52], [.36, .42, .47]],    // frontal
    [[.47, -.25, .2], [.23, .19, .55]],    // temporal
    [[.26, .06, -.68], [.31, .37, .36]],   // occipital
  ];
  const CEREBELLUM = [[.22, -.4, -.6], [.31, .22, .3]];
  function ellipsoid(x, y, z, [c, r]) {
    x -= c[0]; y -= c[1]; z -= c[2];
    const k0 = Math.hypot(x / r[0], y / r[1], z / r[2]);
    const k1 = Math.hypot(x / (r[0] * r[0]), y / (r[1] * r[1]), z / (r[2] * r[2]));
    return k1 < 1e-6 ? -r[0] : k0 * (k0 - 1) / k1;
  }
  const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };
  function cerebrum(x, y, z) {
    x = Math.abs(x);
    let d = 9;
    for (const l of LOBES) d = smin(d, ellipsoid(x, y, z, l), .09);
    return Math.max(d, .028 - x);            // longitudinal fissure
  }
  const cerebellum = (x, y, z) => ellipsoid(Math.abs(x), y, z, CEREBELLUM);
  function stem(x, y, z) {
    const a = [0, -.22, -.2], b = [0, -.98, -.42];
    const t = Math.min(1, Math.max(0, ((y - a[1]) * (b[1] - a[1]) + (z - a[2]) * (b[2] - a[2])) / ((b[1] - a[1]) ** 2 + (b[2] - a[2]) ** 2)));
    return Math.hypot(x, y - mix(a[1], b[1], t), z - mix(a[2], b[2], t)) - mix(.15, .085, t);
  }

  const segment = (y, z, a, b) => {
    const vy = b[0] - a[0], vz = b[1] - a[1];
    const t = Math.min(1, Math.max(0, ((y - a[0]) * vy + (z - a[1]) * vz) / (vy * vy + vz * vz)));
    return Math.hypot(y - a[0] - vy * t, z - a[1] - vz * t);
  };
  // signed field whose zero set is the network of sulci
  function sulcus(x, y, z) {
    const s = x < 0 ? 40.5 : .5, ax = Math.abs(x);
    const wx = noise(ax * 1.9 + s, y * 1.9, z * 1.9) * .42, wy = noise(ax * 1.9 + 9 + s, y * 1.9 + 5, z * 1.9) * .42;
    return noise((ax + wx) * 4.6 + s, (y + wy) * 4.6, (z + wx - wy) * 4.1);
  }
  // 0 in a sulcus, 1 on the crest of a gyrus
  function cortexFold(x, y, z) {
    const ax = Math.abs(x);
    let f = step(.03, .24, Math.abs(sulcus(x, y, z)));
    if (ax > .2) {
      const w = noise(ax * 5, y * 5, z * 5) * .05;
      f *= step(.012, .055, segment(y + w, z + w, [-.1, .66], [.1, -.2]));   // lateral fissure
      f *= step(.008, .04, segment(y + w, z - w, [.8, -.12], [.12, .16]));   // central sulcus
    }
    return f;
  }
  const folia = (x, y, z) => .5 + .5 * Math.sin((y + .16 * Math.abs(x) + noise(x * 4, y * 4, z * 4) * .03) * 92);

  const PARTS = { cortex: [cerebrum, cortexFold], cerebellum: [cerebellum, folia], stem: [stem, () => .55] };

  // follow the zero set of `sulcus` over the surface; each result is a polyline with normals
  function traceSulci(count, seed, steps = 60, gap = .035) {
    const r = rng(seed), lines = [], e = .004, h = .016, used = new Map();
    const key = (x, y, z) => `${Math.round(x / gap)},${Math.round(y / gap)},${Math.round(z / gap)}`;
    const g = (f, x, y, z) => { const v = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], l = Math.hypot(...v) || 1; return [v[0] / (2 * e), v[1] / (2 * e), v[2] / (2 * e), l / (2 * e)]; };
    const settle = p => {
      let n;
      for (let i = 0; i < 4; i++) {
        n = g(cerebrum, ...p); const d = cerebrum(...p) / (n[3] * n[3]);
        p = [p[0] - n[0] * d, p[1] - n[1] * d, p[2] - n[2] * d];
        const s = g(sulcus, ...p), k = (s[0] * n[0] + s[1] * n[1] + s[2] * n[2]) / (n[3] * n[3]);
        const t = [s[0] - n[0] * k, s[1] - n[1] * k, s[2] - n[2] * k], m = t[0] ** 2 + t[1] ** 2 + t[2] ** 2;
        if (m < .2) return null;
        const c = sulcus(...p) / m, lim = Math.min(1, .03 / (Math.abs(c) * Math.sqrt(m) + 1e-9));
        p = [p[0] - t[0] * c * lim, p[1] - t[1] * c * lim, p[2] - t[2] * c * lim];
      }
      if (Math.abs(cerebrum(...p)) > .01 || Math.abs(sulcus(...p)) > .03 || Math.abs(p[0]) < .045) return null;
      const s = g(sulcus, ...p), u = [n[1] * s[2] - n[2] * s[1], n[2] * s[0] - n[0] * s[2], n[0] * s[1] - n[1] * s[0]], l = Math.hypot(...u) || 1;
      return { p, n: [n[0] / n[3], n[1] / n[3], n[2] / n[3]], u: u.map(v => v / l) };
    };
    for (let guard = 0; lines.length < count && guard < count * 40; guard++) {
      const q = settle([mix(-.85, .85, r()), mix(-.5, .85, r()), mix(-1.1, 1.1, r())]);
      if (!q || used.has(key(...q.p))) continue;
      const arms = [1, -1].map(dir => {
        const arm = []; let c = q, last = q.u.map(v => v * dir);
        for (let i = 0; i < steps; i++) {
          c = settle([c.p[0] + last[0] * h, c.p[1] + last[1] * h, c.p[2] + last[2] * h]);
          if (!c) break;
          const sg = c.u[0] * last[0] + c.u[1] * last[1] + c.u[2] * last[2] < 0 ? -1 : 1;
          last = c.u.map(v => v * sg);
          const k = key(...c.p), o = used.get(k);
          if (o !== undefined && o !== lines.length) break;
          arm.push(c);
        }
        return arm;
      });
      const line = [...arms[1].reverse(), q, ...arms[0]];
      if (line.length < 9) continue;
      for (const c of line) used.set(key(...c.p), lines.length);
      lines.push(line.map(({ p, n }) => ({ p, n })));
    }
    return lines;
  }

  function sample(part, count, seed, keep = 0, gap = 0) {
    const [sdf, fold] = PARTS[part], r = rng(seed), out = [], e = .004, taken = new Set();
    const box = { cortex: [-.85, .85, -.5, .85, -1.1, 1.1], cerebellum: [-.6, .6, -.7, -.1, -1, -.2], stem: [-.2, .2, -1.1, -.3, -.6, 0] }[part];
    for (let guard = 0; out.length < count && guard < count * 40; guard++) {
      let x = mix(box[0], box[1], r()), y = mix(box[2], box[3], r()), z = mix(box[4], box[5], r()), nx = 0, ny = 0, nz = 0, d = sdf(x, y, z);
      if (Math.abs(d) > .16) continue;
      for (let i = 0; i < 5; i++) {
        nx = sdf(x + e, y, z) - sdf(x - e, y, z); ny = sdf(x, y + e, z) - sdf(x, y - e, z); nz = sdf(x, y, z + e) - sdf(x, y, z - e);
        const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        x -= nx * d; y -= ny * d; z -= nz * d; d = sdf(x, y, z);
      }
      if (Math.abs(d) > .012) continue;
      if (part !== 'cortex' && cerebrum(x, y, z) < 0) continue;
      if (part === 'stem' && cerebellum(x, y, z) < 0) continue;
      const f = fold(x, y, z);
      if (r() > keep + (1 - keep) * f) continue;
      if (gap) { const k = `${Math.round(x / gap)},${Math.round(y / gap)},${Math.round(z / gap)}`; if (taken.has(k)) continue; taken.add(k); }
      const lift = part === 'cortex' ? .035 * f : part === 'cerebellum' ? .012 * f : 0;
      out.push({ p: [x + nx * lift, y + ny * lift, z + nz * lift], n: [nx, ny, nz], f, part });
    }
    return out;
  }
  return { sample, traceSulci, rng, noise, cerebrum };
})();
if (typeof module !== 'undefined') module.exports = BrainShape;
