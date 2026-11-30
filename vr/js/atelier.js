// Atelier holographique : un objet en pièces qu'on attrape, agrandit à deux mains,
// éclate en vue éclatée (avec des milliers de fragments), re-stylise pièce par pièce,
// accroche au poignet, et que Rubby range dans sa réserve (avec ses versions).
import * as THREE from 'three';
import { Panel, store, rand } from './util.js';

export const STYLES = [
  { name: 'Rubis', color: 0xc81d3f, metalness: .6, roughness: .3 },
  { name: 'Carbone', color: 0x1e1e24, metalness: .3, roughness: .45 },
  { name: 'Or', color: 0xe8b04a, metalness: .95, roughness: .22 },
  { name: 'Verre holo', color: 0x9fe7ff, metalness: 0, roughness: .05, opacity: .45, emissive: 0x2a9fd0 },
  { name: 'Néon', color: 0xff6f93, metalness: 0, roughness: .4, emissive: 0xff3d6e },
  { name: 'Blanc perle', color: 0xfbf5f1, metalness: .2, roughness: .35 }
];

// définition des pièces : nom, géométrie, position montée, direction d'éclatement, style de départ
function partDefs() {
  const d = [];
  d.push({ id: 'bracelet', name: 'Bracelet', geo: new THREE.TorusGeometry(0.06, 0.016, 12, 32), pos: [0, 0, 0], rot: [Math.PI / 2, 0, 0], dir: [0, -1, 0], style: 1 });
  d.push({ id: 'plaque', name: 'Plaque', geo: new THREE.BoxGeometry(0.075, 0.018, 0.1), pos: [0, 0.074, 0], dir: [0, 1, 0], style: 0 });
  d.push({ id: 'cartouche', name: 'Cartouche', geo: new THREE.CylinderGeometry(0.016, 0.016, 0.09, 16), pos: [0, 0.095, 0], rot: [Math.PI / 2, 0, 0], dir: [0, 1.4, 0.3], style: 3 });
  d.push({ id: 'buse', name: 'Buse', geo: new THREE.ConeGeometry(0.014, 0.035, 14), pos: [0, 0.095, -0.065], rot: [-Math.PI / 2, 0, 0], dir: [0, 0.4, -1], style: 2 });
  d.push({ id: 'bouton', name: 'Bouton', geo: new THREE.CylinderGeometry(0.008, 0.008, 0.008, 12), pos: [0.03, 0.087, 0.03], dir: [0.6, 1, 0.4], style: 4 });
  d.push({ id: 'ecran', name: 'Écran', geo: new THREE.BoxGeometry(0.03, 0.003, 0.03), pos: [-0.022, 0.085, 0.028], dir: [-0.8, 1, 0.3], style: 3 });
  d.push({ id: 'aileG', name: 'Ailette gauche', geo: new THREE.BoxGeometry(0.008, 0.03, 0.09), pos: [-0.046, 0.07, 0], dir: [-1, 0.2, 0], style: 0 });
  d.push({ id: 'aileD', name: 'Ailette droite', geo: new THREE.BoxGeometry(0.008, 0.03, 0.09), pos: [0.046, 0.07, 0], dir: [1, 0.2, 0], style: 0 });
  d.push({ id: 'anneau', name: 'Anneau lumineux', geo: new THREE.TorusGeometry(0.02, 0.003, 8, 24), pos: [0, 0.095, -0.045], rot: [0, 0, 0], dir: [0, 0.2, -1.3], style: 4 });
  for (let k = 0; k < 4; k++) d.push({ id: 'vis' + k, name: 'Vis', geo: new THREE.CylinderGeometry(0.004, 0.004, 0.006, 8), pos: [k % 2 ? 0.03 : -0.03, 0.085, k < 2 ? -0.04 : 0.042], dir: [k % 2 ? 0.5 : -0.5, 1.3, k < 2 ? -0.5 : 0.5], style: 2 });
  d.push({ id: 'cable', name: 'Câble', geo: new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.03, 0.08, 0.04), new THREE.Vector3(0.05, 0.05, 0.03), new THREE.Vector3(0.055, 0.02, -0.02), new THREE.Vector3(0.03, 0.06, -0.05)]), 20, 0.003, 6), pos: [0, 0, 0], dir: [1.2, -0.4, 0], style: 4 });
  return d;
}

