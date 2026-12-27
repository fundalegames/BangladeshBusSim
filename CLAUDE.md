# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

A time-trial coach driving game: plain JavaScript, bundled Three.js **r94**, WebGL 1. It is played by opening `index.html` directly from disk. There is no build step, package.json, linter, server or network access at runtime, and it must keep working from `file://`.

## Commands

```sh
node --test tests/*.test.js                                                  # full suite, about 50 s
node --test tests/dynamics.test.js                                           # one file
node --test --test-name-pattern="Reverse requires" tests/dynamics.test.js    # one test
```

`tests/routes.test.js` accounts for most of the runtime: it drives all 3 routes × 3 traffic levels to the finish with `tools/driver.cjs`, which only presses W/A/S/D.

Node tests cover the simulation only. Rendering is checked with `tools/capture.cjs`, run from the project root. It needs `playwright-core` resolvable by Node (not included; `node_modules/` is ignored) and `BROWSER` set to a Chromium executable if Playwright has no browser of its own.

```sh
node tools/capture.cjs <out-dir> --adapter=gl --width=1440 menu chase grazing depth cab wet dusk check
node tools/capture.cjs <out-dir> --adapter=gl --width=1920 --frames=64 bench
```

- Each view name writes a PNG. `check` runs the UI and gameplay assertions in `tools/check.cjs`, `bench` gives frame timings, `motion` a frame sequence, `profile` cost by scene group. `report.json` collects results and shader/WebGL errors.
- Useful options: `--quality=0|1|2`, `--route=0|1|2`, `--from=<metres>`, `--speed`, `--hz`. The default adapter is software rendering, so use `--adapter=gl` for timings.
- All view names are listed in the `views` object in `capture.cjs`.

`assets/*.js` (except `three.js`) are generated base64 WebP archives, up to 5 MB each. Do not open or hand-edit them. They are rebuilt by the Python scripts in `tools/`; see `assets/SOURCES.md` for commands, dependencies and licences.

## Architecture

### Script loading

Files are classic scripts sharing one global scope, loaded in the dependency order listed in `index.html`. A new file needs a `<script>` tag in the right position, and a duplicate top-level `const`/`let`/`class` name in any two files is a load-time error that Node tests will not catch.

Simulation files (`config`, `records`, `road`, `terrain`, `traffic`, `physics`, `drive`, `step`) also run in Node. They export with `if(typeof module!=='undefined')module.exports=...` and pick `require` or the global the same way. Keep them free of DOM and Three.js. Everything from `mesh.js` onwards is browser-only.

### Simulation

`game.js` owns the mode state machine, input, HUD and `frame()` loop. Each frame it calls `fixedClock` (`step.js`), which runs `tick` (`drive.js`) → `Physics.step` at a fixed 60 Hz, and then passes an interpolated copy of the state to `world.draw`.

- The run state `g` is itself the bus body. `g.traffic` holds the cars and `g.bodies` is `[g, ...traffic]`.
- Only the names in the `fields` list in `step.js` are interpolated for display. New continuously animated state belongs there, and vehicle state must also be cleared in `Physics.position()`, which start and recovery both use.
- Physics subdivides each tick so bodies move at most about 16 cm per substep. Results must not depend on render rate; a test compares 30, 60 and 120 Hz.
- Keys reach the simulation only if `game.js`'s keydown handler whitelists them.

### Coordinates and shared geometry

Units are metres and m/s. `s` is distance along the route and maps to **−Z**, `x` is +X right, so a world position is `(x, y, -s)`. Traffic drives on the left. In `world.js`, `point(s, x, y)` and `yaw(s)` convert from road-relative values.

Rendering and collision sample the same functions, and must stay that way:

- `Road.centre/heading` define the centreline, `Terrain.sample` the ground, `Physics.ground` the height under the tyres.
- `Terrain.sites(index, route)` is the deterministic plan of roadside objects. Physics collides with that list and the scenery builders draw from it, so a solid roadside object must be added there.
- The road mesh cross-section in `paving.js` repeats the heights in `Physics.ground`. The paving shader hard-codes road half-width and lane width, and the contact-shadow shader in `effects.js` hard-codes the coach's length and axle positions.

`route.sky` (0, 1, 2) is more than a sky choice. It also selects the centreline curve, terrain and vegetation variants, and wet asphalt (2). Changing it to alter the lighting changes the road.

### World streaming

The world is built in 84 m chunks (`chunk()` in `world.js`), created and disposed as the bus moves. Bridge start and end distances must be multiples of 84.

- Geometry is assembled with `Batch` (`mesh.js`), grouped by surface kind. `finish(kind)` in `surfaces.js` returns the cached material for a kind.
- `copies()` in `instances.js` instances repeated models; `streetscape()` merges buildings by material.
- `dispose()` frees everything in a chunk except materials with `userData.shared`. Cached or shared materials need that flag. `check.cjs` asserts that geometry and texture counts stay constant across restarts.
- `world.draw` toggles meshes by `name` (`detail`, `plume`, `wood`, `fronds`, `crown`), and the reflection pass does the same (`pool`, `plume`, `detail`, `forest`).

### Rendering

Lighting is custom GLSL injected into Three's standard materials by string replacement in `onBeforeCompile`: `ibl` (`surfaces.js`) → `shadeWorld` (`effects.js`) → `pavingShader` / `pastureShader`. A replacement whose anchor text is missing fails silently.

- r94 caches programs by material defines and callback source, not by closure values. Shader variants must be selected through `defines`.
- Shared uniforms live in `atmosphere` (`effects.js`), which also holds fog, wetness, sun and quality level.
- There is no HDR post-processing chain. Each material applies ACES tone mapping and gamma itself. When `capture` is 1 (planar reflection and cube probe passes) it writes packed linear light instead.
- That packing, `sqrt(c/(1.4+c))`, appears in `displayLight`, `unpackRadiance` and `radiance()` in `tools/bake.py`. Change them together.
- WebGL 1 render targets have no MSAA, so antialiasing applies only when drawing directly to the canvas. High quality with motion blur renders through a target.
- Use r94 APIs: `addAttribute`, `InstancedBufferGeometry`, `renderer.render(scene, camera, target, clear)`, and GLSL ES 1.00.

Quality presets are in `look.js`, but the level is also used as a number across the renderer: `quality===2` means High, and `plants.js` and `woodland.js` index three-element arrays with it. Adding a preset means updating those, the `index.html` select and the settings validation.

### Browser tooling contract

`capture.cjs` and `check.cjs` drive the page through its globals, including `frame`, `last`, `mode`, `g`, `view`, `selected`, `difficulty`, `settings`, `records` and `world`. The animation callback must keep the name `frame`, since the tool suppresses it by name to control time.

Settings are stored in `localStorage` under `bbs-view-1`, and best times under `bbs.best.2.<route>.<level>`.

## Project documents

- `SPEC.md` is the brief for a graphics and gameplay overhaul (sunset smog, broken flooded roads, nitrous boost, five quality presets). `references/` holds its visual reference images. Several existing tests assert behaviour it asks to change, such as the 200 km/h governor, slow steering build-up and stopping distance.
- `STANDARDS.md` is the acceptance checklist for the current build. Its paths refer to the separate DaleHaul project this was adapted from, so some named files do not exist here.
- `docs/REVIEW.md` records the visual review and frame timings. The 60 fps target at 1920×1080 on Hard was missed and accepted.
