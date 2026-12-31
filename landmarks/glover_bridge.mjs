// Charles C. Glover Bridge (1939-41), Louis Justement: Massachusetts Avenue over Rock Creek and the parkway on one great arch, faced in local stone.
// x runs along the avenue (+ = south-east), o = metres out from its middle on side sg (1 south-west, -1 north-east), y is NAVD88. The road falls evenly to the south-east.
export const meta = { name: 'Charles C. Glover Bridge', x: -1985.22, z: -3124.81, y: 0, front: 223.4, glow: 0.03, lod: [170, 700],
  info: 'Massachusetts Avenue crosses Rock Creek here on a single 150-foot arch. Louis Justement’s bridge replaced an iron trestle in 1941 and is named for Charles C. Glover, the banker who gave the city much of the parkland around it.' };

const { sin, cos, asin, atan2, sqrt, min, max, hypot, floor, ceil, round, abs, PI } = Math;
const road = x => 33.689 - 0.01859 * x, walk = x => road(x) + 0.11, top = x => road(x) + 0.76; // road crown line, pavement, top of the coping
const RI = 22.86, CY = 6.74, JOG = 27.5, W0 = -65.4, W1 = 62; // arch radius and centre, where the end walls step out, ends of the walls
const FACE = 11.85, IN = 11.35, FACE2 = 12.6, IN2 = 12.1; // outside and inside of the wall over the arch, and of the end walls
const GRANITE = ['#cbc4b6', '#c3bcae', '#d2cbbd', '#bdb7ab', '#c8bfae'], COPE = ['#8d847d', '#878079', '#938982', '#8a827b'], PALE = '#edf4ee', JOINT = '#857c73', FLAT = '#888278', VAULT = '#b3aa9b';
const STONES = [['#85837d', 26], ['#958c7c', 22], ['#a69c87', 11], ['#797c80', 11], ['#8a827c', 12], ['#66645f', 10], ['#8c8270', 6], ['#7a6153', 2]], SUM = STONES.reduce((s, q) => s + q[1], 0);
const DRAINS = [-47.3, -39.5, -30.7, -22.1, -13.5, -4.6, 4.2, 13.1, 22, 30.8, 38.6, 45.9, 53.2];
// ground along each face, every 4 m from x = -68: stones wholly below it are left out
const EARTH = { 1: [35, 33, 32, 30.5, 28.4, 26.2, 24, 21.8, 19.9, 17.7, 14, 10, 0, 0, 0, 0, 5, 7, 8.6, 8.7, 8.9, 8.9, 8.8, 9.4, 12, 16.5, 18.3, 19.6, 21.6, 23.9, 26.3, 28.5, 30.7, 32], '-1': [34.7, 33.6, 32, 30.3, 28.5, 26.5, 24.2, 21.8, 19.7, 18, 12.8, 9, 0, 0, 0, 4.7, 7.5, 9, 8.9, 8.7, 9, 8.7, 8.6, 9.2, 11.1, 16, 18.3, 19.5, 21.4, 23.7, 26.1, 28.2, 30.3, 31.7] };
const earth = (sg, x) => { const t = max(0, min(32.999, (x + 68) / 4)), i = floor(t), E = EARTH[sg]; return E[i] + (E[i + 1] - E[i]) * (t - i); };

/** keep the part of a polygon [[a, y, u, v]..] where f(a, y) >= 0 (f linear) */
function clip(p, f) { const o = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], fa = f(a[0], a[1]), fb = f(b[0], b[1]); if (fa >= 0) o.push(a); if ((fa >= 0) !== (fb >= 0)) { const t = fa / (fa - fb); o.push(a.map((v, k) => v + (b[k] - v) * t)); } } return o; }

