# Overhaul progress

Tracks every section of [SPEC.md](SPEC.md). `[ ]` outstanding, `[~]` partial, `[x]` implemented and checked in the running game.
Update this file at the end of every stage.

## Working notes (read first after a context reset)

- Capture on this machine: `BROWSER="C:/Program Files/Google/Chrome/Application/chrome.exe" node tools/capture.cjs <scratch dir> --adapter=d3d11 --width=1440 chase dusk wet grazing`. `playwright-core` is installed in the ignored `node_modules/`.
- GPU here: Intel Iris Xe. **Baseline** before the overhaul (1920x1080, Medium, Hard, `--from=225 bench`): route 1 28.7 ms, route 2 34.3 ms, route 3 32.4 ms median.
- **`bench` timings are only valid with the GPU idle.** Use the `passes` view when it is busy, and compare builds in the same session. Results are in `docs/REVIEW.md`.
- Commit after each stage on `main`. Do not push.
- `route.sky` also selects road geometry. Never change it for lighting.
- Do not grep or open `assets/*.js` without `cut -c`; lines are megabytes long.

## Design decisions

- **WebGL 2 under Three r94** (`src/gl.js`): context shim that converts ESSL 1.00 to 3.00 and maps the WebGL 1 extensions. Gives HDR MSAA, 3D noise textures and depth resolves.
- **Frame** (`src/post.js`): HDR MSAA scene → resolve colour and depth → AO and contact shadows → volumetric fog → transparent effects → motion blur → bloom → ACES, grade → FXAA/sharpen → canvas.
- **Sky** (`src/sky.js`): ray-marched clouds rendered in tiles to a panorama and crossfaded; the lighting probe is prefiltered from it.
- **Road** (`src/damage.js`): one deterministic height and water function shared by physics, mesh and shader.

## Checklist

### 1. Objective
- [x] Original routes, coach, controls, timing, records preserved
- [x] Real rendering, material, environment and gameplay changes

### 2. Sunset sky
- [x] Orange/amber/gold/red gradients · large hazy sun · layered volumetric clouds (FBM + Worley) · several altitudes moving
- [x] Scattering through clouds, silver/gold edges · Mie and Rayleigh · HDR sun with bloom · aerial perspective · ACES

### 3. Smog and ground fog
- [x] Ray-marched, height-dependent, 3D noise, wind-driven, several layers and speeds
- [x] Anisotropic scattering, shadowed shafts, warm lit / cool shadow, clear foreground, driving visibility

### 4. Rendering pipeline
- [x] PBR, normal/roughness/AO maps, SSAO, cascades, contact shadows, HDR, emissive, selective bloom, ACES
- [x] Fresnel, rim light, planar reflections, caustics, transmission, volumetrics, AA, grading, motion blur

### 5. Road surface
- [x] Branching cracks, fracture networks, secondary cracks, aggregate, broken edges, patches, mud, stains, tyre marks
- [x] Normal, roughness, cavity AO, height, parallax occlusion, displaced geometry, wetness

### 6. Puddles
- [x] Organic lane-wide and small puddles, damp edges, planar reflections, Fresnel, animated normals, ripples
- [x] Depth colour, absorption, refraction, caustics, smooth wet/dry transitions
- [x] Splashes, droplets, spray, mist, expanding ripples, scaled by speed and depth, sunset lit

### 7. Physical road damage
- [x] Potholes, raised patches, uneven sections, broken edges, ridges, launch bumps, collision matches visuals
- [x] Bounce, pitch, roll, compression/rebound, lost tyre contact, airtime, stable

### 8. Wetlands and rivers
- [x] Rivers beside road, ponds, flooded fields, marsh, muddy banks, drains, reeds and aquatic plants, rice, tree lines into smog
- [x] Water: planar, Fresnel, multi-layer normals, waves, absorption, refraction, sediment, caustics, foam, soft edges, highlights

### 9. Environment and vegetation
- [x] Trees, banana, palms, grass, shrubs, rice, barriers, poles and cables, signs, shops, corrugated metal, walls, ditches, debris
- [x] Clustering, wind, transmission, backlight, LOD, instancing

### 10. Building materials
- [x] Concrete, brick, rusted metal, plaster, wood, glass, mud, gravel · weathering, dirt, stains, moss, peeling, rust, wetness
- [x] Anti-repetition mapping, sunset reflections, emissive shops/windows/lamps with bloom and scattering

### 11. Bus
- [x] Paint, normals, roughness, mud, scratches, metal, windows, Fresnel, AO, tyres, contact shadow, rim light, lights

### 12. Exhaust
- [x] Load-dependent diesel smoke, turbulence, expansion, wind, soft intersections, lit, heat distortion

### 13. Handling
- [x] Faster steering, more authority, speed-sensitive, throttle, braking, suspension, roll, pitch, vibration, rough-road shake, wheel travel, surface traction

### 14. Nitrous
- [x] Left Shift, acceleration, top speed, airtime, steering control, meter, configurable duration/consumption/recharge, unlimited mode
- [x] Flame: white core, blue, cyan, violet edges, turbulence, length, HDR, bloom, embers, sparks, heat haze, light on bus, road and fog
- [x] FOV, vibration, radial blur, wind and engine feedback, smooth transitions

### 15. Collisions
- [x] Sparks from contact point, white cores, trails, gravity, drag, bounce, cooling, dust, debris, smoke, local light, wet reflections
- [x] Rotational impulse, recoverable spinout, roll, instability, speed loss, camera shake, thresholds, cooldowns, pooling

### 16. Camera
- [x] Spring chase, inertia, dynamic FOV, suspension motion, shake, airtime, collision recovery, avoidance

### 17. Procedural variation
- [x] Value/gradient, Worley, FBM, domain warp, seeded, applied to every listed system

### 18. Performance
- [x] Low / Medium / High / Ultra / Cinematic, instancing, culling, LOD, pooling, half-resolution volumetrics, temporal accumulation, adaptive scale, measured timings

### 19–20. Acceptance
- [x] Full test suite, browser check, visual comparison with `references/`, docs updated, final summary with limitations

## Not met or approximated

- 60 fps at 1920×1080 is not reached on Intel Iris Xe. Medium costs about the same as the original build, and Low costs less.
- No compute or tessellation in WebGL: pooled JavaScript particles, dense road mesh and parallax mapping instead.
- The flame is not visible as an image in puddle reflections. It lights them.
- Not tested: idle-GPU timings of the new presets, discrete GPUs, touch hardware, and sound by ear.
