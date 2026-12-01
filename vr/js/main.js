// Rubby VR — point d'entrée : rendu, VR / réalité mixte, déplacements, interactions, alertes, son.
import * as THREE from 'three';
import { Input } from './input.js';
import { World, ROOMS } from './world.js';
import { Rubby } from './rubby.js';
import { Watch } from './watch.js';
import { Atelier } from './atelier.js';
import { LinkStart } from './linkstart.js';
import { Play } from './play.js';
import { Nav } from './nav.js';
import { Ambience } from './ambience.js';
import { Deco } from './deco.js';
import { canvasTex, toast, say, voiceCfg, store, setOverride, clamp } from './util.js';

const VERSION = '3.5.0';
const $ = s => document.querySelector(s);
$('#ver').textContent = 'v' + VERSION;

/* ---------- rendu ---------- */
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor');
try { renderer.xr.setFoveation(0.6); } catch (e) {}
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.02, 600);
const rig = new THREE.Group(); rig.add(camera); scene.add(rig);
camera.position.set(0, 1.6, 0);
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

/* ---------- l'appli (partagée avec les modules) ---------- */
const app = { renderer, scene, camera, rig, ROOMS, inLink: false, fps: 60, battery: null, pc: { paired: false, online: false }, audio: { voice: store.get('vVoice', 0.9), ambience: store.get('vAmb', 0.35), muted: false } };
voiceCfg.volume = app.audio.voice;
app.input = new Input({ renderer, camera, rig, dom: canvas });
app.world = new World(scene, renderer);
app.rubby = new Rubby(scene);
app.watch = new Watch(app);
app.atelier = new Atelier(app);
app.link = new LinkStart(app);
app.play = new Play(app);
app.nav = new Nav(); app.rubby.nav = app.nav;
app.world.onFixedChange = it => app.nav.setGroup(it);
app.ambience = new Ambience(app);
app.deco = new Deco(app);
const I = app.input, W = app.world, R = app.rubby;

/* ---------- position de départ ---------- */
const look = I.look;
function placeAt(key) { const s = ROOMS[key]; rig.position.set(s.spot[0], 0, s.spot[1]); look.yaw = s.look; look.pitch = 0; rig.rotation.y = look.yaw; }
const qs0 = new URLSearchParams(location.search);
placeAt(ROOMS[qs0.get('room')] ? qs0.get('room') : 'salon');

/* ---------- déplacement ---------- */
const headWorld = (out = new THREE.Vector3()) => camera.getWorldPosition(out);
function teleportTo(x, z) {
  [x, z] = app.nav.nearestFree(x, z);
  const h = headWorld(); const dx = x - h.x, dz = z - h.z;
  rig.position.x += dx; rig.position.z += dz; clampRig(); sfx('tick');
}
function clampRig() { const h = headWorld(); const B = W.bounds, cx = clamp(h.x, B.x0, B.x1), cz = clamp(h.z, B.z0, B.z1); rig.position.x += cx - h.x; rig.position.z += cz - h.z; }
app.goRoom = key => { const s = ROOMS[key]; if (renderer.xr.isPresenting) { teleportTo(s.spot[0], s.spot[1]); } else placeAt(key); toast(s.name); };
let snapCool = 0, seated = null;
// s'asseoir : on se place sur le siège, regard vers la vue ; on se relève en marchant ou en visant le sol
function sitDown(i) {
  const [x, z, yaw, h] = W.ANCH_SEATS[i]; seated = i;
  if (renderer.xr.isPresenting) { teleportTo(x, z); rig.position.y = h + 0.78 - camera.position.y; }
  else { rig.position.set(x, 0, z); look.yaw = yaw; look.pitch = -0.05; rig.rotation.y = yaw; camera.position.y = h + 0.75; }
  toast('Assis — avance pour te lever'); sfx('tick');
}
function standUp() { if (seated == null) return; seated = null; rig.position.y = 0; camera.position.y = renderer.xr.isPresenting ? camera.position.y : 1.6; }
// marche avec collisions : on glisse le long des murs et des meubles
function walk(dx, dz) { if (seated != null) standUp(); const h = headWorld(); const [nx, nz] = app.nav.slide(h.x, h.z, dx, dz); rig.position.x += nx - h.x; rig.position.z += nz - h.z; clampRig(); }
function move(dt) {
  if (app.inLink) return;
  const xr = renderer.xr.isPresenting;
  if (!xr) {
    look.yaw -= I.lookDelta.x * 0.004; look.pitch = clamp(look.pitch - I.lookDelta.y * 0.004, -1.3, 1.3); I.lookDelta.x = I.lookDelta.y = 0;
    rig.rotation.y = look.yaw; camera.rotation.set(look.pitch, 0, 0, 'YXZ');
    const k = I.keys, f = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0), s = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    if (f || s) { const v = new THREE.Vector3(s, 0, -f).normalize().multiplyScalar(2.2 * dt).applyAxisAngle(new THREE.Vector3(0, 1, 0), look.yaw); walk(v.x, v.z); hideHelp(); }
  } else {
    const L = I.leftXR, Rr = I.rightXR;
    if (L && L.kind === 'controller') { const [ax, ay] = I.gamepadAxes(L); if (Math.abs(ax) > 0.15 || Math.abs(ay) > 0.15) { const dir = new THREE.Vector3(); camera.getWorldDirection(dir); dir.y = 0; dir.normalize(); const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)); const v = dir.multiplyScalar(-ay * 2 * dt).addScaledVector(right, ax * 2 * dt); walk(v.x, v.z); } }
    snapCool -= dt;
    if (Rr && Rr.kind === 'controller' && !app.deco.consumesStick()) { const [ax] = I.gamepadAxes(Rr); if (Math.abs(ax) > 0.6 && snapCool <= 0) { snapCool = 0.35; const h = headWorld(); rig.position.sub(h); rig.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), -Math.sign(ax) * Math.PI / 6); rig.position.add(h); rig.rotation.y -= Math.sign(ax) * Math.PI / 6; } }
  }
}

