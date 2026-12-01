// Mode Déco : tu décores toi-même tout l'appartement.
// - Réserve : catalogue de tous nos objets + les 500+ modèles CC0 de Poly Haven chargés en direct.
// - Tu prends n'importe quel objet (pointé ou attrapé), tu le déplaces au millimètre et le tournes au dixième de degré.
// - Tout est sauvegardé automatiquement ; export/import de ta déco en fichier.
import * as THREE from 'three';
import { Panel, toast, store, roundRect } from './util.js';
import { LOCAL_MODELS } from './layout.js';

const NAMES = {
  '02_grand_sakura': 'Grand cerisier', '03_lanterne_papier': 'Lanterne en papier', '04_lanterne_doree_sol': 'Lanterne dorée', '05_bonsai': 'Bonsaï',
  '06_vase_branche_sakura': 'Vase et branche de sakura', '07_bambou_en_pot': 'Bambou en pot', '08_plante_tombante': 'Plante tombante', '09_coussin_rouge': 'Coussin rouge',
  '10_rochers_zen': 'Rochers zen', '11_sphere_doree': 'Sphère dorée', '12_fauteuil_gaming': 'Fauteuil gaming', '13_tasse_the': 'Tasse de thé', '14_pot_crayons': 'Pot à crayons',
  '15_tabouret': 'Tabouret', '16_tablette_etabli': 'Tablette', '17_panneau_outils': 'Panneau à outils', '18_fauteuil_lecture': 'Fauteuil de lecture', '19_banquette': 'Banquette',
  '20_canape_angle': "Canapé d'angle", '21_service_the': 'Service à thé', '22_mini_frigo': 'Mini-frigo', '23_manette': 'Manette', '24_casque_audio': 'Casque audio', '25_enceinte': 'Enceinte'
};
const CAT_FR = { decorative: 'Déco', vases: 'Vases', plants: 'Plantes', 'potted plants': 'Plantes', furniture: 'Meubles', seating: 'Sièges', table: 'Tables', shelves: 'Rangements', bed: 'Lits',
  lighting: 'Luminaires', books: 'Livres', dishes: 'Vaisselle', food: 'Cuisine', containers: 'Contenants', electronics: 'Électronique', appliances: 'Électroménager', props: 'Objets',
  rocks: 'Pierres', nature: 'Nature', trees: 'Arbres', flowers: 'Fleurs', 'wall decoration': 'Murs', office: 'Bureau', tools: 'Outils', instrument: 'Instruments', succulent: 'Plantes' };
const TABS = ['Tout', 'Rubby', 'Déco', 'Vases', 'Plantes', 'Meubles', 'Sièges', 'Tables', 'Luminaires', 'Livres', 'Vaisselle', 'Cuisine', 'Électronique', 'Pierres', 'Murs', 'Objets'];
const TINTS = [null, 0xffffff, 0xf3e9d8, 0xe3c38a, 0xc8102e, 0x1a1a1a, 0x7a8c6a, 0x6a88b0];
const DEG = Math.PI / 180;

export class Deco {
  constructor(app) {
    this.app = app; this.active = false; this.sel = null; this.moveStep = 0.01; this.rotStep = 1; this.page = 0; this.tab = 'Tout'; this.query = '';
    this.box = new THREE.Box3Helper(new THREE.Box3(), 0xffc455); this.box.visible = false; app.scene.add(this.box);
    this.edit = new Panel({ w: 0.62, h: 0.56, px: 900, title: 'Déco' }); this.edit.mesh.visible = false; app.scene.add(this.edit.mesh);
    this.cat = new CatalogPanel(this); this.cat.mesh.visible = false; app.scene.add(this.cat.mesh);
    this._dom();
    addEventListener('keydown', e => this._key(e));
  }