export function build(k) {
  const L = k.lod;
  let s0 = 20411; const rnd = () => (s0 = (s0 * 48271) % 2147483647) / 2147483647, pick = a => a[floor(rnd() * a.length)];
  const stone = () => { let r = rnd() * SUM; for (const [c, w] of STONES) if ((r -= w) < 0) return c; return STONES[0][0]; };
  const P = (sg, x, o, y) => [x, y, sg * o];
  /** quad on side sg from [x, o, y] corners, counter-clockwise seen from outside the south side; the north side is its mirror */
  const Q = (sg, a, b, c, d, uv, n) => { const w = [a, b, c, d].map(q => P(sg, ...q)), m = n && n.map(q => P(sg, ...q)); sg > 0 ? k.quad(...w, uv, m) : k.quad(w[3], w[2], w[1], w[0], uv && [uv[3], uv[2], uv[1], uv[0]], m && [m[3], m[2], m[1], m[0]]); };
  const poly = (sg, p, at) => { for (let i = 1; i < p.length - 1; i++) { const t = [p[0], p[i], p[i + 1]].map(q => [P(sg, ...at(q[0], q[1])), [q[2], q[3]]]); if (sg < 0) t.reverse(); k.tri(...t.map(q => q[0]), t.map(q => q[1])); } };
  const sides = fn => { fn(1); fn(-1); };
  const B = (sg, x0, x1, o0, o1, y0, y1, skip = '') => { const Y0 = typeof y0 === 'function' ? y0 : () => y0, Y1 = typeof y1 === 'function' ? y1 : () => y1, s = f => !skip.includes(f), a = Y0(x0), b = Y0(x1), c = Y1(x0), d = Y1(x1);
    if (s('f')) Q(sg, [x0, o1, a], [x1, o1, b], [x1, o1, d], [x0, o1, c]); if (s('b')) Q(sg, [x1, o0, b], [x0, o0, a], [x0, o0, c], [x1, o0, d]);
    if (s('r')) Q(sg, [x1, o1, b], [x1, o0, b], [x1, o0, d], [x1, o1, d]); if (s('l')) Q(sg, [x0, o0, a], [x0, o1, a], [x0, o1, c], [x0, o0, c]);
    if (s('u')) Q(sg, [x0, o1, c], [x1, o1, d], [x1, o0, d], [x0, o0, c]); if (s('d')) Q(sg, [x0, o0, a], [x1, o0, b], [x1, o1, b], [x0, o1, a]); };

  /** a wall of long, low, mixed stones: a = metres along it, courses level. at(a, y) gives [x, o, y]; cuts = lines the stones stop at; low(a) = ground */
  const rubble = (sg, a0, a1, y0, y1, at, { cuts = () => [], low = () => -9, big = 1 } = {}) => {
    if (L === 2) { k.mat('limestone', FLAT); const n = max(1, round((a1 - a0) / 5)); for (let i = 0; i < n; i++) { const p = a0 + (a1 - a0) * i / n, q = a0 + (a1 - a0) * (i + 1) / n; let s = [[p, y0, p, y0], [q, y0, q, y0], [q, y1, q, y1], [p, y1, p, y1]]; for (const f of cuts((p + q) / 2, (y0 + y1) / 2)) s = clip(s, f); if (s.length > 2) poly(sg, s, at); } return; }
    const z = (L ? 2.1 : 1.09) * big;
    for (let y = y0; y < y1;) { const h = min(y1 - y, (0.17 + 0.2 * rnd() ** 1.3) * z), H = y1 - y - h < 0.07 * z ? y1 - y : h; let a = a0 - rnd() * 0.7 * z;
      while (a < a1) { const w = (0.38 + 0.95 * rnd() ** 1.4) * z, p = max(a, a0), q = a1 - (a + w) < 0.12 * z ? a1 : min(a1, a + w); a = q === a1 ? a1 : a + w; if (q - p < 0.02) continue; const c = stone(); if (y + H < low((p + q) / 2) - 0.7) continue;
        const r = 2 * floor(rnd() * 20), m = floor(rnd() * 40), u = m * 1.25, v = r * 0.6; let s = [[p, y, u, v], [q, y, u + 1.25, v], [q, y + H, u + 1.25, v + 0.6], [p, y + H, u, v + 0.6]]; for (const f of cuts((p + q) / 2, y + H / 2)) s = clip(s, f); if (s.length < 3) continue; k.mat('limestone', c); poly(sg, s, at); }
      y += H; } };

  // ---- the walls
  const depth = t => 1.2 + 0.8 * (1 - max(0, sin(t))); // of the arch stones: 1.2 m at the top, 2 m at the foot
  const under = (x, y) => { if (y < CY) return [x < 0 ? a => -(RI + 1.9) - a : a => a - (RI + 1.9)]; const t = atan2(y - CY, x), c = cos(t), s = sin(t), r = RI + depth(t) - 0.1; return [(a, b) => a * c + (b - CY) * s - r]; };
  const slope = (a, y) => top(a) - 0.25 - y;
  sides(sg => {
    const low = x => earth(sg, x), arch = { low, cuts: (x, y) => { const c = under(x, y); return abs(x) < 26 || y > CY ? [...c, slope] : c; } };
    if (L === 2) { for (const [a, b, y] of [[-JOG, -RI - 1.4, 0], [RI + 1.4, JOG, 7]]) rubble(sg, a, b, y, 33.5, (x, h) => [x, FACE, h], { cuts: () => [slope] }); const n = 12; k.mat('limestone', FLAT); for (let i = 0; i < n; i++) { const a = PI - PI * i / n, b = PI - PI * (i + 1) / n, r = RI + 1.4, p = [r * cos(a), CY + r * sin(a)], q = [r * cos(b), CY + r * sin(b)]; Q(sg, [p[0], FACE, p[1]], [q[0], FACE, q[1]], [q[0], FACE, top(q[0]) - 0.25], [p[0], FACE, top(p[0]) - 0.25]); } }
    else rubble(sg, -JOG, JOG, -0.6, top(-JOG) - 0.2, (x, y) => [x, FACE, y], arch);
    for (const [a, b] of [[W0, -JOG], [JOG, W1]]) { const y0 = min(low(a), low(b)) - 1.6; rubble(sg, a, b, y0, top(a) - 0.2, (x, y) => [x, FACE2, y], { low, cuts: () => [slope] }); }
    // the step between them, and the outer ends
    for (const e of [-1, 1]) { const x = e * JOG, y0 = low(x) - 2; rubble(sg, FACE - 0.02, FACE2, y0, top(x) - 0.25, e < 0 ? (a, y) => [x, FACE2 + FACE - 0.02 - a, y] : (a, y) => [x, a, y], {}); }
    rubble(sg, IN2, FACE2, walk(W0) - 1.6, top(W0) - 0.25, (a, y) => [W0, a, y]); rubble(sg, IN2, FACE2, walk(W1) - 1.6, top(W1) - 0.25, (a, y) => [W1, FACE2 + IN2 - a, y]);
    // the low wall beside the pavement
    const inner = (a, b, o) => rubble(sg, -b, -a, walk(b) - 0.06, top(a) - 0.2, (q, y) => [-q, o, y], { cuts: () => [(q, y) => slope(-q, y), (q, y) => y - walk(-q) + 0.06], big: 0.9 });
    if (L < 2) { inner(-JOG - 0.5, JOG + 0.5, IN); inner(W0, -JOG - 0.5, IN2); inner(JOG + 0.5, W1, IN2); for (const e of [-1, 1]) { const x = e * (JOG + 0.5); rubble(sg, IN, IN2, walk(x) - 0.06, top(x) - 0.25, e < 0 ? (a, y) => [x, a, y] : (a, y) => [x, IN2 + IN - a, y], { big: 0.9 }); } }
    else { k.mat('limestone', FLAT); B(sg, -JOG - 0.5, JOG + 0.5, IN, FACE, x => walk(x) - 0.06, x => top(x) - 0.25, 'fud'); B(sg, W0, -JOG - 0.5, IN2, FACE2, x => walk(x) - 0.06, x => top(x) - 0.25, 'fudl'); B(sg, JOG + 0.5, W1, IN2, FACE2, x => walk(x) - 0.06, x => top(x) - 0.25, 'fudr'); }
    // drain openings
    if (L < 2) for (const x of DRAINS) { const o = abs(x) < JOG ? FACE : FACE2, y = top(x) - 1.97; k.mat('concrete', '#3a3733'); Q(sg, [x - 0.25, o + 0.02, y - 0.25], [x + 0.25, o + 0.02, y - 0.25], [x + 0.25, o + 0.02, y + 0.25], [x - 0.25, o + 0.02, y + 0.25]); }
  });

  // ---- coping: long rounded granite blocks with open joints
  const run = (a, b, step) => { const n = max(1, round((b - a) / step)); return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n); };
  const coping = (sg, a, b, o0, o1) => { const e = 0.03, prof = L === 2 ? [[o1 + e, -0.27], [o1 + e, 0], [o0 - e, 0], [o0 - e, -0.27]] : L ? [[o1, -0.27], [o1 + e, -0.27], [o1 + e, -0.06], [o0 + 0.12, 0], [o0 - e, -0.1], [o0 - e, -0.27], [o0, -0.27]] : [[o1, -0.27], [o1 + e, -0.27], [o1 + e, -0.08], [o1 - 0.05, 0], [o0 + 0.12, 0], ...[1, 2, 3, 4].map(i => [o0 + 0.12 - 0.15 * sin(i * PI / 8), -0.15 * (1 - cos(i * PI / 8))]), [o0 - e, -0.27], [o0, -0.27]];
    const g = L ? 0 : 0.005, X = L === 2 ? run(a, b, 30) : L ? run(a, b, 7.6) : run(a, b, 1.9); if (!L) { k.mat('concrete', JOINT); B(sg, a + 0.02, b - 0.02, o0 + 0.03, o1 - 0.03, x => top(x) - 0.27, x => top(x) - 0.1, 'd'); B(sg, a + 0.02, b - 0.02, o0 + 0.12, o1 - 0.06, x => top(x) - 0.1, x => top(x) - 0.012, 'd'); }
    for (let i = 0; i < X.length - 1; i++) { const p = X[i] + (i ? g : 0), q = X[i + 1] - (i < X.length - 2 ? g : 0); k.mat('limestone', L ? COPE[0] : pick(COPE));
      const u = 1.25 * floor(rnd() * 20); let v = 0; for (let j = 0; j < prof.length - 1; j++) { const [m, n] = [prof[j], prof[j + 1]], l = hypot(m[0] - n[0], m[1] - n[1]); Q(sg, [p, m[0], top(p) + m[1]], [q, m[0], top(q) + m[1]], [q, n[0], top(q) + n[1]], [p, n[0], top(p) + n[1]], [[u + 0.02, 0.1 + v], [u + 1.23, 0.1 + v], [u + 1.23, 0.1 + v + l * 0.5], [u + 0.02, 0.1 + v + l * 0.5]]); v += l * 0.5; }
      for (const [x, d] of L === 2 ? [] : L ? [[p, i ? 0 : -1], [q, i < X.length - 2 ? 0 : 1]] : [[p, -1], [q, 1]]) if (d) for (let j = 1; j < prof.length - 1; j++) { const c = [x, (o0 + o1) / 2, top(x) - 0.27], m = [x, prof[j][0], top(x) + prof[j][1]], n = [x, prof[j + 1]?.[0], top(x) + prof[j + 1]?.[1]], t = [c, m, n].map(w => P(sg, ...w)); if ((d > 0) === (sg > 0)) k.tri(t[0], t[1], t[2]); else k.tri(t[0], t[2], t[1]); } } };
  sides(sg => { coping(sg, -JOG - 0.5, JOG + 0.5, IN, FACE); coping(sg, W0, -JOG - 0.5 + 0.03, IN2, FACE2); coping(sg, JOG + 0.5 - 0.03, W1, IN2, FACE2); for (const e of [-1, 1]) { const a = e < 0 ? -JOG - 0.47 : JOG - 0.03, b = a + 0.5; k.mat('limestone', COPE[0]); B(sg, a, b, FACE, FACE2 + 0.03, x => top(x) - 0.27, x => top(x), 'bd'); } });

  // ---- the arch: ring of smooth granite, and the ribbed concrete vault behind it
  const arc = (r, t) => [r * cos(t), CY + r * sin(t)], NR = [95, 31, 12][L];
  const FOOT = [-1, 7.6]; // the legs go straight down from the springing: into the creek bank on the west, the parkway verge on the east
  sides(sg => { const o = FACE + 0.04; for (let i = 0; i < NR; i++) { const a = PI - PI * i / NR, b = PI - PI * (i + 1) / NR, p = arc(RI, a), q = arc(RI, b), r = arc(RI + depth(a), a), s = arc(RI + depth(b), b), u = 1.4 * floor(rnd() * 30), v = 1.4 * floor(rnd() * 30); k.mat('granite', L === 2 ? GRANITE[0] : pick(GRANITE));
      Q(sg, [p[0], o, p[1]], [q[0], o, q[1]], [s[0], o, s[1]], [r[0], o, r[1]], [[u, v], [u, v + 0.7], [u + 1.4, v + 0.7], [u + 1.4, v]]); if (L < 2) Q(sg, [r[0], o, r[1]], [s[0], o, s[1]], [s[0], FACE - 0.1, s[1]], [r[0], FACE - 0.1, r[1]]); }
    if (L === 2) for (const a of [-RI - 2, RI]) Q(sg, [a, o, -1], [a + 2, o, -1], [a + 2, o, CY], [a, o, CY]);
    else for (const e of [-1, 1]) for (let y = CY, i = 0; y > FOOT[(e + 1) / 2] - 0.9 && i < 9; i++, y -= 0.92) { const a = e < 0 ? -RI - 2 : RI, b = a + 2, u = 1.4 * floor(rnd() * 30), v = 1.4 * floor(rnd() * 30); k.mat('granite', pick(GRANITE)); Q(sg, [a, o, y - 0.92], [b, o, y - 0.92], [b, o, y], [a, o, y], [[u, v], [u + 1.4, v], [u + 1.4, v + 0.7], [u, v + 0.7]]); } });
  { // across the bridge: a rib at each face and three between, four sunk bays
    const RIB = 1.25, BAY = (2 * (FACE + 0.04) - 5 * RIB) / 4, S = 0.32, band = [], N = [54, 22, 10][L]; let z = -FACE - 0.04; for (let i = 0; i < 5; i++) { band.push([z, z + RIB, 0]); z += RIB; if (i < 4) { band.push([z, z + BAY, S]); z += BAY; } }
    const at = (r, i) => i < 0 ? [-r, FOOT[0]] : i > N ? [r, FOOT[1]] : arc(r, PI - PI * i / N), nr = i => i < 0 ? [1, 0, 0] : i > N ? [-1, 0, 0] : [-cos(PI - PI * i / N), -sin(PI - PI * i / N), 0];
    const strip = (z0, z1, r, v0, v1, V) => { for (let i = -1; i <= N; i++) { const p = at(r, i), q = at(r, i + 1), a = i < 0 ? [1, 0, 0] : nr(i), b = i >= N ? [-1, 0, 0] : nr(i + 1), l = RI * PI / N, ua = i < 0 ? -(CY - FOOT[0]) : i * l, ub = i >= N ? N * l + 0.9 : (i + 1) * l; k.quad([p[0], p[1], z0], [p[0], p[1], z1], [q[0], q[1], z1], [q[0], q[1], z0], [[v0, ua * V], [v1, ua * V], [v1, ub * V], [v0, ub * V]], [a, a, b, b]); } };
    band.forEach(([a, b, d], j) => { if (L === 2) { if (!j) { k.mat('concrete', VAULT); strip(-FACE, FACE, RI, 0, 23, 1); } return; }
      if (d) { k.mat('precast', '#a99f90'); strip(a, b, RI + d, 3 * j, 3 * j + 3, 1.6 / 2.1); } else { k.mat('concrete', j === 0 || j === 8 ? '#beb5a6' : VAULT); strip(a, b, RI, a, b, 1); }
      // the ribs step up into the bays
      if (d) { k.mat('concrete', '#9a9183'); for (const [z, e] of [[a, 1], [b, -1]]) for (let i = -1; i <= N; i++) { const p = at(RI, i), q = at(RI, i + 1), r = at(RI + d, i), s = at(RI + d, i + 1), t = [[p[0], p[1], z], [q[0], q[1], z], [s[0], s[1], z], [r[0], r[1], z]]; e > 0 ? k.quad(...t) : k.quad(t[3], t[2], t[1], t[0]); } } });
    // small dark openings low on the west side: two vents and a door
    if (L < 2) { k.mat('paint', '#201e1c'); const X = y => -sqrt((RI + S) ** 2 - (y - CY) ** 2) + 0.04, hole = (z, y, w, h) => k.quad([X(y), y, z + w / 2], [X(y), y, z - w / 2], [X(y + h), y + h, z - w / 2], [X(y + h), y + h, z + w / 2]); hole(6.8, 10, 0.55, 0.6); hole(4.7, 10, 0.55, 0.6); hole(1.3, 8.4, 0.9, 2.2); }
  }

  // ---- railing: a thick pipe held by scrolled cast posts, with a row of spikes on the coping
  const rails = [[-JOG + 0.25, JOG - 0.25, (IN + FACE) / 2], [W0 + 0.3, -JOG - 0.25, (IN2 + FACE2) / 2], [JOG + 0.25, W1 - 0.3, (IN2 + FACE2) / 2]];
  sides(sg => rails.forEach(([a, b, o]) => railing(k, L, sg, a, b, o, { Q, B, run })));

  // ---- pavements of washed pebbles, out to the walls
  const kerb = (sg, x) => sg > 0 ? (x < 0 ? 7.36 - 0.0061 * x : 7.36 - 0.0035 * min(x, 60)) : 7.63 + 0.0041 * x; // where the road's kerb stands
  sides(sg => { for (const [a, b, o] of [[W0, -JOG - 0.5, IN2], [-JOG - 0.5, JOG + 0.5, IN], [JOG + 0.5, W1, IN2]]) { const X = run(a, b, L === 2 ? 40 : L ? 9 : 1.9), J = L ? 0 : 0.016; for (let i = 0; i < X.length - 1; i++) { const p = X[i], q = X[i + 1] - J, hp = walk(p) + 0.025, hq = walk(q) + 0.025, kp = kerb(sg, p), kq = kerb(sg, q); k.mat('gravel', '#a08e74'); Q(sg, [p, o + 0.02, hp], [q, o + 0.02, hq], [q, kq + 0.18, hq], [p, kp + 0.18, hp]);
    if (J) { const e = X[i + 1], he = walk(e) + 0.025, ke = kerb(sg, e) + 0.18; k.mat('gravel', '#5f5444'); Q(sg, [q, o + 0.02, hq], [e, o + 0.02, he], [e, ke, he], [q, kq + 0.18, hq]); } // a scored joint
    if (L < 2) { k.mat('concrete', '#a9a196'); Q(sg, [p, kp + 0.18, hp], [X[i + 1], kq + 0.18, hq], [X[i + 1], kq, hq], [p, kp, hp]); Q(sg, [q, kq, hq - 0.05], [p, kp, hp - 0.05], [p, kp, hp], [q, kq, hq]); } } } });
  // at each end the pavement tapers back to the ordinary one, with a grass slope beside it
  if (L < 2) sides(sg => { for (const [x, e] of [[W0, -1], [W1, 1]]) { const a = [x, IN2 + 0.02, walk(x) + 0.02], b = [x, 10.7, walk(x) + 0.02], l = sg < 0 && e < 0 ? 2.6 : 0.7, c = [x + e * l, 10.7, walk(x + e * l)], d = [x + e * (l + 0.8), 12.4, walk(x) - 1.3], f = [x + e * 0.4, 13.6, walk(x) - 1.7], t = [a, b, c].map(q => P(sg, ...q)), g = [a, c, d, f].map(q => P(sg, ...q)), o = (e > 0) === (sg > 0); k.mat(l > 1 ? 'gravel' : 'sidewalk', l > 1 ? '#a08e74' : '#a7a49c'); o ? k.tri(t[0], t[2], t[1]) : k.tri(...t); k.mat('grass', '#4c682b'); o ? k.quad(g[3], g[2], g[1], g[0]) : k.quad(...g); } });

  // ---- four curved walls that hold planting beds beside the arch
  if (L < 2) sides(sg => { for (const e of [-1, 1]) planter(k, L, sg, e, { P, rubble, Q }); });
  else { k.mat('limestone', FLAT); sides(sg => { for (const e of [-1, 1]) for (let i = 0; i < 3; i++) { const p = bend(e, i / 3, 17.2), q = bend(e, (i + 1) / 3, 17.2), t = [[p[0], p[1], 11], [q[0], q[1], 11], [q[0], q[1], 19], [p[0], p[1], 19]]; e < 0 ? Q(sg, t[1], t[0], t[3], t[2]) : Q(sg, ...t); } }); }

  // ---- the plaque, on the street side of the low wall
  if (L < 2) { const x = 57.6, o = IN2 - 0.055, y = walk(x) + 0.12; k.mat('paint', '#7d6d63'); B(-1, x - 0.29, x + 0.29, o, IN2, y, y + 0.42, 'fd'); k.mat('paint', '#6a736d'); for (const [a, b, c, d] of [[-0.3, 0.3, 0.405, 0.43], [-0.3, 0.3, -0.01, 0.015], [-0.3, -0.275, 0.015, 0.405], [0.275, 0.3, 0.015, 0.405]]) B(-1, x + a, x + b, o - 0.018, o + 0.01, y + c, y + d, 'f');
    const T = [['THE', 0.03, 0.352], ['CHARLES C. GLOVER', 0.03, 0.304], ['BRIDGE', 0.032, 0.255], ['COMMISSIONERS', 0.018, 0.215], ['JOHN RUSSELL YOUNG', 0.026, 0.178], ['GUY MASON', 0.026, 0.141], ['COL. C. W. KUTZ', 0.026, 0.104], ['COMPLETED 1941', 0.02, 0.066]];
    for (const [s, size, h] of T) k.at(x, y + h, -o + 0.006, 0, () => k.text(s, { size, color: '#1d1916', weight: 700, spacing: 0.03 })); }
}