/* ---------- interactions (rayon) ---------- */
const ray = new THREE.Raycaster(); ray.far = 30;
function targets() {
  const arch = []; if (W.arch) W.arch.traverse(o => { if (o.isMesh) arch.push(o); });
  const t = [...arch, ...R.hitMeshes, ...app.atelier.parts, R.panel.mesh, app.watch.panel.mesh, app.atelier.panel.mesh];
  app.atelier.minis.forEach(g => g.traverse(o => { if (o.userData.mini && o.isMesh) t.push(o); }));
  if (app.watch.obj.visible) t.push(app.watch.face);
  t.push(...app.play.hitMeshes()); if (W.doorMeshes) t.push(...W.doorMeshes); if (W.seatMeshes && !app.deco.active) t.push(...W.seatMeshes); t.push(...app.deco.panelMeshes());
  return t.filter(o => o.visible !== false && isShown(o));
}
function isShown(o) { while (o) { if (o.visible === false) return false; o = o.parent; } return true; }
function pick(p) {
  if (p.kind === 'mouse' || p.kind === 'touch') I.updateMouseRay();
  ray.ray.copy(p.ray); const hits = ray.intersectObjects(targets(), false);
  return hits[0] || null;
}
function classify(hit) {
  if (!hit) return null; const o = hit.object, u = o.userData;
  if (u.panel) return { type: 'panel', panel: u.panel, hit };
  if (u.catalog) return { type: 'catalog', cat: u.catalog, hit };
  if (u.rubby) return { type: 'rubby', hit };
  if (u.readerClose || u.reader) return { type: 'reader', hit };
  if (u.book) return { type: 'book', id: u.book, hit };
  if (u.grab) return { type: 'grab', item: u.grab, hit };
  if (u.part) return { type: 'part', mesh: o, hit };
  if (u.mini) return { type: 'mini', id: u.mini, hit };
  if (u.watch) return { type: 'watch', hit };
  if (u.door != null) return { type: 'door', id: u.door, hit };
  if (u.seat != null) return { type: 'seat', id: u.seat, hit };
  if (u.floor) return { type: 'floor', hit };
  return null;
}
I.on('pressstart', p => {
  if (app.inLink) return; startAudio();
  const c = classify(pick(p)); p.pressInfo = c; p.grabbed = false;
  if (app.deco.active && !(c && (c.type === 'panel' || c.type === 'catalog' || c.type === 'watch'))) { p.decoPress = app.deco.pressStart(p); if (p.decoPress) return; }
  if (c && c.type === 'part' && !app.atelier.explodeGoal) { p.grabbed = app.atelier.grabStart(p, c.hit.point); if (p.kind === 'mouse' || p.kind === 'touch') I.grabbing = p.grabbed; }
  if (c && c.type === 'grab') { p.held = app.play.grab(p, c.item); if (p.kind === 'mouse' || p.kind === 'touch') I.grabbing = p.held; }
});
I.on('pressend', p => { if (p.decoPress) { app.deco.pressEnd(p); p.decoPress = false; p.justDeco = true; return; } if (p.grabbed) { app.atelier.grabEnd(p); if (p.kind === 'mouse' || p.kind === 'touch') I.grabbing = false; } if (p.held) { app.play.release(p); p.held = false; p.justThrew = true; if (p.kind === 'mouse' || p.kind === 'touch') I.grabbing = false; } });
I.on('select', p => {
  if (app.inLink) return; startAudio(); hideHelp();
  if (p.grabbed) { p.grabbed = false; return; }
  if (p.justDeco) { p.justDeco = false; return; }
  if (p.justThrew) { p.justThrew = false; return; }
  const c = classify(pick(p)); if (!c) return;
  if (c.type === 'catalog') { if (c.cat.click(c.hit.uv)) { sfx('tick'); I.pulse(p, 0.3, 30); } return; }
  if (app.deco.active && c.type === 'floor') { app.deco.deselect(); return; }
  if (c.type === 'panel') { const i = c.panel.hit(c.hit.uv); if (i >= 0) { c.panel.press(i); sfx('tick'); I.pulse(p, 0.4, 40); } return; }
  if (c.type === 'rubby') { R.talk(); R.idle = 0; return; }
  if (c.type === 'book') { app.play.openBook(c.id); return; }
  if (c.type === 'reader') { app.play.readerClick(c.hit); sfx('tick'); return; }
  if (c.type === 'part') { if (app.atelier.explodeGoal) app.atelier.select(c.mesh); return; }
  if (c.type === 'mini') { app.atelier.takeOut(c.id); return; }
  if (c.type === 'watch') { app.watch.pickFace(c.hit.uv); return; }
  if (c.type === 'door') { W.toggleDoor(c.id); sfx('tick'); return; }
  if (c.type === 'seat') { sitDown(c.id); return; }
  if (seated && c.type === 'floor') standUp();
  if (c.type === 'floor') { teleportTo(c.hit.point.x, c.hit.point.z); return; }
});
I.on('drag', p => { if (app.deco.active) app.deco.dragMove(p); });
I.on('altselect', p => { const c = classify(pick(p)); if (c && c.type === 'rubby') { R.flick(); } });
I.on('wheel', (p, dy) => { if (app.deco.active && app.deco.sel) { app.deco.wheel(dy); return; } const c = classify(pick(p)); if (c && c.type === 'part' || I.grabbing) app.atelier.wheel(dy); });
I.on('key', (p, code) => {
  if (code === 'KeyM' || code === 'Semicolon') app.watch.openHud(!app.watch.hudOpen);
  if (code === 'KeyL') app.linkStart();
  if (code === 'KeyF') R.flick();
});
// survol des panneaux (souris + rayons du casque)
const dots = I.xr.map(p => { scene.add(p.dot); return p.dot; });
function hovers() {
  for (const p of I.pointers) {
    if (p.kind === 'mouse' || p.kind === 'touch') { if (renderer.xr.isPresenting || !p.active) continue; }
    else if (!p.active) continue;
    const h = pick(p), c = classify(h);
    [R.panel, app.watch.panel, app.atelier.panel].forEach(pl => { if (!(c && c.panel === pl)) { if (pl._hoverBy === p.id) { pl.setHover(-1); pl._hoverBy = null; } } });
    if (c && c.type === 'panel') { c.panel.setHover(c.panel.hit(h.uv)); c.panel._hoverBy = p.id; }
    if (p.dot) { p.dot.visible = !!h; if (h) p.dot.position.copy(h.point); if (p.line) p.line.scale.z = h ? h.distance : 3; }
    if (p.kind === 'mouse') canvas.style.cursor = c && c.type !== 'floor' ? 'pointer' : 'grab';
  }
}

