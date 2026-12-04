// Le penthouse de Rubby (v4) : 40 m × 17,6 m au sommet d'une tour, terrasse avec piscine à débordement.
// Direction artistique : marbre blanc veiné d'or, or champagne, shoji rétroéclairés, niches éclairées, touches de rouge.
// L'architecture et le mobilier fixe sont construits dans Blender (manoir/plan.py) avec la lumière cuite par zone
// (jour et nuit) ; ici on pose les matières PBR, les reflets par pièce (cubemaps à projection boîte), les objets 3D,
// et tout ce qui vit : eau, lanternes, rideaux, portes coulissantes, écrans, ville en profondeur.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTex, gradientTex, glowSprite, rand, season, dayPhase, now, textSprite, store } from './util.js';
import { ROOMS as R0, PROPS, SIZE, SLEEP as S0, ART, LAMPS, PROBES, SURF, GLASS, WATER, ANCH, NOEL, RBOX, LOCAL_MODELS } from './layout.js';

export const ROOMS = R0;
export const SLEEP = S0;
const TEX = 'assets/tex/', LM_SCALE = 8.0, GOLD = 0xffc455, DEG2 = Math.PI / 180;
const ZONES = ['ouest', 'centre', 'est', 'ext'];
const px = (r, g, b, srgb) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
const PH = { map: px(255, 255, 255, true), roughnessMap: px(255, 255, 255), metalnessMap: px(0, 0, 0), normalMap: px(128, 128, 255), lightMap: px(60, 50, 40, true) };
PH.lightMap.channel = 1;
// objets qu'on peut prendre en main (s'ils sont posés à portée, sous 1 m)
export const GRAB = new Set(['09_coussin_rouge', '13_tasse_the', '14_pot_crayons', '11_sphere_doree', '23_manette', '24_casque_audio', '21_service_the', 'ph_food_apple_01', 'ph_food_pears_asian_01', 'ph_food_pomegranate_01', 'ph_croissant', 'ph_gamepad', 'ph_brass_goblets', 'ph_ceramic_vase_01', 'ph_ceramic_vase_02', 'ph_antique_katana_01', 'ph_book_encyclopedia_set_01', 'ph_alarm_clock_01', 'ph_lambis_shell', 'ph_office_notepads']);

// pièce qui contient un point (pour les reflets)
export function roomAt(x, z) {
  for (const k in RBOX) { const b = RBOX[k]; if (x >= b[0] && x <= b[1] && z >= b[2] && z <= b[3]) return k; }
  return 'terrasse';
}

// reflets à projection boîte : le marbre reflète la pièce « au bon endroit »
function boxProject(mat, box, probe) {
  mat.userData.bp = { min: new THREE.Vector3(box[0], -0.05, box[2]), max: new THREE.Vector3(box[1], box[4], box[3]), pos: new THREE.Vector3(...probe) };
  mat.onBeforeCompile = sh => {
    const u = mat.userData.bp;
    sh.uniforms.bpMin = { value: u.min }; sh.uniforms.bpMax = { value: u.max }; sh.uniforms.bpPos = { value: u.pos };
    sh.vertexShader = 'varying vec3 vBPWorld;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvBPWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    const tgt = 'reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );';
    const chunk = THREE.ShaderChunk.envmap_physical_pars_fragment.replace(tgt, tgt + `
      { vec3 rmax = (bpMax - vBPWorld) / reflectVec; vec3 rmin = (bpMin - vBPWorld) / reflectVec; vec3 rb = max(rmax, rmin);
        float d = min(min(rb.x, rb.y), rb.z); reflectVec = normalize(vBPWorld + reflectVec * d - bpPos); }`);
    sh.fragmentShader = 'varying vec3 vBPWorld;\nuniform vec3 bpMin;\nuniform vec3 bpMax;\nuniform vec3 bpPos;\n' + sh.fragmentShader.replace('#include <envmap_physical_pars_fragment>', chunk);
  };
  mat.customProgramCacheKey = () => 'bp1';
}

