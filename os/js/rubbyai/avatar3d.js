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

const CLIP_OF = { joyeuse: 'Happy_Sway_Standing', enthousiaste: 'Happy_Sway_Standing', tendre: 'Idle', vexee: 'Idle', triste: 'Idle', inquiete: 'Idle', fatiguee: 'Idle', concentree: 'Idle', neutre: 'Idle', surprise: 'Idle' };
/* attitude de la tête selon l'humeur : [inclinaison sur le côté, menton (haut/bas), rotation] en radians */
const POSE = { joyeuse: [-.08, .04, 0], enthousiaste: [-.12, .08, 0], tendre: [.16, -.04, 0], vexee: [.05, .12, .32], triste: [.1, -.22, 0], inquiete: [.06, -.06, 0], fatiguee: [.18, -.16, 0], concentree: [0, -.05, 0], neutre: [0, 0, 0], surprise: [0, .1, 0] };
const AURA = { joyeuse: '#ff7eb3', enthousiaste: '#ffb347', tendre: '#ff9ccc', vexee: '#ff4d6d', triste: '#6c8cff', inquiete: '#b48cff', fatiguee: '#8a7fa8', concentree: '#5ad1ff', neutre: '#ff7eb3', surprise: '#ffe066' };

let gltfCache = null;
const loadModel = url => gltfCache || (gltfCache = new GLTFLoader().loadAsync(url));

export async function create(host, opt = {}) {
  const W = opt.width || opt.size || 260, H = opt.height || Math.round((opt.size || 260) * 1.15);
  const wrap = document.createElement('div'); wrap.style.cssText = `position:relative;width:${W}px;height:${H}px`;
  const aura = document.createElement('div'); aura.style.cssText = 'position:absolute;inset:8% 10% 0;border-radius:50%;filter:blur(38px);opacity:.45;transition:background 1.2s,opacity 1.2s';
  wrap.appendChild(aura); host.appendChild(wrap);
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }); }
  catch (e) { wrap.remove(); throw new Error('3D indisponible'); }
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.setSize(W, H); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.domElement.style.cssText = 'position:relative;display:block'; wrap.appendChild(renderer.domElement);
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
  model.traverse(o => { if (o.isMesh) { o.frustumCulled = false; if (o.material) o.material.envMapIntensity = .8; } });
  const head = model.getObjectByName('mixamorig:Head'), neck = model.getObjectByName('mixamorig:Neck'), spine = model.getObjectByName('mixamorig:Spine2');

  const mixer = new THREE.AnimationMixer(model), clips = {};
  for (const c of gltf.animations) { for (const tr of c.tracks) if (/Hips\.position$/.test(tr.name)) { const v = tr.values; for (let i = 0; i < v.length; i += 3) { v[i] = v[0]; v[i + 2] = v[2]; } } clips[c.name] = mixer.clipAction(c); }
  let current = clips.Idle || Object.values(clips)[0]; if (current) current.play();
  const play = (name, once) => { const a = clips[name]; if (!a || a === current && !once) return a;
    a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = !!once; a.enabled = true; a.setEffectiveWeight(1);
    if (current) a.crossFadeFrom(current, .45, false); a.play(); current = a; return a; };
  mixer.addEventListener('finished', () => play(CLIP_OF[mood] || 'Idle'));

  /* cadrage : le buste, comme en appel vidéo */
  mixer.update(0); model.updateMatrixWorld(true);
  const hp = new THREE.Vector3(); (head || model).getWorldPosition(hp);
  const top = new THREE.Box3().setFromObject(model).max.y || 1.62, faceY = (hp.y > top * .7 && hp.y < top) ? hp.y : top * .9;   /* position de la tête (repli : 90 % de sa taille) */
  const frame = opt.frame || 'buste', dist = frame === 'corps' ? 3.6 : (opt.dist || 1.75), look = new THREE.Vector3(0, frame === 'corps' ? .9 : faceY - (opt.lower || .1), 0);
  cam.position.set(0, look.y + .05, dist); cam.lookAt(look);

  let mood = 'neutre', speak = false, listen = false, think = false, alive = true, wordKick = 0, gaze = { x: 0, y: 0 }, gazeT = { x: 0, y: 0 }, nextGaze = 0, P = [0, 0, 0];
  const clock = new THREE.Clock(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const setAura = () => { aura.style.background = AURA[mood] || AURA.neutre; aura.style.opacity = speak ? .62 : listen ? .5 : .4; };
  setAura();
  function tick() {
    if (!alive) return; requestAnimationFrame(tick); if (document.hidden) return;
    const dt = Math.min(.05, clock.getDelta()), t = clock.elapsedTime; mixer.update(dt);
    /* regard : petits mouvements vers toi ; vers le haut quand elle réfléchit */
    if (t > nextGaze) { gazeT = think ? { x: .22, y: .16 } : { x: (Math.random() - .5) * .14, y: (Math.random() - .5) * .08 }; nextGaze = t + .6 + Math.random() * 2.2; }
    gaze.x += (gazeT.x - gaze.x) * Math.min(1, dt * 6); gaze.y += (gazeT.y - gaze.y) * Math.min(1, dt * 6);
    const tgt = POSE[mood] || POSE.neutre; for (let i = 0; i < 3; i++) P[i] += (tgt[i] - P[i]) * Math.min(1, dt * 2.5);
    wordKick *= Math.pow(.02, dt);
    const nod = listen ? Math.sin(t * 3.2) * .035 : 0, talk = speak ? Math.sin(t * 9) * .02 + wordKick * .06 : 0, sway = think ? Math.sin(t * 1.3) * .05 : 0;
    if (head) { e.set(-(P[1] + gaze.y + nod + talk), P[2] * .4 + gaze.x + sway, P[0]); q.setFromEuler(e); head.quaternion.multiply(q); }
    if (neck) { e.set(-P[1] * .3, P[2] * .3 + gaze.x * .4, P[0] * .4); q.setFromEuler(e); neck.quaternion.multiply(q); }
    if (spine && mood === 'vexee') { e.set(0, .25, 0); q.setFromEuler(e); spine.quaternion.multiply(q); }   /* elle se détourne un peu quand elle boude */
    renderer.render(scene, cam);
  }
  tick();
  const A = {
    el: wrap, is3D: true,
    setMood(m) { mood = POSE[m] ? m : 'neutre'; play(CLIP_OF[mood] || 'Idle'); setAura(); },
    mood: () => mood,
    speaking(on) { speak = !!on; setAura(); }, word() { wordKick = 1; },
    listening(on) { listen = !!on; setAura(); }, thinking(on) { think = !!on; nextGaze = 0; },
    wave() { play('Wave_One_Hand', true); }, surprise() { wordKick = 1.5; },
    resize(w, h) { renderer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); wrap.style.width = w + 'px'; wrap.style.height = h + 'px'; },
    destroy() { alive = false; mixer.stopAllAction(); renderer.dispose(); renderer.forceContextLoss && renderer.forceContextLoss(); wrap.remove(); }
  };
  return A;
}

/* point d'entrée commun : la 3D si possible, sinon l'avatar 2D */
export async function best(host, opt = {}) {
  try { const a = await create(host, opt); return a; }
  catch (e) { if (window.RubbyAvatar) return window.RubbyAvatar.create(host, opt); throw e; }
}
window.RubbyAvatar3D = { create, best };
