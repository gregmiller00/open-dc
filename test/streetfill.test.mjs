import test from 'node:test'; import assert from 'node:assert/strict'; import { readJSON } from './data.mjs';
import { lampsOf, streets, GAP, STEP } from '../pipeline/streetfill.mjs';
test('every named street has light at night, and none is added next to a lamp (after changing lamps or streets run pipeline/streetfill.mjs)', async () => {
  const P = readJSON('streetfill.json').p, N = await lampsOf(), dark = {}; let n = 0;
  for (let i = 0; i < P.length; i += 3) assert.ok(!N.find(P[i], P[i + 2], GAP - 1.5), `light ${P[i]}, ${P[i + 2]} is beside a lamp`);
  for (let i = 0; i < P.length; i += 3) N.add(P[i], P[i + 2]); await streets((name, x, z) => { n++; if (!N.find(x, z, GAP + 1.5)) dark[name] = (dark[name] || 0) + 1; });
  assert.ok(n > 1e5, `${n} points looked at`); assert.deepEqual(dark, {});
});