export class World {
  constructor(scene, renderer) {
    this.scene = scene; this.renderer = renderer; this.root = new THREE.Group(); scene.add(this.root);
    this.anim = []; this.seasonal = new THREE.Group(); this.root.add(this.seasonal);
    this.floorMeshes = []; this.screens = {}; this.surfaces = []; this.archMats = []; this.emissive = []; this.doors = []; this.waters = [];
    this.bounds = { x0: SIZE.x0 + 0.4, x1: SIZE.x1 - 0.4, z0: SIZE.z0 + 0.4, z1: SIZE.z1 - 0.4 };
    this.city = null; this.tower = null; this.backdrop = null; this.moon = null;
    this.loader = new THREE.TextureLoader();
    // textures compressées KTX2 (Basis) : 4 à 8 fois moins de mémoire graphique, indispensable sur Quest
    this.ktx = new KTX2Loader().setTranscoderPath('lib/addons/libs/basis/').detectSupport(renderer);
    this.mat = { gold: new THREE.MeshStandardMaterial({ color: 0xe3c38a, roughness: .28, metalness: 1 }), white: new THREE.MeshStandardMaterial({ color: 0xf6f2ea, roughness: .35 }),
      glass: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .02, transparent: true, opacity: .1, depthWrite: false }),
      holo: new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      ledGold: new THREE.MeshBasicMaterial({ color: GOLD }) };
    this._env(); this._lights(); this._outside(); this._skyline(); this._glass();
    this.archReady = this._arch();
    this._bureau(); this._atelier(); this._books(); this._screensTV(); this._art(); this._lanterns(); this._curtains(); this._mirrors();
    this._water(); this._fountain(); this._court(); this._fire(); this._doors(); this._arcLamp(); this._candles(); this._seats();
    this._props();
    for (const s of SURF) this.surfaces.push({ x0: s[0], x1: s[1], z0: s[2], z1: s[3], y: s[4] });
    this.refresh();
  }

  _env() {
    try { const pm = new THREE.PMREMGenerator(this.renderer); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.3; pm.dispose(); } catch (e) {}
  }
  _lights() {
    // la lumière de l'architecture est cuite ; celles-ci éclairent les objets 3D et Rubby
    this.hemi = new THREE.HemisphereLight(0xfff1dc, 0x6a5a48, 0.6); this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff1dd, 1.0); this.sun.position.set(-6, 12, -14); this.scene.add(this.sun);
    this.lampLights = [];
    for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xffc68a, 1.0, 9, 1.6); l.position.set(...LAMPS[i]); this.scene.add(l); this.lampLights.push(l); }
  }

  /* ---------- textures PBR ---------- */
  // texture KTX2 (repli JPG si besoin) -> promesse ; les matières reçoivent leurs cartes dès qu'elles arrivent
  _tex(name, kind, tile, srgb) {
    const key = name + kind + tile; this._tc = this._tc || {};
    if (this._tc[key]) return this._tc[key];
    const prep = t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / tile, 1 / tile); t.anisotropy = 4; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; return t; };
    return (this._tc[key] = new Promise(res => this.ktx.load(`${TEX}${name}_${kind}.ktx2`, t => res(prep(t)), undefined,
      () => this.loader.load(`${TEX}${name}_${kind}.jpg`, t => res(prep(t))))));
  }
  _pbr(name, tile, { color = 0xffffff, rough = 1, metal = 0, normal = true, nScale = 1, roughMap = true, metalMap = false, colorMap = true } = {}) {
    const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
    // cartes provisoires 1×1 : le shader est compilé une seule fois, les vraies textures se glissent dessous en arrivant
    const put = (slot, p) => { m[slot] = PH[slot] || PH.map; p.then(t => { m[slot] = t; }); };
    if (colorMap) put('map', this._tex(name, 'Color', tile, true));
    if (roughMap) put('roughnessMap', this._tex(name, 'Roughness', tile, false));
    if (metalMap) put('metalnessMap', this._tex(name, 'Metalness', tile, false));
    if (normal) { m.normalScale.set(nScale, nScale); put('normalMap', this._tex(name, 'NormalGL', tile, false)); }
    return m;
  }
  _shojiTex(emissive) {
    return canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = emissive ? '#fff3dc' : '#f6efe2'; g.fillRect(0, 0, w, h);
      if (!emissive) for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(160,140,110,${Math.random() * 0.05})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1); }
      g.fillStyle = emissive ? '#2a1c0c' : '#c9a35a';
      for (let i = 0; i <= 4; i++) g.fillRect(i * w / 4 - 5, 0, 10, h);
      for (let j = 0; j <= 8; j++) g.fillRect(0, j * h / 8 - 4, w, 8);
    }, { repeat: [1 / 0.6, 1 / 1.2] });
  }
  // gravier ratissé du jardin zen : lignes droites, et cercles concentriques autour de l'île et des rochers (texture + relief)
  _raked() {
    const X0 = 1.6, X1 = 7.4, Z0 = 3.6, Z1 = 8.8, W = 1024, H = Math.round(W * (Z1 - Z0) / (X1 - X0));
    const obs = [{ x: 4.5, z: 6.4, r: 1.25, box: true }, { x: 2.8, z: 8.0, r: 0.55 }, { x: 6.6, z: 4.2, r: 0.35 }, { x: 6.2, z: 8.3, r: 0.4 }, { x: 2.6, z: 4.6, r: 0.35 }];
    const hgt = new Float32Array(W * H);
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      const x = X0 + (c + 0.5) / W * (X1 - X0), z = Z0 + (r + 0.5) / H * (Z1 - Z0);
      let best = 9;
      for (const o of obs) { const d = o.box ? Math.max(Math.abs(x - o.x), Math.abs(z - o.z)) - o.r * 0.9 + 0.0 * 0 : Math.hypot(x - o.x, z - o.z) - o.r; if (d < best) best = d; }
      const ring = best < 0.55 ? best : null, line = z;
      const ph = ring != null ? ring : line, w = ring != null ? Math.min(1, (0.55 - ring) / 0.12) : 0;
      const hl = 0.5 + 0.5 * Math.cos(2 * Math.PI * line / 0.055), hr = 0.5 + 0.5 * Math.cos(2 * Math.PI * Math.max(0, ring ?? 0) / 0.055);
      hgt[r * W + c] = hl * (1 - w) + hr * w + (Math.random() - 0.5) * 0.25;
    }
    const col = document.createElement('canvas'); col.width = W; col.height = H; const g = col.getContext('2d'), img = g.createImageData(W, H);
    const nor = document.createElement('canvas'); nor.width = W; nor.height = H; const gn = nor.getContext('2d'), imn = gn.createImageData(W, H);
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      const k = r * W + c, h = hgt[k], i4 = k * 4, v = 168 + h * 80;
      img.data[i4] = v; img.data[i4 + 1] = v - 6; img.data[i4 + 2] = v - 16; img.data[i4 + 3] = 255;
      const dx = hgt[r * W + Math.min(W - 1, c + 1)] - hgt[r * W + Math.max(0, c - 1)], dy = hgt[Math.min(H - 1, r + 1) * W + c] - hgt[Math.max(0, r - 1) * W + c];
      const n = new THREE.Vector3(-dx * 1.6, dy * 1.6, 1).normalize();
      imn.data[i4] = (n.x * 0.5 + 0.5) * 255; imn.data[i4 + 1] = (n.y * 0.5 + 0.5) * 255; imn.data[i4 + 2] = (n.z * 0.5 + 0.5) * 255; imn.data[i4 + 3] = 255;
    }
    g.putImageData(img, 0, 0); gn.putImageData(imn, 0, 0);
    const T = (cv, srgb) => { const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(1 / (X1 - X0), 1 / (Z1 - Z0)); t.offset.set(-X0 / (X1 - X0), Z1 / (Z1 - Z0)); t.anisotropy = 8; return t; };
    return new THREE.MeshStandardMaterial({ map: T(col, true), normalMap: T(nor, false), normalScale: new THREE.Vector2(1.2, 1.2), roughness: 0.95 });
  }

  /* ---------- architecture (Blender) : une lightmap jour + nuit par zone ---------- */
  async _arch() {
    /* lumière cuite : on ne télécharge que celle du moment de la journée (jour, soir ou nuit) ;
       les autres arrivent seulement quand l'heure change (≈ 16 Mo de moins au démarrage) */
    const lm = {}; this._lmReq = {};
    this._lmLoad = k => { if (this._lmReq[k]) return; this._lmReq[k] = 1;
      for (const z of ZONES) {
        const done = t => { t.channel = 1; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; lm[z + k] = t; clearTimeout(this._lmT); this._lmT = setTimeout(() => this.refresh(), 50); };
        this.ktx.load(`assets/manoir/lm_${z}_${k}.ktx2`, done, undefined, () => this.loader.load(`assets/manoir/lm_${z}_${k}.jpg`, t => { t.flipY = false; done(t); }, undefined, () => { if (k === 'soir') { this.noSoir = true; this._lmLoad('nuit'); this.refresh(); } }));
      } };
    this.lm = lm; this._lmLoad(dayPhase(now()));
    const shojiMat = new THREE.MeshStandardMaterial({ map: this._shojiTex(false), emissiveMap: this._shojiTex(true), emissive: 0xffd9a8, emissiveIntensity: 0.8, roughness: 0.9 });
    const B = {
      floor_marble: () => this._pbr('MarbreOr', 1.4, { metalMap: true, nScale: 0.25 }),
      wall_marble: () => this._pbr('MarbreOr', 2.2, { metalMap: true, nScale: 0.2 }),
      marble: () => this._pbr('MarbreOr', 0.9, { metalMap: true, nScale: 0.2 }),
      wall_plaster: () => this._pbr('Plaster001', 2.5, { color: 0xfffbf4, nScale: 0.4 }),
      ceiling: () => this._pbr('Plaster001', 3, { color: 0xffffff, nScale: 0.2 }),
      lacquer: () => new THREE.MeshStandardMaterial({ color: 0xf7f3ec, roughness: 0.16 }),
      travertine: () => this._pbr('Travertine009', 1.6, { color: 0xfff6ea }),
      travertine_floor: () => this._pbr('Travertine009', 1.2, { color: 0xfff6ea }),
      deck: () => this._pbr('Travertine009', 1.2, { color: 0xfffaf0 }),
      wood_dark: () => this._pbr('Wood051', 1.2),
      wood_light: () => this._pbr('Wood095', 1.2, { color: 0xf0e0c8 }),
      gold: () => this._pbr('Metal009', 0.5, { color: 0xe3c38a, metal: 1, rough: 0.3, roughMap: false, nScale: 0.3 }),
      bronze: () => this._pbr('Metal009', 1, { color: 0x3a2e24, metal: 1, rough: 0.45, roughMap: false }),
      steel: () => this._pbr('Metal009', 0.5, { color: 0xd8dadc, metal: 1, rough: 0.25, roughMap: false }),
      fabric_white: () => this._pbr('Fabric082A', 0.5, { color: 0xf4eee4, nScale: 0.8, colorMap: false, rough: 0.95, roughMap: false }),
      fabric_light: () => this._pbr('Fabric082A', 0.5, { color: 0xf0ebe2, nScale: 0.6 }),
      fabric: () => this._pbr('Fabric082A', 0.5, { color: 0xd8d2c8, nScale: 0.6 }),
      fabric_red: () => this._pbr('Fabric082A', 0.5, { color: 0x8e0f18, nScale: 0.8, colorMap: false, rough: 0.9, roughMap: false }),
      towel: () => this._pbr('Carpet016', 0.3, { color: 0xffffff, nScale: 1.2 }),
      rug_shag: () => this._pbr('Carpet016', 0.6, { color: 0xfbf7f0, nScale: 2.0 }),
      rug_runner: () => this._pbr('Carpet016', 0.8, { color: 0xe8dcc4, nScale: 1.2 }),
      rug: () => this._pbr('Carpet016', 1.5, { color: 0xf0e8da }),
      rug_dark: () => this._pbr('Carpet016', 1.5, { color: 0x6a6058 }),
      carpet: () => this._pbr('Carpet016', 1.0, { color: 0x7a2028 }),
      leather: () => this._pbr('Leather035D', 0.6, { color: 0xf2e6d4 }),
      leather_red: () => this._pbr('Leather035D', 0.6, { color: 0x8a1a1e }),
      felt: () => this._pbr('Fabric082A', 0.4, { color: 0x1e6a3a }),
      acoustic: () => this._pbr('Fabric030', 0.6, { color: 0x5a4a50 }),
      white: () => new THREE.MeshStandardMaterial({ color: 0xf8f5f0, roughness: 0.7 }),
      stone_white: () => this._pbr('Plaster001', 0.8, { color: 0xf2eee6, rough: 0.5, nScale: 0.3 }),
      black: () => new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.12 }),
      mirror: () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.02, metalness: 1 }),
      noir: () => this._pbr('MarbleNoir', 1.2, { nScale: 0.4 }),
      floor_noir: () => this._pbr('MarbleNoir', 1.6, { nScale: 0.4 }),
      floor_chevron: () => this._pbr('Chevron', 1.4, { color: 0xe8cfa8 }),
      mosaic: () => this._pbr('Mosaic', 0.6, {}),
      court: () => this._pbr('Plaster001', 2, { color: 0x3a5a80, rough: 0.7 }),
      gravel: () => this._pbr('Plaster001', 0.4, { color: 0xcfc8bc, nScale: 2 }),
      raked: () => this._raked(),
      soil: () => new THREE.MeshStandardMaterial({ color: 0x2e2218, roughness: 1 }),
      shoji: () => shojiMat,
      led: () => null,
    };
    this.shojiMat = shojiMat; this.emissive.push(shojiMat);
    this.ledMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
    const cache = {};
    const matFor = (name, zone) => {
      const [base, room] = name.split('@'); const key = name + '|' + zone;
      if (cache[key]) return cache[key];
      if (base === 'led') return (cache[key] = this.ledMat);
      const mk = B[base] || B.wall_plaster; const m = mk();
      if (m === shojiMat) return (cache[key] = m);
      m.lightMap = PH.lightMap; m.lightMapIntensity = LM_SCALE * Math.PI;
      if (['floor_marble', 'marble', 'wall_marble', 'floor_noir', 'noir'].includes(base)) { m.roughness = 1.0; m.metalness = base.includes('noir') ? 0 : 1.0; }   // les cartes donnent les vraies valeurs
      m.userData.base = base; m.userData.room = room || null; m.userData.zone = zone;
      this.archMats.push(m); return (cache[key] = m);
    };
    const g = await new GLTFLoader().loadAsync('assets/manoir/manoir.glb');
    g.scene.traverse(o => {
      if (!o.isMesh) return;
      let zone = 'centre'; for (let p = o; p; p = p.parent) { const n = p.name || ''; const m = n.match(/^Z_([a-z]+)/) || n.match(/^F_([a-z]+)__/); if (m) { zone = m[1]; break; } }
      const name = (o.material && o.material.name) || 'wall_plaster';
      o.material = matFor(name.replace(/\.\d+$/, ''), zone);
      const base = name.split('@')[0];
      if (base.startsWith('floor') || base.startsWith('rug') || ['carpet', 'deck', 'court', 'raked', 'travertine_floor', 'mosaic'].includes(base)) { o.userData.floor = true; this.floorMeshes.push(o); }
    });
    this.arch = g.scene; this.root.add(g.scene);
    // meubles mobiles (canapés, tables, lit, bureau…) : objets séparés dans la scène Blender, éditables en mode Déco
    const furn = []; g.scene.traverse(o => { const m = (o.name || '').match(/^F_[a-z]+__(.+)$/); if (m && o.parent === g.scene) furn.push([m[1], o]); });
    const saved = this.deco.pendingFixed || {};
    for (const [grp, node] of furn) {
      const id = 'f:' + grp, sv = saved[id];
      const it = sv || { id, src: 'fixed:' + grp, p: node.position.toArray(), r: [0, 0, 0], s: 1 };
      it.base = node.position.toArray(); it.obj = node; it.solo = true; it.fixed = true; node.userData.decoId = id;
      node.traverse(c => { c.userData.decoId = id; });
      if (!this.deco.byId[id]) { this.deco.items.push(it); this.deco.byId[id] = it; }
      this._apply(it, node); if (it.hidden) node.visible = false; if (sv && this.onFixedChange) this.onFixedChange(it);
      this.fixedNodes = this.fixedNodes || {}; this.fixedNodes[grp] = node;
    }
    for (const sv of Object.values(saved)) if (!sv.id.startsWith('f:')) { const src = this.fixedNodes && this.fixedNodes[sv.src.slice(6)]; if (src) this._cloneFixed(sv, src); }
    this.refresh();
    if (this.propsReady) this.propsReady.then(() => setTimeout(() => this.captureReflections(), 300));
  }

  /* ---------- reflets : une sonde par pièce (cubemap), projection boîte sur les sols et miroirs ---------- */
  captureReflections() {
    try {
      const res = this.renderer.xr.isPresenting ? 128 : 192;
      const xr = this.renderer.xr.enabled; this.renderer.xr.enabled = false;
      const hidden = []; this.scene.traverse(o => { if (o.userData && o.userData.noReflect && o.visible) { hidden.push(o); o.visible = false; } });
      this._probes = this._probes || {};
      const pm = new THREE.PMREMGenerator(this.renderer);
      for (const room in RBOX) {
        const b = RBOX[room], p = room === 'terrasse' ? [-5, 1.4, -12] : [(b[0] + b[1]) / 2, 1.3, (b[2] + b[3]) / 2];
        const rt = new THREE.WebGLCubeRenderTarget(res, { type: THREE.HalfFloatType }); const cam = new THREE.CubeCamera(0.05, 400, rt);
        cam.position.set(...p); this.scene.add(cam); cam.update(this.renderer, this.scene); this.scene.remove(cam);
        const env = pm.fromCubemap(rt.texture).texture; rt.dispose();
        if (this._probes[room]) this._probes[room].env.dispose();
        this._probes[room] = { env, pos: p, box: b };
      }
      pm.dispose(); hidden.forEach(o => o.visible = true); this.renderer.xr.enabled = xr;
      const zoneRoom = { ouest: 'bureau', centre: 'salon', est: 'chambre', ext: 'terrasse' };
      for (const m of this.archMats) {
        const base = m.userData.base; if (!['floor_marble', 'marble', 'wall_marble', 'gold', 'steel', 'black', 'lacquer', 'mirror', 'noir', 'floor_noir', 'travertine_floor', 'stone_white'].includes(base)) continue;
        const room = m.userData.room || zoneRoom[m.userData.zone]; const P = this._probes[room]; if (!P) continue;
        m.envMap = P.env; m.envMapIntensity = base === 'floor_marble' ? 1.5 : 0.8;
        if (m.userData.room && !m.userData.bp) boxProject(m, P.box, P.pos);
        m.needsUpdate = true;
      }
      for (const mm of this.mirrorMeshes || []) { const P = this._probes[roomAt(mm.position.x, mm.position.z)]; if (P) { mm.material.envMap = P.env; if (!mm.material.userData.bp) boxProject(mm.material, P.box, P.pos); mm.material.needsUpdate = true; } }
      for (const w of this.waters) { const P = this._probes[roomAt(w.mesh.position.x, w.mesh.position.z)]; if (P) { w.mesh.material.envMap = P.env; w.mesh.material.needsUpdate = true; } }
    } catch (e) { console.warn('reflets', e); }
  }

  /* ---------- vitres ---------- */
  _glass() {
    const gm = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .03, metalness: 0, transparent: true, opacity: .07, depthWrite: false, envMapIntensity: 0.6 });
    const rail = new THREE.MeshPhysicalMaterial({ color: 0xdff2f0, roughness: .05, transparent: true, opacity: .16, depthWrite: false });
    const open = ANCH.facadeOpen || [];
    const addV = (g, u0, u1, m) => {
      const w = u1 - u0, h = g.y1 - g.y0; if (w < 0.05) return; const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
      if (g.vert) { p.position.set(g.c, (g.y0 + g.y1) / 2, (u0 + u1) / 2); p.rotation.y = Math.PI / 2; } else p.position.set((u0 + u1) / 2, (g.y0 + g.y1) / 2, g.c);
      p.userData.noReflect = true; this.root.add(p);
    };
    for (const g of GLASS) {
      if (g.roof) { const p = new THREE.Mesh(new THREE.PlaneGeometry(g.x1 - g.x0, g.z1 - g.z0), gm); p.rotation.x = Math.PI / 2; p.position.set((g.x0 + g.x1) / 2, g.y, (g.z0 + g.z1) / 2); p.userData.noReflect = true; this.root.add(p); continue; }
      if (g.facade) { let u = g.u0; for (const [cx, w] of open) { if (cx - w / 2 > g.u0 && cx + w / 2 < g.u1) { addV(g, u, cx - w / 2, gm); u = cx + w / 2; } } addV(g, u, g.u1, gm); continue; }
      addV(g, g.u0, g.u1, g.rail ? rail : gm);
    }
  }

  /* ---------- dehors : panorama (ville de tes images) tout autour + vraies tours en 3D pour la profondeur ---------- */
  _outside() {
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false, fog: false }));
    this.sky.renderOrder = -3; this.scene.add(this.sky);
    const sp = []; for (let i = 0; i < 500; i++) { const t = Math.random() * Math.PI * 2, p = Math.random() * 0.5 + 0.35, r = 380; sp.push(r * Math.cos(t) * Math.cos(p), r * Math.sin(p), r * Math.sin(t) * Math.cos(p)); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.2, sizeAttenuation: false, transparent: true, opacity: .7, fog: false, depthWrite: false })); this.stars.renderOrder = -2; this.scene.add(this.stars);
    const R = 260, hgt = R * 3.3 / (2048 / 880);
    const geo = new THREE.CylinderGeometry(R, R, hgt, 128, 1, true, Math.PI - 1.65, 3.3);   // centré au nord (la baie)
    this.cityTex = {};
    for (const k of ['nuit', 'soir', 'jour']) { const t = this.loader.load(`assets/city/${k}.jpg`, () => { if (k === 'soir') this._drawScreens && this._drawScreens(); }); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; this.cityTex[k] = t; }
    this.city = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: this.cityTex.nuit, side: THREE.BackSide, fog: false, depthWrite: false }));
    this.city.position.set(0, -hgt * 0.06, 0); this.city.renderOrder = -1; this.scene.add(this.city);
    // derrière (sud) : la suite de la ville, image miroir plus sombre pour que toutes les fenêtres voient la même métropole
    const back = new THREE.Mesh(new THREE.CylinderGeometry(R, R, hgt, 128, 1, true, Math.PI + 1.65, Math.PI * 2 - 3.3), new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false, color: 0xbbbbbb }));
    back.position.copy(this.city.position); back.renderOrder = -1; this.scene.add(back); this.cityBack = back;
    this.backdrop = this.city;
  }
  _skyline() {
    // ~80 tours voisines en 3D (plus basses que nous : on sent la hauteur), fenêtres allumées la nuit
    const win = canvasTex(64, 256, (g, w, h) => { g.fillStyle = '#0b0d14'; g.fillRect(0, 0, w, h); for (let y = 2; y < h; y += 6) for (let x = 2; x < w; x += 6) { if (Math.random() < .45) { g.fillStyle = Math.random() < .8 ? '#ffd08a' : '#9fd4ff'; g.globalAlpha = .5 + Math.random() * .5; g.fillRect(x, y, 3, 3); g.globalAlpha = 1; } } });
    win.wrapS = win.wrapT = THREE.RepeatWrapping;
    this.towerMat = new THREE.MeshStandardMaterial({ color: 0x3a4250, roughness: 0.3, metalness: 0.6, emissive: 0xffffff, emissiveMap: win, emissiveIntensity: 0.0 });
    const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
    const N = 60, inst = new THREE.InstancedMesh(geo, this.towerMat, N), m = new THREE.Matrix4();
    let i = 0;
    while (i < N) {
      const a = rand(Math.PI * 0.55, Math.PI * 1.45), d = rand(90, 220); const x = Math.sin(a) * d, z = -Math.cos(a) * d;   // côté sud seulement : la baie nord montre la vraie ville des images
      const w = rand(12, 26), h = rand(40, 110), base = -150;
      m.compose(new THREE.Vector3(x, base, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand(0, 3)), new THREE.Vector3(w, rand(70, 130), w * rand(0.7, 1.2)));
      inst.setMatrixAt(i++, m);
    }
    inst.userData.noReflect = true; this.scene.add(inst); this.tower = inst;
  }

  /* ---------- bureau : écrans holo dorés + clavier holo ---------- */
  _bureau() {
    const [x, top, z] = ANCH.desk;
    const scr = (w, h, ox, ry, key) => {
      const g = new THREE.Group(); g.position.set(x + ox, top + 0.5, z - 0.25); g.rotation.y = ry; this.root.add(g);
      const tex = canvasTex(640, Math.round(640 * h / w), () => {});
      const mm = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: .92, side: THREE.DoubleSide })); g.add(mm);
      const fr = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.03, h + 0.03), this.mat.holo); fr.position.z = -0.003; g.add(fr);
      this.screens[key] = { tex, canvas: tex.image, w, h, mesh: mm };
    };
    scr(0.7, 0.42, -0.85, 0.32, 'left'); scr(0.95, 0.52, 0, 0, 'main'); scr(0.7, 0.42, 0.85, -0.32, 'right');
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

  /* ---------- atelier : plateau holo sur l'îlot + vitrine-réserve ---------- */
  _atelier() {
    const [x, top, z] = ANCH.bench;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.37, 48), this.mat.holo); ring.rotation.x = -Math.PI / 2; ring.position.set(x, top + 0.003, z); this.root.add(ring); this.benchRing = ring;
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.7), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, map: canvasTex(512, 300, g => { g.strokeStyle = 'rgba(255,200,90,.8)'; g.lineWidth = 1; for (let i = 0; i < 512; i += 24) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 300); g.stroke(); } for (let j = 0; j < 300; j += 24) { g.beginPath(); g.moveTo(0, j); g.lineTo(512, j); g.stroke(); } }) }));
    pad.rotation.x = -Math.PI / 2; pad.position.set(x, top + 0.002, z); this.root.add(pad);
    this.benchTop = new THREE.Vector3(x, top + 0.04, z);
    const bp = ANCH.benchPanel; this.benchPanel = { offset: new THREE.Vector3(bp.dx, bp.dy, bp.dz), rot: bp.rot };
    const V = ANCH.vitrine; const vit = new THREE.Group(); vit.position.set(V.x, 0, V.z); vit.rotation.y = V.rot; this.root.add(vit); this.vitrine = vit;
    this.box(3.0, 2.3, 0.04, this.mat.white, 0, 1.2, -0.22, vit);
    for (let k = 0; k < 3; k++) { this.box(3.0, 0.03, 0.42, this.mat.glass, 0, 0.55 + k * 0.7, 0, vit); this.box(2.9, 0.012, 0.02, this.mat.ledGold, 0, 0.53 + k * 0.7, 0.2, vit); }
    for (const dx of [-1.5, 1.5]) this.box(0.04, 2.3, 0.44, this.mat.gold, dx, 1.2, 0, vit);
    this.box(3.04, 0.04, 0.44, this.mat.gold, 0, 2.36, 0, vit);
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 2.25), this.mat.glass); gl.position.set(0, 1.2, 0.22); vit.add(gl);
    this.vitrineSlots = []; for (let k = 0; k < 3; k++) for (let c = 0; c < 4; c++) this.vitrineSlots.push(new THREE.Vector3(-1.1 + c * 0.73, 0.78 + k * 0.7, 0.02));
    const label = textSprite('Réserve', { size: 0.12, glow: '#ffb030' }); label.position.set(0, 2.6, 0); vit.add(label);
  }
  // fusionne les petits maillages fixes d'un groupe par matière : beaucoup moins d'appels de dessin (Quest)
  _merge(root) {
    root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), by = new Map();
    root.traverse(o => { if (o.isMesh && !o.isInstancedMesh && o.userData.door == null && !o.userData.keep) { if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(o); } });
    for (const [mat, list] of by) {
      if (list.length < 2) continue;
      const geos = list.map(o => { let g = o.geometry.clone(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)); if (g.index) g = g.toNonIndexed(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; });
      const merged = mergeGeometries(geos); if (!merged) continue;
      list.forEach(o => o.parent.remove(o)); const m = new THREE.Mesh(merged, mat); m.renderOrder = list[0].renderOrder; root.add(m);
    }
  }
  box(w, h, d, mat, x, y, z, parent = this.root) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); parent.add(m); return m; }

  /* ---------- livres (instanciés) sur les bibliothèques éclairées ---------- */
  _books() {
    const cols = [0xf4f0e8, 0xf4f0e8, 0xe9dcc4, 0xc8102e, 0x8a1c2b, 0xd4b06a, 0x2a2a2a, 0xffffff, 0xb08a5a, 0x5a1a1e];
    const geo = new THREE.BoxGeometry(1, 1, 1), mat = new THREE.MeshStandardMaterial({ roughness: .7 }), m = new THREE.Matrix4(), col = new THREE.Color(), q = new THREE.Quaternion();
    this.books = [];
    for (const s of ANCH.shelves || []) {
      const total = Math.ceil((s.a1 - s.a0) / 0.028) * s.ys.length, inst = new THREE.InstancedMesh(geo, mat, total); let i = 0;
      for (const y of s.ys) {
        let u = s.a0 + 0.06;
        while (u < s.a1 - 0.06 && i < total) {
          if (Math.random() < .05) { u += rand(0.15, 0.35); continue; }
          const bw = rand(0.024, 0.05), bh = Math.min(s.gap - 0.06, rand(0.2, 0.3)), bd = rand(0.17, 0.24), lean = Math.random() < .03 ? 0.25 : 0;
          const p = s.vert ? new THREE.Vector3(s.c, y + bh / 2, u + bw / 2) : new THREE.Vector3(u + bw / 2, y + bh / 2, s.c);
          q.setFromAxisAngle(s.vert ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1), lean);
          m.compose(p, q, s.vert ? new THREE.Vector3(bd, bh, bw) : new THREE.Vector3(bw, bh, bd));
          inst.setMatrixAt(i, m); inst.setColorAt(i, col.setHex(cols[Math.floor(Math.random() * cols.length)])); u += bw + 0.002; i++;
        }
      }
      inst.count = i; inst.computeBoundingSphere(); this.root.add(inst); this.books.push(inst);
    }
  }
  /* ---------- écrans : TV du salon (paysage), écran incurvé de la salle de jeu, néon manette ---------- */
  _screensTV() {
    const T = ANCH.tv; const tvTex = canvasTex(1024, 576, () => {});
    const tv = new THREE.Mesh(new THREE.PlaneGeometry(T.w, T.h), new THREE.MeshBasicMaterial({ map: tvTex })); tv.position.set(T.x, T.y, T.z); tv.rotation.y = T.rot; this.root.add(tv);
    this.screens.salon = { tex: tvTex, canvas: tvTex.image, mesh: tv };
    const G = ANCH.tvGame; const tex = canvasTex(1024, 320, () => {}); tex.wrapS = THREE.RepeatWrapping; tex.repeat.x = -1;
    const arc = G.w / G.r; const scr = new THREE.Mesh(new THREE.CylinderGeometry(G.r, G.r, G.h, 48, 1, true, -arc / 2, arc), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide }));
    scr.position.set(G.x, G.y, G.z - G.r); this.root.add(scr);
    this.screens.tv = { tex, canvas: tex.image, mesh: scr };
    const N = ANCH.neon;
    const neon = new THREE.Mesh(new THREE.PlaneGeometry(N.w, N.h), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: canvasTex(512, 300, (g, w, h) => {
      g.lineCap = 'round'; g.lineJoin = 'round';
      const pad = () => { g.beginPath(); g.moveTo(140, 70); g.lineTo(372, 70); g.bezierCurveTo(450, 70, 480, 150, 470, 220); g.bezierCurveTo(462, 270, 410, 280, 380, 240); g.lineTo(340, 190); g.lineTo(172, 190); g.lineTo(132, 240); g.bezierCurveTo(102, 280, 50, 270, 42, 220); g.bezierCurveTo(32, 150, 62, 70, 140, 70); g.moveTo(130, 120); g.lineTo(130, 160); g.moveTo(110, 140); g.lineTo(150, 140); };
      for (const [lw, c, b] of [[22, 'rgba(255,170,60,.35)', 30], [9, '#ffd27a', 14], [3, '#fff6e0', 0]]) { g.strokeStyle = c; g.lineWidth = lw; g.shadowColor = '#ffb030'; g.shadowBlur = b; pad(); g.stroke(); }
      g.fillStyle = '#fff1d0'; g.shadowBlur = 16; for (const [x, y] of [[370, 120], [400, 145], [340, 145], [370, 170]]) { g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); }
    }) }));
    neon.position.set(N.x, N.y, N.z); neon.rotation.y = Math.PI; this.root.add(neon); this.neon = neon;
    this._drawScreens();
  }
  _drawScreens() {
    const art = this._artImg || (this._artImg = Object.assign(new Image(), { src: 'assets/art/fuji.jpg', onload: () => this._drawScreens() }));
    const s = this.screens.salon; if (s && art.complete && art.width) { const g = s.canvas.getContext('2d'); g.drawImage(art, 0, 0, s.canvas.width, s.canvas.height); s.tex.needsUpdate = true; }
    this.drawTV('Salle de jeu', 'Tes jeux PC se lanceront d’ici');
  }
  drawTV(title, sub) {
    const s = this.screens.tv; if (!s) return; const g = s.canvas.getContext('2d'), w = s.canvas.width, h = s.canvas.height;
    const im = this._artImg && this._artImg.complete && this._artImg.width ? this._artImg : (this.cityTex && this.cityTex.soir && this.cityTex.soir.image);
    if (im && im.width) g.drawImage(im, 0, im.height * 0.2, im.width, im.height * 0.6, 0, 0, w, h); else { const grd = g.createLinearGradient(0, 0, w, h); grd.addColorStop(0, '#3a2210'); grd.addColorStop(1, '#0b0710'); g.fillStyle = grd; g.fillRect(0, 0, w, h); }
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, h - 90, w, 90);
    g.fillStyle = '#fff'; g.font = '800 40px Manrope,system-ui,sans-serif'; g.fillText(title, 40, h - 46);
    g.fillStyle = '#f1dfb8'; g.font = '500 22px Manrope,system-ui,sans-serif'; g.fillText(sub, 40, h - 16);
    s.tex.needsUpdate = true;
  }

  /* ---------- œuvres encadrées (originales, feuille d’or) ---------- */
  _art() {
    this.artMats = [];
    const frameMat = this.mat.gold, matMat = new THREE.MeshStandardMaterial({ color: 0xf6f1e6, roughness: .9 }); const AR = new THREE.Group(); this.root.add(AR);
    for (const [f, x, y, z, ry, w, h] of ART) {
      const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry;
      const t = this.loader.load(`assets/art/${f}.jpg`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      const m = new THREE.MeshStandardMaterial({ map: t, roughness: .75, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .2 }); this.artMats.push(m);
      const fw = 0.03, pad = 0.08, d = 0.035;
      const back = new THREE.Mesh(new THREE.BoxGeometry(w + 2 * pad, h + 2 * pad, 0.02), matMat); back.position.z = 0.01; g.add(back);
      const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); pic.position.z = 0.022; g.add(pic);
      const W = w + 2 * pad + 2 * fw, Hh = h + 2 * pad + 2 * fw;
      for (const [sx, sy, px, py] of [[W, fw, 0, Hh / 2 - fw / 2], [W, fw, 0, -Hh / 2 + fw / 2], [fw, Hh, W / 2 - fw / 2, 0], [fw, Hh, -W / 2 + fw / 2, 0]]) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, d), frameMat); b.position.set(px, py, d / 2); g.add(b);
      }
      AR.add(g);
    }
    this._merge(AR);
  }

  /* ---------- lanternes en papier suspendues, globes des suspensions ---------- */
  _lanterns() {
    const paper = canvasTex(256, 256, (g, w, h) => { const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#ffe9c4'); grd.addColorStop(.5, '#fff8ea'); grd.addColorStop(1, '#ffe2b0'); g.fillStyle = grd; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(170,130,70,.35)'; g.lineWidth = 2; for (let y = 8; y < h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } });
    this.paperMat = new THREE.MeshStandardMaterial({ map: paper, emissive: 0xffe0b0, emissiveMap: paper, emissiveIntensity: 1.2, roughness: .9, side: THREE.DoubleSide });
    this.emissive.push(this.paperMat);
    const cord = new THREE.MeshBasicMaterial({ color: 0x8a7050 }); const LR = new THREE.Group(); this.root.add(LR);
    for (const [x, y, z, s] of ANCH.paperLanterns || []) {
      const g = new THREE.Group(); g.position.set(x, y, z); LR.add(g);
      const b = new THREE.Mesh(new THREE.SphereGeometry(s / 2, 24, 16), this.paperMat); b.scale.y = 1.12; g.add(b);
      for (const sy of [1, -1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.2, s * 0.22, 0.04, 20), this.mat.gold); c.position.y = sy * s * 0.55; g.add(c); }
      const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.025, 0.25, 8), this.mat.gold); tassel.position.y = -s * 0.55 - 0.15; g.add(tassel);
      const top = 4.45 - y; const c = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, top, 4), cord); c.position.y = s * 0.55 + top / 2; g.add(c);
      const gl = glowSprite('#ffcf8a', s * 2.2); gl.material.opacity = 0.35; g.add(gl); this.lanternGlows = this.lanternGlows || []; this.lanternGlows.push(gl);
    }
    this.globeMat = new THREE.MeshStandardMaterial({ color: 0xfff6e6, emissive: 0xffd8a0, emissiveIntensity: 1.4, roughness: 0.2, transparent: true, opacity: 0.95 });
    this.emissive.push(this.globeMat);
    for (const [x, y, z] of ANCH.pendants || []) {
      const g = new THREE.Group(); g.position.set(x, y, z); LR.add(g);
      g.add(new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 14), this.globeMat));
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.06, 16), this.mat.gold); cap.position.y = 0.12; g.add(cap);
      const top = 4.2 - y; const c = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, top, 4), this.mat.gold); c.position.y = 0.15 + top / 2; g.add(c);
    }
    this._merge(LR);
  }
  _arcLamp() {
    const A = ANCH.arcLamp; if (!A) return;
    const pts = []; for (let k = 0; k <= 20; k++) { const t = k / 20; pts.push(new THREE.Vector3(A.x + (A.tx - A.x) * t, 0.05 + A.h * Math.sin(t * Math.PI * 0.62) * 1.05, A.z + (A.tz - A.z) * t)); }
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.015, 8), this.mat.gold); this.root.add(tube);
    const end = pts[pts.length - 1];
    const shade = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), this.mat.gold); shade.position.set(end.x, end.y - 0.05, end.z); this.root.add(shade);
    const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.19, 24), this.globeMat); bulb.rotation.x = Math.PI / 2; bulb.position.set(end.x, end.y - 0.051, end.z); this.root.add(bulb);
  }

  /* ---------- s'asseoir : zones cliquables invisibles sur les canapés, fauteuils, lit, transats ---------- */
  _seats() {
    this.ANCH_SEATS = ANCH.seats || []; this.seatMeshes = []; const m = new THREE.MeshBasicMaterial({ visible: false });
    (ANCH.seats || []).forEach(([x, z, yaw, h, r], i) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.3, 12), m); b.position.set(x, h, z); b.userData.seat = i; this.root.add(b); this.seatMeshes.push(b); });
  }
  /* ---------- bougies : cire ivoire + flamme qui vacille (2 appels de dessin pour toutes) ---------- */
  _candles() {
    const C = ANCH.candles || []; if (!C.length) return;
    const wax = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 16), new THREE.MeshStandardMaterial({ color: 0xfbf4e6, roughness: 0.5, emissive: 0xffb060, emissiveIntensity: 0.15 }), C.length);
    const flame = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffc070, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }), C.length);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion();
    C.forEach(([x, y, z, h], i) => { wax.setMatrixAt(i, M.compose(new THREE.Vector3(x, y + h / 2, z), Q, new THREE.Vector3(1, h, 1))); });
    this.root.add(wax); this.root.add(flame); this.candleFlame = flame; this.candleWax = wax;
    const glows = C.map(([x, y, z, h]) => { const g = glowSprite('#ffb050', 0.22); g.position.set(x, y + h + 0.03, z); this.root.add(g); return g; }); this.candleGlows = glows;
    this.anim.push((dt, t) => { C.forEach(([x, y, z, h], i) => { const f = 1 + 0.18 * Math.sin(t * 11 + i * 3) + 0.1 * Math.sin(t * 27 + i); flame.setMatrixAt(i, M.compose(new THREE.Vector3(x + 0.002 * Math.sin(t * 5 + i), y + h + 0.018, z), Q, new THREE.Vector3(0.007 * f, 0.02 * f, 0.007 * f))); glows[i].material.opacity = (this.phase === 'jour' ? 0.2 : 0.5) * f; }); flame.instanceMatrix.needsUpdate = true; });
  }
  /* ---------- rideaux de la chambre (voilage + rideaux lourds plissés) ---------- */
  _curtains() {
    const sheer = new THREE.MeshStandardMaterial({ color: 0xfffaf2, roughness: 1, transparent: true, opacity: .32, side: THREE.DoubleSide, depthWrite: false });
    const heavy = this._pbr('Fabric082A', 0.5, { color: 0xf3ead8, colorMap: false, rough: 0.95, roughMap: false }); heavy.side = THREE.DoubleSide;
    const fold = (w, h, amp, per, mat) => { const g = new THREE.PlaneGeometry(w, h, Math.ceil(w / 0.04), 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) / per * Math.PI * 2) * amp); g.computeVertexNormals(); return new THREE.Mesh(g, mat); };
    for (const C of ANCH.curtains || []) {
      const w = C.x1 - C.x0;
      const s = fold(w, C.h, 0.04, 0.16, sheer); s.position.set((C.x0 + C.x1) / 2, C.h / 2 + 0.02, C.z); s.userData.noReflect = true; this.root.add(s); this.sheer = s;
      for (const x of [C.x0 + 0.6, C.x1 - 0.6]) { const h = fold(1.1, C.h, 0.09, 0.22, heavy); h.position.set(x, C.h / 2 + 0.02, C.z + 0.12); this.root.add(h); }
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, w, 10), this.mat.gold); rod.rotation.z = Math.PI / 2; rod.position.set((C.x0 + C.x1) / 2, C.h + 0.05, C.z + 0.06); this.root.add(rod);
    }
  }
  _mirrors() {
    this.mirrorMeshes = [];
    for (const M of ANCH.mirrors || []) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(M.w, M.h), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.02, metalness: 1 }));
      m.position.set(M.x, M.y, M.z); m.rotation.y = M.rot; m.userData.noReflect = true; this.root.add(m); this.mirrorMeshes.push(m);
    }
  }

  /* ---------- eau : piscine à débordement, bain, normales animées ---------- */
  _waterNormal() {
    if (this._wn) return this._wn;
    const S = 256, data = new Uint8Array(S * S * 4);
    const waves = Array.from({ length: 14 }, () => ({ kx: Math.round(rand(-6, 6)), ky: Math.round(rand(-6, 6)), a: rand(0.2, 1), p: rand(0, 6.28) })).filter(w => w.kx || w.ky);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      let dx = 0, dy = 0; for (const w of waves) { const ph = 2 * Math.PI * (w.kx * x + w.ky * y) / S + w.p; const c = Math.cos(ph) * w.a; dx += c * w.kx; dy += c * w.ky; }
      const n = new THREE.Vector3(-dx * 0.02, -dy * 0.02, 1).normalize(); const i = (y * S + x) * 4;
      data[i] = (n.x * 0.5 + 0.5) * 255; data[i + 1] = (n.y * 0.5 + 0.5) * 255; data[i + 2] = (n.z * 0.5 + 0.5) * 255; data[i + 3] = 255;
    }
    const t = new THREE.DataTexture(data, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return (this._wn = t);
  }
  _water() {
    for (const W of WATER) {
      const nm = this._waterNormal().clone(); nm.needsUpdate = true; nm.repeat.set((W.x1 - W.x0) / 3, (W.z1 - W.z0) / 3);
      const pool = W.kind === 'piscine';
      const mat = new THREE.MeshPhysicalMaterial({ color: pool ? 0x7fd4e8 : 0xcfeef2, roughness: 0.04, metalness: 0, transmission: 0, transparent: true, opacity: pool ? 0.72 : 0.55, normalMap: nm, normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 1.2, emissive: 0x0a5a7a, emissiveIntensity: 0, depthWrite: false });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(W.x1 - W.x0, W.z1 - W.z0), mat); m.rotation.x = -Math.PI / 2; m.position.set((W.x0 + W.x1) / 2, W.y, (W.z0 + W.z1) / 2); m.userData.noReflect = true; this.root.add(m);
      this.waters.push({ mesh: m, nm, pool, speed: pool ? 0.02 : 0.01 });
    }
  }
  _fountain() {
    const F = ANCH.fountain; if (!F) return;
    const nm = this._waterNormal().clone(); nm.needsUpdate = true; nm.repeat.set(0.4, 0.4);
    const surf = new THREE.Mesh(new THREE.CircleGeometry(F.r, 32), new THREE.MeshPhysicalMaterial({ color: 0x9fc8c4, roughness: 0.03, transparent: true, opacity: 0.8, normalMap: nm, normalScale: new THREE.Vector2(0.6, 0.6) }));
    surf.rotation.x = -Math.PI / 2; surf.position.set(F.x, F.y + 0.005, F.z); this.root.add(surf); this.waters.push({ mesh: surf, nm, pool: false, speed: 0.06 });
    const [sx, sy, sz] = F.spout; const streamTex = canvasTex(32, 128, (g, w, h) => { for (let y = 0; y < h; y++) { g.fillStyle = `rgba(230,245,255,${0.25 + 0.35 * Math.random()})`; g.fillRect(0, y, w, 1); } }); streamTex.wrapT = THREE.RepeatWrapping;
    const len = sy - F.y; const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, len, 8, 1, true), new THREE.MeshBasicMaterial({ map: streamTex, transparent: true, depthWrite: false }));
    stream.position.set(sx, F.y + len / 2, sz + 0.02); this.root.add(stream);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.02, 0.05, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.set(sx, F.y + 0.008, sz + 0.02); this.root.add(ring);
    this.anim.push((dt, t) => { streamTex.offset.y = -t * 2.5; const k = (t * 1.4) % 1; ring.scale.setScalar(1 + k * 4); ring.material.opacity = 0.5 * (1 - k); });
    this.fountainPos = new THREE.Vector3(F.x, F.y, F.z);
  }
  _court() {
    const C = ANCH.court; if (!C) return; const w = C.x1 - C.x0, d = C.z1 - C.z0;
    const tex = canvasTex(1024, Math.round(1024 * d / w), (g, W, H) => {
      const s = W / w; g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 0.05 * s; g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, W - g.lineWidth, H - g.lineWidth);
      const hx = W / 2, hy = 1.575 * s;
      g.fillStyle = 'rgba(160,40,40,.55)'; g.fillRect(hx - 2.45 * s, 0, 4.9 * s, 5.8 * s); g.strokeRect(hx - 2.45 * s, 0, 4.9 * s, 5.8 * s);
      g.beginPath(); g.arc(hx, 5.8 * s, 1.8 * s, 0, Math.PI); g.stroke();
      g.beginPath(); g.moveTo(hx - 6.6 * s, 0); g.lineTo(hx - 6.6 * s, 2.99 * s); g.arc(hx, hy, 6.75 * s, Math.PI - 0.22, 0.22, true); g.lineTo(hx + 6.6 * s, 0); g.stroke();
      g.font = `800 ${1.2 * s}px Manrope,system-ui,sans-serif`; g.fillStyle = 'rgba(255,215,140,.8)'; g.textAlign = 'center'; g.fillText('RUBBY', hx, H - 1.6 * s);
    }, { srgb: true });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.85 }));
    p.rotation.x = -Math.PI / 2; p.position.set((C.x0 + C.x1) / 2, 0.014, (C.z0 + C.z1) / 2); this.root.add(p);
  }
  _fire() {
    const F = ANCH.fire; if (!F) return;
    const tex = canvasTex(64, 128, (g, w, h) => { const grd = g.createRadialGradient(w / 2, h * 0.8, 2, w / 2, h * 0.7, h * 0.7); grd.addColorStop(0, 'rgba(255,240,180,1)'); grd.addColorStop(.3, 'rgba(255,150,40,.9)'); grd.addColorStop(.7, 'rgba(200,60,10,.4)'); grd.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = grd; g.fillRect(0, 0, w, h); });
    const flames = [];
    for (let k = 0; k < 9; k++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); const a = k / 9 * Math.PI * 2; s.position.set(F[0] + Math.cos(a) * 0.25, F[1] + 0.25, F[2] + Math.sin(a) * 0.25); s.scale.set(0.35, 0.6, 1); this.root.add(s); flames.push(s); }
    this.flames = flames;
    this.anim.push((dt, t) => flames.forEach((s, i) => { const f = 0.8 + 0.3 * Math.sin(t * 9 + i * 2.1) + 0.15 * Math.sin(t * 23 + i); s.scale.set(0.3 * f, 0.6 * f, 1); s.material.opacity = 0.7 + 0.3 * Math.sin(t * 13 + i); }));
  }

  /* ---------- portes coulissantes shoji (cliquer pour ouvrir / fermer) ---------- */
  _doors() {
    const mat = new THREE.MeshStandardMaterial({ map: this._shojiTex(false), emissiveMap: this._shojiTex(true), emissive: 0xffd9a8, emissiveIntensity: 0.3, roughness: 0.9, side: THREE.DoubleSide });
    mat.map.repeat.set(1 / 0.5, 1 / 1.0); this.emissive.push(mat);
    for (const D of ANCH.doors || []) {
      const g = new THREE.Group(); g.position.set(D.x, 0, D.z); if (D.vert) g.rotation.y = Math.PI / 2; this.root.add(g);
      const panels = [];
      for (const s of [-1, 1]) {
        const p = new THREE.Group(); const pw = D.w / 2;
        const paper = new THREE.Mesh(new THREE.PlaneGeometry(pw - 0.06, D.h - 0.06), mat); paper.position.y = D.h / 2; p.add(paper);
        for (const [w, h, x, y] of [[pw, 0.04, 0, 0.02], [pw, 0.04, 0, D.h - 0.02], [0.04, D.h, -pw / 2 + 0.02, D.h / 2], [0.04, D.h, pw / 2 - 0.02, D.h / 2]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.04), this.mat.gold); b.position.set(x, y, 0); p.add(b); }
        p.position.set(s * pw / 2, 0, s * 0.02); g.add(p); panels.push({ p, s, pw });
        paper.userData.door = this.doors.length; this._merge(p);
      }
      this.doors.push({ g, panels, open: 1, target: 1, D });
    }
    this.anim.push(dt => { for (const d of this.doors) { d.open += (d.target - d.open) * Math.min(1, dt * 4); for (const P of d.panels) P.p.position.x = P.s * (P.pw / 2 + d.open * (P.pw * 0.98)); } });
    this.doorMeshes = []; for (const d of this.doors) d.g.traverse(o => { if (o.isMesh && o.userData.door != null) this.doorMeshes.push(o); });
  }
  toggleDoor(i) { const d = this.doors[i]; if (!d) return; d.target = d.target > 0.5 ? 0 : 1; if (this.onDoor) this.onDoor(d); return d.target; }

  /* ---------- meubles et objets 3D (Meshy + Poly Haven CC0), mêmes positions que pour la cuisson ---------- */
  _props() {
    // registre de la déco : chaque objet est éditable (mode Déco). Le décor répété reste instancié (léger pour le Quest)
    // tant qu'on ne le touche pas ; dès qu'on le prend, il devient un objet séparé.
    this.props = new THREE.Group(); this.root.add(this.props);
    const saved = store.get('deco1', null);
    const items = saved && saved.items ? saved.items : PROPS.map(([name, x, y, z, ry = 0, sc = 1], i) => ({ id: 'p' + i, src: name, p: [x, y, z], r: [0, ry / DEG2, 0], s: sc }))   // rotations en degrés;
    this.deco = { items: [], byId: {}, seq: saved ? saved.seq || 1 : 1 };
    const bySrc = {}; this.deco.pendingFixed = {};
    for (const it of items) { if (it.src.startsWith('fixed:')) { this.deco.pendingFixed[it.id] = it; continue; } this.deco.items.push(it); this.deco.byId[it.id] = it; (bySrc[it.src] = bySrc[it.src] || []).push(it); }
    this.propsReady = Promise.all(Object.entries(bySrc).map(async ([src, list]) => {
      let sc; try { sc = await this.model(src); } catch (e) { console.warn('modèle manquant', src); return; }
      const solo = list.filter(it => it.solo || (GRAB.has(src) && it.p[1] < 1.05)), many = list.filter(it => !solo.includes(it));
      for (const it of solo.concat(many.length < 2 ? many : [])) this._spawn(it, sc);
      const byRoom = {}; for (const it of many) (byRoom[roomAt(it.p[0], it.p[2])] = byRoom[roomAt(it.p[0], it.p[2])] || []).push(it);
      if (many.length >= 2) for (const grp of Object.values(byRoom)) { if (grp.length >= 2) this._instance(src, grp, sc); else this._spawn(grp[0], sc); }
    }));
  }
  // charge un modèle : local (assets/models) ou en direct depuis Poly Haven (CC0)
  model(src) {
    this._models = this._models || {};
    if (this._models[src]) return this._models[src];
    const local = src.startsWith('ph:') && LOCAL_MODELS.includes('ph_' + src.slice(3)) ? 'ph_' + src.slice(3) : src;
    let p;
    if (!local.startsWith('ph:')) p = new GLTFLoader().loadAsync(`assets/models/${local}.glb`);
    else p = fetch('https://api.polyhaven.com/files/' + local.slice(3)).then(r => r.json()).then(f => {
      const g = f.gltf['1k'] || f.gltf['2k']; const gl = g.gltf; const map = {}; for (const k in gl.include) map[k] = gl.include[k].url;
      const mgr = new THREE.LoadingManager(); mgr.setURLModifier(u => { for (const k in map) if (u.endsWith(k)) return map[k]; return u; });
      return new GLTFLoader(mgr).loadAsync(gl.url);
    });
    return (this._models[src] = p.then(g => { const sc = g.scene; sc.traverse(o => { if (o.isMesh && o.material) { o.material.envMapIntensity = 0.6; if (o.material.map) o.material.map.anisotropy = 4; o.castShadow = false; } }); sc.updateMatrixWorld(true); return sc; }));
  }
  _apply(it, o) {
    o.position.fromArray(it.p); o.rotation.set(it.r[0] * DEG2, it.r[1] * DEG2, it.r[2] * DEG2, 'YXZ'); o.scale.setScalar(it.s || 1);
    o.updateMatrixWorld(true); if (it.moved && !it.fixed) this._blob(it);
    o.traverse(m => { if (!m.isMesh) return; if (it.tint != null) { if (!m.userData.origMat) { m.userData.origMat = m.material; m.material = m.material.clone(); } m.material.color.setHex(it.tint); } else if (m.userData.origMat) { m.material = m.userData.origMat; delete m.userData.origMat; } });
  }
  _blob(it) {
    if (!it.obj || !it.moved) { if (it.shadow) it.shadow.visible = false; return; }
    if (!this._blobMat) this._blobMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.55, map: canvasTex(128, 128, (g, w, h) => { const r = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); r.addColorStop(0, 'rgba(30,20,10,.85)'); r.addColorStop(.55, 'rgba(30,20,10,.35)'); r.addColorStop(1, 'rgba(30,20,10,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); }) });
    if (!it.shadow) { it.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this._blobMat); it.shadow.rotation.x = -Math.PI / 2; it.shadow.renderOrder = 1; it.shadow.userData.noReflect = true; this.root.add(it.shadow); }
    const b = new THREE.Box3().setFromObject(it.obj), c = b.getCenter(new THREE.Vector3()), sz = b.getSize(new THREE.Vector3());
    it.shadow.visible = true; it.shadow.position.set(c.x, b.min.y + 0.003, c.z); it.shadow.scale.set(sz.x * 1.35 + 0.05, sz.z * 1.35 + 0.05, 1);
  }
  _spawn(it, sc) {
    const o = sc.clone(true); o.userData.prop = it.src; o.userData.decoId = it.id; this._apply(it, o); o.matrixAutoUpdate = false; this.props.add(o); it.obj = o; it.solo = true; return o;
  }
  _instance(src, list, sc) {
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
    sc.traverse(m => {
      if (!m.isMesh) return;
      const inst = new THREE.InstancedMesh(m.geometry, m.material, list.length);
      list.forEach((it, i) => { M.compose(V.fromArray(it.p), Q.setFromEuler(E.set(it.r[0] * DEG2, it.r[1] * DEG2, it.r[2] * DEG2, 'YXZ')), S.setScalar(it.s || 1)); inst.setMatrixAt(i, M.multiply(m.matrixWorld)); (it.inst = it.inst || []).push([inst, i]); });
      inst.computeBoundingSphere(); inst.userData.propInst = src; inst.userData.instItems = list; this.props.add(inst);
    });
  }
  _cloneFixed(it, src) {
    const o = src.clone(true); o.visible = true; o.traverse(c => { c.userData.decoId = it.id; }); o.userData.decoId = it.id; this.arch.add(o);
    it.obj = o; it.solo = true; it.fixed = true; it.base = src.userData.base0 || src.position.toArray(); if (!this.deco.byId[it.id]) { this.deco.items.push(it); this.deco.byId[it.id] = it; }
    this._apply(it, o); return o;
  }
  // --- API du mode Déco ---
  decoItemAt(hit) {
    if (!hit) return null; const o = hit.object;
    if (o.isInstancedMesh && o.userData.instItems) return o.userData.instItems[hit.instanceId] || null;
    for (let q = o; q; q = q.parent) if (q.userData && q.userData.decoId) return this.deco.byId[q.userData.decoId];
    return null;
  }
  async makeSolo(it) {
    if (it.obj) return it.obj;
    const Z = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const [inst, i] of it.inst || []) { inst.setMatrixAt(i, Z); inst.instanceMatrix.needsUpdate = true; }
    it.inst = null; const sc = await this.model(it.src); return this._spawn(it, sc);
  }
  updateItem(it) { if (it.obj) this._apply(it, it.obj); if (it.fixed && this.onFixedChange) this.onFixedChange(it); this.saveDeco(); }
  async addItem(src, p, r = [0, 0, 0], s = 1, tint) {
    const it = { id: 'u' + (this.deco.seq++), src, p: p.slice(), r: r.slice(), s, solo: true, moved: true }; if (tint != null) it.tint = tint;
    if (src.startsWith('fixed:')) { const n = this.fixedNodes && this.fixedNodes[src.slice(6)]; if (!n) return null; this._cloneFixed(it, n); this.saveDeco(); return it; }
    this.deco.items.push(it); this.deco.byId[it.id] = it;
    const sc = await this.model(src); this._spawn(it, sc); this.saveDeco(); return it;
  }
  removeItem(it) {
    if (it.fixed && it.id.startsWith('f:')) { it.hidden = true; if (it.obj) it.obj.visible = false; if (this.onFixedChange) this.onFixedChange(it); this.saveDeco(); return; }
    if (it.fixed && it.obj) { this.arch.remove(it.obj); it.obj = null; }
    if (it.obj) { this.props.remove(it.obj); it.obj = null; } if (it.shadow) { this.root.remove(it.shadow); it.shadow = null; }
    const Z = new THREE.Matrix4().makeScale(0, 0, 0); for (const [inst, i] of it.inst || []) { inst.setMatrixAt(i, Z); inst.instanceMatrix.needsUpdate = true; }
    this.deco.items = this.deco.items.filter(x => x !== it); delete this.deco.byId[it.id]; this.saveDeco();
  }
  saveDeco() {
    clearTimeout(this._saveT);
    this._saveT = setTimeout(() => store.set('deco1', { seq: this.deco.seq, items: this.deco.items.filter(it => !it.fixed || it.moved || it.hidden || !it.id.startsWith('f:')).map(({ id, src, p, r, s, tint, solo, moved, hidden }) => ({ id, src, p: p.map(v => +v.toFixed(4)), r: r.map(v => +v.toFixed(3)), s: +(s || 1).toFixed(4), tint, solo, moved, hidden })) }), 400);
  }

  /* ---------- particules (pétales, neige, feuilles) ---------- */
  _particles(n, box, color, size, speed, drift, parent = this.root) {
    const pos = new Float32Array(n * 3), vel = [];
    for (let i = 0; i < n; i++) { pos[i * 3] = rand(box.min.x, box.max.x); pos[i * 3 + 1] = rand(box.min.y, box.max.y); pos[i * 3 + 2] = rand(box.min.z, box.max.z); vel.push(rand(.4, 1)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color, size, transparent: true, opacity: .9, depthWrite: false })); pts.userData.noReflect = true; parent.add(pts);
    const f = (dt, t) => {
      for (let i = 0; i < n; i++) {
        pos[i * 3 + 1] -= speed * vel[i] * dt;
        if (drift) { pos[i * 3] += Math.sin(t * 0.7 + i) * 0.15 * dt; pos[i * 3 + 2] += Math.cos(t * 0.5 + i * 1.3) * 0.1 * dt; }
        if (pos[i * 3 + 1] < box.min.y) { pos[i * 3 + 1] = box.max.y; pos[i * 3] = rand(box.min.x, box.max.x); pos[i * 3 + 2] = rand(box.min.z, box.max.z); }
      }
      g.attributes.position.needsUpdate = true;
    };
    this.anim.push(f); return pts;
  }

  /* ---------- l'heure change : ciel, ville, lumière cuite, intensités ---------- */
  refresh() {
    const d = now(), s = season(d), ph = dayPhase(d);
    this.seasonKey = s.key; this.phase = ph;
    const skies = { jour: [[0, '#4f8fdc'], [.6, '#9cc6f0'], [1, '#dfeaf6']], soir: [[0, '#25205a'], [.45, '#9a3f6e'], [.7, '#f08a5a'], [1, '#ffc58a']], nuit: [[0, '#04050d'], [.55, '#0b0e2a'], [1, '#1c1636']] };
    this.sky.material.map = gradientTex(skies[ph]); this.sky.material.needsUpdate = true;
    this.stars.visible = ph === 'nuit';
    const ct = this.cityTex[ph] || this.cityTex.nuit;
    this.city.material.map = ct; this.city.material.needsUpdate = true;
    if (this.cityBack) { this.cityBack.material.map = ct; this.cityBack.material.color.setHex(ph === 'nuit' ? 0x9a9aa8 : 0xc8c8c8); this.cityBack.material.needsUpdate = true; }
    if (this.towerMat) { this.towerMat.emissiveIntensity = ph === 'jour' ? 0.0 : ph === 'soir' ? 0.5 : 1.0; this.towerMat.color.setHex(ph === 'jour' ? 0x8a98aa : 0x2a3040); }
    if (this.lm) { if (this._lmLoad) this._lmLoad(ph === 'soir' && this.noSoir ? 'nuit' : ph); const lp = ph === 'soir' && this.noSoir ? 'nuit' : ph, k = ph === 'soir' && this.noSoir ? 1.15 : 1.0; const grade = { jour: [1, 1, 1, 1], soir: [1, 0.93, 0.82, 0.95], nuit: [1, 0.86, 0.66, 0.72] }[ph];   // nuit : plus sombre et dorée, comme les images
      for (const m of this.archMats) {
        m.lightMap = this.lm[m.userData.zone + lp] || m.lightMap || this.lm[m.userData.zone + 'nuit'] || PH.lightMap; m.lightMapIntensity = LM_SCALE * k * Math.PI * grade[3];
        if (!m.userData.c0) m.userData.c0 = m.color.clone(); m.color.copy(m.userData.c0).multiply(new THREE.Color(grade[0], grade[1], grade[2]));
      } }
    this.hemi.intensity = { jour: 0.6, soir: 0.5, nuit: 0.5 }[ph]; this.hemi.color.setHex(ph === 'jour' ? 0xfff6ea : 0xffd2a0); this.hemi.groundColor.setHex(ph === 'jour' ? 0x8a7a68 : 0x7a5a38);   // les objets 3D reçoivent la même lumière dorée que la pièce
    this.sun.intensity = { jour: 0.9, soir: 0.8, nuit: 0.05 }[ph]; this.sun.color.setHex(ph === 'soir' ? 0xffa060 : 0xfff1dd); this.sun.position.set(ph === 'soir' ? -22 : -6, ph === 'soir' ? 3 : 12, ph === 'soir' ? -12 : -14);
    this.lampLights.forEach(l => l.intensity = ph === 'jour' ? 0.15 : 0.9);
    this.scene.environmentIntensity = ph === 'jour' ? 0.3 : 0.15;
    this.renderer.toneMappingExposure = { jour: 1.0, soir: 1.0, nuit: 0.9 }[ph];   // la nuit plus contrastée, plus dorée
    if (this.shojiMat) this.shojiMat.emissiveIntensity = ph === 'jour' ? 0.35 : 1.0;
    if (this.paperMat) this.paperMat.emissiveIntensity = ph === 'jour' ? 0.35 : 1.3;
    if (this.globeMat) this.globeMat.emissiveIntensity = ph === 'jour' ? 0.4 : 1.6;
    (this.lanternGlows || []).forEach(g => g.material.opacity = ph === 'jour' ? 0.08 : 0.35);
    if (this.ledMat) this.ledMat.color.setHex(ph === 'jour' ? 0xd8c8a8 : 0xffd9a0);
    this.waters.forEach(w => { if (w.pool) w.mesh.material.emissiveIntensity = ph === 'jour' ? 0 : 0.8; });
    (this.flames || []).forEach(f => f.visible = ph !== 'jour');
    (this.artMats || []).forEach(m => m.emissiveIntensity = ph === 'jour' ? 0.1 : 0.28);
    this.root.remove(this.seasonal); this.seasonal = new THREE.Group(); this.root.add(this.seasonal);
    this.anim = this.anim.filter(f => !f.seasonal);
    const outside = new THREE.Box3(new THREE.Vector3(-20, -2, -40), new THREE.Vector3(20, 10, -8.4));
    const tag = () => { this.anim[this.anim.length - 1].seasonal = true; };
    if (s.base === 'hiver') { this._particles(700, outside, 0xffffff, 0.06, 0.8, true, this.seasonal); tag(); }
    if (s.base === 'printemps') { this._particles(400, outside, 0xffb7cc, 0.08, 0.5, true, this.seasonal); tag(); }
    if (s.base === 'automne') { this._particles(250, outside, 0xd2502a, 0.1, 0.6, true, this.seasonal); tag(); }
    this._particles(80, new THREE.Box3(new THREE.Vector3(2.5, 0.2, 4.2), new THREE.Vector3(6.5, 3.4, 8.4)), 0xffb7cc, 0.03, 0.18, true, this.seasonal); tag();   // pétales du jardin zen
    this._particles(50, new THREE.Box3(new THREE.Vector3(-10.2, 0.7, -7.6), new THREE.Vector3(-7.0, 3.2, -5.0)), 0xffb7cc, 0.03, 0.18, true, this.seasonal); tag();   // sakura du salon
    if (s.key === 'noel') this._noel();
    if (s.key === 'halloween') this._halloween();
    if (s.key === 'valentin') this._valentin();
    if (this._probes && this._lastPh !== ph) setTimeout(() => this.captureReflections(), 200);
    this._lastPh = ph;
  }
  _noel() {
    const G = this.seasonal, [x, z] = NOEL;
    const green = new THREE.MeshStandardMaterial({ color: 0x1f5a34, roughness: .8 });
    for (let k = 0; k < 4; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.85 - k * 0.17, 0.8, 16), green); c.position.set(x, 0.6 + k * 0.48, z); G.add(c); }
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), new THREE.MeshBasicMaterial({ color: 0xffd36b })); star.position.set(x, 2.5, z); G.add(star);
    const lights = []; const cols = [0xff3d6e, 0xffd36b, 0xffffff, 0xffb030];
    for (let k = 0; k < 50; k++) { const a = k * 0.9, hgt = 0.45 + (k / 50) * 1.8, r = 0.8 * (1 - (k / 50) * 0.85); const b = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshBasicMaterial({ color: cols[k % 4] })); b.position.set(x + Math.cos(a) * r, hgt, z + Math.sin(a) * r); G.add(b); lights.push(b); }
    const f = (dt, t) => lights.forEach((b, i) => b.visible = Math.sin(t * 3 + i * 1.7) > -0.6); f.seasonal = true; this.anim.push(f);
  }
  _halloween() {
    const G = this.seasonal; const orange = new THREE.MeshStandardMaterial({ color: 0xff7a1a, emissive: 0xff5a00, emissiveIntensity: .5, roughness: .7 });
    for (const [x, z] of [[-4.5, -1.2], [1.5, -1.2], [-8, 1.3], [6, 1.3], [-1, 1.3]]) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), orange); p.scale.y = 0.8; p.position.set(x, 0.16, z); G.add(p); const face = glowSprite('#ffd36b', 0.25); face.position.set(x, 0.2, z + 0.15); G.add(face); }
  }
  _valentin() {
    const G = this.seasonal; const hs = new THREE.Shape(); hs.moveTo(0, 0.25); hs.bezierCurveTo(0, 0.3, -0.05, 0.4, -0.2, 0.4); hs.bezierCurveTo(-0.45, 0.4, -0.45, 0.12, -0.45, 0.12); hs.bezierCurveTo(-0.45, 0, -0.3, -0.15, 0, -0.35); hs.bezierCurveTo(0.3, -0.15, 0.45, 0, 0.45, 0.12); hs.bezierCurveTo(0.45, 0.12, 0.45, 0.4, 0.2, 0.4); hs.bezierCurveTo(0.05, 0.4, 0, 0.3, 0, 0.25);
    const geo = new THREE.ShapeGeometry(hs), mat = new THREE.MeshBasicMaterial({ color: 0xff3d6e, side: THREE.DoubleSide, transparent: true, opacity: .85 });
    const hearts = []; for (let k = 0; k < 30; k++) { const h = new THREE.Mesh(geo, mat); h.scale.setScalar(rand(.15, .3)); h.position.set(rand(-10, 6), rand(0.5, 3.2), rand(-7.5, -0.5)); G.add(h); hearts.push(h); }
    const f = (dt, t) => hearts.forEach((h, i) => { h.position.y += Math.sin(t + i) * 0.002; h.rotation.y = t * 0.6 + i; }); f.seasonal = true; this.anim.push(f);
  }

  // les 4 lampes dynamiques se placent sur les points de lumière les plus proches du joueur
  followPlayer(pos) {
    const near = LAMPS.map(p => [p, (p[0] - pos.x) ** 2 + (p[2] - pos.z) ** 2]).sort((a, b) => a[1] - b[1]).slice(0, 4);
    near.forEach(([p], i) => this.lampLights[i].position.set(p[0], p[1], p[2]));
  }
  update(dt, t) {
    for (const f of this.anim) f(dt, t);
    if (this.benchRing) this.benchRing.rotation.z = t * 0.4;
    for (const w of this.waters) { w.nm.offset.set(t * w.speed, t * w.speed * 0.7); }
    if (this.neon) this.neon.material.opacity = 0.92 + 0.08 * Math.sin(t * 7) * (Math.sin(t * 0.7) > 0.95 ? 1 : 0);
  }
}