  /* ---------- catalogue ---------- */
  async catalog() {
    if (this._cat) return this._cat;
    const list = LOCAL_MODELS.filter(n => !n.startsWith('ph_')).map(n => ({ src: n, name: NAMES[n] || n, cats: ['Rubby'], thumb: `assets/thumbs/${n}.jpg` }));
    // meubles de l'appartement (canapés, tables, lit…) : on peut les dupliquer depuis la réserve
    const FN = { canape: 'Canapé', table: 'Table', appoint: "Table d'appoint", tapis: 'Tapis', lit: 'Lit', banc: 'Banc', chevet: 'Chevet', ilot: 'Îlot en marbre', bureau: 'Bureau', meuble: 'Meuble en marbre', rangement: 'Rangement', console: 'Console', coiffeuse: 'Coiffeuse', transat: 'Transat', parasol: 'Parasol', jardiniere: 'Jardinière', tabouret: 'Tabouret', banquette: 'Banquette', desk: 'Bureau' };
    const seen = new Set();
    for (const grp of Object.keys(this.app.world.fixedNodes || {})) {
      const base = grp.replace(/_\d+$/, ''); if (seen.has(base)) continue; seen.add(base);
      const key = Object.keys(FN).find(k => base.includes(k)); const room = base.split('_')[0];
      list.push({ src: 'fixed:' + grp, name: (key ? FN[key] : base) + ' (' + room + ')', cats: ['Meubles', 'Rubby'], thumb: 'assets/thumbs/meuble.jpg' });
    }
    try {
      const ph = await fetch('https://api.polyhaven.com/assets?t=models').then(r => r.json());
      for (const [id, a] of Object.entries(ph)) {
        const cats = [...new Set((a.categories || []).map(c => CAT_FR[c]).filter(Boolean))];
        list.push({ src: 'ph:' + id, name: a.name || id, cats: cats.length ? cats : ['Objets'], thumb: `https://cdn.polyhaven.com/asset_img/thumbs/${id}.png?width=160&height=160`, local: LOCAL_MODELS.includes('ph_' + id) });
      }
    } catch (e) { toast('Catalogue Poly Haven injoignable : objets locaux seulement'); }
    return (this._cat = list);
  }
  filtered() {
    const q = this.query.trim().toLowerCase();
    return (this._cat || []).filter(e => (this.tab === 'Tout' || e.cats.includes(this.tab)) && (!q || e.name.toLowerCase().includes(q) || e.src.toLowerCase().includes(q)));
  }

  /* ---------- mode ---------- */
  async toggle(on = !this.active) {
    this.active = on; this.app.decoActive = on;
    if (!on) { this.deselect(); this.cat.mesh.visible = false; this.edit.mesh.visible = false; this.ui.hidden = true; toast('Mode Déco terminé — déco sauvegardée'); return; }
    toast('Mode Déco : vise un objet pour le prendre, ou ouvre la Réserve');
    await this.catalog();
    if (this.app.renderer.xr.isPresenting) { this.openCatalogVR(); } else { this.ui.hidden = false; this._renderGrid(); }
    this._editPanel();
  }
  _inFront(mesh, dist = 0.75, dy = -0.15, dx = 0) {
    const cam = this.app.camera, p = cam.getWorldPosition(new THREE.Vector3()), d = new THREE.Vector3(); cam.getWorldDirection(d); d.y = 0; d.normalize();
    const r = new THREE.Vector3(-d.z, 0, d.x);
    mesh.position.copy(p).addScaledVector(d, dist).addScaledVector(r, dx); mesh.position.y += dy; mesh.lookAt(p.x, mesh.position.y, p.z);
  }
  openCatalogVR() { this.cat.mesh.visible = true; this._inFront(this.cat.mesh, 0.9, -0.1, -0.35); this.cat.draw(); }

  /* ---------- sélection ---------- */
  targets() { const W = this.app.world; return W.props.children.concat(W.deco.items.filter(it => it.fixed && it.obj && it.obj.visible).map(it => it.obj)); }
  pick(p) {
    const I = this.app.input; if (p.kind === 'mouse' || p.kind === 'touch') I.updateMouseRay();
    const rc = new THREE.Raycaster(); rc.ray.copy(p.ray); rc.far = 25;
    const hits = rc.intersectObjects(this.targets(), true);
    for (const h of hits) { const it = this.app.world.decoItemAt(h); if (it) return { it, hit: h }; }
    return null;
  }
  async select(it) {
    if (!it) return; await this.app.world.makeSolo(it); this.sel = it; this._updateBox(); this._editPanel();
    if (this.app.renderer.xr.isPresenting) { this.edit.mesh.visible = true; this._inFront(this.edit.mesh, 0.7, -0.2, 0.3); }
  }
  deselect() { this.sel = null; this.box.visible = false; this._editPanel(); }
  _updateBox() { if (!this.sel || !this.sel.obj) { this.box.visible = false; return; } this.box.box.setFromObject(this.sel.obj); this.box.visible = true; }
  _changed() { const it = this.sel; if (!it) return; it.moved = true; this.app.world.updateItem(it); this._updateBox(); this._editPanel(); }

