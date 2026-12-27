# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

A time-trial coach driving game: plain JavaScript, bundled Three.js **r94** running on WebGL 2. It is played by opening `index.html` directly from disk. There is no build step, package.json, linter, server or network access at runtime, and it must keep working from `file://`.

## Commands

```sh
node --test tests/*.test.js                                                  # full suite, 1 to 2 minutes
node --test tests/dynamics.test.js                                           # one file
node --test --test-name-pattern="Reverse requires" tests/dynamics.test.js    # one test
```

`tests/routes.test.js` accounts for most of the runtime: it drives all 3 routes × 3 traffic levels to the finish with `tools/driver.cjs`, which only presses W/A/S/D.

Node tests cover the simulation only. Rendering is checked with `tools/capture.cjs`, run from the project root. It needs `playwright-core` resolvable by Node (not included; `node_modules/` is ignored) and `BROWSER` set to a Chromium executable if Playwright has no browser of its own.

```sh
node tools/capture.cjs <out-dir> --adapter=gl --width=1440 menu chase grazing depth cab wet dusk check
node tools/capture.cjs <out-dir> --adapter=gl --width=1920 --frames=64 bench
```

- Each view name writes a PNG. `check` runs the UI and gameplay assertions in `tools/check.cjs`, `bench` gives frame timings, `passes` GPU time per material and pass, `motion` a frame sequence, `profile` cost by scene group. `report.json` collects results and shader/WebGL errors.
- Useful options: `--quality=0..4`, `--route=0|1|2`, `--from=<metres>`, `--speed`, `--hz`. The default adapter is software rendering, so use `--adapter=gl` for timings, or `--adapter=d3d11` on Windows (`passes` needs it).
- `bench` is only meaningful with the GPU idle. `passes` prints an idle estimate that tolerates other load, but compare builds in the same session.
- All view names are listed in the `views` object in `capture.cjs`.

`assets/*.js` (except `three.js`) are generated base64 WebP archives, up to 5 MB each. Do not open or hand-edit them. They are rebuilt by the Python scripts in `tools/`; see `assets/SOURCES.md` for commands, dependencies and licences.

## Architecture

### Script loading

Files are classic scripts sharing one global scope, loaded in the dependency order listed in `index.html`. A new file needs a `<script>` tag in the right position, and a duplicate top-level `const`/`let`/`class` name in any two files is a load-time error that Node tests will not catch.

Simulation files (`config`, `records`, `road`, `terrain`, `damage`, `traffic`, `physics`, `drive`, `step`) also run in Node. They export with `if(typeof module!=='undefined')module.exports=...` and pick `require` or the global the same way. Keep them free of DOM and Three.js. Everything from `gl.js` onwards is browser-only.

### Simulation

`game.js` owns the mode state machine, input, HUD and `frame()` loop. Each frame it calls `fixedClock` (`step.js`), which runs `tick` (`drive.js`) → `Physics.step` at a fixed 60 Hz, and then passes an interpolated copy of the state to `world.draw`.

- The run state `g` is itself the bus body. `g.traffic` holds the cars and `g.bodies` is `[g, ...traffic]`.
- Only the names in the `fields` list in `step.js` are interpolated for display. New continuously animated state belongs there, and vehicle state must also be cleared in `Physics.position()`, which start and recovery both use.
- Physics subdivides each tick so bodies move at most about 16 cm per substep. Cars with no contact pair in a tick take it in one step (`drift`). Results must not depend on render rate; a test compares 30, 60 and 120 Hz.
- Keys reach the simulation only if `game.js`'s keydown handler whitelists them.

### Coordinates and shared geometry

Units are metres and m/s. `s` is distance along the route and maps to **−Z**, `x` is +X right, so a world position is `(x, y, -s)`. Traffic drives on the left. In `world.js`, `point(s, x, y)` and `yaw(s)` convert from road-relative values.

Rendering and collision sample the same functions, and must stay that way:

- `src/damage.js` is the one deterministic source of potholes, patches, ridges and water depth. Physics, the road mesh, the paving shader and tyre spray all read it.
- `Terrain.basin/rivers/table` decide where roadside water lies. `water.js` draws it, `pasture.js` shades its banks, and sites and crops avoid it.
- `Road.centre/heading` define the centreline, `Terrain.sample` the ground, `Physics.ground` the height under the tyres.
- `Terrain.sites(index, route)` is the deterministic plan of roadside objects. Physics collides with that list and the scenery builders draw from it, so a solid roadside object must be added there.
- The road mesh cross-section in `paving.js` repeats the heights in `Physics.ground`. The paving shader hard-codes road half-width and lane width, and the contact-shadow shader in `effects.js` hard-codes the coach's length and axle positions.

`route.sky` (0, 1, 2) is more than a sky choice. It also selects the centreline curve, terrain and vegetation variants, and wet asphalt (2). Changing it to alter the lighting changes the road.

