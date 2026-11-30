// Objets qu'on prend en main : on les attrape, on les lance, ils retombent (petite physique maison).
// + panier de basket (dribble, tirs, score commenté par Rubby)
// + gourde (boire en vrai = boire dans le jeu)
// + livres qu'on ouvre et dont on tourne les pages (scans ou texte).
import * as THREE from 'three';
import { canvasTex, store, say, toast, rand } from './util.js';
import { ANCH, COLL, WATER } from './layout.js';

const G = -9.8;
import { GRAB } from './world.js';
const GRAB_PROPS = [...GRAB];

export class Play {
  constructor(app) {
    this.app = app; this.items = []; this.meshes = [];
    this.score = store.get('basket', { total: 0, best: 0 }); this.streak = 0;
    this._hoop(); this._ball(); this._bottle(); this._book();
    app.world.propsReady.then(() => {
      for (const o of app.world.props.children) if (GRAB_PROPS.includes(o.userData.prop)) this.add(o, { kind: 'prop' });
    });
  }

  /* ---------- enregistrer un objet préhensible ---------- */
  add(obj, { kind = 'prop', bounce = 0.3, onDrop = null } = {}) {
    obj.matrixAutoUpdate = true; obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj), c = box.getCenter(new THREE.Vector3());
    const it = { obj, kind, bounce, onDrop, vel: new THREE.Vector3(), held: null, sleep: true,
      bottom: obj.position.y - box.min.y, radius: Math.max(0.06, box.getSize(new THREE.Vector3()).length() / 2), center: c.sub(obj.position), last: new THREE.Vector3(), hist: [] };
    obj.traverse(o => { if (o.isMesh) { o.userData.grab = it; this.meshes.push(o); } });
    this.items.push(it); return it;
  }
  hitMeshes() { return this.meshes; }

  /* ---------- prise et lâcher ---------- */
  holdPoint(p, out = new THREE.Vector3()) {
    const I = this.app.input;
    if (p.kind === 'hand') { const a = I.joint(p, 'index-finger-tip'), b = I.joint(p, 'thumb-tip'); if (a && b) return out.copy(a).add(b).multiplyScalar(0.5); }
    if (p.kind === 'controller') return p.grip.getWorldPosition(out);
    I.updateMouseRay(); return out.copy(p.ray.origin).addScaledVector(p.ray.direction, 0.55);
  }
  grab(p, it) {
    if (it.held) return false;
    it.held = p; it.sleep = false; it.vel.set(0, 0, 0); it.hist = [];
    const hp = this.holdPoint(p); it.offset = it.obj.position.clone().sub(hp);
    if (p.kind !== 'controller' && p.kind !== 'hand') it.offset.set(0, -0.05, 0);
    else if (it.offset.length() > 0.25) it.offset.setLength(0.05);
    this.app.input.pulse && this.app.input.pulse(p, 0.3, 30);
    if (it.kind === 'bottle') this._bottleGrab(it);
    return true;
  }
  release(p) {
    for (const it of this.items) if (it.held === p) {
      it.held = null;
      if (p.kind === 'mouse' || p.kind === 'touch') {   // à la souris : on lance droit devant (pratique pour tirer au panier)
        const d = p.ray.direction.clone(); it.vel.copy(d.multiplyScalar(it.kind === 'ball' ? 6.2 : 3)).add(new THREE.Vector3(0, it.kind === 'ball' ? 2.6 : 1, 0));
      } else if (it.hist.length > 2) {                     // au casque : la vitesse réelle de la main
        const a = it.hist[0], b = it.hist[it.hist.length - 1], dt = Math.max(1e-3, b.t - a.t);
        it.vel.copy(b.p).sub(a.p).divideScalar(dt).multiplyScalar(1.15);
      }
      it.sleep = false;
    }
  }

  /* ---------- panier de basket (salle de jeu, mur de droite) ---------- */
  _hoop() {
    const W = this.app.world, g = new THREE.Group(), H = ANCH.hoop; g.position.set(H.x, 0, H.z); g.rotation.y = H.face; W.root.add(g); this.hoopG = g;   // panier réglementaire : cercle à 3,05 m
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: .25, roughness: .05 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.05, 0.03), glass); board.position.set(0, 3.4, 0.0); g.add(board);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.84, 1.09, 0.02), W.mat.gold); frame.position.set(0, 3.4, -0.025); frame.scale.set(1, 1, 0.5); g.add(frame);
    const sq = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.24), new THREE.MeshBasicMaterial({ map: canvasTex(128, 96, gg => { gg.strokeStyle = '#ffc455'; gg.lineWidth = 6; gg.strokeRect(6, 6, 116, 84); }), transparent: true })); sq.scale.setScalar(1.75); sq.position.set(0, 3.25, 0.02); g.add(sq);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.012, 8, 32), new THREE.MeshStandardMaterial({ color: 0xff7a1a, metalness: .6, roughness: .3 })); rim.scale.setScalar(1.15); rim.rotation.x = Math.PI / 2; rim.position.set(0, 3.05, 0.38); g.add(rim);
    // filet
    const net = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.13, 0.3, 16, 3, true), new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: .7 })); net.scale.setScalar(1.15); net.position.set(0, 2.88, 0.38); g.add(net); this.net = net;
    // tableau des scores
    this.scoreTex = canvasTex(256, 96, () => {}); const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.19), new THREE.MeshBasicMaterial({ map: this.scoreTex, transparent: true })); sc.position.set(0, 4.15, 0.02); g.add(sc);
    this._drawScore();
    g.updateMatrixWorld(true); this.rimC = rim.getWorldPosition(new THREE.Vector3()); this.rimR = 0.23;
    this.boardZ = board.getWorldPosition(new THREE.Vector3()).z + 0.02;
  }
  _drawScore() {
    const c = this.scoreTex.image, g = c.getContext('2d'); g.clearRect(0, 0, 256, 96);
    g.fillStyle = 'rgba(20,12,4,.8)'; g.fillRect(0, 0, 256, 96); g.strokeStyle = '#ffc455'; g.lineWidth = 3; g.strokeRect(2, 2, 252, 92);
    g.fillStyle = '#ffc455'; g.font = '800 22px Manrope,system-ui,sans-serif'; g.fillText('PANIERS', 14, 30); g.fillText('RECORD', 150, 30);
    g.fillStyle = '#fff'; g.font = '800 46px Manrope,system-ui,sans-serif'; g.fillText(String(this.streak), 14, 80); g.fillText(String(this.score.best), 150, 80);
    this.scoreTex.needsUpdate = true;
  }
  _ball() {
    const tex = canvasTex(512, 256, (g, w, h) => {
      g.fillStyle = '#e0661c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .08})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
      g.strokeStyle = '#2a1408'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
      for (const x of [w / 4, w * 3 / 4]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
      g.beginPath(); g.ellipse(0, h / 2, w * 0.12, h / 2, 0, -Math.PI / 2, Math.PI / 2); g.stroke(); g.beginPath(); g.ellipse(w / 2, h / 2, w * 0.12, h / 2, 0, -Math.PI / 2, Math.PI / 2); g.stroke(); g.beginPath(); g.ellipse(w, h / 2, w * 0.12, h / 2, 0, Math.PI / 2, Math.PI * 1.5); g.stroke();
    });
    this.ballR = 0.11;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(this.ballR, 28, 18), new THREE.MeshStandardMaterial({ map: tex, roughness: .7 }));
    this.ballR = 0.12; ball.scale.setScalar(0.12 / 0.11); ball.position.set(ANCH.ball[0], this.ballR, ANCH.ball[1]); this.app.world.root.add(ball);
    this.ball = this.add(ball, { kind: 'ball', bounce: 0.78 }); this.ball.radius = this.ballR; this.ball.bottom = this.ballR; this.ball.center.set(0, 0, 0);
  }

  /* ---------- la gourde (calée sur ta vraie gourde) ---------- */
  _bottle() {
    const W = this.app.world, g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.037, 0.2, 24), new THREE.MeshStandardMaterial({ color: 0xf2ece2, metalness: .3, roughness: .35 })); body.position.y = 0.1; g.add(body);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.04, 20), W.mat.gold); cap.position.y = 0.22; g.add(cap);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0375, 0.0375, 0.02, 24), W.mat.gold); band.position.y = 0.06; g.add(band);
    const pos = store.get('bottlePos3', [ANCH.desk[0] + 1.05, ANCH.desk[1], ANCH.desk[2] + 0.2]); g.position.fromArray(pos); W.root.add(g);
    this.bottle = this.add(g, { kind: 'bottle', bounce: 0.15 }); this.sips = store.get('sips', { day: new Date().toDateString(), n: 0 });
    this.drinkT = 0;
  }
  _bottleGrab() {}
  calibrateBottle() {   // « ma vraie gourde est ici » : on pose la main dessus et on valide
    const I = this.app.input, p = I.xr.find(q => q.active && q.handedness === 'right') || I.xr.find(q => q.active);
    if (!p) { toast('Mets le casque pour caler la gourde'); return; }
    const hp = this.holdPoint(p); hp.y = Math.max(0, hp.y - 0.1);
    this.bottle.obj.position.copy(hp); this.bottle.sleep = true; this.bottle.vel.set(0, 0, 0);
    store.set('bottlePos3', hp.toArray()); toast('Gourde calée sur la vraie');
  }
  _drinkCheck(dt) {
    const it = this.bottle; if (!it.held) { this.drinkT = 0; return; }
    const head = this.app.camera.getWorldPosition(new THREE.Vector3()); const mouth = head.add(new THREE.Vector3(0, -0.1, 0));
    const d = it.obj.position.clone().add(new THREE.Vector3(0, 0.15, 0)).distanceTo(mouth);
    if (d < 0.16) { this.drinkT += dt; if (this.drinkT > 1.0 && !this.drank) { this.drank = true; this._sip(); } } else { this.drinkT = 0; if (d > 0.3) this.drank = false; }
  }
  _sip() {
    const today = new Date().toDateString(); if (this.sips.day !== today) this.sips = { day: today, n: 0 };
    this.sips.n++; store.set('sips', this.sips); this.lastSip = Date.now();
    const R = this.app.rubby; R.idle = 0;
    R.say(this.sips.n === 1 ? 'Vous buvez, maître. C’est parfait, continuez comme ça.' : `Gorgée n°${this.sips.n} aujourd’hui. Je suis fière de vous.`, { buttons: [] });
  }

  /* ---------- livre : on l'ouvre et on tourne les pages ---------- */
  _book() {
    const W = this.app.world;
    const cover = canvasTex(256, 340, (g, w, h) => { g.fillStyle = '#8a1424'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ffc455'; g.lineWidth = 6; g.strokeRect(14, 14, w - 28, h - 28); g.fillStyle = '#ffc455'; g.font = '800 30px Manrope,system-ui,sans-serif'; g.textAlign = 'center'; g.fillText('Le carnet', w / 2, 140); g.fillText('de Rubby', w / 2, 180); g.font = '500 18px Manrope,system-ui,sans-serif'; g.fillText('Lire', w / 2, 260); });
    const book = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.03, 0.23), [new THREE.MeshStandardMaterial({ color: 0xf4ecd8 }), new THREE.MeshStandardMaterial({ color: 0xf4ecd8 }), new THREE.MeshStandardMaterial({ map: cover }), new THREE.MeshStandardMaterial({ color: 0x8a1424 }), new THREE.MeshStandardMaterial({ color: 0xf4ecd8 }), new THREE.MeshStandardMaterial({ color: 0x8a1424 })]);
    book.position.set(...ANCH.book); book.position.y += 0.015; book.rotation.y = 0.4; W.root.add(book); book.userData.book = 'carnet'; this.bookMesh = book; this.meshes.push(book);
    // le lecteur : un grand livre ouvert qui flotte devant toi
    this.reader = new THREE.Group(); this.reader.visible = false; this.app.scene.add(this.reader);
    const PW = 0.36, PH = 0.48; this.pageW = PW;
    this.left = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), new THREE.MeshBasicMaterial({ map: canvasTex(720, 960, () => {}), side: THREE.DoubleSide })); this.left.position.x = -PW / 2; this.reader.add(this.left);
    this.right = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), new THREE.MeshBasicMaterial({ map: canvasTex(720, 960, () => {}), side: THREE.DoubleSide })); this.right.position.x = PW / 2; this.reader.add(this.right);
    const pg = new THREE.PlaneGeometry(PW, PH); pg.translate(PW / 2, 0, 0);
    this.flip = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ map: canvasTex(720, 960, () => {}), side: THREE.DoubleSide })); this.flip.position.z = 0.002; this.flip.visible = false; this.reader.add(this.flip);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(PW * 2 + 0.04, PH + 0.04), new THREE.MeshBasicMaterial({ color: 0x8a1424 })); back.position.z = -0.003; this.reader.add(back);
    for (const m of [this.left, this.right, back]) { m.userData.reader = true; this.meshes.push(m); }
    this.closeBtn = new THREE.Mesh(new THREE.CircleGeometry(0.03, 20), new THREE.MeshBasicMaterial({ map: canvasTex(64, 64, g => { g.fillStyle = '#ff3d6e'; g.beginPath(); g.arc(32, 32, 30, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.moveTo(20, 20); g.lineTo(44, 44); g.moveTo(44, 20); g.lineTo(20, 44); g.stroke(); }), transparent: true }));
    this.closeBtn.position.set(PW + 0.04, PH / 2 + 0.04, 0.01); this.closeBtn.userData.readerClose = true; this.reader.add(this.closeBtn); this.meshes.push(this.closeBtn);
    this.pages = null; this.bookId = null;
  }
  async openBook(id = 'carnet') {
    this.bookId = id; this.page = store.get('page_' + id, 0);
    this.pages = await this._loadPages(id);
    const cam = this.app.camera, h = cam.getWorldPosition(new THREE.Vector3()), d = new THREE.Vector3(); cam.getWorldDirection(d); d.y = 0; d.normalize();
    this.reader.position.copy(h).addScaledVector(d, 0.6); this.reader.position.y = h.y - 0.12;
    this.reader.lookAt(h.x, this.reader.position.y + 0.15, h.z); this.reader.visible = true; this._show();
    this.app.rubby.say('Bonne lecture, maître. Je garde votre page.', { buttons: [] });
  }
  closeBook() { this.reader.visible = false; }
  async _loadPages(id) {
    // un dossier assets/books/<id>/ avec livre.json = { "titre": "...", "pages": ["001.jpg", ...] } (tes scans)
    try { const r = await fetch(`assets/books/${id}/livre.json`, { cache: 'no-store' }); if (r.ok) { const j = await r.json(); return j.pages.map(f => ({ img: `assets/books/${id}/${f}` })); } } catch (e) {}
    return CARNET.map(t => ({ text: t }));
  }
  _drawPage(mesh, page, num) {
    const tex = mesh.material.map, c = tex.image, g = c.getContext('2d'), w = c.width, h = c.height;
    g.fillStyle = '#fbf6ea'; g.fillRect(0, 0, w, h);
    if (!page) { tex.needsUpdate = true; return; }
    if (page.img) {
      const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => { const s = Math.min(w / im.width, h / im.height); g.drawImage(im, (w - im.width * s) / 2, (h - im.height * s) / 2, im.width * s, im.height * s); tex.needsUpdate = true; }; im.src = page.img;
    } else {
      const [title, ...body] = page.text.split('\n');
      g.fillStyle = '#8a1424'; g.font = '800 54px Georgia,serif'; g.fillText(title, 56, 120);
      g.fillStyle = '#2a2018'; g.font = '400 38px Georgia,serif'; let y = 200;
      for (const para of body) { const words = para.split(' '); let line = ''; for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (g.measureText(t).width > w - 112) { g.fillText(line, 56, y); y += 52; line = wd; } else line = t; } if (line) g.fillText(line, 56, y); y += 58; }
    }
    g.fillStyle = '#9a8a70'; g.font = '400 24px Georgia,serif'; g.fillText(String(num + 1), w / 2 - 8, h - 40);
    tex.needsUpdate = true;
  }
  _show() { const P = this.pages || []; this._drawPage(this.left, P[this.page], this.page); this._drawPage(this.right, P[this.page + 1], this.page + 1); store.set('page_' + this.bookId, this.page); }
  turn(dir) {
    const P = this.pages || []; const np = this.page + dir * 2; if (np < 0 || np >= P.length) return;
    // animation : la page se soulève et tourne
    this.flipT = 0; this.flipDir = dir; this.flip.visible = true;
    const src = dir > 0 ? this.right : this.left; this.flip.material.map.image.getContext('2d').drawImage(src.material.map.image, 0, 0); this.flip.material.map.needsUpdate = true;
    this.flip.rotation.y = dir > 0 ? 0 : Math.PI; this.page = np; this._show();
    this.app.input.pulse && this.app.input.pulse(this.app.input.rightXR || this.app.input.mouse, 0.2, 20);
  }
  readerClick(hit) {
    if (hit.object === this.closeBtn) { this.closeBook(); return; }
    const local = this.reader.worldToLocal(hit.point.clone()); this.turn(local.x >= 0 ? 1 : -1);
  }

  /* ---------- boucle ---------- */
  update(dt, t) {
    const W = this.app.world, I = this.app.input;
    for (const it of this.items) {
      const o = it.obj;
      if (it.held) {
        const hp = this.holdPoint(it.held); o.position.copy(hp).add(it.offset);
        it.hist.push({ p: o.position.clone(), t }); while (it.hist.length > 6) it.hist.shift();
        continue;
      }
      if (it.sleep) continue;
      it.vel.y += G * dt; o.position.addScaledVector(it.vel, dt);
      if (it.kind === 'ball') o.rotation.x += it.vel.z * dt / this.ballR, o.rotation.z -= it.vel.x * dt / this.ballR;
      // sol et meubles plats
      let floorY = 0;
      for (const s of W.surfaces) if (o.position.x > s.x0 && o.position.x < s.x1 && o.position.z > s.z0 && o.position.z < s.z1 && o.position.y - it.bottom >= s.y - 0.05) floorY = Math.max(floorY, s.y);
      if (o.position.y - it.bottom < floorY) {
        o.position.y = floorY + it.bottom;
        if (it.vel.y < 0) { const v = -it.vel.y; it.vel.y = v * it.bounce; it.vel.x *= 0.9; it.vel.z *= 0.9; if (it.kind === 'ball' && v > 1.2) this.app.sfx && this.app.sfx('tick'); }
        if (Math.abs(it.vel.y) < 0.25 && it.vel.lengthSq() < 0.05) { it.vel.set(0, 0, 0); it.sleep = true; if (it.kind === 'bottle') store.set('bottlePos3', o.position.toArray()); }
      }
      // murs
      this._walls(it);
      const ceil = o.position.z > -8 ? 4.0 : 30; if (o.position.y > ceil) { o.position.y = ceil; it.vel.y = -Math.abs(it.vel.y) * 0.3; }
      if (it.kind === 'ball') this._ballHoop(it, dt);
    }
    // dribble : une main qui frappe la balle vers le bas
    if (this.app.renderer.xr.isPresenting) for (const p of I.xr) {
      if (!p.active || this.ball.held) continue;
      const hp = this.holdPoint(p), prev = this['_prev' + p.id]; this['_prev' + p.id] = hp.clone(); if (!prev) continue;
      const v = hp.clone().sub(prev).divideScalar(Math.max(dt, 1e-3));
      if (hp.distanceTo(this.ball.obj.position) < this.ballR + 0.07 && v.y < -0.6) { this.ball.sleep = false; this.ball.vel.set(v.x * 0.5, Math.min(-2, v.y * 1.4), v.z * 0.5); I.pulse && I.pulse(p, 0.25, 25); }
    }
    this._drinkCheck(dt);
    // page qui tourne
    if (this.flip.visible) { this.flipT += dt / 0.45; const k = Math.min(1, this.flipT), e = k * k * (3 - 2 * k); this.flip.rotation.y = this.flipDir > 0 ? -Math.PI * e : Math.PI * (1 - e); if (k >= 1) this.flip.visible = false; }
    if (this.netT > 0) { this.netT -= dt; this.net.scale.y = 1 + Math.sin(this.netT * 30) * 0.15 * this.netT; }
  }
  // murs, garde-corps, meubles hauts : la balle rebondit ; dans l'eau elle flotte
  _walls(it) {
    const p = it.obj.position, r = (it.radius || 0.1) * 0.7;
    for (const c of COLL) {
      if (c[5] === 'water') continue;
      if (p.y - r > c[4]) continue;
      if (p.x < c[0] - r || p.x > c[2] + r || p.z < c[1] - r || p.z > c[3] + r) continue;
      if (c[5] !== 'wall' && c[4] < 1.0 && p.y > c[4] - 0.05) continue;     // posée dessus : géré par les surfaces
      const pen = [[p.x - (c[0] - r), 'x', -1], [(c[2] + r) - p.x, 'x', 1], [p.z - (c[1] - r), 'z', -1], [(c[3] + r) - p.z, 'z', 1]].sort((a, b) => a[0] - b[0])[0];
      p[pen[1]] += pen[2] * pen[0]; if (Math.sign(it.vel[pen[1]]) !== pen[2]) it.vel[pen[1]] *= -0.5;
    }
    for (const w of WATER) if (p.x > w.x0 && p.x < w.x1 && p.z > w.z0 && p.z < w.z1 && p.y < w.y + 0.02) { it.vel.y += (w.y - p.y) * 40 * 0.016; it.vel.multiplyScalar(0.97); it.sleep = false; }
  }
  _ballHoop(it, dt) {
    const p = it.obj.position, r = this.ballR;
    // panneau : rebond
    if (p.z < this.boardZ + r && p.z > this.boardZ - 0.3 && p.y > 2.85 && p.y < 3.95 && Math.abs(p.x - this.rimC.x) < 0.92) { p.z = this.boardZ + r; it.vel.z = Math.abs(it.vel.z) * 0.6; }
    // cercle : rebond sur l'anneau
    const dx = p.x - this.rimC.x, dz = p.z - this.rimC.z, dh = Math.hypot(dx, dz), dy = p.y - this.rimC.y;
    const ringD = Math.hypot(dh - this.rimR, dy);
    if (ringD < r + 0.012) { const n = new THREE.Vector3((dh - this.rimR) * dx / (dh || 1), dy, (dh - this.rimR) * dz / (dh || 1)).normalize(); const vn = it.vel.dot(n); if (vn < 0) it.vel.addScaledVector(n, -1.7 * vn); p.addScaledVector(n, r + 0.012 - ringD); }
    // panier : la balle traverse l'anneau vers le bas
    const wasAbove = it._prevY > this.rimC.y; it._prevY = p.y;
    if (wasAbove && p.y <= this.rimC.y && dh < this.rimR - r * 0.4 && it.vel.y < 0) this._scored();
  }
  _scored() {
    this.streak++; this.score.total++; if (this.streak > this.score.best) this.score.best = this.streak; store.set('basket', this.score); this._drawScore(); this.netT = 1;
    const R = this.app.rubby; R.idle = 0; R.swayT = 4;
    const lines = ['Panier ! Bravo, maître !', 'Encore un ! Vous êtes en feu.', 'Parfait, en plein dans le filet.', `${this.streak} d’affilée, impressionnant !`];
    R.say(this.streak > 3 ? lines[3] : lines[Math.min(this.streak - 1, 2)], { buttons: [] });
  }
}