/** hillside behind each planter wall, from the bridge outwards (side, end) */
const BANK = { '1,-1': [20.4, 20.1, 19.8, 19.2, 18.4], '1,1': [18.5, 18.4, 18.2, 17.7, 15.3], '-1,-1': [20.3, 20.1, 19.4, 18.5, 17.5], '-1,1': [18.6, 18.5, 18.2, 17.2, 16.1] };
/** point on a planter wall: t 0..1 from the bridge outwards, r = distance from its centre */
const bend = (e, t, r) => { const a = t * 1.025; return [e * (28.5 + 17.2 - r * cos(a)), FACE2 + r * sin(a)]; };
function planter(k, L, sg, e, { P, rubble, Q }) {
  const R = 17.2, TOP = 19, n = L ? 6 : 14, len = R * 1.025, w = 0.45;
  for (const [r, s] of [[R, 1], [R - w, -1]]) rubble(sg, 0, len, s > 0 ? 10.2 : BANK[sg + ',' + e][4] - 0.6, TOP - 0.16, s * e > 0 ? (a, y) => [...bend(e, a / len, r), y] : (a, y) => [...bend(e, 1 - a / len, r), y]);
  // rounded top
  const prof = [[R + 0.04, -0.18], [R + 0.04, -0.06], [R - 0.03, 0], [R - w + 0.03, 0], [R - w - 0.04, -0.06], [R - w - 0.04, -0.18]]; k.mat('limestone', COPE[1]);
  for (let i = 0; i < n; i++) for (let j = 0; j < prof.length - 1; j++) { const a = [i / n, prof[j]], b = [(i + 1) / n, prof[j]], c = [(i + 1) / n, prof[j + 1]], d = [i / n, prof[j + 1]], t = [a, b, c, d].map(([u, [r, y]]) => [...bend(e, u, r), TOP + y]); e > 0 ? Q(sg, ...t) : Q(sg, t[1], t[0], t[3], t[2]); }
  { const t = [[R, 10], [R - w, 10], [R - w, TOP - 0.1], [R, TOP - 0.1]].map(([r, y]) => [...bend(e, 1, r), y]); k.mat('limestone', FLAT); e > 0 ? Q(sg, ...t) : Q(sg, t[1], t[0], t[3], t[2]); }
  // the bed behind it, running back into the hillside and down to the open end of the wall
  k.mat('grass', '#4c682b'); const m = L ? 4 : 10, B = BANK[sg + ',' + e], hill = t => { const j = min(3, floor(t * 4)); return B[j] + (B[j + 1] - B[j]) * (t * 4 - j) - 0.05; };
  const front = t => [...bend(e, t, R - w + 0.03), TOP - 0.55 + (B[4] - TOP + 0.55) * t * t], back = t => [e * (37 + t), FACE2 + t * 15, hill(t)];
  for (let i = 0; i < m; i++) { const t = [front(i / m), back(i / m), back((i + 1) / m), front((i + 1) / m)].map(v => P(sg, ...v)); (e > 0) === (sg > 0) ? k.quad(t[3], t[2], t[1], t[0]) : k.quad(...t); }
}

