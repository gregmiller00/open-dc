# Open DC: contracts

A walkable, rideable 3D downtown Washington in the browser. Three.js r180, WebGL2, static files. Goal: beautiful, recognisable, accurate, 60 fps on an M-series laptop at the `high` tier.

**Frame.** Metres. x east, y up (NAVD88), z south. Origin = Washington Monument. Python: `pipeline/config.py` (`ll(lon,lat)->(x,z)`, `loc(e,n)`), exact. JS: `src/core/frame.js` (`ll`, <1 m error; use for lookups only). Tiles 256 m, `i` east -13..15, `j` south -13..7, key `i_j`. Bearings: 0 north, clockwise. A thing facing bearing b has direction (sin b, 0, -cos b); an object whose local +z is its front uses `rotation.y = PI - b`.

**Run.** `npm install`, then `npm start` serves the game on http://localhost:8080 and rebundles the script on each request. `node tools/shotd.mjs` starts the screenshot daemon on :8099 that `node tools/shot.mjs shots/name.jpg 'query'` uses.
Python: `.venv/bin/python` with the packages in `requirements.txt`. Raw data goes in `raw/` (see bottom), which is not in the repository.

**Layout.** Shared core is `src/core/*` and `src/kit/*`; each module in `src/modules/*` can be changed on its own.

## Runtime
`app` (src/core/app.js): `scene, camera, renderer, G (shared uniforms), shadow, lamps, tiles, sky, quality {view, density, crowd, ...}, params, booting, fixedCam, terrainY(x,z), groundY(x,z), emit/on, byName[module]`.
Module: `export default { name, busy?:bool, async init(app){}, update(dt, app){} }`. Set `busy` while loading so screenshots wait.
- **Materials**: always `patch(new THREE.MeshStandardMaterial(...), { key, vertexPars, vertex, fragmentPars, surface, uniforms })` from `src/core/shading.js`. That supplies sun shadows, lamp light at night, fog, wetness, bump. In `surface` edit `Surf s {albedo, rough, metal, h, ao, emit}`; `dcSurf(matId, uvMetres, vWp, N, V, s)` gives procedural marble/brick/asphalt/... (`src/core/surfaces.glsl.js`, ids in `MAT`). Colours inside shaders are linear. One material per kind, share it, few draw calls.
- **Material textures** (`src/core/textures.js`, baked by `pipeline/textures.py`, `public/data/tex/`): available in every patched fragment shader. Layers: 0 grass, 1 worn grass and dirt, 2 gravel path, 3 asphalt, 4 sidewalk concrete, 5 exposed aggregate, 6 brick paver, 7 granite, 8 limestone, 9 marble, 10 sandstone, 11 brick wall, 12 precast concrete, 13 furrowed bark, 14 flaky bark, 15 mulch, 16 slate, 17 copper patina, 18 cobble, 19 leaf litter, 20 stucco, 21 weathering (streaks and grime), 22 terrazzo, 23 water ripple. Coordinates are metres (walls and bark: v up).
  - `vec4 dcTexC(int layer, vec2 m)`: rgb multiplies your colour (linear, mean exactly 1, so averages never shift), a = height 0..1. In coursed layers (6, 11, 16, 18) a > .5 is the brick or stone, below is the joint. In layer 21 a = amount of dirt.
  - `vec4 dcTexN(int layer, vec2 m)`: xy tangent normal, z roughness delta, w cavity occlusion.
  - `dcTex(layer, m, out C, out Nn)` returns both and is cheaper (5 fetches). `dcTex1` is one copy without tiling break-up (2 fetches): use it with your own random shift per block or for small objects.
  - Normals: `s.dn += dcTexDn(N, vWp, m, n.xy * strength);` adds to the bump from `s.h`. One-liner: `dcTexSurf(layer, m, vWp, N, colourStrength, bumpStrength, s);`
  - Repeats are hidden and detail fades to the mean by itself. Add slow variation (metres to tens of metres) yourself with `uNoise`. Module sizes in metres (brick .215 x .075, paver .2 x .1, slate .3 x .22, cobble .22 x .13) match `dcJoint` calls with offset .5, id = the same block.
  - `vec3 dcWeather(vec2 uv, vec3 N, float up, float k)`: rain streaks and grime at the wall's foot, multiply the colour by it (up = metres above the foot, k 0..1). `dcSurf` calls it with up = uv.y.
  - Rebuild: `cd pipeline && ../.venv/bin/python textures.py [layer,layer]` (all: 3 min), look with `textures.py --sheet out.jpg grass,brick`. 640 px per layer, 105 MB on the GPU, 26 MB at the low tier.
  - `dcSurf` already samples these textures for its materials: do not add the same layer on top.
