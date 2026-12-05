// The racing brains: player kart physics, friendly AI, soft bumps,
// lap counting and standings.
//
// Design rules for the littlest racers:
//  - nobody can leave the road (soft candy edges)
//  - nobody can get stuck (the road gently pulls you back)
//  - the AI is speedy but fair (a gentle rubber band keeps everyone close)
//  - bumps are bonks, and bonks come with hearts

import * as THREE from '../vendor/three.module.min.js';
import * as models from './models.js';
import { CHARACTERS, RULES } from './config.js';
import { clamp, damp, lerpAngle, angleDiff, vecHeading, headingToVec, rand } from './util.js';

const _fwd = new THREE.Vector3();
const _tmp = new THREE.Vector3();

export class Racer {
  constructor(char, { isPlayer = false, skill = 1, autopilot = false } = {}) {
    this.char = char;
    this.isPlayer = isPlayer;
    this.autopilot = autopilot;   // the "grow-ups please drive" mode
    this.skill = skill;

    this.rig = models.buildKartRig(char);
    this.pos = new THREE.Vector3();
    this.heading = 0;
    this.speed = 0;

    this.trackIndex = null;
    this.s = 0;
    this.prevS = 0;
    this.lateral = 0;
    this.lap = 0;
    this.progress = 0;

    this.boostTimer = 0;
    this.boostCooldown = 0;
    this.hopTimer = 0;
    this.hopY = 0;
    this.wrongWayTime = 0;

    this.finished = false;
    this.finishTime = 0;

    // Drift state: moveHeading is the direction of travel; the nose (heading)
    // can point somewhere else — that gap is the slide.
    this.moveHeading = 0;
    this.isDrifting = false;
    this.driftTime = 0;

    this.steerVisual = 0;
    this.aiPhase = rand(0, Math.PI * 2);
    this.animT = rand(0, 100);
  }

  get maxSpeed() { return RULES.maxSpeed * (this.isPlayer && !this.autopilot ? 1 : this.skill); }

  placeOnGrid(track, row, col) {
    const s = track.length - 9 - row * 7;
    const lateral = col === 0 ? -3.4 : 3.4;
    this.pos.copy(track.pointAt(s, lateral));
    this.heading = track.angleAtS(s);
    const near = track.nearest(this.pos, null);
    this.trackIndex = near.i;
    this.s = this.prevS = near.s;
    this.lateral = near.lateral;
    this.lap = 0;
    this.progress = near.s - track.length; // start slightly behind the line
    this.speed = 0;
    this.boostTimer = this.boostCooldown = 0;
    this.hopTimer = this.hopY = 0;
    this.finished = false;
    this.isDrifting = false;
    this.driftTime = 0;
    this.moveHeading = this.heading;
    this.rig.root.position.copy(this.pos);
    this.rig.root.rotation.y = this.heading;
    this.rig.body.position.y = 0;
    this.rig.body.rotation.set(0, 0, 0);
  }