  /* ---------- actions précises ---------- */
  camAxes() { const d = new THREE.Vector3(); this.app.camera.getWorldDirection(d); d.y = 0; d.normalize(); if (Math.abs(d.x) > Math.abs(d.z)) d.set(Math.sign(d.x), 0, 0); else d.set(0, 0, Math.sign(d.z)); return { f: d, r: new THREE.Vector3(-d.z, 0, d.x) }; }
  move(dir, n = 1) {   // dir : 'av' 'ar' 'g' 'd' 'h' 'b'
    const it = this.sel; if (!it) return; const { f, r } = this.camAxes(), s = this.moveStep * n;
    const v = { av: f, ar: f.clone().negate(), d: r, g: r.clone().negate(), h: new THREE.Vector3(0, 1, 0), b: new THREE.Vector3(0, -1, 0) }[dir];
    it.p = [it.p[0] + v.x * s, it.p[1] + v.y * s, it.p[2] + v.z * s]; this._changed();
  }
  rotate(axis, deg) { const it = this.sel; if (!it) return; const k = { x: 0, y: 1, z: 2 }[axis]; it.r[k] = ((it.r[k] + deg) % 360 + 540) % 360 - 180; this._changed(); }
  scale(f) { const it = this.sel; if (!it) return; it.s = Math.max(0.05, Math.min(20, (it.s || 1) * f)); this._changed(); }
  straighten() { const it = this.sel; if (!it) return; it.r[0] = 0; it.r[2] = 0; this._changed(); }
  tint() { const it = this.sel; if (!it) return; const i = (TINTS.indexOf(it.tint == null ? null : it.tint) + 1) % TINTS.length; if (TINTS[i] == null) delete it.tint; else it.tint = TINTS[i]; this._changed(); }
  drop() {   // pose l'objet sur ce qu'il y a dessous (table, étagère, sol)
    const it = this.sel; if (!it || !it.obj) return; const b = new THREE.Box3().setFromObject(it.obj);
    const c = b.getCenter(new THREE.Vector3()); const rc = new THREE.Raycaster(new THREE.Vector3(c.x, b.min.y + 0.02, c.z), new THREE.Vector3(0, -1, 0), 0, 10);
    const hit = rc.intersectObjects(this._surfaces(it.obj), true)[0]; const y = hit ? hit.point.y : 0;
    it.p[1] += y - b.min.y; this._changed();
  }
  async duplicate() { const it = this.sel; if (!it) return; const { r } = this.camAxes(); const n = await this.app.world.addItem(it.src, [it.p[0] + r.x * 0.3, it.p[1], it.p[2] + r.z * 0.3], it.r, it.s, it.tint); this.select(n); toast('Dupliqué'); }
  remove() { const it = this.sel; if (!it) return; this.app.world.removeItem(it); this.deselect(); toast('Rangé dans la réserve'); }
  async add(src) {
    const cam = this.app.camera, p = cam.getWorldPosition(new THREE.Vector3()), d = new THREE.Vector3(); cam.getWorldDirection(d); d.y = 0; d.normalize();
    const at = p.clone().addScaledVector(d, 1.3); toast('Chargement…');
    const it = await this.app.world.addItem(src, [at.x, 0, at.z], [0, Math.atan2(p.x - at.x, p.z - at.z) / DEG, 0], 1);
    await this.select(it); this.drop(); toast((this._cat.find(e => e.src === src) || {}).name || 'Objet ajouté');
  }
  _surfaces(except) {
    const W = this.app.world, out = []; if (W.arch) for (const c of W.arch.children) if (c !== except) out.push(c);
    for (const c of W.props.children) if (c !== except) out.push(c);
    return out;
  }

