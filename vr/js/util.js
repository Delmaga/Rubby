// Outils communs de Rubby VR : textures dessinées, panneaux holographiques, voix, saisons.
import * as THREE from 'three';

export const ACC = '#ff3d6e';
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a, b) => a + Math.random() * (b - a);

/* ---------- stockage ---------- */
export const store = {
  get(k, d) { try { const v = localStorage.getItem('rubbyvr.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('rubbyvr.' + k, JSON.stringify(v)); } catch (e) {} }
};

/* ---------- date, heure et saison (surchargeables pour tester : ?date=2026-12-24&hour=21) ---------- */
const qs = new URLSearchParams(location.search);
let override = { date: qs.get('date'), hour: qs.has('hour') ? Number(qs.get('hour')) : null };
export function setOverride(o) { override = Object.assign({}, override, o); }
export function now() {
  const d = override.date ? new Date(override.date + 'T12:00:00') : new Date();
  const real = new Date();
  if (override.date) d.setHours(real.getHours(), real.getMinutes());
  if (override.hour != null && !isNaN(override.hour)) { d.setHours(Math.floor(override.hour), Math.round((override.hour % 1) * 60)); }
  return d;
}
export function season(d = now()) {
  const m = d.getMonth() + 1, day = d.getDate();
  if (m === 12) return { key: 'noel', name: 'Noël', base: 'hiver' };
  if (m === 10 && day >= 15) return { key: 'halloween', name: 'Halloween', base: 'automne' };
  if (m === 2 && day >= 7 && day <= 14) return { key: 'valentin', name: 'Saint-Valentin', base: 'hiver' };
  if (m >= 3 && m <= 5) return { key: 'printemps', name: 'Cerisiers', base: 'printemps' };
  if (m >= 6 && m <= 8) return { key: 'ete', name: 'Été', base: 'ete' };
  if (m >= 9 && m <= 11) return { key: 'automne', name: 'Automne', base: 'automne' };
  return { key: 'hiver', name: 'Hiver', base: 'hiver' };
}
export function dayPhase(d = now()) {
  const h = d.getHours() + d.getMinutes() / 60;
  if (h >= 7 && h < 17.5) return 'jour';
  if (h >= 17.5 && h < 20) return 'soir';
  return 'nuit';
}

/* ---------- textures dessinées ---------- */
export function canvasTex(w, h, draw, { repeat = null, srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  t.anisotropy = 4;
  return t;
}
export function woodTex(repeat = [4, 4], base = '#8a5a36') {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const plank = h / 8;
    for (let i = 0; i < 8; i++) {
      const y = i * plank, shade = (i % 3) * 8 - 8;
      g.fillStyle = `rgba(${shade > 0 ? 255 : 0},${shade > 0 ? 220 : 0},${shade > 0 ? 180 : 0},${Math.abs(shade) / 120})`;
      g.fillRect(0, y, w, plank);
      for (let k = 0; k < 18; k++) {
        g.strokeStyle = `rgba(60,30,15,${0.05 + Math.random() * 0.08})`; g.lineWidth = 1 + Math.random() * 2;
        g.beginPath(); const yy = y + Math.random() * plank; g.moveTo(0, yy);
        g.bezierCurveTo(w * .3, yy + rand(-4, 4), w * .6, yy + rand(-4, 4), w, yy + rand(-3, 3)); g.stroke();
      }
      g.fillStyle = 'rgba(30,15,8,.55)'; g.fillRect(0, y, w, 2);
      const off = (i % 2) * w / 2; g.fillRect(off + w / 4, y, 2, plank);
    }
  }, { repeat });
}
export function shojiTex() {
  return canvasTex(256, 512, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#fff6ea'); grd.addColorStop(1, '#f3e4cf');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.fillStyle = '#6b4226';
    const cols = 3, rows = 6;
    for (let i = 0; i <= cols; i++) g.fillRect(i * (w / cols) - 4, 0, 8, h);
    for (let j = 0; j <= rows; j++) g.fillRect(0, j * (h / rows) - 4, w, 8);
    g.fillRect(0, 0, w, 14); g.fillRect(0, h - 14, w, 14); g.fillRect(0, 0, 14, h); g.fillRect(w - 14, 0, 14, h);
  });
}
export function gradientTex(stops, vertical = true) {
  return canvasTex(4, 256, (g, w, h) => {
    const grd = vertical ? g.createLinearGradient(0, 0, 0, h) : g.createLinearGradient(0, 0, w, 0);
    stops.forEach(([o, c]) => grd.addColorStop(o, c)); g.fillStyle = grd; g.fillRect(0, 0, w, h);
  });
}
export function glowSprite(color = '#ff3d6e', size = 1) {
  const t = canvasTex(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, color); r.addColorStop(.25, color + 'cc'); r.addColorStop(1, color + '00');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  });
  const m = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const s = new THREE.Sprite(m); s.scale.setScalar(size); return s;
}

