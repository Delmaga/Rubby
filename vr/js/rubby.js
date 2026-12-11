// Rubby dans son appartement.
// En attendant son modèle 3D, elle apparaît en « esprit kitsune » (cœur rubis + oreilles + 3 queues de lumière).
// Dès que vr/assets/rubby.glb existe, son vrai modèle est chargé automatiquement à la place.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Panel, glowSprite, say, rand, now, dayPhase, textSprite } from './util.js';
import { ROOMS, SLEEP } from './world.js';
import { brainLink } from './brainlink.js';

const LINES = {
  hello: ['Coucou ! Je t’attendais 😊', 'Ah, te voilà ! Bienvenue à la maison !', 'Toi ! Tu m’as manqué, tu sais ?'],
  room: {
    bureau: 'On bosse ensemble ? Ton PC est affiché sur les écrans.',
    the: 'Un petit thé ? Les cerisiers sont magnifiques aujourd’hui.',
    salon: 'On se pose sur le canapé ? Je mets ce que tu veux sur l’écran.',
    biblio: 'Je lisais… Tu veux que je te raconte ?',
    atelier: 'L’atelier ! On reprend une création ?',
    jeu: 'On joue ? Je t’encourage, promis… enfin, sauf si je joue contre toi 😏',
    chambre: 'Hé, c’est ma chambre ! Ne regarde pas le désordre !',
    cuisine: 'Je te prépare quelque chose ? Un thé, un chocolat ?',
    terrasse: 'Regarde la ville… On va nager un peu ?',
    basket: 'Un petit match ? Je te préviens, je ne perds jamais !',
    cinema: 'Séance cinéma ! Je m’installe à côté de toi.'
  },
  talk: ['Je garde un œil sur ton PC, tout va bien.', 'Pense à boire un peu d’eau, hein !', 'Tu sais que je te trouve vraiment doué ?', 'J’ai rangé la réserve pendant que tu n’étais pas là.', 'Si quelqu’un s’approche de ton PC, je te préviens tout de suite.', 'Raconte-moi ta journée ?', 'J’ai une envie de musique… tu me mets un truc ?'],
  fear: 'Non non non, pas la pichenette…',
  cry: ['Aïe… T’es méchant…', 'Snif… Ça fait mal…'],
  pout: 'Hmpf. Je ne te parle plus tant que tu ne t’es pas excusé.',
  forgive: 'Bon… d’accord, je te pardonne. Mais c’est la dernière fois !',
  sleepy: 'Mmmh… Je commence à avoir sommeil…',
  sleep: 'Zzz…',
  wake: 'Hein ?! Je ne dormais pas, je surveillais… les yeux fermés.'
};
const pick = a => Array.isArray(a) ? a[Math.floor(Math.random() * a.length)] : a;

export class Rubby {
  constructor(scene) {
    this.scene = scene; this.root = new THREE.Group(); scene.add(this.root);
    this.body = new THREE.Group(); this.root.add(this.body);
    this.mood = 'happy'; this.moodT = 0; this.lastTalk = 0; this.idle = 0; this.greeted = {}; this.hitMeshes = [];
    this.target = new THREE.Vector3(); this.room = null; this.headY = 1.35;
    this._spirit(); this._bubble(); this._effects();
    const spot = ROOMS.salon.rubby; this.root.position.set(spot[0], 0, spot[1]); this.target.copy(this.root.position);
    this._tryModel();
  }