  update(dt, ctx) {
    this.animT += dt;
    this.boostCooldown = Math.max(0, this.boostCooldown - dt);
    this.boostTimer = Math.max(0, this.boostTimer - dt);

    if (this.finished) {
      // Cruise to a stop, waving paw. Nobody is left behind.
      this.isDrifting = false;
      this.speed = damp(this.speed, 0, 1.2, dt);
      this._drive(dt, 0, 0, ctx);
      return;
    }

    // Screen-relative steering: pressing right must turn right ON SCREEN.
    // The chase camera looks along the heading, and increasing it drifts toward
    // +X, which projects to the screen's LEFT — so player input is negated.
    // (The AI aims at world-space points and must NOT be negated.)
    const steer = this.isPlayer && !this.autopilot
      ? -ctx.input.steer
      : this._aiSteer(dt, ctx);

    // --- drift state machine ---------------------------------------------------
    // Steer hard at speed and the tail kicks out; ease off (or slow down) and
    // the grip comes back. A drift held long enough charges a mini boost.
    const D = RULES.drift;
    const hardSteer = Math.abs(steer) > (this.isDrifting ? D.exitSteer : D.minSteer);
    const fastEnough = Math.abs(this.speed) > D.minSpeed;
    if (hardSteer && fastEnough) {
      if (!this.isDrifting) { this.isDrifting = true; this.driftTime = 0; }
      else this.driftTime += dt;
    } else if (this.isDrifting) {
      this._endDrift(ctx);
    }

    // --- steering (a little less twisty at top speed; the nose bites deeper
    //     mid-drift, which is what makes the slide feel powerful) --------------
    const speedFactor = 0.55 + 0.45 * clamp(Math.abs(this.speed) / 12, 0, 1);
    const bite = this.isDrifting ? D.turnMultiplier : 1;
    this.heading += steer * RULES.turnRate * speedFactor * bite * dt;
    this.steerVisual = damp(this.steerVisual, steer, 10, dt);

    // --- throttle --------------------------------------------------------------
    const boosting = this.boostTimer > 0;
    const wantsGas = boosting || (this.isPlayer && !this.autopilot
      ? (ctx.input.throttle || ctx.input.autoGas)
      : true); // the AI friends are always eager
    const wantsBrake = this.isPlayer && !this.autopilot && ctx.input.brake;

    if (boosting) {
      this.speed = Math.max(this.speed, damp(this.speed, RULES.boostSpeed, 6, dt));
    } else if (wantsGas) {
      const target = this._targetSpeed(ctx);
      if (this.speed > target) {
        // Cooling down from a boost: glide back to speed, don't snap.
        this.speed = Math.max(target, this.speed - 16 * dt);
      } else {
        this.speed = Math.min(this.speed + RULES.accel * dt, target);
      }
    } else if (wantsBrake) {
      this.speed = Math.max(this.speed - RULES.brakeDecel * dt, RULES.reverseMax);
    } else {
      this.speed = this.speed > 0
        ? Math.max(0, this.speed - RULES.coastDecel * dt)
        : Math.min(0, this.speed + RULES.coastDecel * dt);
    }

    // --- hop (boing!) ------------------------------------------------------------
    if (this.isPlayer && !this.autopilot && ctx.input.pressed('hop') && this.hopTimer <= 0) {
      this.hopTimer = RULES.hopTime;
      ctx.audio.hop();
      ctx.fx.hopPuff(this.pos);
    }
    if (this.hopTimer > 0) {
      this.hopTimer -= dt;
      const f = clamp(1 - this.hopTimer / RULES.hopTime, 0, 1);
      this.hopY = Math.sin(f * Math.PI) * RULES.hopHeight;
      if (this.hopTimer <= 0) this.hopY = 0;
    }

    this._drive(dt, steer, 0, ctx);
    this._checkBoostPads(ctx);

    // Throw sparks from the rear wheels while sliding. Gold first, pink once
    // the drift is charged — that's the "let go for a boost" signal.
    if (this.isDrifting && Math.abs(this.speed) > 6) {
      ctx.fx.driftSparks(this.pos, this.moveHeading, this.driftTime >= RULES.drift.boostMinTime, dt);
    }
  }

  _endDrift(ctx) {
    this.isDrifting = false;
    if (this.driftTime >= RULES.drift.boostMinTime) {
      // Charged drift released: a little speed pop with a sparkle burst.
      this.speed = Math.min(this.speed + RULES.drift.boostSpeed, RULES.maxSpeed * 1.25);
      ctx.fx.driftBoostBurst(this.pos);
      if (this.isPlayer) ctx.audio.driftChime();
    }
    this.driftTime = 0;
  }

  // Rainbow arrow strips on the road: ZOOM!
  _checkBoostPads(ctx) {
    const { track } = ctx;
    if (this.boostCooldown > 0) return;
    for (const pad of track.boostPads) {
      let inPad = this.s >= pad.s0 && this.s <= pad.s0 + pad.len;
      if (!inPad && pad.s0 + pad.len > track.length) {
        inPad = this.s <= pad.s0 + pad.len - track.length;
      }
      if (inPad) {
        this.boostTimer = RULES.boostTime;
        this.boostCooldown = RULES.boostTime + RULES.boostCooldown;
        this.speed = Math.max(this.speed, RULES.boostSpeed * 0.9);
        ctx.fx.boostBurst(this.pos);
        if (this.isPlayer) {
          ctx.audio.whoosh();
          ctx.shake(0.5);
          if (ctx.onBoost) ctx.onBoost();
        }
        break;
      }
    }
  }

