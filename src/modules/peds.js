// The crowd: where people are and what they do. Simulation in src/workers/simpeds.js, bodies from src/models/avatar.js.
import { G } from '../core/shading.js';
import { loadDCB } from '../core/dcb.js';
import { loadSignals } from '../core/signalclock.js';
import { makeCrowd, randomLook, CLIPS, PERIOD, STRIDE } from '../models/avatar.js';
import { Walks, People, MODE, HOP } from '../workers/simpeds.js';
import { ll } from '../core/frame.js';
import { STEP } from '../core/physics.js';
const { sin, cos, abs, min, max, hypot, PI, atan2, exp } = Math, RID = 48, LEDGE = 1.2; const rng = s => () => { s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0; return ((s ^ (s >>> 13)) >>> 0) / 4294967296; };
// what visitors look at
const SIGHTS = [[0, 0], [...ll(-77.0502, 38.8893)], [...ll(-77.0365, 38.8976)], [...ll(-77.0091, 38.8899)], [...ll(-77.0365, 38.8814)], [...ll(-77.0259, 38.8888)], [...ll(-77.0260, 38.8913)], [...ll(-77.0199, 38.8913)], [...ll(-77.0199, 38.8882)], [...ll(-77.0045, 38.8906)], [...ll(-77.0443, 38.8862)], [...ll(-77.0405, 38.8894)]];
// where they stand about: [box or ring, how many, what they face, what some turn to instead]
const GATHER = [[{ box: [-190, -1031, -35, -1019] }, 34, -112, -945], [{ ring: [0, 2, 22, 33] }, 26, 0, 2], [{ box: [-1204, -12, -1184, 46] }, 22, -1290, 17, [-900, 5]], [{ box: [-440, -14, -426, 20] }, 9, -458, 5], [{ box: [-497, -9, -485, 20] }, 7, -458, 5], [{ box: [1920, -20, 1938, -6] }, 7, 2270, -20],
  [{ box: [2322, -60, 2341, 70] }, 16, 2270, -20], [{ box: [-148, 815, -76, 836] }, 20, -112, 900, [-112, 0]], [{ box: [-142, -627, -82, -621] }, 14, -112, -905], [{ box: [2549, -143, 2565, -107] }, 11, 2640, -125], [{ ring: [-782, 361, 6, 14] }, 12, -782, 361]];