  /* ---------- l'esprit kitsune (provisoire) ---------- */
  _spirit() {
    const S = this.spirit = new THREE.Group(); S.position.y = 1.2; this.body.add(S);
    this.coreMat = new THREE.MeshPhysicalMaterial({ color: 0xff3d6e, emissive: 0xff1f55, emissiveIntensity: 0.9, roughness: 0.15, metalness: 0.1, transmission: 0.2, thickness: 0.4, clearcoat: 1 });
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), this.coreMat); core.scale.set(1, 1.35, 1); S.add(core); this.core = core;
    const inner = glowSprite('#ff6f93', 0.9); S.add(inner); this.glow = inner;
    const halo = glowSprite('#ff3d6e', 1.8); halo.material.opacity = 0.35; S.add(halo); this.halo = halo;
    // oreilles de lumière
    const earGeo = new THREE.ConeGeometry(0.055, 0.17, 3); this.earMat = new THREE.MeshBasicMaterial({ color: 0xff8aa0, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    this.ears = [-1, 1].map(sx => { const e = new THREE.Mesh(earGeo, this.earMat); e.position.set(sx * 0.1, 0.27, 0); e.rotation.z = -sx * 0.25; S.add(e); return e; });
    // trois queues de lumière (rubans qui ondulent)
    this.tails = [];
    for (let k = 0; k < 3; k++) {
      const pts = []; for (let i = 0; i < 12; i++) pts.push(new THREE.Vector3());
      const curve = new THREE.CatmullRomCurve3(pts);
      const mat = new THREE.MeshBasicMaterial({ color: 0xff3d6e, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.03, 6), mat); S.add(mesh);
      const tip = glowSprite('#fff4ec', 0.18); S.add(tip);
      this.tails.push({ pts, curve, mesh, tip, k });
    }
    // zone cliquable
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 8), new THREE.MeshBasicMaterial({ visible: false })); S.add(hit); hit.userData.rubby = this; this.hitMeshes.push(hit);
  }
  _updateTails(t) {
    for (const T of this.tails) {
      const spread = (T.k - 1) * 0.55, sleepy = this.mood === 'sleep' ? 0.3 : 1;
      for (let i = 0; i < T.pts.length; i++) {
        const f = i / (T.pts.length - 1);
        T.pts[i].set(Math.sin(spread + f * 1.4) * f * 0.55 + Math.sin(t * 2 + i * 0.5 + T.k) * 0.05 * f,
          -0.12 - f * 0.25 + Math.sin(t * 1.6 + i * 0.45 + T.k * 2) * 0.06 * f * sleepy + f * f * 0.35,
          f * 0.45 * (this.mood === 'pout' ? -1 : 1) + Math.cos(t * 1.3 + i * 0.4 + T.k) * 0.04 * f);
      }
      T.mesh.geometry.dispose(); T.mesh.geometry = new THREE.TubeGeometry(T.curve, 24, this.mood === 'angry' ? 0.05 : 0.03, 6);
      T.tip.position.copy(T.pts[T.pts.length - 1]);
    }
  }

  /* ---------- vrai modèle 3D (si présent) ---------- */
  async _tryModel() {
    try {
      const r = await fetch('assets/rubby.glb', { method: 'HEAD', cache: 'no-store' });
      if (!r.ok) return;
      const gltf = await new GLTFLoader().loadAsync('assets/rubby.glb');
      const m = gltf.scene; const box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3());
      const s = 1.5 / (size.y || 1); m.scale.setScalar(s);
      const box2 = new THREE.Box3().setFromObject(m); m.position.y -= box2.min.y; this.modelY0 = m.position.y;
      const c = box2.getCenter(new THREE.Vector3()); m.position.x -= c.x; m.position.z -= c.z;
      m.traverse(o => { if (o.isMesh) { o.userData.rubby = this; this.hitMeshes.push(o); } });
      m.traverse(o => { if (o.isSkinnedMesh) fixSkirt(o); });
      this.model = m; this.body.add(m);
      this.spirit.visible = false; this.headY = 1.42;
      this.mixer = gltf.animations && gltf.animations.length ? new THREE.AnimationMixer(m) : null;
      this.actions = {};
      if (this.mixer) { for (const c of gltf.animations) { // on garde la marche « sur place » : c'est le code qui la déplace
          for (const tr of c.tracks) if (/Hips\.position$/.test(tr.name)) { const bn = m.getObjectByName(tr.name.replace(/\.position$/, '')); const v = tr.values, x0 = bn ? bn.position.x : v[0], z0 = bn ? bn.position.z : v[2]; for (let i = 0; i < v.length; i += 3) { v[i] = x0; v[i + 2] = z0; } }
          this.actions[c.name] = this.mixer.clipAction(c); }
        this.play('Idle', 0); }
    } catch (e) { console.warn('Modèle de Rubby non chargé', e); }
  }

  /* ---------- bulle de parole + effets ---------- */
  _bubble() {
    this.panel = new Panel({ w: 0.56, h: 0.24, px: 768, title: 'Rubby' });
    this.panel.mesh.position.y = 1.75; this.root.add(this.panel.mesh); this.panel.mesh.visible = false; this.bubbleT = 0;
  }
  _effects() {
    // larmes
    this.tears = []; const tg = new THREE.SphereGeometry(0.018, 8, 6), tm = new THREE.MeshBasicMaterial({ color: 0x9fdcff, transparent: true });
    for (let i = 0; i < 10; i++) { const d = new THREE.Mesh(tg, tm); d.visible = false; this.root.add(d); this.tears.push({ d, v: new THREE.Vector3(), life: 0 }); }
    // Zzz
    this.zzz = [0, 1, 2].map(i => { const z = textSprite(i === 2 ? 'Z' : 'z', { size: 0.08 + i * 0.03, color: '#c9b8ff', glow: '#7c6bff' }); z.visible = false; this.root.add(z); return z; });
    // marque de colère
    this.anger = textSprite('!!', { size: 0.12, color: '#ff2a4f' }); this.anger.visible = false; this.root.add(this.anger);
  }
  say(text, { buttons = null, voice = true, mood = null } = {}) {
    if (mood) this.setMood(mood);
    this.panel.set({ title: 'Rubby', lines: [text], buttons: buttons || this._defaultButtons() });
    this.panel.mesh.visible = true; this.bubbleT = 7 + text.length * 0.04; this.lastTalk = 0;
    if (voice) say(text);
    if (this.onSay) this.onSay(text);
  }
  _defaultButtons() {
    if (this.mood === 'pout') return [{ label: 'Pardon, Rubby', primary: true, onClick: () => this.forgive() }];
    if (this.mood === 'sleep') return [{ label: 'La réveiller', onClick: () => this.wake() }];
    return [{ label: 'Parler', primary: true, onClick: () => this.talk() }, { label: 'Fermer', onClick: () => { this.panel.mesh.visible = false; } }];
  }
  setMood(m) { this.mood = m; this.moodT = 0; }
  // animations du vrai modèle (squelette Meshy) : Idle, Walking_Woman, Wave_One_Hand, Happy_Sway_Standing, sleep
  play(name, fade = 0.35) {
    if (!this.actions) return; const a = this.actions[name] || this.actions.Idle; if (!a || this.cur === a) return;
    a.reset().setEffectiveWeight(1).fadeIn(fade).play(); if (this.cur) this.cur.fadeOut(fade); this.cur = a; this.curName = name;
  }
  wave(sec = 2.6) { this.waveT = sec; }

  /* ---------- interactions ---------- */
  talk() {
    this.idle = 0;
    if (this.mood === 'pout') return this.say(LINES.pout);
    if (this.mood === 'sleep') return this.wake();
    this.setMood('happy'); this.wave(2);
    brainLink().then(B => {
      if (!B) return this.say(pick(LINES.talk));
      this.brain = B;
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      const topics = [['Comment tu vas ?', 'Comment tu vas ?'], ['Raconte-moi un truc', 'Raconte-moi un truc sur toi ou une anecdote.'], ['Une blague !', 'Fais-moi rire avec une blague.'], ['Un conseil', 'Donne-moi un petit conseil pour ma journée.']];
      const buttons = (SR ? [{ label: '🎤 Je te parle', primary: true, onClick: () => this.listen() }] : []).concat(topics.map(([l, q], i) => ({ label: l, primary: !SR && i === 0, onClick: () => this.chat(q) })));
      this.say(pick(['Je t’écoute ! On parle de quoi ?', 'Oui ? Dis-moi tout 😊', 'Je suis toute à toi !']), { buttons });
    });
  }
  /* vraie conversation : à la voix (si le casque le permet) ou par un sujet */
  listen() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return;
    const r = new SR(); r.lang = 'fr-FR'; r.interimResults = false;
    this.say('Je t’écoute… 👂', { buttons: [] });
    r.onresult = e => this.chat(e.results[0][0].transcript); r.onerror = () => this.say('Je ne t’ai pas entendu… tu peux répéter ?');
    try { r.start(); } catch (e) { this.say('Je ne peux pas t’entendre ici, choisis un sujet !'); }
  }
  async chat(text) {
    if (!this.brain) return;
    this.say('« ' + String(text).slice(0, 80) + ' » …', { buttons: [], voice: false });
    let r = null; try { r = await this.brain.ask(text); } catch (e) {}
    const m = r && r.humeur; this.setMood(m === 'vexee' || m === 'boude' || m === 'colere' ? 'pout' : m === 'triste' ? 'cry' : m === 'fatiguee' ? 'tired' : 'happy');
    try { const g = (r && r.geste) || ''; if (/salut|coucou/.test(g)) this.wave(2); else if (/saut_joie|danse|victoire|applaudit|pirouette|fou_rire|rire/.test(g) && this.actions && this.actions.Happy_Sway_Standing) { this.play('Happy_Sway_Standing'); clearTimeout(this._gT); this._gT = setTimeout(() => this.play('Idle'), 3200); } } catch (e) {}
    const dit = r && r.silence ? '… (Rubby boude et te tourne le dos 😤 — il faudra t’excuser)' : (r && r.dit) || 'Oups, j’ai perdu le fil… tu peux redire ?';
    this.say(dit.length > 280 ? dit.slice(0, 277) + '…' : dit, { buttons: [{ label: 'Continuer', primary: true, onClick: () => this.talk() }, { label: 'Fermer', onClick: () => { this.panel.mesh.visible = false; } }] });
  }
  flick() {
    if (this.mood === 'sleep') { this.wake(); }
    this.setMood('cry'); this.say(pick(LINES.cry), { buttons: [] });
    this._cryT = 0;
    this.tears.forEach((t, i) => { t.life = -i * 0.12; t.d.visible = false; });
  }
  scared() { if (this.mood === 'happy' || this.mood === 'tired') { this.setMood('fear'); this.say(LINES.fear, { buttons: [] }); } }
  forgive() { if (this.brain) return this.chat('pardon Rubby, je suis désolé'); this.setMood('happy'); this.say(LINES.forgive); }
  wake() { this.setMood('happy'); this.idle = 0; this.say(LINES.wake); }
  // une alerte : elle vient devant le joueur
  alert(text) { this.urgent = 6; this.setMood('alert'); this.say(text, { buttons: [{ label: 'Compris', primary: true, onClick: () => { this.urgent = 0; this.setMood('happy'); this.panel.mesh.visible = false; } }] }); }

  /* ---------- routine selon l'heure ---------- */
  scheduleRoom() {
    const h = now().getHours();
    if (h >= 23 || h < 7) return 'chambre';     // elle dort dans son lit
    if (h < 9) return 'cuisine';                  // petit-déjeuner
    if (h < 12) return 'bureau';
    if (h < 14) return 'the';
    if (h < 16) return 'biblio';
    if (h < 17) return 'atelier';
    if (h < 18) return 'basket';
    if (h < 19) return 'terrasse';               // coucher de soleil au bord de la piscine
    if (h < 20) return 'jeu';
    if (h < 21) return 'cinema';
    return 'salon';                               // soirée, en pyjama
  }

  update(dt, t, player) {
    this.moodT += dt; this.lastTalk += dt; this.idle += dt;
    if (this.mixer) this.mixer.update(dt);
    const night = now().getHours() >= 23 || now().getHours() < 7;
    // où aller
    let goal;
    if (this.urgent > 0) { this.urgent -= dt; const f = new THREE.Vector3(0, 0, -1.1).applyQuaternion(player.quat); f.y = 0; f.setLength(1.1); goal = player.pos.clone().add(f); goal.y = 0; }
    else if (this.arAnchor) { goal = this.arAnchor.clone(); }
    else { const r = this.scheduleRoom(); if (r !== this.room) { this.room = r; } const s = ROOMS[r].rubby; goal = new THREE.Vector3(s[0], 0, s[1]); }
    if (this.model && this.mood === 'sleep' && !(this.urgent > 0) && !this.arAnchor) goal = new THREE.Vector3(SLEEP.pos[0], 0, SLEEP.pos[1]); // elle dort sur la banquette de la bibliothèque
    // chemin par les portes (A*), recalculé quand le but bouge
    const P = this.root.position; this.repath = (this.repath || 0) - dt;
    if (!this.route || !this.goalKey || Math.hypot(goal.x - this.goalKey[0], goal.z - this.goalKey[1]) > 0.5 || this.repath < 0) {
      this.route = this.nav && Math.hypot(goal.x - P.x, goal.z - P.z) > 1.2 ? this.nav.path(P.x, P.z, goal.x, goal.z) : [[goal.x, goal.z]];   // tout près : droit au but (ex. se coucher sur le lit)
      this.goalKey = [goal.x, goal.z]; this.repath = this.urgent > 0 ? 0.6 : 4;
    }
    while (this.route.length > 1 && Math.hypot(this.route[0][0] - P.x, this.route[0][1] - P.z) < 0.4) this.route.shift();
    const wp = this.route[0], last = this.route[this.route.length - 1];
    const remain = Math.hypot(last[0] - P.x, last[1] - P.z) + (this.route.length > 1 ? 0.5 : 0);
    const vmaxS = this.urgent > 0 ? 1.6 : 1.1;
    const dir = new THREE.Vector3(wp[0] - P.x, 0, wp[1] - P.z); const dl = dir.length();
    const want = dl > 1e-3 ? dir.multiplyScalar(Math.min(vmaxS, remain * 1.5) / dl) : dir.set(0, 0, 0);
    if (remain < 0.06) want.set(0, 0, 0);
    this.vel = (this.vel || new THREE.Vector3()).lerp(want, 1 - Math.exp(-dt * 5));
    this.target.set(last[0], 0, last[1]);
    const prev = P.clone();
    P.addScaledVector(this.vel, dt);
    if (this.mood === 'sleep' && this.model && Math.hypot(goal.x - P.x, goal.z - P.z) < 0.35) { P.lerp(new THREE.Vector3(goal.x, 0, goal.z), 1 - Math.exp(-dt * 4)); this.vel.set(0, 0, 0); }   // couchée : elle se cale sur le lit
    const mv = this.root.position.clone().sub(prev); mv.y = 0; this.speed = dt > 0 ? mv.length() / dt : 0;
    // tournée vers le joueur s'il est proche
    const toP = player.pos.clone().sub(this.root.position); toP.y = 0; const dist = toP.length();
    let yaw = Math.atan2(toP.x, toP.z) + (this.mood === 'pout' ? Math.PI * 0.85 : 0);
    if (this.model && this.speed > 0.2) yaw = Math.atan2(mv.x, mv.z);
    if (this.model && this.mood === 'sleep' && this.speed < 0.2) yaw = SLEEP.yaw;
    let d = yaw - this.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); this.root.rotation.y += this._lying ? d : d * (1 - Math.exp(-dt * 3));
    if (this.model && this.actions) {
      this.waveT = Math.max(0, (this.waveT || 0) - dt); this.swayT = (this.swayT || 0) - dt;
      let anim = 'Idle';
      if (this.speed > 0.2) anim = 'Walking_Woman';
      else if (this.mood === 'sleep') anim = SLEEP.lie ? 'Idle' : 'sleep';
      else if (this.waveT > 0) anim = 'Wave_One_Hand';
      else if (this.mood === 'happy' && this.swayT > 0) anim = 'Happy_Sway_Standing';
      else if (this.mood === 'happy' && this.swayT < -20 && Math.random() < dt * 0.05) this.swayT = 8;
      this.play(anim);
      if (this.cur && this.curName === 'Walking_Woman') this.cur.timeScale = Math.min(1.4, Math.max(0.6, this.speed / 0.9));
      const lying = this.mood === 'sleep' && this.speed < 0.2 && Math.hypot(this.root.position.x - SLEEP.pos[0], this.root.position.z - SLEEP.pos[1]) < 0.4;
      this._lying = lying && SLEEP.lie;
      if (SLEEP.lie) { this.model.rotation.x = lying ? -Math.PI / 2 : 0; this.model.position.y = this.modelY0 + (lying ? SLEEP.y : 0); }   // allongée sur le dos, la tête sur l'oreiller
      else this.model.position.y = this.modelY0 + (this.curName === 'sleep' && this.speed < 0.2 ? SLEEP.y : 0);
    }
    // salut quand on entre dans sa pièce
    if (dist < 2.6 && !this.greeted[this.room] && this.mood !== 'sleep') { this.greeted[this.room] = true; this.wave(); this.say(Object.keys(this.greeted).length === 1 ? pick(LINES.hello) : LINES.room[this.room]); }
    // humeurs automatiques
    if (this.mood === 'fear' && this.moodT > 2.2) this.setMood('happy');
    if (this.mood === 'cry' && this.moodT > 4) { this.setMood('pout'); this.say(LINES.pout); }
    if (night && this.mood === 'happy' && this.idle > 25) { this.setMood('sleep'); this.say(LINES.sleep, { voice: false }); }
    if (!night && this.mood === 'happy' && this.idle > 240) { this.setMood('tired'); this.say(LINES.sleepy); }
    if (this.mood === 'tired' && this.idle > 300) { this.setMood('sleep'); }
    // apparence selon l'humeur
    const S = this.spirit, ph = dayPhase();
    const bob = this.mood === 'sleep' ? 0.02 : 0.05;
    S.position.y = (this.mood === 'sleep' ? 0.55 : 1.2) + Math.sin(t * 1.8) * bob;
    const pulse = 0.85 + Math.sin(t * (this.mood === 'alert' ? 9 : 2.4)) * 0.15;
    const colors = { happy: 0xff3d6e, fear: 0xff8aa0, cry: 0x7fb8ff, pout: 0xb01236, sleep: 0x9a6bff, tired: 0xd07aa0, alert: 0xff1f3d, angry: 0xff1f3d };
    const c = colors[this.mood] || 0xff3d6e;
    this.coreMat.color.lerp(new THREE.Color(c), 0.1); this.coreMat.emissive.lerp(new THREE.Color(c), 0.1);
    this.coreMat.emissiveIntensity = (ph === 'nuit' && this.room === 'salon' ? 0.6 : 0.9) * pulse;   // le soir, lumière plus douce (pyjama)
    this.glow.material.color.set(c); this.halo.material.color.set(c);
    this.tails.forEach(T => T.mesh.material.color.set(c));
    const sq = this.mood === 'fear' ? 0.75 : this.mood === 'pout' ? 1.12 : 1;
    S.scale.lerp(new THREE.Vector3(sq, this.mood === 'fear' ? 0.8 : 1, sq), 0.15);
    this.ears.forEach((e, i) => { const sx = i ? 1 : -1, flat = this.mood === 'fear' || this.mood === 'cry' || this.mood === 'pout'; e.rotation.z = -sx * (flat ? 1.25 : 0.25 + Math.sin(t * 3 + i) * 0.05); e.position.y = flat ? 0.2 : 0.27; });
    this.core.rotation.y += dt * (this.mood === 'sleep' ? 0.2 : 0.8);
    this._updateTails(t);
    const headY = this.model ? this.headY : S.position.y;
    // larmes
    if (this.mood === 'cry') this.tears.forEach((tr, i) => { tr.life += dt; if (tr.life > 0 && !tr.d.visible) { tr.d.visible = true; tr.d.position.set(this.root.position.x + (i % 2 ? .08 : -.08), headY + 0.05, this.root.position.z); tr.v.set((i % 2 ? .3 : -.3), 0.6, rand(-.1, .1)); } if (tr.d.visible) { tr.v.y -= 3 * dt; tr.d.position.addScaledVector(tr.v, dt); if (tr.d.position.y < 0) tr.life = -0.2, tr.d.visible = false; } });
    else this.tears.forEach(tr => tr.d.visible = false);
    // Zzz
    this.zzz.forEach((z, i) => { z.visible = this.mood === 'sleep'; if (z.visible) { const k = (t * 0.4 + i / 3) % 1; if (this._lying) z.position.set(0.1 + k * 0.2, SLEEP.y + 0.35 + k * 0.5, -1.35); else z.position.set(0.15 + k * 0.25, headY + 0.2 + k * 0.5, 0); z.material.opacity = 1 - k; } });
    this.anger.visible = this.mood === 'pout'; if (this.anger.visible) this.anger.position.set(0.2, headY + 0.35 + Math.sin(t * 6) * 0.02, 0);
    // bulle : toujours face au joueur
    if (this.panel.mesh.visible) { this.bubbleT -= dt; if (this.bubbleT < 0 && this.mood !== 'pout' && this.urgent <= 0) this.panel.mesh.visible = false; // bulle au-dessus d'elle, un peu décalée vers toi ; jamais collée au visage
      const toMe = player.pos.clone().sub(this.root.position); toMe.y = 0; const dm = toMe.length(); toMe.normalize();
      this.panel.mesh.position.set(0, headY + 0.5, 0); const back = dm < 1.6 ? -(1.6 - dm) * 0.6 : 0.15;
      const local = this.root.worldToLocal(this.root.position.clone().addScaledVector(toMe, back)); this.panel.mesh.position.x = local.x; this.panel.mesh.position.z = local.z;
      const wp = new THREE.Vector3(); this.panel.mesh.getWorldPosition(wp); const yawP = Math.atan2(player.pos.x - wp.x, player.pos.z - wp.z); this.panel.mesh.rotation.set(0, yawP - this.root.rotation.y, 0); }
  }
  moodLabel() { return { happy: 'contente', fear: 'apeurée', cry: 'en larmes', pout: 'elle boude', sleep: 'elle dort', tired: 'fatiguée', alert: 'en alerte', angry: 'fâchée' }[this.mood] || this.mood; }
  roomLabel() { return this.urgent > 0 ? 'près de toi' : (ROOMS[this.room] ? ROOMS[this.room].name : '…'); }
  headWorld(out = new THREE.Vector3()) { return out.set(this.root.position.x, this.model ? this.headY : this.spirit.position.y, this.root.position.z); }
}


