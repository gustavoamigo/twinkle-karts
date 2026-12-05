# Twinkle Karts — game design

## The promise

A kart racing game a 6-year-old can play alone, in 30 seconds, without
losing anything she loves. Racing games are usually about winning; this one
is about the *joy of moving fast through a beautiful place*, together with
friendly animal friends.

## The loop

1. **Title** — the whole party is parked under the rainbow arch, idly bouncing.
   One huge button: *Let's Race!*
2. **Choose your racer** — four friends, four karts, each a different color of
   the rainbow. The chosen one gets a close-up pose on the spot.
3. **Countdown** — 3… 2… 1… GO! with beeps and a chord.
4. **The race** — 3 laps of one winding rainbow road through four candy zones
   (Lollipop Woods, Candy Cane Corner, Cupcake Meadows, Unicorn Bridge).
   Sparkle stars to collect, rainbow arrow pads that say ZOOM, and three AI
   friends who race politely.
5. **Medal ceremony** — confetti, fanfare, everyone ranked with a medal
   (🥇🥈🥉🌟), the star count, and two buttons: *Race Again* or *New Racer*.

## The racers

| Racer | Species | Kart | Personality in AI |
| --- | --- | --- | --- |
| Poppy 🐰 | bunny | Bubblegum Buggy | quick but tidy |
| Mimi 🐱 | kitten | Peachy Cruiser | the corner carver |
| Sprinkle 🦄 | unicorn | Twinkle Spinner | dreamy, weaves a little |
| Coco 🐶 | puppy | Minty Swirl | eager, sometimes bumps you (with hearts) |

When the player picks one, the other three drive the AI. Each AI has a skill
between 0.86 and 0.96 of top speed plus a gentle rubber band: if an AI gets
more than ~500m ahead of the player it eases off; if it falls far behind it
perks up. The result is a race that stays close and exciting without ever
feeling mean or rigged.

## Controls & affordances

- **Hold-to-go**: the gas can be held (🌈 button / ↑). `?autogas` removes it.
- **Drifting** (no button needed!): steer hard (> 55%) while above ~13 u/s and
  the tail kicks out. The model keeps pointing along the *heading* while the
  kart travels along a *move-heading* that chases it with weak grip — the gap
  between them (max ~23°) is the visible slide. Mid-drift the nose gets a
  1.28× turn multiplier so drifting feels powerful, not punishing. Sparks fly
  from the rear wheels: gold while charging, pink + rainbow once the drift has
  been held ≥ 0.65 s. Releasing a charged drift adds +8 speed (capped at
  1.25× max) with a chime and a burst. The AI uses the same physics, so the
  friends drift and boost too. All drift tuning lives in `RULES.drift`.
- **One action button that is pure joy**: ✨/Space makes the kart boing-hop
  with a puff of sparkles. It has no gameplay requirement attached — it just
  feels good, which is the point at this age.
- **The horn** (📣/H) beeps and floats hearts. Purely social. Nothing else.
- **Wrong-way helper**: a wiggly pill appears; the game never penalizes.
- **Soft edges**: leaving the road is impossible — candy bumpers boing the
  kart back and straighten the heading. No getting stuck, no respawns, no
  lost children.

## Feedback & juice

Every action has a sparkle: stars chime a random pentatonic note and burst;
boost pads whoosh, shake the camera and leave a rainbow trail; bumps squeak
and emit hearts; laps flash a pill; zone entries announce themselves
("🍭 Lollipop Woods!"); the countdown pops; the results screen rains confetti
and the champion hops in a loop.

All sounds are synthesized (WebAudio), including a bouncy 143bpm C-major
circus loop. All art is procedural (canvas textures + primitive geometry).

## What we deliberately left out

- No lives, no game overs, no time limits, no locks.
- No punishment for last place — the 4th medal is a shining 🌟.
- No ads, no accounts, no data collection. The only stored thing is the mute
  preference (localStorage).
- No combat items. Bumping is a bonk, never a spin-out.
