# Browser review

Chrome 147 opened the local HTML with WebGL through ANGLE on Intel Arc Graphics (MTL), Mesa OpenGL 4.6. The game has no native renderer. All 37 HTML references resolve locally.

## Image checks

The left column shows the supplied DaleHaul reference. The right column shows Bangladesh Bus Simulator. Rows cover chase, grazing road surface, depth, sunset and cab. The source frames used Medium graphics at 1440 × 810, fixed route seeds and four seconds of scene time. The camera follows each vehicle's lane and dimensions. Matching the road edge required different lateral offsets in the grazing view. The review included full-size crops, reverse views, the market and an off-road view of the bridge.

![Reference and game at five corresponding views](review/comparison.jpg)

The short move shows frames 0, 6 and 11 at 24 Hz, starting at 67 metres and travelling at 15 m/s. The reference is above the new game. These are separate 960 × 540 motion samples. The reference move used software WebGL and is excluded from timing comparisons.

![Repeatable motion comparison](review/move.jpg)

### Five issues in order of impact

1. A palm hid the coach in the wet-route menu. The first roadside lot now leaves the camera clear throughout its sway.
2. Bare margins separated the fields from the road. Grounded blade clusters, varied rice rows, a broken gravel lip and drainage now connect them.
3. Car glazing appeared angular and too dark. Curved sections and consistent normals improved reflections and the outlines of approaching cars.
4. Repeated shopfronts looked empty. Stocked counters, rooftop details, awnings, overhead wiring and varied finishes improve the side view.
5. Regular bright bands crossed the sunset fields. Irregular irrigation channels and higher distant roughness reduce this glare.

Distant foliage uses cutouts. Thin leaves and wires can shimmer, shadow edges remain visible, and repeated shop components can be recognised. Photographic realism and invisible detail transitions at every speed are unverified.

## Timing

The fixed-size benchmark moves the camera and traffic deterministically, warms up six frames, then waits for a WebGL pixel readback on every frame. These are render costs. They exclude the live physics loop, HUD composition and vertical sync. All samples below used a 1920 × 1080 drawing buffer, Medium with MSAA, and Hard traffic for the bus. The paired runs use 64 frames at 15 m/s and 24 Hz. The faster runs use 90 frames at 55 m/s and 60 Hz, crossing a streaming boundary.

| Scene | Load s | Median / p90 ms | Mean ms | Median draws | Median triangles | JS heap MiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| DaleHaul paired | 3.36 | 10.1 / 16.5 | 11.86 | 255 | 499,319 | 104 |
| Paddy Express paired | 1.75 | 16.3 / 20.9 | 16.70 | 382.5 | 743,874 | 169 |
| Paddy Express fast | 1.91 | 17.7 / 22.7 | 18.48 | 390 | 747,768 | 159 |
| Monsoon Hills town fast | 1.75 | 19.5 / 24.5 | 19.64 | 476 | 1,703,111 | 242 |

The faster samples equate to about 54 and 51 frames per second. Geometry generation can cause occasional longer frames. The town has many more shadow-casting surfaces. Runtime adaptive scaling remains available. The original 60 fps target was missed and the user accepted the measured performance.

## Reproduction

Run from the project root with Playwright Core available to Node. Set BROWSER to a local Chromium executable if necessary. Capture output paths are arbitrary. Playing the game needs none of this tooling.

```sh
node --test tests/*.test.js
node tools/capture.cjs review-output --adapter=gl --width=1440 menu chase grazing depth cab wet dusk pylon hill check
node tools/capture.cjs motion-output --adapter=gl --width=960 --frames=12 motion
node tools/capture.cjs paired-output --adapter=gl --width=1920 --frames=64 bench
node tools/capture.cjs field-output --adapter=gl --width=1920 --frames=90 --speed=55 --hz=60 bench
node tools/capture.cjs town-output --adapter=gl --width=1920 --frames=90 --speed=55 --hz=60 --route=2 --from=225 bench
```

All 21 Node tests passed, including nine complete simulated keyboard drives. Browser checks covered a clean launch, driving, recovery, reverse, the cab and mirrors, controls, pause, finish, next route and a saved time after reload. Seven desktop restarts held at 381 geometries and 90 textures at 1366 × 768. Touch controls were checked in a 390 × 844 emulated viewport. Low and High without optional blur were checked at 1280 × 720. The final captures reported no shader or WebGL errors.
