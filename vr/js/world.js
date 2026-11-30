// L'appartement de Rubby : 5 pièces mi-japonaises mi-futuristes, baie vitrée sur une ville de nuit,
// lumière selon l'heure réelle, décor selon la saison et les fêtes.
import * as THREE from 'three';
import { canvasTex, woodTex, shojiTex, gradientTex, glowSprite, rand, season, dayPhase, now, textSprite } from './util.js';

export const ROOMS = {
  bureau:  { name: 'Bureau',          spot: [-6, -2.2], look: 0,             rubby: [-5.2, -3.4] },
  the:     { name: 'Coin thé',        spot: [0, -0.6],  look: 0,             rubby: [0.7, -3.2] },
  salon:   { name: 'Salon',           spot: [0, 0.6],   look: Math.PI,       rubby: [1.0, 2.2] },
  biblio:  { name: 'Bibliothèque',    spot: [-5.0, 0.9], look: Math.PI,      rubby: [-7.2, 3.9] },
  atelier: { name: 'Atelier',         spot: [5.6, 1.4], look: Math.PI,       rubby: [7.2, 2.6] },
  jeu:     { name: 'Salle de jeu',    spot: [6, -1.6],  look: 0,             rubby: [7.4, -3.6] }
};

const W = 18, D = 12, H = 3.2; // x de -9 à 9, z de -6 à 6

export class World {
  constructor(scene) {
    this.scene = scene; this.root = new THREE.Group(); scene.add(this.root);
    this.anim = []; this.seasonal = new THREE.Group(); this.root.add(this.seasonal);
    this.floorMeshes = []; this.screens = {};
    this._materials(); this._lights(); this._shell(); this._partitions(); this._outside();
    this._bureau(); this._the(); this._salon(); this._biblio(); this._atelier(); this._jeu(); this._lanterns();
    this.refresh();
  }

