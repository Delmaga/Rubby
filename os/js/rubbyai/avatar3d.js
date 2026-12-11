/* ==========================================================================
   RUBBY — la vraie Rubby en 3D (le même modèle que dans Rubby VR), affichée dans les applis.
   • Animations du modèle : repos, balancement joyeux, coucou de la main, sommeil.
   • Mouvements calculés en direct : elle te regarde, cligne du regard, incline la tête selon
     son humeur, hoche la tête quand elle t'écoute, lève les yeux quand elle réfléchit,
     bouge la tête au rythme des mots quand elle parle.
   • Même interface que l'avatar 2D (setMood / speaking / word / listening / thinking / wave / destroy).
   Si l'appareil ne sait pas afficher la 3D, on revient automatiquement à l'avatar 2D.
   ========================================================================== */
import * as THREE from './3d/three.module.js';
import { GLTFLoader } from './3d/GLTFLoader.js';
import { GESTES, POSTURE, IDLE, FX, COMBOS, pickReaction } from './gestes.js';

const CLIP_FULL = { joyeuse: 'Happy_Sway_Standing', enthousiaste: 'Happy_Sway_Standing' };
const CLIP_OF = { joyeuse: 'Idle', enthousiaste: 'Idle', tendre: 'Idle', vexee: 'Idle', triste: 'Idle', inquiete: 'Idle', fatiguee: 'Idle', concentree: 'Idle', neutre: 'Idle', surprise: 'Idle' };
/* attitude de la tête selon l'humeur : [inclinaison sur le côté, menton (haut/bas), rotation] en radians */
const POSE = { joyeuse: [-.08, .04, 0], enthousiaste: [-.12, .08, 0], tendre: [.16, -.04, 0], vexee: [.05, .12, .32], triste: [.1, -.22, 0], inquiete: [.06, -.06, 0], fatiguee: [.18, -.16, 0], concentree: [0, -.05, 0], neutre: [0, 0, 0], surprise: [0, .1, 0], boude: [.06, .14, .2], colere: [0, -.04, 0], timide: [.14, -.08, -.1], amusee: [-.1, .05, 0] };
const AURA = { boude: '#ff4d6d', colere: '#ff2a2a', timide: '#ffb3d1', amusee: '#ffd166', joyeuse: '#ff7eb3', enthousiaste: '#ffb347', tendre: '#ff9ccc', vexee: '#ff4d6d', triste: '#6c8cff', inquiete: '#b48cff', fatiguee: '#8a7fa8', concentree: '#5ad1ff', neutre: '#ff7eb3', surprise: '#ffe066' };

let gltfCache = null;
const pick2 = a => a[Math.floor(Math.random() * a.length)];
const loadModel = url => gltfCache || (gltfCache = new GLTFLoader().loadAsync(url));