  /* ---------- prise directe : souris (glisser) ou manette (viser + gâchette) ---------- */
  pressStart(p) {
    const h = this.pick(p); if (!h) return false;
    this.app.input.grabbing = true; this.dragging = p; this._dragStart = null; this._dragN = 0;
    this.select(h.it).then(() => { if (this.dragging === p) this._dragStart = this._ctrlState(p); });
    return true;
  }
  _ctrlState(p) {
    if (p.kind === 'mouse' || p.kind === 'touch') return null;
    const it = this.sel, q = p.grip ? p.grip.getWorldQuaternion(new THREE.Quaternion()) : null;
    const e = q ? new THREE.Euler().setFromQuaternion(q, 'YXZ') : null;
    return { yaw: e ? e.y : 0, r1: it.r[1], dist: p.ray.origin.distanceTo(new THREE.Vector3().fromArray(it.p)) };
  }
  dragMove(p) {
    const it = this.sel; if (!it || !it.obj || this.dragging !== p) return;
    if ((p.kind === 'mouse' || p.kind === 'touch') && ++this._dragN < 4) return;
    const I = this.app.input; if (p.kind === 'mouse' || p.kind === 'touch') I.updateMouseRay();
    const rc = new THREE.Raycaster(); rc.ray.copy(p.ray); rc.far = 20;
    const hit = rc.intersectObjects(this._surfaces(it.obj), true).find(h => h.face && h.face.normal && new THREE.Vector3().copy(h.face.normal).transformDirection(h.object.matrixWorld).y > 0.6);
    const b = new THREE.Box3().setFromObject(it.obj), lift = it.p[1] - b.min.y;
    if (hit) it.p = [hit.point.x, hit.point.y + lift, hit.point.z];
    else if (this._dragStart) { const t = p.ray.origin.clone().addScaledVector(p.ray.direction, this._dragStart.dist); it.p = [t.x, t.y, t.z]; }
    if (this._dragStart && p.grip) {   // on tourne le poignet = l'objet tourne
      const e = new THREE.Euler().setFromQuaternion(p.grip.getWorldQuaternion(new THREE.Quaternion()), 'YXZ');
      it.r[1] = this._dragStart.r1 + (e.y - this._dragStart.yaw) / DEG;
    }
    it.moved = true; if (it.obj) this.app.world._apply(it, it.obj); this._updateBox();
  }
  pressEnd(p) { if (this.dragging === p) { this.dragging = null; this.app.input.grabbing = false; this._changed(); } }
  wheel(dy, ev) { if (!this.sel) return; this.rotate('y', Math.sign(dy) * this.rotStep); }

  /* ---------- manette : stick droit = tourner / monter-descendre l'objet sélectionné ---------- */
  update(dt) {
    if (!this.active) return;
    if (this.dragging && this.dragging.kind !== 'mouse' && this.dragging.kind !== 'touch') this.dragMove(this.dragging);
    const I = this.app.input, R = I.rightXR;
    if (this.sel && R && R.kind === 'controller') {
      const [ax, ay] = I.gamepadAxes(R);
      if (Math.abs(ax) > 0.2) { this.sel.r[1] -= ax * dt * 45 * (this.rotStep < 1 ? 0.1 : 1); this.app.world._apply(this.sel, this.sel.obj); this._dirty = true; }
      if (Math.abs(ay) > 0.2) { this.sel.p[1] -= ay * dt * 0.3 * (this.moveStep < 0.01 ? 0.1 : 1); this.app.world._apply(this.sel, this.sel.obj); this._dirty = true; }
      if (this._dirty && Math.abs(ax) <= 0.2 && Math.abs(ay) <= 0.2) { this._dirty = false; this._changed(); }
      this._updateBox();
    }
  }
  consumesStick() { return this.active && !!this.sel; }