/* ---------- panneau holographique (canvas + boutons cliquables) ---------- */
export class Panel {
  constructor({ w = 0.6, h = 0.36, px = 768, title = '', accent = ACC, glass = true } = {}) {
    this.w = w; this.h = h; this.pw = px; this.ph = Math.round(px * h / w);
    this.canvas = document.createElement('canvas'); this.canvas.width = this.pw; this.canvas.height = this.ph;
    this.g = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas); this.tex.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.mesh.userData.panel = this; this.mesh.renderOrder = 10;
    this.title = title; this.accent = accent; this.glass = glass; this.buttons = []; this.lines = []; this.hover = -1;
  }
  set({ title, lines, buttons } = {}) {
    if (title != null) this.title = title; if (lines) this.lines = lines; if (buttons) this.buttons = buttons;
    const key = JSON.stringify([this.title, this.lines, this.buttons.map(b => [b.label, !!b.primary])]);
    if (key === this._key) return; this._key = key; this.draw();   // pas de redessin inutile
  }
  draw() {
    const g = this.g, W = this.pw, H = this.ph, s = W / 768;
    g.clearRect(0, 0, W, H);
    // fond liquide : bord lumineux + dégradé sombre teinté
    const r = 46 * s;
    g.save(); roundRect(g, 6 * s, 6 * s, W - 12 * s, H - 12 * s, r);
    const grd = g.createLinearGradient(0, 0, W, H); grd.addColorStop(0, 'rgba(70,20,44,.9)'); grd.addColorStop(1, 'rgba(18,10,22,.92)');
    g.fillStyle = grd; g.fill();
    g.lineWidth = 4 * s; g.strokeStyle = this.accent; g.shadowColor = this.accent; g.shadowBlur = 18 * s; g.stroke(); g.restore();
    // reflet
    g.fillStyle = 'rgba(255,255,255,.22)'; roundRect(g, 54 * s, 20 * s, W * .3, 9 * s, 5 * s); g.fill();
    let y = 74 * s;
    if (this.title) { g.fillStyle = '#ff8aa0'; g.font = `800 ${40 * s}px Manrope,system-ui,sans-serif`; g.fillText(this.title, 40 * s, y); y += 22 * s; }
    g.font = `500 ${30 * s}px Manrope,system-ui,sans-serif`; g.fillStyle = '#f3eaf1';
    for (const line of this.lines) { y += 40 * s; wrapText(g, line, 40 * s, y, W - 80 * s, 36 * s, (ny) => { y = ny; }); }
    // boutons en goutte
    const bh = 70 * s, by = H - bh - 28 * s; let bx = 40 * s;
    this._rects = [];
    g.font = `800 ${28 * s}px Manrope,system-ui,sans-serif`;
    for (let i = 0; i < this.buttons.length; i++) {
      const b = this.buttons[i], tw = g.measureText(b.label).width + 56 * s;
      if (bx + tw > W - 30 * s) { bx = 40 * s; }
      const rowY = by - (this._rowOf(i, s, W) * (bh + 14 * s));
      this._rects.push({ x: bx, y: rowY, w: tw, h: bh });
      g.save(); roundRect(g, bx, rowY, tw, bh, bh / 2);
      if (b.primary || i === this.hover) { const bg = g.createLinearGradient(0, rowY, 0, rowY + bh); bg.addColorStop(0, '#ff9ab0'); bg.addColorStop(.55, '#ff3d6e'); bg.addColorStop(1, '#a3123b'); g.fillStyle = bg; }
      else g.fillStyle = 'rgba(255,255,255,.13)';
      g.fill(); if (b.primary || i === this.hover) { g.fillStyle = 'rgba(255,255,255,.45)'; roundRect(g, bx + tw * .14, rowY + 6 * s, tw * .34, 7 * s, 4 * s); g.fill(); }
      g.fillStyle = '#fff'; g.fillText(b.label, bx + 28 * s, rowY + bh / 2 + 10 * s); g.restore();
      bx += tw + 14 * s;
    }
    this.tex.needsUpdate = true;
  }
  _rowOf(i, s, W) { // range les boutons en lignes, la dernière en bas
    const g = this.g; g.font = `800 ${28 * s}px Manrope,system-ui,sans-serif`;
    const rows = []; let x = 40 * s, row = 0;
    for (let k = 0; k < this.buttons.length; k++) { const tw = g.measureText(this.buttons[k].label).width + 56 * s; if (x + tw > W - 30 * s) { row++; x = 40 * s; } rows.push(row); x += tw + 14 * s; }
    const last = rows[rows.length - 1] || 0; return last - rows[i];
  }
  // uv (0..1) -> index de bouton
  hit(uv) {
    if (!this._rects) return -1;
    const x = uv.x * this.pw, y = (1 - uv.y) * this.ph;
    return this._rects.findIndex(r => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
  }
  setHover(i) { if (i !== this.hover) { this.hover = i; this.draw(); } }
  press(i) { const b = this.buttons[i]; if (b && b.onClick) b.onClick(); }
}
export function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
export function wrapText(g, text, x, y, maxW, lh, setY) {
  const words = String(text).split(' '); let line = '';
  for (const w of words) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { g.fillText(line, x, y); line = w; y += lh; } else line = t; }
  g.fillText(line, x, y); setY(y);
}
export function textSprite(text, { size = 0.12, color = '#fff', font = 800, glow = ACC } = {}) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); const fs = 96;
  g.font = `${font} ${fs}px Manrope,system-ui,sans-serif`; const w = Math.ceil(g.measureText(text).width) + 60;
  c.width = w; c.height = fs + 60; g.font = `${font} ${fs}px Manrope,system-ui,sans-serif`;
  g.shadowColor = glow; g.shadowBlur = 24; g.fillStyle = color; g.textBaseline = 'middle'; g.fillText(text, 30, c.height / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size * w / c.height, size), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
  return m;
}

