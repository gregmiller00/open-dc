import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { meta } from '../landmarks/lincoln.mjs';
import { Physics } from '../src/core/physics.js';
import { Nav } from '../src/modules/ground.js';
import peds from '../src/modules/peds.js';
import { MODE, Walks } from '../src/workers/simpeds.js';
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

function simulation(crowd, person) {
  const { app } = crowd, camera = new THREE.PerspectiveCamera();
  camera.position.set(-1210, 15, 23);
  Object.assign(app, { camera, terrainY: app.groundY, sky: { hour: 12 }, quality: {}, traffic: {} });
  const q = { i: 0, on: true, g: -1, y: NaN, k: 1, phase: 0, seed: .5, idle: 0, ...person };
  crowd.tick = 4;
  crowd.cap = 1;
  crowd.rid = [];
  crowd.crowd = { hide() {}, set(i, x, y) { if (i === q.i) q.rendered = y; }, commit() {} };
  crowd.S = { P: [q], step() {}, populate() {} };
  return q;
}

for (const fps of [20, 40, 60]) test(`a distant jogger keeps up with the upper Lincoln stairs at ${fps} fps`, () => {
  const crowd = pedestrians(), { app } = crowd;
  load(crowd);
  const q = simulation(crowd, { jog: true, v: 3.65 });
  // On the upper flight three risers exceed the maximum step height.
  const dt = 1 / fps, start = 23.25, end = 18.3;
  for (let frame = 0; frame <= Math.ceil((start - end) / (q.v * dt)); frame++) {
    q.dist = q.v * dt;
    Object.assign(q, point(Math.max(end, start - frame * q.dist)));
    crowd.update(dt, app);
    const tread = app.physics.meshY(q.x, q.z, 17.1, 14);
    assert.ok(q.rendered >= tread);
    assert.ok(Math.abs(q.y - tread) < .2, `frame ${frame}: got ${q.y}, tread at ${tread}`);
  }
});

test('a walker, follower and pedestrian pushed clear of traffic stay on the flight', () => {
  for (const person of [{ v: 1.3 }, { v: 1.7, follow: {} }, { v: 0, run: 1, hop: .1 }]) {
    const crowd = pedestrians(), { app } = crowd;
    load(crowd);
    const q = simulation(crowd, person);
    for (let d = 23.25; d >= 18.3; d -= person.run || person.v / 20) {
      Object.assign(q, point(d));
      crowd.update(.05, app);
      const tread = app.physics.meshY(q.x, q.z, 17.1, 14);
      assert.ok(q.rendered >= tread, `at ${d}, got ${q.rendered}, tread at ${tread}`);
    }
  }
});

test('a stationary pedestrian follows a newly loaded landing', () => {
  const crowd = pedestrians(), { app } = crowd;
  const q = simulation(crowd, { ...point(26), v: 0, mode: MODE.stand, clip: 'idle' });
  crowd.update(.05, app);
  load(crowd);
  crowd.update(.05, app);
  assert.ok(Math.abs(q.rendered - (meta.y + 4.25)) < .001);
});

test('terrain rises, kerbs and sloped decks support feet without lifting people onto a bridge overhead', () => {
  for (const deck of [true, false]) {
    const crowd = pedestrians(), { app } = crowd;
    app.groundY = (x, z, hint) => x * .1 + (x >= .2 ? .15 : 0) + (hint > 4 ? 5 : 0);
    const q = simulation(crowd, { x: 0, z: 0, v: 1.4, y: deck ? 5 : 0, gy: deck ? 5 : 0 });
    app.camera.position.set(50, 10, 0);
    for (let i = 0; i < 12; i++) {
      q.x = i * .05;
      crowd.update(1 / 30, app);
      assert.equal(q.rendered, app.groundY(q.x, 0, deck ? 5 : 0));
    }
  }
});

test('a waiting pedestrian follows a ground tile loading underfoot', () => {
  const crowd = pedestrians(), { app } = crowd;
  let height = 2;
  app.groundY = () => height;
  const q = simulation(crowd, { ...point(52), mode: MODE.wait, v: 0 });
  crowd.update(.016, app);
  height += .18;
  crowd.update(.016, app);
  assert.equal(q.rendered, height);
});