/* ---------- pichenette à la main (casque) ---------- */
const prevTips = {};
function flickCheck(dt) {
  if (!renderer.xr.isPresenting) return;
  const head = R.headWorld();
  for (const p of I.xr) {
    if (!p.active) continue;
    const tip = p.kind === 'hand' ? I.joint(p, 'index-finger-tip') : p.grip.getWorldPosition(new THREE.Vector3());
    if (!tip) continue; const prev = prevTips[p.id]; prevTips[p.id] = tip.clone(); if (!prev) continue;
    const speed = tip.distanceTo(prev) / Math.max(dt, 1e-3), d = tip.distanceTo(head);
    if (d < 0.35 && d < prev.distanceTo(head) - 0.005) R.scared();
    if (d < 0.13 && speed > 0.9 && R.mood !== 'cry') { R.flick(); I.pulse(p, 0.8, 80); }
  }
}

/* ---------- alertes ---------- */
const vigTex = canvasTex(512, 512, (g, w, h) => { const r = g.createRadialGradient(w / 2, h / 2, w * 0.18, w / 2, h / 2, w * 0.62); r.addColorStop(0, 'rgba(255,0,40,0)'); r.addColorStop(1, 'rgba(255,20,60,.95)'); g.fillStyle = r; g.fillRect(0, 0, w, h); });
const vignette = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), new THREE.MeshBasicMaterial({ map: vigTex, transparent: true, depthTest: false, depthWrite: false, opacity: 0, fog: false }));
vignette.position.z = -0.12; vignette.renderOrder = 1000; camera.add(vignette);
let alertT = 0;
app.triggerAlert = (msg = 'Maître ! Une connexion inconnue vient d’essayer d’accéder à votre PC. (Ceci est un test.)') => {
  alertT = 6; app.watch.alert(); R.alert(msg); toast('Alerte : ' + msg);
  I.xr.forEach(p => { if (p.active) { I.pulse(p, 1, 250); setTimeout(() => I.pulse(p, 1, 250), 450); } });
  sfx('alert');
};
app.callRubby = () => { R.urgent = 8; R.setMood('happy'); R.say('Me voilà, maître !'); };