/* ---------- voix (synthèse du navigateur, en français) ---------- */
let voice = null;
function pickVoice() {
  try {
    const vs = speechSynthesis.getVoices().filter(v => /^fr/i.test(v.lang));
    const FEM = /denise|eloise|vivienne|hortense|julie|amélie|amelie|audrey|marie|aurélie|aurelie|léa|lea\b|celine|céline|chantal|sylvie|female|femme|google fran/i, MALE = /paul|henri|thomas|claude|remi|rémi|antoine|guillaume|\bmale\b|homme/i;
    const score = v => (FEM.test(v.name) ? 10 : 0) - (MALE.test(v.name) ? 20 : 0) + (/natural|online|neural|premium|enhanced/i.test(v.name) ? 5 : 0) + (/fr-FR/i.test(v.lang) ? 2 : 0);
    voice = vs.sort((a, b) => score(b) - score(a))[0] || null;
  } catch (e) {}
}
if (typeof speechSynthesis !== 'undefined') { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
export const voiceCfg = { volume: store.get('voiceVol', 0.9), muted: false };
export function say(text, { pitch = 1.35, rate = 1.04 } = {}) {
  try {
    if (voiceCfg.muted || typeof speechSynthesis === 'undefined') return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.lang = 'fr-FR'; if (voice) u.voice = voice;
    u.pitch = pitch; u.rate = rate; u.volume = voiceCfg.volume; speechSynthesis.speak(u);
  } catch (e) {}
}

/* ---------- toast (mode navigateur) ---------- */
let tt = 0;
export function toast(msg) {
  const e = document.getElementById('toast'); if (!e) return;
  e.textContent = msg; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 3200);
}
