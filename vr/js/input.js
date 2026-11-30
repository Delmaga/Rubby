// Entrées unifiées : souris, tactile, manettes et mains (suivi des doigts).
// Chaque « pointeur » a un rayon (origine + direction, dans le monde) et déclenche
// selectstart / selectend (clic, pincement, gâchette) et squeeze (poing, grip).
import * as THREE from 'three';

const tmpM = new THREE.Matrix4();

export class Input {
  constructor({ renderer, camera, rig, dom }) {
    this.renderer = renderer; this.camera = camera; this.rig = rig; this.dom = dom;
    this.listeners = {}; this.keys = new Set();
    this.mouse = { id: 'mouse', kind: 'mouse', ray: new THREE.Ray(), active: false, selecting: false, ndc: new THREE.Vector2() };
    this.pointers = [this.mouse];
    this.look = { yaw: 0, pitch: 0 }; this.lookDelta = { x: 0, y: 0 };
    this.xr = [];
    this._setupDesktop(); this._setupXR();
  }
  on(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); }
  emit(ev, p, extra) { (this.listeners[ev] || []).forEach(f => { try { f(p, extra); } catch (e) { console.error(e); } }); }

  /* ---------- souris / tactile ---------- */
  _setupDesktop() {
    const d = this.dom; let down = null;
    const setNdc = (x, y) => { const r = d.getBoundingClientRect(); this.mouse.ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1); this.mouse.active = true; };
    d.addEventListener('contextmenu', e => e.preventDefault());
    d.addEventListener('pointerdown', e => {
      if (this.renderer.xr.isPresenting) return;
      d.setPointerCapture(e.pointerId);
      down = { x: e.clientX, y: e.clientY, t: performance.now(), btn: e.button, moved: 0, lastX: e.clientX, lastY: e.clientY };
      setNdc(e.clientX, e.clientY);
      this.mouse.kind = e.pointerType === 'touch' ? 'touch' : 'mouse';
      if (e.button === 0) { this.mouse.selecting = true; this.emit('pressstart', this.mouse); }
    });
    d.addEventListener('pointermove', e => {
      setNdc(e.clientX, e.clientY);
      if (!down) { this.emit('hover', this.mouse); return; }
      const dx = e.clientX - down.lastX, dy = e.clientY - down.lastY; down.lastX = e.clientX; down.lastY = e.clientY;
      down.moved += Math.abs(dx) + Math.abs(dy);
      if (!this.grabbing && (down.moved > 6)) { this.lookDelta.x += dx; this.lookDelta.y += dy; }
      this.emit('drag', this.mouse);
    });
    const up = e => {
      if (!down) return;
      const click = down.moved < 8 && performance.now() - down.t < 450;
      if (down.btn === 0) { this.mouse.selecting = false; this.emit('pressend', this.mouse); if (click) this.emit('select', this.mouse); }
      if (down.btn === 2 && click) this.emit('altselect', this.mouse);
      down = null;
    };
    d.addEventListener('pointerup', up); d.addEventListener('pointercancel', up);
    d.addEventListener('wheel', e => { this.emit('wheel', this.mouse, e.deltaY); }, { passive: true });
    addEventListener('keydown', e => { if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return; this.keys.add(e.code); this.emit('key', null, e.code); });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
  }
  updateMouseRay() {
    this.mouse.ray.origin.setFromMatrixPosition(this.camera.matrixWorld);
    const v = new THREE.Vector3(this.mouse.ndc.x, this.mouse.ndc.y, 0.5).unproject(this.camera);
    this.mouse.ray.direction.copy(v.sub(this.mouse.ray.origin).normalize());
  }

  /* ---------- casque : manettes et mains ---------- */
  _setupXR() {
    const xr = this.renderer.xr;
    for (let i = 0; i < 2; i++) {
      const ctrl = xr.getController(i), grip = xr.getControllerGrip(i), hand = xr.getHand(i);
      this.rig.add(ctrl); this.rig.add(grip); this.rig.add(hand);
      const p = { id: 'xr' + i, kind: 'controller', handedness: '', ray: new THREE.Ray(), ctrl, grip, hand, source: null, selecting: false, squeezing: false, active: false, pinch: 0 };
      // rayon visible
      const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1)]);
      const line = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xff6f93, transparent: true, opacity: .8 }));
      line.scale.z = 3; line.name = 'ray'; ctrl.add(line); p.line = line;
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.008, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      dot.visible = false; p.dot = dot;
      ctrl.addEventListener('connected', e => { p.source = e.data; p.active = true; p.handedness = e.data.handedness; p.kind = e.data.hand ? 'hand' : 'controller'; this.emit('connected', p); });
      ctrl.addEventListener('disconnected', () => { p.active = false; p.source = null; this.emit('disconnected', p); });
      ctrl.addEventListener('selectstart', () => { p.selecting = true; this.emit('pressstart', p); });
      ctrl.addEventListener('selectend', () => { p.selecting = false; this.emit('pressend', p); this.emit('select', p); });
      ctrl.addEventListener('squeezestart', () => { p.squeezing = true; this.emit('squeezestart', p); });
      ctrl.addEventListener('squeezeend', () => { p.squeezing = false; this.emit('squeezeend', p); });
      // mains : petites sphères sur les articulations, pour se voir
      hand.userData.p = p; p.jointMeshes = {};
      this.xr.push(p); this.pointers.push(p);
    }
  }
  updateXR(scene) {
    for (const p of this.xr) {
      if (!p.active) { p.line.visible = false; continue; }
      p.ctrl.updateMatrixWorld(true);
      tmpM.identity().extractRotation(p.ctrl.matrixWorld);
      p.ray.origin.setFromMatrixPosition(p.ctrl.matrixWorld);
      p.ray.direction.set(0, 0, -1).applyMatrix4(tmpM).normalize();
      p.line.visible = true;
      if (p.kind === 'hand') this._drawHand(p, scene);
    }
  }
  _drawHand(p, scene) {
    const joints = p.hand.joints; if (!joints) return;
    for (const name in joints) {
      const j = joints[name]; if (!j) continue;
      let m = p.jointMeshes[name];
      if (!m) {
        const tip = /tip/.test(name);
        m = new THREE.Mesh(new THREE.SphereGeometry(tip ? 0.0085 : 0.0075, 10, 8), new THREE.MeshStandardMaterial({ color: tip ? 0xffc2cf : 0xffe4dc, emissive: 0xff3d6e, emissiveIntensity: tip ? .5 : .15, roughness: .5 }));
        j.add(m); p.jointMeshes[name] = m;
      }
      m.visible = j.visible !== false;
    }
  }
  joint(p, name, out = new THREE.Vector3()) {
    const j = p.hand && p.hand.joints && p.hand.joints[name];
    if (!j || j.visible === false) return null;
    j.updateMatrixWorld(true); return out.setFromMatrixPosition(j.matrixWorld);
  }
  jointObj(p, name) { const j = p.hand && p.hand.joints && p.hand.joints[name]; return j && j.visible !== false ? j : null; }
  gamepadAxes(p) { const g = p.source && p.source.gamepad; if (!g || !g.axes) return [0, 0]; return [g.axes[2] || 0, g.axes[3] || 0]; }
  pulse(p, strength = 0.7, ms = 120) {
    try { const h = p.source && p.source.gamepad && p.source.gamepad.hapticActuators && p.source.gamepad.hapticActuators[0]; if (h && h.pulse) h.pulse(strength, ms); } catch (e) {}
  }
  get leftXR() { return this.xr.find(p => p.active && p.handedness === 'left'); }
  get rightXR() { return this.xr.find(p => p.active && p.handedness === 'right'); }
}