test('seated people and riders stay attached to their bench and vehicle', () => {
  const crowd = pedestrians(), { app } = crowd;
  const x = -1190, z = 23;
  app.groundY = () => 5; // Ground below the elevated bench and the traffic lane.
  const q = simulation(crowd, { x, z, mode: MODE.sit, seat: [x, z, 8, 0, .42], clip: 'sit' });
  app.traffic.riders = [{ id: 1, x, z, y: 9, bike: true }, { id: 2, x, z, y: 9.19, bike: false }];
  const heights = [];
  crowd.crowd.set = (i, x, y) => { heights[i] = y; };
  crowd.rid = [1, 2];
  crowd.update(.016, app);
  assert.deepEqual(heights, [q.seat[2], 9, 9.19]);
});

async function landmarkCrowd(id, meta, tile) {
  const ground = new Nav(await readData('ground/' + tile + '.bin'), '');
  const crowd = pedestrians(), { app } = crowd;
  app.groundY = (x, z) => ground.y(x, z, Infinity);
  const data = await readData('landmarks/' + id + '.c.bin');
  const stairs = new THREE.BufferGeometry();
  stairs.setAttribute('position', new THREE.BufferAttribute(data.bufs.pos.array, 3));
  stairs.setIndex(new THREE.BufferAttribute(data.bufs.idx.array, 1));
  const matrix = new THREE.Matrix4().makeRotationY(Math.PI - meta.front * Math.PI / 180).setPosition(meta.x, meta.y, meta.z);
  app.physics.add('lm:' + id, { mesh: stairs, matrix });
  while (app.physics.busy) app.physics.update(meta);
  return crowd;
}

test('National Archives stairs remain above the overlapping terrace in both directions', async () => {
  const { meta: archives } = await import('../landmarks/archives.mjs');
  const crowd = await landmarkCrowd('archives', archives, '4_-2'), { app } = crowd;
  // The mapped route starts five treads up. The terrace continues beneath it.
  const e = 5200, o = [];
  for (const s of [1.75, 2.25]) {
    W.at(9906, s, o);
    const [x, z] = o;
    const tread = app.physics.meshY(x, z, archives.y + 5, archives.y);
    assert.equal(crowd.floor({ x, z, s, e: 9906, g: -1, y: NaN }), tread);
  }
  for (const dir of [1, -1]) {
    const q = { e, g: -1, y: NaN };
    for (let d = 0; d <= W.len[e]; d += .1) {
      const s = dir > 0 ? d : W.len[e] - d;
      W.at(e, s, o);
      const [x, z] = o;
      const h = app.physics.meshY(x, z, archives.y + 5, archives.y);
      Object.assign(q, { x, z, s });
      q.y = q.gy = crowd.floor(q);
      assert.ok(Math.abs(q.y - h) < .001, `s=${s}: feet at ${q.y}, tread at ${h}`);
    }
  }
});

test('a flat canopy above a mapped stair does not become the floor', () => {
  const crowd = pedestrians(), { app } = crowd;
  load(crowd);
  const q = { ...point(21), g: -1, y: NaN };
  const y = crowd.floor(q);
  const canopy = new THREE.BoxGeometry(6, .2, 6).translate(q.x, y + 4, q.z);
  app.physics.add('lm:canopy', { mesh: canopy });
  while (app.physics.busy) app.physics.update(meta);
  assert.equal(crowd.floor(q), y);
});

test('a continuous lower walk stays under the Capitol carriage arch', async () => {
  const { meta: capitol } = await import('../landmarks/capitol.mjs');
  const crowd = await landmarkCrowd('capitol', capitol, '9_0');
  const q = { e: 7077, g: -1, y: NaN }, o = [];
  for (let s = W.len[q.e]; s >= 0; s -= .1) {
    W.at(q.e, s, o);
    Object.assign(q, { x: o[0], z: o[1], s });
    q.y = q.gy = crowd.floor(q);
    assert.ok(Math.abs(q.y - crowd.app.physics.meshY(q.x, q.z, 27, 25)) < .01, `s=${s}: feet at ${q.y}`);
  }
});

test('the Capitol landings stay connected to their flights across the full stair edge', async () => {
  const { meta: capitol } = await import('../landmarks/capitol.mjs');
  const crowd = await landmarkCrowd('capitol', capitol, '9_0');
  for (const e of [8014, 8015]) {
    const q = { e, g: -1, y: NaN }, o = [];
    for (let s = 0; s <= W.len[e]; s += .25) {
      W.at(e, s, o);
      Object.assign(q, { x: o[0], z: o[1], s });
      q.y = q.gy = crowd.floor(q);
      const top = crowd.app.physics.meshY(q.x, q.z, 28, 26);
      assert.equal(q.y, top, `edge ${e} s=${s}: feet at ${q.y}, top at ${top}`);
    }
  }
});