// shirts of the school parties at the gathering places above
const SCHOOL = { 0: 0x2f63a8, 2: 0xb8472f, 7: 0x3f7d58, 8: 0xc99a2e };
export default { name: 'peds', busy: true, shown: true, cost: 0,
  setSurface(v) { this.shown = v; if (this.crowd) { this.crowd.visible = v; for (const m of this.crowd.meshes) m.visible = v; } },
  async init(app) { this.app = app; if (app.params.has('veh')) { this.busy = false; return; } this.load(app).catch(e => console.error('peds', e)).finally(() => { this.busy = false; }); },
  async load(app) {
    const T = app.byName.traffic, [d, sg] = await Promise.all([loadDCB('data/peds.bin'), loadSignals()]); if (!d) return; for (let i = 0; T?.busy && i < 600; i++) await new Promise(r => setTimeout(r, 30));
    this.W = new Walks(d, sg, T?.R); const cap = this.cap = Math.round(430 * min(1.3, max(.4, app.quality.crowd || 1))); this.rand = rng(app.shot ? 99 : (Date.now() & 0xffff) + 7); this.rl = rng(5);
    const S = this.S = new People(this.W, { max: cap, rand: this.rand, cars: T?.S }); if (T?.S) T.S.peds = S; app.traffic.people = S; this.crowd = makeCrowd(app, cap + RID, { near: 20, far: 150 }); this.crowd.count = cap + RID; for (let i = 0; i < cap + RID; i++) this.crowd.hide(i); this.rid = new Int32Array(RID).fill(-1);
    for (const [o, count, gx, gz, alt] of GATHER) S.addGather({ ...o, count, gx, gz, alt });
    S.onspawn = p => { p.fresh = true; }; S.onsit = p => { p.fresh = true; }; S.gaze = p => { let b = null, m = 700; for (const s of SIGHTS) { const q = hypot(s[0] - p.x, s[1] - p.z); if (q < m && q > 12) { m = q; b = s; } } return b && p.clip !== 'phone' ? atan2(b[0] - p.x, b[1] - p.z) + (p.seed - .5) * .5 : p.yaw + (p.seed - .5) * 2.4; };
    this.tick = 0; this.cx = this.cz = 1e9; app.on('quality', q => { this.q = q; });
  },
  hours() { const h = this.app.sky.hour, g = (c, w) => exp(-(((h - c + 36) % 24 - 12) ** 2) / (2 * w * w)), wet = 1 - .45 * min(1, G.uWet.value), cold = G.uSeason.value < .5 ? .75 : 1; return [(g(12.6, 1.5) * 1.15 + g(8.6, 1.0) * .95 + g(17.5, 1.2) + g(14.5, 3) * .45) * wet, (.10 + g(12.7, 1.3) * .8 + g(19.6, 2.4) * 1.15 + g(15, 3) * .4 + g(23, 1.5) * .35) * wet, (g(13.6, 3.3) * 1.35 + g(19, 2) * .45 + .02) * wet * cold]; },
  dress(p) { const c = this.crowd, w = this.W.w, e = p.e * 3, r = this.rand(), tour = w[e + 2], off = w[e], place = p.kid ? 'kid' : p.jog ? 'jogger' : tour > off && r < .8 ? 'mall' : off > 90 && r < .62 && this.app.sky.hour > 7 && this.app.sky.hour < 19.5 ? 'office' : 'street'; const day = this.app.sky.hour > 8 && this.app.sky.hour < 18, party = p.g >= 0 && SCHOOL[p.g] && day && p.seed < .62; // a school party in matching shirts at some of the sights, a ranger near by, crews on the streets
    const pl = party ? p.seed < .06 ? 'mall' : 'school' : p.g >= 0 && p.seed > .965 && day ? 'ranger' : place === 'street' && day && !p.follow && p.seed > .93 && p.seed < .955 ? 'worker' : place, k = randomLook(this.rand, { place: pl, group: SCHOOL[p.g] || undefined, season: Math.round(G.uSeason.value) }); c.look(p.i, k); p.k = k.scale || 1; p.lk = k; if (p.kid) p.side *= .9;
    // how this one walks and stands
    const h = (p.seed * 57.3) % 1, u = (p.seed * 131.7) % 1, bag = /brief|tote/.test(k.gear), free = !k.kid && !p.kid && !k.old && pl !== 'school' && pl !== 'ranger'; p.gait = p.kid || pl === 'school' ? 'walk' : free && !bag && h < .11 ? 'walkPhone' : free && h > .91 ? 'walkCup' : k.gait || 'walk'; p.rest = p.gait === 'walkPhone' ? 'phone' : p.gait === 'walkCup' ? 'standCup' : /pack/.test(k.gear) && u < .45 ? 'straps' : k.fem ? u < .72 ? 'idleF' : 'cross' : u < .35 ? 'pocket' : u < .55 ? 'cross' : 'idle'; if (k.old) p.sp *= .74; else if (p.gait === 'walkBrisk') p.sp *= 1.14; else if (p.gait === 'walkPhone') p.sp *= .88; },
  /** what the body does for what the simulation says */
  still(q) { const c = q.mode === MODE.stand ? q.clip : q.mode === MODE.wait && q.seed > .72 ? 'phone' : 'idle', u = (q.seed * 91.3) % 1; return c === 'idle' ? q.rest || 'idle' : c === 'talk' ? u < .5 ? 'talk' : 'listen' : c === 'photo' ? u < .22 && !q.kid ? 'selfie' : 'photo' : c === 'look' ? u < .40 ? 'look' : u < .58 ? 'point' : q.rest === 'phone' ? 'look' : q.rest || 'look' : c; },
  /** floor under somebody. The street comes from the ground module; the stairs, terraces and plazas of a landmark exist only in its collision mesh, with the bare terrain running through them */
  floor(q) {
    const P = this.app.physics, following = q.y === q.y && q.rev === P?.rev;
    const y = this.support(q);
    if (!P || q.g >= 0) return y;
    const W = this.W, e = q.e;
    if (W.kind[e] === 3) {
      const h = this.tread(q, y, following, e, q.s);
      if (h > y) return h;
    }
    // Steering targets can turn onto the next edge before the feet do.
    // The drawn steps can also extend onto the adjoining walk.
    for (let end = 0; end < 2; end++) {
      if ((end ? W.len[e] - q.s : q.s) > 3) continue;
      const node = end ? W.b[e] : W.a[e];
      for (let i = W.no[node]; i < W.no[node + 1]; i++) {
        const edge = W.ne[i];
        if (edge === e || W.kind[edge] !== 3) continue;
        const h = this.tread(q, y, following, edge, W.a[edge] === node ? 0 : W.len[edge]);
        if (h > y) return h;
      }
    }
    return y;
  },
  tread(q, y, following, e, s) {
    const P = this.app.physics;
    // A flight can overlap a continuous terrace. Look up from the lower
    // support for an upward-facing tread. At a solid landing its underside
    // blocks that ray, so start just below the adjoining tread instead.
    const o = this.fo ||= new Float32Array(4);
    this.W.at(e, s, o);
    const base = P.cover(q.x, q.z, y, 10);
    for (const dir of [-1, 1]) {
      const dx = o[2] * dir * .3, dz = o[3] * dir * .3;
      let h = base;
      if (h !== h) {
        const next = P.cover(q.x + dx, q.z + dz, y, 10);
        if (next !== next) continue;
        h = P.cover(q.x, q.z, next - STEP, 2 * STEP);
      }
      if (!(h > y + .02)) continue;
      // A separate walk with standing room under a flight is an underpass.
      // Never jump up to that flight from a continuous lower route.
      if (following && h - q.gy > LEDGE || h - y > 2 && y > this.app.groundY(q.x, q.z, y + .3) + .02) continue;
      // Two successive rises or drops distinguish stairs from a lone ledge.
      let prev = h, rise = 0;
      // A level landing can span the entire mapped edge. Trace across it
      // to the first two risers, stopping at a gap or a non-walkable jump.
      const samples = min(24, Math.ceil(this.W.len[e] / .3) + 2); // stay within 7.2 m on long paths
      for (let i = 1; i <= samples; i++) {
        const step = P.cover(q.x + dx * i, q.z + dz * i, prev - STEP, 2 * STEP);
        if (step !== step) break;
        const delta = step - prev;
        if (abs(delta) < .02) continue;
        if (rise * delta > 0) return h;
        rise = delta; prev = step;
      }
    }
    return y;
  },
  support(q) {
    const A = this.app, P = A.physics, old = q.y === q.y; if (!P) return A.groundY(q.x, q.z, old ? q.y + .3 : undefined);
    if (old) {
      // Traffic avoidance can move someone several steps in a single frame, even
      // with zero walking speed. Follow the intervening surface as in climb().
      let y = q.gy;
      const dx = q.x - q.gx, dz = q.z - q.gz;
      if (dx * dx + dz * dz > .09) {
        const n = Math.ceil(hypot(dx, dz) / .3);
        for (let i = 1; i < n; i++) y = P.floorY(q.gx + dx * i / n, q.gz + dz * i / n, y);
      }
      y = P.floorY(q.x, q.z, y);
      if (P.onMesh) { q.rev = P.rev; return y; }
      if (q.rev === P.rev) return this.lift(q, y);
    }
    q.rev = P.rev; const g = A.groundY(q.x, q.z, old ? q.y + .3 : undefined); if (!(P.cover(q.x, q.z, g, 10) - g > LEDGE)) return this.lift(q, g); const y = this.climb(q); return y === y ? y : g;
  },
  /** up on to a slab laid over the ground at g. Anything higher than a step has to reach across the walk as well, or it is a planter or a plinth beside it */
  lift(q, g) { const P = this.app.physics, c = P.cover(q.x, q.z, g, LEDGE); if (c !== c) return g; if (c - g > STEP && q.g < 0) { const o = this.fo ||= new Float32Array(4); this.W.at(q.e, q.s, o); if (Number.isNaN(P.cover(o[0], o[1], this.app.groundY(o[0], o[1], g + .3), 10))) return g; } return P.floorY(q.x, q.z, c); },
  /** floor for somebody who turns up deep inside a landmark, on its stairs or a terrace: follow the walk to where it is open and climb back from there. NaN if no steps lead here */
  climb(q) {
    const W = this.W, P = this.app.physics, o = this.fo ||= new Float32Array(4), seen = new Set(), line = (e, s, t, L) => { const n = max(1, Math.ceil(abs(t - s) / .3)); for (let i = 0; i <= n; i++) { W.at(e, s + (t - s) * i / n, o); L.push(o[0], o[1]); } return L; };
    const S = []; { W.at(q.e, q.s, o); const dx = o[0] - q.x, dz = o[1] - q.z, n = Math.ceil(hypot(dx, dz) / .3); for (let i = 0; i < n; i++) S.push(q.x + dx * i / n, q.z + dz * i / n); } // q.s is where they are heading, a step or two away
    const Q = [[W.a[q.e], line(q.e, q.s, 0, S.slice())], [W.b[q.e], line(q.e, q.s, W.len[q.e], S)]];
    for (let i = 0; i < Q.length && i < 24; i++) {
      const [n, L] = Q[i]; if (seen.has(n)) continue; seen.add(n); let k = L.length - 2; const g = this.app.groundY(L[k], L[k + 1]), c = P.cover(L[k], L[k + 1], g, 10);
      if (!(c - g > LEDGE)) { let y = c === c ? P.floorY(L[k], L[k + 1], c) : g; while ((k -= 2) >= 0) y = P.floorY(L[k], L[k + 1], y); if (Number.isNaN(P.cover(q.x, q.z, y, 2))) return y; continue; }
      if (L.length < 320) for (let j = W.no[n]; j < W.no[n + 1]; j++) { const e = W.ne[j], a = W.a[e] === n; if (W.kind[e] !== 1) Q.push([a ? W.b[e] : W.a[e], line(e, a ? 0 : W.len[e], a ? W.len[e] : 0, L.slice())]); }
    }
    return NaN;
  },
  settle(x, z) { const S = this.S; for (const p of S.P) if (p.on) S.kill(p); S.ax = 1e9; S.onX.clear(); const t = G.uTime.value, c = S.cars; S.populate(x, z, null, true); S.cars = null; for (let i = 0; i < 150; i++) S.step(1 / 20, t - (150 - i) / 20); S.cars = c; S.populate(x, z, null, true); },
  update(dt, app) {
    if (!this.S || !this.shown) return; const T0 = performance.now(), S = this.S, C = this.crowd, cam = app.camera, cp = cam.position, T = app.byName.traffic, hr = this.hours(); this.tick++; S.mix = hr; if (this.lastH === undefined || abs(app.sky.hour - this.lastH) > .3) { this.lastH = app.sky.hour; S.mixDirty = true; }
    const y0 = app.terrainY(cp.x, cp.z), high = max(0, cp.y - y0), p = app.player, x = cp.x + sin(this.fy || 0) * 25, z = cp.z + cos(this.fy || 0) * 25; { const e = cam.matrixWorld.elements; this.fy = atan2(-e[8], -e[10]); } S.radius = 150 + min(60, high * .5); S.target = this.cap * min(1.3, app.quality.crowd || 1) * (high > 320 ? 0 : 1); S.density = .105;
    if (hypot(x - this.cx, z - this.cz) > 170) this.settle(x, z); this.cx = x; this.cz = z; S.player = p?.pos && !app.fixedCam && p.mode !== 'fly' ? { x: p.pos.x, z: p.pos.z, r: p.mode === 'car' ? 2 : 1.1 } : null;
    S.danger = T?.S?.danger || []; S.open ||= (a, b) => !app.physics.inside(a, b, app.terrainY(a, b) + 1.2); S.step(dt, G.uTime.value); if (this.tick % 6 === 0) S.populate(x, z, (a, b, c) => T?.fr ? T.visible(a, app.terrainY(a, c) + 1, c) : true, false);
    const boot = app.booting; for (const q of S.P) { if (!q.on) { if (!q.off_) { C.hide(q.i); q.off_ = true; } continue; } if (q.fresh) { q.fresh = false; q.off_ = false; q.jog = q.jog || (!q.follow && q.mode === MODE.walk && q.seed > .955 && this.W.kind[q.e] === 2); if (q.jog) q.sp = 2.7 + q.seed; this.dress(q); q.y = NaN; }
      { const ax = q.x - cp.x, az = q.z - cp.z, a2 = ax * ax + az * az; if (a2 > 23000 || (a2 > 500 && T?.fr && !T.visible(q.x, (q.y === q.y ? q.y : cp.y - 1.6) + .9, q.z))) { if (q.mode !== MODE.sit) { q.phase += (q.dist || 0) / ((STRIDE[q.gait] || STRIDE.walk) * q.k); q.lost = true; } C.hide(q.i); continue; } if (q.lost) { q.lost = false; q.y = NaN; } }
      if (q.mode === MODE.sit) { const s = q.seat, sy = sin(s[3]), cy = cos(s[3]); if (q.y !== q.y || boot) { q.y = s[2]; const gy = app.groundY(s[0], s[1], s[2] + .4); if (abs(gy - s[2]) < .6) q.y = gy; } C.set(q.i, s[0] + cy * s[4] + sy * .02, q.y, s[1] - sy * s[4] + cy * .02, PI - s[3], CLIPS[q.clip], q.seed + q.idle / PERIOD[CLIPS[q.clip]]); continue; }
      const dx = q.x - cp.x, dz = q.z - cp.z; q.far = dx * dx + dz * dz > 3600;
      // Resolve every visible pedestrian at the rendered position. Even someone
      // standing still can move aside or have a new ground tile load under them.
      q.gy = this.floor(q); q.gx = q.x; q.gz = q.z;
      // Ease down, but never interpolate through the surface on the way up.
      if (q.y !== q.y || boot || q.y <= q.gy || q.y - q.gy > 2) q.y = q.gy;
      else q.y += (q.gy - q.y) * min(1, dt * 13);
      if (q.run > .003 || q.hop > 0) { q.phase += (q.run || 0) / (STRIDE.run * q.k); const h = q.hop > 0 ? 1 - q.hop / HOP : 0; C.set(q.i, q.x, q.y + h * (1 - h) * .9, q.z, PI - q.yaw, CLIPS.run, q.phase); continue; } // jumping clear of a car
      const run = q.jog && q.v > 2, gt = run ? 'run' : q.gait || 'walk'; q.phase += (q.dist || 0) / (STRIDE[gt] * q.k); const still = 1 - min(1, q.v / .55), ic = this.still(q), I = CLIPS[ic]; if (still > .98) C.set(q.i, q.x, q.y, q.z, PI - q.yaw, I, q.seed + q.idle / PERIOD[I]); else C.set(q.i, q.x, q.y, q.z, PI - q.yaw, CLIPS[gt], q.phase, I, still); }
    // cyclists and scooter riders come from the traffic module
    const R = app.traffic.riders || []; for (let i = 0; i < RID; i++) { const r = R[i], s = this.cap + i; if (!r) { if (this.rid[i] !== -1) { C.hide(s); this.rid[i] = -1; } continue; } if (this.rid[i] !== r.id) { this.rid[i] = r.id; const h = rng(r.id * 7919 + 13); C.look(s, randomLook(h, { place: h() < .3 ? 'jogger' : 'street', season: Math.round(G.uSeason.value) })); } C.set(s, r.x, r.y, r.z, r.yaw, r.bike ? CLIPS.cycle : CLIPS.idle, r.bike ? r.crank : .2 + r.seed); }
    C.commit(cam); this.cost += (performance.now() - T0 - this.cost) * .03; } };