/* ---------- lien avec le PC (même liaison que Rubby Mobile) ---------- */
function pcCfg() { try { return JSON.parse(localStorage.getItem('rubby.rc') || 'null'); } catch (e) { return null; } }
async function sb(path, opts = {}) { const c = pcCfg(); const r = await fetch(c.url + '/rest/v1/' + path, { ...opts, headers: { apikey: c.key, authorization: 'Bearer ' + c.key, 'content-type': 'application/json', prefer: 'return=representation', ...(opts.headers || {}) } }); return r.ok ? r.json().catch(() => null) : null; }
app.pollPC = async () => {
  const c = pcCfg(); app.pc.paired = !!c; if (!c) { W.drawScreen('main', ['Mon PC', 'Pas relié', 'Relie ton PC dans Rubby Mobile.']); return; }
  try { const r = await sb('rc_status?device=eq.' + c.device + '&select=*&order=at.desc&limit=1'); const on = !!(r && r[0] && Date.now() - new Date(r[0].at).getTime() < 15000); const info = (r && r[0] && r[0].info) || {};
    Object.assign(app.pc, { online: on, name: info.name, ping: info.ping });
    W.drawScreen('main', ['Mon PC', on ? 'En ligne' : 'Hors ligne', on ? (info.name || 'Ton PC répond') : 'Allume-le depuis Rubby Mobile'], on ? '#23c56a' : '#ff3d6e');
  } catch (e) { app.pc.online = false; }
};
app.pcCmd = async type => { const c = pcCfg(); if (!c || !app.pc.online) { toast('PC hors ligne'); return; } try { await sb('rc_cmd', { method: 'POST', body: JSON.stringify({ device: c.device, type, payload: null }) }); R.say(type === 'lock' ? 'Je verrouille votre PC.' : 'Je mets votre PC en veille.'); } catch (e) { toast('Commande non envoyée'); } };
app.pollPC(); setInterval(app.pollPC, 10000);
if (navigator.getBattery) navigator.getBattery().then(b => { const u = () => app.battery = Math.round(b.level * 100); u(); b.addEventListener('levelchange', u); }).catch(() => {});

/* ---------- aperçu des saisons (pour tester sans attendre) ---------- */
const PREVIEWS = [{ n: 'Réel', o: { date: null, hour: null } }, { n: 'Noël, nuit', o: { date: '2026-12-24', hour: 21.5 } }, { n: 'Cerisiers, jour', o: { date: '2027-04-05', hour: 11 } }, { n: 'Halloween, soir', o: { date: '2026-10-31', hour: 18.5 } }, { n: 'Été, nuit (feux d’artifice)', o: { date: '2026-07-14', hour: 22.5 } }, { n: 'Saint-Valentin', o: { date: '2027-02-14', hour: 19 } }];
let prevI = 0;
app.cyclePreview = () => { prevI = (prevI + 1) % PREVIEWS.length; setOverride(PREVIEWS[prevI].o); W.refresh(); app.watch.refreshPanel(); toast('Décor : ' + PREVIEWS[prevI].n); };

