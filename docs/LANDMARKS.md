# Building a landmark

You write one file, `landmarks/<id>.mjs`, that draws the building with the kit in `src/kit/kit.mjs` (read it first, all of it; `landmarks/_test.mjs` shows usage). `node tools/bake.mjs <id>` bakes three detail levels and a collision mesh. `meta.name` is what the [changelog](../CHANGELOG.md) lists when the file reaches main.

```js
import { Kit } from '../src/kit/kit.mjs';
export const meta = { name, lon, lat (or x, z in world metres), front: bearing the main front faces, y: optional ground height, replaces: ['b123', ...] /* footprint ids from site.py that your model stands in for, including fountains or memorial footprints you draw */, clear: optional [[x,z],...] local outline where street furniture and trees must not appear, glow: 0..1 night flood-lighting, lod: [180, 700], info: 'one plain sentence for visitors' };
export function build(k) { ... k.lod is 0, 1 or 2: skip small parts at 1, massing only at 2 }
```
Local frame: +x right and +z towards the viewer when you stand in front of the main front, y=0 at ground at the anchor. Terrain around it is real and may slope: extend plinths and steps 1.5 m below 0.

Method
1. `.venv/bin/python tools/site.py --lon .. --lat .. --r .. --front .. --out refs/<id>`: exact 2023 footprint, roof planes, heights, gridded aerial photo and LiDAR height image, all in your local frame. Your plan must match the footprint to about 0.5 m and heights to about 0.5 m. LiDAR reads ~0 around the Capitol and White House; use the roof planes and published heights.
2. `python3 tools/photos.py refs/<id> "search words" 4` for reference photos; look at the contact sheet. Combine with what you know: number of columns, bays, storeys, order, inscriptions, sculpture, materials, colour.
3. Get the massing right, bake, compare with the photo from the same angle, then add detail: real openings with depth, orders, cornices, steps, rails, lettering, statues, flags, lamps (`k.light`).
4. `node tools/shot.mjs shots/<id>_1.jpg 'studio=<id>&view=q1' 1280x760`; views front|back|left|right|q1|q2|top|eye or `az,el,dist[,targetHeight]`; `&t=21` night; `&lod=1|2`. Check all sides and one close-up near the entrance at eye level. Fix what is wrong. 3 to 6 rounds is normal.

Rules: count things correctly (columns, bays, storeys). Triangle budget at lod 0: hero 250k, large 120k, small 40k; lod 1 about a quarter; lod 2 under 4k. Use loops. No z-fighting: offset overlaid faces by 2 cm or more. Close the roof. Colours: choose tints from the photos (sunlit colour slightly darker than it looks). If you hit a kit bug, please open an issue. If something is unknown, do the plausible thing.
In a pull request, say what is accurate and what is approximate.
