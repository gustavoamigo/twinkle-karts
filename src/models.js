// Every 3D thing in the game is built from primitives — chubby karts,
// squishy animal racers, lollipops and stars. All procedural, all cute.
//
// A "rig" is a kart + rider, with the wiggly parts handed back so the
// animation code can bounce ears, spin wheels and wag tails.

import * as THREE from '../vendor/three.module.min.js';
import * as art from './art.js';
import { PALETTE } from './config.js';
import { TAU } from './util.js';

const _m4 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();
const _color = new THREE.Color();

// ---------------------------------------------------------------------------
// Karts & riders
// ---------------------------------------------------------------------------

export function buildKartRig(char) {
  const root = new THREE.Group();          // world position + heading live here
  const body = new THREE.Group();          // hop / roll / pitch live here
  root.add(body);

  const kartMat = art.candy(char.kart);
  const accentMat = art.candy(char.kartAccent);
  const wheelMat = art.candy(char.wheel);
  const furMat = art.candy(char.fur);
  const furLightMat = art.candy(char.furLight);
  const furDarkMat = art.candy(char.furDark);

  // --- chassis ----------------------------------------------------------------
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.55, 3.6), kartMat);
  chassis.position.y = 0.62;
  body.add(chassis);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.42, 0.9), kartMat);
  nose.position.set(0, 0.62, 2.0);
  body.add(nose);

  for (const sx of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 2.4), accentMat);
    pod.position.set(sx * 1.3, 0.6, -0.1);
    body.add(pod);
  }

  const bumper = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 2.2, 10), accentMat);
  bumper.rotation.z = Math.PI / 2;
  bumper.position.set(0, 0.5, 2.42);
  body.add(bumper);

  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.0, 0.3), art.candy(char.suit));
  seat.position.set(0, 1.15, -1.15);
  body.add(seat);

  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 0.6), accentMat);
  spoiler.position.set(0, 1.42, -1.8);
  body.add(spoiler);
  for (const sx of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.12), accentMat);
    strut.position.set(sx * 0.85, 1.15, -1.8);
    body.add(strut);
  }

  // Headlights & exhaust
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xfff7ae });
  for (const sx of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), lightMat);
    hl.position.set(sx * 0.62, 0.72, 2.42);
    body.add(hl);
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.45, 8), art.candy(0xcfd6dd));
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(sx * 0.55, 0.5, -1.95);
    body.add(exhaust);
  }

  // Number plate with the racer's emoji on it.
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.85, 0.85),
    new THREE.MeshBasicMaterial({ map: plateTexture(char), transparent: true })
  );
  plate.position.set(0, 0.95, 2.46);
  plate.rotation.x = -0.25;
  body.add(plate);

  // --- wheels -----------------------------------------------------------------
  const tireGeo = new THREE.CylinderGeometry(0.56, 0.56, 0.46, 14);
  const hubGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.48, 10);
  const hubMat = art.candy(char.kartAccent);
  const wheels = [];
  for (const [sx, sz] of [[-1, 1.35], [1, 1.35], [-1, -1.35], [1, -1.35]]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx * 1.32, 0.56, sz);
    pivot.rotation.z = Math.PI / 2;
    const tire = new THREE.Mesh(tireGeo, wheelMat);
    const hub = new THREE.Mesh(hubGeo, hubMat);
    pivot.add(tire, hub);
    body.add(pivot);
    wheels.push({ pivot, spin: tire, hub });
  }

  // --- steering wheel -----------------------------------------------------------
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.7, 6), wheelMat);
  column.position.set(0, 1.35, 0.05);
  column.rotation.x = 0.5;
  body.add(column);
  const sw = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.075, 8, 18), art.candy(0x6b4b8a));
  sw.position.set(0, 1.6, 0.22);
  sw.rotation.x = -0.65;
  body.add(sw);

  // --- rider ---------------------------------------------------------------------
  const rider = buildRider(char, { furMat, furLightMat, furDarkMat });
  rider.group.position.set(0, 0, -0.55);
  body.add(rider.group);

  // --- antenna with a bouncy ball --------------------------------------------------
  const antenna = new THREE.Group();
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.3, 6), art.candy(0xffffff));
  stick.position.y = 0.65;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), art.candy(char.kart, { emissive: char.kart, emissiveIntensity: 0.25 }));
  ball.position.y = 1.35;
  antenna.add(stick, ball);
  antenna.position.set(0.95, 0.9, -1.6);
  body.add(antenna);

  // --- blob shadow -------------------------------------------------------------------
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(2.0, 20),
    new THREE.MeshBasicMaterial({ color: 0x3a2450, transparent: true, opacity: 0.16, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  root.add(shadow);

  return {
    char, root, body, wheels, steeringWheel: sw,
    head: rider.head, earL: rider.earL, earR: rider.earR,
    tail: rider.tail, antenna, antennaBall: ball,
    shadow,
  };
}

function buildRider(char, mats) {
  const { furMat, furLightMat, furDarkMat } = mats;
  const group = new THREE.Group();

  // Body in a bright racing suit.
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.4, 4, 12), art.candy(char.suit));
  torso.position.set(0, 1.35, -0.25);
  group.add(torso);

  // Little arms reaching to the wheel.
  const armMat = art.candy(char.suit);
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.45, 4, 8), armMat);
    arm.position.set(sx * 0.34, 1.42, 0.12);
    arm.rotation.set(-1.0, 0, sx * -0.35);
    group.add(arm);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), furMat);
    paw.position.set(sx * 0.3, 1.52, 0.5);
    group.add(paw);
  }

  // --- head (big! very big!) -------------------------------------------------------
  const head = new THREE.Group();
  head.position.set(0, 2.12, -0.2);
  group.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.62, 20, 16), furMat);
  head.add(skull);

  const muzzle = new THREE.Mesh(
    new THREE.SphereGeometry(char.species === 'unicorn' ? 0.26 : 0.32, 12, 10),
    furLightMat
  );
  muzzle.position.set(0, -0.14, 0.48);
  muzzle.scale.z = 0.85;
  head.add(muzzle);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), art.candy(char.nose));
  nose.position.set(0, -0.04, 0.74);
  head.add(nose);

  // Eyes with sparkle glints.
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x33223d });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), eyeMat);
    eye.position.set(sx * 0.24, 0.12, 0.52);
    head.add(eye);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), glintMat);
    glint.position.set(sx * 0.27, 0.16, 0.59);
    head.add(glint);
  }

  // Blush.
  const blushMat = new THREE.MeshBasicMaterial({ color: 0xff9eb5, transparent: true, opacity: 0.85 });
  for (const sx of [-1, 1]) {
    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), blushMat);
    blush.position.set(sx * 0.44, -0.08, 0.36);
    blush.scale.set(1, 0.65, 0.35);
    head.add(blush);
  }

  // Smile (bottom half of a torus = ∪ = happy).
  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.13, 0.03, 6, 14, Math.PI),
    new THREE.MeshBasicMaterial({ color: 0x7a4a21 })
  );
  smile.position.set(0, -0.2, 0.6);
  smile.rotation.z = Math.PI;
  head.add(smile);

  // --- ears per species --------------------------------------------------------------
  let earL = null, earR = null;
  if (char.species === 'bunny') {
    earL = makeEar(head, -1, furMat, furLightMat, 'bunny');
    earR = makeEar(head, 1, furMat, furLightMat, 'bunny');
  } else if (char.species === 'kitten') {
    earL = makeEar(head, -1, furMat, furLightMat, 'kitten');
    earR = makeEar(head, 1, furMat, furLightMat, 'kitten');
    addWhiskers(head);
  } else if (char.species === 'puppy') {
    earL = makeEar(head, -1, furDarkMat, furDarkMat, 'puppy');
    earR = makeEar(head, 1, furDarkMat, furDarkMat, 'puppy');
  } else if (char.species === 'unicorn') {
    earL = makeEar(head, -1, furMat, furLightMat, 'kitten');
    earR = makeEar(head, 1, furMat, furLightMat, 'kitten');
    // Golden horn.
    const horn = new THREE.Mesh(
      new THREE.ConeGeometry(0.1, 0.62, 10),
      new THREE.MeshBasicMaterial({ color: 0xffd75e })
    );
    horn.position.set(0, 0.78, 0.12);
    horn.rotation.x = 0.25;
    head.add(horn);
    // Rainbow mane.
    PALETTE.rainbow.forEach((c, i) => {
      const t = i / (PALETTE.rainbow.length - 1);
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.17 - t * 0.05, 8, 8), art.candy(c));
      tuft.position.set(0, 0.6 - t * 0.1, 0.32 - t * 1.05);
      head.add(tuft);
    });
  }

  // --- tail ------------------------------------------------------------------------
  const tail = new THREE.Group();
  if (char.species === 'bunny') {
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), furLightMat);
    tail.add(pom);
    tail.position.set(0, 1.05, -1.35);
  } else if (char.species === 'kitten') {
    const t = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.55, 4, 8), furMat);
    t.position.y = 0.3;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), furLightMat);
    tip.position.y = 0.62;
    tail.add(t, tip);
    tail.position.set(0.25, 0.95, -1.4);
    tail.rotation.x = -0.8;
  } else if (char.species === 'puppy') {
    const t = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.5, 4, 8), furDarkMat);
    t.position.y = 0.28;
    tail.add(t);
    tail.position.set(0, 1.1, -1.4);
    tail.rotation.x = -1.0;
  } else if (char.species === 'unicorn') {
    PALETTE.rainbow.slice(0, 3).forEach((c, i) => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.15 - i * 0.03, 8, 8), art.candy(c));
      b.position.set(0, -i * 0.22, -i * 0.1);
      tail.add(b);
    });
    tail.position.set(0, 1.25, -1.4);
  }
  group.add(tail);

  return { group, head, earL, earR, tail };
}