  // Move along the direction of travel, then snap back onto the road's
  // coordinate frame. The travel direction chases the nose — quickly when
  // there's grip, lazily while drifting (that lag is the slide).
  _drive(dt, steer, _unused, ctx) {
    const { track } = ctx;
    const D = RULES.drift;
    const grip = this.isDrifting ? D.gripDrift : D.gripNormal;
    this.moveHeading = lerpAngle(this.moveHeading, this.heading, 1 - Math.exp(-grip * dt));
    const slip = angleDiff(this.moveHeading, this.heading);
    if (Math.abs(slip) > D.maxSlip) {
      this.moveHeading = this.heading - Math.sign(slip) * D.maxSlip;
    }
    headingToVec(this.moveHeading, _fwd);
    this.pos.addScaledVector(_fwd, this.speed * dt);

    const near = track.nearest(this.pos, this.trackIndex);
    this.trackIndex = near.i;
    this.prevS = this.s;
    this.s = near.s;
    this.lateral = near.lateral;
    this.progress = this.lap * track.length + this.s;

    // --- soft candy edges: you can't leave the rainbow ---------------------------
    const maxLat = track.width / 2 - 1.15;
    if (Math.abs(this.lateral) > maxLat) {
      const clamped = clamp(this.lateral, -maxLat, maxLat);
      track.pointAt(this.s, clamped, _tmp);
      this.pos.copy(_tmp);
      this.lateral = clamped;
      if (Math.abs(this.speed) > 4) {
        this.speed *= Math.max(0, 1 - 2.6 * dt);
        // Gentle pull back toward the direction of the road.
        const roadAngle = Math.atan2(near.tan.x, near.tan.z);
        this.heading = lerpAngle(this.heading, roadAngle, 1 - Math.exp(-2.5 * dt));
        if (this.isPlayer && ctx.time - (this._lastBoing || -9) > 0.6) {
          this._lastBoing = ctx.time;
          ctx.audio.boing();
          ctx.shake(0.35);
        }
      }
    }

    // --- lap counting -------------------------------------------------------------
    // The grid sits just behind the start line, so the first crossing only
    // begins lap 1. Finishing 3 laps means crossing the line 4 times.
    const L = track.length;
    if (this.prevS > L * 0.85 && this.s < L * 0.15 && this.speed > 0) {
      this.lap++;
      this.progress = this.lap * L + this.s;
      ctx.onLap(this);
      if (this.lap >= RULES.laps + 1 && !this.finished) {
        this.finished = true;
        this.finishTime = ctx.time;
        ctx.onFinish(this);
      }
    } else if (this.prevS < L * 0.15 && this.s > L * 0.85 && this.speed < 0) {
      this.lap = Math.max(0, this.lap - 1); // reversing over the line
      this.progress = this.lap * L + this.s;
    }

    // --- wrong-way sniffing (based on where we're actually traveling) -----------
    headingToVec(this.moveHeading, _fwd);
    const dot = _fwd.x * near.tan.x + _fwd.z * near.tan.z;
    if (dot < -0.1 && Math.abs(this.speed) > 4) this.wrongWayTime += dt;
    else this.wrongWayTime = Math.max(0, this.wrongWayTime - dt * 2);
    if (this.isPlayer) ctx.onWrongWay(this.wrongWayTime > 1.1);

    // --- visual sync ---------------------------------------------------------------------
    this.rig.root.position.copy(this.pos);
    this.rig.root.rotation.y = this.heading;
    const speed01 = clamp(Math.abs(this.speed) / RULES.maxSpeed, 0, 1.4);
    models.animateRig(this.rig, dt, {
      speed01,
      steer: this.steerVisual,
      hopY: this.hopY,
      accelPitch: this.speed > 0.5 ? 0.4 : 0,
      t: this.animT,
    });
    if (this.boostTimer > 0) {
      ctx.fx.boostTrail(this.pos, -_fwd.x, -_fwd.z, dt);
    }
  }

  _targetSpeed(ctx) {
    if (!this.isPlayer || this.autopilot) {
      // AI: slow for corners, gentle rubber band so everybody arrives together.
      const { track } = ctx;
      const curve = track.curvatureAt(this.s + 10);
      let corner = 1.22 - curve * 0.62;
      corner = clamp(corner, 0.52, 1);
      const d = this.progress - (ctx.playerProgress ?? 0);
      const rubber = clamp(1 - d / 550, 0.87, 1.15);
      return RULES.maxSpeed * this.skill * corner * rubber;
    }
    return RULES.maxSpeed;
  }

  _aiSteer(dt, ctx) {
    const { track } = ctx;
    const lookahead = 11 + Math.abs(this.speed) * 0.42;
    const weave = Math.sin(this.s * 0.02 + this.aiPhase) * track.width * 0.18;
    const target = track.pointAt(this.s + lookahead, weave, _tmp);

    // Shy of rivals: drift around karts right in front.
    let dodge = 0;
    for (const other of ctx.others) {
      if (other === this) continue;
      const dx = other.pos.x - this.pos.x;
      const dz = other.pos.z - this.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 8 && dist > 0.01) {
        headingToVec(this.heading, _fwd);
        const ahead = (dx * _fwd.x + dz * _fwd.z) / dist;
        if (ahead > 0.4) {
          const side = dx * track.sideAtS(this.s).x + dz * track.sideAtS(this.s).z;
          dodge += side > 0 ? -0.5 : 0.5;
        }
      }
    }

    const desired = vecHeading(target.x - this.pos.x, target.z - this.pos.z) + dodge * 0.4;
    const diff = angleDiff(this.heading, desired);
    return clamp(diff * 3, -1, 1);
  }
}

