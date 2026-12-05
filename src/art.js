// Every texture in the game is painted with code on a <canvas>.
// No image files to download, nothing to break, endlessly tweakable.

import * as THREE from '../vendor/three.module.min.js';
import { PALETTE } from './config.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return { canvas: c, ctx: c.getContext('2d') };
}

function toTexture(canvas, { repeatX = 1, repeatY = 1, srgb = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  return tex;
}

// ---------------------------------------------------------------------------
// The rainbow road! Bands run across the track (constant v), with white
// sparkly edges and little twinkles scattered on the colors.
// ---------------------------------------------------------------------------
export function rainbowTrackTexture() {
  const W = 256, H = 512;
  const { canvas, ctx } = makeCanvas(W, H);
  const bands = PALETTE.rainbowHex;
  const bandH = H / bands.length;
  bands.forEach((color, i) => {
    // Soft candy gradient inside each band for a gummy look.
    const g = ctx.createLinearGradient(0, i * bandH, 0, (i + 1) * bandH);
    g.addColorStop(0, color);
    g.addColorStop(1, shade(color, -12));
    ctx.fillStyle = g;
    ctx.fillRect(0, i * bandH, W, bandH + 1);
  });
  // White frosting edges.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 10, H);
  ctx.fillRect(W - 10, 0, 10, H);
  // Twinkles.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 90; i++) {
    const x = 16 + Math.random() * (W - 32);
    const y = Math.random() * H;
    const r = 1 + Math.random() * 2.2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return toTexture(canvas);
}

// Pink-and-white checkered start line.
export function checkerTexture() {
  const { canvas, ctx } = makeCanvas(128, 32);
  const n = 8;
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = i % 2 ? '#ffffff' : '#ff8fab';
    ctx.fillRect((i * canvas.width) / n, 0, canvas.width / n + 1, canvas.height);
  }
  return toTexture(canvas);
}

// Bright chevron arrows for the boost pads — "ZOOM THIS WAY!"
export function boostTexture() {
  const W = 128, H = 256;
  const { canvas, ctx } = makeCanvas(W, H);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#fff7ae');
  g.addColorStop(1, '#ffd23f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 16;
  ctx.lineCap = 'round';
  for (let k = 0; k < 3; k++) {
    const y = 60 + k * 70;
    ctx.beginPath();
    ctx.moveTo(24, y + 34);
    ctx.lineTo(W / 2, y);
    ctx.lineTo(W - 24, y + 34);
    ctx.stroke();
  }
  return toTexture(canvas);
}

// Soft grass with clovers and dots.
export function grassTexture() {
  const S = 256;
  const { canvas, ctx } = makeCanvas(S, S);
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 260; i++) {
    const x = Math.random() * S, y = Math.random() * S;
    ctx.fillStyle = Math.random() < 0.5 ? PALETTE.grassDark : '#b8ea82';
    ctx.beginPath();
    ctx.ellipse(x, y, 2 + Math.random() * 5, 1.5 + Math.random() * 3, Math.random() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * S, y = Math.random() * S;
    ctx.fillStyle = pickFrom(['#ffd6e8', '#fff3b0', '#d9ccff', '#ffffff']);
    ctx.beginPath();
    ctx.arc(x, y, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  return toTexture(canvas, { repeatX: 60, repeatY: 60 });
}

// Dreamy sky gradient: blue up top melting into cotton-candy pink at the horizon.
export function skyTexture() {
  const { canvas, ctx } = makeCanvas(4, 512);
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, PALETTE.skyTop);
  g.addColorStop(0.45, PALETTE.skyMid);
  g.addColorStop(0.62, PALETTE.skyBottom);
  g.addColorStop(1.0, '#ffc2dd');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 512);
  return toTexture(canvas);
}

// Vertical candy stripes (for hot-air balloons).
export function balloonStripeTexture() {
  const { canvas, ctx } = makeCanvas(128, 128);
  const colors = ['#ff5d8f', '#ffffff', '#ffe156', '#ffffff', '#5ac8fa', '#ffffff', '#b28dff', '#ffffff'];
  const w = canvas.width / colors.length;
  colors.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(i * w, 0, w + 1, canvas.height); });
  return toTexture(canvas);
}

// Diagonal candy-cane stripes.
export function candyStripeTexture() {
  const { canvas, ctx } = makeCanvas(64, 64);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 64, 64);
  ctx.strokeStyle = '#ff4d6d';
  ctx.lineWidth = 12;
  for (let i = -2; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 24, 72);
    ctx.lineTo(i * 24 + 64, -8);
    ctx.stroke();
  }
  return toTexture(canvas);
}

// A lollipop swirl, drawn once per color pair.
export function swirlTexture(colorA = '#ff5d8f', colorB = '#ffffff') {
  const S = 128;
  const { canvas, ctx } = makeCanvas(S, S);
  ctx.fillStyle = colorB;
  ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = colorA;
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let t = 0; t < Math.PI * 7; t += 0.1) {
    const r = 3 + t * 2.6;
    const x = S / 2 + Math.cos(t) * r;
    const y = S / 2 + Math.sin(t) * r;
    if (t === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    if (r > S / 2 - 4) break;
  }
  ctx.stroke();
  return toTexture(canvas);
}

// Soft round glow used for sparkle particles.
export function glowTexture() {
  const S = 64;
  const { canvas, ctx } = makeCanvas(S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.8)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  return toTexture(canvas, { srgb: false });
}

// A little heart (for bumps and love).
export function heartTexture() {
  const S = 64;
  const { canvas, ctx } = makeCanvas(S, S);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  const x = S / 2, y = S / 2 + 6;
  ctx.moveTo(x, y + 14);
  ctx.bezierCurveTo(x - 30, y - 8, x - 16, y - 30, x, y - 12);
  ctx.bezierCurveTo(x + 16, y - 30, x + 30, y - 8, x, y + 14);
  ctx.fill();
  return toTexture(canvas, { srgb: false });
}

// Sun with a soft halo.
export function sunTexture() {
  const S = 128;
  const { canvas, ctx } = makeCanvas(S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,244,180,1)');
  g.addColorStop(0.4, 'rgba(255,224,102,0.9)');
  g.addColorStop(1, 'rgba(255,224,102,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  return toTexture(canvas, { srgb: false });
}

// The big "START" banner hanging from the rainbow arch.
export function bannerTexture(text = '✨ START ✨') {
  const W = 512, H = 128;
  const { canvas, ctx } = makeCanvas(W, H);
  const g = ctx.createLinearGradient(0, 0, W, 0);
  PALETTE.rainbowHex.forEach((c, i) => g.addColorStop(i / (PALETTE.rainbowHex.length - 1), c));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.font = 'bold 64px "Baloo 2", "Comic Sans MS", "Chalkboard SE", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText(text, W / 2, H / 2 + 4);
  ctx.fillStyle = '#ff5d9e';
  ctx.fillText(text, W / 2, H / 2 + 4);
  return toTexture(canvas);
}

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------
function pickFrom(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

// Lighten (positive amt) or darken (negative amt) a #rrggbb color.
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amt));
  const b = Math.max(0, Math.min(255, (n & 0xff) + amt));
  return `rgb(${r},${g},${b})`;
}

// A cheerful material helper — everything is soft and matte like crayons.
export function candy(color, opts = {}) {
  return new THREE.MeshLambertMaterial({ color, ...opts });
}

export function glowy(color, opts = {}) {
  return new THREE.MeshBasicMaterial({ color, ...opts });
}