function makeEar(head, side, outerMat, innerMat, kind) {
  const ear = new THREE.Group();
  if (kind === 'bunny') {
    const outer = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.72, 4, 10), outerMat);
    outer.scale.z = 0.7;
    ear.add(outer);
    const inner = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.55, 4, 8), innerMat);
    inner.position.z = 0.07;
    inner.scale.z = 0.6;
    ear.add(inner);
    ear.position.set(side * 0.26, 0.85, -0.05);
    ear.rotation.z = side * -0.22;
    ear.rotation.x = -0.12;
  } else if (kind === 'kitten') {
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.46, 10), outerMat);
    ear.add(outer);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.3, 8), innerMat);
    inner.position.set(0, -0.04, 0.07);
    ear.add(inner);
    ear.position.set(side * 0.36, 0.6, -0.02);
    ear.rotation.z = side * -0.3;
  } else if (kind === 'puppy') {
    const flop = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 10), outerMat);
    flop.scale.set(0.5, 1.25, 0.85);
    ear.add(flop);
    ear.position.set(side * 0.58, 0.18, -0.05);
    ear.rotation.z = side * 0.25;
  }
  head.add(ear);
  return ear;
}

function addWhiskers(head) {
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const geo = new THREE.CylinderGeometry(0.012, 0.012, 0.55, 4);
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const w = new THREE.Mesh(geo, mat);
      w.position.set(sx * 0.5, -0.05 + i * 0.09, 0.45 - i * 0.03);
      w.rotation.z = Math.PI / 2 + sx * (i - 1) * 0.18;
      head.add(w);
    }
  }
}

