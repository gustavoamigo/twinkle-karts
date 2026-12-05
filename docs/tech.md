# Twinkle Karts — tech notes

## Shape of the code

Plain ES modules that run directly in the browser — no framework, no build
step required for development. `vendor/three.module.min.js` is Three.js r170
(MIT), vendored so the game works offline. For hosting, `tools/build.mjs`
(esbuild) bundles everything into `dist/`.

```
index.html          the shell: canvas, loading screen, module script
style.css           all UI styling (big buttons, rainbow text, animations)
src/
  main.js           boot, state machine (title→select→countdown→race→results),
                    camera director, game loop
  config.js         palette, the four characters, all tunable rules
  util.js           clamp/lerp/damp/angles, seeded RNG, position names
  art.js            every texture, painted on <canvas> at startup
  scene.js          renderer, sky dome, sun, lights, clouds, balloons, ground
  models.js         karts + riders built from primitives, animateRig(),
                    instanced decoration factory, star geometry
  track.js          the spline road: sampling, ribbon mesh, boost pads,
                    stars, zone-aware decoration placement, progress queries
  racers.js         kart physics, soft edges, hops, AI steering + rubber band,
                    bumps, stars, lap counting, standings
  fx.js             sparkle points (additive), confetti & hearts (instanced)
  input.js          keyboard + touch + gamepad merged into one interface
  audio.js          WebAudio synth: sfx, engine hum, 143bpm music loop
  hud.js            DOM screens, SVG portraits, touch buttons, toasts
tools/
  serve.py          zero-dependency static server for local play
  build.mjs         esbuild packing into dist/
```

## How the road works

The track is a closed `CatmullRomCurve3` through 19 hand-placed control
points, resampled into 720 evenly spaced samples. Each sample stores its
position, tangent and side vector (`up × tangent`). Everything else is a
function of `s` (meters along the lap) and `lateral` (meters across):

- the road mesh is a ribbon built from those samples (UV `v` runs along the
  lap so the rainbow texture repeats),
- `nearest(pos, hint)` projects a kart onto the centerline (search window
  around the last known index, then a segment projection for smooth `s`),
- boost pads, stars and laps are all just ranges of `s`,
- AI steering aims at `pointAt(s + lookahead, weave)`.

Karts never use a physics engine. Two headings are tracked: `heading` (where
the nose/model points, driven by steering) and `moveHeading` (the direction of
travel). `moveHeading` chases `heading` — quickly with grip, lazily while
drifting — and the gap between them (clamped to ~23°) *is* the slide. Speed
integrates along `moveHeading`, then the position snaps back into the road
frame. Off-road contact is a soft clamp (`|lateral| ≤ width/2 − 1.15`) with
speed damping and a gentle heading assist — kid-proof by construction.

## Rendering & performance

- MeshLambertMaterial everywhere (soft, crayon-like), MeshBasicMaterial for
  anything that should glow (rainbow arches, stars, boost pads, sun).
- No shadow maps: each kart carries a blob shadow disc.
- Decorations (~400 lollipops, candy canes, cupcakes, flowers, tufts) are
  `InstancedMesh` groups — a dozen draw calls total.
- Particles: one additive `Points` pool for sparkles/trails (color fades to
  black = fades out), one `InstancedMesh` each for confetti and hearts.
- Pixel ratio clamped to 1.75; fog hides the world edge.

## Audio

Everything is synthesized in `audio.js`: pentatonic chimes for stars, a
two-tone horn, noise-sweep whooshes, a sawtooth engine hum tied to speed, and
a 4-bar C-major loop (triangle melody, sine bass, noise hats) scheduled with
a 90ms lookahead interval. The AudioContext is only created after the first
user gesture, and every method is a no-op before that.

## Testing hooks

- `?autotest` — jumps straight into a race with `?autopilot`, uses a fixed
  60fps timestep (headless browsers freeze the wall clock under virtual
  time), collects errors on `window.__twinkle.errors`, frame count on
  `.frames`, state on `.state`, and turns `document.title` into a status
  beacon: `SMOKE:state:fN:eN:lapN:sN:spdN:starsN`.
- `?autotest&laps=1` — one-lap races for fast end-to-end smoke tests.
- `tools/smoke.sh` — the headless Chrome runner described above.
- `?play` — skip the title screen. `?autopilot` — AI drives the player kart.
- `?autogas` — no gas button needed at all.