// Le carnet de Rubby : mode d'emploi en attendant tes scans
const CARNET = [
  'Le carnet de Rubby\nBienvenue dans la bibliothèque, maître.\nTouchez la moitié droite du livre pour tourner la page, la moitié gauche pour revenir en arrière. La croix rose ferme le livre. Je retiens toujours la page où vous vous êtes arrêté.',
  'Vos propres livres\nPour lire vos scans ici, il suffit d’un dossier par livre dans assets/books, avec les images des pages dans l’ordre (001.jpg, 002.jpg…) et un petit fichier livre.json qui donne le titre et la liste des pages.\nDemandez-moi, je m’occupe de tout ranger.',
  'Le panier de basket\nDans la salle de jeu, prenez la balle, dribblez en la frappant vers le sol, et tirez. Le panneau compte vos paniers d’affilée et garde votre record.',
  'La gourde\nVotre gourde est sur le bureau. Posez la vraie gourde au même endroit et calez-la depuis la montre. Quand vous buvez en vrai, vous buvez aussi ici, et je compte vos gorgées de la journée.',
  'Les objets\nLa tasse, les coussins, la manette, le casque, la sphère dorée… Presque tout ce qui est petit se prend en main, se lance et retombe. Si quelque chose tombe par terre, je ne dirai rien. Enfin presque.',
  'À bientôt\nJe range ce carnet ici. Revenez me voir quand vous voulez, je suis toujours dans l’appartement.\n— Rubby'
];