// Emoji number plate, drawn on a canvas.
function plateTexture(char) {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, S / 2 - 4, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#' + char.kart.toString(16).padStart(6, '0');
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.font = '64px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(char.emoji, S / 2, S / 2 + 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Animate a rig: wheel spin, ear wobble, head bob, tail wag, hop & roll.
export function animateRig(rig, dt, { speed01 = 0, steer = 0, hopY = 0, accelPitch = 0, t = 0 }) {
  const spin = (speed01 * 22 + 2) * dt;
  for (const w of rig.wheels) w.spin.rotation.y += spin;

  rig.body.position.y = hopY;
  rig.body.rotation.z = THREE.MathUtils.damp(rig.body.rotation.z, -steer * 0.13, 8, dt);
  rig.body.rotation.x = THREE.MathUtils.damp(rig.body.rotation.x, -accelPitch * 0.06, 6, dt);

  // Head bob & ear flop scale with speed.
  rig.head.position.y = 2.12 + Math.sin(t * 9) * 0.03 * (0.3 + speed01);
  rig.head.rotation.z = Math.sin(t * 4.5) * 0.04;
  if (rig.earL) {
    const flop = Math.sin(t * 11) * 0.12 * (0.25 + speed01) + speed01 * 0.18;
    rig.earL.rotation.x = -0.12 - flop;
    rig.earR.rotation.x = -0.12 - flop * 0.9;
  }
  if (rig.tail) rig.tail.rotation.z = Math.sin(t * 8 + 1) * 0.3;
  if (rig.antennaBall) rig.antennaBall.position.y = 1.35 + Math.sin(t * 13) * 0.05 * (0.3 + speed01);
  rig.steeringWheel.rotation.z = -steer * 0.6;
}

// ---------------------------------------------------------------------------
// Sparkle stars (collectibles)
// ---------------------------------------------------------------------------

export function starGeometry(outer = 0.62, inner = 0.28) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / 10) * TAU - Math.PI / 2;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.18, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 1,
  });
}

