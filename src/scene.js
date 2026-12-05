// The world around the track: dreamy sky, smiling sun, drifting clouds,
// hot-air balloons and a big soft grassy ground.

import * as THREE from '../vendor/three.module.min.js';
import * as art from './art.js';
import { PALETTE } from './config.js';
import { rand, TAU } from './util.js';

export function createWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xffd9ec, 220, 780);

  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 2200);
  camera.position.set(0, 30, 60);

  // --- sky dome -------------------------------------------------------------
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(1000, 32, 20),
    new THREE.MeshBasicMaterial({ map: art.skyTexture(), side: THREE.BackSide, fog: false })
  );
  scene.add(sky);

  // --- smiling sun ----------------------------------------------------------
  const sunDir = new THREE.Vector3(-0.45, 0.55, -0.7).normalize();
  const sunPos = sunDir.clone().multiplyScalar(760);
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({
    map: art.sunTexture(), fog: false, depthWrite: false, transparent: true,
  }));
  sun.position.copy(sunPos);
  sun.scale.setScalar(340);
  scene.add(sun);

  // --- lights (soft and crayon-bright) ---------------------------------------
  const hemi = new THREE.HemisphereLight(0xbfe3ff, 0x9be07a, 1.05);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xfff2d9, 1.35);
  dir.position.copy(sunPos).normalize().multiplyScalar(300);
  scene.add(dir);

  // --- ground -----------------------------------------------------------------
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(1800, 1800),
    new THREE.MeshLambertMaterial({ map: art.grassTexture() })
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  // Rolling hills on the horizon so the world doesn't end in a flat line.
  const hillGeo = new THREE.SphereGeometry(1, 20, 14);
  const hillMat = art.candy(0x8ccf52);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU + rand(-0.2, 0.2);
    const r = rand(560, 720);
    const hill = new THREE.Mesh(hillGeo, hillMat);
    const s = rand(70, 160);
    hill.position.set(Math.cos(a) * r, -s * rand(0.55, 0.75), Math.sin(a) * r);
    hill.scale.set(s * rand(1.2, 2), s, s * rand(1.2, 2));
    scene.add(hill);
  }

  // --- fluffy clouds ----------------------------------------------------------
  const clouds = [];
  const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xdde9ff, emissiveIntensity: 0.35, fog: false });
  const puffGeo = new THREE.SphereGeometry(1, 12, 10);
  for (let i = 0; i < 11; i++) {
    const cloud = new THREE.Group();
    const puffs = 3 + Math.floor(rand(0, 3));
    for (let p = 0; p < puffs; p++) {
      const puff = new THREE.Mesh(puffGeo, cloudMat);
      const s = rand(7, 15);
      puff.position.set(rand(-16, 16), rand(-3, 3), rand(-6, 6));
      puff.scale.set(s * rand(1.1, 1.6), s * 0.75, s);
      cloud.add(puff);
    }
    const angle = rand(0, TAU);
    const radius = rand(180, 560);
    cloud.position.set(Math.cos(angle) * radius, rand(70, 150), Math.sin(angle) * radius);
    cloud.userData = { angle, radius, speed: rand(0.004, 0.012) * (Math.random() < 0.5 ? -1 : 1), bobPhase: rand(0, TAU) };
    scene.add(cloud);
    clouds.push(cloud);
  }

  // --- hot-air balloons --------------------------------------------------------
  const balloons = [];
  const stripeTex = art.balloonStripeTexture();
  const balloonColors = [0xff5d8f, 0x5ac8fa, 0xffe156];
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Group();
    const envelope = new THREE.Mesh(
      new THREE.SphereGeometry(7, 18, 14),
      new THREE.MeshLambertMaterial({ map: stripeTex })
    );
    envelope.scale.y = 1.18;
    envelope.position.y = 10;
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.2, 2, 8), art.candy(0xb5793c));
    const ropeMat = new THREE.LineBasicMaterial({ color: 0x8a6239 });
    for (const [dx, dz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) {
      const pts = [new THREE.Vector3(dx * 3.4, 4.6, dz * 3.4), new THREE.Vector3(dx, 0.9, dz)];
      b.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), ropeMat));
    }
    b.add(envelope, basket);
    b.userData = { phase: rand(0, TAU), color: balloonColors[i] };
    const a = rand(0, TAU), r = rand(230, 420);
    b.position.set(Math.cos(a) * r, rand(45, 90), Math.sin(a) * r);
    scene.add(b);
    balloons.push(b);
  }

  // --- resize ------------------------------------------------------------------
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener('resize', resize);

  // --- per-frame drift ---------------------------------------------------------
  let t = 0;
  function tick(dt) {
    t += dt;
    for (const c of clouds) {
      const u = c.userData;
      u.angle += u.speed * dt;
      c.position.x = Math.cos(u.angle) * u.radius;
      c.position.z = Math.sin(u.angle) * u.radius;
      c.position.y += Math.sin(t * 0.5 + u.bobPhase) * 0.02;
    }
    for (const b of balloons) {
      b.position.y += Math.sin(t * 0.4 + b.userData.phase) * 0.015;
      b.rotation.y += dt * 0.05;
    }
    sun.material.rotation = t * 0.02;
  }

  return { renderer, scene, camera, tick, resize, sunDir };
}