### World streaming

The world is built in 84 m chunks (`chunk()` in `world.js`), created and disposed as the bus moves. Bridge start and end distances must be multiples of 84.

- Geometry is assembled with `Batch` (`mesh.js`), grouped by surface kind. `finish(kind)` in `surfaces.js` returns the cached material for a kind.
- `copies()` in `instances.js` instances repeated models; `streetscape()` merges buildings by material.
- A chunk's matrices are computed once and `updateMatrixWorld` is then stubbed out. Anything that moves must live outside the chunk or update its own matrix.
- `merge()` in `instances.js` names fine building metalwork `fittings` below Ultra. It is left out of reflections, and out of shadows below High.
- `dispose()` frees everything in a chunk except materials with `userData.shared`. Cached or shared materials need that flag. `check.cjs` asserts that geometry and texture counts stay constant across restarts.
- `world.draw` toggles meshes by `name` (`detail`, `plume`, `wood`, `fronds`, `crown`), and the reflection pass does the same (`pool`, `plume`, `detail`, `forest`).

### Rendering

`src/gl.js` wraps a WebGL 2 context so r94 can use it: it answers to the WebGL 1 extension names, upgrades texture formats and translates every shader from GLSL ES 1.00 to 3.00. Write shaders in the 1.00 style (`varying`, `texture2D`, `gl_FragColor`). `texture(noise3,p)` reads the shared 64³ noise volume, which is bound permanently to texture unit 15.

`src/post.js` owns the frame: HDR multisampled scene → resolve → ambient occlusion and contact shadows → half-resolution volumetric fog with temporal reprojection → compose → motion blur → particle scene → bloom → ACES and grading → FXAA and sharpening → canvas. Materials write linear scene light. Tone mapping happens once, in the grade pass.

Lighting is custom GLSL injected into Three's standard materials by string replacement in `onBeforeCompile`: `ibl` (`surfaces.js`) → `shadeWorld` (`effects.js`) → `pavingShader` / `pastureShader` / the coach shader in `vehicle.js`. A replacement whose anchor text is missing fails silently, and all the chunks share one `main` scope, so local names can collide.

- r94 caches programs by material defines and callback source, not by closure values. Shader variants must be selected through `defines`. `Material.clone()` drops custom defines, so set them again.
- r94 keys light state by scene and camera id. Secondary passes must use `viewAs(camera,main)` (`effects.js`), otherwise every material is initialised again each frame. For the same reason, change `scene.fog` in place and never replace the object.
- `world.prepare` compiles all opening shaders in parallel before the first frame (`precompile` in `gl.js`). It finds materials through the scene, the particle scene and the `screens` list that `screenMaterial` fills. A material outside those compiles serially on first use, about a second each for the large ones.
- Shared uniforms live in `atmosphere` (`effects.js`): fog, wetness, sun, street lamps, flame and spark lights, and quality level. `capture` is 1 during reflection, cube probe and mirror passes, and shaders skip expensive detail there.
- Kinds `brick`, `sheet`, `plaster`, `concrete`, `timber`, `stone` and `iron` age in world space (`WEATHERED`, `AGED_*`). Moving objects must not use them, or the stains slide over the surface. Vehicles use `metal` and `paint`.
- The sky is ray-marched into a panorama a few rows per frame and crossfaded (`sky.js`). The lighting probe is filtered from it.
- The far shadow cascade is redrawn every `farShadow` frames, and at once after a jump.
- Particles (`particles.js`) are pooled and drawn in a separate scene after motion blur. They must stay `DoubleSide`.
- Use r94 APIs: `addAttribute`, `InstancedBufferGeometry`, `renderer.render(scene, camera, target, clear)`.

The five quality presets are in `look.js`, but the level is also used as a number across the renderer: shaders test `level`, and several files compare `settings.quality`. Search for both before adding or reordering presets, and update the `index.html` select.

### Browser tooling contract

`capture.cjs` and `check.cjs` drive the page through its globals, including `frame`, `last`, `mode`, `g`, `view`, `selected`, `difficulty`, `settings`, `records` and `world`. The animation callback must keep the name `frame`, since the tool suppresses it by name to control time.

Settings are stored in `localStorage` under `bbs-view-1`, and best times under `bbs.best.2.<route>.<level>`.

## Project documents

- `SPEC.md` is the brief for the graphics and gameplay overhaul (sunset smog, broken flooded roads, nitrous boost, five quality presets). `references/` holds its visual reference images. `PROGRESS.md` maps each section to its implementation and lists known limitations.
- `STANDARDS.md` is the acceptance checklist for the current build. Its paths refer to the separate DaleHaul project this was adapted from, so some named files do not exist here.
- `docs/REVIEW.md` records the visual review and frame timings. It states which figures were taken on a busy GPU.