/** one straight length of railing from x = a to b, o metres out: pipe, posts about 1.9 m apart and a row of spikes */
function railing(k, L, sg, a, b, o, { Q, B, run }) {
  const RAIL = 0.48, PR = 0.08, X = run(a, b, L === 2 ? 11 : 1.9); k.mat('paint', PALE);
  const n = [10, 6, 4][L], c = i => [cos(2 * PI * i / n + PI / 4), sin(2 * PI * i / n + PI / 4)];
  // the pipe pokes a little way out of the last rings and is closed there
  if (!L) for (const [x, e] of [[a, -1], [b, 1]]) { const y = top(x) + RAIL, z = x + e * 0.1; for (let i = 0; i < n; i++) { const p = c(i), q = c(i + 1); Q(sg, ...(e > 0 ? [[x, o + p[0] * PR, y + p[1] * PR], [x, o + q[0] * PR, y + q[1] * PR], [z, o + q[0] * PR, y + q[1] * PR], [z, o + p[0] * PR, y + p[1] * PR]] : [[z, o + p[0] * PR, y + p[1] * PR], [z, o + q[0] * PR, y + q[1] * PR], [x, o + q[0] * PR, y + q[1] * PR], [x, o + p[0] * PR, y + p[1] * PR]])); const t = [[z, y, sg * o], [z, y + p[1] * PR, sg * (o + p[0] * PR)], [z, y + q[1] * PR, sg * (o + q[0] * PR)]]; (e > 0) === (sg > 0) ? k.tri(t[0], t[2], t[1]) : k.tri(t[0], t[1], t[2]); } }
  for (let j = 0; j < X.length - 1; j++) for (let i = 0; i < n; i++) { const p = c(i), q = c(i + 1), ya = top(X[j]) + RAIL, yb = top(X[j + 1]) + RAIL; Q(sg, [X[j], o + p[0] * PR, ya + p[1] * PR], [X[j], o + q[0] * PR, ya + q[1] * PR], [X[j + 1], o + q[0] * PR, yb + q[1] * PR], [X[j + 1], o + p[0] * PR, yb + p[1] * PR], undefined, L === 2 ? undefined : [[0, ...p], [0, ...q], [0, ...q], [0, ...p]]); }
  if (L === 2) return;
  for (const x of X) { const y = top(x);
    if (L) { B(sg, x - 0.06, x + 0.06, o - 0.05, o + 0.13, y, y + RAIL, 'ud'); B(sg, x - 0.08, x + 0.08, o - 0.13, o + 0.13, y + RAIL - 0.13, y + RAIL + 0.13); continue; }
    B(sg, x - 0.12, x + 0.12, o - 0.14, o + 0.22, y - 0.01, y + 0.03, 'd'); B(sg, x - 0.09, x + 0.09, o - 0.105, o + 0.19, y + 0.03, y + 0.055, 'd');
    // stem under the outer half of the ring, its two sides cut with five flutes
    const lv = [[0.055, -0.09, 0.17], [0.14, -0.06, 0.142], [0.4, -0.03, 0.135], [RAIL, 0.02, 0.135]], t = 0.058, F = 10, d = i => t - (i % 2 ? 0.016 : 0);
    for (let j = 0; j < lv.length - 1; j++) { const [ya, a0, a1] = lv[j], [yb, b0, b1] = lv[j + 1]; Q(sg, [x - t, o + a1, y + ya], [x + t, o + a1, y + ya], [x + t, o + b1, y + yb], [x - t, o + b1, y + yb]); Q(sg, [x + t, o + a0, y + ya], [x - t, o + a0, y + ya], [x - t, o + b0, y + yb], [x + t, o + b0, y + yb]); }
    for (const s of [-1, 1]) for (let i = 0; i < F; i++) { const [ya, a0, a1] = lv[0], [yb, b0, b1] = lv[2], f = (p, q, w) => p + (q - p) * w / F, A = [x + s * d(i), o + f(a0, a1, i), y + ya], C = [x + s * d(i + 1), o + f(a0, a1, i + 1), y + ya], D = [x + s * d(i + 1), o + f(b0, b1, i + 1), y + yb], E = [x + s * d(i), o + f(b0, b1, i), y + yb]; s < 0 ? Q(sg, A, C, D, E) : Q(sg, C, A, E, D); }
    // the ring that wraps the pipe, grooved round the middle
    k.at(x, y + RAIL, sg * o, 0, () => { k.rotZ(-PI / 2 - 0.01859); k.lathe([[PR - 0.005, -0.08], [0.132, -0.075], [0.137, -0.014], [0.12, 0], [0.137, 0.014], [0.132, 0.075], [PR - 0.005, 0.08]], { seg: 16, crease: 0.9 }); }); }
  if (L) { for (let j = 0; j < X.length - 1; j++) B(sg, X[j] + 0.12, X[j + 1] - 0.12, o - 0.02, o + 0.02, x => top(x), x => top(x) + 0.11, 'd'); return; }
  for (let j = 0; j < X.length - 1; j++) { const p = X[j] + 0.12, q = X[j + 1] - 0.12; B(sg, p, q, o - 0.05, o + 0.05, x => top(x) - 0.01, x => top(x) + 0.018, 'dlr'); const m = 20, w = 0.024, t = 0.014;
    for (let i = 0; i < m; i++) { const x = p + (q - p) * (i + 0.5) / m, y = top(x) + 0.018; B(sg, x - w, x + w, o - t, o + t, y, y + 0.09, 'ud'); const tip = [x, o, y + 0.14], r = [[x - w, o + t, y + 0.09], [x + w, o + t, y + 0.09], [x + w, o - t, y + 0.09], [x - w, o - t, y + 0.09]]; for (let g = 0; g < 4; g++) { const h = [r[g], r[(g + 1) % 4], tip].map(([a1, b1, c1]) => [a1, c1, sg * b1]); sg > 0 ? k.tri(...h) : k.tri(h[2], h[1], h[0]); } } }
}