export class Atelier {
  constructor(app) {
    this.app = app; this.parts = []; this.exploded = 0; this.explodeGoal = 0; this.onWrist = false; this.selected = null; this.autoSpin = true;
    this.obj = new THREE.Group(); this.obj.name = 'creation'; app.scene.add(this.obj);
    this.home = app.world.benchTop.clone().add(new THREE.Vector3(0, 0.38, 0));
    this.obj.position.copy(this.home); this.obj.scale.setScalar(3.2);
    this.creationId = store.get('currentId', 'c' + Date.now()); this.name = 'Lanceur de poignet';
    for (const def of partDefs()) {
      const mat = new THREE.MeshStandardMaterial({ transparent: true });
      const m = new THREE.Mesh(def.geo, mat); m.position.fromArray(def.pos); if (def.rot) m.rotation.fromArray(def.rot);
      m.userData.part = { def, style: def.style, home: m.position.clone(), dir: new THREE.Vector3().fromArray(def.dir).normalize() };
      this.obj.add(m); this.parts.push(m); this.applyStyle(m);
    }
    this._fragments(); this._panel(); this._loadState(store.get('bench', null));
    this.minis = []; this.renderReserve();
  }
  applyStyle(m) {
    const p = m.userData.part, s = STYLES[p.style], mat = m.material;
    mat.color.set(s.color); mat.metalness = s.metalness; mat.roughness = s.roughness; mat.opacity = s.opacity || 1; mat.transparent = !!s.opacity;
    mat.emissive.set(s.emissive || 0x000000); mat.emissiveIntensity = s.emissive ? 0.8 : 0;
    if (m === this.selected) { mat.emissive.set(0xffffff); mat.emissiveIntensity = 0.35; }
  }

