// The Rainbow Cup track: one long, friendly loop through four candy zones.
//
// The road is a closed Catmull-Rom spline sampled into evenly spaced points.
// Everything (physics, AI, stars, boost pads) hangs off that centerline, so
// the road can curve however we like and the code stays simple.

import * as THREE from '../vendor/three.module.min.js';
import * as art from './art.js';
import * as models from './models.js';
import { RULES, zoneAt } from './config.js';
import { makeRng, rand, TAU } from './util.js';

// Hand-drawn control points for a flowing loop: a long start straight, a
// sweeping right-hander, an S-curve through the woods and a fast left loop.
const CONTROL_POINTS = [
  [0, 0], [70, 5], [130, -20], [170, -70],
  [175, -130], [145, -180], [90, -200], [35, -180],
  [5, -135], [-40, -115], [-95, -130], [-140, -170],
  [-195, -175], [-235, -135], [-235, -75], [-200, -35],
  [-145, -25], [-95, -40], [-55, -15],
];

const SAMPLES = 720;
const WIDTH = RULES.trackWidth;

export function buildTrack(scene) {
  const rng = makeRng(20260605);

  // --- centerline -------------------------------------------------------------
  const curve = new THREE.CatmullRomCurve3(
    CONTROL_POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    true, 'catmullrom', 0.5
  );
  const pts = curve.getSpacedPoints(SAMPLES); // SAMPLES+1 points; last == first
  pts.pop();

  const samples = [];
  let length = 0;
  const segLens = [];
  for (let i = 0; i < SAMPLES; i++) {
    const p = pts[i];
    const next = pts[(i + 1) % SAMPLES];
    const prev = pts[(i - 1 + SAMPLES) % SAMPLES];
    const tan = new THREE.Vector3().subVectors(next, prev).normalize();
    const side = new THREE.Vector3(tan.z, 0, -tan.x); // up × tangent
    const segLen = p.distanceTo(next);
    segLens.push(segLen);
    samples.push({ p, tan, side, s: length });
    length += segLen;
  }
  const avgSeg = length / SAMPLES;

  const angleAtS = (s) => {
    const i = wrapIndex(Math.floor(s / avgSeg));
    return Math.atan2(samples[i].tan.x, samples[i].tan.z);
  };

  function wrapIndex(i) { return ((i % SAMPLES) + SAMPLES) % SAMPLES; }

  // Position on the road: s = meters along the lap, lateral = meters across.
  function pointAt(s, lateral = 0, out = new THREE.Vector3()) {
    const wrapped = ((s % length) + length) % length;
    const fi = wrapped / avgSeg;
    const i = Math.floor(fi) % SAMPLES;
    const j = (i + 1) % SAMPLES;
    const f = fi - Math.floor(fi);
    out.lerpVectors(samples[i].p, samples[j].p, f);
    const side = samples[i].side; // good enough at this density
    out.x += side.x * lateral;
    out.z += side.z * lateral;
    return out;
  }

  function sideAtS(s) {
    const i = wrapIndex(Math.floor(((s % length) + length) % length / avgSeg));
    return samples[i].side;
  }

  // Find the nearest point on the centerline near a hint index.
  function nearest(pos, hint = null) {
    const W = 45;
    let best = hint == null ? 0 : hint;
    let bestD = Infinity;
    if (hint == null) {
      for (let i = 0; i < SAMPLES; i += 2) {
        const d = (pos.x - samples[i].p.x) ** 2 + (pos.z - samples[i].p.z) ** 2;
        if (d < bestD) { bestD = d; best = i; }
      }
    } else {
      for (let k = -W; k <= W; k++) {
        const i = wrapIndex(hint + k);
        const d = (pos.x - samples[i].p.x) ** 2 + (pos.z - samples[i].p.z) ** 2;
        if (d < bestD) { bestD = d; best = i; }
      }
    }
    // Refine with a projection onto the two neighboring segments.
    let s = samples[best].s;
    let lateral = 0;
    const p = samples[best].p;
    const side = samples[best].side;
    const dx = pos.x - p.x, dz = pos.z - p.z;
    lateral = dx * side.x + dz * side.z;
    const along = dx * samples[best].tan.x + dz * samples[best].tan.z;
    s += along;
    return { i: best, s: ((s % length) + length) % length, lateral, tan: samples[best].tan, side };
  }

  function curvatureAt(s) {
    const a = angleAtS(s);
    const b = angleAtS(s + 16);
    let d = (b - a) % TAU;
    if (d > Math.PI) d -= TAU;
    if (d < -Math.PI) d += TAU;
    return Math.abs(d);
  }

  // --- the rainbow road itself ---------------------------------------------------
  const trackGroup = new THREE.Group();
  scene.add(trackGroup);

  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i < SAMPLES; i++) {
    const { p, side, s } = samples[i];
    const v = s / 18; // one rainbow stripe cycle every 18 meters
    positions.push(p.x - side.x * WIDTH / 2, 0.02, p.z - side.z * WIDTH / 2);
    normals.push(0, 1, 0);
    uvs.push(0, v);
    positions.push(p.x + side.x * WIDTH / 2, 0.02, p.z + side.z * WIDTH / 2);
    normals.push(0, 1, 0);
    uvs.push(1, v);
    const a = i * 2, b = i * 2 + 1, c = ((i + 1) % SAMPLES) * 2, d = c + 1;
    indices.push(a, c, b, b, c, d);
  }
  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  roadGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  roadGeo.setIndex(indices);
  const roadMat = new THREE.MeshLambertMaterial({ map: art.rainbowTrackTexture(), side: THREE.DoubleSide });
  const road = new THREE.Mesh(roadGeo, roadMat);
  trackGroup.add(road);

  // --- start line, arch, banner, posts --------------------------------------------
  const startP = pointAt(0, 0);
  const startAngle = Math.atan2(samples[0].tan.x, samples[0].tan.z);

  const startLine = new THREE.Mesh(
    new THREE.PlaneGeometry(WIDTH, 2.6),
    new THREE.MeshLambertMaterial({ map: art.checkerTexture() })
  );
  startLine.rotation.x = -Math.PI / 2;
  startLine.rotation.z = startAngle;
  startLine.position.set(startP.x, 0.045, startP.z);
  trackGroup.add(startLine);

  const archGroup = new THREE.Group();
  archGroup.position.copy(startP);
  archGroup.rotation.y = startAngle;
  archGroup.add(buildRainbowArch(10.5, 12, 0.55));
  const posts = models.buildStartPosts();
  archGroup.add(posts);
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(9, 2.2),
    new THREE.MeshBasicMaterial({ map: art.bannerTexture('✨ START ✨'), side: THREE.DoubleSide, transparent: true })
  );
  banner.position.set(0, 8.6, 0);
  archGroup.add(banner);
  trackGroup.add(archGroup);

  // Two scenic rainbows along the way.
  for (const frac of [0.34, 0.68]) {
    const s = frac * length;
    const g = new THREE.Group();
    g.position.copy(pointAt(s, 0));
    g.rotation.y = angleAtS(s);
    g.add(buildRainbowArch(9.5, 10.5, 0.5));
    trackGroup.add(g);
  }

  // --- boost pads -------------------------------------------------------------------
  const padMat = new THREE.MeshBasicMaterial({ map: art.boostTexture(), transparent: true, opacity: 0.95 });
  const boostPads = [];
  for (const frac of [0.055, 0.21, 0.4, 0.565, 0.73, 0.9]) {
    const s0 = frac * length;
    const len = 5.5;
    const geo = ribbonSegment(s0, len, WIDTH - 2, 0.06);
    const mesh = new THREE.Mesh(geo, padMat);
    trackGroup.add(mesh);
    boostPads.push({ s0, len });
  }

  function ribbonSegment(s0, segLen, width, y) {
    const pos = [], uv = [], idx = [];
    const steps = 8;
    for (let k = 0; k <= steps; k++) {
      const s = s0 + (k / steps) * segLen;
      const p = pointAt(s, 0);
      const side = sideAtS(s);
      pos.push(p.x - side.x * width / 2, y, p.z - side.z * width / 2);
      pos.push(p.x + side.x * width / 2, y, p.z + side.z * width / 2);
      uv.push(0, k / steps, 1, k / steps);
      if (k < steps) {
        const a = k * 2;
        idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  // --- sparkle stars ------------------------------------------------------------------
  const starGeo = models.starGeometry();
  const starMat = new THREE.MeshBasicMaterial({ color: 0xffdf5e });
  const stars = [];
  let s = 24;
  while (s < length - 20) {
    const pattern = rng() < 0.5 ? 'line' : 'arc';
    if (pattern === 'line') {
      for (let k = 0; k < 4; k++) addStar(s + k * 3.2, 0);
    } else {
      for (let k = -2; k <= 2; k++) addStar(s, k * 2.6);
    }
    s += 26 + rng() * 16;
  }
  function addStar(atS, lateral) {
    const p = pointAt(((atS % length) + length) % length, lateral);
    const mesh = new THREE.Mesh(starGeo, starMat);
    mesh.position.set(p.x, 1.25, p.z);
    mesh.rotation.y = rng() * TAU;
    trackGroup.add(mesh);
    stars.push({ mesh, baseY: 1.25, phase: rng() * TAU, taken: false, s: ((atS % length) + length) % length });
  }

  function respawnStars() {
    for (const st of stars) { st.taken = false; st.mesh.visible = true; }
  }

  // --- decorations (instanced; see models.buildDecor) ---------------------------------
  const placements = [];
  const zoneWeights = {
    lollipop: { woods: 0.6, candy: 0.2, cupcake: 0.1, unicorn: 0.3 },
    candycane: { woods: 0.05, candy: 0.55, cupcake: 0.05, unicorn: 0.05 },
    cupcake: { woods: 0.05, candy: 0.05, cupcake: 0.5, unicorn: 0.1 },
    flower: { woods: 0.2, candy: 0.25, cupcake: 0.3, unicorn: 0.4 },
    tuft: { woods: 0.15, candy: 0.15, cupcake: 0.15, unicorn: 0.15 },
  };
  const zoneKeys = ['woods', 'candy', 'cupcake', 'unicorn'];

  function pickType(zoneIdx) {
    const r = rng();
    let acc = 0;
    for (const type of ['lollipop', 'candycane', 'cupcake', 'flower', 'tuft']) {
      acc += zoneWeights[type][zoneKeys[zoneIdx]];
      if (r < acc) return type;
    }
    return 'tuft';
  }

  const zoneIdxAtS = (atS) => {
    const frac = ((atS % length) + length) % length / length;
    return ZONE_BOUNDS.findIndex(([a, b]) => frac >= a && frac < b);
  };
  const ZONE_BOUNDS = [[0, 0.28], [0.28, 0.52], [0.52, 0.76], [0.76, 1.01]];

  let sideSign = 1;
  for (let atS = 6; atS < length - 6; atS += 9) {
    sideSign *= -1;
    const zi = Math.max(0, zoneIdxAtS(atS));
    const type = pickType(zi);
    const lateral = sideSign * (WIDTH / 2 + 3 + rng() * 4.5);
    const p = pointAt(atS, lateral);
    const center = pointAt(atS, 0);
    const scale = type === 'lollipop' ? rand(0.8, 1.6, rng) : type === 'tuft' ? rand(0.7, 1.6, rng) : rand(0.85, 1.4, rng);
    placements.push({
      type, x: p.x, z: p.z, scale,
      rotY: Math.atan2(center.x - p.x, center.z - p.z) + (rng() - 0.5) * 0.6,
      tilt: (rng() - 0.5) * 0.12,
      colorIdx: Math.floor(rng() * 7),
    });
  }

  // Scatter flowers & tufts over the grass, inside and outside the loop.
  function farEnoughFromRoad(x, z) {
    for (let i = 0; i < SAMPLES; i += 6) {
      const dx = x - samples[i].p.x, dz = z - samples[i].p.z;
      if (dx * dx + dz * dz < (WIDTH / 2 + 3.5) ** 2) return false;
    }
    return true;
  }
  let scattered = 0, attempts = 0;
  while (scattered < 260 && attempts < 3000) {
    attempts++;
    const x = rand(-320, 260, rng), z = rand(-260, 90, rng);
    if (!farEnoughFromRoad(x, z)) continue;
    scattered++;
    const type = rng() < 0.45 ? 'flower' : 'tuft';
    placements.push({
      type, x, z, scale: rand(0.7, 1.5, rng),
      rotY: rng() * TAU, tilt: 0, colorIdx: Math.floor(rng() * 7),
    });
  }

  const decor = models.buildDecor(placements);
  trackGroup.add(decor);

  // --- per-frame sparkle ---------------------------------------------------------------
  let t = 0;
  function update(dt) {
    t += dt;
    for (const st of stars) {
      if (st.taken) continue;
      st.mesh.rotation.y += dt * 2.2;
      st.mesh.position.y = st.baseY + Math.sin(t * 3 + st.phase) * 0.18;
    }
    padMat.opacity = 0.8 + Math.sin(t * 5) * 0.2;
  }

  return {
    group: trackGroup,
    samples, length, width: WIDTH, avgSeg,
    pointAt, nearest, angleAtS, sideAtS, curvatureAt,
    boostPads, stars, respawnStars, update,
    zoneAtS: (atS) => zoneAt((((atS % length) + length) % length) / length),
    startPos: startP, startAngle,
  };
}

// A proper rainbow: seven concentric glowing arcs, red on the outside.
function buildRainbowArch(span, height, tubeR) {
  const g = new THREE.Group();
  const colors = [0xff5d8f, 0xff9a5a, 0xffe156, 0x7ce577, 0x5ac8fa, 0xb28dff, 0xff8de4];
  colors.forEach((c, i) => {
    const scale = 1 - i * 0.085;
    const pts = [];
    for (let k = 0; k <= 24; k++) {
      const a = (k / 24) * Math.PI;
      pts.push(new THREE.Vector3(
        -Math.cos(a) * span * scale,
        Math.sin(a) * height * scale,
        0
      ));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 36, tubeR * (1 - i * 0.04), 8),
      new THREE.MeshBasicMaterial({ color: c })
    );
    g.add(tube);
  });
  return g;
}
