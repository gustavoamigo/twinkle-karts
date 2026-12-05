# Twinkle Karts — Rainbow Cup 🌈🏎️

A rainbow-filled kart racing game for the web, made with love for little speed
stars aged 6 to 8. Pick your racer (a bunny, a kitten, a unicorn or a puppy),
zoom down a candy-colored rainbow road, collect sparkle stars and boing over
boost pads. Nobody loses, everybody gets a medal, and confetti is always waiting.

Play it locally:

```bash
python3 tools/serve.py 8765     # then open http://localhost:8765/
npm ci && npm run build         # dist/: the game packed into a few files, for hosting
```

|  | Keys | Touch | Pad |
| --- | --- | --- | --- |
| Go | ↑ / W (or hold 🌈) | hold the rainbow button | A / right trigger |
| Steer | ← → / A D | ◀ ▶ buttons | stick / D-pad |
| Brake / reverse | ↓ / S | 🛑 | left trigger |
| Boing hop | Space | ✨ | X / Y |
| Beep beep (horn) | H, Q or X | 📣 | B |
| Pause | P or Esc | ⏸️ button | — |
| Mute | M | 🔊 button | — |
| Start / confirm | Enter or any big button | tap anywhere | Start |

Handy URLs: `?play` skips the title, `?autopilot` lets the AI drive your kart
(a great "watch it play" mode for little siblings), `?autogas` removes the
need to hold the gas at all.

### Tests

`tools/smoke.sh` boots the game in headless Chrome (SwiftShader) with
`?autotest&laps=1`, runs a one-lap race with the AI driving, and fails on any
JavaScript error. The page title becomes a status beacon
(`SMOKE:state:frames:errors:lap:s:speed:stars`) while `?autotest` is on.

## Kind-by-design rules

- **No failing, no timers.** The race is 3 friendly laps; the AI has a gentle
  rubber band so everyone stays close and arrives together.
- **Drifting is free.** Steer hard through a corner at speed and the kart
  slides sideways throwing gold sparks — hold it, they turn pink (charged!),
  let go for a sparkly speed pop. The AI dreams in drifts too.
- **You cannot leave the rainbow.** The road edges are soft candy bumpers that
  boing you back, and the kart gently straightens itself out.
- **Wrong way? No shame.** A wiggly "turn around" hint appears, nothing else.
- **Everyone gets a medal** at the end — gold, silver, bronze or superstar.

## Tech

Three.js (vendored, MIT), plain ES modules that run as they are; the published
site is packed into one file by esbuild (`tools/build.mjs`). Every texture is
painted on a `<canvas>` at startup and every sound is synthesized with WebAudio,
so the only real asset files are the SVG icon. See `docs/tech.md` for the code
map and `docs/game-design.md` for what and why.

## Original work

All characters, art, code and sounds in this project are original, created for
this game. No Nintendo, no Mario, no licensed anything — just a very cute
unicorn and her rainbow friends.

This project bundles [Three.js](https://threejs.org) (vendored in `vendor/`),
Copyright © 2010-2024 Three.js Authors, MIT-licensed. Architecture inspired by
[lilirunswild](https://github.com/gustavoamigo/lilirunswild).

Licensed under the MIT License — see [LICENSE](LICENSE).