  /* ---------- panneau d'édition (casque) ---------- */
  _editPanel() {
    const it = this.sel, f = v => (v >= 0 ? '+' : '') + v.toFixed(3);
    const ms = this.moveStep >= 0.1 ? '10 cm' : this.moveStep >= 0.01 ? '1 cm' : '1 mm', rs = this.rotStep >= 15 ? '15°' : this.rotStep >= 1 ? '1°' : '0,1°';
    const lines = it ? [`${(this._cat && (this._cat.find(e => e.src === it.src) || {}).name) || it.src}`, `x ${f(it.p[0])}  y ${f(it.p[1])}  z ${f(it.p[2])} m`, `rotation ${it.r[1].toFixed(1)}°  inclinaison ${it.r[0].toFixed(1)}° / ${it.r[2].toFixed(1)}°  taille ×${(it.s || 1).toFixed(2)}`]
      : ['Vise un objet et appuie pour le prendre.', 'Ou ouvre la Réserve pour en sortir un nouveau.'];
    const b = (label, fn, primary) => ({ label, onClick: fn, primary });
    const buttons = it ? [
      b('← ' + ms, () => this.move('g')), b(ms + ' →', () => this.move('d')), b('Avancer', () => this.move('av')), b('Reculer', () => this.move('ar')), b('Monter', () => this.move('h')), b('Descendre', () => this.move('b')),
      b('↺ ' + rs, () => this.rotate('y', this.rotStep)), b(rs + ' ↻', () => this.rotate('y', -this.rotStep)), b('Pencher', () => this.rotate('x', this.rotStep)), b('Incliner', () => this.rotate('z', this.rotStep)), b('Droit', () => this.straighten()),
      b('Taille −', () => this.scale(1 / 1.02)), b('Taille +', () => this.scale(1.02)), b('Pas : ' + ms, () => this.cycleMove()), b('Angle : ' + rs, () => this.cycleRot()),
      b('Poser', () => this.drop()), b('Couleur', () => this.tint()), b('Dupliquer', () => this.duplicate()), b('Ranger', () => this.remove()), b('Lâcher', () => this.deselect(), true)
    ] : [b('Réserve', () => this.openCatalogVR(), true), b('Terminer', () => this.toggle(false))];
    this.edit.set({ title: 'Mode Déco', lines, buttons });
    if (this.ui) this._renderSel();
  }
  cycleMove() { this.moveStep = this.moveStep >= 0.1 ? 0.001 : this.moveStep >= 0.01 ? 0.1 : 0.01; this._editPanel(); }
  cycleRot() { this.rotStep = this.rotStep >= 15 ? 0.1 : this.rotStep >= 1 ? 15 : 1; this._editPanel(); }
  panelMeshes() { return [this.edit.mesh, this.cat.mesh].filter(m => m.visible); }