  /* ---------- matériaux ---------- */
  _materials() {
    this.mat = {
      floor: new THREE.MeshStandardMaterial({ map: woodTex([6, 4], '#9a6a42'), roughness: .65, metalness: 0 }),
      darkWood: new THREE.MeshStandardMaterial({ map: woodTex([2, 2], '#4a2a17'), roughness: .7 }),
      wood: new THREE.MeshStandardMaterial({ map: woodTex([1, 1], '#b9895c'), roughness: .6 }),
      plaster: new THREE.MeshStandardMaterial({ color: 0xe9dccb, roughness: .95 }),
      shoji: new THREE.MeshStandardMaterial({ map: shojiTex(), roughness: .9, side: THREE.DoubleSide, emissive: 0xffe2b8, emissiveIntensity: .12 }),
      red: new THREE.MeshStandardMaterial({ color: 0xc81d3f, roughness: .55 }),
      cushion: new THREE.MeshStandardMaterial({ color: 0x8e1430, roughness: .8 }),
      cream: new THREE.MeshStandardMaterial({ color: 0xf4e6d4, roughness: .85 }),
      metal: new THREE.MeshStandardMaterial({ color: 0x2a2530, roughness: .35, metalness: .7 }),
      glass: new THREE.MeshPhysicalMaterial({ color: 0x9fb4d8, roughness: .05, transparent: true, opacity: .12, metalness: 0, depthWrite: false }),
      neonPink: new THREE.MeshBasicMaterial({ color: 0xff3d6e }),
      neonCyan: new THREE.MeshBasicMaterial({ color: 0x4fd3ff }),
      holo: new THREE.MeshBasicMaterial({ color: 0xff6f93, transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      tatami: new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#b9b277'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 3) { g.fillStyle = `rgba(80,90,30,${.08 + Math.random() * .08})`; g.fillRect(0, y, w, 1); } g.fillStyle = '#3d4a2a'; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 10, w, 10); }), roughness: .9 })
    };
  }
  box(w, h, d, mat, x, y, z, parent = this.root) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); parent.add(m); return m; }
  cyl(rt, rb, h, mat, x, y, z, seg = 16, parent = this.root) { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); m.position.set(x, y, z); parent.add(m); return m; }

  /* ---------- lumières ---------- */
  _lights() {
    this.hemi = new THREE.HemisphereLight(0xffe9d6, 0x2a1a24, 1.1); this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff1dd, 1.2); this.sun.position.set(-4, 8, -10); this.scene.add(this.sun);
    this.lampLights = [];
    for (const [x, z] of [[-6, -3], [0, 3], [6, 3]]) { const l = new THREE.PointLight(0xffb86b, 1.4, 9, 1.6); l.position.set(x, 2.6, z); this.scene.add(l); this.lampLights.push(l); }
  }

  /* ---------- murs, sol, plafond, baie vitrée ---------- */
  _shell() {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), this.mat.floor); floor.rotation.x = -Math.PI / 2; this.root.add(floor);
    floor.userData.floor = true; this.floorMeshes.push(floor); this.floor = floor;
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: woodTex([3, 2], '#b08458'), roughness: .8, emissive: 0x2a1408, emissiveIntensity: .35 })); ceil.rotation.x = Math.PI / 2; ceil.position.y = H; this.root.add(ceil);
    for (let x = -8; x <= 8; x += 2) this.box(0.16, 0.18, D, this.mat.darkWood, x, H - 0.09, 0);
    // murs (fond, gauche, droite)
    const back = new THREE.Mesh(new THREE.PlaneGeometry(W, H), this.mat.plaster); back.position.set(0, H / 2, D / 2); back.rotation.y = Math.PI; this.root.add(back);
    const left = new THREE.Mesh(new THREE.PlaneGeometry(D, H), this.mat.plaster); left.position.set(-W / 2, H / 2, 0); left.rotation.y = Math.PI / 2; this.root.add(left);
    const right = new THREE.Mesh(new THREE.PlaneGeometry(D, H), this.mat.plaster); right.position.set(W / 2, H / 2, 0); right.rotation.y = -Math.PI / 2; this.root.add(right);
    // plinthes et liserés néon (touche futuriste)
    this.box(W, 0.12, 0.04, this.mat.darkWood, 0, 0.06, D / 2 - 0.02); this.box(0.04, 0.12, D, this.mat.darkWood, -W / 2 + 0.02, 0.06, 0); this.box(0.04, 0.12, D, this.mat.darkWood, W / 2 - 0.02, 0.06, 0);
    this.neons = [
      this.box(W - 0.4, 0.025, 0.025, this.mat.neonPink, 0, H - 0.22, D / 2 - 0.06),
      this.box(0.025, 0.025, D - 0.4, this.mat.neonCyan, -W / 2 + 0.06, H - 0.22, 0),
      this.box(0.025, 0.025, D - 0.4, this.mat.neonPink, W / 2 - 0.06, H - 0.22, 0)
    ];
    // baie vitrée : montants en bois + verre
    const z = -D / 2;
    this.box(W, 0.2, 0.2, this.mat.darkWood, 0, 0.1, z); this.box(W, 0.24, 0.2, this.mat.darkWood, 0, H - 0.12, z);
    for (let x = -9; x <= 9; x += 3) this.box(0.1, H, 0.14, this.mat.darkWood, x, H / 2, z);
    this.box(W, 0.06, 0.1, this.mat.darkWood, 0, 2.3, z);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(W, H), this.mat.glass); glass.position.set(0, H / 2, z - 0.02); this.root.add(glass);
    // balcon extérieur (pour la profondeur)
    const bal = new THREE.Mesh(new THREE.PlaneGeometry(W, 2.2), new THREE.MeshStandardMaterial({ color: 0x3a3440, roughness: .8 })); bal.rotation.x = -Math.PI / 2; bal.position.set(0, -0.001, z - 1.1); this.root.add(bal);
    for (let x = -8.8; x <= 8.8; x += 0.4) this.box(0.03, 1, 0.03, this.mat.metal, x, 0.5, z - 2.15);
    this.box(W, 0.04, 0.06, this.mat.metal, 0, 1.0, z - 2.15);
  }

  /* ---------- cloisons shoji (avec passages) ---------- */
  _partitions() {
    const ph = 2.3, mk = (w, x, z, ry) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; this.root.add(g);
      const n = Math.max(1, Math.round(w / 0.9)), pw = w / n;
      for (let i = 0; i < n; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(pw - 0.02, ph - 0.1), this.mat.shoji); p.position.set(-w / 2 + pw / 2 + i * pw, ph / 2, 0); g.add(p); }
      this.box(w, 0.08, 0.08, this.mat.darkWood, 0, ph, 0, g); this.box(w, 0.06, 0.08, this.mat.darkWood, 0, 0.03, 0, g);
      this.box(0.08, ph, 0.08, this.mat.darkWood, -w / 2, ph / 2, 0, g); this.box(0.08, ph, 0.08, this.mat.darkWood, w / 2, ph / 2, 0, g);
    };
    mk(4.4, -3, -3.8, Math.PI / 2); mk(4.4, -3, 3.8, Math.PI / 2);
    mk(4.4, 3, -3.8, Math.PI / 2); mk(4.4, 3, 3.8, Math.PI / 2);
    mk(3.8, -7.1, 0, 0); mk(3.8, 7.1, 0, 0);
  }

  /* ---------- dehors : ciel, ville, tour ---------- */
  _outside() {
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(260, 32, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false }));
    this.scene.add(this.sky);
    // étoiles
    const sp = []; for (let i = 0; i < 700; i++) { const t = Math.random() * Math.PI * 2, p = Math.random() * 0.45 + 0.06, r = 240; sp.push(r * Math.cos(t) * Math.cos(p), r * Math.sin(p), r * Math.sin(t) * Math.cos(p)); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.2, sizeAttenuation: false, transparent: true, opacity: .8 }));
    this.scene.add(this.stars);
    this.moon = glowSprite('#fff4dc', 26); this.moon.position.set(-60, 90, -200); this.scene.add(this.moon);
    // fenêtres allumées de la ville (texture partagée)
    this.winTex = canvasTex(64, 128, (g, w, h) => {
      g.fillStyle = '#141220'; g.fillRect(0, 0, w, h);
      for (let y = 4; y < h; y += 8) for (let x = 3; x < w; x += 7) {
        const on = Math.random() < .42; g.fillStyle = on ? ['#ffd9a0', '#ffe9c4', '#ff9ab0', '#9fe7ff'][Math.floor(Math.random() * 4)] : '#1f1c2c'; g.fillRect(x, y, 4, 5);
      }
    }, { repeat: [1, 1] });
    const bMat = new THREE.MeshStandardMaterial({ map: this.winTex, emissiveMap: this.winTex, emissive: 0xffffff, emissiveIntensity: 1, roughness: .9, color: 0x6a6478 });
    const N = 260, city = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), bMat, N), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    let i = 0;
    while (i < N) {
      const x = rand(-140, 140), z = rand(-170, -24); if (Math.abs(x) < 10 && z > -40) continue;
      const w = rand(5, 14), d = rand(5, 14), hgt = rand(8, 60) * (1 - Math.abs(x) / 260) + (z < -100 ? rand(10, 50) : 0);
      p.set(x, hgt / 2 - 18, z); s.set(w, hgt, d); m.compose(p, q, s); city.setMatrixAt(i++, m);
    }
    this.city = city; this.scene.add(city);
    // une tour en treillis (générique), rouge et blanche
    const tower = new THREE.Group(); tower.position.set(46, -18, -150); this.scene.add(tower); this.tower = tower;
    const tMat = new THREE.MeshBasicMaterial({ color: 0xff4d4d }), wMat = new THREE.MeshBasicMaterial({ color: 0xfff2ea });
    for (let k = 0; k < 10; k++) { const r0 = 7 - k * 0.65, r1 = 7 - (k + 1) * 0.65; const seg = new THREE.Mesh(new THREE.CylinderGeometry(Math.max(r1, .3), r0, 9, 4, 1, true), k % 2 ? wMat : tMat); seg.position.y = 4.5 + k * 9; seg.material.wireframe = true; tower.add(seg); }
    const tip = glowSprite('#ffffff', 8); tip.position.y = 96; tower.add(tip); this.towerTip = tip;
    // fond lointain peint
    this.backdrop = new THREE.Mesh(new THREE.CylinderGeometry(200, 200, 90, 48, 1, true, Math.PI * 0.6, Math.PI * 0.8), new THREE.MeshBasicMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false,
      map: canvasTex(2048, 256, (g, w, h) => { g.clearRect(0, 0, w, h); let x = 0; while (x < w) { const bw = rand(14, 50), bh = rand(30, 170); g.fillStyle = `rgb(${18 + Math.random() * 14},${16 + Math.random() * 10},${34 + Math.random() * 18})`; g.fillRect(x, h - bh, bw, bh); for (let yy = h - bh + 6; yy < h - 4; yy += 7) for (let xx = x + 3; xx < x + bw - 3; xx += 6) if (Math.random() < .3) { g.fillStyle = Math.random() < .2 ? '#ff7fa0' : '#ffd9a0'; g.fillRect(xx, yy, 2, 3); } x += bw + rand(0, 6); } }) }));
    this.backdrop.position.y = 12; this.scene.add(this.backdrop);
  }

  /* ---------- bureau ---------- */
  _bureau() {
    const x = -6, z = -4.3;
    this.box(2.2, 0.05, 0.9, this.mat.wood, x, 0.75, z);
    for (const [dx, dz] of [[-1, -.38], [1, -.38], [-1, .38], [1, .38]]) this.box(0.05, 0.75, 0.05, this.mat.metal, x + dx, 0.375, z + dz);
    // trois écrans
    const scr = (w, h, ox, ry, key) => {
      const g = new THREE.Group(); g.position.set(x + ox, 1.18, z - 0.25); g.rotation.y = ry; this.root.add(g);
      this.box(w + 0.04, h + 0.04, 0.03, this.mat.metal, 0, 0, -0.01, g);
      const tex = canvasTex(512, Math.round(512 * h / w), () => {}); const mm = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex })); mm.position.z = 0.006; g.add(mm);
      this.box(0.04, 0.4, 0.04, this.mat.metal, 0, -h / 2 - 0.2, -0.02, g);
      this.screens[key] = { tex, canvas: tex.image, w, h, mesh: mm };
    };
    scr(0.62, 0.36, -0.68, 0.35, 'left'); scr(0.8, 0.45, 0, 0, 'main'); scr(0.62, 0.36, 0.68, -0.35, 'right');
    this.drawScreen('main', ['Mon PC', 'Hors ligne', 'Relie Rubby Mobile pour voir ton PC ici.']);
    this.drawScreen('left', ['Sécurité', 'Rien à signaler', 'Rubby surveille.']);
    this.drawScreen('right', ['Code', 'rubby-vr / main.js', 'const rubby = new Kitsune();']);
    // clavier holographique (posé sur le vrai, plus tard)
    const kb = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.15), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
      map: canvasTex(512, 168, (g, w, h) => { g.strokeStyle = '#ff6f93'; g.lineWidth = 2; g.shadowColor = '#ff3d6e'; g.shadowBlur = 8; for (let r = 0; r < 4; r++) for (let c = 0; c < 13; c++) g.strokeRect(10 + c * 38 + (r % 2) * 8, 10 + r * 38, 32, 30); }) }));
    kb.rotation.x = -Math.PI / 2; kb.position.set(x, 0.78, z + 0.15); this.root.add(kb);
    const mouse = new THREE.Mesh(new THREE.CircleGeometry(0.03, 24), this.mat.holo); mouse.rotation.x = -Math.PI / 2; mouse.position.set(x + 0.36, 0.78, z + 0.16); this.root.add(mouse);
    this._chair(x, z + 0.8, Math.PI);
  }
  drawScreen(key, [title, big, small], tone = '#ff3d6e') {
    const s = this.screens[key]; if (!s) return; const c = s.canvas, g = c.getContext('2d'), w = c.width, h = c.height;
    const grd = g.createLinearGradient(0, 0, w, h); grd.addColorStop(0, '#1c0f22'); grd.addColorStop(1, '#0a0710'); g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.fillStyle = tone; g.fillRect(0, 0, w, 6);
    g.fillStyle = '#ff8aa0'; g.font = '800 30px Manrope,system-ui,sans-serif'; g.fillText(title, 24, 52);
    g.fillStyle = '#ffffff'; g.font = '800 44px Manrope,system-ui,sans-serif'; g.fillText(big, 24, 118);
    g.fillStyle = '#c9bcc6'; g.font = '500 24px Manrope,system-ui,sans-serif'; g.fillText(small, 24, 162);
    s.tex.needsUpdate = true;
  }
  _chair(x, z, ry) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; this.root.add(g);
    this.box(0.5, 0.08, 0.5, this.mat.cushion, 0, 0.48, 0, g); this.box(0.5, 0.6, 0.07, this.mat.cushion, 0, 0.82, -0.24, g);
    this.cyl(0.03, 0.03, 0.44, this.mat.metal, 0, 0.22, 0, 8, g); this.cyl(0.28, 0.28, 0.03, this.mat.metal, 0, 0.02, 0, 16, g);
  }

  /* ---------- coin thé + sakura magique + jardin zen ---------- */
  _the() {
    const tat = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), this.mat.tatami); tat.rotation.x = -Math.PI / 2; tat.position.set(0, 0.005, -3.2); this.root.add(tat);
    this.box(1.1, 0.05, 0.75, this.mat.darkWood, 0, 0.34, -3.2); for (const dx of [-.48, .48]) for (const dz of [-.3, .3]) this.box(0.05, 0.32, 0.05, this.mat.darkWood, dx, 0.16, -3.2 + dz);
    for (const [dx, dz] of [[0, -0.75], [0, 0.75]]) this.box(0.6, 0.08, 0.6, this.mat.cushion, dx, 0.04, -3.2 + dz);
    this.cyl(0.06, 0.05, 0.12, this.mat.cream, -0.2, 0.43, -3.2, 12); this.cyl(0.035, 0.03, 0.06, this.mat.cream, 0.12, 0.4, -3.1, 10); this.cyl(0.035, 0.03, 0.06, this.mat.cream, 0.22, 0.4, -3.3, 10);
    // sakura magique (toujours en fleur, pétales lumineux)
    const tree = new THREE.Group(); tree.position.set(2.0, 0, -4.7); this.root.add(tree);
    const bark = new THREE.MeshStandardMaterial({ color: 0x4a2c22, roughness: .9 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.13, 1.6, 8), bark); trunk.position.y = 0.8; trunk.rotation.z = 0.08; tree.add(trunk);
    for (const [a, l] of [[0.7, .9], [-0.6, .8], [0.2, .7]]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, l, 6), bark); b.position.set(Math.sin(a) * l / 2, 1.5 + Math.cos(a) * l / 3, 0); b.rotation.z = -a; tree.add(b); }
    const blossom = new THREE.MeshStandardMaterial({ color: 0xffb7cc, emissive: 0xff6f93, emissiveIntensity: .35, roughness: .8, flatShading: true });
    const ico = new THREE.IcosahedronGeometry(0.28, 0);
    for (let k = 0; k < 16; k++) { const c = new THREE.Mesh(ico, blossom); c.position.set(rand(-0.8, 0.8), rand(1.6, 2.4), rand(-0.6, 0.6)); c.scale.setScalar(rand(.7, 1.3)); tree.add(c); }
    const pot = this.cyl(0.4, 0.32, 0.35, this.mat.darkWood, 0, 0.175, 0, 16, tree);
    this.innerPetals = this._particles(160, new THREE.Box3(new THREE.Vector3(0.6, 0.1, -5.6), new THREE.Vector3(3.2, 2.6, -3.6)), 0xffb7cc, 0.035, 0.18, true);
    // jardin zen
    const sand = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.2), new THREE.MeshStandardMaterial({ roughness: 1, map: canvasTex(256, 172, (g, w, h) => { g.fillStyle = '#ece6da'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(150,140,120,.5)'; g.lineWidth = 2; for (let y = 8; y < h; y += 10) { g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x / 20) * 2); g.stroke(); } }) }));
    sand.rotation.x = -Math.PI / 2; sand.position.set(-2.0, 0.012, -4.9); this.root.add(sand);
    const stone = new THREE.MeshStandardMaterial({ color: 0x55525a, roughness: .9, flatShading: true });
    for (const [sx, sz, sc] of [[-2.4, -5.1, .18], [-1.7, -4.7, .12], [-2.1, -4.6, .08]]) { const r = new THREE.Mesh(new THREE.DodecahedronGeometry(sc, 0), stone); r.position.set(sx, sc * .6, sz); this.root.add(r); }
  }

  /* ---------- salon : canapé + grand écran ---------- */
  _salon() {
    const z = 2.3;
    this.box(2.4, 0.42, 0.9, this.mat.red, 0, 0.21, z); this.box(2.4, 0.6, 0.22, this.mat.red, 0, 0.62, z - 0.38);
    this.box(0.22, 0.58, 0.9, this.mat.red, -1.2, 0.29, z); this.box(0.22, 0.58, 0.9, this.mat.red, 1.2, 0.29, z);
    for (const dx of [-0.6, 0.6]) this.box(1.05, 0.12, 0.7, this.mat.cushion, dx, 0.48, z + 0.05);
    this.box(1.2, 0.04, 0.6, this.mat.darkWood, 0, 0.42, 3.7); for (const dx of [-.5, .5]) this.box(0.04, 0.4, 0.5, this.mat.darkWood, dx, 0.2, 3.7);
    const rug = new THREE.Mesh(new THREE.CircleGeometry(1.8, 40), new THREE.MeshStandardMaterial({ color: 0x5a1426, roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.006, 3.4); this.root.add(rug);
    // grand écran au mur du fond
    const tex = canvasTex(1024, 576, () => {}); const tv = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.8), new THREE.MeshBasicMaterial({ map: tex }));
    tv.position.set(0, 1.55, 5.94); tv.rotation.y = Math.PI; this.root.add(tv); this.box(3.3, 1.9, 0.05, this.mat.metal, 0, 1.55, 5.97);
    this.screens.tv = { tex, canvas: tex.image, mesh: tv };
    this.drawTV('Coin canapé', 'Tes clips et vidéos s’afficheront ici');
  }
  drawTV(title, sub) {
    const s = this.screens.tv, g = s.canvas.getContext('2d'), w = s.canvas.width, h = s.canvas.height;
    const grd = g.createLinearGradient(0, 0, w, h); grd.addColorStop(0, '#3a0d22'); grd.addColorStop(1, '#0b0710'); g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ff3d6e'; g.beginPath(); g.moveTo(w / 2 - 60, h / 2 - 80); g.lineTo(w / 2 + 60, h / 2 - 80); g.lineTo(w / 2 + 100, h / 2 - 30); g.lineTo(w / 2, h / 2 + 90); g.lineTo(w / 2 - 100, h / 2 - 30); g.closePath(); g.fill();
    g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '800 54px Manrope,system-ui,sans-serif'; g.fillText(title, w / 2, h / 2 + 170);
    g.fillStyle = '#c9bcc6'; g.font = '500 30px Manrope,system-ui,sans-serif'; g.fillText(sub, w / 2, h / 2 + 220); g.textAlign = 'left';
    s.tex.needsUpdate = true;
  }

  /* ---------- bibliothèque ---------- */
  _biblio() {
    const shelfAt = (x, z, ry, w) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; this.root.add(g);
      this.box(w, 2.6, 0.04, this.mat.darkWood, 0, 1.3, -0.17, g);
      for (let k = 0; k < 6; k++) this.box(w, 0.04, 0.36, this.mat.darkWood, 0, 0.1 + k * 0.48, 0, g);
      this.box(0.04, 2.6, 0.36, this.mat.darkWood, -w / 2, 1.3, 0, g); this.box(0.04, 2.6, 0.36, this.mat.darkWood, w / 2, 1.3, 0, g);
      const cols = [0x8e1430, 0x2b4a6b, 0x3d5a3a, 0xc9a25a, 0x5a2b5e, 0xe8dcc4, 0x1f1f2a, 0xff6f93];
      const geo = new THREE.BoxGeometry(1, 1, 1), N = Math.floor(w / 0.045) * 5;
      const inst = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: .8 }), N), m = new THREE.Matrix4(), col = new THREE.Color();
      let i = 0;
      for (let k = 0; k < 5; k++) { let bx = -w / 2 + 0.06; while (bx < w / 2 - 0.06 && i < N) { const bw = rand(0.025, 0.05), bh = rand(0.28, 0.4); m.compose(new THREE.Vector3(bx + bw / 2, 0.12 + k * 0.48 + bh / 2, 0.02), new THREE.Quaternion(), new THREE.Vector3(bw, bh, rand(.22, .3))); inst.setMatrixAt(i, m); inst.setColorAt(i, col.setHex(cols[Math.floor(Math.random() * cols.length)])); bx += bw + 0.003; i++; if (Math.random() < .04) bx += 0.12; } }
      inst.count = i; g.add(inst);
    };
    shelfAt(-8.78, 3.3, Math.PI / 2, 4.6); shelfAt(-6, 5.8, Math.PI, 3.4);
    // fauteuil + lampe
    const ax = -5.6, az = 3.4; this.box(0.8, 0.4, 0.8, this.mat.cushion, ax, 0.2, az); this.box(0.8, 0.6, 0.18, this.mat.cushion, ax, 0.6, az + 0.32); this.box(0.16, 0.55, 0.8, this.mat.cushion, ax - 0.4, 0.3, az); this.box(0.16, 0.55, 0.8, this.mat.cushion, ax + 0.4, 0.3, az);
    this.cyl(0.02, 0.02, 1.5, this.mat.metal, ax + 0.75, 0.75, az + 0.2, 8); const shade = this.cyl(0.12, 0.2, 0.22, new THREE.MeshBasicMaterial({ color: 0xffd9a0 }), ax + 0.75, 1.55, az + 0.2, 16);
    // futon de Rubby pour ses siestes
    this.box(1.0, 0.1, 2.0, this.mat.cream, -7.6, 0.05, 1.3); this.box(0.6, 0.12, 0.35, new THREE.MeshStandardMaterial({ color: 0xffb7cc, roughness: .9 }), -7.6, 0.16, 0.5);
  }

  /* ---------- atelier : établi + réserve ---------- */
  _atelier() {
    const x = 6, z = 3.4;
    this.box(2.0, 0.08, 1.0, this.mat.darkWood, x, 0.9, z); for (const dx of [-.92, .92]) for (const dz of [-.42, .42]) this.box(0.06, 0.9, 0.06, this.mat.metal, x + dx, 0.45, z + dz);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.37, 48), this.mat.holo); ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.945, z); this.root.add(ring); this.benchRing = ring;
    this.benchTop = new THREE.Vector3(x, 0.95, z);
    // réserve (vitrines sur le mur de droite)
    const vit = new THREE.Group(); vit.position.set(8.78, 0, 3.0); vit.rotation.y = -Math.PI / 2; this.root.add(vit); this.vitrine = vit;
    this.box(3.0, 2.2, 0.04, this.mat.darkWood, 0, 1.25, -0.2, vit);
    for (let k = 0; k < 3; k++) this.box(3.0, 0.04, 0.4, this.mat.darkWood, 0, 0.55 + k * 0.7, 0, vit);
    const g2 = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 2.2), this.mat.glass); g2.position.set(0, 1.25, 0.21); vit.add(g2);
    this.vitrineSlots = []; for (let k = 0; k < 3; k++) for (let c = 0; c < 4; c++) this.vitrineSlots.push(new THREE.Vector3(-1.1 + c * 0.73, 0.78 + k * 0.7, 0.02));
    const label = textSprite('Réserve', { size: 0.12 }); label.position.set(0, 2.5, 0); vit.add(label);
  }

  /* ---------- salle de jeu ---------- */
  _jeu() {
    const x = 6.4, z = -4.3;
    this.box(1.8, 0.05, 0.8, this.mat.metal, x, 0.75, z); for (const dx of [-.85, .85]) this.box(0.05, 0.75, 0.7, this.mat.metal, x + dx, 0.375, z);
    const tex = canvasTex(768, 300, (g, w, h) => { const grd = g.createLinearGradient(0, 0, w, 0); grd.addColorStop(0, '#2b0a3d'); grd.addColorStop(1, '#07224a'); g.fillStyle = grd; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '800 46px Manrope,system-ui,sans-serif'; g.fillText('Salle de jeu', 40, 120); g.fillStyle = '#9fe7ff'; g.font = '500 26px Manrope,system-ui,sans-serif'; g.fillText('Tes jeux PC se lanceront d’ici', 40, 170); });
    tex.wrapS = THREE.RepeatWrapping; tex.repeat.x = -1; const geo = new THREE.CylinderGeometry(2.2, 2.2, 0.5, 32, 1, true, Math.PI - 0.38, 0.76); const scr = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide }));
    scr.position.set(x, 1.2, z + 1.9); this.root.add(scr);
    this._chair(x, z + 0.85, Math.PI);
    const bean = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 12), new THREE.MeshStandardMaterial({ color: 0x4fd3ff, roughness: .9 })); bean.scale.y = 0.6; bean.position.set(8.0, 0.27, -1.6); this.root.add(bean);
    this.rgb = []; for (let k = 0; k < 6; k++) { const b = this.box(0.03, 0.03, 0.9, new THREE.MeshBasicMaterial({ color: 0xff3d6e }), 8.94, 0.4 + k * 0.4, -3.6); this.rgb.push(b); }
    const poster = textSprite('RUBBY', { size: 0.4 }); poster.position.set(8.9, 1.9, -2.2); poster.rotation.y = -Math.PI / 2; this.root.add(poster);
  }

  /* ---------- lanternes en papier ---------- */
  _lanterns() {
    this.lanternMat = new THREE.MeshStandardMaterial({ color: 0xffe2b8, emissive: 0xffb86b, emissiveIntensity: 1.2, roughness: .9 });
    for (const [x, z] of [[-6, -3], [-1.4, -3], [1.4, -3], [0, 3], [-6, 3], [6, 3], [6, -3]]) {
      this.cyl(0.005, 0.005, 0.5, this.mat.metal, x, H - 0.25, z, 4);
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), this.lanternMat); l.scale.y = 1.25; l.position.set(x, H - 0.75, z); this.root.add(l);
      this.cyl(0.11, 0.11, 0.04, this.mat.darkWood, x, H - 0.48, z, 12); this.cyl(0.11, 0.11, 0.04, this.mat.darkWood, x, H - 1.02, z, 12);
    }
  }

  /* ---------- particules (pétales, neige, feuilles) ---------- */
  _particles(n, box, color, size, speed, drift, parent = this.root) {
    const pos = new Float32Array(n * 3), vel = [];
    for (let i = 0; i < n; i++) { pos[i * 3] = rand(box.min.x, box.max.x); pos[i * 3 + 1] = rand(box.min.y, box.max.y); pos[i * 3 + 2] = rand(box.min.z, box.max.z); vel.push(rand(.4, 1)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color, size, transparent: true, opacity: .9, depthWrite: false });
    const pts = new THREE.Points(g, mat); parent.add(pts);
    const sys = { pts, box, vel, speed, drift };
    this.anim.push((dt, t) => {
      const a = g.attributes.position.array;
      for (let i = 0; i < n; i++) {
        a[i * 3 + 1] -= vel[i] * speed * dt;
        if (drift) { a[i * 3] += Math.sin(t * 0.7 + i) * 0.12 * dt; a[i * 3 + 2] += Math.cos(t * 0.5 + i * 1.3) * 0.08 * dt; }
        if (a[i * 3 + 1] < box.min.y) { a[i * 3 + 1] = box.max.y; a[i * 3] = rand(box.min.x, box.max.x); a[i * 3 + 2] = rand(box.min.z, box.max.z); }
      }
      g.attributes.position.needsUpdate = true;
    });
    return sys;
  }

  /* ---------- saison, fête, heure ---------- */
  refresh() {
    const d = now(), s = season(d), ph = dayPhase(d);
    this.seasonKey = s.key; this.phase = ph;
    // ciel
    const skies = {
      jour: [[0, '#5aa0e6'], [.55, '#a9cff3'], [1, '#f3e7da']],
      soir: [[0, '#2a2a6e'], [.45, '#c4577a'], [.7, '#ff9a6b'], [1, '#ffd2a0']],
      nuit: [[0, '#05060f'], [.5, '#0e1030'], [1, '#2a1b3d']]
    };
    this.sky.material.map = gradientTex(skies[ph]); this.sky.material.needsUpdate = true;
    this.stars.visible = ph === 'nuit'; this.moon.visible = ph !== 'jour';
    this.city.material.emissiveIntensity = ph === 'jour' ? 0.15 : ph === 'soir' ? 0.8 : 1.3;
    this.city.material.color.set(ph === 'jour' ? 0x9aa3b8 : 0x6a6478);
    this.backdrop.material.opacity = ph === 'jour' ? 0.55 : 1;
    this.hemi.intensity = ph === 'jour' ? 1.25 : ph === 'soir' ? 0.8 : 0.45;
    this.sun.intensity = ph === 'jour' ? 1.4 : ph === 'soir' ? 0.6 : 0.15;
    this.sun.color.set(ph === 'soir' ? 0xffa36b : ph === 'nuit' ? 0x8aa0ff : 0xfff1dd);
    this.lampLights.forEach(l => l.intensity = ph === 'jour' ? 0.5 : ph === 'soir' ? 1.4 : 2.0);
    this.lanternMat.emissiveIntensity = ph === 'jour' ? 0.4 : 1.3;
    this.scene.fog = new THREE.Fog(ph === 'jour' ? 0xc8d8ec : ph === 'soir' ? 0x5a3a5a : 0x0d0b1c, 60, 230);
    // décor de saison (dehors + intérieur)
    this.root.remove(this.seasonal); this.seasonal = new THREE.Group(); this.root.add(this.seasonal);
    this.anim = this.anim.filter(f => !f.seasonal);
    const outside = new THREE.Box3(new THREE.Vector3(-14, -2, -26), new THREE.Vector3(14, 10, -6.4));
    const addAnim = sys => { const f = this.anim[this.anim.length - 1]; f.seasonal = true; return sys; };
    if (s.base === 'hiver') addAnim(this._particles(900, outside, 0xffffff, 0.06, 0.8, true, this.seasonal));
    if (s.base === 'printemps') addAnim(this._particles(500, outside, 0xffb7cc, 0.08, 0.5, true, this.seasonal));
    if (s.base === 'automne') addAnim(this._particles(300, outside, 0xd2502a, 0.1, 0.6, true, this.seasonal));
    if (s.key === 'noel') this._noel();
    if (s.key === 'halloween') this._halloween();
    if (s.key === 'valentin') this._valentin();
    if (s.key === 'ete' && ph === 'nuit') this._fireworks();
  }
  _noel() {
    const G = this.seasonal, x = -2.2, z = 4.9;
    const green = new THREE.MeshStandardMaterial({ color: 0x1f5a34, roughness: .8, flatShading: true });
    for (let k = 0; k < 4; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.75 - k * 0.15, 0.7, 10), green); c.position.set(x, 0.55 + k * 0.42, z); G.add(c); }
    this.cyl(0.08, 0.1, 0.3, this.mat.darkWood, x, 0.15, z, 8, G);
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), new THREE.MeshBasicMaterial({ color: 0xffd36b })); star.position.set(x, 2.25, z); G.add(star);
    const lights = []; const cols = [0xff3d6e, 0xffd36b, 0x4fd3ff, 0xffffff];
    for (let k = 0; k < 40; k++) { const a = k * 0.9, hgt = 0.45 + (k / 40) * 1.6, r = 0.72 * (1 - (k / 40) * 0.85); const b = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshBasicMaterial({ color: cols[k % 4] })); b.position.set(x + Math.cos(a) * r, hgt, z + Math.sin(a) * r); G.add(b); lights.push(b); }
    // guirlande sur la baie vitrée
    for (let k = 0; k < 60; k++) { const gx = -8.8 + k * 0.3; const b = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: cols[k % 4] })); b.position.set(gx, H - 0.35 - Math.abs(Math.sin(k * 0.52)) * 0.18, -5.9); G.add(b); lights.push(b); }
    const f = (dt, t) => lights.forEach((b, i) => b.visible = Math.sin(t * 3 + i * 1.7) > -0.6); f.seasonal = true; this.anim.push(f);
    // couronne
    const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.07, 8, 24), green); wreath.position.set(0, 1.6, 5.9); wreath.rotation.y = Math.PI; wreath.position.x = 2.4; G.add(wreath);
    const bow = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), this.mat.red); bow.position.set(2.4, 1.36, 5.85); G.add(bow);
  }
  _halloween() {
    const G = this.seasonal; const orange = new THREE.MeshStandardMaterial({ color: 0xff7a1a, emissive: 0xff5a00, emissiveIntensity: .5, roughness: .7 });
    for (const [x, z] of [[-1.6, -1.2], [1.6, -1.2], [-3.6, 0.8], [3.6, 0.8], [0, 4.6]]) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), orange); p.scale.y = 0.8; p.position.set(x, 0.16, z); G.add(p); const face = glowSprite('#ffd36b', 0.25); face.position.set(x, 0.2, z + 0.15); G.add(face); }
    this.scene.fog.color.set(0x2b0f3a);
  }
  _valentin() {
    const G = this.seasonal; const heartShape = new THREE.Shape(); heartShape.moveTo(0, 0.25); heartShape.bezierCurveTo(0, 0.3, -0.05, 0.4, -0.2, 0.4); heartShape.bezierCurveTo(-0.45, 0.4, -0.45, 0.12, -0.45, 0.12); heartShape.bezierCurveTo(-0.45, 0, -0.3, -0.15, 0, -0.35); heartShape.bezierCurveTo(0.3, -0.15, 0.45, 0, 0.45, 0.12); heartShape.bezierCurveTo(0.45, 0.12, 0.45, 0.4, 0.2, 0.4); heartShape.bezierCurveTo(0.05, 0.4, 0, 0.3, 0, 0.25);
    const geo = new THREE.ShapeGeometry(heartShape), mat = new THREE.MeshBasicMaterial({ color: 0xff3d6e, side: THREE.DoubleSide, transparent: true, opacity: .85 });
    const hearts = []; for (let k = 0; k < 24; k++) { const h = new THREE.Mesh(geo, mat); h.scale.setScalar(rand(.15, .3)); h.position.set(rand(-8, 8), rand(0.5, 3), rand(-5.5, 5.5)); G.add(h); hearts.push(h); }
    const f = (dt, t) => hearts.forEach((h, i) => { h.position.y += Math.sin(t + i) * 0.002; h.rotation.y = t * 0.6 + i; }); f.seasonal = true; this.anim.push(f);
  }
  _fireworks() {
    const G = this.seasonal, bursts = [];
    const f = (dt, t) => {
      if (Math.random() < dt * 0.6) { const n = 80, pos = new Float32Array(n * 3), v = []; const c = new THREE.Vector3(rand(-60, 60), rand(30, 60), rand(-120, -60)); for (let i = 0; i < n; i++) { pos.set([c.x, c.y, c.z], i * 3); v.push(new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(rand(8, 14))); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const p = new THREE.Points(g, new THREE.PointsMaterial({ color: [0xff3d6e, 0xffd36b, 0x4fd3ff][Math.floor(Math.random() * 3)], size: 0.9, transparent: true })); G.add(p); bursts.push({ p, v, life: 0 }); }
      for (let k = bursts.length - 1; k >= 0; k--) { const b = bursts[k]; b.life += dt; const a = b.p.geometry.attributes.position.array; b.v.forEach((v, i) => { a[i * 3] += v.x * dt; a[i * 3 + 1] += (v.y - b.life * 4) * dt; a[i * 3 + 2] += v.z * dt; }); b.p.geometry.attributes.position.needsUpdate = true; b.p.material.opacity = Math.max(0, 1 - b.life / 2); if (b.life > 2) { G.remove(b.p); b.p.geometry.dispose(); bursts.splice(k, 1); } }
    }; f.seasonal = true; this.anim.push(f);
  }

  update(dt, t) {
    for (const f of this.anim) f(dt, t);
    if (this.benchRing) this.benchRing.rotation.z = t * 0.4;
    if (this.rgb) this.rgb.forEach((b, i) => b.material.color.setHSL(((t * 0.08) + i * 0.08) % 1, 0.9, 0.6));
    this.neons.forEach((n, i) => n.material.opacity = 1);
    if (this.towerTip) this.towerTip.material.opacity = 0.5 + 0.5 * Math.sin(t * 2);
  }
}