export async function create(host, opt = {}) {
  const W = opt.width || opt.size || 260, H = opt.height || Math.round((opt.size || 260) * 1.15);
  const wrap = document.createElement('div'); wrap.style.cssText = `position:relative;width:${W}px;height:${H}px`;
  const aura = document.createElement('div'); aura.style.cssText = 'position:absolute;inset:8% 10% 0;border-radius:50%;filter:blur(38px);opacity:.45;transition:background 1.2s,opacity 1.2s';
  wrap.appendChild(aura); host.appendChild(wrap);
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }); }
  catch (e) { wrap.remove(); throw new Error('3D indisponible'); }
  renderer.setPixelRatio(Math.min(2.5, window.devicePixelRatio || 1)); renderer.setSize(W, H); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.domElement.style.cssText = `position:relative;display:block;width:${W}px;height:${H}px`;   /* taille affichée fixe, même sur écran 3× (iPhone) */ wrap.appendChild(renderer.domElement);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, W / H, .05, 20);
  scene.add(new THREE.HemisphereLight(0xfff2f7, 0x3a1830, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(1.2, 2.2, 2.4); scene.add(key);
  const rim = new THREE.DirectionalLight(0xff6fae, 2.4); rim.position.set(-1.8, 1.6, -1.6); scene.add(rim);
  const fill = new THREE.DirectionalLight(0xc9b6ff, .7); fill.position.set(-1.5, .8, 2); scene.add(fill);

  const gltf = await loadModel(opt.url || '../vr/assets/rubby.glb');
  const model = (await import('./3d/SkeletonUtils.js')).clone(gltf.scene);
  scene.add(model);
  const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3());
  model.scale.setScalar(1.62 / (size.y || 1));
  const b2 = new THREE.Box3().setFromObject(model), c2 = b2.getCenter(new THREE.Vector3()); model.position.set(-c2.x, -b2.min.y, -c2.z);
  /* elle bouge d'un seul bloc (tête, cheveux, visage et corps ensemble) autour de sa poitrine :
     on ne plie plus la colonne, sinon les mèches (accrochées ailleurs) traversaient son visage */
  model.updateMatrixWorld(true); let hb = null; model.traverse(o => { if (!hb && o.name.replace(/[^\w]/g, '') === 'mixamorigHead') hb = o; }); const hw = new THREE.Vector3(); if (hb) hb.getWorldPosition(hw);
  const PIV = new THREE.Vector3(hw.x || 0, 1.12, hw.z || 0), rig = new THREE.Group(); scene.remove(model); scene.add(rig); rig.add(model); rig.position.copy(PIV);   /* pivot sous sa tête : elle tourne sur elle-même sans sortir du cadre */
  model.position.sub(PIV);
  const basePos = model.position.clone(), baseScale = model.scale.x;
  model.traverse(o => { if (o.isMesh) { o.frustumCulled = false; if (o.material) o.material.envMapIntensity = .8; } });
  const bone = n => { let b = null; model.traverse(o => { if (!b && o.name.replace(/[^\w]/g, '') === 'mixamorig' + n) b = o; }); return b; };   /* three retire le « : » des noms */
  const head = bone('Head'), neck = bone('Neck'), spine = bone('Spine2');
  /* Le visage et les cheveux de ce modèle se déforment dès que la tête bouge par rapport au cou ou au buste.
     Donc : haut du buste + cou + tête + cheveux = un bloc rigide figé dans sa pose d'origine (visage parfait),
     et la vie (respiration, regard, hochements, émotions) vient du bas du dos, hors champ. */
  const rigid = []; const walk = o => { if (/Arm$/.test(o.name.replace(/[^\w]/g, ''))) return; if (o.isBone || o.type === 'Bone' || /^mixamorig/.test(o.name.replace(/[^\w]/g, ''))) rigid.push([o, o.quaternion.clone(), o.position.clone()]); o.children.forEach(walk); };
  if (spine) walk(spine);
  const base = opt.frame === 'corps' ? [] : ['Hips', 'Spine', 'Spine1'].map(bone).filter(Boolean).map(b => [b, b.quaternion.clone(), b.position.clone()]);   /* en buste : de face, comme dans sa pose d'origine */
  const spine1 = bone('Spine1'), spine0 = bone('Spine');

  /* pose de repos (tête droite) : la tête et le cou sont pilotés par nous, en douceur, sans les à-coups de l'animation */
  const mixer = new THREE.AnimationMixer(model), clips = {};
  for (const c of gltf.animations) { for (const tr of c.tracks) if (/Hips\.position$/.test(tr.name)) { const v = tr.values; for (let i = 0; i < v.length; i += 3) { v[i] = v[0]; v[i + 2] = v[2]; } } clips[c.name] = mixer.clipAction(c); }
  let current = clips.Idle || Object.values(clips)[0]; if (current) current.play();
  /* pose « naturelle » : la moyenne de la tête, du cou et du buste dans son animation de repos */
  const avgQ = re => { const c = gltf.animations.find(a => a.name === 'Idle') || gltf.animations[0]; const tr = c && c.tracks.find(x => re.test(x.name)); if (!tr) return null;
    const v = tr.values, acc = new THREE.Vector4(), f = new THREE.Vector4(v[0], v[1], v[2], v[3]); for (let i = 0; i < v.length; i += 4) { const x = new THREE.Vector4(v[i], v[i + 1], v[i + 2], v[i + 3]); if (x.dot(f) < 0) x.multiplyScalar(-1); acc.add(x); }
    acc.normalize(); return new THREE.Quaternion(acc.x, acc.y, acc.z, acc.w); };
  /* en portrait, TOUT le squelette reste près de sa pose moyenne : plus de rotations du corps ni de tête qui part */
  const calm = []; if (opt.frame !== 'corps') { const ic = gltf.animations.find(a => a.name === 'Idle') || gltf.animations[0];
    for (const tr of (ic ? ic.tracks : [])) { const m = /^(.*)\.quaternion$/.exec(tr.name); if (!m || /Head$|Neck$|Spine2$/.test(m[1])) continue;
      let b = null; model.traverse(o => { if (!b && o.name.replace(/[^\w]/g, '') === m[1].replace(/[^\w]/g, '')) b = o; });
      const r = b && avgQ(new RegExp('^' + m[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\.quaternion$')); if (r) calm.push([b, r, /Hips$|Spine1?$/.test(m[1]) ? .95 : .8]); } }
  const restHead = avgQ(/(^|[^p])Head\.quaternion$/), restNeck = avgQ(/Neck\.quaternion$/), restSpine = avgQ(/Spine2\.quaternion$/);
  const play = (name, once) => { const a = clips[name]; if (!a || a === current && !once) return a;
    a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = !!once; a.enabled = true; a.setEffectiveWeight(1);
    if (current) a.crossFadeFrom(current, .45, false); a.play(); current = a; return a; };
  const clipFor = m => (opt.frame === 'corps' && CLIP_FULL[m]) || CLIP_OF[m] || 'Idle';
  mixer.addEventListener('finished', () => play(clipFor(mood)));

  /* cadrage : le buste, comme en appel vidéo */
  mixer.update(0); model.updateMatrixWorld(true);
  const hp = new THREE.Vector3(); (head || model).getWorldPosition(hp);
  const top = new THREE.Box3().setFromObject(model).max.y || 1.62, faceY = (hp.y > top * .7 && hp.y < top) ? Math.max(hp.y + .1, top * .9) : top * .9;   /* position de la tête (repli : 90 % de sa taille) */
  const frame = opt.frame || 'buste', dist = frame === 'corps' ? 3.6 : (opt.dist || 1.75), look = new THREE.Vector3(0, frame === 'corps' ? .9 : faceY - (opt.lower || .1), 0);
  cam.position.set(0, look.y + .05, dist); cam.lookAt(look);

  let mood = 'neutre', speak = false, listen = false, think = false, alive = true, wordKick = 0, gaze = { x: 0, y: 0 }, gazeT = { x: 0, y: 0 }, nextGaze = 0, P = [0, 0, 0, 0], listenW = 0, speakW = 0, thinkW = 0;
  const q2 = new THREE.Quaternion(); let framed = false, camBase = 0;
  /* centre réel du visage (le joint de la tête de ce modèle n'est pas pile au milieu) : milieu des points au-dessus du cou */
  const headX = y0 => { let lo = Infinity, hi = -Infinity; const v = new THREE.Vector3();
    model.traverse(o => { if (!o.isMesh) return; const a = o.geometry.attributes.position; for (let i = 0; i < a.count; i += 7) { v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld); if (v.y > y0 + .06) { if (v.x < lo) lo = v.x; if (v.x > hi) hi = v.x; } } });
    return lo < hi ? (lo + hi) / 2 : 0; };
  const clock = new THREE.Clock(), q = new THREE.Quaternion(), e = new THREE.Euler();
  /* ---------- elle est vivante : postures selon l'humeur, gestes, petites manies, effets ----------
     Chaque geste est rejoué avec une intensité, une vitesse et un côté tirés au hasard,
     et les gestes de repos ne se répètent jamais à la suite : elle ne fait jamais deux fois exactement la même chose. */
  const fxLayer = document.createElement('div'); fxLayer.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden'; wrap.appendChild(fxLayer);
  if (!document.getElementById('rb-fx-css')) { const cs = document.createElement('style'); cs.id = 'rb-fx-css'; cs.textContent = '@keyframes rbfx{0%{transform:translate(0,0) scale(.4) rotate(0);opacity:0}15%{opacity:1;transform:translate(calc(var(--dx)*.2),-10px) scale(1) rotate(var(--r))}100%{transform:translate(var(--dx),var(--dy)) scale(.9) rotate(calc(var(--r)*2));opacity:0}}'; document.head.appendChild(cs); }
  const fx = (list, n = 3) => { if (!list || !list.length || document.hidden) return; for (let i = 0; i < n; i++) setTimeout(() => { const sp = document.createElement('span'); const up = !/💧|💦/.test(list[0]);
      sp.textContent = list[Math.floor(Math.random() * list.length)]; sp.style.cssText = `position:absolute;left:${Math.random() < .5 ? 6 + Math.random() * 24 : 68 + Math.random() * 24}%;top:${up ? 28 + Math.random() * 20 : 30}%;font-size:${14 + Math.random() * 12}px;--dx:${(Math.random() - .5) * 80}px;--dy:${up ? -60 - Math.random() * 60 : 50 + Math.random() * 30}px;--r:${(Math.random() - .5) * 40}deg;animation:rbfx ${1.4 + Math.random() * 1.2}s ease-out forwards`;
      fxLayer.appendChild(sp); setTimeout(() => sp.remove(), 3000); }, i * (120 + Math.random() * 180)); };
  const CH = () => ({ pitch: 0, yaw: 0, roll: 0, x: 0, y: 0, z: 0, rot: 0, sc: 0, cam: 0, shake: 0 });
  let active = [], lastIdle = [], nextIdle = 2 + Math.random() * 3, stance = null, post = CH(), shakeT = 0;
  const startG = (name, opt = {}) => { const g = GESTES[name]; if (!g) return false;
    const a = opt.a || (.7 + Math.random() * .6), sp = opt.sp || (.8 + Math.random() * .45), m = opt.m || (Math.random() < .5 ? -1 : 1);
    if (g.clip && clips[g.clip]) play(g.clip, true);
    active = active.filter(x => !x.g.solo || !g.solo).slice(-2); active.push({ g, t: 0, d: g.d / sp, a, m });
    if (g.fx && Math.random() < (opt.fx ?? .85)) fx(g.fx, g.n || 3); faceEvent(name); return true; };
  /* parfois elle enchaîne plusieurs gestes (jamais deux fois le même enchaînement à la suite) */
  let seqT = [], lastCombo = '';
  const play2 = name => { seqT.forEach(clearTimeout); seqT = []; const C = COMBOS[name];
    if (C && Math.random() < .4) { const L = C.filter(c => c.join() !== lastCombo), c = (L.length ? L : C)[Math.floor(Math.random() * (L.length || C.length))]; lastCombo = c.join(); let at = 0;
      c.forEach((g, i) => { if (!GESTES[g]) return; if (i === 0) startG(g); else seqT.push(setTimeout(() => startG(g), at * 1000)); at += GESTES[g].d * .75; }); return true; }
    return startG(name); };
  const moodFx = () => { const f = FX[mood]; if (f && Math.random() < .5) fx(f, 1 + Math.floor(Math.random() * 2)); };
  /* si personne ne lui parle pendant longtemps, elle s'endort doucement… et se réveille en sursaut quand tu reviens */
  let lastAct = performance.now(), asleep = false;
  const poke = () => { lastAct = performance.now(); if (asleep) { asleep = false; startG('reveil'); fx(['❗'], 1); } };
  function live(dt, t) {
    if (!asleep && performance.now() - lastAct > 240000 && !speak && !listen) { asleep = true; startG('somnole'); }
    /* posture de l'humeur (et « dos tourné » quand elle boude fort) */
    const P0 = Object.assign(CH(), POSTURE[asleep ? 'fatiguee' : mood] || {}); if (stance != null) P0.rot = stance; if (asleep) { P0.pitch = (P0.pitch || 0) + .08; }
    const bob = (POSTURE[mood] || {}).bob, sw = (POSTURE[mood] || {}).sway;
    const kk = 1 - Math.pow(.15, dt); for (const k in post) post[k] += ((P0[k] || 0) - post[k]) * kk;
    const c = Object.assign({}, post); if (bob) c.y += Math.abs(Math.sin(t * bob[1] * Math.PI)) * bob[0]; if (sw) { c.roll += Math.sin(t * sw[1] * 2) * sw[0]; c.x += Math.sin(t * sw[1]) * sw[0] * .25; }
    /* gestes en cours (ils s'additionnent) */
    for (const g of active) { g.t += dt; const p = Math.min(1, g.t / g.d), o = g.g.f(p, g.a, g.m) || {}; for (const k in o) c[k] = (c[k] || 0) + o[k]; }
    active = active.filter(g => g.t < g.d);
    /* petites manies de repos : jamais immobile, jamais la même chose deux fois de suite */
    nextIdle -= dt; if (nextIdle <= 0 && !speak) { const hr = new Date().getHours(), L = (asleep ? ['somnole', 'respire', 'somnole', 'frotte_yeux'] : (hr >= 22 || hr < 7) && Math.random() < .35 ? ['baille', 'frotte_yeux', 'somnole', 'soupir'] : hr >= 7 && hr < 10 && Math.random() < .2 ? ['etire', 'baille', 'frotte_yeux'] : hr >= 12 && hr < 14 && Math.random() < .12 ? ['tapote', 'regarde_autour'] : IDLE[mood] || IDLE.neutre).filter(x => !lastIdle.includes(x)); const nm = L[Math.floor(Math.random() * L.length)];
      if (nm && startG(nm, { fx: .5 })) { lastIdle = [nm].concat(lastIdle).slice(0, 4); } if (Math.random() < .35) moodFx();
      nextIdle = (mood === 'enthousiaste' || mood === 'joyeuse' ? 2.2 : mood === 'fatiguee' || mood === 'triste' ? 4.5 : 3.2) + Math.random() * 3.5; }
    if (listen && Math.random() < dt * .25 && !active.length) startG(pickReaction('ecoute'));
    if (frame !== 'corps') { c.y = c.y * .4 - 1.45 * c.sc; c.z *= .35; }   /* en buste, on garde le visage dans le cadre */
    if (c.shake) { shakeT += dt; c.x += Math.sin(shakeT * 61) * c.shake; c.roll += Math.sin(shakeT * 47) * c.shake * 2; }
    return c; }
  /* ---------- son visage « dessiné » par-dessus (le modèle n'a pas d'expressions) : joues roses, larmes,
     goutte de gêne, veine de colère, ombre de tristesse — placés sur son visage à chaque image ---------- */
  const mk = css => { const d = document.createElement('div'); d.style.cssText = 'position:absolute;pointer-events:none;transition:opacity .6s;opacity:0;' + css; wrap.appendChild(d); return d; };
  const blushL = mk('width:22px;height:11px;border-radius:50%;background:radial-gradient(#ff6f9f,rgba(255,111,159,0) 70%);filter:blur(1.5px)'), blushR = mk('width:22px;height:11px;border-radius:50%;background:radial-gradient(#ff6f9f,rgba(255,111,159,0) 70%);filter:blur(1.5px)');
  const gloom = mk('width:48px;height:26px;background:repeating-linear-gradient(90deg,rgba(40,30,120,.85) 0 2px,transparent 2px 6px);-webkit-mask:linear-gradient(#000,transparent);mask:linear-gradient(#000,transparent)');
  const vein = mk('font-size:18px;line-height:1'); vein.textContent = '💢';
  const sweat = mk('font-size:15px;line-height:1'); sweat.textContent = '💧';
  const tearL = mk('width:4px;height:9px;border-radius:50% 50% 50% 50%/60% 60% 40% 40%;background:#7fd3ff;box-shadow:0 0 3px #bfeaff'), tearR = mk('width:4px;height:9px;border-radius:50% 50% 50% 50%/60% 60% 40% 40%;background:#7fd3ff;box-shadow:0 0 3px #bfeaff');
  const lidL = mk('width:13px;height:8px;border-radius:50% 50% 45% 45%;background:linear-gradient(#f0cfc9,#deafa8);border-bottom:2px solid #4a1a26;transform-origin:50% 0;opacity:1'), lidR = mk('width:13px;height:8px;border-radius:50% 50% 45% 45%;background:linear-gradient(#f0cfc9,#deafa8);border-bottom:2px solid #4a1a26;transform-origin:50% 0;opacity:1');
  const mouth = mk('width:7px;height:5px;border-radius:45% 45% 55% 55%;background:radial-gradient(ellipse at 50% 70%,#ff8aa0,#7a2234 70%);box-shadow:inset 0 1px 1px rgba(0,0,0,.35)');
  /* expressions de la bouche (sourire, moue boudeuse, petit « o », bouche triste) dessinées sur son visage */
  const expr = mk('width:20px;height:12px'); expr.innerHTML = '<svg viewBox="0 0 20 12" width="20" height="12"><path d="" fill="none" stroke="#7a2234" stroke-width="1.3" stroke-linecap="round"/><ellipse cx="10" cy="6" rx="0" ry="0" fill="#7a2234"/></svg>';
  const exPath = expr.querySelector('path'), exO = expr.querySelector('ellipse');
  const EXPR = { joyeuse: 'M5 5 Q10 9.5 15 5', enthousiaste: 'M4.5 4.5 Q10 11 15.5 4.5', amusee: 'M5 5 Q10 9.5 15 5', tendre: 'M6 5.5 Q10 8.5 14 5.5', timide: 'M7 6 Q10 8 13 6', triste: 'M6 8 Q10 4.5 14 8', boude: 'M7 6.5 Q8.5 4.8 10 6.3 Q11.5 4.8 13 6.5', vexee: 'M6.5 6.5 L13.5 6', colere: 'M5.5 7.5 Q10 4 14.5 7.5', inquiete: 'M6 7 Q8 5.5 10 7 Q12 8.5 14 6.5', fatiguee: 'M7 6.5 Q10 7.2 13 6.5' };
  let mouthK = 0, mouthT = 0;
  let blinkT = 2 + Math.random() * 3, blinkK = 0, happyT = 0;
  let blushK = 0, tearT = 0, faceDX = 0; const FO = window.__faceOff || [0, .095, .09], v3 = new THREE.Vector3();
  const qH0 = new THREE.Quaternion(), qH = new THREE.Quaternion(); let qH0set = false;
  /* des repères invisibles accrochés à la tête : ils suivent exactement son visage, quoi qu'elle fasse */
  const marks = new Map(), qR = new THREE.Quaternion(), qC = new THREE.Quaternion(); let qRset = false;
  const tilt = () => { head.getWorldQuaternion(qC); if (!qRset) { qR.copy(qC); qRset = true; } return qC.angleTo(qR); };
  const scr = (dx, dy, dz) => { const key = dx.toFixed(4) + ',' + dy.toFixed(4) + ',' + dz.toFixed(4); let mk0 = marks.get(key);
    if (!mk0) { head.updateWorldMatrix(true, false); head.getWorldPosition(hp); const w = new THREE.Vector3(dx, dy, dz).add(hp); mk0 = new THREE.Object3D(); head.add(mk0); mk0.position.copy(head.worldToLocal(w)); marks.set(key, mk0); }
    mk0.getWorldPosition(v3); v3.project(cam); return [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H]; };
  function face(L) {
    if (!head || !framed) return; const ang = Math.abs(Math.atan2(Math.sin(rig.rotation.y), Math.cos(rig.rotation.y))) + Math.abs(window.__yawFx || 0), back = ang > 1.1; let side = ang > .42 || tilt() > (window.__tiltMax || .15);
    const [cx, cy] = scr(FO[0] + faceDX, FO[1], FO[2]), [ex, ] = scr(FO[0] + faceDX + .04, FO[1], FO[2]), sc = Math.max(.4, Math.min(2.5, Math.abs(ex - cx) / 13));
    const place = (el, x, y, o) => { el.style.left = (x - (el._w || (el._w = el.offsetWidth)) / 2) + 'px'; el.style.top = (y - (el._h || (el._h = el.offsetHeight)) / 2) + 'px'; el.style.transform = 'scale(' + sc.toFixed(2) + ')'; el.style.opacity = back ? 0 : o; };
    const bl = Math.max(blushK, mood === 'timide' ? .85 : mood === 'tendre' ? .55 : mood === 'joyeuse' || mood === 'amusee' ? .25 : mood === 'colere' ? .35 : 0); blushK *= .995;
    const dx = 11 * sc; place(blushL, cx - dx, cy + 3 * sc, side ? 0 : bl); place(blushR, cx + dx, cy + 3 * sc, side ? 0 : bl);
    place(gloom, cx, cy - 9 * sc, mood === 'triste' ? .7 : mood === 'boude' ? .45 : mood === 'fatiguee' ? .25 : 0);
    place(vein, cx + 21 * sc, cy - 26 * sc, mood === 'colere' ? 1 : mood === 'boude' || mood === 'vexee' ? .85 : 0);
    place(sweat, cx - 21 * sc, cy - 14 * sc, mood === 'inquiete' ? .9 : 0);
    /* clignement des yeux (paupières dessinées) toutes les 2 à 6 secondes, parfois deux fois de suite */
    blinkT -= 1 / 60; if (blinkT <= 0) { blinkK = 1; blinkT = window.__noBlink ? 1e9 : (Math.random() < .2 ? .25 : 2 + Math.random() * 4); }
    if (happyT > 0) happyT -= 1 / 60; const hap = happyT > 0 || window.__happy; const bk0 = window.__blink != null ? window.__blink : blinkK > 0 ? Math.sin(Math.PI * blinkK) : 0, bk = asleep || hap ? 1 : mood === 'fatiguee' ? Math.max(bk0, .4) : bk0; if (blinkK > 0) blinkK = Math.max(0, blinkK - 1 / 9);
    const EO = window.__eyeOff || [8.5, 9];
    const U = .04 / 13, eyeP = sx0 => scr(FO[0] + faceDX + sx0 * EO[0] * U, FO[1] - (EO[1] + 1.5) * U, FO[2]), EP = { '-1': eyeP(-1), '1': eyeP(1) }, sep = Math.abs(EP['1'][0] - EP['-1'][0]), turned = sep < 2 * EO[0] * sc * .72; side = side || turned;
    for (const [el, sx] of [[lidL, -1], [lidR, 1]]) { if (el._hap !== !!hap) { el._hap = !!hap; el.style.borderBottom = hap ? 'none' : '2px solid #4a1a26'; el.style.borderRadius = hap ? '50%' : '50% 50% 45% 45%'; el.innerHTML = hap ? '<svg viewBox="0 0 13 8" width="13" height="8" style="display:block"><path d="M1.5 6.5 Q6.5 0.5 11.5 6.5" fill="none" stroke="#4a1a26" stroke-width="1.8" stroke-linecap="round"/></svg>' : ''; } el.style.left = (EP[sx][0] - (el._w || (el._w = el.offsetWidth)) / 2) + 'px'; el.style.top = EP[sx][1] + 'px'; el.style.transform = 'scale(' + (sc * .9).toFixed(2) + ',' + (sc * .9 * bk).toFixed(2) + ')'; el.style.opacity = side || bk < .05 ? 0 : 1; el.style.transition = 'none'; }
    /* bouche : elle s'ouvre au rythme des mots quand elle parle */
    { const MO = window.__mouthOff || [0, 31], MP = scr(FO[0] + faceDX, FO[1] - MO[1] * .04 / 13, FO[2]); mouthT += 1 / 60; const target = speak ? Math.min(1, wordKick * .9 + .25 + .25 * Math.abs(Math.sin(mouthT * 13))) : 0; mouthK += (target - mouthK) * .35;
      mouth.style.left = (MP[0] - (mouth._w || (mouth._w = mouth.offsetWidth)) / 2) + 'px'; mouth.style.top = (MP[1] - (mouth._h || (mouth._h = mouth.offsetHeight)) / 2) + 'px'; mouth.style.transition = 'none';
      mouth.style.transform = 'scale(' + (sc * (.8 + mouthK * .25)).toFixed(2) + ',' + (sc * mouthK).toFixed(2) + ')'; mouth.style.opacity = side || mouthK < .08 ? 0 : .92; }
    { const MO = window.__mouthOff || [0, 31], MP = scr(FO[0] + faceDX, FO[1] - MO[1] * .04 / 13, FO[2]), d0 = EXPR[mood] || '', o = mood === 'surprise' && !speak; expr.style.left = (MP[0] - 10) + 'px'; expr.style.top = (MP[1] - 6) + 'px'; expr.style.transition = 'opacity .4s';
      expr.style.transform = 'scale(' + (sc * .55).toFixed(2) + ')'; if (exPath.getAttribute('d') !== d0) exPath.setAttribute('d', d0); exO.setAttribute('rx', o ? 2.2 : 0); exO.setAttribute('ry', o ? 2.6 : 0);
      expr.style.opacity = side || speak || window.__noExpr || (!d0 && !o) ? 0 : .95; }
    const crying = tearT > 0 || mood === 'triste'; if (tearT > 0) tearT -= 1 / 60; const ty = ((performance.now() / 900) % 1) * 22 * sc;
    place(tearL, cx - 9 * sc, cy + 4 * sc + ty, crying ? .9 * (1 - ty / (22 * sc)) : 0); place(tearR, cx + 9 * sc, cy + 4 * sc + ((ty + 9 * sc) % (22 * sc)), crying && mood !== 'triste' ? .9 : 0);
  }
  const faceEvent = name => { if (/timide|gene|calin|coeur|bisou|pardon/.test(name)) blushK = 1; if (/pleure/.test(name)) tearT = 3; if (/rire|fou_rire|saut_joie|pouffe|calin|victoire|frissonne_joie|rigole/.test(name)) happyT = 1.4; };
  const setAura = () => { aura.style.background = AURA[mood] || AURA.neutre; aura.style.opacity = speak ? .62 : listen ? .5 : .4; };
  setAura();
  /* elle suit ton doigt ou ta souris du regard */
  let ptr = { x: 0, y: 0 }, ptrAt = 0; const onPtr = e => { const r = wrap.getBoundingClientRect(); ptr = { x: Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (innerWidth / 2))), y: Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 3)) / (innerHeight / 2))) }; ptrAt = performance.now(); };
  addEventListener('pointermove', onPtr, { passive: true }); addEventListener('pointerdown', onPtr, { passive: true });
  /* si tu la touches (tape sur elle), elle réagit… et si tu insistes trop, elle râle */
  let taps = [];
  wrap.style.pointerEvents = 'auto'; renderer.domElement.style.cursor = 'pointer';
  renderer.domElement.addEventListener('pointerdown', () => { const now0 = performance.now(); taps = taps.filter(x => now0 - x < 4000).concat(now0); poke();
    if (taps.length >= 6) { startG(pick2(['hmpf', 'colere', 'tape_pied'])); fx(['💢', '😤'], 2); taps = []; } else if (taps.length >= 4) startG(pick2(['mefiante', 'boude_mini'])); else { startG(pick2(['pouffe', 'timide', 'sursaut', 'clin', 'coeur', 'rigole_seule', 'gene'])); }
    try { wrap.dispatchEvent(new CustomEvent('rubbytouch', { bubbles: true, detail: { n: taps.length } })); } catch (e) {} });
  function tick() {
    if (!alive) return; requestAnimationFrame(tick); if (document.hidden) return;
    const dt = Math.min(.05, clock.getDelta()), t = clock.elapsedTime; mixer.update(dt);
    /* regard : petits mouvements vers toi ; vers le haut quand elle réfléchit */
    /* regard : petits mouvements lents vers toi ; vers le haut et sur le côté quand elle réfléchit */
    if (performance.now() - ptrAt < 2500 && !think) { gazeT = { x: ptr.x * .22, y: -ptr.y * .12 }; nextGaze = t + 1; } else if (t > nextGaze) { gazeT = think ? { x: .16, y: .1 } : { x: (Math.random() - .5) * .1, y: (Math.random() - .5) * .05 }; nextGaze = t + 1.2 + Math.random() * 2.5; }
    const k = 1 - Math.pow(.03, dt);   /* lissage indépendant de la vitesse de l'appareil */
    gaze.x += (gazeT.x - gaze.x) * k * .6; gaze.y += (gazeT.y - gaze.y) * k * .6;
    const tgt = POSE[mood] || POSE.neutre, twist = mood === 'vexee' ? .22 : 0;
    for (let i = 0; i < 3; i++) P[i] += (tgt[i] - P[i]) * k * .35; P[3] += (twist - P[3]) * k * .3;
    listenW += ((listen ? 1 : 0) - listenW) * k * .5; speakW += ((speak ? 1 : 0) - speakW) * k * .5; thinkW += ((think ? 1 : 0) - thinkW) * k * .5;
    wordKick *= Math.pow(.05, dt);
    const nod = Math.sin(t * 1.9) * .022 * listenW, talk = (Math.sin(t * 5.2) * .01 + wordKick * .025) * speakW, sway = Math.sin(t * .9) * .04 * thinkW, breath = Math.sin(t * 1.3) * .012;
    for (const [b, r, w] of calm) b.quaternion.slerp(r, w);   /* elle reste face à toi, calme */
    for (const [b, r, pos] of base) { b.quaternion.copy(r); b.position.copy(pos); }
    for (const [b, r, pos] of rigid) { b.quaternion.copy(r); b.position.copy(pos); }   /* visage jamais déformé */
    const L = live(dt, t);
    model.position.set(basePos.x + L.x, basePos.y + L.y, basePos.z + L.z); model.rotation.y = 0; model.scale.setScalar(baseScale * (1 + L.sc));
    const pitch = -(P[1] * .55 + gaze.y * .6 + nod + talk + breath * .4) + L.pitch, yaw = P[2] * .3 + gaze.x * .6 + sway * .6 + P[3] * .8 + L.yaw, roll = P[0] * .45 + L.roll;
    const cl = (v, m) => Math.max(-m, Math.min(m, v));
    rig.rotation.set(cl(-pitch, .16), cl(yaw, .32) + L.rot, cl(-roll, .16));
    if (!framed && frame !== 'corps' && head) { framed = true; model.updateMatrixWorld(true); head.getWorldPosition(hp); look.x = headX(hp.y); { const dX = look.x - rig.position.x; rig.position.x += dX; basePos.x -= dX; model.position.x -= dX; } faceDX = look.x - hp.x; look.y = hp.y + .01 + ((opt.lower || .16) - .16); cam.position.set(hp.x, look.y + .05, hp.z + dist); cam.lookAt(look); camBase = cam.position.z; }   /* visage au centre */
    if (framed && camBase) { cam.position.z = camBase + L.cam; }
    if (window.__faceDraw) face(L);   /* dessins sur le visage désactivés : ils se décalaient quand elle bougeait */
    renderer.render(scene, cam);
  }
  tick();
  const A = {
    el: wrap, is3D: true,
    setMood(m) { poke(); const n = POSE[m] ? m : 'neutre'; if (n === mood) return; const was = mood; mood = n; if (n !== 'boude') stance = null; play(clipFor(mood)); setAura();
      const r = pickReaction('humeur:' + n); if (r && was !== n) play2(r); moodFx(); },
    /* un geste précis (« saut_joie », « boude », « dos »…) ou une réaction à ce qu'elle vient de dire */
    gesture(name) { poke(); if (name === 'dos') { stance = Math.PI; fx(FX.boude, 2); return true; } if (name === 'boude') { stance = .95; startG('tape_pied'); return true; }
      if (name === 'regard' && stance != null) { startG('regard_dos'); return true; } return play2(GESTES[name] ? name : pickReaction(name)); },
    react(text, humeur) { poke(); const nm = pickReaction('texte', text, humeur || mood); if (nm) play2(nm); },
    gestures: () => Object.keys(GESTES),
    /* elle « dit » sa réponse même sans voix : la bouche bouge le temps de la phrase */
    talk(ms) { clearInterval(A._tk); clearTimeout(A._te); speak = true; setAura(); poke(); A._tk = setInterval(() => { wordKick = .6 + Math.random() * .6; }, 140 + Math.random() * 90); A._te = setTimeout(() => { clearInterval(A._tk); speak = false; setAura(); }, Math.max(500, Math.min(5000, ms || 1500))); },
    mood: () => mood,
    speaking(on) { speak = !!on; if (on) poke(); setAura(); }, word() { wordKick = 1; if (Math.random() < .1 && active.length < 2) startG(['hoche_vite', 'penche', 'hoche', 'balance', 'pas_cote', 'regarde_haut'][Math.floor(Math.random() * 6)], { a: .5 + Math.random() * .4, fx: 0 }); },   /* elle « parle avec le corps » */
    listening(on) { listen = !!on; if (on) poke(); setAura(); }, thinking(on) { think = !!on; nextGaze = 0; },
    wave() { play('Wave_One_Hand', true); }, surprise() { wordKick = 1.5; },
    resize(w, h) { renderer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); wrap.style.width = w + 'px'; wrap.style.height = h + 'px'; },
    destroy() { alive = false; seqT.forEach(clearTimeout); removeEventListener('pointermove', onPtr); removeEventListener('pointerdown', onPtr); mixer.stopAllAction(); renderer.dispose(); renderer.forceContextLoss && renderer.forceContextLoss(); wrap.remove(); }
  };
  return A;
}

/* point d'entrée commun : la 3D si possible, sinon l'avatar 2D */
export async function best(host, opt = {}) {
  try { const a = await create(host, opt); return a; }
  catch (e) { if (window.RubbyAvatar) return window.RubbyAvatar.create(host, opt); throw e; }
}
window.RubbyAvatar3D = { create, best };
