// Twinkle Karts — main module.
//
// States:  title → select → countdown → race → results
//                              ↘ paused ↙
//
// The camera is the director: it orbits the party at the title, poses the
// chosen racer on the select screen, chases the player during the race and
// does a victory lap around the champion at the end.

import * as THREE from '../vendor/three.module.min.js';
import { createWorld } from './scene.js';
import { buildTrack } from './track.js';
import { FX } from './fx.js';
import { Input } from './input.js';
import { AudioEngine } from './audio.js';
import { HUD } from './hud.js';
import { Race } from './racers.js';
import { buildKartRig, animateRig } from './models.js';
import { CHARACTERS, RULES } from './config.js';
import { clamp, damp, rand } from './util.js';

const params = new URLSearchParams(location.search);
const AUTOTEST = params.has('autotest');

// Test hook: ?autotest&laps=1 runs a one-lap race (handy for smoke tests).
if (AUTOTEST) {
  const laps = parseInt(params.get('laps') || '', 10);
  if (laps > 0 && laps <= 99) RULES.laps = laps;
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
const canvas = document.getElementById('game');
let world;
try {
  world = createWorld(canvas);
} catch (err) {
  document.body.innerHTML = `<div style="color:#fff;font-family:sans-serif;padding:2rem;text-align:center">
    <h1>🌈 Oh no!</h1><p>This game needs WebGL, which this browser couldn't start.</p>
    <p>${err.message}</p></div>`;
  throw err;
}

const { renderer, scene, camera, tick: worldTick } = world;
const track = buildTrack(scene);
const fx = new FX(scene);
const input = new Input();
input.attach();
input.autoGasEnabled = params.has('autogas') || AUTOTEST;
const audio = new AudioEngine();

// ---------------------------------------------------------------------------
// Game state
// ---------------------------------------------------------------------------
let state = 'title';
let race = null;
let selectedChar = 0;
let cameraMode = 'orbit';
let shakeAmt = 0;
let elapsed = 0;
let lastZone = null;
let resultsTimer = 0;
let countdown = null;      // { t, step }
let firstChaseFrame = true;
let lastRankShown = 0;
let lastLapShown = 0;

const clock = new THREE.Clock();
const camLook = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _desired = new THREE.Vector3();

// ---------------------------------------------------------------------------
// Title & select-screen rigs (parked in a row beside the start line)
// ---------------------------------------------------------------------------
const showcaseRigs = CHARACTERS.map((char, i) => {
  const rig = buildKartRig(char);
  const p = track.pointAt(10 + i * 6.5, 11.5);
  rig.root.position.copy(p);
  rig.root.rotation.y = track.angleAtS(10 + i * 6.5) + Math.PI * 0.75;
  scene.add(rig.root);
  return rig;
});

function setShowcaseVisible(on) {
  for (const rig of showcaseRigs) rig.root.visible = on;
}

// ---------------------------------------------------------------------------
// HUD wiring
// ---------------------------------------------------------------------------
const hud = new HUD({
  onPlay: () => { unlockAudio(); goSelect(); },
  onCharPreview: (i) => { selectedChar = i; },
  onStart: (i) => { unlockAudio(); startRace(i); },
  onBack: () => { state = 'title'; cameraMode = 'orbit'; hud.showTitle(); },
  onRaceAgain: () => startRace(selectedChar),
  onChangeRacer: () => { disposeRace(); goSelect(); },
  onResume: () => resumeRace(),
  onRestart: () => { hud.showPause(false); startRace(selectedChar); },
  onQuit: () => { disposeRace(); state = 'title'; cameraMode = 'orbit'; hud.showTitle(); },
  onPauseButton: () => togglePause(),
  onMute: () => audio.toggleMute(),
  onHornButton: () => hornBlast(),
  onTouch: (name, on) => input.setTouch(name, on),
});

function goSelect() {
  state = 'select';
  cameraMode = 'showcase';
  hud.showSelect();
}

function hornBlast() {
  audio.horn();
  audio.giggle();
  const pos = race ? race.player.pos : showcaseRigs[selectedChar].root.position;
  fx.hornHearts(pos);
}

// ---------------------------------------------------------------------------
// Race lifecycle
// ---------------------------------------------------------------------------
function disposeRace() {
  if (race) { race.dispose(); race = null; }
  audio.engineStop();
  hud.setWrongWay(false);
  lastZone = null;
  setShowcaseVisible(true); // the showroom crew is back for the next race
}

function startRace(charIndex) {
  disposeRace();
  selectedChar = charIndex;
  hud.selectChar(charIndex);
  setShowcaseVisible(false);

  race = new Race(scene, track, {
    playerCharIndex: charIndex,
    autopilot: params.has('autopilot') || AUTOTEST,
    callbacks: {
      onLap: (r) => {
        if (!r.isPlayer) return;
        track.respawnStars();
        if (r.lap === 1) return; // first crossing: we're just getting started
        if (RULES.laps >= 2 && r.lap === RULES.laps) {
          hud.toast('Final lap! 🌈✨');
        } else {
          hud.toast(`Lap ${r.lap} of ${RULES.laps}! 💨`);
        }
        audio.lap();
      },
      onStar: (n) => hud.setStars(n),
      onBoost: () => hud.toast('ZOOM! 🌈💨', 900),
      onWrongWay: (on) => hud.setWrongWay(on),
      onFinish: (r) => { if (r.isPlayer) endRace(); },
    },
  });
  race.bind({ input, fx, audio, shake: (a) => { shakeAmt = Math.max(shakeAmt, a); } });

  state = 'countdown';
  countdown = { t: 0, step: -1 };
  cameraMode = 'chase';
  firstChaseFrame = true;
  lastRankShown = 0;
  lastLapShown = 0;
  hud.showRace();
  hud.setStars(0);
  hud.setLap(0, RULES.laps);
  hud.setRank(4);
  hud.setWrongWay(false);

  audio.engineStart();
}

function endRace() {
  state = 'results';
  const rank = race.playerRank();
  audio.engineStop();
  audio.fanfare();
  const p = race.player;
  fx.confettiBurst(p.pos, rank === 1 ? 220 : 130);
  resultsTimer = 0;
  cameraMode = 'results';
  hud.showResults({
    rank,
    stars: race.stars,
    standings: race.standings(),
    playerChar: CHARACTERS[selectedChar],
    isChampion: rank === 1,
  });
}

function togglePause() {
  if (state === 'race') {
    state = 'paused';
    hud.showPause(true);
    if (audio.ctx) audio.ctx.suspend();
  } else if (state === 'paused') {
    resumeRace();
  }
}

function resumeRace() {
  if (state !== 'paused') return;
  if (audio.ctx) audio.ctx.resume();
  hud.showPause(false);
  state = 'race';
}

function unlockAudio() {
  audio.init();
  if (audio.ready) audio.startMusic();
}

// Unlock on the very first gesture anywhere (browsers require it).
window.addEventListener('pointerdown', unlockAudio, { once: true });
window.addEventListener('keydown', unlockAudio, { once: true });

document.addEventListener('visibilitychange', () => {
  if (document.hidden && state === 'race') togglePause();
});

// ---------------------------------------------------------------------------
// Camera direction
// ---------------------------------------------------------------------------
function updateCamera(dt) {
  shakeAmt = damp(shakeAmt, 0, 5, dt);
  const shakeX = (Math.random() - 0.5) * shakeAmt;
  const shakeY = (Math.random() - 0.5) * shakeAmt;

  if (cameraMode === 'orbit') {
    // Slow party orbit around the start arch.
    const a = elapsed * 0.09;
    const c = track.startPos;
    camera.position.set(c.x + Math.cos(a) * 42, 15 + Math.sin(elapsed * 0.3) * 2, c.z + Math.sin(a) * 42);
    camLook.set(c.x, 5, c.z);
    camera.lookAt(camLook);
    setFov(58, dt);
  } else if (cameraMode === 'showcase') {
    const rig = showcaseRigs[selectedChar];
    const p = rig.root.position;
    const a = elapsed * 0.4;
    camera.position.set(p.x + Math.cos(a) * 7.2, 3.1, p.z + Math.sin(a) * 7.2);
    camLook.set(p.x, 1.7, p.z);
    camera.lookAt(camLook);
    setFov(50, dt);
  } else if (cameraMode === 'chase' && race) {
    const p = race.player;
    _fwd.set(Math.sin(p.heading), 0, Math.cos(p.heading));
    const speed01 = clamp(Math.abs(p.speed) / RULES.maxSpeed, 0, 1.3);
    const back = 10.2 + speed01 * 2.4;   // sits back a little more at speed
    _desired.set(
      p.pos.x - _fwd.x * back + shakeX,
      p.pos.y + 4.9 + p.hopY * 0.35 + shakeY,
      p.pos.z - _fwd.z * back
    );
    if (firstChaseFrame) {
      camera.position.copy(_desired);
      firstChaseFrame = false;
    } else {
      camera.position.x = damp(camera.position.x, _desired.x, 5.5, dt);
      camera.position.y = damp(camera.position.y, _desired.y, 7, dt);
      camera.position.z = damp(camera.position.z, _desired.z, 5.5, dt);
    }
    camLook.set(p.pos.x + _fwd.x * 6, p.pos.y + 1.5, p.pos.z + _fwd.z * 6);
    camera.lookAt(camLook);
    setFov(60 + speed01 * 9 + (p.boostTimer > 0 ? 6 : 0), dt);
  } else if (cameraMode === 'results' && race) {
    const p = race.player;
    const a = elapsed * 0.35;
    camera.position.set(p.pos.x + Math.cos(a) * 13, 6.5, p.pos.z + Math.sin(a) * 13);
    camLook.set(p.pos.x, 1.8, p.pos.z);
    camera.lookAt(camLook);
    setFov(55, dt);
  }
}

let _fov = 60;
function setFov(target, dt) {
  _fov = damp(_fov, target, 4, dt);
  if (Math.abs(camera.fov - _fov) > 0.01) {
    camera.fov = _fov;
    camera.updateProjectionMatrix();
  }
}

// ---------------------------------------------------------------------------
// Main loop
// ---------------------------------------------------------------------------
let frames = 0;
const errors = [];
window.addEventListener('error', (e) => errors.push(String(e.message)));

function frame() {
  requestAnimationFrame(frame);
  // In autotest mode, use a fixed timestep: headless browsers freeze the
  // wall clock under virtual time, and we want the race to actually advance.
  const dt = AUTOTEST ? 1 / 60 : Math.min(clock.getDelta(), 0.05);
  elapsed += dt;
  frames++;

  // Headless smoke-test beacon: the page title becomes a status line.
  if (AUTOTEST && frames % 60 === 0) {
    const p = race && race.player;
    document.title = `SMOKE:${state}:f${frames}:e${errors.length}` +
      `:lap${p ? p.lap : -1}:s${p ? Math.round(p.s) : -1}` +
      `:spd${p ? p.speed.toFixed(1) : -1}:stars${race ? race.stars : -1}`;
  }

  // Global one-shot keys.
  if (input.pressed('mute')) hud.setMuted(audio.toggleMute());
  if (input.pressed('pause')) {
    if (state === 'race' || state === 'paused') togglePause();
  }
  if (input.pressed('confirm')) {
    if (state === 'title') { unlockAudio(); goSelect(); }
    else if (state === 'select') startRace(selectedChar);
    else if (state === 'results') startRace(selectedChar);
    else if (state === 'paused') resumeRace();
  }

  worldTick(dt);
  track.update(dt);

  if (state === 'title' || state === 'select') {
    // Idle showroom: everyone bounces gently, waiting for the race to start.
    showcaseRigs.forEach((rig, i) => {
      animateRig(rig, dt, { speed01: 0.06, steer: 0, hopY: Math.abs(Math.sin(elapsed * 2 + i)) * 0.12, t: elapsed + i * 7 });
    });
  } else if (state === 'countdown' && race) {
    countdown.t += dt;
    const step = Math.floor(countdown.t);
    if (step !== countdown.step && step < 3) {
      countdown.step = step;
      hud.showCountdown(String(3 - step));
      audio.countdownTick();
    }
    if (countdown.t >= 3) {
      state = 'race';
      hud.showCountdown('GO! 🌈');
      audio.go();
      setTimeout(() => hud.hideCountdown(), 700);
      countdown = null;
    }
    // Rev those little engines while waiting.
    race.player.rig && audio.engineSet(0.08 + Math.abs(Math.sin(elapsed * 9)) * 0.1);
    for (const r of race.racers) {
      animateRig(r.rig, dt, { speed01: 0, steer: 0, hopY: 0, t: r.animT += dt });
    }
  } else if (state === 'race' && race) {
    race.update(dt);
    const p = race.player;
    audio.engineSet(clamp(Math.abs(p.speed) / RULES.maxSpeed, 0, 1.3) * (p.boostTimer > 0 ? 1.25 : 1));

    // Zone welcome toasts.
    const zone = track.zoneAtS(p.s);
    if (!lastZone || lastZone.name !== zone.name) {
      lastZone = zone;
      if (race.time > 1) hud.toast(`${zone.emoji} ${zone.name}!`, 1100);
    }

    // Live standings & lap pill (only touch the DOM when they change).
    const rank = race.playerRank();
    if (rank !== lastRankShown) { lastRankShown = rank; hud.setRank(rank); }
    const lapShown = Math.min(Math.max(p.lap, 1), RULES.laps);
    if (lapShown !== lastLapShown) { lastLapShown = lapShown; hud.setLap(p.lap, RULES.laps); }
  } else if (state === 'results' && race) {
    race.update(dt);  // the world keeps sparkling behind the medal ceremony
    resultsTimer += dt;
    if (resultsTimer > 1.4) {
      resultsTimer = 0;
      fx.confettiBurst(race.player.pos, 40);
    }
    // The player does happy hops.
    const p = race.player;
    p.rig.body.position.y = Math.abs(Math.sin(elapsed * 5)) * 0.8;
    if (Math.random() < dt * 2) fx.hornHearts(p.pos);
  } else if (state === 'paused') {
    // Frozen mid-race, sparkle trails still fade politely.
  }

  fx.update(dt);
  updateCamera(dt);
  renderer.render(scene, camera);
  input.endFrame();
}

// ---------------------------------------------------------------------------
// Go!
// ---------------------------------------------------------------------------
hud.showTitle();
hud.setMuted(audio.muted);
if (params.has('play')) goSelect();   // skip the title (handy for testing)
if (AUTOTEST) {
  // Headless smoke test: jump straight into an AI-driven race.
  state = 'select';
  setTimeout(() => startRace(0), 150);
}
setShowcaseVisible(true);
clock.getDelta(); // swallow the time since page load
frame();

const loading = document.getElementById('loading');
if (loading) loading.remove();

// Tiny hooks for automated tests.
window.__twinkle = {
  get state() { return state; },
  get frames() { return frames; },
  get errors() { return errors; },
  get race() { return race; },
};