  /* ---------- fragments de la vue éclatée ---------- */
  _fragments() {
    const N = 1500; this.fragN = N;
    this.frag = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.004, 0), new THREE.MeshBasicMaterial({ color: 0xff6f93, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }), N);
    this.fragV = []; for (let i = 0; i < N; i++) this.fragV.push(new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(rand(0.05, 0.35)));
    this.fragT = 9; this.obj.add(this.frag); this.frag.frustumCulled = false;
  }
  burst() { this.fragT = 0; }

  /* ---------- panneau de commande ---------- */
  _panel() {
    this.panel = new Panel({ w: 0.9, h: 0.42, px: 900, title: 'Atelier' });
    this.panel.mesh.position.copy(this.app.world.benchTop).add(this.app.world.benchPanel.offset); this.panel.mesh.rotation.y = this.app.world.benchPanel.rot;
    this.app.scene.add(this.panel.mesh); this.refreshPanel();
  }
  refreshPanel() {
    const sel = this.selected && this.selected.userData.part;
    const lines = [this.name + (this.onWrist ? ' · sur ton poignet' : '') + ` · taille ×${(this.obj.scale.x / 3.2).toFixed(1)}`];
    if (this.explodeGoal) lines.push(sel ? `Pièce : ${sel.def.name} · style ${STYLES[sel.style].name}` : 'Vue éclatée : touche une pièce pour changer son style.');
    else lines.push('Attrape-le, écarte les deux mains pour l’agrandir, ou éclate-le.');
    const b = [];
    b.push({ label: this.explodeGoal ? 'Réassembler' : 'Désassembler', primary: true, onClick: () => this.toggleExplode() });
    if (sel) b.push({ label: 'Style suivant', onClick: () => this.cycleStyle(1) }, { label: 'Style précédent', onClick: () => this.cycleStyle(-1) });
    b.push({ label: this.onWrist ? 'Retirer du poignet' : 'Au poignet', onClick: () => this.toggleWrist() });
    b.push({ label: 'Garder', onClick: () => this.keep() });
    const vers = (this.reserve().find(r => r.id === this.creationId) || {}).versions || [];
    if (vers.length > 1) b.push({ label: 'Version d’avant', onClick: () => this.previousVersion() });
    this.panel.set({ title: 'Atelier', lines, buttons: b });
  }

  /* ---------- actions ---------- */
  toggleExplode() {
    this.explodeGoal = this.explodeGoal ? 0 : 1; this.burst();
    if (!this.explodeGoal) this.select(null);
    this.app.rubby.say(this.explodeGoal ? 'Et voilà, toutes les pièces ! Touchez-en une pour changer son style.' : 'Je remets tout en place.');
    this.refreshPanel(); this.saveBench();
  }
  select(m) { const prev = this.selected; this.selected = m; if (prev) this.applyStyle(prev); if (m) this.applyStyle(m); this.refreshPanel(); }
  cycleStyle(d) {
    if (!this.selected) return; const p = this.selected.userData.part;
    p.style = (p.style + d + STYLES.length) % STYLES.length; this.applyStyle(this.selected);
    // la même pièce en plusieurs exemplaires (vis, ailettes) change ensemble
    const fam = p.def.id.replace(/\d$/, '').replace(/[GD]$/, '');
    this.parts.forEach(o => { const q = o.userData.part; if (o !== this.selected && q.def.id.replace(/\d$/, '').replace(/[GD]$/, '') === fam) { q.style = p.style; this.applyStyle(o); } });
    this.refreshPanel(); this.saveBench();
  }
  toggleWrist() {
    this.onWrist = !this.onWrist;
    if (!this.onWrist) { this.app.scene.add(this.obj); this.obj.position.copy(this.home); this.obj.quaternion.identity(); this.obj.scale.setScalar(3.2); }
    else { this.explodeGoal = 0; this.select(null); this.app.rubby.say('Il vous va très bien, maître !'); }
    this.refreshPanel();
  }
  _wristAnchor() {
    const A = this.app, I = A.input;
    if (A.renderer.xr.isPresenting) { const R = I.rightXR; if (!R) return null; return R.kind === 'hand' ? I.jointObj(R, 'wrist') : R.grip; }
    return A.camera; // en mode navigateur : on le voit en bas à droite de l'écran
  }

  /* ---------- réserve (sauvegarde + versions) ---------- */
  state() { return { id: this.creationId, name: this.name, scale: this.obj.scale.x, exploded: this.explodeGoal, styles: this.parts.map(m => m.userData.part.style) }; }
  _loadState(s) {
    if (!s) return; this.creationId = s.id || this.creationId; this.name = s.name || this.name;
    if (s.styles) this.parts.forEach((m, i) => { if (s.styles[i] != null) { m.userData.part.style = s.styles[i]; this.applyStyle(m); } });
    if (s.scale) this.obj.scale.setScalar(s.scale); this.explodeGoal = s.exploded || 0; this.exploded = this.explodeGoal;
  }
  saveBench() { store.set('bench', this.state()); store.set('currentId', this.creationId); }
  reserve() { return store.get('reserve', []); }
  keep() {
    const all = this.reserve(); let item = all.find(r => r.id === this.creationId);
    const snap = Object.assign(this.state(), { at: Date.now() });
    if (!item) { item = { id: this.creationId, name: this.name, versions: [] }; all.push(item); }
    item.versions.push(snap); if (item.versions.length > 20) item.versions.shift();
    store.set('reserve', all.slice(-12)); this.saveBench(); this.renderReserve(); this.refreshPanel();
    this.app.rubby.say(`Je range « ${this.name} » dans la réserve. Version ${item.versions.length}, bien au chaud.`);
  }
  previousVersion() {
    const item = this.reserve().find(r => r.id === this.creationId); if (!item || item.versions.length < 2) return;
    const all = this.reserve(); const it = all.find(r => r.id === this.creationId); it.versions.pop(); store.set('reserve', all);
    this._loadState(it.versions[it.versions.length - 1]); this.saveBench(); this.renderReserve(); this.refreshPanel();
    this.app.rubby.say('Je vous ressors la version d’avant.');
  }
  takeOut(id) {
    const it = this.reserve().find(r => r.id === id); if (!it) return;
    if (this.onWrist) this.toggleWrist();
    this._loadState(it.versions[it.versions.length - 1]); this.saveBench(); this.refreshPanel();
    this.app.rubby.say(`Voilà « ${it.name} », exactement comme vous l’aviez laissé.`);
  }
  newCreation() { this.creationId = 'c' + Date.now(); this.name = 'Création ' + (this.reserve().length + 1); this.parts.forEach(m => { m.userData.part.style = m.userData.part.def.style; this.applyStyle(m); }); this.saveBench(); this.refreshPanel(); }
  renderReserve() {
    const W = this.app.world; this.minis.forEach(m => m.parent && m.parent.remove(m)); this.minis = [];
    this.reserve().forEach((it, i) => {
      const slot = W.vitrineSlots[i]; if (!slot) return; const v = it.versions[it.versions.length - 1];
      const g = new THREE.Group(); g.position.copy(slot); g.scale.setScalar(1.4);
      partDefs().forEach((def, k) => { const s = STYLES[v.styles[k] != null ? v.styles[k] : def.style]; const mm = new THREE.Mesh(def.geo, new THREE.MeshStandardMaterial({ color: s.color, metalness: s.metalness, roughness: s.roughness, emissive: s.emissive || 0, emissiveIntensity: s.emissive ? .8 : 0, transparent: !!s.opacity, opacity: s.opacity || 1 })); mm.position.fromArray(def.pos); if (def.rot) mm.rotation.fromArray(def.rot); mm.userData.mini = it.id; g.add(mm); });
      const hit = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.22), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 0.05; hit.userData.mini = it.id; g.add(hit);
      W.vitrine.add(g); this.minis.push(g);
    });
  }

  /* ---------- attraper / agrandir ---------- */
  grabStart(p, hitPoint) {
    if (this.onWrist) return false;
    const dist = p.ray.origin.distanceTo(hitPoint);
    this.grabs = this.grabs || [];
    if (this.grabs.find(g => g.p === p)) return true;
    this.grabs.push({ p, dist, offset: this.obj.position.clone().sub(hitPoint) });
    if (this.grabs.length === 2) { this.scale0 = this.obj.scale.x; this.span0 = this.grabs[0].p.ray.origin.distanceTo(this.grabs[1].p.ray.origin); }
    this.autoSpin = false; return true;
  }
  grabEnd(p) { if (!this.grabs) return; this.grabs = this.grabs.filter(g => g.p !== p); if (!this.grabs.length) { this.saveBench(); this.refreshPanel(); } }
  wheel(dy) { const s = THREE.MathUtils.clamp(this.obj.scale.x * (dy > 0 ? 0.9 : 1.1), 0.8, 9); this.obj.scale.setScalar(s); this.refreshPanel(); }

  update(dt, t) {
    // éclatement animé
    this.exploded += (this.explodeGoal - this.exploded) * (1 - Math.exp(-dt * 6));
    const e = this.exploded;
    for (const m of this.parts) { const p = m.userData.part; m.position.copy(p.home).addScaledVector(p.dir, e * 0.09); if (e > 0.02) m.rotation.y += dt * 0.3 * (p.dir.x || 0.3); }
    // fragments
    this.fragT += dt; const ft = this.fragT, fm = this.frag.material; fm.opacity = Math.max(0, 1 - ft / 1.4);
    if (ft < 1.5) { const M = new THREE.Matrix4(); for (let i = 0; i < this.fragN; i++) { const v = this.fragV[i], k = Math.sin(Math.min(ft / 1.4, 1) * Math.PI); M.makeTranslation(v.x * k, v.y * k, v.z * k); this.frag.setMatrixAt(i, M); } this.frag.instanceMatrix.needsUpdate = true; }
    // tenu dans la main / au rayon
    if (this.grabs && this.grabs.length && !this.onWrist) {
      if (this.grabs.length === 2) { const span = this.grabs[0].p.ray.origin.distanceTo(this.grabs[1].p.ray.origin); this.obj.scale.setScalar(THREE.MathUtils.clamp(this.scale0 * span / Math.max(this.span0, 0.01), 0.8, 9)); }
      const g = this.grabs[0]; const pt = g.p.ray.origin.clone().addScaledVector(g.p.ray.direction, g.dist); this.obj.position.copy(pt.add(g.offset));
    } else if (this.onWrist) {
      const a = this._wristAnchor();
      if (a) { if (this.obj.parent !== a) { a.add(this.obj); this.obj.scale.setScalar(a === this.app.camera ? 0.9 : 1); }
        if (a === this.app.camera) { this.obj.position.set(0.16, -0.12, -0.35); this.obj.rotation.set(0.4, t * 0.4, 0); }
        else { this.obj.position.set(0, -0.005, 0.05); this.obj.rotation.set(Math.PI, 0, 0); } }
    } else if (this.autoSpin) this.obj.rotation.y += dt * 0.35;
    this.minis.forEach((m, i) => m.rotation.y = t * 0.5 + i);
    this.panel.mesh.visible = !this.app.inLink;
  }
}
