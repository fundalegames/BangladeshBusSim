# Browser review

Checked on 27 December 2026 in headless Chrome 159 on Windows 11, through ANGLE Direct3D 11 on Intel Iris Xe Graphics. This replaces the review of the build before the overhaul, which is in the Git history.

## Against the references

The left column shows the images in `references/`. The right column shows the game on High at 1440 × 810.

![Reference images and the game](review/comparison.jpg)

- **Industry in smog**: stacks, smoke and layered amber haze are present. The game has pairs of brick kilns beside a road, not a refinery skyline.
- **Broken road**: cracks, lifted slabs and puddles carry the low sun. The cracks are shallower than in the photograph, because the physics uses the same surface and must stay drivable.
- **Wetland**: palms, flooded fields and reeds reflect the sky. The haze is thicker and warmer than in the photograph.
- **Nitrous**: a white core with blue, cyan and violet edges, sparks and blue light on the bus, road and smoke. The flame reads paler against a bright sunset than on a night track.

Other views on routes 1, 2 and 3:

![Chase, town, cab, nitrous, splash and collision](review/views.jpg)

## Timing

Another program was using about two thirds of the GPU throughout, so ordinary frame times were not usable. The figures below are GPU milliseconds per frame at 1920 × 1080 on Hard. They add up timer queries per material, keeping a low percentile over 24 frames, which estimates the cost on an idle GPU. The script for the original build used a slightly simpler sum. Treat differences of a few milliseconds as noise.

| Build | Route 1 | Route 2 | Route 3 |
| --- | ---: | ---: | ---: |
| Before the overhaul, Medium | 29 | 33 | 31 |
| Low | 17 | 17 | 21 |
| Medium (default) | 31 | 29 | 36 |
| High | 51 | 61 | 60 |
| Ultra | 63 | 71 | 74 |
| Cinematic | 112 | 180 | 156 |

- With the GPU idle, the original build took 28.7, 34.3 and 32.4 ms, so the estimate is close for that build. The new presets have not been timed on an idle GPU.
- **60 fps is not reached on this integrated GPU at full HD at any preset.** Low is the closest. High and above are meant for discrete graphics cards, and none was available to test.
- In a run, internal resolution falls to as little as 62% of the preset when frames stay above 25 ms. The table does not include this.
- Physics takes about 1.9 ms per tick in Node with 68 cars, against 2.5 ms before.
- Launch with an empty shader cache takes about 14 s, against 11 s before. Shaders compile in parallel. Without that it took 27 to 37 s.

## Known limitations

- WebGL has no compute shaders or hardware tessellation. Particles are simulated in JavaScript with fixed budgets, and road relief comes from a dense mesh plus parallax mapping.
- Planar reflections cover the road and water level only. Glass and paint use a cube probe and the sky.
- The nitrous flame lights wet surfaces but does not appear as an image in puddle reflections.
- Fog is marched at half resolution and reprojected, so thin wires and leaves can show slight halos or shimmer, mostly on Low and Medium.
- Changing route or preset compiles any shaders not used yet and can pause for a moment.
- Sound is synthesised and has only been checked for correct state, not judged by ear.
- Touch controls include a Boost button, but no physical phone or tablet was tested.

## Checks

All 28 Node tests pass, including nine complete simulated drives. The browser check covers launch, driving, nitrous, recovery, reverse, the cab and mirrors, all five presets, sandbox runs, pause, finish and saved times. Seven restarts held at 454 geometries and 122 textures, with no WebGL or shader errors.

## Reproduction

Run from the project root with Playwright Core available to Node. Set `BROWSER` to a Chromium executable if necessary. Playing the game needs none of this.

```sh
node --test tests/*.test.js
node tools/capture.cjs out --adapter=d3d11 --width=1440 --quality=2 menu chase grazing cab wet dusk check
node tools/capture.cjs out --adapter=d3d11 --width=1920 --quality=1 --route=0 --from=225 --frames=24 passes
node tools/capture.cjs out --adapter=d3d11 --width=1920 --frames=64 bench
```
