// L'appartement de Rubby, style luxe : marbre blanc veiné d'or, LED dorées, shoji lumineux,
// baie vitrée sur Tokyo (image différente la nuit, au coucher du soleil et le jour),
// meubles 3D réels (Meshy) à leur taille réelle, décor selon la saison et les fêtes.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { canvasTex, shojiTex, gradientTex, glowSprite, rand, season, dayPhase, now, textSprite } from './util.js';

// Plan (vue de dessus) : la baie vitrée est au nord (z = -6).
//  bureau (x<-3, z<0) | pièce principale (centre, z<0) | atelier (x>3, z<0)
//  bibliothèque (x<-3, z>0) | salon (centre, z>0) | salle de jeu (x>3, z>0)
export const ROOMS = {
  bureau:  { name: 'Bureau',           spot: [-6, -1.2],  look: 0,        rubby: [-4.6, -3.4] },
  the:     { name: 'Pièce principale', spot: [0, -0.2],   look: 0,        rubby: [0.9, -2.6] },
  salon:   { name: 'Salon',            spot: [0, 1.4],    look: Math.PI,  rubby: [1.4, 3.3] },
  biblio:  { name: 'Bibliothèque',     spot: [-5.4, 1.2], look: Math.PI,  rubby: [-7.0, 3.6] },
  atelier: { name: 'Atelier',          spot: [6, -1.0],   look: 0,        rubby: [7.6, -2.8] },
  jeu:     { name: 'Salle de jeu',     spot: [6, 1.2],    look: Math.PI,  rubby: [4.4, 3.0] }
};

const W = 18, D = 12, H = 3.2; // x de -9 à 9, z de -6 à 6
const GOLD = 0xffc455;