// ---------------------------------------------------------------------------
// The whole race: grid, bumps, stars, standings.
// ---------------------------------------------------------------------------
export class Race {
  constructor(scene, track, { playerCharIndex = 0, autopilot = false, callbacks = {} } = {}) {
    this.scene = scene;
    this.track = track;
    this.callbacks = callbacks;
    this.time = 0;
    this.stars = 0;
    this.playerFinished = false;
    this._lastBumpSfx = -9;

    const others = CHARACTERS.filter((_, i) => i !== playerCharIndex);
    this.racers = [];

    const player = new Racer(CHARACTERS[playerCharIndex], { isPlayer: true, autopilot });
    player.rig.root.userData.racer = player;
    this.racers.push(player);
    this.player = player;

    others.forEach((char, i) => {
      const ai = new Racer(char, { isPlayer: false, skill: RULES.aiSkills[i % RULES.aiSkills.length] + rand(-0.02, 0.02) });
      this.racers.push(ai);
    });

    // 2×2 starting grid; the player starts in the back row, like a proper
    // underdog with the whole rainbow ahead of them.
    this.racers.forEach((r, i) => {
      const row = i < 2 ? 1 : 0;
      const col = i % 2;
      r.placeOnGrid(track, row, col);
      scene.add(r.rig.root);
    });
    this.player = this.racers.find((r) => r.isPlayer);
  }

  get ctx() {
    return {
      track: this.track,
      input: this._input,
      fx: this._fx,
      audio: this._audio,
      time: this.time,
      shake: (amt) => this._shake && this._shake(amt),
      onLap: (r) => this.callbacks.onLap && this.callbacks.onLap(r),
      onFinish: (r) => this.callbacks.onFinish && this.callbacks.onFinish(r),
      onWrongWay: (on) => this.callbacks.onWrongWay && this.callbacks.onWrongWay(on),
      onBoost: () => this.callbacks.onBoost && this.callbacks.onBoost(),
      playerProgress: this.player.progress,
    };
  }

  bind({ input, fx, audio, shake }) {
    this._input = input;
    this._fx = fx;
    this._audio = audio;
    this._shake = shake;
  }

  update(dt) {
    this.time += dt;
    const ctx = this.ctx;
    ctx.others = this.racers;

    for (const r of this.racers) r.update(dt, ctx);

    this._bumps();
    if (!this.playerFinished) this._stars();

    // Horn from the player.
    if (this._input && this._input.pressed('horn') && !this.player.finished) {
      this._audio.horn();
      this._fx.hornHearts(this.player.pos);
      this._audio.giggle();
    }
  }

  _bumps() {
    const R = RULES.bumpRadius;
    for (let i = 0; i < this.racers.length; i++) {
      for (let j = i + 1; j < this.racers.length; j++) {
        const a = this.racers[i], b = this.racers[j];
        const dx = b.pos.x - a.pos.x;
        const dz = b.pos.z - a.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < R && dist > 0.001) {
          const push = (R - dist) / 2;
          const nx = dx / dist, nz = dz / dist;
          a.pos.x -= nx * push; a.pos.z -= nz * push;
          b.pos.x += nx * push; b.pos.z += nz * push;
          a.speed *= 0.94; b.speed *= 0.94;
          if (this.time - this._lastBumpSfx > 0.45) {
            this._lastBumpSfx = this.time;
            this._audio.squeak();
            _tmp.set((a.pos.x + b.pos.x) / 2, 1.4, (a.pos.z + b.pos.z) / 2);
            this._fx.bumpHearts(_tmp);
            if (a.isPlayer || b.isPlayer) this._shake(0.3);
          }
        }
      }
    }
  }

  _stars() {
    const p = this.player;
    if (p.finished) return;
    const r2 = RULES.starPickupRadius ** 2;
    for (const st of this.track.stars) {
      if (st.taken) continue;
      const dx = st.mesh.position.x - p.pos.x;
      const dz = st.mesh.position.z - p.pos.z;
      if (dx * dx + dz * dz < r2) {
        st.taken = true;
        st.mesh.visible = false;
        this.stars++;
        this._audio.star();
        this._fx.starBurst(st.mesh.position);
        if (this.callbacks.onStar) this.callbacks.onStar(this.stars);
      }
    }
  }

  standings() {
    return [...this.racers].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
  }

  playerRank() {
    return this.standings().indexOf(this.player) + 1;
  }

  dispose() {
    for (const r of this.racers) {
      this.scene.remove(r.rig.root);
      r.rig.root.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) { if (m.map) m.map.dispose(); m.dispose(); }
        }
      });
    }
    this.racers = [];
  }
}
