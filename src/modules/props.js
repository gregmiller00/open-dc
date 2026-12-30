// Street furniture. Tiles stream compact records (pipeline/props.py); every type is one InstancedMesh per detail level for the whole neighbourhood, refilled as the player moves.
import * as THREE from 'three';
import TYPES from '../models/props/types.json';
import { Atlas, CELLS } from '../models/props/atlas.js';
import { buildGeos } from '../models/props/geo.js';
import { materials } from '../models/props/material.js';
import { CABI_DEF, Stations } from '../models/props/cabi.js';
import { buildEntrance } from '../models/props/entrance.js';
const c3 = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const NEWS = ['#c4252d', '#1f4f9c', '#e0a21c', '#2a7f4f', '#e9e6de', '#d45a1e'].map(c3), UMB = ['#a5262d', '#1f4d3a', '#e9e2d0', '#1f3f6b', '#c98a1e', '#7a2f3d'].map(c3), FLO = ['#e0569a', '#f2c230', '#e5432f', '#f4f0f5'].map(c3), TRK = ['#f0e9dc', '#f0b93a', '#e9efe9', '#c23a34', '#f3dfe4', '#3a6d9e', '#efe9db', '#2b2c2e'].map(c3), BIKE = ['#ffffff', '#ffffff'].map(c3), WHITE = [1, 1, 1], SCO = ['#3fbf3f', '#e8641e', '#20b2aa', '#f0f0ee'].map(c3);
const CCT = [[1, 0.66, 0.34], [1, 0.76, 0.5], [1, 0.5, 0.16]]; // 2700 K LED, 3000 K LED, sodium
// near, middle, far radius. sh = highest shadow cascade. x = which extra instance data: a atlas rect, b tint or lamp colour, c signal timing
const DEF = {
  globe1: { R: [48, 190, 1000], sh: 2, x: 'b' }, globe2: { R: [52, 200, 1100], sh: 2, x: 'b' }, tear1: { R: [52, 220, 1100], sh: 2, x: 'b' }, tear2: { R: [52, 220, 1100], sh: 2, x: 'b' }, cobra: { R: [48, 200, 1000], sh: 2, x: 'b' }, cobra2: { R: [48, 200, 1000], sh: 2, x: 'b' }, cobrawood: { R: [48, 200, 900], sh: 2, x: 'b' },
  sigpost: { R: [40, 140, 420], sh: 1 }, mast7: { R: [40, 160, 500], sh: 2 }, mast10: { R: [40, 160, 500], sh: 2 }, sighead: { R: [36, 120, 480], sh: 1, x: 'c' }, pedhead: { R: [30, 110], sh: 1, x: 'c' }, cabinet: { R: [28, 170], sh: 1 },
  blade: { R: [34, 150], x: 'a', mat: 'cut' }, post: { R: [26, 170], sh: 1 }, sign: { R: [40, 190], sh: 1, x: 'a', mat: 'cut' },
  shelter: { R: [50, 180, 480], sh: 2, x: 'a', glass: 'shelterGlass', gr: 180 }, busflag: { R: [36, 190], sh: 1, x: 'a' }, dock: { R: [26, 150], sh: 1 }, bike: { R: [30, 170], sh: 1, x: 'b' }, kiosk: { R: [36, 170], sh: 1 },
  meter: { R: [26, 120], sh: 0 }, paykiosk: { R: [30, 150], sh: 1 }, rack: { R: [26, 120], sh: 0 }, hydrant: { R: [26, 120], sh: 0 }, benchwood: { R: [30, 170], sh: 1 }, bench: { R: [30, 170], sh: 1 }, trash: { R: [28, 170], sh: 1 }, recycle: { R: [28, 170], sh: 1 }, newsbox: { R: [28, 150], sh: 1, x: 'b' }, planter: { R: [30, 170], sh: 1, x: 'b' }, bollard: { R: [26, 170], sh: 1 },
  nps: { R: [36, 220], sh: 1, x: 'a' }, truck: { R: [50, 420], sh: 2, x: 'ab' }, cart: { R: [40, 260], sh: 1, x: 'ab' }, cafe: { R: [26, 140], sh: 1 }, umbrella: { R: [40, 280], sh: 1, x: 'b' }, flags: { R: [60, 420], sh: 1, x: 'a' },
  pylon: { R: [50, 220, 700], sh: 2, x: 'a' }, pname: { R: [40, 160], x: 'a' }, hname: { R: [60, 200], x: 'a' }, lift: { R: [50, 180, 480], sh: 2, glass: 'liftGlass', gr: 180 }, mailbox: { R: [30, 160], sh: 1 },
  souv: { R: [36, 300], sh: 1, x: 'b' }, scoot: { R: [22, 120], sh: 1, x: 'b' }, barrel: { R: [26, 200], sh: 1 }, barricade: { R: [26, 200], sh: 1 }, scaffold: { R: [40, 170, 600], sh: 2 }, flagpole: { R: [60, 260, 1000], sh: 2, x: 'a' }, wallflag: { R: [45, 320], sh: 1, x: 'a' }, banner: { R: [40, 240], sh: 1, x: 'a' }, board: { R: [26, 120], sh: 0, x: 'a' }, pigeon: { R: [16, 70], sh: 0 }, squirrel: { R: [16, 70], sh: 0 },
};
const app_w = { souv: 2, scaffold: 1.4, barrel: 1, flagpole: 2, wallflag: 1.6, banner: 1.2, pigeon: .5, squirrel: .5, scoot: .6, shelter: 3, truck: 4, mast7: 5, mast10: 6, cobra: 1.5, tear1: 1.5, lift: 2, cart: 1.6, bench: 1.2, benchwood: 1.2, umbrella: 1.7, nps: 1.2 };
Object.assign(DEF, CABI_DEF); const NAMES = Object.keys(DEF), CYL = { globe1: [0.17, 3], globe2: [0.2, 3], tear1: [0.18, 3], tear2: [0.18, 3], cobra: [0.13, 3], cobra2: [0.13, 3], cobrawood: [0.17, 3], sigpost: [0.13, 3], mast7: [0.16, 3], mast10: [0.16, 3], hydrant: [0.17, 0.75], trash: [0.32, 1], recycle: [0.32, 1], planter: [0.46, 0.9], bollard: [0.13, 1], meter: [0.05, 1.3], busflag: [0.06, 3], cafe: [0.4, 0.75], post: [0.035, 2.9], barrel: [0.3, 1], flagpole: [0.3, 5] }, BOX = { cabinet: [0.42, 0.26, 1.5], shelter: [2.15, 0.1, 2.4, 0, -0.62], paykiosk: [0.16, 0.13, 1.7], kiosk: [0.3, 0.25, 2.8], mailbox: [0.27, 0.26, 1.2], newsbox: [0.23, 0.2, 1.1], nps: [0.85, 0.12, 1.5, 0, -0.05], truck: [3.4, 1.08, 2.9, -0.1, 0], cart: [1, 0.5, 1.25], pylon: [0.28, 0.28, 4], lift: [1.3, 1.3, 3.5], bench: [0.9, 0.24, 0.85], benchwood: [0.9, 0.24, 0.85], dock: [0.1, 0.1, 0.8, 0, -0.05], bike: [0.12, 0.65, 1.05, 0, 0.9], souv: [1.35, 0.45, 1.1, 0, 0.75], barricade: [0.6, 0.2, 1.1], board: [0.3, 0.2, 1], scoot: [0.12, 0.5, 1.1] };
class Pool { // one InstancedMesh that can grow
  constructor(m, geo, mat, x, name) { this.owner = m; this.geo = new THREE.InstancedBufferGeometry(); for (const k in geo.attributes) this.geo.setAttribute(k, geo.attributes[k]); this.geo.setIndex(geo.index); this.x = x; this.mat = mat; this.n = 0; this.name = name; this.grow(32); }
  grow(c) { const old = this.mesh, cp = this.cap || 0; this.cap = c; const f = (n, o) => { const a = new Float32Array(c * n); if (o) a.set(o); const b = new THREE.InstancedBufferAttribute(a, n); b.setUsage(THREE.DynamicDrawUsage); return b; }; const im = f(16, cp && this.mesh.instanceMatrix.array); if (!old) { this.mesh = new THREE.InstancedMesh(this.geo, this.mat, 0); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.name = this.name; } this.mesh.instanceMatrix = im; this.a = {}; for (const k of 'abc') if (this.x.includes(k)) { const nm = 'i' + k.toUpperCase(), o = cp && this.geo.attributes[nm].array; if (cp) { this.geo.dispose(); } this.geo.setAttribute(nm, this.a[k] = f(4, o)); } else if (!cp) { this.geo.setAttribute('i' + k.toUpperCase(), ZERO); } }
  commit() { const m = this.mesh, up = (b, s) => { b.clearUpdateRanges(); b.addUpdateRange(0, this.n * s); b.needsUpdate = true; }; m.count = this.n; m.visible = this.n > 0; if (this.n) { up(m.instanceMatrix, 16); for (const k in this.a) up(this.a[k], 4); } }
}
const ZERO = new THREE.InstancedBufferAttribute(new Float32Array(4), 4, false, 1e6);
export default {
  name: 'props', busy: true, visible: true,
  async init(app) {
    this.app = app; this.atlas = new Atlas(app.renderer); this.mats = materials(this.atlas); this.group = new THREE.Group(); this.group.name = 'props'; app.scene.add(this.group); this.at = new THREE.Vector3(1e9, 0, 0); this.recs = new Map(); this.pools = {};
    const geos = this.geos = buildGeos(this.atlas); this.rects = CELLS.map(n => this.atlas.rect(n));
    for (const t of NAMES) { const d = DEF[t], G = geos[t]; d.p = G.map((g, l) => { const p = new Pool(this, g, this.mats[d.mat || 'solid'], d.x || '', t + l); this.group.add(p.mesh); if (d.sh !== undefined && l < 2) app.shadow.add(p.mesh, { max: l ? Math.max(1, d.sh) : Math.min(1, d.sh), geometry: d.mat ? undefined : G[Math.min(l + 1, G.length - 1)] }); return p; }); if (d.glass) { d.g = new Pool(this, geos[d.glass][0], this.mats.glass, '', d.glass); d.g.mesh.renderOrder = 5; this.group.add(d.g.mesh); } }
    this.layer = app.tiles.register({ name: 'props', dir: 'props', radius: 900, build: (data, i, j) => this.build(data, i, j), unload: r => this.unload(r) }); this.layer.group.visible = true;
    await app.tiles.loadIndex(this.layer); try { this.entrances(await (await fetch('data/metro_entrances.json')).json()); } catch (e) { console.warn('metro entrances', e); }
    try { this.cabi = new Stations(app, this.recs).load(await (await fetch('data/cabi.json')).json()); } catch (e) { console.warn('bikeshare', e); }
    try { this.streetfill((await (await fetch('data/streetfill.json')).json()).p); } catch (e) { console.warn('street light', e); }
    if (app.params.has('pgal')) this.gallery(app.params.get('pgal'));
    this.busy = false;
  },
  /** ?pgal=type,type lays the named types out in a row at height 100 for inspection */
  gallery(q) { const L = q.length > 1 ? q.split(',') : NAMES, by = {}; let x = 0; L.forEach((t, i) => { const w = +app_w[t] || 1.4; x += w; const P = { sighead: [800, i * 97, 380, 40], pedhead: [800, 300, 380, 200], blade: [0], sign: [i % 40], busflag: [1], nps: [2], pylon: [3], pname: [3], hname: [3] }[t] || [1, 0, 0, 0]; by[t] = new Float32Array([x, 100, 0, 0, 1, t === 'sign' ? 0.76 : 1, t === 'sign' ? 0.76 : 1, ...P, 0, 0, 0].slice(0, 11)); x += w; }); this.recs.set('gal', { key: 'gal', by, texts: ['N:PENNSYLVANIA:AVE:NW', 'B:14 St & Constitution Ave:1001234:D10,C51,P40,D2X', 'P:Washington Monument', 'M:ROSB:Metro Center'] }); },
  /** decode one tile into flat records per type: [x, y, z, sin, cos, sx, sy, p0..p3] */
  build(data, i, j) {
    const X0 = i * 256, Z0 = j * 256, B = data.bufs, P = B.p.array, Y = B.y.array, Rr = B.r.array, S = B.s.array, A = B.a.array, T = B.t.array, n = T.length, by = {}, texts = data.meta.texts, key = 'props:' + i + '_' + j, lamps = [], cyl = [], box = []; let a = 0;
    while (a < n) { let b = a; while (b < n && T[b] === T[a]) b++; const t = TYPES[T[a]], out = new Float32Array((b - a) * 11), C = CYL[t], Q = BOX[t]; let o = 0;
      for (let k = a; k < b; k++, o += 11) { const x = X0 + P[k * 2] / 64, z = Z0 + P[k * 2 + 1] / 64, y = Y[k] / 64, r = Rr[k] / 65536 * Math.PI * 2, s = Math.sin(r), c = Math.cos(r), sx = S[k * 2] / 128, sy = S[k * 2 + 1] / 128; out[o] = x; out[o + 1] = y; out[o + 2] = z; out[o + 3] = s; out[o + 4] = c; out[o + 5] = sx; out[o + 6] = sy; for (let q = 0; q < 4; q++) out[o + 7 + q] = A[k * 4 + q];
        if (C) cyl.push(x, z, C[0], y - 0.5, y + C[1]); if (Q) { const cx = Q[3] || 0, cz = Q[4] || 0; box.push(x + c * cx + s * cz, z - s * cx + c * cz, Q[0], Q[1], Math.PI - r, y - 0.5, y + Q[2]); if (t === 'shelter') box.push(x + c * 2.1, z - s * 2.1, 0.12, 0.7, Math.PI - r, y - 0.5, y + 2.4); }
        if (t === 'scaffold') for (const q of [-1.15, 1.15]) cyl.push(x - c * 1.2 + s * q, z + s * 1.2 + c * q, 0.08, y - 0.5, y + 2.6);
        const LC = CCT[A[k * 4]] || CCT[0], L = (lx, lz, rad, st) => lamps.push(x + c * lx + s * lz, y, z - s * lx + c * lz, rad, LC[0], LC[1], LC[2], st);
        if (t === 'globe1') L(0, 0, 15 * sx, 1.25 * sx); else if (t === 'globe2') L(0, 0, 19, 2.0); else if (t === 'tear1') L(0, 2.35, 24, 2.1); else if (t === 'tear2') { L(0, 2.35, 23, 1.7); L(0, -2.35, 23, 1.7); } else if (t === 'cobra' || t === 'cobrawood') L(0, 2.7 * sx, 23 * sx, 1.8); else if (t === 'cobra2') { L(0, 2.7 * sx, 24 * sx, 1.7); L(0, -2.7 * sx, 24 * sx, 1.7); } else if (t === 'shelter') lamps.push(x + c * 2.1, y, z - s * 2.1, 6, 0.9, 0.95, 1, 0.7); else if (t === 'truck') lamps.push(x + s * 1.8, y, z + c * 1.8, 7, 1, 0.8, 0.5, 1.1); else if (t === 'cart' || t === 'souv') lamps.push(x, y, z, 5, 1, 0.8, 0.5, 0.6); else if (t === 'scaffold') { if (k % 2) lamps.push(x, y, z, 6, 1, 0.85, 0.6, 0.6); } else if (t === 'pylon') lamps.push(x, y, z, 5, 1, 0.85, 0.7, 0.4); }
      by[t] = out; if (t === 'pylon') by.pname = out; a = b; }
    const rec = { key, by, texts }; this.recs.set(key, rec); if (lamps.length) this.app.lamps.set(key, new Float32Array(lamps)); this.app.colliders.add(key + 'c', { cyl: new Float32Array(cyl) }); if (box.length) this.app.colliders.add(key + 'b', { boxes: new Float32Array(box) }); this.dirty = true; return rec;
  },
  unload(r) { const k = r.out?.key; if (!k) return; this.recs.delete(k); this.app.lamps.set(k, null); this.app.colliders.remove(k + 'c'); this.app.colliders.remove(k + 'b'); this.dirty = true; },
  /** rebuild instance lists for the camera position c */
  fill(c, far) {
    const dens = this.app.quality.density, VR = this.app.quality.view, AT = this.atlas, cand = new Map(); this.far = far;
    for (const t of NAMES) { const d = DEF[t]; d.p.forEach(p => { p.n = 0; }); if (d.g) d.g.n = 0; }
    for (const rec of this.recs.values()) if (!(rec.r && Math.hypot(rec.x - c.x, rec.z - c.z) > 320 * VR + rec.r)) for (const t in rec.by) { const d = DEF[t], D = rec.by[t], R = d.R, nl = R.length, x = d.x || '', named = t === 'blade' || t === 'busflag' || t === 'nps' || t === 'pname' || t === 'hname'; const mx = R[nl - 1] * (nl > 2 ? Math.max(0.6, dens) : 1) * VR, r0 = R[0] ** 2, r1 = R[1] ** 2, m2 = mx * mx;
      // skip whole tile quickly
      for (let o = 0; o < D.length; o += 11) { const dx = D[o] - c.x, dz = D[o + 2] - c.z, dy = D[o + 1] - c.y, q = dx * dx + dz * dz + dy * dy; if (q > m2) continue; let l = q < r0 ? 0 : q < r1 || nl < 3 ? 1 : 2; if (l === 1 && nl < 3 && q > r1 * VR * VR) continue; const p = d.p[Math.min(l, d.p.length - 1)]; this.push(p, D, o, t, rec, named, x, q, cand); if (d.g && q < d.gr * d.gr) this.push(d.g, D, o, t, rec, false, '', q); } }
    const keys = [...cand.entries()].sort((a, b) => a[1] - b[1]).map(e => e[0]); this.keys = keys;
    if (AT.want(keys, this.app.booting ? 99 : 4)) this.again = 2; else if (AT.more) { this.again = 2; AT.more = false; }
    for (const t of NAMES) { const d = DEF[t]; d.p.forEach(p => p.commit()); d.g?.commit(); } this.app.shadow.invalidate();
  },
  push(p, D, o, t, rec, named, x, q, cand) {
    if (p.n >= p.cap) p.grow(p.cap * 2); const i = p.n++, M = p.mesh.instanceMatrix.array, m = i * 16, s = D[o + 3], c = D[o + 4], sx = D[o + 5], sy = D[o + 6], sz = t === 'sign' || t === 'blade' || t === 'hname' ? 1 : sx;
    M[m] = c * sx; M[m + 1] = 0; M[m + 2] = -s * sx; M[m + 3] = 0; M[m + 4] = 0; M[m + 5] = sy; M[m + 6] = 0; M[m + 7] = 0; M[m + 8] = s * sz; M[m + 9] = 0; M[m + 10] = c * sz; M[m + 11] = 0; M[m + 12] = D[o]; M[m + 13] = D[o + 1]; M[m + 14] = D[o + 2]; M[m + 15] = 1; if (!x) return;
    const p0 = D[o + 7], k = i * 4;
    if (p.a.a) { let r; const A = this.atlas; if (named) { let key = rec.texts[p0]; if (t === 'pname' || t === 'hname') key = 'M:' + key.split(':').slice(1).join(':'); if (q < (t === 'blade' ? 5200 : 3600)) { const v = cand.get(key); if (v === undefined || q < v) cand.set(key, q); } r = A.get(key) || A.rect(t === 'blade' ? 'n_gen' : t === 'busflag' ? 'b_gen' : t === 'nps' ? 'p_gen' : 'm_gen'); if (t === 'blade' && A.get(key)) r = [r[0], r[1], r[2] * sx / 1.15, r[3]]; } else r = t === 'sign' ? this.rects[p0] : t === 'pylon' ? A.rect('ln_' + rec.texts[p0].split(':')[1]) : t === 'shelter' ? A.rect('ad' + p0 % 6) : t === 'truck' ? A.rect('tr' + p0) : t === 'cart' ? A.rect('tr' + [0, 0, 4][p0]) : t === 'flags' || t === 'flagpole' || t === 'wallflag' ? A.rect(p0 ? 'dc' : 'us') : t === 'banner' ? A.rect('bn' + p0 % 4) : t === 'board' ? A.rect('brd' + p0 % 2) : A.rect('white'); p.a.a.array.set(r, k); }
    if (p.a.b) { const B = p.a.b.array, v = t === 'newsbox' ? NEWS[p0] : t === 'umbrella' ? UMB[p0] : t === 'planter' ? FLO[p0] : t === 'truck' ? TRK[p0] : t === 'cart' ? UMB[p0 * 2] : t === 'bike' ? BIKE[p0] : t === 'souv' ? UMB[p0 % 6] : t === 'scoot' ? SCO[p0 % 4] : CCT[p0] || CCT[0]; B[k] = v[0]; B[k + 1] = v[1]; B[k + 2] = v[2]; B[k + 3] = 1; }
    if (p.a.c) { const C = p.a.c.array; C[k] = D[o + 7] / 10; C[k + 1] = D[o + 8] / 10; C[k + 2] = D[o + 9] / 10; C[k + 3] = D[o + 10] / 10; }
  },
  entrances(J) {
    const app = this.app; this.ent = []; const heads = [], htext = [], lamps = [], boxes = [], holes = [];
    for (const e of J?.entrances || []) { const s = Math.sin(e.yaw), c = Math.cos(e.yaw), wx = (x, z) => e.x + c * x + s * z, wz = (x, z) => e.z - s * x + c * z; let g; try { g = buildEntrance(e, this.atlas); } catch (err) { console.warn('metro entrance ' + e.station, err); continue; } const G = new THREE.Group(); G.position.set(e.x, e.y, e.z); G.rotation.y = e.yaw; G.updateMatrixWorld(true);
      const add = (geo, mat, ro) => { const m = new THREE.Mesh(geo, mat); m.renderOrder = ro; m.matrixAutoUpdate = false; geo.computeBoundingSphere(); G.add(m); m.updateMatrixWorld(true); return m; }; add(g.pit, this.mats.solid, -20); add(g.lid, this.mats.hole, -19); const so = add(g.solid, this.mats.solid, 0); app.shadow.add(so, { max: 2 }); if (g.glass) add(g.glass, this.mats.glass, 5);
      this.group.add(G); G.visible = false; this.ent.push({ G, x: e.x, z: e.z });
      for (const [x, y, z, w] of g.names) { heads.push(wx(x, z), e.y + y, wz(x, z), s, c, w, 0.36, htext.length, 0, 0, 0); htext.push('M:' + e.lines + ':' + e.station); }
      for (const [x, z, hx, hz, y0, y1] of g.boxes) boxes.push(wx(x, z), wz(x, z), hx, hz, Math.PI - e.yaw, e.y + y0, e.y + y1); if (e.kind !== 'portal') { holes.push(wx(0, -g.L / 2 + 0.1), wz(0, -g.L / 2 + 0.1), g.h, g.L / 2, Math.PI - e.yaw); g.col.applyMatrix4(G.matrixWorld); app.colliders.add('metroent:' + e.x, { mesh: g.col }); }
      lamps.push(wx(0, 0.6), e.y, wz(0, 0.6), 9, 1, 0.82, 0.55, 1.3); if (e.kind === 'canopy') lamps.push(wx(0, -e.len * 0.7), e.y, wz(0, -e.len * 0.7), 8, 1, 0.82, 0.55, 0.9); }
    this.recs.set('ent', { key: 'ent', by: { hname: new Float32Array(heads) }, texts: htext }); app.lamps.set('props:ent', new Float32Array(lamps)); app.colliders.add('metroent:b', { boxes: new Float32Array(boxes) }); if (holes.length) app.colliders.add('metroent:h', { holes: new Float32Array(holes) });
  },
  /** soft light on streets where no lamp is known (pipeline/streetfill.mjs) */
  streetfill(P) { const a = new Float32Array(P.length / 3 * 8); for (let i = 0; i < P.length / 3; i++) a.set([P[i * 3], P[i * 3 + 1], P[i * 3 + 2], 26, ...CCT[1], 1.3], i * 8); this.app.lamps.set('props:fill', a); },
  setSurface(v) { this.group.visible = v; },
  /** the depth lid over a pit (order -19) would hide anyone standing below it, so people are drawn first */
  peopleFirst(app) { const mark = o => { if (o.isMesh && o.renderOrder === 0) o.renderOrder = -19.5; }; app.byName.peds?.crowd?.meshes?.forEach(mark); app.player?.person?.root?.traverse(mark); },
  update(dt, app) {
    if (this.cabi && !this.cabi.hooked) this.cabi.hook(app.byName.traffic, app.byName.buses); if (this.cabi?.dirty) { this.cabi.dirty = false; this.dirty = true; this.wait = 12; }
    if (!this.atlas || !this.group.visible) return; const c = app.camera.position, m = Math.hypot(c.x - this.at.x, c.z - this.at.z, (c.y - this.at.y) * 0.5);
    if (m > (c.y > 150 ? 25 : 5) || this.dirty && (app.booting || (this.wait = (this.wait || 0) + 1) > 12) || this.again && !--this.again) { this.dirty = false; this.wait = 0; this.at.copy(c); this.fill(c); this.peopleFirst(app); for (const e of this.ent || []) e.G.visible = Math.hypot(e.x - c.x, e.z - c.z) < 420 * app.quality.view; }
  },
};