  /* ---------- clavier (navigateur) ---------- */
  _key(e) {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.code === 'KeyB') { this.toggle(); return; }
    if (!this.active || !this.sel) return;
    const k = e.shiftKey ? 10 : e.altKey ? 0.1 : 1, ms = this.moveStep; this.moveStep = 0.01 * k;
    const map = { ArrowUp: () => this.move('av'), ArrowDown: () => this.move('ar'), ArrowLeft: () => this.move('g'), ArrowRight: () => this.move('d'), PageUp: () => this.move('h'), PageDown: () => this.move('b'),
      KeyQ: () => this.rotate('y', k), KeyE: () => this.rotate('y', -k), KeyR: () => this.rotate('x', k), KeyF: () => this.rotate('z', k), Delete: () => this.remove(), Backspace: () => this.remove(), Escape: () => this.deselect(), KeyG: () => this.drop() };
    if (e.code === 'KeyD' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); this.duplicate(); }
    else if (map[e.code]) { e.preventDefault(); map[e.code](); }
    this.moveStep = ms;
  }

  /* ---------- interface navigateur ---------- */
  _dom() {
    const d = this.ui = document.createElement('div'); d.id = 'decoUi'; d.hidden = true;
    d.innerHTML = `<style>
      #decoUi[hidden]{display:none!important}
      #decoUi{position:fixed;right:12px;top:64px;bottom:12px;width:360px;z-index:20;display:flex;flex-direction:column;gap:8px;font:500 13px Manrope,system-ui,sans-serif;color:#f6eee6}
      #decoUi .card{background:rgba(22,12,20,.88);backdrop-filter:blur(10px);border:1px solid rgba(255,196,85,.45);border-radius:16px;padding:10px}
      #decoUi h3{margin:0 0 6px;font:800 15px Manrope,system-ui;color:#ffc455}
      #decoUi input,#decoUi select{width:100%;box-sizing:border-box;background:#1c1018;color:#fff;border:1px solid #6a4a30;border-radius:10px;padding:7px 9px;margin-bottom:6px}
      #decoUi .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;overflow:auto;flex:1;min-height:0}
      #decoUi .it{background:#140a10;border:1px solid #3a2a20;border-radius:10px;padding:4px;cursor:pointer;text-align:center;font-size:11px;line-height:1.2}
      #decoUi .it:hover{border-color:#ffc455} #decoUi .it img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:7px;background:#2a1a22}
      #decoUi .btns{display:flex;flex-wrap:wrap;gap:5px} #decoUi button{background:#2a1620;color:#ffe6c0;border:1px solid #7a5a30;border-radius:9px;padding:5px 8px;cursor:pointer;font:600 12px Manrope,system-ui}
      #decoUi button.p{background:#ffc455;color:#2a1608} #decoUi .num{font:600 12px ui-monospace,monospace;color:#fff}
      #decoUi .cat{display:flex;flex-direction:column;flex:1;min-height:0}
    </style>
    <div class="card"><h3>Mode Déco <small style="font-weight:500;color:#caa">(touche B)</small></h3>
      <div id="dcSel"></div>
      <small style="color:#cbb">Glisse un objet pour le déplacer · molette = tourner · flèches = bouger · Q/E = tourner · PgUp/PgDn = hauteur · Maj ×10, Alt ÷10 · G = poser · Suppr = ranger · Ctrl+D = dupliquer</small>
    </div>
    <div class="card cat"><h3>Réserve</h3><input id="dcQ" placeholder="Chercher (vase, plante, lampe, chaise…)"><select id="dcTab"></select><div class="grid" id="dcGrid"></div>
      <div class="btns" style="margin-top:6px"><button id="dcExp">Exporter ma déco</button><button id="dcImp">Importer</button><button id="dcReset">Déco d'origine</button><button id="dcEnd" class="p">Terminer</button></div></div>`;
    document.body.appendChild(d);
    const tab = d.querySelector('#dcTab'); TABS.forEach(t => { const o = document.createElement('option'); o.textContent = t; tab.appendChild(o); });
    tab.onchange = () => { this.tab = tab.value; this._renderGrid(); };
    d.querySelector('#dcQ').oninput = e => { this.query = e.target.value; clearTimeout(this._qt); this._qt = setTimeout(() => this._renderGrid(), 200); };
    d.querySelector('#dcEnd').onclick = () => this.toggle(false);
    d.querySelector('#dcExp').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(store.get('deco1', {}), null, 1)], { type: 'application/json' })); a.download = 'ma_deco_rubby.json'; a.click(); };
    d.querySelector('#dcImp').onclick = () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json'; i.onchange = async () => { try { const j = JSON.parse(await i.files[0].text()); if (!j.items) throw 0; store.set('deco1', j); location.reload(); } catch (e) { toast('Fichier de déco invalide'); } }; i.click(); };
    d.querySelector('#dcReset').onclick = () => { if (confirm('Revenir à la déco d’origine ? Ta déco actuelle sera remplacée (pense à l’exporter avant).')) { store.set('deco1', null); location.reload(); } };
  }
  _renderGrid() {
    const g = this.ui.querySelector('#dcGrid'); const list = this.filtered().slice(0, 240); g.innerHTML = '';
    for (const e of list) { const el = document.createElement('div'); el.className = 'it'; el.innerHTML = `<img loading="lazy" src="${e.thumb}" alt=""><div>${e.name}</div>`; el.onclick = () => this.add(e.src); g.appendChild(el); }
    if (!list.length) g.innerHTML = '<div style="grid-column:1/-1;color:#caa">Rien trouvé.</div>';
  }
  _renderSel() {
    const el = this.ui.querySelector('#dcSel'); el.innerHTML = '';
    const it = this.sel;
    if (!it) { el.innerHTML = '<div style="color:#cbb;margin-bottom:6px">Clique un objet de l’appartement pour le prendre, ou choisis-en un dans la réserve.</div>'; return; }
    const lines = this.edit.lines; el.innerHTML = `<div style="font-weight:800">${lines[0]}</div><div class="num">${lines[1]}<br>${lines[2]}</div>`;
    const bx = document.createElement('div'); bx.className = 'btns'; bx.style.margin = '6px 0';
    this.edit.buttons.forEach(b => { const x = document.createElement('button'); x.textContent = b.label; if (b.primary) x.className = 'p'; x.onclick = () => b.onClick(); bx.appendChild(x); });
    el.appendChild(bx);
  }
}