- **Shadows**: `app.shadow.add(mesh, {material?, max?, dynamic?})` for every caster (max = highest cascade 0..3; small props use 1). `app.shadow.remove(mesh)`. `app.shadow.invalidate()` after static changes. three's own castShadow is unused.
- **Streaming**: `app.tiles.register({ name, dir, radius, build(data,i,j,group), unload? })`; files `public/data/<dir>/<i>_<j>.bin` (DCB, `pipeline/dcb.py write()` / `src/core/dcb.js`) plus `<dir>/index.json` = `{"tiles":["i_j",...]}`. Call `await app.tiles.loadIndex(layer)`. Build must stay under ~4 ms: heavy work belongs in the Python pipeline or a worker. Merge or instance everything.
- **Night light**: `app.lamps.set(key, Float32Array[x, groundY, z, radius, r, g, b, strength] * n)`; `G.uNight` 0..1. Named streets without a known lamp get soft light from `data/streetfill.json`: run `node pipeline/streetfill.mjs` after changing lamps, roads or streets.
- **Underground**: `app.setUnderground(true|false)` hides surface modules (ground, buildings, trees, props...) and stops surface updates. Stations are built at true x,z, below ground.
- **Player** (`src/modules/player.js`): `app.player = { pos (feet, Vector3), vel, yaw, pitch, mode: 'walk'|'bike'|'car'|'fly'|'ride', setMode(m, opts), teleport(x, z, yaw?, y?), ride(vehicle) , leave(pos?) }`. A rideable `vehicle` = `{ name, camera(dt, look) -> {pos, target} , seat() -> {pos, yaw}, exit() -> Vector3|null, driven?: bool, control?(dt, input) }`. `app.input` = `{ move:{x,y}, look:{x,y}, run, jump, down(key), pressed(key) }`. Yaw is a bearing in radians (0 north, clockwise). Details, people and crowd API: docs/PLAYER.md.
- **Interaction**: `app.interact.add({ id, pos: Vector3 | () => Vector3, r, label, key: 'E', when?: () => bool, action() })`, `app.interact.remove(id)`. The player module shows the prompt for the nearest.
- **Collision**: `app.colliders.add(key, { mesh: BufferGeometry in world space (BVH built by the player module) } | { segs: Float32Array [x0,z0,x1,z1,yBottom,yTop]*n } | { boxes: Float32Array [cx,cz,hx,hz,yaw,yBottom,yTop]*n } | { cyl: Float32Array [x,z,r,yBottom,yTop]*n })`, `.remove(key)`. Landmark collision meshes are `data/landmarks/<id>.c.bin`.
- **Places**: `public/data/places.json` list `{ id, name, kind, x, z, y?, yaw?, info? }` merged by the UI from landmarks index, stations, museums.
- **Traffic feeds**: `app.traffic.near(x,z,r)` returns dynamic obstacles for others to avoid.