// ---------------------------------------------------------------------------
// Decorations — placed by track.js, instanced here for speed.
// Each placement: { type, x, z, rotY, scale, colorIdx }
// ---------------------------------------------------------------------------

const swirlPairs = [
  ['#ff5d8f', '#ffffff'], ['#5ac8fa', '#ffffff'], ['#ffb84d', '#fff35c'],
];
let shared = null;
function sharedAssets() {
  if (shared) return shared;
  shared = {
    stickGeo: new THREE.CylinderGeometry(0.13, 0.16, 3.2, 8),
    stickMat: art.candy(0xfffdf5),
    discGeo: new THREE.CylinderGeometry(1.25, 1.25, 0.32, 22),
    swirlMats: swirlPairs.map(([a, b]) =>
      new THREE.MeshLambertMaterial({ map: art.swirlTexture(a, b) })),
    caneGeo: new THREE.CylinderGeometry(0.2, 0.2, 3.6, 10),
    caneMat: new THREE.MeshLambertMaterial({ map: art.candyStripeTexture() }),
    hookGeo: new THREE.TorusGeometry(0.55, 0.2, 8, 14, Math.PI),
    cupBaseGeo: new THREE.CylinderGeometry(0.62, 0.45, 0.7, 12),
    cupBaseMat: art.candy(0xf7b7d2),
    frostGeo: new THREE.SphereGeometry(0.62, 12, 10),
    frostMat: art.candy(0xffffff),
    cherryGeo: new THREE.SphereGeometry(0.16, 8, 8),
    cherryMat: art.candy(0xff4d6d),
    flowerStemGeo: new THREE.CylinderGeometry(0.06, 0.08, 1.1, 6),
    flowerStemMat: art.candy(0x5fae4e),
    flowerHeadGeo: new THREE.IcosahedronGeometry(0.3, 1),
    flowerHeadMat: art.candy(0xffffff),
    tuftGeo: new THREE.ConeGeometry(0.3, 0.85, 6),
    tuftMat: art.candy(0x7cc452),
  };
  return shared;
}

