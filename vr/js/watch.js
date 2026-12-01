// La montre Rubby : au poignet gauche (main ou manette), ou en bas à gauche en mode navigateur.
// Cadran à 5 modes qu'on tourne du doigt ; un hologramme s'ouvre quand on regarde la montre.
import * as THREE from 'three';
import { Panel, now, season, dayPhase, store } from './util.js';

export const MODES = [
  { key: 'rubby', label: 'Rubby' },
  { key: 'pc', label: 'Mon PC' },
  { key: 'infos', label: 'Infos' },
  { key: 'son', label: 'Son' },
  { key: 'plan', label: 'Plan' }
];

export class Watch {
  constructor(app) {
    this.app = app; this.mode = store.get('watchMode', 0); this.alerting = 0; this.open = false; this.touchCool = 0;
    // objet 3D
    const g = this.obj = new THREE.Group(); g.visible = false;
    this.faceCanvas = document.createElement('canvas'); this.faceCanvas.width = this.faceCanvas.height = 256;
    this.faceTex = new THREE.CanvasTexture(this.faceCanvas); this.faceTex.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.021, 40), new THREE.MeshBasicMaterial({ map: this.faceTex }));
    face.position.y = 0.0062; face.rotation.x = -Math.PI / 2; g.add(face); this.face = face; face.userData.watch = this;
    this.bezelMat = new THREE.MeshStandardMaterial({ color: 0xff3d6e, emissive: 0xff3d6e, emissiveIntensity: 0.5, metalness: 0.6, roughness: 0.3 });
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0035, 10, 40), this.bezelMat); bezel.rotation.x = Math.PI / 2; bezel.position.y = 0.006; g.add(bezel);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.006, 8, 32, Math.PI * 1.4), new THREE.MeshStandardMaterial({ color: 0x2a1622, roughness: 0.8 }));
    strap.rotation.set(0, Math.PI / 2, Math.PI * 1.2); strap.position.y = -0.026; g.add(strap);
    // hologramme
    this.panel = new Panel({ w: 0.26, h: 0.2, px: 640 }); this.panel.mesh.visible = false; this.panel.mesh.userData.watchPanel = true;
    app.scene.add(this.panel.mesh);
    this.drawFace();
    // mode navigateur
    this.hudCanvas = document.getElementById('watchCanvas'); this.hudPanel = document.getElementById('watchPanel');
    const btn = document.getElementById('watchFace');
    if (btn) {
      btn.addEventListener('click', e => {
        const r = btn.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2, d = Math.hypot(x, y) / (r.width / 2);
        if (d > 0.55) { this.setMode(this.sectorFromAngle(Math.atan2(x, -y))); this.openHud(true); }
        else this.openHud(!this.hudOpen);
      });
      btn.addEventListener('wheel', e => { this.setMode((this.mode + (e.deltaY > 0 ? 1 : MODES.length - 1)) % MODES.length); this.openHud(true); }, { passive: true });
    }
  }
  sectorFromAngle(a) { let x = (a + Math.PI * 2) % (Math.PI * 2); return Math.floor(((x + Math.PI / MODES.length) % (Math.PI * 2)) / (Math.PI * 2 / MODES.length)) % MODES.length; }
  setMode(i) { if (i === this.mode) return; this.mode = i; store.set('watchMode', i); this.drawFace(); this.refreshPanel(); this.app.sfx && this.app.sfx('tick'); }

  /* ---------- cadran ---------- */
  drawFace() {
    const draw = (c) => {
      const g = c.getContext('2d'), W = c.width, cx = W / 2, R = W / 2;
      g.clearRect(0, 0, W, W);
      const bg = g.createRadialGradient(cx, cx, 0, cx, cx, R); bg.addColorStop(0, this.alerting ? '#5a0a1a' : '#2a0f22'); bg.addColorStop(1, '#0c0710');
      g.fillStyle = bg; g.beginPath(); g.arc(cx, cx, R, 0, Math.PI * 2); g.fill();
      const n = MODES.length, step = Math.PI * 2 / n;
      for (let i = 0; i < n; i++) {
        const a0 = -Math.PI / 2 + i * step - step / 2 + 0.04, a1 = a0 + step - 0.08;
        g.beginPath(); g.arc(cx, cx, R * 0.92, a0, a1); g.arc(cx, cx, R * 0.62, a1, a0, true); g.closePath();
        g.fillStyle = i === this.mode ? '#ff3d6e' : 'rgba(255,255,255,.08)'; g.fill();
        const am = -Math.PI / 2 + i * step, lx = cx + Math.cos(am) * R * 0.77, ly = cx + Math.sin(am) * R * 0.77;
        g.fillStyle = '#fff'; g.font = `800 ${W * 0.075}px Manrope,system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(MODES[i].label.split(' ').pop().slice(0, 5), lx, ly);
      }
      const d = now(); g.fillStyle = this.alerting ? '#ff6f93' : '#fff'; g.font = `800 ${W * 0.16}px Manrope,system-ui,sans-serif`;
      g.fillText(String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'), cx, cx - W * 0.02);
      g.fillStyle = '#ff8aa0'; g.font = `700 ${W * 0.07}px Manrope,system-ui,sans-serif`; g.fillText(MODES[this.mode].label, cx, cx + W * 0.12);
    };
    draw(this.faceCanvas); this.faceTex.needsUpdate = true;
    if (this.hudCanvas) draw(this.hudCanvas);
  }

  /* ---------- contenu de chaque mode ---------- */
  content() {
    const A = this.app, m = MODES[this.mode].key, d = now(), s = season(d);
    if (m === 'rubby') return { title: 'Rubby', lines: [`Humeur : ${A.rubby.moodLabel()}`, `Elle est : ${A.rubby.roomLabel()}`], buttons: [{ label: 'Appeler Rubby', primary: true, onClick: () => A.callRubby() }, { label: 'Lui parler', onClick: () => A.rubby.talk() }] };
    if (m === 'pc') {
      const st = A.pc;
      if (!st.paired) return { title: 'Mon PC', lines: ['Pas encore relié.', 'Relie ton PC dans Rubby Mobile : la montre l’affichera ici.'], buttons: [] };
      return { title: 'Mon PC', lines: [st.online ? `En ligne${st.name ? ' · ' + st.name : ''}` : 'Hors ligne', st.online ? (st.ping ? `Réponse : ${st.ping} ms` : 'Connecté') : 'Allumage à distance : avec la prise connectée (bientôt)'], buttons: st.online ? [{ label: 'Verrouiller', onClick: () => A.pcCmd('lock') }, { label: 'Veille', onClick: () => A.pcCmd('sleep') }, { label: 'Actualiser', onClick: () => A.pollPC() }] : [{ label: 'Actualiser', onClick: () => A.pollPC() }] };
    }
    if (m === 'infos') return { title: 'Infos', lines: [`${d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} · ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`, `Décor : ${s.name} · ${dayPhase(d)}${A.battery != null ? ` · batterie ${A.battery} %` : ''} · ${A.fps} i/s`, `Rendu : ${A.renderer.info.render.calls} appels · ${Math.round(A.renderer.info.render.triangles / 1000)} k triangles`], buttons: [{ label: 'Mode Déco', primary: true, onClick: () => A.deco.toggle() }, { label: 'Jour', onClick: () => A.setAmbiance(13) }, { label: 'Coucher de soleil', onClick: () => A.setAmbiance(18.5) }, { label: 'Nuit', onClick: () => A.setAmbiance(22) }, { label: 'Heure réelle', onClick: () => A.setAmbiance(null) }, { label: 'Tester une alerte', onClick: () => A.triggerAlert() }, { label: 'Link Start', onClick: () => A.linkStart() }, { label: 'Aperçu saison', onClick: () => A.cyclePreview() }, { label: 'Caler la gourde', onClick: () => A.play.calibrateBottle() }] };
    if (m === 'son') return { title: 'Son', lines: [`Voix de Rubby : ${Math.round(A.audio.voice * 100)} %`, `Ambiance : ${Math.round(A.audio.ambience * 100)} %${A.audio.muted ? ' · muet' : ''}`, `Musique : ${({ zen: 'Zen', lofi: 'Lo-fi', nuit: 'Nuit' })[A.ambience.style] || 'coupée'}`], buttons: [{ label: 'Musique zen', onClick: () => { A.ambience.setMusic('zen'); this.refreshPanel(); } }, { label: 'Lo-fi', onClick: () => { A.ambience.setMusic('lofi'); this.refreshPanel(); } }, { label: 'Nuit', onClick: () => { A.ambience.setMusic('nuit'); this.refreshPanel(); } }, { label: 'Sans musique', onClick: () => { A.ambience.setMusic(null); this.refreshPanel(); } }, { label: 'Voix −', onClick: () => A.setVol('voice', -0.1) }, { label: 'Voix +', onClick: () => A.setVol('voice', 0.1) }, { label: 'Ambiance −', onClick: () => A.setVol('ambience', -0.1) }, { label: 'Ambiance +', onClick: () => A.setVol('ambience', 0.1) }, { label: A.audio.muted ? 'Réactiver' : 'Muet', primary: true, onClick: () => A.toggleMute() }] };
    if (m === 'plan') { const R = A.ROOMS; return { title: 'Plan', lines: ['Où veux-tu aller ?'], buttons: [{ label: 'Décorer', primary: true, onClick: () => A.deco.toggle() }].concat(Object.keys(R).map(k => ({ label: R[k].name, onClick: () => A.goRoom(k) }))) }; }
  }
  refreshPanel() {
    const c = this.content(); if (!c) return;
    this.panel.set(c);
    if (this.hudPanel && this.hudOpen) {
      const html = `<h3>${c.title}</h3>${c.lines.map(l => `<p>${l}</p>`).join('')}<div class="row">${c.buttons.map((b, i) => `<button data-i="${i}" class="${b.primary ? 'acc' : ''}">${b.label}</button>`).join('')}</div>`;
      this._hudContent = c;
      if (html !== this._hudHtml) {   // on ne reconstruit que si ça change (sinon un clic peut se perdre)
        this._hudHtml = html; this.hudPanel.innerHTML = html;
        this.hudPanel.querySelectorAll('button').forEach(b => b.onclick = () => { this._hudContent.buttons[+b.dataset.i].onClick(); setTimeout(() => this.refreshPanel(), 50); });
      }
    }
  }
  openHud(on) { this.hudOpen = on; if (this.hudPanel) { this.hudPanel.hidden = !on; if (on) this.refreshPanel(); } }

  /* ---------- placement et commande au doigt ---------- */
  update(dt, t) {
    const A = this.app, I = A.input, xr = A.renderer.xr.isPresenting;
    if (Math.floor(t) !== this._sec) { this._sec = Math.floor(t); this.drawFace(); if (this.panel.mesh.visible || this.hudOpen) this.refreshPanel(); }
    if (this.alerting > 0) { this.alerting -= dt; this.bezelMat.emissive.set(0xff1f3d); this.bezelMat.emissiveIntensity = 0.6 + Math.sin(t * 14) * 0.4; if (this.alerting <= 0) { this.bezelMat.emissive.set(0xff3d6e); this.bezelMat.emissiveIntensity = 0.5; this.drawFace(); } }
    if (!xr) { this.obj.visible = false; this.panel.mesh.visible = false; return; }
    // sur quoi on l'accroche : poignet gauche (main) ou manette gauche
    const L = I.leftXR; let anchor = null;
    if (L && L.kind === 'hand') anchor = I.jointObj(L, 'wrist');
    else if (L) anchor = L.grip;
    if (!anchor) { this.obj.visible = false; this.panel.mesh.visible = false; return; }
    if (this.obj.parent !== anchor) {
      anchor.add(this.obj);
      // main : dos du poignet (+Y de l'articulation), un peu vers le coude (+Z) ; manette : sur le dessus, inclinée vers soi
      if (L.kind === 'hand') { this.obj.position.set(0, 0.014, 0.03); this.obj.rotation.set(0, 0, 0); }
      else { this.obj.position.set(0, 0.02, 0.07); this.obj.rotation.set(0.6, 0, 0); }
    }
    this.obj.visible = true;
    // la regarde-t-on ?
    const wp = new THREE.Vector3(), wn = new THREE.Vector3(), cam = new THREE.Vector3();
    this.face.getWorldPosition(wp);
    wn.set(0, 0, 1).applyQuaternion(this.face.getWorldQuaternion(new THREE.Quaternion()));
    A.camera.getWorldPosition(cam); const toCam = cam.clone().sub(wp); const dist = toCam.length(); toCam.normalize();
    const looking = wn.dot(toCam) > 0.55 && dist < 0.75;
    const show = looking || this.alerting > 0;
    if (show && !this.panel.mesh.visible) this.refreshPanel();
    this.panel.mesh.visible = show;
    if (show) { this.panel.mesh.position.copy(wp).addScaledVector(toCam, 0.03).add(new THREE.Vector3(0, 0.13, 0)); this.panel.mesh.lookAt(cam); }
    // tourner le cadran avec l'index droit
    const R = I.rightXR; this.touchCool -= dt;
    if (R && R.kind === 'hand') {
      const tip = I.joint(R, 'index-finger-tip'); if (tip) {
        const local = this.face.worldToLocal(tip.clone());
        const r = Math.hypot(local.x, local.y), close = Math.abs(local.z) < 0.02;
        if (close && r < 0.03) {
          if (r > 0.011) { const a = Math.atan2(local.x, local.y); const sec = this.sectorFromAngle(a); if (sec !== this.mode) { this.setMode(sec); I.pulse(L, 0.3, 30); } }
          else if (this.touchCool <= 0) { this.touchCool = 0.8; this.refreshPanel(); }
        }
      }
    }
  }
  // clic au rayon sur le cadran (manettes)
  pickFace(uv) { const x = uv.x - 0.5, y = uv.y - 0.5; if (Math.hypot(x, y) > 0.2) this.setMode(this.sectorFromAngle(Math.atan2(x, y))); }
  alert() { this.alerting = 8; this.drawFace(); this.refreshPanel(); this.openHud(true); }
}