## Tile formats
**bld/i_j.bin** buildings. meta `{ x0, y0, z0, scale }`, world = origin + pos*scale. bufs: `pos i16x4` (xyz, pad), `nrm i8x4n`, `bid u16` (building id = index into raw/vec/buildings.json features), `wuv i16x2` (u from the wall's left end seen from outside, v height above the building's base, both 1/64 m), `wdim u16x2` (wall length, wall top above base, 1/64 m), `kind u8x4` ([0] surface: 0 wall, 1 flat roof, 2 pitched roof, 3 parapet or coping, 4 penthouse or rooftop-equipment wall, 5 canopy; [1] facing: 0 street, 1 rear or alley or court, 2 party wall hidden or blank; [2] 0 if the wall reaches the ground else 1; [3] roof plane class free), `idx`. Walls: one quad per straight wall run (collinear segments merged) so u is continuous.
**bldfar/I_J.bin** same buffers, simplified, one file per 4x4 tile block (I=floor(i/4), J=floor(j/4)), whole city always loaded.
**bldseg/i_j.bin** `seg i16x4` footprint edges relative to tile origin, 1/64 m, and `top i16x2` (yBottom,yTop in 1/16 m NAVD88) for collision.
**bldrec.bin** per-building style record, RGBA8 texture 2048 wide, 8 texels (32 bytes) per building id. Buildings replaced by a landmark (`landmarks/index.json` -> `replaces: ["b123",...]`) are hidden at runtime by the buildings module.
**landmarks/** baked by `tools/bake.mjs` from `landmarks/<id>.mjs`.

## Raw data (raw/)
`vec/*.json` = `{features:[{a:attributes, g:esri geometry in EPSG:26985}]}`: buildings, road, sidewalk (incl. Crosswalk, Stairs), curb, bridge, water, grate, barrier, rec, pool, rail, stairs, ufa (street trees: SCI_NM, CMMN_NM, DBH, MAX_CROWN_HEIGHT, CROWN_AREA), dctrees (all trees: HEIGHT, DBH, COMMON_NAME), lights (POLEHEIGHT, FIXTURESTYLE, NUMBERARMS, ARMLENGTH1, LIGHTTYPE...), signals, markings, signpts, signsup, shelter, busstop, buslines (2025 Better Bus routes), metroent, metrolines, metrost, railroads, cabi, hist (per-building ARCHITECT, MATERIAL, STORIES, FACADE, DATE_, PURPOSE), addr, natpark, dcpark, bikelane, racks, meters, subblock (lanes, widths, parking, bike lanes), ssl.
`roof3d.pkl` list of `{a, parts:[(kind, Nx3 world xyz)]}`: photogrammetric roof polygons for 14.5k buildings (2005-2013; check against LiDAR).
`ras/dsm.tif` 0.5 m 2024 surface, `ras/dtm.tif` 1 m terrain, `ras/ortho.tif` 0.5 m 2025 aerial RGB. EPSG:26985. LiDAR is blanked to ground level around the White House and Capitol: use roof3d and hist there.
`osm/*.json` overpass `out geom` dumps: buildings (+parts), highways, land, pois (shops, restaurants with names), busroutes, far (surroundings incl. Arlington with heights). Attribution: OpenStreetMap contributors (ODbL), DC Open Data (CC BY 4.0).
`wmata-rail.zip` GTFS with stops, levels, pathways, shapes. `wmata-bus.zip` 2024 bus GTFS (old routes; prefer vec/buslines + busstop + osm).

## Style
Warm, clean, slightly stylised realism: crisp geometry, procedural materials, rich light. No blurry photo textures. No text in the UI that explains the UI. Every surface seen from 1.7 m must hold up.

## Transit clock
Trains, buses, boards and stop signs share one clock, `src/core/service.js`: `service(app)` returns `{ t, date, dow, day, hol, epoch }` (`t` is seconds since midnight of the game day). Do not add a second one. `raw/wmata-bus.zip` (8 Sep to 21 Dec 2024) and `raw/wmata-rail.zip` (1 to 11 Oct 2024) are out of date and must not be shown or tested against as current; use the newer schedule data the bus and rail pipelines collected. `advance(app, seconds)` moves it on (fast forward on a ride).

**buses.json / buses.bin**: every Metrobus trip on the map by day type, read from WMATA's rider pages. Order: `bus_times.py routes`, `bus_runs.py go` (slow, about 35 min, only for a new timetable), `buses.py` (after roads.py; also writes `raw/bus_flags.json`), `props.py <tiles>`, `props_chinatown.py`; `streetcar.py` after ground.py. `bus_check.py` compares the game's arrivals with WMATA's pages at 12 stops.

### Bus schedule check
`raw/gtfs_bus_20261223/mdb-1846-202612230046.zip`, WMATA, valid 22 Dec 2026 to 3 Jul 2027, version B_2612. This replaces `raw/wmata-bus.zip`. `tools/gtfs_bus_days.py` extracts the stop calls inside the map for a Wednesday (13 Jan), Saturday (9 Jan) and Sunday (10 Jan 2027) to `raw/gtfs_bus_20261223/x/days.json`; `.venv/bin/python tools/check_bus_times.py raw/gtfs_bus_20261223/x/days.json` compares every departure in the game with them.
Result: weekday 99.3 % of official calls found, 95.6 % within 30 s; Saturday 98.8 % and 84.4 %; Sunday 98.9 % and 84.2 %. Still to do: route F62, 5 stops, and exact weekend times at every stop.

**Capital Bikeshare.** `pipeline/cabi.py` (+ `pipeline/cabi_rows.json`, dock rows read off the 2025 orthophoto) writes `public/data/cabi.json`; run it, then `pipeline/props.py` so other furniture keeps clear. `src/models/props/cabi.js` holds the dock, kiosk, map panel, bikes and the `Stations` class (`app.byName.props.cabi`): docks fill and empty, parked cars are removed, and car and bus paths bend round stations. The player's take/return prompt and both maps read the same file.

**Full map.** `src/ui/map.js` `paint()` draws both the corner map and the full map. The country around the built area is `public/ui/wide.bin` (`pipeline/fetch_wide.py`, then `widemap.py`; read by `src/ui/wide.js`), loaded when the full map is first opened. `public/ui/built.json` is the outline of the ground tiles; `MapData.built(x, z)` tests a point against it, and `MapData.target()` decides where "Go here" leads, so nothing on the map moves the player outside. After adding ground tiles run `widemap.py outline`. Keep `ui/map/*.webp` as they are: `MapData.surface()` reads their colours for footsteps.

**Street signs.** `pipeline/signs.py` (own layer `public/data/signs`, `src/modules/signs.js`, `src/models/signs/`). Run it for the same tiles after every `props.py` or `props_chinatown.py` run: signs hang on those poles. Details in `docs/SIGNS.md`.
