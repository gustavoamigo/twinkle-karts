// Sparkles everywhere! Two particle engines:
//  - additive glowing points for magic sparkles and rainbow trails
//  - instanced little planes for confetti and hearts (they spin and flutter)

import * as THREE from '../vendor/three.module.min.js';
import * as art from './art.js';
import { PALETTE } from './config.js';
import { rand, pick } from './util.js';

const RAINBOW_COLORS = PALETTE.rainbow.map((c) => new THREE.Color(c));
const GOLD = new THREE.Color(0xffd93d);
const WHITE = new THREE.Color(0xffffff);
const PINK = new THREE.Color(0xff8fab);
const SKY = new THREE.Color(0x8ecbff);
// Spark colors once a drift is charged (pink-hot, like the real thing).
const CHARGED_COLORS = [PINK, GOLD, ...RAINBOW_COLORS];
const UNCHARGED_COLORS = [GOLD, WHITE];

// ---------------------------------------------------------------------------
// Glowing points (additive → fading color = fading magic)
// ---------------------------------------------------------------------------
class SparklePool {
  constructor(scene, { max, size }) {
    this.max = max;
    this.count = 0;
    this.cursor = 0;
    this.positions = new Float32Array(max * 3);
    this.colors = new Float32Array(max * 3);
    this.base = new Float32Array(max * 3);   // full-brightness color per slot
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.gravity = new Float32Array(max);
    for (let i = 0; i < max; i++) this.positions[i * 3 + 1] = -1000;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    this.geo = geo;
    const mat = new THREE.PointsMaterial({
      size, map: art.glowTexture(), vertexColors: true, transparent: true,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }

  spawn(x, y, z, vx, vy, vz, color, life, gravity = -6) {
    // Round-robin slot: the oldest sparkle gets recycled first.
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.max;
    this.count = Math.min(this.count + 1, this.max);
    const i3 = i * 3;
    this.positions[i3] = x; this.positions[i3 + 1] = y; this.positions[i3 + 2] = z;
    this.vel[i3] = vx; this.vel[i3 + 1] = vy; this.vel[i3 + 2] = vz;
    this.base[i3] = color.r; this.base[i3 + 1] = color.g; this.base[i3 + 2] = color.b;
    this.colors[i3] = color.r; this.colors[i3 + 1] = color.g; this.colors[i3 + 2] = color.b;
    this.life[i] = life; this.maxLife[i] = life; this.gravity[i] = gravity;
  }

  update(dt) {
    for (let i = 0; i < this.count; i++) {
      if (this.life[i] <= 0) continue;
      const i3 = i * 3;
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.colors[i3] = this.colors[i3 + 1] = this.colors[i3 + 2] = 0;
        this.positions[i3 + 1] = -1000;
        continue;
      }
      this.vel[i3 + 1] += this.gravity[i] * dt;
      this.positions[i3] += this.vel[i3] * dt;
      this.positions[i3 + 1] += this.vel[i3 + 1] * dt;
      this.positions[i3 + 2] += this.vel[i3 + 2] * dt;
      // Additive blending: fading toward black = fading away. Ease out.
      const f = this.life[i] / this.maxLife[i];
      const fade = f * f;
      this.colors[i3] = this.base[i3] * fade;
      this.colors[i3 + 1] = this.base[i3 + 1] * fade;
      this.colors[i3 + 2] = this.base[i3 + 2] * fade;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
  }
}

// ---------------------------------------------------------------------------
// Instanced fluttery things (confetti, hearts)
// ---------------------------------------------------------------------------
class InstancedFX {
  constructor(scene, geo, mat, max) {
    this.max = max;
    this.items = [];
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.dummy = new THREE.Object3D();
    this.color = new THREE.Color();
    for (let i = 0; i < max; i++) {
      this.dummy.position.set(0, -1000, 0);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, this.color.setHex(0xffffff));
    }
    scene.add(this.mesh);
  }

  spawn(opts) {
    this.items.push({
      x: opts.x, y: opts.y, z: opts.z,
      vx: opts.vx, vy: opts.vy, vz: opts.vz,
      rot: rand(0, Math.PI * 2), spin: rand(-6, 6),
      life: opts.life, maxLife: opts.life,
      color: opts.color, size: opts.size || 1,
      gravity: opts.gravity ?? -9,
      flutter: opts.flutter ?? 0,
    });
    if (this.items.length > this.max) this.items.shift();
  }

  update(dt, t) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const p = this.items[i];
      p.life -= dt;
      if (p.life <= 0) { this.items.splice(i, 1); continue; }
      p.vy += p.gravity * dt;
      p.x += (p.vx + Math.sin(t * 6 + p.rot * 3) * p.flutter) * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rot += p.spin * dt;
    }
    for (let i = 0; i < this.max; i++) {
      const p = this.items[i];
      if (p) {
        const fade = Math.min(1, p.life / (p.maxLife * 0.3));
        this.dummy.position.set(p.x, p.y, p.z);
        this.dummy.rotation.set(p.rot * 0.7, p.rot, p.rot * 0.4);
        this.dummy.scale.setScalar(p.size * (0.4 + fade * 0.6));
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        this.mesh.setColorAt(i, p.color);
      } else {
        this.dummy.position.set(0, -1000, 0);
        this.dummy.scale.setScalar(0.001);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
      }
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

// ---------------------------------------------------------------------------
// The public FX facade
// ---------------------------------------------------------------------------
export class FX {
  constructor(scene) {
    this.sparkles = new SparklePool(scene, { max: 500, size: 0.85 });
    this.trail = new SparklePool(scene, { max: 400, size: 1.15 });
    this.confetti = new InstancedFX(
      scene,
      new THREE.PlaneGeometry(0.42, 0.6),
      new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
      320
    );
    this.hearts = new InstancedFX(
      scene,
      new THREE.PlaneGeometry(0.8, 0.8),
      new THREE.MeshBasicMaterial({ map: art.heartTexture(), transparent: true, depthWrite: false }),
      48
    );
    this._col = new THREE.Color();
    this.t = 0;
  }

  rainbowColor() { return pick(RAINBOW_COLORS); }

  starBurst(pos) {
    for (let i = 0; i < 16; i++) {
      const a = rand(0, Math.PI * 2), sp = rand(2, 7);
      this.sparkles.spawn(
        pos.x, pos.y + 0.5, pos.z,
        Math.cos(a) * sp, rand(3, 8), Math.sin(a) * sp,
        Math.random() < 0.5 ? GOLD : WHITE, rand(0.5, 0.9), -9
      );
    }
  }

  hopPuff(pos) {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      this.sparkles.spawn(
        pos.x + Math.cos(a) * 0.8, pos.y + 0.3, pos.z + Math.sin(a) * 0.8,
        Math.cos(a) * 2.5, rand(1, 3), Math.sin(a) * 2.5,
        pick([WHITE, PINK]), rand(0.35, 0.6), -4
      );
    }
  }

  boostBurst(pos) {
    for (let i = 0; i < 26; i++) {
      const a = rand(0, Math.PI * 2), sp = rand(3, 10);
      this.sparkles.spawn(
        pos.x, pos.y + 0.8, pos.z,
        Math.cos(a) * sp, rand(2, 9), Math.sin(a) * sp,
        this.rainbowColor(), rand(0.5, 1), -7
      );
    }
  }

  boostTrail(pos, backX, backZ, dt) {
    // Called every frame while boosting: a rainbow ribbon of sparkles.
    const n = Math.min(4, Math.ceil(dt * 240));
    for (let i = 0; i < n; i++) {
      this.trail.spawn(
        pos.x + backX * rand(1.2, 2.6) + rand(-0.5, 0.5),
        pos.y + rand(0.3, 1.0),
        pos.z + backZ * rand(1.2, 2.6) + rand(-0.5, 0.5),
        backX * rand(1, 3), rand(0.5, 2), backZ * rand(1, 3),
        this.rainbowColor(), rand(0.4, 0.8), 1.5
      );
    }
  }

  bumpHearts(pos) {
    for (let i = 0; i < 5; i++) {
      this.hearts.spawn({
        x: pos.x + rand(-0.6, 0.6), y: pos.y + rand(1, 2), z: pos.z + rand(-0.6, 0.6),
        vx: rand(-1.5, 1.5), vy: rand(2.5, 4.5), vz: rand(-1.5, 1.5),
        life: rand(0.7, 1.1), color: PINK, size: rand(0.6, 1), gravity: -3, flutter: 1.2,
      });
    }
  }

  confettiBurst(pos, count = 120) {
    for (let i = 0; i < count; i++) {
      const a = rand(0, Math.PI * 2), sp = rand(2, 9);
      this.confetti.spawn({
        x: pos.x + rand(-3, 3), y: pos.y + rand(4, 9), z: pos.z + rand(-3, 3),
        vx: Math.cos(a) * sp, vy: rand(6, 14), vz: Math.sin(a) * sp,
        life: rand(1.8, 3.2), color: this.rainbowColor(),
        size: rand(0.7, 1.3), gravity: -7, flutter: 2.5,
      });
    }
  }

  hornHearts(pos) {
    for (let i = 0; i < 3; i++) {
      this.hearts.spawn({
        x: pos.x, y: pos.y + 2.4, z: pos.z,
        vx: rand(-1, 1), vy: rand(2, 3.5), vz: rand(-1, 1),
        life: rand(0.8, 1.2), color: pick([PINK, GOLD, SKY]),
        size: rand(0.5, 0.8), gravity: -2, flutter: 1,
      });
    }
  }

  // Sparks flying off the rear wheels mid-drift. Gold while charging,
  // pink-and-rainbow once the boost is ready.
  driftSparks(pos, heading, charged, dt) {
    const n = charged ? 2 : 1;
    const nx = Math.sin(heading), nz = Math.cos(heading);    // travel direction
    const rx = Math.cos(heading), rz = -Math.sin(heading);   // kart's right side
    const palette = charged ? CHARGED_COLORS : UNCHARGED_COLORS;
    for (let i = 0; i < n; i++) {
      const side = i === 0 ? 1 : -1;
      const px = pos.x + rx * side * 1.3 - nx * 1.4;
      const pz = pos.z + rz * side * 1.3 - nz * 1.4;
      this.sparkles.spawn(
        px, 0.25, pz,
        -nx * rand(2, 5) + rx * side * rand(0.5, 2.5), rand(1.5, 4),
        -nz * rand(2, 5) + rz * side * rand(0.5, 2.5),
        pick(palette), rand(0.3, 0.55), -10
      );
    }
  }

  // The little firework when a charged drift is released.
  driftBoostBurst(pos) {
    for (let i = 0; i < 14; i++) {
      const a = rand(0, Math.PI * 2), sp = rand(2, 7);
      this.sparkles.spawn(
        pos.x, pos.y + 0.6, pos.z,
        Math.cos(a) * sp, rand(3, 7), Math.sin(a) * sp,
        pick(CHARGED_COLORS), rand(0.4, 0.8), -8
      );
    }
  }

  update(dt) {
    this.t += dt;
    this.sparkles.update(dt);
    this.trail.update(dt);
    this.confetti.update(dt, this.t);
    this.hearts.update(dt, this.t);
  }
}
