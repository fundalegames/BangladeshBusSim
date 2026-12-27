# Bangladesh Bus Simulator

Open [index.html](index.html) directly in a browser with WebGL 2. The game runs offline. There is no installation, build step or server.

![Rongdhara coach on the Payra crossing](docs/review/payra.jpg)

Select a route and traffic level, then start a run. The first throttle input starts the clock. Keep left, watch the oncoming lanes and get the nose of the coach under the finish arch. Braking early matters, especially after the long bridge. Impacts cost momentum. The fastest time including penalties is saved separately for each route and traffic level. Private browsing or disabled storage can limit records to this session.

| Route | Distance | Conditions |
| --- | ---: | --- |
| Faridpur → Bhanga | 3.780 km | Amber haze, brick kilns, flooded paddies and market roads |
| Barishal → Patuakhali | 4.788 km | River dusk, cable-stayed span and roadside channels |
| Chattogram → Kaptai | 5.796 km | Wet hills, deep puddles, hillside cuts and tighter bends |

These are fictional, condensed courses. The coach, operator and vehicle registrations are fictional.

| Controls | Action |
| --- | --- |
| W / S, A / D or arrows | Accelerate, brake and steer |
| Left Shift | Nitrous boost while held |
| Space, R | Handbrake, select drive or reverse while stopped |
| Q / F, L | Signal left or right, headlights |
| C, drag, M, H | Change view, look around the cab, capture pointer, centre view |
| X, T | Recover on road with eight seconds added, restart |
| P or Esc | Pause and resume |

On touch devices hold **Go**, steer with the arrows and hold **Boost** for nitrous.

A full nitrous tank lasts 4.6 seconds and refills in 12. The coach is governed to 200 km/h without it. Broken slabs, potholes and raised patches are solid: they shake the suspension, and at speed the ridges launch the coach. Standing water slows it and throws spray.

## Settings

Open them from the menu or the pause screen.

- **Quality**: Low, Medium (default), High, Ultra or Cinematic. The scene, lighting and weather are the same at every level. The steps change internal resolution, antialiasing, shadow and reflection sizes, fog samples, foliage density and particle budgets. Internal resolution also drops automatically when frames run long.
- **Mirrors**: resolution and refresh rate of the cab mirrors.
- **Camera motion**, **Motion blur**, **Sound**, field of view and look sensitivity.
- **Unlimited nitrous**: a sandbox. Runs that use it are not recorded.

## Development

The classic scripts are registered in dependency order in `index.html`. Tune vehicles per kilometre per lane and the nitrous tank in `src/config.js`, the quality presets in `src/look.js` and the 200 km/h governor in `src/physics.js`. The route data and centreline functions are in `src/drive.js` and `src/road.js`.

Run `node --test tests/*.test.js` from this directory. The suite includes complete drives with simulated keyboard inputs on every course and difficulty. The optional browser checks use Playwright Core with a local Chromium browser.

See the [acceptance checklist](STANDARDS.md), [visual and timing review](docs/REVIEW.md) and [asset credits](assets/SOURCES.md).
