# Bangladesh Bus Simulator

Open [index.html](index.html) directly in a WebGL-enabled browser. The game is silent and runs offline. There is no installation, build step or server.

![Rongdhara coach on the Payra crossing](docs/review/payra.jpg)

Select a route and traffic level, then start a run. The first throttle input starts the clock. Keep left, watch the oncoming lanes and get the nose of the coach under the finish arch. Braking early matters, especially after the long bridge. Impacts cost momentum. The fastest time including penalties is saved separately for each route and traffic level. Private browsing or disabled storage can limit records to this session.

| Route | Distance | Conditions |
| --- | ---: | --- |
| Faridpur → Bhanga | 3.780 km | Rice fields, daylight and market roads |
| Barishal → Patuakhali | 4.788 km | Sunset, cable-stayed span and river traffic |
| Chattogram → Kaptai | 5.796 km | Wet asphalt, hillside cuts and tighter bends |

These are fictional, condensed courses. The coach, operator and vehicle registrations are fictional.

| Controls | Action |
| --- | --- |
| W / S, A / D or arrows | Accelerate, brake and steer |
| Space, R | Handbrake, select drive or reverse while stopped |
| Q / F, L | Signal left or right, headlights |
| C, drag, M, H | Change view, look around the cab, capture pointer, centre view |
| X, T | Recover on road with eight seconds added, restart |
| P or Esc | Pause and resume |

On touch devices hold **Go** and steer with the arrows. Use the camera and pause buttons for views and preferences. Start with Medium graphics. Low reduces secondary passes, and High can enable velocity blur.

## Development

The classic scripts are registered in dependency order in `index.html`. Tune vehicles per kilometre per lane in `src/config.js` and the 200 km/h governor in `src/physics.js`. The route data and centreline functions are in `src/drive.js` and `src/road.js`.

Run `node --test tests/*.test.js` from this directory. The suite includes complete drives with simulated keyboard inputs on every course and difficulty. The optional browser checks use Playwright Core with a local Chromium browser.

See the [acceptance checklist](STANDARDS.md), [visual and timing review](docs/REVIEW.md) and [asset credits](assets/SOURCES.md).
