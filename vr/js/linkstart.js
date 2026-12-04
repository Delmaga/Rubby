// Séquence de lancement Rubby : tunnel de lumière, pétales, gouttes rubis, logo, « Bienvenue à la maison ».
// Séquence originale (inspirée de l'esprit « Link Start », sans reprendre les visuels d'un anime).
import * as THREE from 'three';
import { canvasTex, glowSprite, textSprite, say, rand } from './util.js';

export class LinkStart {
  constructor(app) {
    this.app = app; this.t = -1; this.dur = 7.1;
    const g = this.group = new THREE.Group(); g.visible = false;
    // tunnel : cylindre vu de l'intérieur, traînées de couleur qui défilent
    this.tunnelTex = canvasTex(512, 1024, (c, w, h) => {
      c.fillStyle = '#050208'; c.fillRect(0, 0, w, h);
      const cols = ['#ff3d6e', '#ff8aa0', '#ffd36b', '#4fd3ff', '#c9b8ff', '#ffffff'];
      for (let i = 0; i < 260; i++) { const x = Math.random() * w, y = Math.random() * h, len = rand(40, 220); const grd = c.createLinearGradient(0, y, 0, y + len); const col = cols[Math.floor(Math.random() * cols.length)]; grd.addColorStop(0, col + '00'); grd.addColorStop(.5, col); grd.addColorStop(1, col + '00'); c.fillStyle = grd; c.fillRect(x, y, rand(1.5, 4), len); }
    }, { repeat: [3, 2] });
    this.tunnel = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 60, 48, 1, true), new THREE.MeshBasicMaterial({ map: this.tunnelTex, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    this.tunnel.rotation.x = Math.PI / 2; this.tunnel.position.z = -28; g.add(this.tunnel);
    // fond noir qui cache l'appartement pendant le tunnel
    this.curtain = new THREE.Mesh(new THREE.SphereGeometry(0.4, 24, 16), new THREE.MeshBasicMaterial({ color: 0x050208, side: THREE.BackSide, transparent: true, opacity: 0, depthWrite: false, depthTest: false, fog: false })); this.curtain.renderOrder = 999; g.add(this.curtain);
    // pétales et gouttes rubis qui foncent vers soi
    this.flyers = []; const petal = new THREE.CircleGeometry(0.035, 5);
    for (let i = 0; i < 160; i++) { const isDrop = i % 4 === 0; const m = isDrop ? glowSprite('#ff3d6e', 0.12) : new THREE.Mesh(petal, new THREE.MeshBasicMaterial({ color: [0xffb7cc, 0xffd1dc, 0xff8aa0][i % 3], side: THREE.DoubleSide, transparent: true, fog: false })); g.add(m); this.flyers.push({ m, a: rand(0, Math.PI * 2), r: rand(0.4, 1.9), z: rand(-30, -2), s: rand(8, 18) }); }
    // le logo qui se forme
    this.logo = new THREE.Group(); this.logo.position.z = -2.2; g.add(this.logo);
    const gemShape = new THREE.Shape(); gemShape.moveTo(-0.24, 0.16); gemShape.lineTo(0.24, 0.16); gemShape.lineTo(0.42, -0.04); gemShape.lineTo(0, -0.48); gemShape.lineTo(-0.42, -0.04); gemShape.closePath();
    this.gem = new THREE.Mesh(new THREE.ExtrudeGeometry(gemShape, { depth: 0.08, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }), new THREE.MeshStandardMaterial({ color: 0xff3d6e, emissive: 0xff1f55, emissiveIntensity: 1.2, metalness: 0.3, roughness: 0.2, fog: false }));
    this.logo.add(this.gem); const halo = glowSprite('#ff3d6e', 2.4); halo.material.fog = false; this.logo.add(halo); this.halo = halo;
    this.word = textSprite('RUBBY', { size: 0.28 }); this.word.position.y = -0.8; this.word.material.fog = false; this.logo.add(this.word);
    this.light = new THREE.PointLight(0xff6f93, 3, 6); this.light.position.z = -1; g.add(this.light);
  }
  get running() { return this.t >= 0; }
  start(onDone) {
    const cam = this.app.camera; cam.add(this.group); this.group.visible = true; this.t = 0; this.onDone = onDone; this.said = false; this.opened = false; this.app.inLink = true; this.app.setWorldVisible(false); this.curtain.material.opacity = 0;
    this.app.sfx && this.app.sfx('whoosh');
  }
  update(dt) {
    if (this.t < 0) return; this.t += dt; const t = this.t, T = this.dur;
    this.tunnelTex.offset.y -= dt * (t < 4.2 ? 1.6 + t * 0.6 : 0.4);
    this.tunnel.material.opacity = t < 4.2 ? 1 : Math.max(0, 1 - (t - 4.2) * 1.2);
    for (const f of this.flyers) { f.z += f.s * dt * (t < 4.2 ? 1 : 0.2); if (f.z > 0.5) f.z = -30; f.a += dt * 0.6; f.m.position.set(Math.cos(f.a) * f.r, Math.sin(f.a) * f.r, f.z); if (f.m.rotation) f.m.rotation.set(t * 3, t * 2, 0); const op = t < 4.2 ? 1 : Math.max(0, 1 - (t - 4.2)); if (f.m.material) f.m.material.opacity = op; }
    // logo : de 3,6 s à 6 s
    const k = THREE.MathUtils.clamp((t - 3.6) / 0.8, 0, 1), out = THREE.MathUtils.clamp((t - 5.0) / 0.6, 0, 1);
    const pop = k < 1 ? 1 - Math.pow(1 - k, 3) * Math.cos(k * 8) : 1;
    this.logo.scale.setScalar(Math.max(0.001, pop * (1 - out)));
    this.gem.rotation.y = t * 1.4; this.halo.material.opacity = (0.5 + Math.sin(t * 6) * 0.2) * (1 - out);
    if (t > 4.3 && !this.said) { this.said = true; say('Bienvenue à la maison !', { pitch: 1.35, rate: 0.98 }); }
    // le rideau s'ouvre sur l'appartement
    if (t >= 5.6 && !this.opened) { this.opened = true; this.app.setWorldVisible(true); }
    this.curtain.material.opacity = t < 5.6 ? 0 : Math.max(0, 1 - (t - 5.6) / 1.4);
    this.light.intensity = 3 * (1 - out);
    if (t >= T) { this.t = -1; if (!this.opened) this.app.setWorldVisible(true); this.group.visible = false; this.app.camera.remove(this.group); this.app.inLink = false; this.onDone && this.onDone(); }
  }
}
