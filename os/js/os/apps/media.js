/* App : Lecteur multimédia — pistes de démonstration synthétisées localement
   (Web Audio, rendu en WAV), lecture de fichiers audio/vidéo importés depuis
   l'appareil (lecture locale, aucun envoi), visualiseur, playlist, volume
   multiplié par le volume général du système. */
{
const N = window.NOVA, esc = N.esc;
const cache = {};
const GEN = [{ bpm: 96, root: 220, sc: [0, 4, 7, 11, 12, 7, 4, 2], w: 'triangle' }, { bpm: 124, root: 174.6, sc: [0, 3, 7, 10, 12, 10, 7, 3], w: 'square' }, { bpm: 78, root: 196, sc: [0, 2, 4, 7, 9, 7, 4, 2], w: 'sine' }];
function wav(buf) {
  const d = buf.getChannelData(0), n = d.length, b = new ArrayBuffer(44 + n * 2), v = new DataView(b), s = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  s(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); s(8, 'WAVE'); s(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, buf.sampleRate, true); v.setUint32(28, buf.sampleRate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i])) * 0x7fff, true);
  return new Blob([b], { type: 'audio/wav' });
}
async function render(gen) {
  if (cache[gen]) return cache[gen];
  const sr = 22050, dur = 16, c = new OfflineAudioContext(1, sr * dur, sr), g0 = GEN[gen % GEN.length], step = 60 / g0.bpm / 2;
  for (let t = 0, i = 0; t < dur - .4; t += step, i++) {
    const o = c.createOscillator(), g = c.createGain(); o.type = g0.w; o.frequency.value = g0.root * Math.pow(2, g0.sc[i % g0.sc.length] / 12) * (i % 32 < 16 ? 1 : 1.335);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(g0.w === 'square' ? .07 : .18, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + step * 1.8); o.connect(g).connect(c.destination); o.start(t); o.stop(t + step * 2);
    if (i % 4 === 0) { const b = c.createOscillator(), bg = c.createGain(); b.type = 'sine'; b.frequency.value = g0.root / 2; bg.gain.setValueAtTime(.25, t); bg.gain.exponentialRampToValueAtTime(.001, t + step * 3.5); b.connect(bg).connect(c.destination); b.start(t); b.stop(t + step * 4); }
  }
  return (cache[gen] = URL.createObjectURL(wav(await c.startRendering())));
}
const fmt = s => isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00';
N.app({ id: 'media', name: 'Lecteur multimédia', icon: 'play', color: '#7c3aed', cat: 'Multimédia', single: true, w: 860, h: 520, size: '18 Mo',
  desc: 'Écoutez les pistes de démonstration ou vos propres fichiers audio et vidéo, lus localement.',
  launch(win, args) {
    let list = [], idx = -1, shuffle = false, repeat = false, vol = .8, imports = [];
    win.body.innerHTML = `<div class="nv-mp"><div class="nv-mps"><div class="nv-mpv"><canvas data-viz aria-hidden="true"></canvas><video data-v playsinline hidden></video></div>
      <div class="nv-mpc"><div style="text-align:center"><b data-t>Aucune piste</b><div class="nv-mut" data-s style="font-size:12.5px"></div></div>
        <div class="nv-row"><span data-cur style="font-size:12px;min-width:36px">0:00</span><input type="range" data-seek min="0" max="1000" value="0" aria-label="Position"><span data-dur style="font-size:12px;min-width:36px;text-align:right">0:00</span></div>
        <div class="nv-row"><button class="nv-ib" data-a="shuffle" aria-label="Aléatoire" aria-pressed="false">${N.ic('shuffle')}</button><button class="nv-ib" data-a="prev" aria-label="Précédent">${N.ic('prev')}</button><button class="nv-mpbig" data-a="play" aria-label="Lecture">${N.ic('play')}</button><button class="nv-ib" data-a="next" aria-label="Suivant">${N.ic('next')}</button><button class="nv-ib" data-a="repeat" aria-label="Répéter" aria-pressed="false">${N.ic('repeat')}</button></div>
        <div class="nv-row" style="max-width:280px;margin:6px auto 0">${N.ic('vol', 16)}<input type="range" data-vol min="0" max="100" value="80" aria-label="Volume du lecteur"></div></div></div>
      <aside class="nv-mpl"><label class="nv-btn" style="width:100%;margin-bottom:8px">${N.ic('upload', 16)}Importer des fichiers<input type="file" accept="audio/*,video/*" multiple data-file hidden></label><div data-l></div><p class="nv-mut" style="font-size:11.5px;padding:6px">Les fichiers importés sont lus sur votre appareil pendant cette session, sans envoi sur Internet.</p></aside></div>`;
    const $ = s => win.body.querySelector(s), au = new Audio(), vd = $('[data-v]'), cv = $('[data-viz]');
    let el = au, an = null, raf = 0;
    const sysVol = () => N.settings.get('sound.vol');
    const applyVol = () => { au.volume = vd.volume = Math.max(0, Math.min(1, vol * sysVol())); };
    function build() {
      list = N.vfs.ls('/Musique').filter(e => e.node.k === 'aud').map(e => ({ name: N.vfs.display(e.name, e.node).replace(/\.wav$/, ''), path: e.path, gen: e.node.c && e.node.c.gen, kind: 'aud', sub: 'Démo synthétisée' }))
        .concat(N.vfs.ls('/Vidéos').filter(e => e.node.k === 'vid').map(e => ({ name: e.name, path: e.path, kind: 'vid', sub: 'Vidéo' })))
        .concat(imports);
      $('[data-l]').innerHTML = list.map((t, i) => `<button data-i="${i}" class="${i === idx ? 'on' : ''}">${N.ic(t.kind === 'vid' ? 'video' : 'music', 18)}<span>${esc(t.name)}<small class="nv-mut" style="display:block">${esc(t.sub)}</small></span></button>`).join('') || '<p class="nv-mut">Aucune piste.</p>';
    }
    async function load(i, autoplay = true) {
      if (!list[i]) return; idx = i; const t = list[i]; build(); $('[data-t]').textContent = t.name; $('[data-s]').textContent = t.sub; win.setTitle(t.name + ' — Lecteur');
      au.pause(); vd.pause();
      let url = t.url; if (t.gen != null) { $('[data-s]').textContent = 'Synthèse de la piste…'; url = await render(t.gen); $('[data-s]').textContent = t.sub; }
      if (!url) return N.notify({ title: 'Lecture impossible', body: 'Ce fichier n’est plus disponible ; importez-le à nouveau.', app: 'media' });
      el = t.kind === 'vid' ? vd : au; vd.hidden = el !== vd; cv.hidden = el === vd; el.src = url; applyVol();
      if (autoplay) el.play().catch(() => {}); viz();
    }
    function viz() {
      if (el !== au) return; const c = N.sound.ac(); if (!c) return;
      if (!an) { try { const src = c.createMediaElementSource(au); an = c.createAnalyser(); an.fftSize = 128; src.connect(an); an.connect(c.destination); } catch (e) { an = null; return; } }
      cancelAnimationFrame(raf); const g = cv.getContext('2d'), d = new Uint8Array(an.frequencyBinCount), acc = getComputedStyle(win.el).getPropertyValue('--acc') || '#888';
      const draw = () => { const w = cv.width = cv.clientWidth * 1, h = cv.height = cv.clientHeight * 1; an.getByteFrequencyData(d); g.clearRect(0, 0, w, h); const bw = w / d.length; d.forEach((v, i) => { const bh = Math.max(2, v / 255 * h * .9); g.fillStyle = acc; g.globalAlpha = .35 + v / 400; g.fillRect(i * bw + 1, h - bh, bw - 2, bh); }); raf = requestAnimationFrame(draw); };
      draw();
    }
    const next = d => { if (!list.length) return; let i = shuffle ? Math.floor(Math.random() * list.length) : idx + d; if (i >= list.length) i = repeat ? 0 : list.length - 1; if (i < 0) i = 0; load(i); };
    [au, vd].forEach(m => {
      m.addEventListener('timeupdate', () => { if (m !== el) return; $('[data-cur]').textContent = fmt(m.currentTime); $('[data-dur]').textContent = fmt(m.duration); if (m.duration) $('[data-seek]').value = m.currentTime / m.duration * 1000; });
      m.addEventListener('play', () => { $('[data-a=play]').innerHTML = N.ic('pause'); $('[data-a=play]').setAttribute('aria-label', 'Pause'); });
      m.addEventListener('pause', () => { $('[data-a=play]').innerHTML = N.ic('play'); $('[data-a=play]').setAttribute('aria-label', 'Lecture'); });
      m.addEventListener('ended', () => { if (repeat && !shuffle && list.length === 1) { m.currentTime = 0; m.play(); } else if (idx < list.length - 1 || repeat || shuffle) next(1); });
    });
    win.body.addEventListener('click', e => {
      const it = e.target.closest('[data-i]'); if (it) return load(+it.dataset.i);
      const a = e.target.closest('[data-a]'); if (!a) return; const k = a.dataset.a;
      if (k === 'play') { if (idx < 0) return load(0); el.paused ? el.play().catch(() => {}) : el.pause(); }
      if (k === 'next') next(1); if (k === 'prev') { if (el.currentTime > 3) el.currentTime = 0; else next(-1); }
      if (k === 'shuffle') { shuffle = !shuffle; a.setAttribute('aria-pressed', shuffle); }
      if (k === 'repeat') { repeat = !repeat; a.setAttribute('aria-pressed', repeat); }
    });
    win.body.addEventListener('input', e => { if (e.target.matches('[data-seek]') && el.duration) el.currentTime = e.target.value / 1000 * el.duration; if (e.target.matches('[data-vol]')) { vol = e.target.value / 100; applyVol(); } });
    win.body.addEventListener('change', e => { if (!e.target.matches('[data-file]')) return; [...e.target.files].forEach(f => imports.push({ name: f.name, url: URL.createObjectURL(f), kind: f.type.startsWith('video') ? 'vid' : 'aud', sub: 'Importé (session)' })); build(); if (idx < 0) load(list.length - imports.length); e.target.value = ''; });
    win.body.addEventListener('keydown', e => { if (e.key === ' ' && !e.target.closest('input')) { e.preventDefault(); $('[data-a=play]').click(); } });
    const off = N.on('settings', ({ path }) => { if (path === '*' || path === 'sound.vol') applyVol(); });
    const off2 = N.on('vfs', build);
    win.on('close', () => { off(); off2(); au.pause(); vd.pause(); au.src = ''; cancelAnimationFrame(raf); imports.forEach(t => { if (!t.keep) URL.revokeObjectURL(t.url); }); });
    const ext = a => { if (!a || !a.url) return false; let i = imports.findIndex(t => t.url === a.url); if (i < 0) { imports.push({ name: a.name || 'Fichier', url: a.url, kind: a.kind || 'aud', sub: a.sub || 'Ce PC', keep: true }); } build(); load(list.findIndex(t => t.url === a.url)); return true; };
    win.on('args', a => { if (ext(a)) return; if (a && a.path) { const i = list.findIndex(t => t.path === a.path); if (i >= 0) load(i); } });
    build(); if (ext(args)) return;
    if (args.path) { const i = list.findIndex(t => t.path === args.path); if (i >= 0) load(i); }
  } });
}
