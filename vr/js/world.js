// Le penthouse de Rubby : 26 m × 18 m, baie vitrée sur deux côtés, puits de lumière au-dessus du sakura.
// L'architecture est construite dans Blender avec la lumière cuite (jour et nuit, ombres douces, rebonds) ;
// ici on lui met de vraies matières (marbre, bois, plâtre, travertin…) et on pose les meubles 3D à taille réelle.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { canvasTex, gradientTex, glowSprite, rand, season, dayPhase, now, textSprite } from './util.js';
import { ROOMS as R0, PROPS, SIZE } from './layout.js';

export const ROOMS = R0;
export const SLEEP = { pos: [-7.0, 7.9], yaw: Math.PI, y: 0.42 };   // la banquette de la bibliothèque
const H = SIZE.h, GOLD = 0xffc455;
const TEX = 'assets/tex/', LM_SCALE = 8.0;

export class World {
  constructor(scene, renderer) {
    this.scene = scene; this.renderer = renderer; this.root = new THREE.Group(); scene.add(this.root);
    this.anim = []; this.seasonal = new THREE.Group(); this.root.add(this.seasonal);
    this.floorMeshes = []; this.screens = {}; this.surfaces = []; this.archMats = [];
    this.bounds = { x0: SIZE.x0 + 0.4, x1: SIZE.x1 - 0.4, z0: SIZE.z0 + 0.4, z1: SIZE.z1 - 0.4 };
    this.city = null; this.tower = null; this.backdrop = null; this.moon = null;
    this.loader = new THREE.TextureLoader();
    this._env(); this._lights(); this._outside(); this._glass();
    this.mat = { gold: new THREE.MeshStandardMaterial({ color: 0xd9a845, roughness: .28, metalness: 1 }), white: new THREE.MeshStandardMaterial({ color: 0xf3efe8, roughness: .4 }),
      glass: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .02, transparent: true, opacity: .1, depthWrite: false }),
      holo: new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      ledGold: new THREE.MeshBasicMaterial({ color: GOLD }) };
    this.archReady = this._arch();
    this._bureau(); this._atelier(); this._books(); this._jeu(); this._art();
    this._props();
    this._surfaces();
    this.refresh();
  }

  /* ---------- reflets ---------- */
  _env() {
    try { const pm = new THREE.PMREMGenerator(this.renderer); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.35; pm.dispose(); } catch (e) {}
  }
  _lights() {
    // l'architecture a sa lumière cuite ; ces lumières-ci éclairent surtout les meubles et Rubby
    this.hemi = new THREE.HemisphereLight(0xfff1dc, 0x5a4636, 0.9); this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff1dd, 1.0); this.sun.position.set(6, 10, -10); this.scene.add(this.sun);
    this.lampLights = [];
    for (const [x, z] of [[-9.5, -5.5], [-1, -4.5], [8.5, -5.5], [-1, 4.5], [-9, 4.5], [8, 5.5]]) { const l = new THREE.PointLight(0xffc68a, 1.2, 7, 1.8); l.position.set(x, 2.8, z); this.scene.add(l); this.lampLights.push(l); }
  }

  /* ---------- les textures d'une matière ambientCG ---------- */
  _tex(name, kind, tile, srgb) {
    const t = this.loader.load(`${TEX}${name}_${kind}.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / tile, 1 / tile); t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  _pbr(name, tile, { color = 0xffffff, rough = 1, metal = 0, normal = true, nScale = 1 } = {}) {
    const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, map: this._tex(name, 'Color', tile, true), roughnessMap: this._tex(name, 'Roughness', tile, false) });
    if (normal) { m.normalMap = this._tex(name, 'NormalGL', tile, false); m.normalScale.set(nScale, nScale); }
    return m;
  }

  /* ---------- architecture (Blender) ---------- */
  async _arch() {
    const lm = {}; for (const k of ['jour', 'nuit']) { const t = this.loader.load(`assets/penthouse/lm_${k}.jpg`); t.flipY = false; t.channel = 1; t.colorSpace = THREE.SRGBColorSpace; lm[k] = t; }
    this.lm = lm;
    const M = {
      floor_marble: this._pbr('Marble021', 1.6, { nScale: 0.4 }),
      floor_wood: this._pbr('Wood095', 2.4, { color: 0xc9a27a }),
      wall_plaster: this._pbr('Plaster001', 2.5, { color: 0xfffaf2, nScale: 0.6 }),
      ceiling: this._pbr('Plaster001', 3, { color: 0xffffff, nScale: 0.3 }),
      marble: this._pbr('Marble014', 1.4, { nScale: 0.4 }),
      travertine: this._pbr('Travertine009', 1.6),
      wood_dark: this._pbr('Wood051', 1.2),
      wood_light: this._pbr('Wood095', 1.2),
      gold: this._pbr('Metal009', 1, { color: 0xe0b060, metal: 1, normal: false }),
      bronze: this._pbr('Metal009', 1, { color: 0x3a2e24, metal: 1, normal: false }),
      gravel: this._pbr('Plaster001', 0.6, { color: 0xbdb8b0, nScale: 2 }),
      rug: this._pbr('Carpet016', 1.5, { color: 0xf0e8da }),
      led: new THREE.MeshBasicMaterial({ color: 0xffd9a0 })
    };
    M.floor_marble.roughness = 0.35; M.floor_marble.roughnessMap = null;   // marbre poli : il brille
    M.marble.roughness = 0.3; M.marble.roughnessMap = null;
    M.gold.roughness = 0.35; M.gold.roughnessMap = null; M.bronze.roughness = 0.5; M.bronze.roughnessMap = null;
    for (const k in M) if (M[k].isMeshStandardMaterial) { M[k].lightMap = lm.nuit; M[k].lightMapIntensity = LM_SCALE; this.archMats.push(M[k]); }
    this.archM = M;
    const g = await new GLTFLoader().loadAsync('assets/penthouse/penthouse.glb');
    g.scene.traverse(o => {
      if (!o.isMesh) return;
      const name = (o.material && o.material.name) || '';
      const key = Object.keys(M).find(k => name === k || name.startsWith(k + '.')) || 'wall_plaster';
      o.material = M[key];
      if (key === 'floor_marble' || key === 'floor_wood' || key === 'gravel' || key === 'rug') { o.userData.floor = true; this.floorMeshes.push(o); }
    });
    this.arch = g.scene; this.root.add(g.scene);
    this.refresh();
    if (this.propsReady) this.propsReady.then(() => setTimeout(() => this.captureReflections(), 300));
  }
  // reflets du marbre poli : on photographie la pièce une fois (cube 360°) et le sol la reflète
  captureReflections() {
    try {
      const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }); const cam = new THREE.CubeCamera(0.1, 400, rt);
      cam.position.set(-1, 1.3, -2.5); this.scene.add(cam);
      const hidden = []; this.scene.traverse(o => { if (o.userData && o.userData.noReflect && o.visible) { hidden.push(o); o.visible = false; } });
      const xr = this.renderer.xr.enabled; this.renderer.xr.enabled = false; cam.update(this.renderer, this.scene); this.renderer.xr.enabled = xr;
      hidden.forEach(o => o.visible = true); this.scene.remove(cam);
      const pm = new THREE.PMREMGenerator(this.renderer); const env = pm.fromCubemap(rt.texture).texture; pm.dispose(); rt.dispose();
      if (this._reflEnv) this._reflEnv.dispose(); this._reflEnv = env;
      for (const k of ['floor_marble', 'marble']) { const m = this.archM[k]; m.envMap = env; m.envMapIntensity = k === 'floor_marble' ? 0.9 : 0.6; m.roughness = k === 'floor_marble' ? 0.12 : 0.2; m.needsUpdate = true; }
    } catch (e) { console.warn('reflets', e); }
  }

  /* ---------- vitres ---------- */
  _glass() {
    const gm = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .02, transparent: true, opacity: .06, depthWrite: false });
    const gN = new THREE.Mesh(new THREE.PlaneGeometry(SIZE.x1 - SIZE.x0, H), gm); gN.position.set(0, H / 2, SIZE.z0 - 0.05); this.root.add(gN);
    const gE = new THREE.Mesh(new THREE.PlaneGeometry(9, H), gm); gE.position.set(SIZE.x1 + 0.05, H / 2, -4.5); gE.rotation.y = -Math.PI / 2; this.root.add(gE);
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(6, 4), gm); sky.rotation.x = Math.PI / 2; sky.position.set(-1, H + 0.6, 5); this.root.add(sky);
  }

  /* ---------- dehors : Tokyo derrière les deux baies ---------- */
  _outside() {
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false, fog: false }));
    this.sky.renderOrder = -3; this.scene.add(this.sky);
    const sp = []; for (let i = 0; i < 500; i++) { const t = Math.random() * Math.PI * 2, p = Math.random() * 0.5 + 0.35, r = 380; sp.push(r * Math.cos(t) * Math.cos(p), r * Math.sin(p), r * Math.sin(t) * Math.cos(p)); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.2, sizeAttenuation: false, transparent: true, opacity: .7, fog: false, depthWrite: false })); this.stars.renderOrder = -2; this.scene.add(this.stars);
    const R = 150, arc = 3.3, hgt = R * 2.5 / (2048 / 880);
    const geo = new THREE.CylinderGeometry(R, R, hgt, 96, 1, true, Math.PI / 2 - 0.55, arc);
    this.cityTex = {};
    for (const k of ['nuit', 'soir', 'jour']) { const t = this.loader.load(`assets/city/${k}.jpg`, () => { if (k === 'soir' && this.screens.tv) this.drawTV('Salle de jeu', 'Tes jeux PC se lanceront d’ici'); }); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = THREE.MirroredRepeatWrapping; t.repeat.x = arc / 2.5; this.cityTex[k] = t; }
    this.city = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: this.cityTex.nuit, side: THREE.BackSide, fog: false, depthWrite: false }));
    this.city.position.set(0, -6, 0); this.city.renderOrder = -1; this.scene.add(this.city);
    this.backdrop = this.city;
  }

  /* ---------- bureau : écrans holo dorés + clavier holo ---------- */
  _bureau() {
    const x = -9.5, z = -7.3, top = 0.77;
    const scr = (w, h, ox, ry, key) => {
      const g = new THREE.Group(); g.position.set(x + ox, top + 0.5, z - 0.22); g.rotation.y = ry; this.root.add(g);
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
    kb.rotation.x = -Math.PI / 2; kb.position.set(x - 0.1, top + 0.005, z + 0.2); this.root.add(kb);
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

  /* ---------- atelier : plateau holo sur l'établi + vitrine-réserve ---------- */
  _atelier() {
    const x = 8.5, z = -6.9, top = 0.94;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.37, 48), this.mat.holo); ring.rotation.x = -Math.PI / 2; ring.position.set(x, top + 0.003, z); this.root.add(ring); this.benchRing = ring;
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.6), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, map: canvasTex(512, 300, g => { g.strokeStyle = 'rgba(255,200,90,.8)'; g.lineWidth = 1; for (let i = 0; i < 512; i += 24) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 300); g.stroke(); } for (let j = 0; j < 300; j += 24) { g.beginPath(); g.moveTo(0, j); g.lineTo(512, j); g.stroke(); } }) }));
    pad.rotation.x = -Math.PI / 2; pad.position.set(x, top + 0.002, z); this.root.add(pad);
    this.benchTop = new THREE.Vector3(x, top + 0.04, z);
    const vit = new THREE.Group(); vit.position.set(4.35, 0, -4.6); vit.rotation.y = Math.PI / 2; this.root.add(vit); this.vitrine = vit;
    this.box(3.0, 2.3, 0.04, this.mat.white, 0, 1.2, -0.22, vit);
    for (let k = 0; k < 3; k++) { this.box(3.0, 0.03, 0.42, this.mat.glass, 0, 0.55 + k * 0.7, 0, vit); this.box(2.9, 0.012, 0.02, this.mat.ledGold, 0, 0.53 + k * 0.7, 0.2, vit); }
    for (const dx of [-1.5, 1.5]) this.box(0.04, 2.3, 0.44, this.mat.gold, dx, 1.2, 0, vit);
    this.box(3.04, 0.04, 0.44, this.mat.gold, 0, 2.36, 0, vit);
    this.vitrineSlots = []; for (let k = 0; k < 3; k++) for (let c = 0; c < 4; c++) this.vitrineSlots.push(new THREE.Vector3(-1.1 + c * 0.73, 0.78 + k * 0.7, 0.02));
    const label = textSprite('Réserve', { size: 0.12, glow: '#ffb030' }); label.position.set(0, 2.6, 0); vit.add(label);
  }
  box(w, h, d, mat, x, y, z, parent = this.root) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); parent.add(m); return m; }

  /* ---------- livres sur les étagères de la bibliothèque ---------- */
  _books() {
    const cols = [0xc8102e, 0xf4f0e8, 0x1f2a44, 0xe0b040, 0x8a1c2b, 0xffffff, 0x2a2a2a, 0xd96a8a, 0x3a6aa8, 0x6a4a2a];
    const row = (cx, cz, len, ry) => {
      const g = new THREE.Group(); g.position.set(cx, 0, cz); g.rotation.y = ry; this.root.add(g);
      const N = Math.floor(len / 0.025) * 6, inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: .75 }), N), m = new THREE.Matrix4(), col = new THREE.Color();
      let i = 0;
      for (let k = 0; k < 6; k++) { let bx = -len / 2 + 0.05; while (bx < len / 2 - 0.05 && i < N) { if (Math.random() < .04) { bx += 0.25; continue; } const bw = rand(0.022, 0.045), bh = rand(0.2, 0.32); m.compose(new THREE.Vector3(bx + bw / 2, 0.115 + k * 0.5 + bh / 2, 0), new THREE.Quaternion(), new THREE.Vector3(bw, bh, rand(.17, .24))); inst.setMatrixAt(i, m); inst.setColorAt(i, col.setHex(cols[Math.floor(Math.random() * cols.length)])); bx += bw + 0.002; i++; } }
      inst.count = i; g.add(inst);
    };
    for (let s = 0; s < 7; s++) row(-12.8, 1.6 + s * 0.971 + 0.485, 0.93, Math.PI / 2);
    for (let s = 0; s < 7; s++) row(-12.4 + s * 0.971 + 0.485, 8.8, 0.93, 0);
  }

  /* ---------- salle de jeu : écran incurvé géant ---------- */
  _jeu() {
    const tex = canvasTex(1024, 360, () => {}); tex.wrapS = THREE.RepeatWrapping; tex.repeat.x = -1;
    const geo = new THREE.CylinderGeometry(3.2, 3.2, 1.0, 48, 1, true, -0.45, 0.9); const scr = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide }));
    scr.position.set(8, 1.55, 8.85 - 3.2); this.root.add(scr);
    this.screens.tv = { tex, canvas: tex.image, mesh: scr }; this.drawTV('Salle de jeu', 'Tes jeux PC se lanceront d’ici');
    const sign = textSprite('RUBBY', { size: 0.35, color: '#fff3d0', glow: '#ffb030' }); sign.position.set(12.9, 2.6, 4.0); sign.rotation.y = -Math.PI / 2; this.root.add(sign);
  }
  /* ---------- œuvres encadrées (originales, feuille d’or) ---------- */
  _art() {
    this.artMats = [];
    const A = [ // [fichier, x, y, z, rotY, largeur, hauteur]
      ['vague', -4.885, 1.85, 5.0, Math.PI / 2, 3.2, 1.6],        // jardin, mur travertin ouest
      ['sakura', 2.885, 1.8, 5.0, -Math.PI / 2, 1.3, 1.95],      // jardin, mur travertin est
      ['fuji', -12.985, 2.15, -4.5, Math.PI / 2, 1.95, 1.3],      // bureau, au-dessus du buffet
      ['kitsune', 4.5, 1.7, 0.885, Math.PI, 1.2, 1.8],           // salon, mur de la salle de jeu
    ];
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xd4a548, roughness: .3, metalness: 1 });
    const matMat = new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: .9 });
    for (const [f, x, y, z, ry, w, h] of A) {
      const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry;
      const t = this.loader.load(`assets/art/${f}.jpg`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      const m = new THREE.MeshStandardMaterial({ map: t, roughness: .75, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .2 }); this.artMats.push(m);
      const fw = 0.035, pad = 0.09, d = 0.04;
      const back = new THREE.Mesh(new THREE.BoxGeometry(w + 2 * pad, h + 2 * pad, 0.02), matMat); back.position.z = 0.01; g.add(back);
      const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); pic.position.z = 0.022; g.add(pic);
      const W = w + 2 * pad + 2 * fw, Hh = h + 2 * pad + 2 * fw;
      for (const [sx, sy, px, py] of [[W, fw, 0, Hh / 2 - fw / 2], [W, fw, 0, -Hh / 2 + fw / 2], [fw, Hh, W / 2 - fw / 2, 0], [fw, Hh, -W / 2 + fw / 2, 0]]) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, d), frameMat); b.position.set(px, py, d / 2); g.add(b);
      }
      // applique de tableau en laiton + halo doux
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, Math.min(0.9, w * 0.45), 12), frameMat); lamp.rotation.z = Math.PI / 2; lamp.position.set(0, Hh / 2 + 0.06, 0.14); g.add(lamp);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 8), frameMat); arm.rotation.x = Math.PI / 2; arm.position.set(0, Hh / 2 + 0.06, 0.07); g.add(arm);
      this.root.add(g);
    }
  }
  drawTV(title, sub) {
    const s = this.screens.tv; if (!s) return; const g = s.canvas.getContext('2d'), w = s.canvas.width, h = s.canvas.height;
    const im = this.cityTex && this.cityTex.soir && this.cityTex.soir.image;
    if (im && im.complete && im.width) g.drawImage(im, 0, 0, w, h); else { const grd = g.createLinearGradient(0, 0, w, h); grd.addColorStop(0, '#3a2210'); grd.addColorStop(1, '#0b0710'); g.fillStyle = grd; g.fillRect(0, 0, w, h); }
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, h - 110, w, 110);
    g.fillStyle = '#fff'; g.font = '800 46px Manrope,system-ui,sans-serif'; g.fillText(title, 40, h - 56);
    g.fillStyle = '#f1dfb8'; g.font = '500 26px Manrope,system-ui,sans-serif'; g.fillText(sub, 40, h - 22);
    s.tex.needsUpdate = true;
  }

  /* ---------- meubles 3D (Meshy), mêmes positions que pour la cuisson ---------- */
  _props() {
    this.props = new THREE.Group(); this.root.add(this.props);
    const loader = new GLTFLoader(), cache = {};
    const get = name => cache[name] || (cache[name] = loader.loadAsync(`assets/models/${name}.glb`).then(g => { g.scene.traverse(o => { if (o.isMesh && o.material) o.material.envMapIntensity = 0.5; }); return g.scene; }));
    this.propsReady = Promise.all(PROPS.map(async ([name, x, y, z, ry = 0, sc = 1]) => {
      try { const o = (await get(name)).clone(true); o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(sc); o.userData.prop = name; this.props.add(o); }
      catch (e) { console.warn('modèle manquant', name, e); }
    }));
  }
  // dessus de meubles (pour les objets qu'on lâche)
  _surfaces() {
    const S = (x0, x1, z0, z1, y) => this.surfaces.push({ x0, x1, z0, z1, y });
    S(-10.8, -8.2, -7.75, -6.85, 0.77); S(-12.9, -12.4, -5.8, -3.2, 0.83); S(-1.6, 0, -6.05, -5.15, 0.38); S(-5.5, -3.7, -1.8, -1.4, 0.74);
    S(7.0, 10.0, -7.45, -6.35, 0.94); S(6.2, 9.8, 7.95, 8.75, 0.77); S(-9.4, -8.4, 3.9, 4.9, 0.465);
  }

  /* ---------- particules (pétales, neige, feuilles) ---------- */
  _particles(n, box, color, size, speed, drift, parent = this.root) {
    const pos = new Float32Array(n * 3), vel = [];
    for (let i = 0; i < n; i++) { pos[i * 3] = rand(box.min.x, box.max.x); pos[i * 3 + 1] = rand(box.min.y, box.max.y); pos[i * 3 + 2] = rand(box.min.z, box.max.z); vel.push(rand(.4, 1)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color, size, transparent: true, opacity: .9, depthWrite: false })); parent.add(pts);
    this.anim.push((dt, t) => {
      const a = g.attributes.position.array;
      for (let i = 0; i < n; i++) {
        a[i * 3 + 1] -= vel[i] * speed * dt;
        if (drift) { a[i * 3] += Math.sin(t * 0.7 + i) * 0.12 * dt; a[i * 3 + 2] += Math.cos(t * 0.5 + i * 1.3) * 0.08 * dt; }
        if (a[i * 3 + 1] < box.min.y) { a[i * 3 + 1] = box.max.y; a[i * 3] = rand(box.min.x, box.max.x); a[i * 3 + 2] = rand(box.min.z, box.max.z); }
      }
      g.attributes.position.needsUpdate = true;
    });
  }

  /* ---------- heure, saison, fêtes ---------- */
  refresh() {
    const d = now(), s = season(d), ph = dayPhase(d);
    this.seasonKey = s.key; this.phase = ph;
    const skies = { jour: [[0, '#4f8fdc'], [.6, '#9cc6f0'], [1, '#dfeaf6']], soir: [[0, '#25205a'], [.45, '#9a3f6e'], [.7, '#f08a5a'], [1, '#ffc58a']], nuit: [[0, '#04050d'], [.55, '#0b0e2a'], [1, '#1c1636']] };
    this.sky.material.map = gradientTex(skies[ph]); this.sky.material.needsUpdate = true;
    this.stars.visible = ph === 'nuit';
    this.city.material.map = this.cityTex[ph] || this.cityTex.nuit; this.city.material.needsUpdate = true;
    if (this.lm) { const map = ph === 'jour' ? this.lm.jour : this.lm.nuit, k = ph === 'soir' ? 1.15 : 1.0; for (const m of this.archMats) { m.lightMap = map; m.lightMapIntensity = LM_SCALE * k * Math.PI; m.needsUpdate = true; } }
    this.hemi.intensity = ph === 'jour' ? 0.45 : 0.22;
    this.sun.intensity = ph === 'jour' ? 0.8 : 0.05;
    this.lampLights.forEach(l => l.intensity = ph === 'jour' ? 0.15 : 0.7);
    this.scene.environmentIntensity = ph === 'jour' ? 0.3 : 0.15;
    (this.artMats || []).forEach(m => m.emissiveIntensity = ph === 'jour' ? 0.12 : 0.32);
    this.root.remove(this.seasonal); this.seasonal = new THREE.Group(); this.root.add(this.seasonal);
    this.anim = this.anim.filter(f => !f.seasonal);
    const outside = new THREE.Box3(new THREE.Vector3(-20, -2, -30), new THREE.Vector3(20, 8, -9.4));
    const tag = () => { this.anim[this.anim.length - 1].seasonal = true; };
    if (s.base === 'hiver') { this._particles(700, outside, 0xffffff, 0.06, 0.8, true, this.seasonal); tag(); }
    if (s.base === 'printemps') { this._particles(400, outside, 0xffb7cc, 0.08, 0.5, true, this.seasonal); tag(); }
    if (s.base === 'automne') { this._particles(250, outside, 0xd2502a, 0.1, 0.6, true, this.seasonal); tag(); }
    this._particles(120, new THREE.Box3(new THREE.Vector3(-3.5, 0.2, 3.5), new THREE.Vector3(1.5, 3.2, 7.5)), 0xffb7cc, 0.035, 0.18, true, this.seasonal); tag();   // pétales du sakura
    if (s.key === 'noel') this._noel();
    if (s.key === 'halloween') this._halloween();
    if (s.key === 'valentin') this._valentin();
    if (this._reflEnv && this._lastPh !== ph) setTimeout(() => this.captureReflections(), 200);
    this._lastPh = ph;
  }
  _noel() {
    const G = this.seasonal, x = 3.2, z = -1.6;
    const green = new THREE.MeshStandardMaterial({ color: 0x1f5a34, roughness: .8 });
    for (let k = 0; k < 4; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.85 - k * 0.17, 0.8, 16), green); c.position.set(x, 0.6 + k * 0.48, z); G.add(c); }
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), new THREE.MeshBasicMaterial({ color: 0xffd36b })); star.position.set(x, 2.5, z); G.add(star);
    const lights = []; const cols = [0xff3d6e, 0xffd36b, 0xffffff, 0xffb030];
    for (let k = 0; k < 50; k++) { const a = k * 0.9, hgt = 0.45 + (k / 50) * 1.8, r = 0.8 * (1 - (k / 50) * 0.85); const b = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshBasicMaterial({ color: cols[k % 4] })); b.position.set(x + Math.cos(a) * r, hgt, z + Math.sin(a) * r); G.add(b); lights.push(b); }
    const f = (dt, t) => lights.forEach((b, i) => b.visible = Math.sin(t * 3 + i * 1.7) > -0.6); f.seasonal = true; this.anim.push(f);
  }
  _halloween() {
    const G = this.seasonal; const orange = new THREE.MeshStandardMaterial({ color: 0xff7a1a, emissive: 0xff5a00, emissiveIntensity: .5, roughness: .7 });
    for (const [x, z] of [[-2.5, -1.2], [1.5, -1.2], [-6, 0], [6, 0], [-1, 1.4]]) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), orange); p.scale.y = 0.8; p.position.set(x, 0.16, z); G.add(p); const face = glowSprite('#ffd36b', 0.25); face.position.set(x, 0.2, z + 0.15); G.add(face); }
  }
  _valentin() {
    const G = this.seasonal; const hs = new THREE.Shape(); hs.moveTo(0, 0.25); hs.bezierCurveTo(0, 0.3, -0.05, 0.4, -0.2, 0.4); hs.bezierCurveTo(-0.45, 0.4, -0.45, 0.12, -0.45, 0.12); hs.bezierCurveTo(-0.45, 0, -0.3, -0.15, 0, -0.35); hs.bezierCurveTo(0.3, -0.15, 0.45, 0, 0.45, 0.12); hs.bezierCurveTo(0.45, 0.12, 0.45, 0.4, 0.2, 0.4); hs.bezierCurveTo(0.05, 0.4, 0, 0.3, 0, 0.25);
    const geo = new THREE.ShapeGeometry(hs), mat = new THREE.MeshBasicMaterial({ color: 0xff3d6e, side: THREE.DoubleSide, transparent: true, opacity: .85 });
    const hearts = []; for (let k = 0; k < 30; k++) { const h = new THREE.Mesh(geo, mat); h.scale.setScalar(rand(.15, .3)); h.position.set(rand(-12, 12), rand(0.5, 3.2), rand(-8.5, 8.5)); G.add(h); hearts.push(h); }
    const f = (dt, t) => hearts.forEach((h, i) => { h.position.y += Math.sin(t + i) * 0.002; h.rotation.y = t * 0.6 + i; }); f.seasonal = true; this.anim.push(f);
  }

  update(dt, t) {
    for (const f of this.anim) f(dt, t);
    if (this.benchRing) this.benchRing.rotation.z = t * 0.4;
  }
}
