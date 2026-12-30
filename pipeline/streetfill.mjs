// node pipeline/streetfill.mjs : light for named streets where the city's lamp list has no lamp, mostly federal land -> public/data/streetfill.json. A few seconds. Run it after props.py, props_chinatown.py, roads.py or places.py.
// Where the real posts stand is not known, so no post is drawn: only soft light on the road. The spacing and strength are guesses.
import fs from 'node:fs'; import { fileURLToPath } from 'node:url'; import { gunzip, parseDCB } from '../src/core/dcb.js';
import { XMIN, ZMIN } from '../src/core/frame.js';
export const DATA = new URL('../public/data/', import.meta.url), GAP = 30, STEP = 27; // metres: farther than GAP from every lamp is dark; fill lights stand STEP apart
export const DARK = /^(George Washington Memorial Parkway|Rock Creek And Potomac)/; // parkways through woods and along the river, left dark
const json = f => JSON.parse(fs.readFileSync(new URL(f, DATA))), dcb = async f => { const b = fs.readFileSync(new URL(f, DATA)); return parseDCB(await gunzip(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))); };
export class Near { // points in 32 m cells
  constructor() { this.c = new Map(); }
  add(x, z, v) { const k = (x >> 5) + '_' + (z >> 5); (this.c.get(k) || this.c.set(k, []).get(k)).push([x, z, v]); }
  find(x, z, r) { let best = null, d = r; const n = Math.ceil(r / 32); for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) for (const p of this.c.get(((x >> 5) + a) + '_' + ((z >> 5) + b)) || []) { const q = Math.hypot(p[0] - x, p[1] - z); if (q < d) { d = q; best = p; } } return best; }
}
export async function lampsOf() { // street lamps, and the larger lights of landmarks
  const N = new Near(), T = JSON.parse(fs.readFileSync(new URL('../src/models/props/types.json', import.meta.url)));
  for (const f of fs.readdirSync(new URL('props/', DATA))) { const m = /^(-?\d+)_(-?\d+)\.bin$/.exec(f); if (!m) continue; const { p, t } = (await dcb('props/' + f)).bufs; for (let k = 0; k < t.array.length; k++) if (/^(globe|tear|cobra)/.test(T[t.array[k]])) N.add(m[1] * 256 + p.array[k * 2] / 64, m[2] * 256 + p.array[k * 2 + 1] / 64); }
  const I = json('landmarks/index.json'); for (const l of Array.isArray(I) ? I : I.list) { const a = Math.PI - l.front * Math.PI / 180, s = Math.sin(a), c = Math.cos(a); for (const q of l.lights || []) if (q[3] >= 12) N.add(l.x + c * q[0] + s * q[2], l.z - s * q[0] + c * q[2]); }
  return N;
}
/** calls fn(name, x, z, y) every 3 m along the named streets that lie open to the sky inside the built area */
export async function streets(fn) {
  const st = json('streets.json'), tr = await dcb('terrain.bin'), h = tr.bufs.h.array, M = tr.meta, tiles = new Set(fs.readdirSync(new URL('ground/', DATA)).map(f => f.slice(0, -4)));
  const terr = (x, z) => h[Math.min(M.h_ - 1, Math.max(0, Math.round((z - ZMIN) / M.step))) * M.w + Math.min(M.w - 1, Math.max(0, Math.round((x - XMIN) / M.step)))] * M.scale;
  const r = await dcb('roads.bin'), A = k => r.bufs[k].array, po = A('po'), org = A('org'), q = A('pts'), y = A('y'), L = new Near(); for (let l = 0; l < r.meta.roadLanes; l++) for (let i = po[l]; i < po[l + 1]; i++) L.add(org[l * 2] + q[i * 2] / 64, org[l * 2 + 1] + q[i * 2 + 1] / 64, y[i] / 100);
  for (const l of st.lines) { const name = st.names[l[0]]; if (DARK.test(name)) continue; for (let k = 1; k + 3 < l.length; k += 2) { const [x0, z0, x1, z1] = l.slice(k, k + 4), n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 3)); for (let j = 0; j < n; j++) { const x = x0 + (x1 - x0) * j / n, z = z0 + (z1 - z0) * j / n; if (!tiles.has(Math.floor(x / 256) + '_' + Math.floor(z / 256))) continue;
    const p = L.find(x, z, 20); if (!p || p[2] < terr(x, z) - 2) continue; fn(name, x, z, p[2]); } } } // no lane: not a road. Lane below the terrain: a tunnel, whose light would fall on the grass above it
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const N = await lampsOf(), F = new Near(), out = [], by = {}; await streets((n, x, z, y) => { if (N.find(x, z, GAP) || F.find(x, z, STEP)) return; F.add(x, z); out.push(Math.round(x), Math.round(y * 10) / 10, Math.round(z)); by[n] = (by[n] || 0) + 1; });
  fs.writeFileSync(new URL('streetfill.json', DATA), JSON.stringify({ about: 'x, y, z of light on streets without a known lamp. Guessed: see pipeline/streetfill.mjs', p: out }) + '\n'); console.log(out.length / 3, 'lights', Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 30).map(e => e.join(' ')).join(', '));
}
