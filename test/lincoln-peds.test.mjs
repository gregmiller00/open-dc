import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { meta } from '../landmarks/lincoln.mjs';
import { Physics } from '../src/core/physics.js';
import { Nav } from '../src/modules/ground.js';
import peds from '../src/modules/peds.js';
import { Walks } from '../src/workers/simpeds.js';
import { readData } from './data.mjs';

const W = new Walks(await readData('peds.bin'));
const nav = new Nav(await readData('ground/-5_0.bin'), '');
const groundY = (x, z) => nav.y(x, z, Infinity);
const { pos, idx } = (await readData('landmarks/lincoln.c.bin')).bufs;
const mesh = new THREE.BufferGeometry();
mesh.setAttribute('position', new THREE.BufferAttribute(pos.array, 3));
mesh.setIndex(new THREE.BufferAttribute(idx.array, 1));
const matrix = new THREE.Matrix4().makeRotationY(Math.PI - meta.front * Math.PI / 180).setPosition(meta.x, meta.y, meta.z);

function load(crowd) {
  const P = crowd.app.physics;
  P.add('lm:lincoln', { mesh, matrix });
  while (P.busy) P.update(meta);
}

function pedestrians() {
  const app = { groundY, colliders: { items: [] }, byName: {} };
  app.physics = new Physics(app);
  return { ...peds, app, W };
}

// The centre walk runs east along x. Each of these edges is a straight segment.
const route = [3925, 3924, 3923, 3938, 3939, 5193, 5191, 5188, 5194, 5192, 5189, 5190, 7839, 6984];
function point(depth, side = 0) {
  const x = meta.x + depth;
  const e = route.find(i => (W.X[W.po[i]] - x) * (W.X[W.po[i] + 1] - x) <= 0);
  assert.ok(e, 'No walk at depth ' + depth);
  const a = W.po[e], s = W.len[e] * (x - W.X[a]) / (W.X[a + 1] - W.X[a]), o = [];
  W.at(e, s, o);
  return { e, s, x: o[0], z: o[1] + side };
}

// Tread centres and intervening landings from landmarks/lincoln.mjs.
const steps = [];
for (const [start, end, count, low, high, landing] of [
  [18.45, 23.1, 15, 4.25, 6.6, 26], [28.5, 36, 25, .6, 4.25, 41],
  [46.4, 47.6, 3, .22, .6, 52], [57.6, 59.2, 3, -.32, .22, 64],
  [69.8, 71.4, 4, -1.02, -.32, 76], [81, 85.42, 13, -3.05, -1.02],
]) {
  for (let i = 0; i < count; i++) steps.push([start + (end - start) * (i + .5) / count, high - (high - low) * i / count]);
  if (landing) steps.push([landing, low]);
}

function check(crowd, q, height) {
  q.y = q.gy = crowd.floor(q);
  assert.ok(Math.abs(q.y - (meta.y + height)) < .001,
    `edge ${q.e} at (${q.x}, ${q.z}): got ${q.y}, expected ${meta.y + height}`);
}

test('Lincoln pedestrians spawn, descend and climb all six flights and landings', () => {
  const crowd = pedestrians();
  load(crowd);
  for (const side of [-5, 0, 5]) {
    const q = { g: -1, y: NaN };
    for (const [depth, height] of steps) {
      const p = point(depth, side);
      check(crowd, { ...p, g: -1, y: NaN }, height);
      check(crowd, Object.assign(q, p), height);
    }
    for (const [depth, height] of steps.toReversed()) check(crowd, Object.assign(q, point(depth, side)), height);
  }
});

test('Lincoln pedestrians already on the terrain move onto the steps when the mesh loads', () => {
  const crowd = pedestrians();
  const people = steps.map(([depth]) => {
    const q = { ...point(depth), g: -1, y: NaN };
    q.y = q.gy = crowd.floor(q);
    assert.equal(q.y, groundY(q.x, q.z));
    return q;
  });
  load(crowd);
  people.forEach((q, i) => check(crowd, q, steps[i][1]));
});

for (const fps of [20, 40, 60]) test(`a distant jogger keeps up with the upper Lincoln stairs at ${fps} fps`, () => {
  const crowd = pedestrians(), { app } = crowd;
  load(crowd);
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(-1210, 15, 23);
  Object.assign(app, { camera, terrainY: groundY, sky: { hour: 12 }, quality: {}, traffic: {} });
  const q = { i: 0, on: true, g: -1, y: NaN, jog: true, v: 3.65, k: 1, phase: 0 };
  crowd.tick = 4;
  crowd.cap = 1;
  crowd.rid = [];
  crowd.crowd = { hide() {}, set() {}, commit() {} };
  crowd.S = { P: [q], step() {}, populate() {} };
  // On the upper flight three risers exceed the maximum step height.
  const dt = 1 / fps, start = 23.25, end = 18.3;
  for (let frame = 0; frame <= Math.ceil((start - end) / (q.v * dt)); frame++) {
    q.dist = q.v * dt;
    Object.assign(q, point(Math.max(end, start - frame * q.dist)));
    crowd.update(dt, app);
    const tread = app.physics.meshY(q.x, q.z, 17.1, 14);
    assert.ok(Math.abs(q.y - tread) < .2, `frame ${frame}: got ${q.y}, tread at ${tread}`);
  }
});
