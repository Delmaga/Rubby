/* Rubby OS — Enregistreur d’écran : filme l’écran (avec le son du PC) sans la Xbox Game Bar */
(() => {
  const N = window.NOVA, RN = window.rubbyNative; if (!N || !RN || !RN.rec) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = (t, b) => N.notify ? N.notify({ title: t, body: b || '' }) : null;
  const R = { on: false, t0: 0, mr: null, stream: null, id: null, pill: null, tick: null, q: Promise.resolve(), path: '' };
  const conf = () => Object.assign({ audio: true, mic: false, screen: 0, fps: 30, q: 'hd' }, N.storage.get('rec.conf') || {});
  const mmss = ms => { const s = Math.floor(ms / 1000); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };

  async function start(o) {
    if (R.on) return; o = Object.assign(conf(), o || {});
    try {
      await RN.rec.arm({ audio: !!o.audio, screen: o.screen | 0 });
      const disp = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: o.fps }, audio: !!o.audio });
      let st = disp, mic = null, ac = null;
      if (o.mic) { try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); ac = new AudioContext(); const dst = ac.createMediaStreamDestination();
          if (disp.getAudioTracks().length) ac.createMediaStreamSource(new MediaStream(disp.getAudioTracks())).connect(dst); ac.createMediaStreamSource(mic).connect(dst);
          st = new MediaStream([...disp.getVideoTracks(), ...dst.stream.getAudioTracks()]); } catch (e) { toast('Micro indisponible', 'La vidéo sera enregistrée sans ta voix.'); } }
      R.extra = () => { try { disp.getTracks().forEach(t => t.stop()); mic && mic.getTracks().forEach(t => t.stop()); ac && ac.close(); } catch (e) {} };
      const mime = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || 'video/webm';
      const mr = new MediaRecorder(st, { mimeType: mime, videoBitsPerSecond: o.q === 'max' ? 16e6 : o.q === 'eco' ? 3e6 : 8e6 });
      const r = await RN.rec.open(); R.id = r.id; R.path = r.path;
      mr.ondataavailable = e => { if (!e.data || !e.data.size) return; const id = R.id; R.q = R.q.then(() => e.data.arrayBuffer()).then(b => RN.rec.chunk(id, new Uint8Array(b))).catch(er => console.warn('rec', er)); };
      mr.onstop = () => { const id = R.id, dur = Date.now() - R.t0; R.q = R.q.then(() => RN.rec.close(id, dur)).then(p => { N.notify({ title: 'Vidéo enregistrée 🎬', body: 'Dans Vidéos › Rubby — clique pour la revoir', app: N.apps.visio ? 'visio' : undefined, args: p ? { path: p } : undefined }); N.emit && N.emit('rec', { on: false, path: p }); R.last = p; }).catch(er => toast('Enregistrement', er.message)); st.getTracks().forEach(t => t.stop()); R.extra && R.extra(); };
      disp.getVideoTracks()[0].addEventListener('ended', () => stop());
      mr.start(2000); Object.assign(R, { on: true, t0: Date.now(), mr, stream: st }); pill(); N.emit && N.emit('rec', { on: true });
    } catch (e) { toast('Enregistrement impossible', e.message || String(e)); try { R.stream && R.stream.getTracks().forEach(t => t.stop()); R.extra && R.extra(); } catch (x) {} R.on = false; }
  }
  function stop() { if (!R.on) return; R.on = false; try { R.mr.state !== 'inactive' && R.mr.stop(); } catch (e) {} clearInterval(R.tick); R.pill && R.pill.remove(); R.pill = null; }
  function pill() {
    const p = document.createElement('div'); p.className = 'rec-pill'; p.innerHTML = `<span class="rec-dot"></span><b data-rt>00:00</b><button title="Arrêter l’enregistrement">⏹ Arrêter</button>`;
    p.querySelector('button').onclick = stop; document.body.appendChild(p); R.pill = p;
    R.tick = setInterval(() => { const b = p.querySelector('[data-rt]'); if (b) b.textContent = mmss(Date.now() - R.t0); }, 500);
  }
  N.rec = { start, stop, get on() { return R.on; }, toggle: o => R.on ? stop() : start(o) };

  N.app({ id: 'rec', name: 'Enregistreur d’écran', icon: 'camera', color: '#ef4444', cat: 'Multimédia', system: true, single: true, w: 520, h: 470, desc: 'Filme ton écran avec le son du PC (jeux, tutos…). Les vidéos vont dans Vidéos › Rubby.',
    launch(win) {
      const draw = async () => { const c = conf(); let disp = []; try { disp = (await RN.rec.screens()) || []; } catch (e) {}
        win.body.innerHTML = `<div class="rbw"><section class="rbw-hero ok" style="background:linear-gradient(135deg,rgba(239,68,68,.3),transparent)"><div style="font-size:40px">🎬</div><div><h2 style="margin:0">Enregistreur d’écran</h2><p class="nv-mut" style="margin:4px 0 0">Raccourci : <b>Win + Maj + R</b> pour démarrer / arrêter.</p></div></section>
          <section class="rbs-card"><div class="rbs-row"><div><b>Écran</b></div><select data-c="screen">${(disp.length ? disp : [{ i: 0, label: 'Écran principal' }]).map(d => `<option value="${d.i}" ${d.i === c.screen ? 'selected' : ''}>${esc(d.label)}</option>`).join('')}</select></div>
          <div class="rbs-row"><div><b>Son du PC</b><p class="nv-mut">Enregistre aussi ce que tu entends</p></div><input type="checkbox" data-c="audio" ${c.audio ? 'checked' : ''}></div>
          <div class="rbs-row"><div><b>Micro (ta voix)</b><p class="nv-mut">Pour commenter tes parties ou tes tutos</p></div><input type="checkbox" data-c="mic" ${c.mic ? 'checked' : ''}></div>
          <div class="rbs-row"><div><b>Images par seconde</b></div><select data-c="fps">${[30, 60].map(f => `<option ${f === c.fps ? 'selected' : ''}>${f}</option>`).join('')}</select></div>
          <div class="rbs-row"><div><b>Qualité</b></div><select data-c="q"><option value="eco" ${c.q === 'eco' ? 'selected' : ''}>Légère</option><option value="hd" ${c.q === 'hd' ? 'selected' : ''}>HD</option><option value="max" ${c.q === 'max' ? 'selected' : ''}>Maximale</option></select></div></section>
          <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="nv-btn pri" data-a="go">${R.on ? '⏹ Arrêter' : '⏺ Démarrer l’enregistrement'}</button><button class="nv-btn" data-a="dir">📂 Mes vidéos</button>${R.last ? '<button class="nv-btn" data-a="last">▶ Revoir la dernière</button>' : ''}</div></div>`; };
      win.body.addEventListener('change', e => { const el = e.target.closest('[data-c]'); if (!el) return; const c = conf(); const k = el.dataset.c; c[k] = el.type === 'checkbox' ? el.checked : (k === 'q' ? el.value : +el.value); N.storage.set('rec.conf', c); });
      win.body.addEventListener('click', async e => { const a = e.target.closest('[data-a]'); if (!a) return; const k = a.dataset.a;
        if (k === 'go') { if (R.on) { stop(); setTimeout(draw, 300); } else { win.close && win.close(); setTimeout(() => start(), 400); } }
        else if (k === 'dir') { try { const d = await RN.rec.dir(); N.launch('pcfiles', { path: d }); } catch (er) {} }
        else if (k === 'last' && R.last) N.launch('visio', { path: R.last }); });
      const off = N.on ? N.on('rec', () => win.body.isConnected && draw()) : null; draw();
    } });
  if (RN.rec.onToggle) RN.rec.onToggle(() => N.rec.toggle());
})();