function marbleTex(repeat = [1, 1], tiles = 0, size = 1024) {
  return canvasTex(size, size, (g, w, h) => {
    g.fillStyle = '#f3eee7'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${200 + Math.random() * 40},${190 + Math.random() * 40},${180 + Math.random() * 40},.08)`; g.fillRect(Math.random() * w, Math.random() * h, 6 + Math.random() * 30, 6 + Math.random() * 30); }
    const vein = (col, lw, n) => { for (let k = 0; k < n; k++) { g.strokeStyle = col; g.lineWidth = lw * (0.4 + Math.random()); g.beginPath(); let x = Math.random() * w, y = Math.random() * h, a = Math.random() * Math.PI * 2; g.moveTo(x, y); for (let s = 0; s < 60; s++) { a += (Math.random() - 0.5) * 0.7; x += Math.cos(a) * 14; y += Math.sin(a) * 14; g.lineTo(x, y); } g.stroke(); } };
    vein('rgba(150,140,135,.22)', 2, 14); vein('rgba(201,158,70,.75)', 2.2, 7); vein('rgba(230,190,100,.55)', 1, 10);
    if (tiles) { g.strokeStyle = 'rgba(190,170,130,.45)'; g.lineWidth = 2; for (let k = 0; k <= tiles; k++) { const p = k * w / tiles; g.beginPath(); g.moveTo(p, 0); g.lineTo(p, h); g.stroke(); g.beginPath(); g.moveTo(0, p); g.lineTo(w, p); g.stroke(); } }
  }, { repeat });
}

export class World {
  constructor(scene, renderer) {
    this.scene = scene; this.renderer = renderer; this.root = new THREE.Group(); scene.add(this.root);
    this.anim = []; this.seasonal = new THREE.Group(); this.root.add(this.seasonal);
    this.floorMeshes = []; this.screens = {}; this.ledMats = []; this.surfaces = [];
    this.city = null; this.tower = null; this.backdrop = null;
    this._env(); this._materials(); this._lights(); this._shell(); this._partitions(); this._outside();
    this._principale(); this._bureau(); this._atelier(); this._biblio(); this._salon(); this._jeu();
    this._props();
    this.refresh();
  }

  /* ---------- reflets (marbre, or) ---------- */
  _env() {
    try {
      if (!this.renderer) return;
      const pm = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
      this.scene.environmentIntensity = 0.55;
      pm.dispose();
    } catch (e) { console.warn('env', e); }
  }

  /* ---------- matériaux ---------- */
  _materials() {
    const led = c => { const m = new THREE.MeshBasicMaterial({ color: c }); this.ledMats.push(m); return m; };
    this.mat = {
      floor: new THREE.MeshStandardMaterial({ map: marbleTex([3, 2], 2), roughness: .14, metalness: 0 }),
      marble: new THREE.MeshStandardMaterial({ map: marbleTex([1, 1]), roughness: .22, metalness: 0 }),
      wall: new THREE.MeshStandardMaterial({ map: marbleTex([4, 1]), roughness: .4, metalness: 0, color: 0xfffaf2 }),
      white: new THREE.MeshStandardMaterial({ color: 0xf6f1e9, roughness: .35 }),
      ceil: new THREE.MeshStandardMaterial({ color: 0xfbf6ee, roughness: .7, emissive: 0x4a3214, emissiveIntensity: .18 }),
      gold: new THREE.MeshStandardMaterial({ color: 0xd9a845, roughness: .25, metalness: 1 }),
      shoji: new THREE.MeshStandardMaterial({ map: shojiTex(), roughness: .9, side: THREE.DoubleSide, color: 0xffffff, emissive: 0xffe6b8, emissiveIntensity: .45 }),
      glass: new THREE.MeshPhysicalMaterial({ color: 0xdfe8ff, roughness: .05, transparent: true, opacity: .08, metalness: 0, depthWrite: false }),
      ledGold: led(GOLD), ledSoft: led(0xffe2a8),
      niche: new THREE.MeshBasicMaterial({ color: 0xffe6b0 }),
      holo: new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      sand: new THREE.MeshStandardMaterial({ roughness: 1, map: canvasTex(256, 172, (g, w, h) => { g.fillStyle = '#f1ece2'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(170,150,120,.45)'; g.lineWidth = 2; for (let y = 8; y < h; y += 10) { g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x / 20) * 2); g.stroke(); } }) }),
      rug: new THREE.MeshStandardMaterial({ roughness: 1, map: canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#efe6d6'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${220 + Math.random() * 35},${205 + Math.random() * 35},${180 + Math.random() * 35},.35)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 3); } g.strokeStyle = 'rgba(201,158,70,.5)'; g.lineWidth = 3; for (let k = 0; k < 5; k++) { g.beginPath(); let x = Math.random() * w, y = 0; g.moveTo(x, y); while (y < h) { x += (Math.random() - .5) * 60; y += 40; g.lineTo(x, y); } g.stroke(); } }) }),
      bookWall: new THREE.MeshStandardMaterial({ color: 0xfbf3e4, roughness: .5, emissive: 0xffd790, emissiveIntensity: .22 })
    };
  }
  box(w, h, d, mat, x, y, z, parent = this.root) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); parent.add(m); return m; }
  cyl(rt, rb, h, mat, x, y, z, seg = 24, parent = this.root) { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); m.position.set(x, y, z); parent.add(m); return m; }
  // bloc de marbre avec liseré doré + LED dessous (meuble « flottant »)
  slab(w, h, d, x, y, z, { led = true, parent = this.root, ry = 0 } = {}) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; parent.add(g);
    this.box(w, h, d, this.mat.marble, 0, y, 0, g);
    this.box(w + 0.01, 0.02, d + 0.01, this.mat.gold, 0, y + h / 2 - 0.02, 0, g);
    if (led) this.box(w - 0.1, 0.015, d - 0.1, this.mat.ledGold, 0, y - h / 2 - 0.008, 0, g);
    if (parent === this.root) this.surfaces.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y: y + h / 2 });
    return g;
  }

  /* ---------- lumières ---------- */
  _lights() {
    this.hemi = new THREE.HemisphereLight(0xfff1dc, 0x6a5440, 1.2); this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff1dd, 1.0); this.sun.position.set(-4, 8, -10); this.scene.add(this.sun);
    this.lampLights = [];
    for (const [x, z] of [[-6, -3], [0, -3], [6, -3], [-6, 3], [0, 3], [6, 3]]) { const l = new THREE.PointLight(0xffc27a, 1.6, 8, 1.6); l.position.set(x, 2.7, z); this.scene.add(l); this.lampLights.push(l); }
  }

  /* ---------- sol, plafond à caissons lumineux, murs, baie vitrée ---------- */
  _shell() {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), this.mat.floor); floor.rotation.x = -Math.PI / 2; this.root.add(floor);
    floor.userData.floor = true; this.floorMeshes.push(floor); this.floor = floor;
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), this.mat.ceil); ceil.rotation.x = Math.PI / 2; ceil.position.y = H; this.root.add(ceil);
    // caissons : poutres blanches + LED dorées
    for (const x of [-3, 3]) { this.box(0.22, 0.24, D, this.mat.white, x, H - 0.12, 0); this.box(0.03, 0.02, D, this.mat.ledGold, x - 0.13, H - 0.2, 0); this.box(0.03, 0.02, D, this.mat.ledGold, x + 0.13, H - 0.2, 0); }
    for (const z of [0]) { this.box(W, 0.24, 0.22, this.mat.white, 0, H - 0.12, z); this.box(W, 0.02, 0.03, this.mat.ledGold, 0, H - 0.2, z - 0.13); this.box(W, 0.02, 0.03, this.mat.ledGold, 0, H - 0.2, z + 0.13); }
    for (const [cx, cz] of [[-6, -3], [0, -3], [6, -3], [-6, 3], [0, 3], [6, 3]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.2), this.mat.ledSoft); p.rotation.x = Math.PI / 2; p.position.set(cx, H - 0.005, cz); p.scale.set(1, 1, 1); this.root.add(p); const inner = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.0), this.mat.ceil); inner.rotation.x = Math.PI / 2; inner.position.set(cx, H - 0.01, cz); this.root.add(inner); }
    // murs en marbre clair
    const back = new THREE.Mesh(new THREE.PlaneGeometry(W, H), this.mat.wall); back.position.set(0, H / 2, D / 2); back.rotation.y = Math.PI; this.root.add(back);
    const left = new THREE.Mesh(new THREE.PlaneGeometry(D, H), this.mat.wall); left.position.set(-W / 2, H / 2, 0); left.rotation.y = Math.PI / 2; this.root.add(left);
    const right = new THREE.Mesh(new THREE.PlaneGeometry(D, H), this.mat.wall); right.position.set(W / 2, H / 2, 0); right.rotation.y = -Math.PI / 2; this.root.add(right);
    // plinthes dorées + LED au ras du sol
    this.box(W, 0.06, 0.03, this.mat.gold, 0, 0.03, D / 2 - 0.02); this.box(0.03, 0.06, D, this.mat.gold, -W / 2 + 0.02, 0.03, 0); this.box(0.03, 0.06, D, this.mat.gold, W / 2 - 0.02, 0.03, 0);
    this.box(W, 0.015, 0.02, this.mat.ledGold, 0, 0.075, D / 2 - 0.03); this.box(0.02, 0.015, D, this.mat.ledGold, -W / 2 + 0.03, 0.075, 0); this.box(0.02, 0.015, D, this.mat.ledGold, W / 2 - 0.03, 0.075, 0);
    // baie vitrée : fins montants dorés + verre
    const z = -D / 2;
    this.box(W, 0.12, 0.12, this.mat.gold, 0, 0.06, z); this.box(W, 0.16, 0.14, this.mat.white, 0, H - 0.08, z);
    for (let x = -9; x <= 9; x += 2.25) this.box(0.06, H, 0.08, this.mat.gold, x, H / 2, z);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(W, H), this.mat.glass); glass.position.set(0, H / 2, z - 0.02); this.root.add(glass);
    // marche lumineuse devant la vitre
    this.box(W, 0.02, 0.03, this.mat.ledGold, 0, 0.13, z + 0.08);
  }

  /* ---------- cloisons shoji blanches à cadre doré ---------- */
  _partitions() {
    const ph = 2.4, mk = (w, x, z, ry) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; this.root.add(g);
      const n = Math.max(1, Math.round(w / 0.9)), pw = w / n;
      for (let i = 0; i < n; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(pw - 0.02, ph - 0.1), this.mat.shoji); p.position.set(-w / 2 + pw / 2 + i * pw, ph / 2, 0); g.add(p); }
      this.box(w, 0.05, 0.06, this.mat.gold, 0, ph, 0, g); this.box(w, 0.05, 0.06, this.mat.gold, 0, 0.03, 0, g);
      for (let i = 0; i <= n; i++) this.box(0.04, ph, 0.06, this.mat.gold, -w / 2 + i * pw, ph / 2, 0, g);
    };
    mk(3.4, -3, -4.3, Math.PI / 2); mk(3.6, -3, 4.2, Math.PI / 2);
    mk(3.4, 3, -4.3, Math.PI / 2); mk(3.6, 3, 4.2, Math.PI / 2);
    mk(3.6, -7.2, 0, 0); mk(3.6, 7.2, 0, 0);
  }

  /* ---------- dehors : Tokyo (nuit / coucher de soleil / jour) ---------- */
  _outside() {
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false, fog: false }));
    this.sky.renderOrder = -3; this.scene.add(this.sky);
    const sp = []; for (let i = 0; i < 500; i++) { const t = Math.random() * Math.PI * 2, p = Math.random() * 0.5 + 0.35, r = 280; sp.push(r * Math.cos(t) * Math.cos(p), r * Math.sin(p), r * Math.sin(t) * Math.cos(p)); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.2, sizeAttenuation: false, transparent: true, opacity: .7, fog: false, depthWrite: false })); this.stars.renderOrder = -2;
    this.scene.add(this.stars);
    this.moon = null;
    // panorama : un grand arc courbé derrière la baie vitrée
    const R = 70, arc = 2.5, hgt = R * arc / (2048 / 880);
    const geo = new THREE.CylinderGeometry(R, R, hgt, 64, 1, true, Math.PI - arc / 2, arc);
    this.cityTex = {}; const ld = new THREE.TextureLoader();
    for (const k of ['nuit', 'soir', 'jour']) { const t = ld.load(`assets/city/${k}.jpg`, () => { if (k === 'soir' && this.screens.tv) this.drawTV('Coin canapé', 'Tes clips et vidéos s’afficheront ici'); }); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; this.cityTex[k] = t; }
    this.city = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: this.cityTex.nuit, side: THREE.BackSide, fog: false, depthWrite: false }));
    this.city.position.set(0, hgt * 0.5 - hgt * 0.52, 6); // la ligne d'horizon arrive un peu sous les yeux
    this.city.renderOrder = -1; this.scene.add(this.city);
    this.backdrop = this.city;
  }

  /* ---------- pièce principale : grand sakura, jardin zen, table basse ---------- */
  _principale() {
    // bassin du sakura (marbre)
    this.slab(2.4, 0.42, 1.5, -0.9, 0.21, -4.4, { led: true });
    // jardin zen surélevé
    const deck = this.slab(3.2, 0.14, 1.7, 2.0, 0.07, -4.6);
    const sand = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.5), this.mat.sand); sand.rotation.x = -Math.PI / 2; sand.position.set(2.0, 0.145, -4.6); this.root.add(sand);
    // table basse japonaise en marbre + coussins (modèles)
    this.slab(1.6, 0.06, 0.8, -1.6, 0.36, -1.7, { led: false }); for (const dx of [-0.7, 0.7]) for (const dz of [-0.32, 0.32]) this.box(0.05, 0.33, 0.05, this.mat.gold, -1.6 + dx, 0.165, -1.7 + dz);
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 2.2), this.mat.rug); rug.rotation.x = -Math.PI / 2; rug.position.set(-1.6, 0.006, -1.6); this.root.add(rug);
    this.innerPetals = this._particles(140, new THREE.Box3(new THREE.Vector3(-2.2, 0.2, -5.4), new THREE.Vector3(0.6, 2.8, -3.4)), 0xffb7cc, 0.035, 0.18, true);
  }

  /* ---------- bureau : bureau en marbre, 3 écrans holo dorés, clavier holo ---------- */
  _bureau() {
    const x = -6, z = -4.6;
    this.slab(2.6, 0.08, 0.85, x, 0.76, z);
    this.slab(0.6, 0.72, 0.8, x + 1.0, 0.36, z, { led: false }); // caisson à tiroirs
    for (const dy of [0.2, 0.45]) this.box(0.3, 0.015, 0.01, this.mat.gold, x + 1.0, dy, z + 0.405);
    this.box(0.05, 0.72, 0.8, this.mat.gold, x - 1.25, 0.36, z);
    const scr = (w, h, ox, ry, key) => {
      const g = new THREE.Group(); g.position.set(x + ox, 1.28, z - 0.18); g.rotation.y = ry; this.root.add(g);
      const tex = canvasTex(640, Math.round(640 * h / w), () => {});
      const mm = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: .92, side: THREE.DoubleSide })); g.add(mm);
      const fr = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.03, h + 0.03), this.mat.holo); fr.position.z = -0.003; g.add(fr);
      this.screens[key] = { tex, canvas: tex.image, w, h, mesh: mm };
    };
    scr(0.7, 0.42, -0.82, 0.32, 'left'); scr(0.95, 0.52, 0, 0, 'main'); scr(0.7, 0.42, 0.82, -0.32, 'right');
    this.drawScreen('main', ['Mon PC', 'Hors ligne', 'Relie Rubby Mobile pour voir ton PC ici.']);
    this.drawScreen('left', ['Sécurité', 'Rien à signaler', 'Rubby surveille.']);
    this.drawScreen('right', ['Code', 'rubby-vr / main.js', 'const rubby = new Kitsune();']);
    const kb = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.16), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
      map: canvasTex(512, 168, (g) => { g.strokeStyle = '#ffd27a'; g.lineWidth = 2; g.shadowColor = '#ffb030'; g.shadowBlur = 8; for (let r = 0; r < 4; r++) for (let c = 0; c < 13; c++) g.strokeRect(10 + c * 38 + (r % 2) * 8, 10 + r * 38, 32, 30); }) }));
    kb.rotation.x = -Math.PI / 2; kb.position.set(x - 0.1, 0.805, z + 0.18); this.root.add(kb);
    // niches lumineuses au mur gauche
    for (let k = 0; k < 3; k++) { this.box(0.02, 0.5, 1.2, this.mat.niche, -8.97, 0.9 + k * 0.7, -4.2); this.box(0.3, 0.03, 1.2, this.mat.white, -8.85, 0.66 + k * 0.7, -4.2); }
  }
  drawScreen(key, [title, big, small], tone = '#ffc455') {
    const s = this.screens[key]; if (!s) return; const c = s.canvas, g = c.getContext('2d'), w = c.width, h = c.height;
    g.clearRect(0, 0, w, h);
    const grd = g.createLinearGradient(0, 0, w, h); grd.addColorStop(0, 'rgba(60,40,10,.75)'); grd.addColorStop(1, 'rgba(20,12,4,.55)'); g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.strokeStyle = tone; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4);
    g.fillStyle = tone; g.font = '800 34px Manrope,system-ui,sans-serif'; g.fillText(title, 28, 58);
    g.fillStyle = '#fff6e0'; g.font = '800 50px Manrope,system-ui,sans-serif'; g.fillText(big, 28, 130);
    g.fillStyle = '#e9d6b0'; g.font = '500 26px Manrope,system-ui,sans-serif'; g.fillText(small, 28, 180);
    s.tex.needsUpdate = true;
  }

  /* ---------- atelier : établi en marbre + vitrine-réserve ---------- */
  _atelier() {
    const x = 6, z = -4.0;
    this.slab(2.6, 0.1, 1.1, x, 0.92, z);
    this.slab(0.7, 0.86, 1.0, x - 0.9, 0.43, z, { led: false }); this.slab(0.7, 0.86, 1.0, x + 0.9, 0.43, z, { led: false });
    for (const dx of [-0.9, 0.9]) for (const dy of [0.2, 0.45, 0.7]) this.box(0.34, 0.015, 0.01, this.mat.gold, x + dx, dy, z + 0.505);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.37, 48), this.mat.holo); ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.975, z); this.root.add(ring); this.benchRing = ring;
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.6), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, map: canvasTex(512, 300, g => { g.strokeStyle = 'rgba(255,200,90,.8)'; g.lineWidth = 1; for (let i = 0; i < 512; i += 24) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 300); g.stroke(); } for (let j = 0; j < 300; j += 24) { g.beginPath(); g.moveTo(0, j); g.lineTo(512, j); g.stroke(); } }) }));
    pad.rotation.x = -Math.PI / 2; pad.position.set(x, 0.972, z); this.root.add(pad);
    this.benchTop = new THREE.Vector3(x, 0.98, z);
    // réserve : vitrine vitrée sur le mur de droite
    const vit = new THREE.Group(); vit.position.set(8.8, 0, -3.2); vit.rotation.y = -Math.PI / 2; this.root.add(vit); this.vitrine = vit;
    this.box(3.0, 2.3, 0.04, this.mat.white, 0, 1.2, -0.22, vit);
    for (let k = 0; k < 3; k++) { this.box(3.0, 0.03, 0.42, this.mat.glass, 0, 0.55 + k * 0.7, 0, vit); this.box(2.9, 0.012, 0.02, this.mat.ledGold, 0, 0.53 + k * 0.7, 0.2, vit); }
    for (const dx of [-1.5, 1.5]) this.box(0.04, 2.3, 0.44, this.mat.gold, dx, 1.2, 0, vit);
    this.box(3.04, 0.04, 0.44, this.mat.gold, 0, 2.36, 0, vit);
    const g2 = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 2.3), this.mat.glass); g2.position.set(0, 1.2, 0.22); vit.add(g2);
    this.vitrineSlots = []; for (let k = 0; k < 3; k++) for (let c = 0; c < 4; c++) this.vitrineSlots.push(new THREE.Vector3(-1.1 + c * 0.73, 0.78 + k * 0.7, 0.02));
    const label = textSprite('Réserve', { size: 0.12, glow: '#ffb030' }); label.position.set(0, 2.6, 0); vit.add(label);
  }

  /* ---------- bibliothèque : étagères blanches et or éclairées, mangas ---------- */
  _biblio() {
    const shelfAt = (x, z, ry, w) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; this.root.add(g);
      this.box(w, 2.9, 0.03, this.mat.bookWall, 0, 1.45, -0.2, g);
      for (let k = 0; k < 6; k++) { this.box(w, 0.035, 0.4, this.mat.white, 0, 0.12 + k * 0.5, 0, g); this.box(w - 0.04, 0.012, 0.015, this.mat.ledGold, 0, 0.095 + k * 0.5, 0.19, g); }
      for (let i = 0; i <= Math.round(w / 1.1); i++) this.box(0.035, 2.9, 0.4, this.mat.gold, -w / 2 + i * w / Math.round(w / 1.1), 1.45, 0, g);
      const cols = [0xc8102e, 0xf4f0e8, 0x1f2a44, 0xe0b040, 0x8a1c2b, 0xffffff, 0x2a2a2a, 0xd96a8a, 0x3a6aa8];
      const geo = new THREE.BoxGeometry(1, 1, 1), N = Math.floor(w / 0.04) * 5;
      const inst = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: .7 }), N), m = new THREE.Matrix4(), col = new THREE.Color();
      let i = 0;
      for (let k = 0; k < 5; k++) { let bx = -w / 2 + 0.06; while (bx < w / 2 - 0.06 && i < N) { const bw = rand(0.022, 0.04), bh = rand(0.17, 0.24); m.compose(new THREE.Vector3(bx + bw / 2, 0.14 + k * 0.5 + bh / 2, 0.02), new THREE.Quaternion(), new THREE.Vector3(bw, bh, rand(.15, .18))); inst.setMatrixAt(i, m); inst.setColorAt(i, col.setHex(cols[Math.floor(Math.random() * cols.length)])); bx += bw + 0.002; i++; if (Math.random() < .05) bx += 0.18; } }
      inst.count = i; g.add(inst);
    };
    shelfAt(-8.76, 3.0, Math.PI / 2, 5.4); shelfAt(-6.0, 5.76, Math.PI, 5.6);
    // échelle dorée
    const lad = new THREE.Group(); lad.position.set(-8.3, 0, 2.2); lad.rotation.z = -0.18; this.root.add(lad);
    for (const dz of [-0.22, 0.22]) this.box(0.04, 3.0, 0.04, this.mat.gold, 0, 1.45, dz, lad);
    for (let k = 0; k < 9; k++) this.box(0.03, 0.03, 0.44, this.mat.gold, 0, 0.3 + k * 0.32, 0, lad);
    // lampe arc dorée
    const ax = -7.3, az = 2.6; this.cyl(0.16, 0.18, 0.04, this.mat.gold, ax, 0.02, az);
    this.box(0.035, 1.3, 0.035, this.mat.gold, ax, 0.65, az);
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.018, 8, 32, Math.PI * 0.6), this.mat.gold); arc.position.set(ax + 0.55, 1.3, az); arc.rotation.z = Math.PI * 0.4; this.root.add(arc);
    const shade = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), this.mat.gold); shade.position.set(ax + 0.95, 1.62, az); this.root.add(shade);
    const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.15, 20), this.mat.ledSoft); bulb.rotation.x = Math.PI / 2; bulb.position.set(ax + 0.95, 1.61, az); this.root.add(bulb);
    // table ronde en marbre + tapis
    this.cyl(0.55, 0.55, 0.06, this.mat.marble, -5.4, 0.42, 3.4); this.surfaces.push({ x0: -5.85, x1: -4.95, z0: 2.95, z1: 3.85, y: 0.45 }); this.cyl(0.4, 0.4, 0.36, this.mat.marble, -5.4, 0.2, 3.4); this.cyl(0.56, 0.56, 0.02, this.mat.gold, -5.4, 0.45, 3.4);
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.8), this.mat.rug); rug.rotation.x = -Math.PI / 2; rug.position.set(-5.8, 0.006, 3.4); this.root.add(rug);
  }

  /* ---------- salon : canapé d'angle, table en marbre, grand écran mural ---------- */
  _salon() {
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 3.2), this.mat.rug); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.006, 3.3); this.root.add(rug);
    this.slab(1.6, 0.34, 0.9, 0, 0.17, 3.6);
    // mur TV : marbre + cadre doré + meuble bas flottant
    this.slab(3.6, 0.36, 0.45, 0, 0.42, 5.7);
    const tex = canvasTex(1024, 576, () => {}); const tv = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.69), new THREE.MeshBasicMaterial({ map: tex }));
    tv.position.set(0, 1.7, 5.95); tv.rotation.y = Math.PI; this.root.add(tv); this.box(3.08, 1.77, 0.03, this.mat.gold, 0, 1.7, 5.97);
    this.screens.tv = { tex, canvas: tex.image, mesh: tv };
    this.drawTV('Coin canapé', 'Tes clips et vidéos s’afficheront ici');
  }
  drawTV(title, sub) {
    const s = this.screens.tv, g = s.canvas.getContext('2d'), w = s.canvas.width, h = s.canvas.height;
    const im = this.cityTex && this.cityTex.soir && this.cityTex.soir.image;
    if (im && im.complete && im.width) g.drawImage(im, 0, 0, w, h); else { const grd = g.createLinearGradient(0, 0, w, h); grd.addColorStop(0, '#3a2210'); grd.addColorStop(1, '#0b0710'); g.fillStyle = grd; g.fillRect(0, 0, w, h); }
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, h - 150, w, 150);
    g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '800 54px Manrope,system-ui,sans-serif'; g.fillText(title, w / 2, h - 82);
    g.fillStyle = '#f1dfb8'; g.font = '500 30px Manrope,system-ui,sans-serif'; g.fillText(sub, w / 2, h - 36); g.textAlign = 'left';
    s.tex.needsUpdate = true;
  }

  /* ---------- salle de jeu : écran incurvé, bureau gaming, LED ---------- */
  _jeu() {
    const x = 6.2, z = 4.9;
    this.slab(3.0, 0.08, 0.8, x, 0.76, z);
    this.slab(0.5, 0.72, 0.75, x + 1.2, 0.36, z, { led: false });
    const tex = canvasTex(1024, 360, (g, w, h) => { const grd = g.createLinearGradient(0, 0, w, h); grd.addColorStop(0, '#2a1040'); grd.addColorStop(.5, '#6a2a5a'); grd.addColorStop(1, '#f0a060'); g.fillStyle = grd; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '800 64px Manrope,system-ui,sans-serif'; g.fillText('Salle de jeu', 60, 170); g.fillStyle = '#ffe2a8'; g.font = '500 32px Manrope,system-ui,sans-serif'; g.fillText('Tes jeux PC se lanceront d’ici', 60, 225); });
    tex.wrapS = THREE.RepeatWrapping; tex.repeat.x = -1;
    const geo = new THREE.CylinderGeometry(2.6, 2.6, 0.82, 40, 1, true, -0.55, 1.1); const scr = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide }));
    scr.position.set(x, 1.45, z - 2.4); scr.rotation.y = 0; this.root.add(scr); this.gameScreen = scr;
    this.rgb = []; for (let k = 0; k < 2; k++) { const b = this.box(0.03, 0.02, 5.4, this.mat.ledGold, 8.95, 1.1 + k * 1.3, 3.1); this.rgb.push(b); }
    // étagères murales éclairées
    for (let k = 0; k < 3; k++) { this.box(0.35, 0.03, 1.6, this.mat.white, 8.8, 1.0 + k * 0.5, 1.6); this.box(0.02, 0.012, 1.5, this.mat.ledGold, 8.64, 0.98 + k * 0.5, 1.6); }
    const sign = textSprite('RUBBY', { size: 0.35, color: '#fff3d0', glow: '#ffb030' }); sign.position.set(8.9, 2.5, 3.6); sign.rotation.y = -Math.PI / 2; this.root.add(sign);
  }

  /* ---------- meubles 3D (Meshy), taille réelle ---------- */
  _props() {
    const P = [
      // pièce principale
      ['02_grand_sakura', -0.9, 0.42, -4.4, 0.4, 0.85],
      ['10_rochers_zen', 2.0, 0.14, -4.6, 0, 0.8],
      ['09_coussin_rouge', -2.15, 0, -1.0, 0.1], ['09_coussin_rouge', -1.05, 0, -1.0, -0.1], ['09_coussin_rouge', -1.6, 0, -2.45, Math.PI],
      ['21_service_the', -1.55, 0.39, -1.7, 0.5],
      ['19_banquette', 2.4, 0, -1.4, -Math.PI / 2],
      ['04_lanterne_doree_sol', -2.6, 0, -3.3, 0], ['04_lanterne_doree_sol', 0.9, 0, -3.2, 0.4], ['04_lanterne_doree_sol', 3.4, 0.14, -4.0, 0],
      ['07_bambou_en_pot', 2.6, 0, -2.9, 0],
      ['03_lanterne_papier', -1.6, 2.2, -1.8, 0], ['03_lanterne_papier', 1.8, 2.2, -3.0, 0],
      // bureau
      ['12_fauteuil_gaming', -6.15, 0, -3.8, Math.PI],
      ['13_tasse_the', -5.1, 0.8, -4.5, 0.3], ['14_pot_crayons', -4.85, 0.8, -4.75, 0], ['11_sphere_doree', -4.65, 0.8, -4.55, 0],
      ['06_vase_branche_sakura', -7.05, 0.8, -4.75, 0.2],
      ['05_bonsai', -8.82, 0.68, -4.2, Math.PI / 2],
      ['04_lanterne_doree_sol', -8.3, 0, -1.2, 0],
      ['03_lanterne_papier', -6.0, 2.2, -2.2, 0],
      // atelier
      ['15_tabouret', 6.0, 0, -2.9, 0],
      ['16_tablette_etabli', 7.0, 0.97, -3.85, -0.4],
      ['17_panneau_outils', 3.12, 1.4, -3.0, Math.PI / 2],
      ['14_pot_crayons', 4.95, 0.97, -4.3, 0],
      ['11_sphere_doree', 8.2, 0, -1.0, 0],
      ['03_lanterne_papier', 6.0, 2.2, -2.2, 0],
      // bibliothèque
      ['18_fauteuil_lecture', -6.9, 0, 4.0, Math.PI * 0.85],
      ['19_banquette', -4.0, 0, 5.2, Math.PI],
      ['21_service_the', -5.4, 0.45, 3.3, 0], ['13_tasse_the', -5.15, 0.45, 3.55, 0],
      ['08_plante_tombante', -7.6, 2.62, 5.6, 0], ['08_plante_tombante', -8.6, 2.62, 4.6, Math.PI / 2],
      ['06_vase_branche_sakura', -4.6, 0.15, 5.6, 0],
      ['06_vase_branche_sakura', -3.5, 0, 1.0, 0, 1.6],
      // salon
      ['20_canape_angle', 0.1, 0, 2.6, Math.PI],
      ['21_service_the', 0.3, 0.34, 3.6, 0.3],
      ['04_lanterne_doree_sol', -2.4, 0, 4.9, 0], ['04_lanterne_doree_sol', 2.4, 0, 4.9, 0],
      ['07_bambou_en_pot', -2.5, 0, 1.0, 0], ['11_sphere_doree', 1.7, 0.6, 5.65, 0],
      ['03_lanterne_papier', 0, 2.2, 3.4, 0],
      // salle de jeu
      ['12_fauteuil_gaming', 6.0, 0, 3.8, Math.PI],
      ['25_enceinte', 4.5, 0.8, 5.0, Math.PI], ['25_enceinte', 7.75, 0.8, 5.0, Math.PI],
      ['23_manette', 6.6, 0.8, 4.75, Math.PI + 0.3], ['24_casque_audio', 8.75, 1.52, 1.2, -Math.PI / 2],
      ['23_manette', 8.75, 1.02, 2.0, -Math.PI / 2],
      ['22_mini_frigo', 8.4, 0, 0.9, -Math.PI / 2],
      ['08_plante_tombante', 8.75, 2.62, 4.6, -Math.PI / 2],
      ['03_lanterne_papier', 6.0, 2.2, 2.4, 0]
    ];
    this.props = new THREE.Group(); this.root.add(this.props);
    const loader = new GLTFLoader(), cache = {};
    const get = name => cache[name] || (cache[name] = loader.loadAsync(`assets/models/${name}.glb`).then(g => { g.scene.traverse(o => { if (o.isMesh) { o.frustumCulled = true; if (o.material) { o.material.envMapIntensity = 0.6; } } }); return g.scene; }));
    this.propsReady = Promise.all(P.map(async ([name, x, y, z, ry = 0, sc = 1]) => {
      try { const src = await get(name); const o = src.clone(true); o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(sc); o.userData.prop = name; this.props.add(o); }
      catch (e) { console.warn('modèle manquant', name, e); }
    }));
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
    const skies = {
      jour: [[0, '#4f8fdc'], [.6, '#9cc6f0'], [1, '#dfeaf6']],
      soir: [[0, '#25205a'], [.45, '#9a3f6e'], [.7, '#f08a5a'], [1, '#ffc58a']],
      nuit: [[0, '#04050d'], [.55, '#0b0e2a'], [1, '#1c1636']]
    };
    this.sky.material.map = gradientTex(skies[ph]); this.sky.material.needsUpdate = true;
    this.stars.visible = ph === 'nuit';
    this.city.material.map = this.cityTex[ph] || this.cityTex.nuit; this.city.material.needsUpdate = true;
    this.hemi.intensity = ph === 'jour' ? 1.25 : ph === 'soir' ? 0.85 : 0.55;
    this.scene.environmentIntensity = ph === 'jour' ? 0.6 : ph === 'soir' ? 0.45 : 0.32;
    this.sun.intensity = ph === 'jour' ? 1.3 : ph === 'soir' ? 0.7 : 0.2;
    this.sun.color.set(ph === 'soir' ? 0xffa36b : ph === 'nuit' ? 0x8aa0ff : 0xfff1dd);
    this.lampLights.forEach(l => l.intensity = ph === 'jour' ? 0.8 : ph === 'soir' ? 1.6 : 1.9);
    this.mat.ceil.emissiveIntensity = ph === 'jour' ? 0.1 : 0.25;
    this.mat.shoji.emissiveIntensity = ph === 'jour' ? 0.25 : 0.5;
    this.scene.fog = null;
    // décor de saison (pétales/neige derrière la vitre, fêtes à l'intérieur)
    this.root.remove(this.seasonal); this.seasonal = new THREE.Group(); this.root.add(this.seasonal);
    this.anim = this.anim.filter(f => !f.seasonal);
    const outside = new THREE.Box3(new THREE.Vector3(-14, -2, -24), new THREE.Vector3(14, 8, -6.4));
    const addAnim = sys => { const f = this.anim[this.anim.length - 1]; f.seasonal = true; return sys; };
    if (s.base === 'hiver') addAnim(this._particles(700, outside, 0xffffff, 0.06, 0.8, true, this.seasonal));
    if (s.base === 'printemps') addAnim(this._particles(400, outside, 0xffb7cc, 0.08, 0.5, true, this.seasonal));
    if (s.base === 'automne') addAnim(this._particles(250, outside, 0xd2502a, 0.1, 0.6, true, this.seasonal));
    if (s.key === 'noel') this._noel();
    if (s.key === 'halloween') this._halloween();
    if (s.key === 'valentin') this._valentin();
    if (s.key === 'ete' && ph === 'nuit') this._fireworks();
  }
  _noel() {
    const G = this.seasonal, x = -2.4, z = 1.2;
    const green = new THREE.MeshStandardMaterial({ color: 0x1f5a34, roughness: .8, flatShading: true });
    for (let k = 0; k < 4; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.75 - k * 0.15, 0.7, 10), green); c.position.set(x, 0.55 + k * 0.42, z); G.add(c); }
    this.cyl(0.1, 0.12, 0.3, this.mat.gold, x, 0.15, z, 12, G);
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), new THREE.MeshBasicMaterial({ color: 0xffd36b })); star.position.set(x, 2.25, z); G.add(star);
    const lights = []; const cols = [0xff3d6e, 0xffd36b, 0xffffff, 0xffb030];
    for (let k = 0; k < 40; k++) { const a = k * 0.9, hgt = 0.45 + (k / 40) * 1.6, r = 0.72 * (1 - (k / 40) * 0.85); const b = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshBasicMaterial({ color: cols[k % 4] })); b.position.set(x + Math.cos(a) * r, hgt, z + Math.sin(a) * r); G.add(b); lights.push(b); }
    for (let k = 0; k < 60; k++) { const gx = -8.8 + k * 0.3; const b = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: cols[k % 4] })); b.position.set(gx, H - 0.4 - Math.abs(Math.sin(k * 0.52)) * 0.18, -5.9); G.add(b); lights.push(b); }
    const f = (dt, t) => lights.forEach((b, i) => b.visible = Math.sin(t * 3 + i * 1.7) > -0.6); f.seasonal = true; this.anim.push(f);
  }
  _halloween() {
    const G = this.seasonal; const orange = new THREE.MeshStandardMaterial({ color: 0xff7a1a, emissive: 0xff5a00, emissiveIntensity: .5, roughness: .7 });
    for (const [x, z] of [[-1.6, -0.6], [1.6, -0.6], [-3.6, 0.8], [3.6, 0.8], [0, 4.6]]) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), orange); p.scale.y = 0.8; p.position.set(x, 0.16, z); G.add(p); const face = glowSprite('#ffd36b', 0.25); face.position.set(x, 0.2, z + 0.15); G.add(face); }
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
      if (Math.random() < dt * 0.6) { const n = 80, pos = new Float32Array(n * 3), v = []; const c = new THREE.Vector3(rand(-30, 30), rand(14, 30), rand(-60, -40)); for (let i = 0; i < n; i++) { pos.set([c.x, c.y, c.z], i * 3); v.push(new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(rand(5, 9))); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const p = new THREE.Points(g, new THREE.PointsMaterial({ color: [0xff3d6e, 0xffd36b, 0x4fd3ff][Math.floor(Math.random() * 3)], size: 0.6, transparent: true, fog: false })); G.add(p); bursts.push({ p, v, life: 0 }); }
      for (let k = bursts.length - 1; k >= 0; k--) { const b = bursts[k]; b.life += dt; const a = b.p.geometry.attributes.position.array; b.v.forEach((v, i) => { a[i * 3] += v.x * dt; a[i * 3 + 1] += (v.y - b.life * 4) * dt; a[i * 3 + 2] += v.z * dt; }); b.p.geometry.attributes.position.needsUpdate = true; b.p.material.opacity = Math.max(0, 1 - b.life / 2); if (b.life > 2) { G.remove(b.p); b.p.geometry.dispose(); bursts.splice(k, 1); } }
    }; f.seasonal = true; this.anim.push(f);
  }

  update(dt, t) {
    for (const f of this.anim) f(dt, t);
    if (this.benchRing) this.benchRing.rotation.z = t * 0.4;
    const pulse = 0.85 + 0.15 * Math.sin(t * 1.2);
    this.mat.ledGold.color.setRGB(1 * pulse, 0.77 * pulse, 0.33 * pulse);
  }
}