const FLOWER_COLORS = [0xff8fab, 0xffd6e8, 0xfff3b0, 0xd9ccff, 0xa5d8ff, 0xffffff, 0xffb26b];

export function buildDecor(placements) {
  const A = sharedAssets();
  const group = new THREE.Group();

  const byType = {};
  for (const p of placements) (byType[p.type] ||= []).push(p);

  const addInstanced = (geo, mat, list, { colorFrom = null, perColor = null } = {}) => {
    if (!list.length) return;
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((p, i) => {
      _e.set(0, p.rotY || 0, p.tilt || 0);
      _q.setFromEuler(_e);
      _v.set(p.x, p.y || 0, p.z);
      _s.setScalar(p.scale || 1);
      _m4.compose(_v, _q, _s);
      mesh.setMatrixAt(i, _m4);
      if (colorFrom) mesh.setColorAt(i, _color.setHex(colorFrom(p, i)));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    group.add(mesh);
    return mesh;
  };

  // Lollipops: split across three swirl colorways.
  const lollipops = byType.lollipop || [];
  const buckets = [[], [], []];
  lollipops.forEach((p, i) => buckets[i % 3].push(p));
  buckets.forEach((bucket, ci) => {
    addInstanced(A.stickGeo, A.stickMat, bucket.map((p) => ({ ...p, y: 1.6 * p.scale })));
    addInstanced(A.discGeo, A.swirlMats[ci], bucket.map((p) => ({ ...p, y: 3.4 * p.scale, rotY: p.rotY, tilt: Math.PI / 2 })));
  });

  // Candy canes: straight + hook.
  const canes = byType.candycane || [];
  addInstanced(A.caneGeo, A.caneMat, canes.map((p) => ({ ...p, y: 1.8 * p.scale })));
  addInstanced(A.hookGeo, A.caneMat, canes.map((p) => ({
    ...p, y: 3.6 * p.scale, rotY: p.rotY + Math.PI / 2, tilt: 0, scale: p.scale * 0.9,
  })));

  // Cupcakes.
  const cups = byType.cupcake || [];
  addInstanced(A.cupBaseGeo, A.cupBaseMat, cups.map((p) => ({ ...p, y: 0.35 * p.scale })));
  addInstanced(A.frostGeo, A.frostMat, cups.map((p) => ({ ...p, y: 0.95 * p.scale })),
    { colorFrom: (p) => FLOWER_COLORS[p.colorIdx % FLOWER_COLORS.length] });
  addInstanced(A.cherryGeo, A.cherryMat, cups.map((p) => ({ ...p, y: 1.5 * p.scale })));

  // Flowers & grass tufts.
  const flowers = byType.flower || [];
  addInstanced(A.flowerStemGeo, A.flowerStemMat, flowers.map((p) => ({ ...p, y: 0.55 * p.scale })));
  addInstanced(A.flowerHeadGeo, A.flowerHeadMat, flowers.map((p) => ({ ...p, y: 1.2 * p.scale })),
    { colorFrom: (p) => FLOWER_COLORS[p.colorIdx % FLOWER_COLORS.length] });
  addInstanced(A.tuftGeo, A.tuftMat, byType.tuft || []);

  return group;
}

// A big candy-striped post with a rainbow bow — used to frame the start line.
export function buildStartPosts() {
  const A = sharedAssets();
  const g = new THREE.Group();
  for (const sx of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 9, 12), A.caneMat);
    post.position.set(sx * 9.5, 4.5, 0);
    g.add(post);
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.3, 8, 16), art.candy(0xff5d9e));
    bow.position.set(sx * 9.5, 7.6, 0);
    bow.rotation.y = Math.PI / 2;
    g.add(bow);
  }
  return g;
}