/* ---------- son : ambiance douce + petits bruitages ---------- */
let AC = null, ambGain = null;
function startAudio() {
  if (AC) return; try {
    AC = new (window.AudioContext || window.webkitAudioContext)(); ambGain = AC.createGain(); ambGain.gain.value = app.audio.muted ? 0 : app.audio.ambience * 0.25; ambGain.connect(AC.destination);
    const len = AC.sampleRate * 2, buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0); let last = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    const src = AC.createBufferSource(); src.buffer = buf; src.loop = true; const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; src.connect(lp).connect(ambGain); src.start();
    app.ambience.start(AC, ambGain);
    [220, 277.2, 329.6].forEach((f, i) => { const o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.value = f / 2; g.gain.value = 0.05; const l = AC.createOscillator(), lg = AC.createGain(); l.frequency.value = 0.07 + i * 0.03; lg.gain.value = 0.04; l.connect(lg).connect(g.gain); o.connect(g).connect(ambGain); o.start(); l.start(); });
  } catch (e) {}
}
function sfx(kind) {
  if (!AC || app.audio.muted) return; const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime; o.connect(g).connect(AC.destination);
  const v = app.audio.ambience * 0.6 + 0.1;
  if (kind === 'tick') { o.frequency.setValueAtTime(1200, t); g.gain.setValueAtTime(0.05 * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06); o.start(t); o.stop(t + 0.07); }
  if (kind === 'alert') { o.type = 'square'; [0, .25, .5].forEach(k => { o.frequency.setValueAtTime(880, t + k); o.frequency.setValueAtTime(660, t + k + .12); }); g.gain.setValueAtTime(0.06 * v, t); g.gain.linearRampToValueAtTime(0, t + 0.8); o.start(t); o.stop(t + 0.8); }
  if (kind === 'whoosh') { o.type = 'sawtooth'; o.frequency.setValueAtTime(80, t); o.frequency.exponentialRampToValueAtTime(900, t + 3.8); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05 * v, t + 2); g.gain.linearRampToValueAtTime(0, t + 4.2); o.start(t); o.stop(t + 4.3); }
}
app.sfx = sfx;
app.setAmbiance = h => { setOverride({ hour: h }); W.refresh(); app.watch.refreshPanel(); toast(h == null ? 'Heure réelle' : h < 17.5 && h >= 7 ? 'Plein jour' : h < 20 && h >= 17.5 ? 'Coucher de soleil' : 'Nuit'); };
app.setVol = (k, d) => { app.audio[k] = clamp(Math.round((app.audio[k] + d) * 10) / 10, 0, 1); store.set(k === 'voice' ? 'vVoice' : 'vAmb', app.audio[k]); voiceCfg.volume = app.audio.voice; if (ambGain) ambGain.gain.value = app.audio.muted ? 0 : app.audio.ambience * 0.25; app.watch.refreshPanel(); if (k === 'voice') say('Comme ça ?'); };
app.toggleMute = () => { app.audio.muted = !app.audio.muted; voiceCfg.muted = app.audio.muted; if (ambGain) ambGain.gain.value = app.audio.muted ? 0 : app.audio.ambience * 0.25; app.watch.refreshPanel(); };

/* ---------- séquence de lancement ---------- */
const outsideObjs = () => [W.root, W.sky, W.city, W.stars, W.moon, W.backdrop, W.tower, R.root, app.atelier.obj, app.atelier.panel.mesh];
app.setWorldVisible = v => { outsideObjs().forEach(o => { if (o) o.visible = v && !(arMode && (o === W.root || o === W.sky || o === W.city || o === W.stars || o === W.moon || o === W.backdrop || o === W.tower)); }); if (v && !arMode) W.refresh(); };
app.linkStart = () => { if (app.link.running) return; startAudio(); hideHelp(); app.link.start(() => { R.greeted = {}; }); };
$('#btnLink').onclick = () => app.linkStart();