/* ---------- la Réserve dans le casque : grille d'aperçus, onglets, pages ---------- */
class CatalogPanel {
  constructor(deco) {
    this.d = deco; this.W = 1100; this.H = 800; this.cols = 5; this.rows = 3;
    this.c = document.createElement('canvas'); this.c.width = this.W; this.c.height = this.H; this.g = this.c.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.64), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.mesh.renderOrder = 11; this.mesh.userData.catalog = this; this.imgs = {}; this.zones = [];
  }
  img(src) {
    if (this.imgs[src]) return this.imgs[src]; const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => this.draw(); i.src = src; return (this.imgs[src] = i);
  }
  draw() {
    const g = this.g, W = this.W, H = this.H, d = this.d; this.zones = [];
    g.clearRect(0, 0, W, H); g.save(); roundRect(g, 4, 4, W - 8, H - 8, 30); g.fillStyle = 'rgba(22,12,20,.93)'; g.fill(); g.strokeStyle = '#ffc455'; g.lineWidth = 4; g.stroke(); g.restore();
    g.fillStyle = '#ffc455'; g.font = '800 34px Manrope,system-ui,sans-serif'; g.fillText('Réserve', 30, 52);
    const list = d.filtered(), per = this.cols * this.rows, pages = Math.max(1, Math.ceil(list.length / per)); d.page = Math.min(d.page, pages - 1);
    g.fillStyle = '#cbb'; g.font = '500 22px Manrope,system-ui'; g.fillText(`${list.length} objets · page ${d.page + 1}/${pages}`, 200, 50);
    // onglets
    let x = 24, y = 76; g.font = '700 20px Manrope,system-ui';
    for (const t of TABS) { const w = g.measureText(t).width + 26; if (x + w > W - 20) { x = 24; y += 38; } g.fillStyle = t === d.tab ? '#ffc455' : '#2a1620'; roundRect(g, x, y, w, 32, 14); g.fill(); g.fillStyle = t === d.tab ? '#2a1608' : '#ffe6c0'; g.fillText(t, x + 13, y + 23); this.zones.push([x, y, w, 32, () => { d.tab = t; d.page = 0; this.draw(); }]); x += w + 8; }
    // grille
    const top = y + 48, cw = (W - 60) / this.cols, ch = (H - top - 80) / this.rows;
    list.slice(d.page * per, d.page * per + per).forEach((e, k) => {
      const cx = 30 + (k % this.cols) * cw, cy = top + Math.floor(k / this.cols) * ch, s = Math.min(cw, ch - 34) - 10;
      g.fillStyle = '#140a10'; roundRect(g, cx, cy, cw - 10, ch - 8, 14); g.fill();
      const im = this.img(e.thumb); if (im.complete && im.naturalWidth) g.drawImage(im, cx + (cw - 10 - s) / 2, cy + 4, s, s);
      g.fillStyle = '#f6eee6'; g.font = '600 17px Manrope,system-ui'; const nm = e.name.length > 22 ? e.name.slice(0, 21) + '…' : e.name; g.fillText(nm, cx + 8, cy + ch - 18);
      this.zones.push([cx, cy, cw - 10, ch - 8, () => { d.add(e.src); }]);
    });
    // bas
    const by = H - 64; const btn = (label, bx, w, fn, p) => { g.fillStyle = p ? '#ffc455' : '#2a1620'; roundRect(g, bx, by, w, 46, 20); g.fill(); g.fillStyle = p ? '#2a1608' : '#ffe6c0'; g.font = '800 22px Manrope,system-ui'; g.fillText(label, bx + 18, by + 31); this.zones.push([bx, by, w, 46, fn]); };
    btn('◀ Page', 30, 140, () => { d.page = Math.max(0, d.page - 1); this.draw(); }); btn('Page ▶', 180, 140, () => { d.page++; this.draw(); });
    btn('Fermer', W - 330, 140, () => { this.mesh.visible = false; }); btn('Terminer', W - 180, 150, () => d.toggle(false), true);
    this.tex.needsUpdate = true;
  }
  click(uv) { const x = uv.x * this.W, y = (1 - uv.y) * this.H; for (const [zx, zy, w, h, fn] of this.zones) if (x >= zx && x <= zx + w && y >= zy && y <= zy + h) { fn(); return true; } return false; }
}