// Le squelette automatique accroche le bas du kimono et les pans aux jambes : en marchant, le tissu s'étire.
// On reporte sur les hanches le poids des sommets qui sont loin de l'os de la jambe : les jambes bougent,
// le kimono suit le bassin comme une vraie jupe.
function fixSkirt(mesh) {
  const geo = mesh.geometry, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, pos = geo.attributes.position;
  if (!si || !sw) return;
  const bones = mesh.skeleton.bones, byName = n => bones.findIndex(b => b.name.replace(/^mixamorig:?/, '') === n);
  const hips = byName('Hips'); if (hips < 0) return;
  const bp = mesh.skeleton.boneInverses.map(m => new THREE.Vector3().setFromMatrixPosition(m.clone().invert()));
  const chain = side => ['UpLeg', 'Leg', 'Foot', 'ToeBase', 'Toe_End'].map(n => byName(side + n)).filter(i => i >= 0);
  const legs = { L: chain('Left'), R: chain('Right') };
  const legSet = new Set([...legs.L, ...legs.R]);
  const seg = (p, a, b) => { const ab = b.clone().sub(a), t = Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / ab.lengthSq())); return p.distanceTo(a.clone().addScaledVector(ab, t)); };
  const v = new THREE.Vector3(); let changed = 0;
  for (let k = 0; k < pos.count; k++) {
    let legW = 0, wL = 0, wR = 0;
    for (let c = 0; c < 4; c++) { const b = si.getComponent(k, c), w = sw.getComponent(k, c); if (legSet.has(b)) { legW += w; if (legs.L.includes(b)) wL += w; else wR += w; } }
    if (legW < 1e-3) continue;
    v.fromBufferAttribute(pos, k).applyMatrix4(mesh.bindMatrix);
    const ch = wL >= wR ? legs.L : legs.R; let best = 1e9, which = 0;
    for (let i = 0; i < ch.length - 1; i++) { const d = seg(v, bp[ch[i]], bp[ch[i + 1]]); if (d < best) { best = d; which = i; } }
    const footY = bp[ch[2]].y;
    if (which >= 2) {   // pied et sandale (semelle, talon) : ils suivent le pied ; le bas du kimono, non
      const flat = (a) => new THREE.Vector3(a.x, 0, a.z); const hd = seg(flat(v), flat(bp[ch[2]]), flat(bp[ch[ch.length - 1]]));
      if (best < 0.055 || v.y < footY + 0.03 || hd < 0.05) continue;
    }
    if (which === 1 && best < 0.055) { const ab = bp[ch[2]].clone().sub(bp[ch[1]]), t = v.clone().sub(bp[ch[1]]).dot(ab) / ab.lengthSq(); if (t > 0.8) continue; } // cheville
    const r0 = which === 0 ? 0.08 : which === 1 ? 0.05 : 0.065, r1 = r0 + 0.025;
    const f = Math.max(0, Math.min(1, (best - r0) / (r1 - r0)));
    if (f <= 0) continue;
    let moved = 0, hipSlot = -1, freeSlot = -1;
    for (let c = 0; c < 4; c++) { const b = si.getComponent(k, c), w = sw.getComponent(k, c); if (b === hips) hipSlot = c; if (legSet.has(b)) { moved += w * f; sw.setComponent(k, c, w * (1 - f)); if (f >= 0.999 && freeSlot < 0) freeSlot = c; } else if (w === 0 && freeSlot < 0) freeSlot = c; }
    if (hipSlot < 0) { if (freeSlot < 0) { let mn = 2; for (let c = 0; c < 4; c++) { const w = sw.getComponent(k, c); if (w < mn) { mn = w; freeSlot = c; } } moved += sw.getComponent(k, freeSlot); } hipSlot = freeSlot; si.setComponent(k, hipSlot, hips); sw.setComponent(k, hipSlot, 0); }
    sw.setComponent(k, hipSlot, sw.getComponent(k, hipSlot) + moved); changed++;
  }
  // sandales à plateforme : rigides, les orteils ne plient pas (sinon la semelle s'étire en pointe)
  for (const side of ['Left', 'Right']) {
    const foot = byName(side + 'Foot'), toes = [byName(side + 'ToeBase'), byName(side + 'Toe_End')].filter(i => i >= 0); if (foot < 0) continue;
    for (let k = 0; k < pos.count; k++) {
      let moved = 0, fs = -1;
      for (let c = 0; c < 4; c++) { const b = si.getComponent(k, c); if (toes.includes(b)) { moved += sw.getComponent(k, c); sw.setComponent(k, c, 0); } if (b === foot) fs = c; }
      if (moved <= 0) continue;
      if (fs < 0) { for (let c = 0; c < 4; c++) if (toes.includes(si.getComponent(k, c))) { fs = c; break; } si.setComponent(k, fs, foot); }
      sw.setComponent(k, fs, sw.getComponent(k, fs) + moved); changed++;
    }
  }
  // manches : les grandes manches pendent du bras, pas de la main (sinon elles deviennent une planche en saluant)
  for (const side of ['Left', 'Right']) {
    const hand = byName(side + 'Hand'), fore = byName(side + 'ForeArm'); if (hand < 0 || fore < 0) continue;
    const kids = new Set(bones.map((b, i) => i).filter(i => { let o = bones[i]; while (o) { if (o === bones[hand]) return true; o = o.parent; } return false; }));
    for (let k = 0; k < pos.count; k++) {
      let hw = 0; for (let c = 0; c < 4; c++) if (kids.has(si.getComponent(k, c))) hw += sw.getComponent(k, c);
      if (hw < 1e-3) continue;
      v.fromBufferAttribute(pos, k).applyMatrix4(mesh.bindMatrix);
      const d = seg(v, bp[fore], bp[hand]); const dh = v.distanceTo(bp[hand]);
      if (dh < 0.1 && d < 0.05) continue;                     // la main elle-même
      const f = Math.max(0, Math.min(1, (Math.min(d, dh) - 0.04) / 0.05)); if (f <= 0) continue;
      let moved = 0, fs = -1;
      for (let c = 0; c < 4; c++) { const b = si.getComponent(k, c), w = sw.getComponent(k, c); if (kids.has(b)) { moved += w * f; sw.setComponent(k, c, w * (1 - f)); } if (b === fore) fs = c; }
      if (fs < 0) { let mn = 2; for (let c = 0; c < 4; c++) { const w = sw.getComponent(k, c); if (w < mn) { mn = w; fs = c; } } moved += sw.getComponent(k, fs); si.setComponent(k, fs, fore); sw.setComponent(k, fs, 0); }
      sw.setComponent(k, fs, sw.getComponent(k, fs) + moved); changed++;
    }
  }
  si.needsUpdate = sw.needsUpdate = true;
  console.log('kimono corrigé sur', changed, 'sommets');
}