/* ---------- entrer en VR / réalité mixte ---------- */
let arMode = false, firstXR = true;
async function enterXR(mode) {
  startAudio();
  try {
    const session = await navigator.xr.requestSession(mode, { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'] });
    arMode = mode === 'immersive-ar'; await renderer.xr.setSession(session);
    document.body.classList.add('xr');
    setAR(arMode);
    session.addEventListener('end', () => { document.body.classList.remove('xr'); setAR(false); arMode = false; camera.position.set(0, 1.6, 0); look.pitch = 0; });
    if (firstXR) { firstXR = false; setTimeout(() => app.linkStart(), 300); }
  } catch (e) { toast('Impossible d’entrer : ' + (e.message || e)); }
}
function setAR(on) {
  scene.background = null; renderer.setClearAlpha(on ? 0 : 1);
  [W.root, W.sky, W.city, W.stars, W.moon, W.backdrop, W.tower].forEach(o => { if (o) o.visible = !on; });
  scene.fog = on ? null : scene.fog;
  if (on) { // en réalité mixte : Rubby et l'atelier viennent dans ta vraie pièce
    const h = headWorld(), dir = new THREE.Vector3(); camera.getWorldDirection(dir); dir.y = 0; dir.normalize();
    R.root.position.copy(h).addScaledVector(dir, 1.3).setY(0); R.target.copy(R.root.position); R.urgent = 0; R.arAnchor = R.root.position.clone();
    app.atelier.home.copy(h).addScaledVector(dir, 0.7).add(new THREE.Vector3(0.4, -0.35, 0)); app.atelier.obj.position.copy(app.atelier.home);
    app.atelier.panel.mesh.position.copy(app.atelier.home).add(new THREE.Vector3(0, 0.4, 0)); app.atelier.panel.mesh.lookAt(h);
  } else { W.refresh(); R.arAnchor = null; app.atelier.home.copy(W.benchTop).add(new THREE.Vector3(0, 0.38, 0)); app.atelier.panel.mesh.position.copy(W.benchTop).add(W.benchPanel.offset); app.atelier.panel.mesh.rotation.set(0, W.benchPanel.rot, 0); if (!app.atelier.onWrist) app.atelier.obj.position.copy(app.atelier.home); }
}
if (navigator.xr) {
  navigator.xr.isSessionSupported('immersive-vr').then(ok => { if (ok) { $('#btnVR').hidden = false; $('#btnVR').onclick = () => enterXR('immersive-vr'); } }).catch(() => {});
  navigator.xr.isSessionSupported('immersive-ar').then(ok => { if (ok) { $('#btnAR').hidden = false; $('#btnAR').onclick = () => enterXR('immersive-ar'); } }).catch(() => {});
}

/* ---------- aide ---------- */
let helpHidden = false; function hideHelp() { if (helpHidden) return; helpHidden = true; setTimeout(() => $('#help').classList.add('hide'), 6000); }
setTimeout(hideHelp, 15000);

/* ---------- boucle ---------- */
const clock = new THREE.Timer(); let fpsAcc = 0, fpsN = 0, refreshAcc = 0, lampAcc = 1;
renderer.setAnimationLoop(() => {
  clock.update(); const dt = Math.min(clock.getDelta(), 0.05), t = clock.getElapsed();
  fpsAcc += dt; fpsN++; if (fpsAcc > 1) { app.fps = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; }
  refreshAcc += dt; if (refreshAcc > 60) { refreshAcc = 0; W.refresh(); }   // l'heure avance : ciel et décor suivent
  I.updateXR(scene); move(dt);
  const pos = headWorld(), quat = camera.getWorldQuaternion(new THREE.Quaternion());
  W.update(dt, t); app.ambience.update(pos); if ((lampAcc += dt) > 0.5) { lampAcc = 0; W.followPlayer(pos); }
  R.update(dt, t, { pos, quat });
  app.watch.update(dt, t); app.atelier.update(dt, t); app.deco.update(dt); app.link.update(dt); app.play.update(dt, t);
  flickCheck(dt); hovers();
  if (alertT > 0) { alertT -= dt; vignette.material.opacity = (0.45 + Math.sin(t * 10) * 0.35) * Math.min(1, alertT); } else vignette.material.opacity = 0;
  renderer.render(scene, camera);
  if (!booted) { booted = true; $('#bootMsg').textContent = 'Prêt'; setTimeout(() => $('#boot').classList.add('out'), 300); }
});
let booted = false;
window.RVR = app; // pratique pour tester depuis la console
