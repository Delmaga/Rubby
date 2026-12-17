/* ==========================================================================
   RUBBY LINK — côté téléphone (Rubby Mobile)
   Connexion directe et chiffrée (WebRTC) avec Rubby OS sur le PC.
   Appairage : code à 6 chiffres affiché dans Rubby sur le PC (app « Téléphone »).
   Ensuite : reconnexion automatique, écran en direct, souris/clavier, applis.
   Ce fichier remplace l'ancienne liaison (adresse de serveur + clé).
   ========================================================================== */
const RL = (() => {
  const ICE = [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
    { urls: 'stun:global.stun.twilio.com:3478' },
    { urls: ['turn:openrelay.metered.ca:80', 'turn:openrelay.metered.ca:443', 'turn:openrelay.metered.ca:443?transport=tcp'], username: 'openrelayproject', credential: 'openrelayproject' }
  ];
  const KEY = 'rubby.link';
  let cfg = null; try { cfg = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
  let peer = null, conn = null, call = null, ok = false, want = false, backoff = 1500, pingT = null, lastPong = 0, seq = 0, stream = null, retryT = null;
  const L = {}, pend = new Map();
  /* ---- RELAIS RUBBY : quand la connexion directe est bloquée (4G, box stricte), on passe par le serveur Rubby, chiffré ---- */
  let mode = 'p2p', relay = null, relayTried = false, RLC = null, rStream = null, rCv = null, mPend = null, mT = 0;
  async function relayConnect() {
    if (!cfg || !cfg.token || !window.supabase || !window.RUBBY_CLOUD || !window.RubbyRelay) return false;
    try {
      if (!RLC) RLC = window.supabase.createClient(RUBBY_CLOUD.url, RUBBY_CLOUD.anon, { auth: { persistSession: false, autoRefreshToken: false, storageKey: 'rubby-relay' }, realtime: { params: { eventsPerSecond: 40 } } });
      const box = await RubbyRelay.open(await RubbyRelay.tokenHash(cfg.token));
      const chan = RLC.channel(box.ch, { config: { broadcast: { self: false } } });
      const r = { chan, box, live: false };
      return await new Promise(res => {
        let done = false; const fin = v => { if (done) return; done = true; if (!v) { try { RLC.removeChannel(chan); } catch (e) {} } res(v); };
        chan.on('broadcast', { event: 'p' }, async ({ payload }) => { const m = await box.open(payload); if (!m) return;
          if (!r.live) { if (m.t === 'ok') { r.live = true; relay = r; mode = 'relay'; fin(true); } else if (m.t === 'denied') { fin(false); } else return; }
          if (relay === r) onData(m); });
        chan.subscribe(st => { if (st === 'SUBSCRIBED') { const hi = () => { if (!done) box.seal({ t: 'hello', ts: Date.now(), name: phoneName() }).then(p => chan.send({ type: 'broadcast', event: 'p', payload: p })).catch(() => {}); }; hi(); setTimeout(hi, 2500); setTimeout(hi, 5500); } });
        setTimeout(() => fin(false), 9000);
      });
    } catch (e) { return false; }
  }
  function relaySend(m) { const r = relay; if (!r) return; r.box.seal(m).then(p => r.chan.send({ type: 'broadcast', event: 'p', payload: p })).catch(() => {}); }
  function relayClose() { const r = relay; relay = null; mode = 'p2p'; if (!r) return; try { r.box.seal({ t: 'bye' }).then(p => r.chan.send({ type: 'broadcast', event: 'p', payload: p })).finally(() => setTimeout(() => { try { RLC.removeChannel(r.chan); } catch (e) {} }, 300)); } catch (e) {} if (rStream) { rStream = null; } }
  /* image reçue par le relais : dessinée dans un canvas dont on fait un flux vidéo (le reste de l'appli ne voit pas la différence) */
  function relayFrame(m) {
    const img = new Image();
    img.onload = () => { if (!rCv) rCv = document.createElement('canvas'); if (rCv.width !== m.w || rCv.height !== m.h) { rCv.width = m.w; rCv.height = m.h; }
      rCv.getContext('2d').drawImage(img, 0, 0); if (!rStream) { try { rStream = rCv.captureStream(15); stream = rStream; emit('stream', rStream); } catch (e) {} }
      relaySend({ t: 'fa' }); };
    img.onerror = () => relaySend({ t: 'fa' });
    img.src = m.d;
  }
  const on = (ev, f) => { (L[ev] = L[ev] || []).push(f); };
  const emit = (ev, d) => (L[ev] || []).forEach(f => { try { f(d); } catch (e) { console.error(e); } });
  function opts() {
    const o = { debug: 0, config: { iceServers: ICE.concat(cfg && Array.isArray(cfg.ice) ? cfg.ice : []) } };
    const sig = new URLSearchParams(location.search).get('signal');   // tests : ?signal=hote:port
    if (sig) { const [h, p] = sig.split(':'); Object.assign(o, { host: h, port: +p || 9000, path: '/', secure: false }); }
    return o;
  }
  const phoneName = () => localStorage.getItem('rubby.name') || (/iPhone/.test(navigator.userAgent) ? 'iPhone' : /iPad/.test(navigator.userAgent) ? 'iPad' : /Android/.test(navigator.userAgent) ? 'Android' : 'Téléphone');
  const quiet = x => { try { x && x.removeAllListeners && x.removeAllListeners(); } catch (e) {} };

  function pair(code) {
    return new Promise((res, rej) => {
      const p = new Peer(opts());
      let done = false;
      const fail = m => { if (done) return; done = true; clearTimeout(to); quiet(p); try { p.destroy(); } catch (e) {} rej(new Error(m)); };
      const to = setTimeout(() => fail('Le PC ne répond pas. Vérifie que le code est bien affiché dans Rubby (app Téléphone) sur le PC, puis accepte le téléphone sur le PC.'), 100000);
      p.on('error', e => fail(e.type === 'peer-unavailable' ? 'Code introuvable ou expiré : vérifie le code affiché sur le PC.' : 'Connexion impossible (' + e.type + '). Vérifie ta connexion Internet.'));
      p.on('open', () => {
        const c = p.connect('rubbypair-' + code, { reliable: true });
        c.on('open', () => { c.send({ t: 'pair', name: phoneName() }); try { toast('Accepte ce téléphone sur l’écran du PC'); } catch (e) {} });
        c.on('data', m => {
          if (m && m.t === 'paired') {
            done = true; clearTimeout(to);
            cfg = { pcId: m.pcId, token: m.token, name: m.pcName || 'Mon PC', device: 'link', at: Date.now() };
            localStorage.setItem(KEY, JSON.stringify(cfg));
            setTimeout(() => { quiet(p); try { p.destroy(); } catch (e) {} }, 400);
            res(cfg);
          } else if (m && m.t === 'denied') fail('Code refusé ou expiré : relance « Relier un téléphone » sur le PC.');
        });
      });
    });
  }

  function cleanup() {
    ok = false; clearInterval(pingT); clearTimeout(retryT);
    if (call) { quiet(call); try { call.close(); } catch (e) {} call = null; }
    if (stream) { stream = null; emit('stream', null); }
    if (conn) { quiet(conn); try { conn.close(); } catch (e) {} conn = null; }
    if (peer) { quiet(peer); try { peer.destroy(); } catch (e) {} peer = null; }
    pend.forEach(p => p.rej(new Error('déconnecté'))); pend.clear();
    if (relay) relayClose(); if (rStream) { rStream = null; }
  }
  function drop(reason) {
    const was = ok, wasRelay = mode === 'relay'; cleanup();
    if (!want) { emit('state', 'idle'); return; }
    if (!relayTried && !wasRelay && reason !== 'denied' && cfg && cfg.token) {
      relayTried = true; emit('state', 'connecting');
      relayConnect().then(okr => { if (okr || !want) return; emit('state', reason === 'blocked' ? 'blocked' : 'offline'); retryT = setTimeout(connect, backoff); backoff = Math.min(backoff * 1.6, 15000); });
      return;
    }
    emit('state', reason === 'blocked' ? 'blocked' : reason === 'offline' || !was ? 'offline' : 'reconnecting');
    retryT = setTimeout(connect, backoff); backoff = Math.min(backoff * 1.6, 15000);
  }
  function connect() {
    if (!cfg) return; want = true;
    if ((peer && conn && conn.open && ok) || (mode === 'relay' && ok)) return;
    cleanup(); emit('state', 'connecting'); relayTried = false;
    peer = new Peer(opts());
    peer.on('open', () => {
      conn = peer.connect(cfg.pcId, { reliable: true });
      const t = setTimeout(() => { if (!ok) drop(conn && conn.open ? 'offline' : 'blocked'); }, 15000);
      conn.on('open', () => conn.send({ t: 'hello', token: cfg.token, name: phoneName(), peer: peer.id }));
      conn.on('data', m => { if (m && m.t === 'ok') clearTimeout(t); onData(m); });
      conn.on('close', () => drop()); conn.on('error', () => drop());
    });
    peer.on('call', c => {
      if (call) { quiet(call); try { call.close(); } catch (e) {} }
      call = c; c.answer();
      c.on('stream', s => { stream = s; try { c.peerConnection.getReceivers().forEach(r => { try { r.playoutDelayHint = 0; } catch (e) {} try { r.jitterBufferTarget = 0; } catch (e) {} }); } catch (e) {} emit('stream', s); });
      c.on('close', () => { if (call === c) { call = null; stream = null; emit('stream', null); } });
      c.on('error', () => {});
    });
    peer.on('error', e => drop(e.type === 'peer-unavailable' ? 'offline' : ''));
    peer.on('disconnected', () => { if (!ok) drop(); else { try { peer.reconnect(); } catch (e) {} } });
  }
  const parts = new Map();
  function onData(m) {
    if (!m) return;
    if (m.t === 'part') {
      let p = parts.get(m.id); if (!p) { p = { n: m.n, got: 0, s: [] }; parts.set(m.id, p); }
      if (p.s[m.i] == null) { p.s[m.i] = m.s; p.got++; }
      if (p.got === p.n) { parts.delete(m.id); try { onData(JSON.parse(p.s.join(''))); } catch (e) {} }
      return;
    }
    switch (m.t) {
      case 'notif': emit('notif', m); break;
      case 'push': emit('push', m); break;
      case 'ok': ok = true; backoff = 1500;
        if (Array.isArray(m.ice) && cfg && JSON.stringify(m.ice) !== JSON.stringify(cfg.ice || [])) { cfg.ice = m.ice; localStorage.setItem(KEY, JSON.stringify(cfg)); }
        emit('state', 'online'); emit('info', m); startPing(); if (mode === 'relay') { route = 'relay'; emit('route', 'relay'); } else setTimeout(routeCheck, 1500); break;
      case 'f': relayFrame(m); break;
      case 'denied': want = false; cleanup(); emit('state', 'denied'); break;
      case 'kicked': want = false; cleanup(); emit('state', 'kicked'); break;
      case 'pong': lastPong = Date.now(); emit('ping', Date.now() - m.ts); break;
      case 'res': { const p = pend.get(m.id); if (p) { pend.delete(m.id); m.err ? p.rej(new Error(m.err)) : p.res(m.res); } break; }
      case 'err': emit('error', m); break;
    }
  }
  /* type de connexion : même Wi-Fi, directe par Internet, ou via un relais */
  let route = null;
  async function routeCheck() {
    try {
      const pc = conn && conn.peerConnection; if (!pc) return;
      const st = await pc.getStats(); let pair = null; const by = {};
      st.forEach(r => { by[r.id] = r; });
      st.forEach(r => { if (r.type === 'transport' && r.selectedCandidatePairId) pair = by[r.selectedCandidatePairId]; });
      if (!pair) st.forEach(r => { if (r.type === 'candidate-pair' && r.state === 'succeeded' && (r.nominated || r.selected) && !pair) pair = r; });
      if (!pair) return;
      const lc = by[pair.localCandidateId] || {}, rc = by[pair.remoteCandidateId] || {};
      route = lc.candidateType === 'relay' || rc.candidateType === 'relay' ? 'relay' : rc.candidateType === 'host' ? 'lan' : 'net';
      emit('route', route);
    } catch (e) {}
  }
  function startPing() {
    clearInterval(pingT); lastPong = Date.now();
    pingT = setInterval(() => { if (mode !== 'relay' && (!conn || !conn.open)) return; send({ t: 'ping', ts: Date.now() }); if (Date.now() - lastPong > (mode === 'relay' ? 20000 : 12000)) drop(); }, 3000);
  }
  function send(m) {
    if (mode === 'relay') { if (!ok && m.t !== 'hello') return;
      if (m.t === 'm') { mPend = m; if (!mT) mT = setTimeout(() => { mT = 0; if (mPend) { relaySend(mPend); mPend = null; } }, 60); return; }   /* souris : 16 envois/s max par le relais */
      if (mPend) { relaySend(mPend); mPend = null; } relaySend(m); return; }
    if (conn && conn.open && ok) try { conn.send(m); } catch (e) {} }
  function cmd(q) {
    return new Promise((res, rej) => {
      if (!ok) return rej(new Error('PC hors ligne'));
      const id = ++seq; pend.set(id, { res, rej }); send({ t: 'cmd', id, q });
      setTimeout(() => { if (pend.has(id)) { pend.delete(id); rej(new Error('Le PC ne répond pas')); } }, 30000);
    });
  }
  function forget() { want = false; cleanup(); cfg = null; localStorage.removeItem(KEY); emit('state', 'idle'); }
  /* plusieurs PC : bascule vers un autre PC déjà relié */
  function use(c) { want = false; cleanup(); cfg = c; localStorage.setItem(KEY, JSON.stringify(c)); emit('state', 'idle'); backoff = 1500; connect(); }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !want) return;
    if (!ok) { clearTimeout(retryT); backoff = 1500; connect(); return; }
    /* retour d'arrière-plan (iPhone) : la liaison est souvent morte sans prévenir -> on vérifie vite */
    if (Date.now() - lastPong > 5000) { send({ t: 'ping', ts: Date.now() }); const seen = lastPong; setTimeout(() => { if (ok && lastPong === seen) { backoff = 1500; drop(); } }, 2500); }
  });
  addEventListener('online', () => { if (want && !ok) { clearTimeout(retryT); connect(); } });
  return {
    on, pair, connect, forget, use, send, cmd,
    _pc: () => call && call.peerConnection,
    get cfg() { return cfg; }, get online() { return ok; }, get stream() { return stream; }, get relay() { return mode === 'relay'; },
    start: (screen, q) => send({ t: 'start', screen: screen | 0, q }), stop: () => send({ t: 'stop' }), quality: q => send({ t: 'quality', q })
  };
})();

/* ==========================================================================
   Interface : remplace les fonctions de l'ancienne liaison
   ========================================================================== */
CFG = RL.cfg;
localStorage.removeItem('rubby.rc');
const RC = { mode: localStorage.getItem('rubby.rcmode') || 'touch', screen: 0, screens: [], muted: true, zoom: 1, panX: 0, panY: 0, cx: 0.5, cy: 0.5, streaming: false };
const QLBL = { eco: 'Éco', auto: 'Auto', hd: 'HD', jeu: 'Jeu' };
if (!QLBL[PREF.quality]) PREF.quality = 'auto';

RL.on('state', s => {
  const lbl = { connecting: 'Connexion…', online: 'En ligne', reconnecting: 'Reconnexion…', offline: 'Hors ligne', denied: 'Accès refusé', kicked: 'Coupé depuis le PC', idle: 'Hors ligne', blocked: 'Réseau bloqué' }[s] || s;
  setOnline(s === 'online', { name: (RL.cfg && RL.cfg.name) || 'Mon PC' });
  if (s === 'online') localStorage.setItem('rubby.lastOnline', Date.now());
  const st = document.getElementById('pcstate');
  if (st && s !== 'online') { const lo = +localStorage.getItem('rubby.lastOnline') || 0, m = lo ? Math.round((Date.now() - lo) / 60000) : -1; st.textContent = lbl + ((s === 'offline' || s === 'idle' || s === 'blocked') && lo ? ' · vu ' + (m < 1 ? 'à l’instant' : m < 60 ? 'il y a ' + m + ' min' : m < 1440 ? 'il y a ' + Math.round(m / 60) + ' h' : 'le ' + new Date(lo).toLocaleDateString('fr-FR')) : ''); }
  const pl = document.getElementById('powerLabel'); if (pl) pl.textContent = s === 'online' ? 'PC allumé — touche pour prendre la main' : !RL.cfg ? 'Touche pour relier ton PC' : s === 'connecting' || s === 'reconnecting' ? 'Connexion au PC…' : 'PC éteint — appuie au centre pour l’allumer';
  if (s === 'denied') { toast('Ce téléphone n’est plus autorisé : relie-le à nouveau'); }
  if (s === 'kicked') toast('Prise en main coupée depuis le PC');
  if (s === 'blocked' && !rcOverlay.warned) { rcOverlay.warned = true; toast('Le PC est allumé mais ce réseau bloque la connexion directe. Essaie en Wi-Fi, ou réessaie dans un instant.'); }
  rcOverlay();
  if (s === 'online' && document.getElementById('s-con').classList.contains('on')) rcStart();
});
RL.on('info', m => { RC.screens = m.screens || []; if (m.pcName) { const n = document.getElementById('pcname'); if (n) n.textContent = m.pcName; } drawScreens(); });
const ROUTE = { lan: 'Wi-Fi', net: 'direct', relay: 'relais' };
RL.on('route', r => { RL.routeNow = r; });
RL.on('state', s => { if (s !== 'online') RL.routeNow = null; });
RL.on('ping', ms => { RL.lastPing = ms; const p = document.getElementById('pcping'); if (p) p.textContent = ms + ' ms' + (RL.routeNow ? ' · ' + ROUTE[RL.routeNow] : ''); const l = document.getElementById('rcLat'); if (l) l.textContent = ms + ' ms' + (RC.vstat ? ' · ' + RC.vstat : ''); });
/* débit et images/s de la vidéo reçue (affichés à côté du ping) */
let vPrev = null;
setInterval(async () => {
  const pc = RL._pc(); if (!pc || !RC.streaming) { RC.vstat = ''; vPrev = null; return; }
  try { const st = await pc.getStats(); st.forEach(r => { if (r.type === 'inbound-rtp' && r.kind === 'video') {
    if (vPrev) { const dt = (r.timestamp - vPrev.timestamp) / 1000; const kb = (r.bytesReceived - vPrev.bytesReceived) * 8 / 1000 / dt; RC.vstat = Math.round(r.framesPerSecond || (r.framesDecoded - vPrev.framesDecoded) / dt) + ' i/s · ' + (kb >= 1000 ? (kb / 1000).toFixed(1) + ' Mb/s' : Math.round(kb) + ' kb/s'); }
    vPrev = r; } }); } catch (e) {}
}, 2000);
RL.on('stream', s => { const v = document.getElementById('rcVid'); if (!v) return; v.srcObject = s || null; v.muted = RC.muted; if (s) v.play().catch(() => {}); RC.streaming = !!s; rcOverlay(); })
/* écran tout noir pendant plusieurs secondes : en général l'écran de verrouillage de Windows (protégé, il ne se filme pas) → on explique */
{ let blackN = 0, hintShown = false; const cv = document.createElement('canvas'); cv.width = 32; cv.height = 18; const cx = cv.getContext('2d', { willReadFrequently: true });
  setInterval(() => { const v = document.getElementById('rcVid'); if (!v || !RC.streaming || !RL.online || v.readyState < 2 || document.hidden) { blackN = 0; return; }
    try { cx.drawImage(v, 0, 0, 32, 18); const d = cx.getImageData(0, 0, 32, 18).data; let m = 0; for (let i = 0; i < d.length; i += 4) m = Math.max(m, d[i], d[i + 1], d[i + 2]); blackN = m < 12 ? blackN + 1 : 0; } catch (e) { return; }
    const box = document.getElementById('rcBlack');
    if (blackN >= 4 && !hintShown) { hintShown = true; const b = document.createElement('div'); b.id = 'rcBlack'; b.style.cssText = 'position:absolute;left:12px;right:12px;bottom:12px;z-index:5;padding:12px 14px;border-radius:14px;background:rgba(20,20,28,.92);color:#fff;font-size:13px;line-height:1.45;box-shadow:0 10px 30px #0008';
      b.innerHTML = '<b>Écran tout noir ?</b><br>C’est sûrement l’écran de verrouillage de Windows : il est protégé, ton téléphone ne peut ni le voir ni le toucher. Pour l’éviter : sur le PC, appli <b>Allumage</b> › « Prise en main après une veille » (une fois, devant le PC), ou active la <b>veille Rubby</b>. <button style="margin-left:6px;border:0;border-radius:8px;padding:4px 10px;background:#ffffff22;color:#fff" data-x>OK</button>';
      b.querySelector('[data-x]').onclick = () => b.remove(); const host = document.getElementById('rview'); if (host) host.appendChild(b); }
    if (blackN === 0 && box) { box.remove(); hintShown = false; }
  }, 1500); };
RL.on('error', m => toast('PC : ' + (m.msg || 'erreur')));

function startPoll() { if (RL.cfg) RL.connect(); }
function poll() {}
async function cmd(type, payload) {
  if (!RL.online) { toast('PC hors ligne'); return; }
  if (type === 'power') return RL.cmd({ t: 'power', a: payload }).catch(e => toast(e.message));
  if (type === 'launch') { try { const r = JSON.parse(localStorage.getItem('rubby.recent') || '[]').filter(x => x !== payload); r.unshift(payload); localStorage.setItem('rubby.recent', JSON.stringify(r.slice(0, 8))); } catch (e) {} }
  if (type === 'launch') return RL.cmd({ t: 'launch', id: payload }).then(() => toast('Lancé sur le PC')).catch(e => toast(e.message));
  if (type === 'key') return RL.send({ t: 'k', k: payload });
  if (type === 'type') return RL.send({ t: 'txt', s: payload });
  if (type === 'takeover') { go('con'); return; }
}
function power(a) {
  if (!RL.online) { toast('PC hors ligne'); return; }
  const q = { lock: 'Verrouiller le PC ? Si tu as choisi un code Rubby (appli Allumage), c’est le verrou Rubby : tu pourras toujours reprendre la main d’ici. Sinon, c’est l’écran de Windows, que le téléphone ne peut pas déverrouiller.', sleep: 'Mettre le PC en veille ? Tu pourras le rallumer d’ici avec ⚡ Allumer mon PC (si la veille rallumable ou la veille Rubby est activée dans l’appli Allumage du PC).', restart: 'Redémarrer le PC ? Il revient en ligne tout seul si Rubby démarre avec Windows.', shutdown: 'Éteindre le PC ? Si la veille rallumable est activée, il se met en veille à la place pour que tu puisses le rallumer d’ici. Sinon, il faudra le rallumer sur place.' }[a];
  if (q && !confirm(q)) return;
  RL.cmd({ t: 'power', a }).then(() => { toast({ lock: 'PC verrouillé', sleep: 'Mise en veille…', restart: 'Redémarrage…', shutdown: 'Extinction…' }[a]); if (a === 'shutdown' || a === 'sleep') setTimeout(() => toast('Pour le rallumer : bouton central ⚡'), 2600); }).catch(e => toast(e.message));
}
function togglePower() {
  if (!RL.cfg) { go('setup'); return; }
  if (RL.online) { go('con'); return; }
  toast('Le PC ne répond pas : il est éteint, en veille ou sans Internet. Allume-le sur place (Rubby se reconnecte tout seul).');
  RL.connect();
}
async function pair() {
  const code = ($('#su-code').value || '').replace(/\D/g, ''), name = ($('#su-name').value || '').trim();
  if (!/^\d{6}$/.test(code)) return toast('Tape les 6 chiffres affichés sur le PC');
  if (name) localStorage.setItem('rubby.name', name);
  const b = $('#su-go'); b.disabled = true; b.textContent = 'Connexion au PC…';
  try { const c = await RL.pair(code); CFG = c; pcsAdd(c); drawPcSwitch(); setTimeout(tourOnce, 2500); toast('Relié à ' + (c.name || 'ton PC') + ' !'); history.replaceState(null, '', location.pathname + location.search); home(); RL.connect(); }
  catch (e) { toast(e.message); }
  finally { b.disabled = false; b.textContent = 'Relier'; }
}
function unpair() {
  if (!confirm('Oublier ce PC ? Il faudra le relier à nouveau avec un code.')) return;
  const cur = RL.cfg, rest = pcsGet().filter(p => !cur || p.pcId !== cur.pcId); pcsSave(rest);
  if (rest.length) { RL.use(rest[0]); CFG = rest[0]; toast('PC oublié · bascule sur ' + (rest[0].name || 'ton autre PC')); home(); drawPcSwitch(); return; }
  RL.forget(); CFG = null; setOnline(false); toast('PC oublié'); show('setup');
}

/* ---------- mise à jour de Rubby OS à distance ---------- */
RL.on('info', m => {
  RL.pcVer = m.ver || null; const l = document.getElementById('pcVerLbl'); if (l && m.ver) l.textContent = 'version installée : ' + m.ver;
  if (!m.ver) return;
  fetch('https://raw.githubusercontent.com/Delmaga/Rubby/downloads/update.json?t=' + Date.now()).then(r => r.json()).then(j => {
    const n = v => String(v).split('.').map(x => parseInt(x) || 0), a = n(j.version), b = n(m.ver);
    const newer = a[0] > b[0] || (a[0] === b[0] && (a[1] > b[1] || (a[1] === b[1] && a[2] > b[2])));
    if (newer && l) l.innerHTML = 'version installée : ' + esc(m.ver) + ' · <b style="color:var(--acc)">' + esc(j.version) + ' disponible</b>';
  }).catch(() => {});
});
async function pcUpdate() {
  if (!RL.online) return toast('PC hors ligne');
  const o = sheet(`<b>Rubby OS sur le PC</b><p class="sub" id="upMsg" style="margin:0">Recherche d’une mise à jour…</p><div id="upBtns"></div><button class="btn ghost" data-a="x">Fermer</button>`, async (a, o) => {
    if (a === 'x') { o.remove(); return; }
    if (a === 'install') { try { await RL.cmd({ t: 'pcupd', a: 'install' }); } catch (e) {} o.querySelector('#upMsg').textContent = 'Installation en cours : Rubby redémarre sur le PC, le téléphone se reconnecte tout seul dans une minute environ.'; o.querySelector('#upBtns').innerHTML = ''; }
  });
  const msg = t => { const e = o.querySelector('#upMsg'); if (e) e.innerHTML = t; };
  let st = null; try { st = await RL.cmd({ t: 'pcupd', a: 'check' }); } catch (e) {}
  if (!st) return msg('Cette fonction demande Rubby OS 1.3.4 ou plus récent sur le PC.');
  for (let i = 0; i < 60 && o.isConnected && st && st.state === 'checking'; i++) { msg('Téléchargement de la mise à jour sur le PC… (version installée : ' + esc(st.current) + ')'); await new Promise(r => setTimeout(r, 3000)); try { st = await RL.cmd({ t: 'pcupd', a: 'state' }); } catch (e) {} }
  if (!o.isConnected || !st) return;
  if (st.state === 'dev') return msg('Version de développement : pas de mise à jour automatique.');
  if (st.state === 'ready') { msg('La version <b>' + esc(st.version) + '</b> est prête (installée : ' + esc(st.current) + '). L’installation ferme et relance Rubby sur le PC pendant environ une minute.'); o.querySelector('#upBtns').innerHTML = '<button class="btn acc" data-a="install">Installer maintenant</button>'; return; }
  if (st.state === 'error') return msg('Vérification impossible : ' + esc(st.err || 'erreur inconnue'));
  msg('Rubby OS est à jour sur le PC (version ' + esc(st.current) + ').');
}

/* ---------- notifications quand l'app est fermée (Web Push envoyé par le PC) ---------- */
const PUSH_KEY = 'rubby.push';
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
function pushInfo() { try { return JSON.parse(localStorage.getItem(PUSH_KEY) || 'null'); } catch (e) { return null; } }
function pushSupport() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    if (/iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone) return 'Sur iPhone : ajoute d’abord Rubby à l’écran d’accueil (Partager › Sur l’écran d’accueil), puis ouvre-la depuis l’icône.';
    return 'Ce téléphone ne permet pas les notifications web (iPhone : iOS 16.4 minimum, depuis l’icône de l’écran d’accueil).';
  }
  return null;
}
async function pushSync() {
  const p = pushInfo(); if (!p || !RL.online) return;
  try {
    const reg = await navigator.serviceWorker.ready; let sub = await reg.pushManager.getSubscription();
    if (!sub && Notification.permission === 'granted') sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: unb64u(p.pub) });
    if (!sub) return;
    await RL.cmd({ t: 'pushsub', sub: sub.toJSON(), vapid: { pub: p.pub, priv: p.priv } });
  } catch (e) {}
}
async function pushEnable() {
  const why = pushSupport(); if (why) return toast(why);
  if (!RL.online) return toast('Connecte d’abord ton PC (il enverra les notifications)');
  const perm = await Notification.requestPermission(); if (perm !== 'granted') return toast('Notifications refusées : autorise-les dans Réglages › Notifications › Rubby');
  try {
    let p = pushInfo();
    if (!p) {
      const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
      p = { pub: b64u(await crypto.subtle.exportKey('raw', k.publicKey)), priv: (await crypto.subtle.exportKey('jwk', k.privateKey)).d };
    }
    const reg = await navigator.serviceWorker.ready; let sub = await reg.pushManager.getSubscription();
    if (sub && sub.options && sub.options.applicationServerKey && b64u(sub.options.applicationServerKey) !== p.pub) { await sub.unsubscribe(); sub = null; }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: unb64u(p.pub) });
    localStorage.setItem(PUSH_KEY, JSON.stringify(p));
    const ok = await RL.cmd({ t: 'pushsub', sub: sub.toJSON(), vapid: { pub: p.pub, priv: p.priv } });
    if (!ok) return toast('Mets à jour Rubby OS sur le PC (1.3.7) pour les notifications app fermée');
    const t = await RL.cmd({ t: 'pushtest' }).catch(() => false);
    toast(t ? 'Activé ! Une notification de test arrive' : 'Activé, mais le test n’est pas passé : réessaie dans un instant');
    drawSet();
  } catch (e) { toast('Activation impossible : ' + (e.message || e)); }
}
async function pushDisable() {
  localStorage.removeItem(PUSH_KEY);
  try { const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } catch (e) {}
  for (const c of pcsGet()) { if (RL.cfg && c.pcId === RL.cfg.pcId) await RL.cmd({ t: 'pushsub', sub: null }).catch(() => {}); }
  toast('Notifications app fermée coupées'); drawSet();
}
RL.on('state', s => { if (s === 'online') setTimeout(pushSync, 2000); });
/* app en arrière-plan : le PC passe aux notifications push */
document.addEventListener('visibilitychange', () => { if (RL.online) RL.cmd({ t: 'away', v: document.hidden }).catch(() => {}); });
/* ouverture depuis une notification */
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.t === 'open') go(e.data.to === 'mail' ? 'mail' : 'notif'); });
setTimeout(() => { const o = new URLSearchParams(location.search).get('open'); if (o === 'mail' || o === 'notif') go(o); }, 1500);

/* ---------- assistance du staff : lien « #join=… » ouvert depuis Rubby Staff ---------- */
(function () {
  const m = location.hash.match(/join=([^&]+)/); if (!m) return;
  let j = null; try { j = JSON.parse(decodeURIComponent(escape(atob(decodeURIComponent(m[1]))))); } catch (e) {}
  history.replaceState(null, '', location.pathname + location.search);
  if (!j || !/^rubbyos-[0-9a-f]{24}$/.test(j.pcId || '') || !j.token || (j.exp && j.exp < Date.now())) { setTimeout(() => toast('Lien d’assistance invalide ou expiré'), 1500); return; }
  const c = { pcId: j.pcId, token: j.token, name: j.name || 'Assistance', device: 'link', at: Date.now(), exp: j.exp || Date.now() + 2 * 3600e3, assist: true };
  pcsAdd(c); setTimeout(() => { RL.use(c); CFG = c; try { home(); } catch (e) {} const n = document.getElementById('pcname'); if (n) n.textContent = c.name; toast('Connexion d’assistance à ' + c.name + '…'); drawPcSwitch(); }, 1200);
})();
/* les accès d'assistance expirés disparaissent */
setTimeout(() => { const l = pcsGet(), k = l.filter(p => !p.exp || p.exp > Date.now()); if (k.length !== l.length) pcsSave(k); }, 2000);

/* ---------- petit tour après le premier appairage ---------- */
function tourOnce() {
  if (localStorage.getItem('rubby.tour')) return; localStorage.setItem('rubby.tour', '1');
  sheet(`<b>Ton PC est relié 🎉</b><div class="card tour" style="margin:0;font-size:13.5px;line-height:1.55">
    <div>🖥 <b>Connexion</b> : l’écran du PC en direct, souris, clavier, manette.</div>
    <div>🔊 <b>Son</b> : volume général et par appli, télécommande vidéo.</div>
    <div>📁 <b>Fichiers</b> : chercher, récupérer, envoyer des photos au PC.</div>
    <div>📸 ⏲ 🗔 📊 sur l’accueil : capture, éteindre plus tard, fenêtres, tâches.</div>
    <div>★ dans <b>Lancer</b> : épingle tes jeux sur l’accueil.</div>
    <div>🩺 <b>Paramètres › Diagnostic</b> si un jour ça ne se connecte pas.</div></div>
    <button class="btn acc" data-a="x">C’est parti</button>`, (a, o) => o.remove());
}

/* ---------- plusieurs PC reliés ---------- */
function pcsGet() { try { return JSON.parse(localStorage.getItem('rubby.pcs') || '[]'); } catch (e) { return []; } }
function pcsSave(l) { localStorage.setItem('rubby.pcs', JSON.stringify(l)); }
function pcsAdd(c) { if (!c || !c.pcId) return; const l = pcsGet().filter(p => p.pcId !== c.pcId); l.unshift(c); pcsSave(l.slice(0, 8)); }
if (RL.cfg && !pcsGet().some(p => p.pcId === RL.cfg.pcId)) pcsAdd(RL.cfg);
RL.on('info', m => { const c = RL.cfg; if (!c || !m.pcName) return; const l = pcsGet(); const x = l.find(p => p.pcId === c.pcId); if (x && !x.custom && x.name !== m.pcName) { x.name = m.pcName; pcsSave(l); } if (x && x.custom) { const n = document.getElementById('pcname'); if (n) n.textContent = x.name; } });
function drawPcSwitch() { const b = document.getElementById('pcbar'); if (b) b.classList.toggle('multi', pcsGet().length > 1); }
function pcSwitch() {
  const l = pcsGet(), cur = RL.cfg && RL.cfg.pcId;
  sheet(`<b>Mes PC</b><div class="card list" style="margin:0">${l.map(p => `<div class="it" data-a="u:${esc(p.pcId)}"><div class="ic">${p.pcId === cur ? '✅' : '🖥️'}</div><div><b>${esc(p.name || 'PC')}</b><small>${p.pcId === cur ? (RL.online ? 'connecté' : 'sélectionné · hors ligne') : 'touche pour basculer'}</small></div><button class="btn sm ghost" data-a="r:${esc(p.pcId)}" style="margin-left:auto;flex:none">✏️</button></div>`).join('')}</div>
    <button class="btn" data-a="add">＋ Relier un autre PC</button><button class="btn ghost" data-a="x">Fermer</button>`, (a, o) => {
    if (a.startsWith('r:')) { const id = a.slice(2), l2 = pcsGet(), x = l2.find(p => p.pcId === id); if (!x) return; const n = prompt('Nom de ce PC sur ton téléphone :', x.name || ''); if (n == null) return; x.name = n.trim() || x.name; x.custom = !!n.trim(); pcsSave(l2); if (id === cur) { const e = document.getElementById('pcname'); if (e) e.textContent = x.name; } o.remove(); pcSwitch(); return; }
    o.remove(); if (a === 'add') return go('setup');
    if (a.startsWith('u:')) { const id = a.slice(2); if (id === cur) return; const c = pcsGet().find(p => p.pcId === id); if (!c) return; RC.screens = []; RL.use(c); CFG = c; const n = document.getElementById('pcname'); if (n) n.textContent = c.name || 'Mon PC'; toast('Connexion à ' + (c.name || 'ton PC') + '…'); }
  });
}
setTimeout(() => { const bar = document.querySelector('.pcbar'); if (!bar) return; bar.id = 'pcbar'; bar.addEventListener('click', () => { if (pcsGet().length > 1) pcSwitch(); }); drawPcSwitch(); }, 0);

/* ---------- applis et jeux du PC ---------- */
const ICONS = {};
async function loadApps() {
  const el = $('#appList');
  if (!RL.online) { el.innerHTML = '<p class="sub" style="margin:0">PC hors ligne — tes jeux et applis apparaîtront ici.</p>'; return; }
  if (!window.APPS) el.innerHTML = '<p class="sub" style="margin:0">Chargement de tes jeux et applis…</p>';
  try { window.APPS = await RL.cmd({ t: 'apps' }); drawApps(); } catch (e) { el.innerHTML = `<p class="sub" style="margin:0">${esc(e.message)}</p>`; }
}
function drawApps() {
  const el = $('#appList'); if (!window.APPS) return;
  const q = ($('#appq') && $('#appq').value || '').toLowerCase();
  let l = window.APPS.filter(a => !q || a.name.toLowerCase().includes(q));
  if (!q) { let rec = []; try { rec = JSON.parse(localStorage.getItem('rubby.recent') || '[]'); } catch (e) {} const rank = id => { const i = rec.indexOf(id); return i < 0 ? 99 : i; }; l = l.slice().sort((a, b) => rank(a.id) - rank(b.id)); }
  l = l.slice(0, 80);
  const fv = favGet();
  el.innerHTML = l.length ? l.map(a => `<div class="it" data-app="${esc(a.id)}"><div class="ic">${ICONS[a.id] ? `<img src="${ICONS[a.id]}" alt="">` : (a.kind === 'game' ? '🎮' : '▶️')}</div><div style="flex:1;min-width:0"><b>${esc(a.name)}</b><small>${a.kind === 'game' ? 'Jeu' : 'Appli'}${a.src ? ' · ' + esc(a.src) : ''}</small></div><button class="star${fv.some(f => f.id === a.id) ? ' on' : ''}" data-fav="${esc(a.id)}" aria-label="Favori">★</button></div>`).join('') : '<p class="sub" style="margin:0">Rien trouvé.</p>';
  el.querySelectorAll('[data-app]').forEach(it => it.onclick = () => { cmd('launch', it.dataset.app); });
  el.querySelectorAll('[data-fav]').forEach(b => b.onclick = e => { e.stopPropagation(); const a = window.APPS.find(x => x.id === b.dataset.fav); if (a) b.classList.toggle('on', favToggle(a)); });
  (async () => { for (const a of l) { if (ICONS[a.id] !== undefined || !RL.online) continue; ICONS[a.id] = null; try { const d = await RL.cmd({ t: 'icon', id: a.id }); if (d) { ICONS[a.id] = d; const i = el.querySelector(`[data-app="${CSS.escape(a.id)}"] .ic`); if (i) i.innerHTML = `<img src="${d}" alt="">`; } } catch (e) { break; } } })();
}

/* ---------- favoris sur l'accueil ---------- */
function favGet() { try { return JSON.parse(localStorage.getItem('rubby.favs') || '[]'); } catch (e) { return []; } }
function favToggle(a) {
  let f = favGet(); const on = !f.some(x => x.id === a.id);
  f = on ? [...f, { id: a.id, name: a.name, kind: a.kind }].slice(-12) : f.filter(x => x.id !== a.id);
  localStorage.setItem('rubby.favs', JSON.stringify(f)); drawFavs(); toast(on ? 'Ajouté à l’accueil' : 'Retiré de l’accueil'); return on;
}
function drawFavs() {
  const el = document.getElementById('favs'); if (!el) return; const f = favGet();
  if (!f.length) { el.innerHTML = ''; return; }
  el.innerHTML = `<div class="fh">Favoris</div><div class="fl">${f.map(a => `<button class="fv" data-id="${esc(a.id)}"><i>${ICONS[a.id] ? `<img src="${ICONS[a.id]}" alt="">` : (a.kind === 'game' ? '🎮' : '▶️')}</i><span>${esc(a.name)}</span></button>`).join('')}</div>`;
  el.querySelectorAll('.fv').forEach(b => {
    let t; b.onpointerdown = () => { t = setTimeout(() => { t = null; if (confirm('Retirer « ' + b.querySelector('span').textContent + ' » des favoris ?')) favToggle({ id: b.dataset.id }); }, 650); };
    b.onpointerup = b.onpointerleave = () => { if (t) clearTimeout(t); };
    b.onclick = () => { if (t === null) return; if (!RL.online) return toast('PC hors ligne'); cmd('launch', b.dataset.id); };
  });
  if (RL.online) (async () => { for (const a of f) { if (ICONS[a.id] !== undefined) continue; ICONS[a.id] = null; try { const d = await RL.cmd({ t: 'icon', id: a.id }); if (d) { ICONS[a.id] = d; const i = el.querySelector(`[data-id="${CSS.escape(a.id)}"] i`); if (i) i.innerHTML = `<img src="${d}" alt="">`; } } catch (e) { break; } } })();
}
setTimeout(drawFavs, 0);
RL.on && RL.on('state', s => { if (s === 'online') setTimeout(drawFavs, 300); });

/* ---------- écran à distance ---------- */
const _go = go;
go = function (id) { if (id !== 'con') rcStop(); _go(id); if (id === 'con') rcStart(); };
const _home = home;
home = function () { rcStop(); _home(); };
function rcStart() { if (!RL.online) { rcOverlay(); return; } const cell = navigator.connection && navigator.connection.type === 'cellular'; const q = PREF.quality === 'auto' && (RL.routeNow === 'relay' || cell) ? 'eco' : PREF.quality; if (q !== PREF.quality) toast('4G ou relais : image en mode Éco pour économiser tes données'); RL.start(RC.screen, q); /* réveille l'écran du PC s'il s'était éteint */ RL.send({ t: 'r', dx: 1, dy: 0 }); setTimeout(() => RL.send({ t: 'r', dx: -1, dy: 0 }), 120); rcOverlay('Ouverture de l’écran du PC…'); }
function rcStop() { if (RC.streaming || RL.stream) RL.stop(); }
function rcOverlay(msg) {
  const o = document.getElementById('rcOff'); if (!o) return;
  if (RL.online && RC.streaming) { o.hidden = true; return; }
  o.hidden = false;
  o.innerHTML = !RL.cfg ? '<b>PC non relié</b><span>Relie ton PC avec le code affiché dans Rubby</span>'
    : RL.online ? `<b>${msg || 'Connexion à l’écran…'}</b><span>Ça prend quelques secondes</span>`
      : '<b>PC hors ligne</b><span>Allume le PC : Rubby se reconnecte tout seul</span>';
}
function drawScreens() { const b = document.getElementById('rcScr'); if (b) b.hidden = (RC.screens || []).length < 2; }
function rcScreen() { const n = (RC.screens || []).length || 1; RC.screen = (RC.screen + 1) % n; toast('Écran ' + (RC.screen + 1) + ' / ' + n); rcStart(); }
function rcSound() { RC.muted = !RC.muted; const v = $('#rcVid'); if (v) { v.muted = RC.muted; v.play().catch(() => {}); } $('#rcSnd').textContent = RC.muted ? '🔇 Son' : '🔊 Son'; }
function rcQuality(q) { PREF.quality = q; savePref(); RL.quality(q); document.querySelectorAll('#rcQ button').forEach(b => b.classList.toggle('on', b.dataset.q === q)); if (q === 'jeu' || q === 'hd') rcStart(); }
function rcSetMode(m) { RC.mode = m; localStorage.setItem('rubby.rcmode', m); document.querySelectorAll('#rcMode button').forEach(b => b.classList.toggle('on', b.dataset.m === m)); $('#rcHelp').textContent = { touch: 'Tape = clic à l’endroit touché · appui long = clic droit · glisse = sélectionner/déplacer · 2 doigts = défiler · pincer = zoomer.', pad: 'Comme un pavé tactile : glisse pour bouger la flèche · tape = clic · 2 doigts tape = clic droit · 2 doigts glisse = défiler · double-tape-glisse = déplacer.', game: 'Mode jeu : le doigt bouge la souris comme une vraie souris (caméra des jeux) · tape = tir/clic · 2 doigts = clic droit.' }[m]; const c = $('#rcCur'); if (c) c.style.display = m === 'pad' ? 'block' : 'none'; rcDrawCursor(); }
function rcFull() {
  const s = $('#s-con'), on = !s.classList.contains('full'); s.classList.toggle('full', on);
  try { if (on) { (document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {})); screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {}); } else { document.fullscreenElement && document.exitFullscreen(); } } catch (e) {}
  rcResetZoom();
}
function rcKbd() { const k = $('#rkbd'); k.value = ''; k.focus(); }
function rcKey(spec) {
  if (!RL.online) return toast('PC hors ligne');
  const parts = spec.split('+');
  if (parts.length > 1) RL.send({ t: 'combo', keys: parts }); else RL.send({ t: 'k', k: spec });
  navigator.vibrate && PREF.vibrate && navigator.vibrate(8);
}
async function rcClip() { const t = prompt('Texte à coller dans le presse-papiers du PC :'); if (t) { RL.send({ t: 'clip', s: t }); toast('Copié sur le PC — fais Ctrl+V'); } }

/* repère : zone réellement occupée par l'image du PC dans la vidéo */
function vbox() {
  const v = $('#rcVid'), r = v.getBoundingClientRect(), vw = v.videoWidth || 16, vh = v.videoHeight || 9;
  const k = Math.min(r.width / vw, r.height / vh), w = vw * k, h = vh * k;
  return { l: r.left + (r.width - w) / 2, t: r.top + (r.height - h) / 2, w, h };
}
function norm(x, y) { const b = vbox(); return { x: +Math.min(1, Math.max(0, (x - b.l) / b.w)).toFixed(4), y: +Math.min(1, Math.max(0, (y - b.t) / b.h)).toFixed(4) }; }
function rcApplyZoom() { const v = $('#rcVid'); v.style.transform = `translate(${RC.panX}px,${RC.panY}px) scale(${RC.zoom})`; rcDrawCursor(); }
function rcResetZoom() { RC.zoom = 1; RC.panX = RC.panY = 0; rcApplyZoom(); }
function rcDrawCursor() { const c = $('#rcCur'); if (!c || RC.mode !== 'pad') return; const b = vbox(), vr = $('#rview').getBoundingClientRect(); c.style.left = (b.l - vr.left + RC.cx * b.w) + 'px'; c.style.top = (b.t - vr.top + RC.cy * b.h) + 'px'; }

function initRemote() {
  const v = $('#rview'); if (!v || v.dataset.ok) return; v.dataset.ok = 1;
  const P = new Map(); let g = null, lastTap = 0, raf = 0, pendMove = null;
  const flushMove = () => { raf = 0; if (pendMove) { RL.send(pendMove); pendMove = null; } };
  const queueMove = m => { if (m.t === 'r' && pendMove && pendMove.t === 'r') { pendMove.dx += m.dx; pendMove.dy += m.dy; } else pendMove = m; if (!raf) raf = requestAnimationFrame(flushMove); };
  const vib = ms => { if (PREF.vibrate && navigator.vibrate) navigator.vibrate(ms); };
  const two = () => { const [a, b] = [...P.values()]; return { cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) }; };
  v.addEventListener('pointerdown', e => {
    if (!RL.online) return; e.preventDefault(); try { v.setPointerCapture(e.pointerId); } catch (x) {}
    P.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY });
    if (P.size === 1) {
      const now = Date.now(), dbl = now - lastTap < 320;
      g = { kind: 'one', t0: now, moved: false, drag: false, dblDrag: RC.mode === 'pad' && dbl, sx: e.clientX, sy: e.clientY, lx: e.clientX, ly: e.clientY, long: null };
      if (RC.mode === 'touch') g.long = setTimeout(() => { if (g && !g.moved) { const p = norm(e.clientX, e.clientY); RL.send({ t: 'c', b: 1, x: p.x, y: p.y }); rcRipple(e); vib(18); g.done = true; } }, 550);
      if (g.dblDrag) { RL.send({ t: 'b', b: 0, d: 1 }); g.drag = true; }
    } else if (P.size === 2 && g) {
      clearTimeout(g.long); const t = two();
      g = { kind: 'two', t0: Date.now(), moved: false, d0: t.d, z0: RC.zoom, cx: t.cx, cy: t.cy, px0: RC.panX, py0: RC.panY, pinch: false, acc: 0 };
    }
  });
  v.addEventListener('pointermove', e => {
    const p = P.get(e.pointerId); if (!p || !g) return; e.preventDefault();
    p.x = e.clientX; p.y = e.clientY;
    if (g.kind === 'one') {
      const dx = e.clientX - g.lx, dy = e.clientY - g.ly; g.lx = e.clientX; g.ly = e.clientY;
      if (!g.moved && Math.abs(e.clientX - g.sx) + Math.abs(e.clientY - g.sy) > 8) { g.moved = true; clearTimeout(g.long); }
      if (!g.moved) return;
      if (RC.mode === 'touch') {
        const n = norm(e.clientX, e.clientY);
        if (!g.drag) { const s0 = norm(g.sx, g.sy); RL.send({ t: 'm', x: s0.x, y: s0.y }); RL.send({ t: 'b', b: 0, d: 1 }); g.drag = true; }
        queueMove({ t: 'm', x: n.x, y: n.y }); rcCursorAt(e);
      } else if (RC.mode === 'pad') {
        const b = vbox(), sp = 1.6 * (PREF.padSpeed || 1) / RC.zoom;
        RC.cx = Math.min(1, Math.max(0, RC.cx + dx / b.w * sp)); RC.cy = Math.min(1, Math.max(0, RC.cy + dy / b.h * sp));
        queueMove({ t: 'm', x: +RC.cx.toFixed(4), y: +RC.cy.toFixed(4) }); rcDrawCursor();
      } else { const k = 2.2 * (PREF.gameSpeed || 1); queueMove({ t: 'r', dx: Math.round(dx * k), dy: Math.round(dy * k * (PREF.invertY ? -1 : 1)) }); }
    } else if (g.kind === 'two' && P.size >= 2) {
      const t = two(), dd = t.d - g.d0;
      if (!g.pinch && Math.abs(dd) > 28) g.pinch = true;
      if (g.pinch) { RC.zoom = Math.min(4, Math.max(1, g.z0 * t.d / g.d0)); RC.panX = g.px0 + (t.cx - g.cx); RC.panY = g.py0 + (t.cy - g.cy); if (RC.zoom === 1) { RC.panX = RC.panY = 0; } rcApplyZoom(); g.moved = true; return; }
      const dy = t.cy - g.cy, dx = t.cx - g.cx; if (Math.abs(dy) + Math.abs(dx) > 4) g.moved = true;
      g.acc += dy; const steps = Math.trunc(g.acc / 14); if (steps) { RL.send({ t: 'w', dy: -steps * 120 }); g.acc -= steps * 14; }
      g.cx = t.cx; g.cy = t.cy;
    }
  });
  const up = e => {
    const had = P.delete(e.pointerId); if (!had || !g) return;
    if (g.kind === 'one' && P.size === 0) {
      clearTimeout(g.long);
      if (g.drag) { if (RC.mode === 'touch' && pendMove) flushMove(); RL.send({ t: 'b', b: 0, d: 0 }); }
      else if (!g.moved && !g.done && Date.now() - g.t0 < 400) {
        if (RC.mode === 'touch') { const n = norm(e.clientX, e.clientY); RL.send({ t: 'c', b: 0, x: n.x, y: n.y }); rcCursorAt(e); }
        else RL.send({ t: 'c', b: 0 });
        rcRipple(e); vib(6); lastTap = Date.now();
      }
      g = null;
    } else if (g.kind === 'two' && P.size < 2) {
      if (!g.moved && Date.now() - g.t0 < 350) { if (RC.mode === 'touch') { const n = norm(g.cx, g.cy); RL.send({ t: 'c', b: 1, x: n.x, y: n.y }); } else RL.send({ t: 'c', b: 1 }); vib(14); }
      g = P.size ? { kind: 'idle' } : null;
    }
    if (!P.size) g = null;
  };
  v.addEventListener('pointerup', up); v.addEventListener('pointercancel', up);
  v.addEventListener('wheel', e => { e.preventDefault(); RL.send({ t: 'w', dy: Math.round(e.deltaY) }); }, { passive: false });
  v.addEventListener('dblclick', e => { e.preventDefault(); });
  v.addEventListener('contextmenu', e => e.preventDefault());
  const k = $('#rkbd');
  k.addEventListener('input', e => { const s = e.target.value; if (s) { RL.send({ t: 'txt', s }); e.target.value = ''; } });
  k.addEventListener('keydown', e => { if (['Enter', 'Backspace', 'Tab', 'Escape', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Delete'].includes(e.key)) { RL.send({ t: 'k', k: e.key }); e.preventDefault(); } });
  document.querySelectorAll('#rcMode button').forEach(b => b.onclick = () => rcSetMode(b.dataset.m));
  document.querySelectorAll('#rcQ button').forEach(b => b.onclick = () => rcQuality(b.dataset.q));
  document.querySelectorAll('[data-key]').forEach(b => b.onclick = () => rcKey(b.dataset.key));
  rcSetMode(RC.mode); rcQuality(PREF.quality);
  window.addEventListener('resize', () => rcDrawCursor());
}
function rcCursorAt(e) { const c = $('#rcCur'), vr = $('#rview').getBoundingClientRect(); if (!c || RC.mode === 'pad') return; c.style.display = 'block'; c.style.left = (e.clientX - vr.left) + 'px'; c.style.top = (e.clientY - vr.top) + 'px'; clearTimeout(rcCursorAt.t); rcCursorAt.t = setTimeout(() => { if (RC.mode !== 'pad') c.style.display = 'none'; }, 900); }

/* iPhone dans Safari : conseiller l'écran d'accueil */
setTimeout(() => { const t = document.getElementById('a2hs'); if (t && /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone && !matchMedia('(display-mode: standalone)').matches) t.hidden = false; }, 0);

/* lien direct depuis le QR du PC : …/#code=123456 */
(function () { const m = location.hash.match(/code=(\d{6})/); if (m) { const run = () => { show('setup'); const i = $('#su-code'); if (i) i.value = m[1];
      /* iPhone : Safari et l'app de l'écran d'accueil ne partagent pas leurs données. Si on arrive par le QR dans Safari, on conseille l'app. */
      if (/iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone) sheet(`<b>Tu as l’app Rubby sur ton écran d’accueil ?</b><p class="sub" style="margin:0">Ouvre-la et tape ce code : <b style="font-size:22px;letter-spacing:.12em">${m[1].replace(/(\d{3})(\d{3})/, '$1 $2')}</b><br>Safari et l’app ne partagent pas la liaison : relier ici ne relierait que Safari.</p><button class="btn acc" data-a="x">J’ai compris</button><button class="btn ghost" data-a="here">Relier dans Safari quand même</button>`, (a, o) => { o.remove(); if (a === 'here') pair(); });
    }; if (document.readyState === 'complete') setTimeout(run, 2800); else addEventListener('load', () => setTimeout(run, 2800)); } })();

/* réglages : qualité de l'image (nouvelles valeurs) */
const _drawSet = drawSet;
drawSet = function () {
  _drawSet();
  $('#rSet').innerHTML = `<div class="set"><div class="m"><b>Qualité de l'image</b><small>Éco = moins de données (4G) · HD = plus net · Jeu = 60 images/s</small></div></div>
    <div class="seg" style="margin-top:8px">${Object.entries(QLBL).map(([k, l]) => `<button class="${PREF.quality === k ? 'on' : ''}" onclick="PREF.quality='${k}';savePref();RL.quality('${k}');drawSet()">${l}</button>`).join('')}</div>`;
  const spd = (k, l, d) => `<div class="vrow"><span class="vn">${l}</span><input type="range" min="40" max="300" step="10" value="${Math.round((PREF[k] || 1) * 100)}" oninput="PREF.${k}=this.value/100;this.nextElementSibling.textContent=this.value+' %'" onchange="savePref()"><span class="vp" style="width:48px">${Math.round((PREF[k] || 1) * 100)} %</span></div>`;
  { const ns = document.getElementById('nSet'); if (ns) { const on = !!pushInfo() && 'Notification' in window && Notification.permission === 'granted';
    ns.insertAdjacentHTML('afterbegin', `<div class="set"><div class="m"><b>Quand Rubby est fermée</b><small>${on ? 'Activé : Discord, mails, messages, tickets arrivent comme des notifications du téléphone' : 'Reçois les notifications du PC même app fermée'}</small></div><button class="btn sm ${on ? 'ghost' : 'acc'}" style="width:auto" onclick="${on ? 'pushDisable()' : 'pushEnable()'}">${on ? 'Couper' : 'Activer'}</button></div>`); } }
  $('#rSet').innerHTML += `<div class="set" style="margin-top:14px"><div class="m"><b>Vitesse de la souris</b><small>Mode Souris (pavé tactile) et mode Jeu (caméra)</small></div></div>${spd('padSpeed', 'Souris')}${spd('gameSpeed', 'Jeu')}
    <label class="vrow" style="cursor:pointer"><span class="vn" style="flex:1">Ouvrir Connexion directement en plein écran</span><input type="checkbox" ${PREF.immersive !== false ? 'checked' : ''} onchange="PREF.immersive=this.checked;savePref()"></label>
    <label class="vrow" style="cursor:pointer"><span class="vn" style="flex:1">Inverser haut/bas en mode Jeu</span><input type="checkbox" ${PREF.invertY ? 'checked' : ''} onchange="PREF.invertY=this.checked;savePref()"></label>`;
  $('#rSet').innerHTML += `<div class="set" style="margin-top:14px"><div class="m"><b>Mes raccourcis</b><small>Ajoutés à la barre de touches de l’écran à distance (ex. couper le micro Discord : Ctrl+Maj+M)</small></div></div>
    <div id="ckList">${ckGet().map((c, i) => `<div class="vrow"><span class="vn" style="flex:1">${esc(c.label)}</span><small class="sub" style="margin:0">${esc(ckShow(c.spec))}</small><button class="vm" onclick="ckDel(${i})">✕</button></div>`).join('')}</div>
    <button class="btn sm" style="margin-top:8px" onclick="ckAdd()">＋ Ajouter un raccourci</button>`;
  $('#pcSt2').textContent = RL.cfg ? (RL.online ? 'En ligne · ' + (RL.cfg.name || 'Mon PC') : 'Relié (hors ligne) · ' + (RL.cfg.name || 'Mon PC')) : 'Non relié';
};

/* ---------- raccourcis clavier perso ---------- */
const CK_FR = { ctrl: 'Control', control: 'Control', maj: 'Shift', shift: 'Shift', alt: 'Alt', win: 'Win', windows: 'Win', cmd: 'Win', entree: 'Enter', entrer: 'Enter', enter: 'Enter', echap: 'Escape', esc: 'Escape', escape: 'Escape', suppr: 'Delete', del: 'Delete', delete: 'Delete', retour: 'Backspace', backspace: 'Backspace', tab: 'Tab', espace: 'Space', space: 'Space', haut: 'ArrowUp', bas: 'ArrowDown', gauche: 'ArrowLeft', droite: 'ArrowRight', debut: 'Home', fin: 'End', pageup: 'PageUp', pagedown: 'PageDown', impr: 'PrintScreen', imprecran: 'PrintScreen' };
const CK_SHOW = { Control: 'Ctrl', Shift: 'Maj', Escape: 'Échap', Delete: 'Suppr', Space: 'Espace', Enter: 'Entrée', Backspace: '⌫', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', PrintScreen: 'Impr' };
function ckParse(txt) {
  const parts = String(txt).split(/\s*\+\s*/).filter(Boolean).map(p => { const n = p.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\s.]/g, '');
    if (CK_FR[n]) return CK_FR[n]; if (/^f([1-9]|1[0-2])$/.test(n)) return n.toUpperCase(); if (/^[a-z0-9]$/.test(n)) return n; return null; });
  return parts.length && parts.length <= 4 && !parts.includes(null) ? parts.join('+') : null;
}
const ckShow = spec => spec.split('+').map(k => CK_SHOW[k] || (k.length === 1 ? k.toUpperCase() : k)).join(' + ');
function ckGet() { try { return JSON.parse(localStorage.getItem('rubby.keys') || '[]'); } catch (e) { return []; } }
function ckSave(l) { localStorage.setItem('rubby.keys', JSON.stringify(l)); ckBar(); drawSet(); }
function ckAdd() {
  sheet(`<b>Nouveau raccourci</b><input class="inp" id="ckL" placeholder="Nom du bouton (ex. Micro Discord)" maxlength="18"><input class="inp" id="ckS" placeholder="Touches (ex. Ctrl+Maj+M, Alt+F4, F9)" autocapitalize="off"><small class="sub" style="margin:0">Touches possibles : Ctrl, Maj, Alt, Win, lettres, chiffres, F1…F12, Entrée, Échap, Espace, Tab, Suppr, flèches (Haut, Bas, Gauche, Droite).</small><button class="btn acc" data-a="ok">Ajouter</button><button class="btn ghost" data-a="x">Annuler</button>`, (a, o) => {
    if (a === 'x') return o.remove();
    const spec = ckParse(o.querySelector('#ckS').value), label = o.querySelector('#ckL').value.trim() || (spec && ckShow(spec));
    if (!spec) return toast('Touches non reconnues : écris par ex. Ctrl+Maj+M');
    ckSave([...ckGet(), { label, spec }].slice(-12)); o.remove(); toast('Raccourci ajouté');
  });
}
function ckDel(i) { const l = ckGet(); l.splice(i, 1); ckSave(l); }
function ckBar() {
  const bar = document.querySelector('.rc-keys'); if (!bar) return;
  bar.querySelectorAll('.ck').forEach(b => b.remove());
  ckGet().forEach(c => { const b = document.createElement('button'); b.className = 'ck'; b.textContent = '★ ' + c.label; b.onclick = () => rcKey(c.spec); bar.prepend(b); });
}
setTimeout(ckBar, 0);

const OLDPC = '<p class="sub" style="margin:0">Cette fonction demande la dernière version de Rubby OS sur le PC (elle s’installe toute seule, ou via delmaga.github.io/Rubby/pc.html).</p>';
/* ---------- Son : musique en cours sur le PC ---------- */
async function drawSon() {
  drawVol();
  const el = $('#sonNow'); if (!el) return;
  if (!RL.online) { el.innerHTML = '<p class="sub" style="margin:0">PC hors ligne.</p>'; return; }
  let m = null; try { m = await RL.cmd({ t: 'musicState' }); } catch (e) {}
  if (!m || typeof m !== 'object' || !m.title) m = null;
  el.innerHTML = `<div style="display:flex;gap:12px;align-items:center"><div class="ic" style="width:48px;height:48px;border-radius:12px;display:grid;place-items:center;background:linear-gradient(135deg,var(--acc),var(--acc2));font-size:22px">♪</div>
    <div style="flex:1;min-width:0"><b style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${m ? esc(m.title) : 'Rien en lecture'}</b><small class="sub" style="margin:0">${m ? esc(m.artist || m.app || '') + (/Paused/i.test(m.status) ? ' · en pause' : '') : 'Lance une musique sur le PC'}</small></div></div>
    <div style="display:flex;gap:8px;margin-top:12px"><button class="btn" onclick="sonCmd('prev')">⏮</button><button class="btn acc" onclick="sonCmd('toggle')">⏯</button><button class="btn" onclick="sonCmd('next')">⏭</button></div>`;
}
/* volume réel (Rubby OS ≥ 1.2.6, Windows) */
const VOL = { t: {} };
function volRow(id, name, v, mute) {
  return `<div class="vrow"><span class="vn">${esc(name)}</span><input type="range" min="0" max="100" value="${Math.round(v * 100)}" data-vid="${id}"><span class="vp">${Math.round(v * 100)}</span><button class="vm${mute ? ' on' : ''}" data-mid="${id}">${mute ? '🔇' : '🔊'}</button></div>`;
}
async function drawVol() {
  const el = $('#sonVol'), ap = $('#sonApps'), hd = $('#sonAppsHd'); if (!el) return;
  const fallback = msg => { el.innerHTML = `<div style="display:flex;gap:8px"><button class="btn" onclick="rcKey('VolumeDown');rcKey('VolumeDown');rcKey('VolumeDown')">🔉 −</button><button class="btn" onclick="rcKey('VolumeMute')">Muet</button><button class="btn" onclick="rcKey('VolumeUp');rcKey('VolumeUp');rcKey('VolumeUp')">🔊 +</button></div>${msg ? `<p class="sub" style="margin:10px 0 0">${msg}</p>` : ''}`; ap.style.display = hd.style.display = 'none'; };
  if (!RL.online) { el.innerHTML = '<p class="sub" style="margin:0">PC hors ligne.</p>'; ap.style.display = hd.style.display = 'none'; return; }
  let r = null; try { r = await RL.cmd({ t: 'vol' }); } catch (e) {}
  if (!r || typeof r !== 'object' || typeof r.master !== 'number') return fallback('Réglage fin disponible avec Rubby OS 1.2.6 ou plus récent sur Windows.');
  el.innerHTML = volRow('m', 'Général', r.master, r.mute);
  const apps = (r.apps || []).filter(a => a && a.pid != null);
  ap.innerHTML = apps.length ? apps.map(a => volRow(a.pid, a.name || ('Appli ' + a.pid), a.vol, a.mute)).join('') : '<p class="sub" style="margin:0">Aucune appli ne joue de son.</p>';
  ap.style.display = hd.style.display = '';
  [el, ap].forEach(c => {
    c.querySelectorAll('input[data-vid]').forEach(i => i.oninput = () => { VOL.busy = Date.now();
      const id = i.dataset.vid, v = i.value / 100; i.nextElementSibling.textContent = i.value;
      clearTimeout(VOL.t[id]); VOL.t[id] = setTimeout(() => RL.cmd(id === 'm' ? { t: 'volset', v } : { t: 'volset', app: +id, v }).catch(() => {}), 80);
    });
    c.querySelectorAll('button[data-mid]').forEach(b => b.onclick = async () => {
      const id = b.dataset.mid, mute = !b.classList.contains('on');
      b.classList.toggle('on', mute); b.textContent = mute ? '🔇' : '🔊';
      try { await RL.cmd(id === 'm' ? { t: 'volset', mute } : { t: 'volset', app: +id, mute }); } catch (e) { toast(e.message); }
    });
  });
}
/* l'écran Son se met à jour tout seul (nouvelles applis qui jouent du son), sauf pendant qu'on règle */
document.addEventListener('pointerdown', e => { if (e.target.closest && e.target.closest('#sonVol,#sonApps')) VOL.busy = Date.now(); }, true);
setInterval(() => { const s = document.getElementById('s-son'); if (s && s.classList.contains('on') && !document.hidden && RL.online && Date.now() - (VOL.busy || 0) > 4000) drawVol(); }, 5000);
async function sonCmd(c) { try { await RL.cmd({ t: 'music', c }); setTimeout(drawSon, 700); } catch (e) { toast(e.message); } }

/* ---------- Fichiers du PC ---------- */
const FS = { dir: null };
const fmtSize = n => n < 1024 ? n + ' o' : n < 1048576 ? (n / 1024).toFixed(0) + ' Ko' : n < 1073741824 ? (n / 1048576).toFixed(1) + ' Mo' : (n / 1073741824).toFixed(1) + ' Go';
const fIcon = (n, d) => d ? '📁' : /\.(png|jpe?g|gif|webp|heic|bmp)$/i.test(n) ? '🖼️' : /\.(mp4|mkv|mov|avi|webm)$/i.test(n) ? '🎬' : /\.(mp3|wav|flac|ogg|m4a)$/i.test(n) ? '🎵' : /\.(pdf)$/i.test(n) ? '📕' : /\.(docx?|txt|md|odt|rtf)$/i.test(n) ? '📄' : /\.(xlsx?|csv)$/i.test(n) ? '📊' : /\.(zip|rar|7z)$/i.test(n) ? '🗜️' : /\.(exe|lnk|msi)$/i.test(n) ? '⚙️' : '📎';
function fileRows(items, showWhere) {
  return items.map(f => `<div class="it" ${f.dir ? `data-dir="${esc(f.path)}"` : `data-file="${esc(f.path)}" data-size="${f.size}"`}><div class="ic">${fIcon(f.name, f.dir)}</div><div style="min-width:0"><b style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(f.name)}</b><small>${f.dir ? 'Dossier' : fmtSize(f.size)} · ${new Date(f.mtime).toLocaleDateString('fr-FR')}${showWhere && f.where ? ' · ' + esc(f.where) : ''}</small></div><span class="chev">›</span></div>`).join('');
}
function fileBind(el) {
  el.querySelectorAll('[data-open-dir]').forEach(bt => bt.onclick = e => { e.stopPropagation(); RL.cmd({ t: 'fsopen', p: bt.dataset.openDir }).then(() => toast('Dossier ouvert sur le PC')).catch(x => toast(x.message)); });
  el.querySelectorAll('[data-dir]').forEach(it => it.onclick = () => { const q = $('#fileQ'); if (q) q.value = ''; loadFiles(it.dataset.dir || null); });
  el.querySelectorAll('[data-file]').forEach(it => it.onclick = () => fileMenu(it.dataset.file, +it.dataset.size));
}
let fileQT = null, fileQN = 0;
document.addEventListener('input', e => {
  if (e.target.id !== 'fileQ') return; clearTimeout(fileQT);
  const q = e.target.value.trim(), el = $('#fileList');
  if (q.length < 2) { if (!q) loadFiles(FS.dir); return; }
  fileQT = setTimeout(async () => {
    if (!RL.online) return; const n = ++fileQN; el.innerHTML = '<p class="sub" style="margin:0">Recherche sur le PC…</p>'; $('#fileRec').hidden = $('#fileRecHd').hidden = true;
    let r = null; try { r = await RL.cmd({ t: 'fssearch', q, p: FS.dir || undefined }); } catch (x) {}
    if (n !== fileQN) return;
    if (!Array.isArray(r)) { el.innerHTML = OLDPC; return; }
    el.innerHTML = r.length ? fileRows(r, true) : `<p class="sub" style="margin:0">Rien trouvé pour « ${esc(q)} »${FS.dir ? ' dans ce dossier' : ''}.</p>`; fileBind(el);
  }, 450);
});
async function loadRecent() {
  const el = $('#fileRec'), hd = $('#fileRecHd'); if (!el) return;
  let r = null; try { r = await RL.cmd({ t: 'fsrecent' }); } catch (e) {}
  if (!Array.isArray(r) || !r.length || FS.dir) { el.hidden = hd.hidden = true; return; }
  el.innerHTML = fileRows(r.slice(0, 12), true); el.hidden = hd.hidden = false; fileBind(el);
}
async function loadFiles(dir) {
  const el = $('#fileList'); { const r = $('#fileRec'), h = $('#fileRecHd'); if (r) r.hidden = h.hidden = true; }
  if (!RL.online) { el.innerHTML = '<p class="sub" style="margin:0">PC hors ligne — tes fichiers apparaîtront ici.</p>'; return; }
  el.innerHTML = '<p class="sub" style="margin:0">Chargement…</p>';
  try {
    if (!dir) {
      FS.dir = null; const roots = await RL.cmd({ t: 'fsroots' });
      if (!Array.isArray(roots)) { el.innerHTML = OLDPC; return; }
      loadRecent();
      el.innerHTML = roots.map(r => `<div class="it" data-dir="${esc(r.path)}"><div class="ic">${r.kind === 'drive' ? '💽' : '📁'}</div><div><b>${esc(r.name)}</b><small>${esc(r.path)}</small></div><span class="chev">›</span></div>`).join('');
    } else {
      const r = await RL.cmd({ t: 'fslist', p: dir }); if (!r || !Array.isArray(r.items)) { el.innerHTML = OLDPC; return; } FS.dir = r.dir;
      el.innerHTML = `<div class="it" data-dir="${r.parent ? esc(r.parent) : ''}" data-up="1"><div class="ic">↩︎</div><div style="flex:1;min-width:0"><b>Retour</b><small style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.dir)}</small></div><button class="btn sm ghost" data-open-dir="${esc(r.dir)}" style="flex:none">Ouvrir sur le PC</button></div>` +
        (r.items.length ? r.items.map(f => `<div class="it" ${f.dir ? `data-dir="${esc(f.path)}"` : `data-file="${esc(f.path)}" data-size="${f.size}"`}><div class="ic">${fIcon(f.name, f.dir)}</div><div style="min-width:0"><b style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(f.name)}</b><small>${f.dir ? 'Dossier' : fmtSize(f.size)} · ${new Date(f.mtime).toLocaleDateString('fr-FR')}</small></div><span class="chev">›</span></div>`).join('') : '<p class="sub" style="margin:8px 0 0">Dossier vide.</p>');
    }
    el.querySelectorAll('[data-dir]').forEach(it => it.onclick = () => loadFiles(it.dataset.dir || null));
    el.querySelectorAll('[data-open-dir]').forEach(bt => bt.onclick = e => { e.stopPropagation(); RL.cmd({ t: 'fsopen', p: bt.dataset.openDir }).then(() => toast('Dossier ouvert sur le PC')).catch(x => toast(x.message)); });
    el.querySelectorAll('[data-file]').forEach(it => it.onclick = () => fileMenu(it.dataset.file, +it.dataset.size));
  } catch (e) { el.innerHTML = `<p class="sub" style="margin:0">${esc(e.message)}</p>`; }
}
function fileMenu(p, size) {
  const name = p.split(/[\\/]/).pop();
  const o = document.createElement('div'); o.className = 'fm-sheet';
  o.innerHTML = `<div class="fm-box"><b>${esc(name)}</b><small class="sub">${fmtSize(size)}</small>
    <button class="btn acc" data-a="open">Ouvrir sur le PC</button>
    <button class="btn" data-a="get" ${size > 60 * 1048576 ? 'disabled' : ''}>Récupérer sur le téléphone${size > 60 * 1048576 ? ' (trop gros)' : ''}</button>
    <button class="btn ghost" data-a="x">Annuler</button></div>`;
  APP.appendChild(o);
  o.onclick = async e => {
    const a = e.target.closest('[data-a]'); if (!a && e.target !== o) return; o.remove(); if (!a) return;
    if (a.dataset.a === 'open') { try { await RL.cmd({ t: 'fsopen', p }); toast('Ouvert sur le PC'); } catch (x) { toast(x.message); } }
    if (a.dataset.a === 'get') fetchFile(p, name, size);
  };
}
async function fetchFile(p, name, size) {
  const parts = []; let off = 0;
  try {
    while (off < size || (size === 0 && off === 0)) {
      const r = await RL.cmd({ t: 'fsread', p, off, len: 131072 });
      const bin = atob(r.data), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      parts.push(u); off += u.length; toast('Récupération… ' + Math.round(off / Math.max(1, size) * 100) + ' %');
      if (!u.length) break;
    }
    const blob = new Blob(parts), file = new File([blob], name);
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }).catch(() => {}); }
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
    toast('Fichier récupéré');
  } catch (e) { toast('Échec : ' + e.message); }
}

/* ---------- touches de modification maintenues (Ctrl, Alt, Maj, Win) ---------- */
RC.mods = new Set();
function rcModsUI() { document.querySelectorAll('[data-mod]').forEach(b => b.classList.toggle('on', RC.mods.has(b.dataset.mod))); }
const _rcKey = rcKey;
rcKey = function (spec) {
  if (RC.mods.size) { const keys = [...RC.mods, ...spec.split('+')]; RC.mods.clear(); rcModsUI(); if (!RL.online) return toast('PC hors ligne'); RL.send({ t: 'combo', keys }); return; }
  _rcKey(spec);
};
document.addEventListener('click', e => { const b = e.target.closest('[data-mod]'); if (!b) return; const m = b.dataset.mod; RC.mods.has(m) ? RC.mods.delete(m) : RC.mods.add(m); rcModsUI(); });
/* le clavier du téléphone respecte les touches maintenues : Ctrl + c, etc. */
(function () {
  const k = document.getElementById('rkbd'); if (!k) return;
  k.addEventListener('beforeinput', e => {
    if (!RC.mods.size || !e.data || e.data.length !== 1) return;
    e.preventDefault(); const keys = [...RC.mods, e.data.toLowerCase()]; RC.mods.clear(); rcModsUI(); RL.send({ t: 'combo', keys });
  });
})();

/* ---------- presse-papiers dans les deux sens ---------- */
function sheet(html, onClick) {
  const o = document.createElement('div'); o.className = 'fm-sheet'; o.innerHTML = `<div class="fm-box">${html}</div>`;
  APP.appendChild(o);
  o.addEventListener('click', e => { if (e.target === o) { o.remove(); return; } const a = e.target.closest('[data-a]'); if (a) onClick(a.dataset.a, o, a); });
  return o;
}
rcClip = function () {
  if (!RL.online) return toast('PC hors ligne');
  sheet(`<b>Presse-papiers</b><textarea class="inp" id="clipTxt" rows="4" placeholder="Texte à envoyer au PC…" style="resize:vertical"></textarea>
    <button class="btn acc" data-a="send">Envoyer au PC (puis Ctrl+V)</button><button class="btn" data-a="url">🌐 Ouvrir ce lien sur le PC</button><button class="btn" data-a="get">Récupérer celui du PC</button><button class="btn" data-a="hist">📋 Historique du PC</button><div class="card list" id="clipHist" style="margin:0;display:none"></div><button class="btn ghost" data-a="x">Fermer</button>`,
    async (a, o) => {
      const ta = o.querySelector('#clipTxt');
      if (a === 'x') o.remove();
      if (a === 'url') { const u = (ta.value.match(/https?:\/\/\S+/) || [])[0]; if (!u) return toast('Colle un lien qui commence par http'); const r = await RL.cmd({ t: 'openurl', u }).catch(() => null); toast(r ? 'Lien ouvert sur le PC' : 'Mets à jour Rubby OS sur le PC (1.2.8)'); if (r) o.remove(); }
      if (a === 'send') { if (!ta.value) return toast('Écris ou colle un texte'); RL.send({ t: 'clip', s: ta.value.slice(0, 40000) }); toast('Copié sur le PC'); o.remove(); }
      if (a === 'hist') { const box = o.querySelector('#clipHist'); box.style.display = ''; box.innerHTML = '<div class="it"><small>Chargement…</small></div>'; let L = null; try { L = await RL.cmd({ t: 'cliplist' }); } catch (e) {} if (!Array.isArray(L)) { box.innerHTML = '<div class="it"><small>Mets à jour Rubby OS sur le PC (1.56)</small></div>'; return; }
        box.innerHTML = L.length ? L.map((t, i) => `<div class="it" data-ci="${i}" style="cursor:pointer"><div><small style="white-space:pre-wrap;word-break:break-word;font-size:13px">${esc(t.length > 200 ? t.slice(0, 200) + '…' : t)}</small></div></div>`).join('') : '<div class="it"><small>Rien de copié sur le PC pour l’instant</small></div>';
        box.onclick = async e => { const it = e.target.closest('[data-ci]'); if (!it) return; const t = L[+it.dataset.ci]; ta.value = t; try { await navigator.clipboard.writeText(t); toast('Copié sur ton téléphone'); } catch (er) { toast('Texte mis dans la zone : copie-le'); } }; return; }
      if (a === 'get') { try { const t = await RL.cmd({ t: 'clipget' }); ta.value = t || ''; ta.select(); try { await navigator.clipboard.writeText(t || ''); toast('Copié sur ton téléphone'); } catch (e) { toast('Texte affiché : sélectionne-le pour le copier'); } } catch (e) { toast(e.message); } }
    });
};

/* ---------- fenêtres ouvertes sur le PC ---------- */
async function rcWins() {
  if (!RL.online) return toast('PC hors ligne');
  let l = []; try { l = await RL.cmd({ t: 'windows' }); } catch (e) { return toast(e.message); }
  if (!Array.isArray(l)) return toast('Mets à jour Rubby OS sur le PC pour voir ses fenêtres');
  const o = sheet(`<b>Fenêtres ouvertes</b><div class="card list" style="max-height:55vh;overflow:auto;margin:0">${l.length ? l.map(w => `<div class="it" data-a="f:${w.h}"><div class="ic" data-ico="${esc(w.exe || '')}">🗔</div><div style="min-width:0"><b style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(w.title)}</b><small>${w.fg ? 'au premier plan' : w.min ? 'réduite' : ''}</small></div><button class="btn sm ghost" data-a="m:${w.h}">—</button><button class="btn sm ghost" data-a="c:${w.h}">✕</button></div>`).join('') : '<p class="sub">Aucune fenêtre.</p>'}</div><button class="btn" data-a="desk:0">🖥 Tout réduire (afficher le bureau)</button><button class="btn ghost" data-a="x">Fermer</button>`,
    async (a, o) => {
      if (a === 'x') return o.remove();
      if (a === 'desk:0') { RL.send({ t: 'combo', keys: ['Win', 'd'] }); o.remove(); return toast('Bureau affiché sur le PC'); }
      const [k, h] = a.split(':'), hw = +h;
      if (k === 'f') { await RL.cmd({ t: 'winfocus', h: hw }).catch(() => {}); o.remove(); toast('Fenêtre au premier plan'); if (!document.getElementById('s-con').classList.contains('on')) go('con'); }
      if (k === 'm') { await RL.cmd({ t: 'winmin', h: hw }).catch(() => {}); toast('Fenêtre réduite'); }
      if (k === 'c') { if (!confirm('Fermer cette fenêtre sur le PC ?')) return; await RL.cmd({ t: 'winclose', h: hw }).catch(() => {}); o.remove(); toast('Fenêtre fermée'); }
    });
  for (const el of o.querySelectorAll('[data-ico]')) { const exe = el.dataset.ico; if (!exe) continue; try { const d = await RL.cmd({ t: 'winicon', exe }); if (d) el.innerHTML = `<img src="${d}" alt="">`; } catch (e) { break; } }
}

/* ---------- prise en main immersive : bulle flottante + panneau de commandes ---------- */
(function () {
  const s = document.getElementById('s-con'); if (!s) return;
  const fab = document.createElement('button'); fab.id = 'rcFab'; fab.setAttribute('aria-label', 'Commandes');
  fab.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
  const bg = document.createElement('div'); bg.id = 'rcDeckBg';
  const deck = document.createElement('div'); deck.id = 'rcDeck';
  s.appendChild(bg); s.appendChild(deck); s.appendChild(fab);
  /* bulle déplaçable, collée au bord le plus proche */
  let pos = null; try { pos = JSON.parse(localStorage.getItem('rubby.fab') || 'null'); } catch (e) {}
  const place = () => { const p = pos || { r: 1, y: .5 }; fab.style.top = Math.round(Math.min(innerHeight - 60, Math.max(8, p.y * innerHeight - 26))) + 'px'; fab.style.left = p.r ? 'auto' : 'calc(env(safe-area-inset-left,0px) + 8px)'; fab.style.right = p.r ? 'calc(env(safe-area-inset-right,0px) + 8px)' : 'auto'; };
  place(); addEventListener('resize', place);
  let drag = null;
  fab.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, moved: false }; fab.setPointerCapture(e.pointerId); e.stopPropagation(); });
  fab.addEventListener('pointermove', e => { if (!drag) return; if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 8) drag.moved = true; if (drag.moved) { fab.style.left = (e.clientX - 26) + 'px'; fab.style.right = 'auto'; fab.style.top = (e.clientY - 26) + 'px'; } });
  fab.addEventListener('pointerup', e => { const d = drag; drag = null; if (!d) return; if (d.moved) { pos = { r: e.clientX > innerWidth / 2 ? 1 : 0, y: e.clientY / innerHeight }; localStorage.setItem('rubby.fab', JSON.stringify(pos)); place(); } else openDeck(); });
  const A = [
    ['kbd', '⌨️', 'Clavier', () => { closeDeck(); rcKbd(); }],
    ['win', '⊞', 'Windows', () => rcKey('Win')], ['alttab', '🔀', 'Alt+Tab', () => rcKey('Alt+Tab')], ['esc', '⎋', 'Échap', () => rcKey('Escape')], ['enter', '↵', 'Entrée', () => rcKey('Enter')],
    ['copy', '📄', 'Copier', () => rcKey('Control+c')], ['paste', '📋', 'Coller', () => rcKey('Control+v')], ['undo', '↩︎', 'Annuler', () => rcKey('Control+z')], ['desk', '🖥', 'Bureau', () => rcKey('Win+d')], ['close', '✖︎', 'Fermer appli', () => rcKey('Alt+F4')],
    ['wins', '🗔', 'Fenêtres', () => { closeDeck(); rcWins(); }], ['clip', '🔁', 'Presse-pap.', () => { closeDeck(); rcClip(); }], ['shot', '📸', 'Capture', () => { closeDeck(); rcShot(); }], ['rec', '⏺', 'Filmer', () => { closeDeck(); rcRec(); }], ['snd', '🔊', 'Son', () => { rcSound(); draw(); }],
    ['scr', '🖥', 'Écran suiv.', () => rcScreen()], ['pad', '🎮', 'Manette', () => { closeDeck(); rcPadToggle(); }], ['zoom', '1:1', 'Zoom 1:1', () => rcResetZoom()], ['shortcuts', '★', 'Raccourcis', () => { closeDeck(); ckPick(); }], ['quit', '⏻', 'Quitter', () => { closeDeck(); rcFull(); home(); }]
  ];
  function draw() {
    const Q = typeof QLBL === 'object' ? QLBL : { eco: 'Éco', auto: 'Auto', hd: 'HD', jeu: 'Jeu' };
    deck.innerHTML = `<div class="dh"><b>Commandes</b><small>${esc((RL.cfg && RL.cfg.name) || 'PC')}${RL.lastPing != null ? ' · ' + RL.lastPing + ' ms' : ''}${RC.vstat ? ' · ' + RC.vstat : ''}</small></div>
      <div class="seg">${[['touch', 'Tactile'], ['pad', 'Souris'], ['game', 'Jeu']].map(([m, l]) => `<button class="${RC.mode === m ? 'on' : ''}" data-m="${m}">${l}</button>`).join('')}</div>
      <div class="seg">${Object.entries(Q).map(([k, l]) => `<button class="${PREF.quality === k ? 'on' : ''}" data-q="${k}">${l}</button>`).join('')}</div>
      <h6>Touches et actions</h6><div class="dg">${A.map(([k, ic, l]) => `<button data-k="${k}" class="${k === 'snd' && !RC.muted ? 'on' : ''}${k === 'quit' ? ' x' : ''}"><i>${ic}</i>${l}</button>`).join('')}</div>
      <p class="sub" style="margin:10px 2px 0;font-size:11.5px;opacity:.6">${{ touch: 'Tape = clic · appui long = clic droit · 2 doigts = défiler · pincer = zoom · 3 doigts = clavier', pad: 'Glisse = flèche · tape = clic · 2 doigts tape = clic droit · 3 doigts = clavier', game: 'Le doigt bouge la caméra · tape = tir · 2 doigts = clic droit' }[RC.mode] || ''}</p>`;
  }
  function openDeck() { draw(); deck.classList.add('on'); bg.classList.add('on'); }
  function closeDeck() { deck.classList.remove('on'); bg.classList.remove('on'); }
  bg.addEventListener('pointerdown', e => { e.stopPropagation(); closeDeck(); });
  deck.addEventListener('pointerdown', e => e.stopPropagation());
  deck.addEventListener('click', e => {
    const m = e.target.closest('[data-m]'); if (m) { rcSetMode(m.dataset.m); draw(); return; }
    const q = e.target.closest('[data-q]'); if (q) { rcQuality(q.dataset.q); draw(); return; }
    const k = e.target.closest('[data-k]'); if (k) { const a = A.find(x => x[0] === k.dataset.k); if (a) { if (PREF.vibrate && navigator.vibrate) navigator.vibrate(8); a[3](); } }
  });
  /* choisir un de mes raccourcis */
  window.ckPick = () => { const l = ckGet(); if (!l.length) return toast('Ajoute tes raccourcis dans Paramètres › Écran à distance'); sheet(`<b>Mes raccourcis</b><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">${l.map((c, i) => `<button class="btn" data-a="${i}">${esc(c.label)}</button>`).join('')}</div><button class="btn ghost" data-a="x">Fermer</button>`, (a, o) => { if (a === 'x') return o.remove(); const c = l[+a]; if (c) rcKey(c.spec); }); };
  /* 3 doigts = clavier */
  const v = document.getElementById('rview');
  if (v) v.addEventListener('touchstart', e => { if (e.touches.length === 3) { e.preventDefault(); rcKbd(); } }, { passive: false });
  /* en ouvrant Connexion : directement en plein écran immersif (réglable) */
  const _go2 = go; go = function (id) { _go2(id); if (id === 'con' && PREF.immersive !== false && !s.classList.contains('full')) setTimeout(() => { if (s.classList.contains('on') && !s.classList.contains('full')) rcFull(); }, 120); };
})();

/* ---------- capture d'écran du PC ---------- */
async function rcShot() {
  if (!RL.online) return toast('PC hors ligne');
  toast('Capture en cours…');
  let d = null; try { d = await RL.cmd({ t: 'shot' }); } catch (e) { return toast(e.message); }
  if (typeof d !== 'string' || !d.startsWith('data:image')) return toast('Mets à jour Rubby OS sur le PC (1.2.7) pour les captures');
  const name = 'Capture PC ' + new Date().toLocaleString('fr-FR').replace(/[/:]/g, '-') + '.jpg';
  sheet(`<b>Capture de l’écran du PC</b><img class="shot-img" src="${d}" alt=""><button class="btn acc" data-a="save">Enregistrer / partager</button><button class="btn ghost" data-a="x">Fermer</button>`, async (a, o) => {
    if (a === 'x') return o.remove();
    if (a === 'save') {
      try { const blob = await (await fetch(d)).blob(); const f = new File([blob], name, { type: 'image/jpeg' });
        if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f] }); return; } } catch (e) { if (e.name === 'AbortError') return; }
      const l = document.createElement('a'); l.href = d; l.download = name; document.body.appendChild(l); l.click(); l.remove(); toast('Image enregistrée');
    }
  });
}

/* ---------- lien partagé vers Rubby (Android : menu Partager ; partout : ?url=) ---------- */
(function () {
  const q = new URLSearchParams(location.search); const u = ((q.get('url') || '') + ' ' + (q.get('text') || '')).match(/https?:\/\/\S+/);
  if (!u) return; history.replaceState(null, '', location.pathname + (q.get('signal') ? '?signal=' + q.get('signal') : ''));
  let done = false; const go = () => { if (done || !RL.online) return; done = true; RL.cmd({ t: 'openurl', u: u[0] }).then(r => toast(r ? 'Lien ouvert sur le PC' : 'Mets à jour Rubby OS sur le PC (1.2.8)')).catch(e => toast(e.message)); };
  RL.on('state', s => { if (s === 'online') setTimeout(go, 300); }); setTimeout(go, 1500);
})();

/* ---------- fichier envoyé par le PC (clic droit › Envoyer au téléphone) ---------- */
RL.on('push', f => {
  if (f.text != null) {
    const url = (f.text.match(/https?:\/\/\S+/) || [])[0];
    if (PREF.vibrate && navigator.vibrate) navigator.vibrate(30);
    sheet(`<b>📥 Texte reçu du PC</b><textarea class="inp" rows="4" readonly style="resize:vertical">${esc(f.text)}</textarea><button class="btn acc" data-a="copy">Copier</button>${url ? '<button class="btn" data-a="open">Ouvrir le lien</button>' : ''}<button class="btn ghost" data-a="x">Fermer</button>`, async (a, o) => {
      if (a === 'x') return o.remove();
      if (a === 'open') { window.open(url, '_blank'); return; }
      if (a === 'copy') { try { await navigator.clipboard.writeText(f.text); toast('Copié sur ton téléphone'); o.remove(); } catch (e) { const t = o.querySelector('textarea'); t.removeAttribute('readonly'); t.select(); toast('Sélectionné : fais Copier'); } }
    });
    return;
  }
  let url; try { const bin = atob(f.b64); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); url = URL.createObjectURL(new Blob([u8], { type: f.type })); f.blob = new Blob([u8], { type: f.type }); } catch (e) { return toast('Fichier reçu illisible'); }
  if (PREF.vibrate && navigator.vibrate) navigator.vibrate(30);
  const img = /^image\//.test(f.type);
  sheet(`<b>📥 Reçu du PC</b><small class="sub" style="margin:0">${esc(f.name)} · ${fmtSize(f.size)}</small>${img ? `<img class="shot-img" src="${url}" alt="">` : ''}<button class="btn acc" data-a="save">Enregistrer / partager</button>${/^(image|video|audio)\/|pdf|text/.test(f.type) ? '<button class="btn" data-a="open">Ouvrir</button>' : ''}<button class="btn ghost" data-a="x">Fermer</button>`, async (a, o) => {
    if (a === 'x') { o.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); return; }
    if (a === 'open') { window.open(url, '_blank'); return; }
    if (a === 'save') {
      try { const file = new File([f.blob], f.name, { type: f.type }); if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return; } } catch (e) { if (e.name === 'AbortError') return; }
      const l = document.createElement('a'); l.href = url; l.download = f.name; document.body.appendChild(l); l.click(); l.remove(); toast('Fichier enregistré');
    }
  });
});

/* ---------- gestionnaire des tâches ---------- */
async function rcProcs() {
  if (!RL.online) return toast('PC hors ligne');
  let first = null; try { first = await RL.cmd({ t: 'procs' }); } catch (e) { return toast(e.message); }
  if (!Array.isArray(first)) return toast('Mets à jour Rubby OS sur le PC (1.2.7) pour le gestionnaire des tâches');
  let L = first, iv = null;
  const o = sheet(`<b>Ce qui tourne sur le PC</b><small class="sub" style="margin:0">Trié par processeur puis mémoire · mis à jour toutes les 3 s</small><input class="inp" id="prQ" type="search" placeholder="Filtrer (ex. chrome)" autocomplete="off" style="margin:0"><div id="prList" style="max-height:58vh;overflow:auto"></div><button class="btn ghost" data-a="x">Fermer</button>`, async (a, o) => {
    if (a === 'x') { clearInterval(iv); return o.remove(); }
    if (a.startsWith('k:')) {
      const name = a.slice(2); if (!confirm('Forcer la fermeture de « ' + name + ' » sur le PC ? Ce qui n’est pas enregistré sera perdu.')) return;
      try { const n = await RL.cmd({ t: 'prockill', name }); toast(n ? name + ' fermé' : 'Impossible de fermer ' + name); } catch (e) { toast(e.message); }
      setTimeout(refresh, 600);
    }
  });
  const draw = () => { const el = o.querySelector('#prList'), q = (o.querySelector('#prQ') || {}).value || ''; if (el) el.innerHTML = L.filter(p => !q || p.name.toLowerCase().includes(q.toLowerCase())).map(p => `<div class="pr-row"><div class="pn"><b>${p.win ? '🗔 ' : ''}${esc(p.name)}</b><small>${fmtSize(p.mem)}${p.n > 1 ? ' · ' + p.n + ' processus' : ''}</small></div><span class="pc${p.cpu >= 25 ? ' hot' : ''}">${p.cpu == null ? '…' : p.cpu + ' %'}</span><button data-a="k:${esc(p.name)}" ${p.locked ? 'disabled title="Protégé"' : ''}>Fermer</button></div>`).join(''); };
  const refresh = async () => { if (!o.isConnected) return clearInterval(iv); try { const r = await RL.cmd({ t: 'procs' }); if (Array.isArray(r)) { L = r; draw(); } } catch (e) {} };
  o.querySelector('#prQ').oninput = draw;
  draw(); setTimeout(refresh, 900); iv = setInterval(refresh, 3000);
  o.addEventListener('click', e => { if (e.target === o) clearInterval(iv); });
}

/* ---------- filmer l'écran du PC (enregistré sur le téléphone) ---------- */
const REC = { r: null, chunks: [], t0: 0, tick: null };
function rcRec() {
  const b = document.getElementById('rcRec');
  if (REC.r) { REC.r.stop(); return; }
  if (!RL.stream || !window.MediaRecorder) return toast(RL.stream ? 'Ton navigateur ne sait pas filmer' : 'Ouvre d’abord l’écran du PC');
  const type = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
  try { REC.r = new MediaRecorder(RL.stream, type ? { mimeType: type, videoBitsPerSecond: 6e6 } : undefined); } catch (e) { return toast('Enregistrement impossible'); }
  REC.chunks = []; REC.t0 = Date.now();
  REC.r.ondataavailable = e => { if (e.data && e.data.size) REC.chunks.push(e.data); };
  REC.r.onstop = () => {
    clearInterval(REC.tick); b.classList.remove('on'); b.textContent = '⏺ Filmer';
    const mt = (REC.r.mimeType || type || 'video/webm').split(';')[0], blob = new Blob(REC.chunks, { type: mt }); REC.r = null;
    const name = 'Ecran PC ' + new Date().toLocaleString('fr-FR').replace(/[/:]/g, '-') + (mt.includes('mp4') ? '.mp4' : '.webm'), url = URL.createObjectURL(blob);
    sheet(`<b>🎬 Vidéo de l’écran du PC</b><small class="sub" style="margin:0">${fmtSize(blob.size)}</small><video class="shot-img" src="${url}" controls playsinline></video><button class="btn acc" data-a="save">Enregistrer / partager</button><button class="btn ghost" data-a="x">Fermer</button>`, async (a, o) => {
      if (a === 'x') { o.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); return; }
      try { const f = new File([blob], name, { type: mt }); if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f] }); return; } } catch (e) { if (e.name === 'AbortError') return; }
      const l = document.createElement('a'); l.href = url; l.download = name; document.body.appendChild(l); l.click(); l.remove(); toast('Vidéo enregistrée');
    });
  };
  REC.r.start(1000); b.classList.add('on');
  REC.tick = setInterval(() => { const s = Math.floor((Date.now() - REC.t0) / 1000); b.textContent = '⏹ ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); if (s >= 600) REC.r && REC.r.stop(); }, 500);
  toast('Enregistrement… touche ⏹ pour arrêter (10 min max)');
}
RL.on('stream', s => { if (!s && REC.r) REC.r.stop(); });

/* ---------- éteindre / mettre en veille plus tard ---------- */
let TIMER = null;
function drawTimer() { const b = document.getElementById('tmBtn'); if (!b) return; b.classList.toggle('on', !!TIMER); b.innerHTML = '<i>⏲</i>' + (TIMER ? (TIMER.a === 'sleep' ? 'Veille ' : 'Arrêt ') + new Date(TIMER.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : 'Plus tard'); }
function pwTimer() {
  if (!RL.online) return toast('PC hors ligne');
  let act = TIMER ? TIMER.a : 'shutdown';
  const o = sheet(`<b>Éteindre plus tard</b>${TIMER ? `<p class="sub" style="margin:0">Prévu : ${TIMER.a === 'sleep' ? 'veille' : 'arrêt'} à ${new Date(TIMER.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</p>` : ''}
    <div class="seg" id="tmAct"><button data-a="act:shutdown">Éteindre</button><button data-a="act:sleep">Veille</button></div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">${[15, 30, 45, 60, 90, 120].map(n => `<button class="btn" data-a="min:${n}">${n < 60 ? n + ' min' : (n / 60) + ' h' + (n % 60 ? '30' : '')}</button>`).join('')}</div>
    ${TIMER ? '<button class="btn" data-a="cancel">Annuler le minuteur</button>' : ''}<button class="btn ghost" data-a="x">Fermer</button>`, async (a, o) => {
    if (a === 'x') return o.remove();
    const [k, v] = a.split(':');
    if (k === 'act') { act = v; o.querySelectorAll('#tmAct button').forEach(b => b.classList.toggle('on', b.dataset.a === a)); return; }
    try {
      const r = await RL.cmd(k === 'cancel' ? { t: 'timer', a: null } : { t: 'timer', a: act, min: +v });
      if (k !== 'cancel' && (!r || !r.at)) return toast('Mets à jour Rubby OS sur le PC (1.2.7) pour le minuteur');
      TIMER = r || null; drawTimer(); o.remove();
      toast(TIMER ? (act === 'sleep' ? 'Veille' : 'Arrêt') + ' à ' + new Date(TIMER.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : 'Minuteur annulé');
    } catch (e) { toast(e.message); }
  });
  o.querySelector(`#tmAct [data-a="act:${act}"]`).classList.add('on');
}

/* ---------- état du PC sur l'accueil ---------- */
setInterval(async () => {
  const el = document.getElementById('pcStats'); if (!el) return;
  if (!RL.online || !document.getElementById('s-home').classList.contains('on') || document.hidden) { if (!RL.online) el.textContent = ''; return; }
  try { const s = await RL.cmd({ t: 'stats' }); if (!s || s.cpu == null) { el.textContent = ''; return; } if ('timer' in s) { TIMER = s.timer; drawTimer(); } el.textContent = (s.bat ? `${s.bat.charging ? '⚡' : '🔋'} ${Math.round(s.bat.level * 100)} % · ` : '') + `Processeur ${s.cpu} % · Mémoire ${s.mem} % · allumé depuis ${Math.floor(s.up / 3600)} h ${Math.floor(s.up % 3600 / 60)} min`; } catch (e) {}
}, 5000);

/* ---------- musique en cours sur l'accueil ---------- */
async function drawHomeNow() {
  const el = document.getElementById('homeNow'); if (!el) return;
  if (!RL.online) { el.hidden = true; return; }
  let m = null; try { m = await RL.cmd({ t: 'musicState' }); } catch (e) {}
  if (!m || typeof m !== 'object' || !m.title) { el.hidden = true; return; }
  const paused = /Paused/i.test(m.status || '');
  el.innerHTML = `<div class="hn-ic">♪</div><div class="hn-t"><b>${esc(m.title)}</b><small>${esc(m.artist || m.app || '')}${paused ? ' · en pause' : ''}</small></div><button data-c="prev">⏮</button><button data-c="toggle">${paused ? '▶︎' : '⏸'}</button><button data-c="next">⏭</button>`;
  el.hidden = false;
  el.querySelectorAll('[data-c]').forEach(b => b.onclick = async () => { try { await RL.cmd({ t: 'music', c: b.dataset.c }); } catch (e) {} setTimeout(drawHomeNow, 700); });
}
setInterval(() => { if (!document.hidden && document.getElementById('s-home').classList.contains('on')) drawHomeNow(); }, 10000);
RL.on('state', s => { if (s === 'online') setTimeout(drawHomeNow, 1200); else { const el = document.getElementById('homeNow'); if (el) el.hidden = true; } });

/* ---------- notifications du PC (pendant que le téléphone est connecté) ---------- */
const NOTIFS = (() => { try { return JSON.parse(localStorage.getItem('rubby.notifs') || '[]'); } catch (e) { return []; } })();
function ntSave() { try { localStorage.setItem('rubby.notifs', JSON.stringify(NOTIFS.slice(0, 50).map(n => Object.assign({}, n, { icon: n.icon && n.icon.length < 20000 ? n.icon : null })))); } catch (e) {} }
function ntBadge() { const b = document.getElementById('hbBdg'); if (!b) return; const u = NOTIFS.filter(n => !n.read).length; b.hidden = !u; b.textContent = u > 9 ? '9+' : u; }
function ntMute(a) { const m = PREF.notifMute || []; PREF.notifMute = m.includes(a) ? m.filter(x => x !== a) : [...m, a]; savePref(); drawNotifs(); toast(PREF.notifMute.includes(a) ? 'Bannières coupées pour ' + a : 'Bannières réactivées pour ' + a); }
function drawNotifs() {
  const el = document.getElementById('notifList'); if (!el) return;
  const apps = [...new Set(NOTIFS.map(n => n.app || 'PC'))], muted = PREF.notifMute || [];
  const chips = apps.length > 1 || muted.length ? `<p class="sub" style="margin:0 2px 8px">Bannières par appli (touche pour couper / réactiver) :</p><div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">${[...new Set([...apps, ...muted])].map(a => `<button class="btn sm ${muted.includes(a) ? '' : 'acc'}" style="width:auto" onclick="ntMute('${esc(a).replace(/'/g, '&#39;')}')">${muted.includes(a) ? '🔕' : '🔔'} ${esc(a)}</button>`).join('')}</div>` : '';
  el.innerHTML = NOTIFS.length ? chips + `<div class="card">${NOTIFS.map(n => `<div class="nt-it"><div class="ic">${n.icon ? `<img src="${n.icon}" alt="">` : '🔔'}</div><div style="min-width:0;flex:1"><small>${esc(n.app || 'PC')} · ${new Date(n.at || Date.now()).toLocaleString('fr-FR', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</small><b>${esc(n.title || '')}</b><span>${esc(n.body || '')}</span></div></div>`).join('')}</div><button class="btn ghost" style="margin-top:10px" onclick="NOTIFS.length=0;ntSave();drawNotifs();ntBadge()">Tout effacer</button>`
    : '<p class="sub" style="margin:0">Aucune notification pour l’instant. Pendant que ton téléphone est connecté, les notifications du PC (Discord, mails, Rubby…) arrivent ici.</p>';
  NOTIFS.forEach(n => n.read = true); ntSave(); ntBadge();
}
setTimeout(ntBadge, 0);
{ const _g = go; go = function (id) { _g(id); if (id === 'notif') drawNotifs(); }; }
RL.on('notif', n => {
  n.at = Date.now(); NOTIFS.unshift(n); NOTIFS.length = Math.min(NOTIFS.length, 50); ntSave(); ntBadge();
  if (PREF.notif === false || (PREF.notifMute || []).includes(n.app || 'PC')) return;
  const b = document.createElement('div'); b.className = 'pc-notif';
  b.innerHTML = `<div class="pn-ic">${n.icon ? `<img src="${n.icon}" alt="">` : '🔔'}</div><div class="pn-tx"><small>${esc(n.app || 'PC')} · sur ton PC</small><b>${esc(n.title)}</b><span>${esc(n.body)}</span></div>`;
  b.onclick = () => { b.remove(); if (/^mail$/i.test(n.app || '')) go('mail'); else if (RL.online) go('con'); };
  APP.appendChild(b); requestAnimationFrame(() => b.classList.add('on'));
  if (PREF.vibrate && navigator.vibrate) navigator.vibrate([12, 60, 12]);
  setTimeout(() => { b.classList.remove('on'); setTimeout(() => b.remove(), 400); }, 6000);
});

/* ---------- Mail (les comptes configurés dans Rubby sur le PC) ---------- */
const MAIL = { acc: null, folder: 'INBOX', accounts: [] };
const mailCall = (ch, ...args) => RL.cmd({ t: 'mail', ch, args });
async function drawMail() {
  const el = $('#mailList');
  if (!RL.online) { el.innerHTML = '<p class="sub" style="margin:0">PC hors ligne — tes mails arrivent ici quand le PC est relié.</p>'; return; }
  el.innerHTML = '<p class="sub" style="margin:0">Chargement…</p>';
  try {
    const accs = await mailCall('mail:accounts'); if (accs == null) { el.innerHTML = OLDPC; return; } MAIL.accounts = accs;
    if (!MAIL.accounts.length) { el.innerHTML = '<p class="sub" style="margin:0">Aucun compte mail dans Rubby sur ton PC. Ajoute-le dans l’app Mail du PC : il apparaîtra ici.</p>'; return; }
    if (!MAIL.acc || !MAIL.accounts.find(a => a.id === MAIL.acc)) MAIL.acc = MAIL.accounts[0].id;
    const r = await mailCall('mail:list', MAIL.acc, MAIL.folder, 0, '');
    const tabs = MAIL.accounts.length > 1 ? `<div class="seg" style="margin-bottom:10px">${MAIL.accounts.map(a => `<button class="${a.id === MAIL.acc ? 'on' : ''}" data-acc="${esc(a.id)}">${esc(a.provider || a.email.split('@')[1])}</button>`).join('')}</div>` : '';
    el.innerHTML = tabs + (r.items.length ? r.items.map(m => `<div class="it" data-uid="${m.uid}"><div class="ic">${m.seen === false || (m.flags && !m.flags.includes('\\Seen')) ? '🔵' : '✉️'}</div><div style="min-width:0;flex:1"><b style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(m.from)}</b><small style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(m.subject)}</small></div><span class="chev" style="font-size:11px">${esc(mailDate(m.date))}</span></div>`).join('') : '<p class="sub" style="margin:0">Boîte vide.</p>');
    el.querySelectorAll('[data-acc]').forEach(b => b.onclick = () => { MAIL.acc = b.dataset.acc; drawMail(); });
    el.querySelectorAll('[data-uid]').forEach(it => it.onclick = () => openMail(+it.dataset.uid));
  } catch (e) { el.innerHTML = `<p class="sub" style="margin:0">${esc(e.message)}</p>`; }
}
function mailDate(d) { const t = new Date(d), n = new Date(); return t.toDateString() === n.toDateString() ? t.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : t.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }); }
async function openMail(uid) {
  const o = sheet('<p class="sub">Ouverture du message…</p>', () => {});
  try {
    const m = await mailCall('mail:get', MAIL.acc, MAIL.folder, uid);
    const body = m.html ? `<iframe class="mail-frame" sandbox="" referrerpolicy="no-referrer"></iframe>` : `<div class="mail-text">${esc(m.text || '').replace(/\n/g, '<br>')}</div>`;
    o.querySelector('.fm-box').innerHTML = `<b>${esc(m.subject)}</b><small class="sub" style="margin:0">De ${esc(m.from || '')}<br>${new Date(m.date).toLocaleString('fr-FR')}</small>${body}
      ${(m.attachments || []).length ? `<small class="sub" style="margin:0">📎 ${m.attachments.map(a => esc(a.name)).join(', ')} (sur le PC)</small>` : ''}
      <div style="display:flex;gap:8px"><button class="btn acc" data-a="reply">Répondre</button><button class="btn" data-a="trash">Corbeille</button><button class="btn ghost" data-a="x">Fermer</button></div>`;
    if (m.html) o.querySelector('.mail-frame').srcdoc = '<meta charset="utf-8"><base target="_blank"><style>body{font:15px/1.5 -apple-system,sans-serif;margin:8px;word-wrap:break-word}img{max-width:100%;height:auto}</style>' + m.html;
    o.onclick = async e => {
      const a = e.target.closest('[data-a]'); if (e.target === o) return o.remove(); if (!a) return;
      if (a.dataset.a === 'x') o.remove();
      if (a.dataset.a === 'reply') { o.remove(); mailCompose({ to: m.fromAddr || '', subject: /^re:/i.test(m.subject) ? m.subject : 'Re: ' + m.subject, inReplyTo: m.messageId, references: m.references }); }
      if (a.dataset.a === 'trash') { if (!confirm('Mettre ce message à la corbeille ?')) return; try { await mailCall('mail:trash', MAIL.acc, MAIL.folder, uid); toast('À la corbeille'); o.remove(); drawMail(); } catch (x) { toast(x.message); } }
    };
  } catch (e) { o.querySelector('.fm-box').innerHTML = `<p class="sub">${esc(e.message)}</p><button class="btn ghost" data-a="x">Fermer</button>`; o.onclick = () => o.remove(); }
}
function mailCompose(pre) {
  pre = pre || {};
  if (!RL.online) return toast('PC hors ligne');
  if (!MAIL.accounts.length) return toast('Aucun compte mail sur le PC');
  sheet(`<b>Nouveau message</b>${MAIL.accounts.length > 1 ? `<select class="inp" id="mcFrom">${MAIL.accounts.map(a => `<option value="${esc(a.id)}" ${a.id === MAIL.acc ? 'selected' : ''}>${esc(a.email)}</option>`).join('')}</select>` : ''}
    <input class="inp" id="mcTo" placeholder="À" value="${esc(pre.to || '')}" autocapitalize="off" inputmode="email"><input class="inp" id="mcSub" placeholder="Objet" value="${esc(pre.subject || '')}">
    <textarea class="inp" id="mcTxt" rows="7" placeholder="Message"></textarea>
    <div style="display:flex;gap:8px"><button class="btn acc" data-a="send">Envoyer</button><button class="btn ghost" data-a="x">Annuler</button></div>`,
    async (a, o, btn) => {
      if (a === 'x') return o.remove();
      const to = o.querySelector('#mcTo').value.trim(); if (!/@/.test(to)) return toast('Adresse du destinataire ?');
      btn.disabled = true; btn.textContent = 'Envoi…';
      try { const from = o.querySelector('#mcFrom') ? o.querySelector('#mcFrom').value : MAIL.acc; await mailCall('mail:send', from, { to, subject: o.querySelector('#mcSub').value, text: o.querySelector('#mcTxt').value, inReplyTo: pre.inReplyTo, references: pre.references }); toast('Message envoyé'); o.remove(); }
      catch (x) { toast(x.message); btn.disabled = false; btn.textContent = 'Envoyer'; }
    });
}

/* ---------- Bibliothèque (celle de Rubby sur le PC) ---------- */
async function drawShelf() {
  const el = $('#shelf');
  if (!RL.online) { el.innerHTML = '<p class="sub" style="margin:0">PC hors ligne — ta bibliothèque s’affiche ici quand le PC est relié.</p>'; return; }
  el.style.cssText = 'display:block;height:auto;background:none;box-shadow:none;padding:0;overflow:visible'; el.innerHTML = '<p class="sub" style="margin:0">Chargement…</p>';
  try {
    const items = await RL.cmd({ t: 'library' });
    if (items == null) { el.innerHTML = OLDPC; return; }
    if (!items || !items.length) { el.innerHTML = '<p class="sub" style="margin:0">Ta bibliothèque Rubby est vide. Ajoute tes livres, mangas ou jeux dans l’app Bibliothèque du PC.</p>'; return; }
    const groups = {}; items.forEach(i => { const g = i.shelf || 'Sans rayon'; (groups[g] = groups[g] || []).push(i); });
    el.innerHTML = Object.keys(groups).sort((a, b) => a.localeCompare(b, 'fr')).map(g => `<div class="hd">${esc(g)} · ${groups[g].length}</div><div class="shelf-row">${groups[g].sort((a, b) => (a.series && a.series === b.series ? (a.vol || 0) - (b.vol || 0) : a.name.localeCompare(b.name, 'fr', { numeric: true }))).map(i => `<div class="spine" data-lib="${esc(i.id)}" style="background:linear-gradient(90deg,${esc(i.color || '#8a2b4d')},#0006)"><span>${esc(i.name)}</span></div>`).join('')}</div>`).join('');
    el.querySelectorAll('[data-lib]').forEach(s => s.onclick = () => { const i = items.find(x => x.id === s.dataset.lib); sheet(`<b>${esc(i.name)}</b><small class="sub" style="margin:0">${i.series ? esc(i.series) + (i.vol != null ? ' · tome ' + i.vol : '') + '<br>' : ''}${esc(i.shelf || '')}${i.price ? ' · ' + (+i.price).toLocaleString('fr-FR') + ' ' + esc(i.cur) : ''}</small><button class="btn ghost" data-a="x">Fermer</button>`, (a, o) => o.remove()); });
  } catch (e) { el.innerHTML = `<p class="sub" style="margin:0">${esc(e.message)}</p>`; }
}

/* ---------- Lancer : jaquettes des jeux ---------- */
const COVERS = {};
const _drawApps = drawApps;
drawApps = function () {
  _drawApps();
  const el = $('#appList'); if (!window.APPS || !el) return;
  const q = ($('#appq') && $('#appq').value || '');
  const games = window.APPS.filter(a => a.cover && a.kind === 'game').slice(0, 14);
  if (!games.length || q) return;
  const row = document.createElement('div'); row.className = 'cov-row';
  row.innerHTML = games.map(g => `<button class="cov" data-cov="${esc(g.id)}"><span class="cov-img">${COVERS[g.id] ? `<img src="${COVERS[g.id]}" alt="">` : '🎮'}</span><b>${esc(g.name)}</b></button>`).join('');
  el.prepend(row);
  row.querySelectorAll('[data-cov]').forEach(b => b.onclick = () => cmd('launch', b.dataset.cov));
  (async () => { for (const g of games) { if (COVERS[g.id] !== undefined) continue; COVERS[g.id] = null; try { const d = await RL.cmd({ t: 'cover', id: g.id }); if (d) { COVERS[g.id] = d; const i = row.querySelector(`[data-cov="${CSS.escape(g.id)}"] .cov-img`); if (i) i.innerHTML = `<img src="${d}" alt="">`; } } catch (e) { break; } } })();
};

/* téléphone tourné en paysage sur « À distance » : plein écran automatique */
(function () {
  const mq = matchMedia('(orientation: landscape) and (max-height: 600px)');
  const apply = () => { const s = document.getElementById('s-con'); if (!s || !s.classList.contains('on')) return; const full = s.classList.contains('full'); if (mq.matches !== full) rcFull(); };
  (mq.addEventListener ? mq.addEventListener('change', apply) : mq.addListener(apply));
})();
window.RL_READY = true;

/* ---------- aide ---------- */
async function rlDiag() {
  const ok = (b, t) => `<div class="vrow"><span style="width:22px">${b === 'i' ? 'ℹ️' : b ? '✅' : '❌'}</span><span style="flex:1">${t}</span></div>`;
  const c = RL.cfg; const lines = [];
  lines.push(ok(navigator.onLine, 'Internet du téléphone' + (navigator.connection && navigator.connection.effectiveType ? ' (' + navigator.connection.effectiveType + ')' : '')));
  lines.push(ok(!!c, c ? 'Relié à « ' + esc(c.name || 'PC') + ' »' : 'Aucun PC relié'));
  lines.push(ok(RL.online, RL.online ? 'PC en ligne' : 'PC injoignable : allumé ? Rubby ouvert ? « Autoriser la prise en main » activé ?'));
  if (RL.online) {
    lines.push(ok(true, 'Liaison ' + ({ lan: 'directe sur le même Wi-Fi', net: 'directe par Internet', relay: 'via un relais' }[RL.routeNow] || 'établie') + (RL.lastPing != null ? ' · ' + RL.lastPing + ' ms' : '')));
    let st = null; try { st = await RL.cmd({ t: 'stats' }); } catch (e) {}
    lines.push(ok(!!st, st ? 'Le PC répond (processeur ' + st.cpu + ' %, mémoire ' + st.mem + ' %)' : 'Le PC ne répond pas aux commandes'));
    lines.push(ok(!!(st && 'timer' in st), st && 'timer' in st ? 'Rubby OS à jour (1.2.7 ou plus)' : 'Rubby OS à mettre à jour sur le PC'));
  }
  lines.push(ok(c && c.ice && c.ice.length ? true : 'i', c && c.ice && c.ice.length ? 'Relais perso pour la 4G reçu du PC' : 'Pas de relais perso (le relais public est utilisé en 4G)'));
  sheet(`<b>Diagnostic de la connexion</b><div class="card" style="margin:0">${lines.join('')}</div><button class="btn" data-a="help">Aide à la connexion</button><button class="btn ghost" data-a="x">Fermer</button>`, (a, o) => { o.remove(); if (a === 'help') rlHelp(); });
}
function rlHelp() {
  sheet(`<b>Aide — Rubby Link</b><div class="mail-text" style="max-height:60vh">
    <p><b>« PC hors ligne »</b><br>Le PC est éteint, en veille ou sans Internet, ou Rubby n’est pas lancé. Rallume-le sur place : Rubby se reconnecte tout seul. Dans l’app Téléphone du PC, garde « Démarrer Rubby avec Windows » et « Garder le PC disponible ».</p>
    <p><b>« Réseau bloqué »</b><br>Le PC est allumé mais le réseau (souvent la 4G ou un Wi-Fi d’entreprise) bloque la connexion directe. Passe sur un autre Wi-Fi ou réessaie. Solution durable : sur le PC, app Téléphone › « Connexion depuis la 4G / 5G », ajoute un relais TURN gratuit ; connecte-toi une fois en Wi-Fi pour que le téléphone le reçoive.</p><p><b>À côté du ping</b><br>« Wi-Fi » = même réseau que le PC, « direct » = par Internet sans intermédiaire, « relais » = via un serveur relais (un peu plus lent).</p>
    <p><b>« Accès refusé »</b><br>Ce téléphone a été retiré dans l’app Téléphone du PC. Relie-le à nouveau avec un nouveau code.</p>
    <p><b>La souris ou le clavier ne marchent pas dans une fenêtre</b><br>Les fenêtres ouvertes en administrateur et certains anti-triche refusent les commandes à distance.</p>
    <p><b>Image saccadée</b><br>Choisis la qualité « Éco » dans À distance. « Jeu » donne 60 images/s mais demande une bonne connexion.</p>
    <p><b>Verrouillage</b><br>Si tu verrouilles le PC à distance, tu ne pourras plus le déverrouiller depuis le téléphone.</p></div>
    <button class="btn ghost" data-a="x">Fermer</button>`, (a, o) => o.remove());
}
window.RL_READY = true;

/* ---------- manette tactile pour les jeux (mode Jeu, plein écran) ---------- */
(function () {
  const pad = document.createElement('div'); pad.className = 'gpad'; pad.hidden = true;
  const K = (k, l, cls) => `<button class="gk ${cls || ''}" data-gk="${k}">${l}</button>`;
  pad.innerHTML = `<div class="gp-l"><div class="gp-wasd">${K('z', 'Z', 'up')}${K('q', 'Q', 'left')}${K('s', 'S', 'down')}${K('d', 'D', 'right')}</div>
    <div class="gp-row">${K('Shift', 'Maj')}${K('Control', 'Ctrl')}${K('Space', 'Saut')}</div></div>
    <div class="gp-r"><div class="gp-row">${K('1', '1')}${K('2', '2')}${K('3', '3')}${K('4', '4')}</div><div class="gp-row">${K('e', 'E')}${K('r', 'R')}${K('f', 'F')}${K('Tab', 'Tab')}${K('Escape', 'Échap')}</div>
    <div class="gp-row">${K('mouse0', 'Tir', 'fire')}${K('mouse1', 'Viser', 'aim')}</div></div>`;
  /* clavier AZERTY : Z Q S D = avancer, gauche, reculer, droite (mêmes touches physiques que W A S D en QWERTY) */
  const held = new Map();
  const press = (k, d) => {
    if (!RL.online) return;
    if (k === 'mouse0' || k === 'mouse1') RL.send({ t: 'b', b: k === 'mouse0' ? 0 : 1, d: d ? 1 : 0 });
    else RL.send({ t: 'k', k: k.length === 1 ? k : k, vk: /^[a-z]$/.test(k) ? k.toUpperCase().charCodeAt(0) : undefined, d: d ? 1 : 0 });
  };
  pad.addEventListener('pointerdown', e => { const b = e.target.closest('[data-gk]'); if (!b) return; e.preventDefault(); e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch (x) {} held.set(e.pointerId, b.dataset.gk); b.classList.add('on'); press(b.dataset.gk, true); if (PREF.vibrate && navigator.vibrate) navigator.vibrate(6); });
  const up = e => { const k = held.get(e.pointerId); if (!k) return; held.delete(e.pointerId); pad.querySelectorAll(`[data-gk="${k}"]`).forEach(x => x.classList.remove('on')); press(k, false); };
  pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { held.forEach(k => press(k, false)); held.clear(); } });
  const sync = () => { const s = document.getElementById('s-con'); if (!s) return; if (!pad.parentNode) s.appendChild(pad); pad.hidden = !(s.classList.contains('full') && RC.mode === 'game' && RC.gpad !== false); };
  const _full = rcFull; rcFull = function () { _full(); sync(); };
  const _mode = rcSetMode; rcSetMode = function (m) { _mode(m); sync(); };
  window.rcPadToggle = () => { RC.gpad = RC.gpad === false; sync(); };
})();

/* ---------- manette Bluetooth (Xbox, PlayStation…) branchée au téléphone -> clavier/souris du PC ---------- */
(function () {
  if (!navigator.getGamepads) return;
  const MAP = { 0: 'Space', 1: 'Control', 2: 'r', 3: 'e', 5: 'f', 8: 'Tab', 9: 'Escape', 12: '1', 13: '2', 14: '3', 15: '4', 10: 'Shift' };
  const held = {}; let raf = 0, was = false;
  const vk = k => /^[a-z0-9]$/.test(k) ? k.toUpperCase().charCodeAt(0) : undefined;
  const key = (k, d) => { if (!!held[k] === d) return; held[k] = d; RL.send({ t: 'k', k, vk: vk(k), d: d ? 1 : 0 }); };
  const btn = (b, d) => { const k = 'mouse' + b; if (!!held[k] === d) return; held[k] = d; RL.send({ t: 'b', b, d: d ? 1 : 0 }); };
  function loop() {
    raf = requestAnimationFrame(loop);
    const on = RL.online && document.getElementById('s-con').classList.contains('on');
    const gp = [...navigator.getGamepads()].find(g => g && g.connected);
    if (!on || !gp) { if (was) { Object.keys(held).forEach(k => { if (held[k]) k.startsWith('mouse') ? btn(+k.slice(5), false) : key(k, false); }); was = false; } return; }
    if (!was) { was = true; toast('Manette détectée : elle pilote le PC'); if (RC.mode !== 'game') rcSetMode('game'); }
    const dz = v => Math.abs(v) < 0.22 ? 0 : v;
    const lx = dz(gp.axes[0] || 0), ly = dz(gp.axes[1] || 0), rx = dz(gp.axes[2] || 0), ry = dz(gp.axes[3] || 0);
    key('z', ly < -0.3); key('s', ly > 0.3); key('q', lx < -0.3); key('d', lx > 0.3);
    if (rx || ry) RL.send({ t: 'r', dx: Math.round(rx * Math.abs(rx) * 22), dy: Math.round(ry * Math.abs(ry) * 22) });
    const B = i => !!(gp.buttons[i] && (gp.buttons[i].pressed || gp.buttons[i].value > 0.4));
    btn(0, B(7)); btn(1, B(6));
    for (const [i, k] of Object.entries(MAP)) key(k, B(+i));
  }
  addEventListener('gamepadconnected', () => { if (!raf) loop(); });
  addEventListener('gamepaddisconnected', () => {});
})();

/* appairage : dès que les 6 chiffres sont tapés, on relie */
(function () { const i = document.getElementById('su-code'); if (!i) return; i.addEventListener('input', () => { const d = i.value.replace(/\D/g, '').slice(0, 6); if (i.value !== d) i.value = d; if (d.length === 6 && !pair.busy) { pair.busy = true; setTimeout(() => { pair().finally(() => { pair.busy = false; }); }, 250); } }); })();

/* ---------- envoyer des fichiers du téléphone vers le PC ---------- */
async function sendFiles(files) {
  if (!RL.online) return toast('PC hors ligne');
  const CH = 45000;
  for (const f of files) {
    const id = Math.random().toString(36).slice(2, 9), n = Math.max(1, Math.ceil(f.size / CH));
    const b64 = async i => { const u = new Uint8Array(await f.slice(i * CH, Math.min(f.size, (i + 1) * CH)).arrayBuffer()); let s = ''; for (let k = 0; k < u.length; k += 8192) s += String.fromCharCode.apply(null, u.subarray(k, k + 8192)); return btoa(s); };
    const put = async (i, done) => RL.cmd({ t: 'fswrite', id, dir: FS.dir || null, name: f.name, off: i * CH, data: await b64(i), done });
    try {
      if (n === 1) { const r = await put(0, true); if (r == null) { toast('Mets à jour Rubby OS sur le PC pour envoyer des fichiers'); return; } toast('Envoyé : ' + f.name); continue; }
      const r0 = await put(0, false); if (r0 == null) { toast('Mets à jour Rubby OS sur le PC pour envoyer des fichiers'); return; }
      let next = 1, sent = 1; const worker = async () => { while (next < n - 1) { const i = next++; await put(i, false); sent++; if (sent % 8 === 0) toast(`Envoi de ${f.name}… ${Math.round(sent / n * 100)} %`); } };
      await Promise.all([worker(), worker(), worker(), worker()]);
      await put(n - 1, true); toast('Envoyé : ' + f.name);
    } catch (e) { toast('Échec de l’envoi : ' + e.message); return; }
  }
  if (document.getElementById('s-file').classList.contains('on') && FS.dir) loadFiles(FS.dir);
}
(function () {
  const sec = document.getElementById('s-file'); if (!sec) return;
  const box = document.createElement('div'); box.style.cssText = 'margin-top:10px';
  box.innerHTML = '<label class="btn acc" style="cursor:pointer">⬆︎ Envoyer des fichiers vers le PC<input type="file" multiple hidden id="upFiles"></label><p class="sub" style="margin:8px 2px 0">Ils arrivent dans le dossier ouvert ci-dessus, ou sinon dans Téléchargements › Rubby sur le PC.</p>';
  sec.appendChild(box);
  box.querySelector('#upFiles').addEventListener('change', e => { const fs = [...e.target.files]; e.target.value = ''; if (fs.length) sendFiles(fs); });
})();
window.RL_READY = true;

/* iPhone + QR ouvert dans Safari : page claire, au-dessus de tout (même de l’écran de connexion) */
(function () { const m = location.hash.match(/code=(\d{6})/); if (!m || !/iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.standalone || matchMedia('(display-mode: standalone)').matches) return;
  const c = m[1].replace(/(\d{3})(\d{3})/, '$1 $2');
  const go = () => { if (document.getElementById('rbIosPair')) return; const d = document.createElement('div'); d.id = 'rbIosPair';
    d.style.cssText = 'position:fixed;inset:0;z-index:99999;background:radial-gradient(120% 80% at 50% 0%,#2a1430,#0e0810 70%);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:28px;text-align:center;font-family:-apple-system,system-ui,sans-serif';
    d.innerHTML = `<div style="font-size:46px">📱➜💻</div><h2 style="margin:0;font-size:24px">Relie ton PC depuis l’app Rubby</h2>
      <p style="margin:0;opacity:.75;line-height:1.5;max-width:340px">Sur iPhone, Safari et l’app Rubby de ton écran d’accueil sont séparés. Pour que ton téléphone pilote ton PC :</p>
      <ol style="text-align:left;line-height:1.7;max-width:340px;margin:0;padding-left:22px"><li>Ferme Safari</li><li>Ouvre <b>Rubby</b> depuis l’<b>icône de ton écran d’accueil</b></li><li>Touche <b>Relier mon PC</b> et tape ce code :</li></ol>
      <div style="font-size:42px;font-weight:800;letter-spacing:.14em;background:rgba(255,255,255,.08);padding:10px 22px;border-radius:16px">${c}</div>
      <p style="margin:0;opacity:.6;font-size:13px;max-width:340px">Pas encore l’icône ? Touche <b>Partager</b> ⬆️ puis <b>Sur l’écran d’accueil</b>, ouvre-la, connecte-toi, puis tape le code.</p>
      <button id="rbIosHere" style="border:0;background:transparent;color:#ff8fb1;font-size:14px;margin-top:6px">Continuer quand même dans Safari</button>`;
    document.body.appendChild(d); d.querySelector('#rbIosHere').onclick = () => d.remove(); };
  if (document.body) go(); else addEventListener('DOMContentLoaded', go); })();
/* « prends la main sur mon PC » demandé à Rubby : on ouvre directement la prise en main */
if (location.hash === '#controle') { history.replaceState(null, '', location.pathname + location.search); setTimeout(() => { try { go('con'); } catch (e) {} }, 1500); }

/* ---------- Clavier physique quand on prend la main depuis un ordinateur ---------- */
(function () {
  const DESKTOP = matchMedia('(pointer:fine)').matches && !('ontouchstart' in window);
  if (!DESKTOP) return;                                   /* sur mobile, on garde le clavier tactile */
  const NAMED = { Enter: 1, Backspace: 1, Tab: 1, Escape: 1, Delete: 1, Home: 1, End: 1, PageUp: 1, PageDown: 1, Insert: 1, ArrowLeft: 1, ArrowUp: 1, ArrowRight: 1, ArrowDown: 1, F1: 1, F2: 1, F3: 1, F4: 1, F5: 1, F6: 1, F7: 1, F8: 1, F9: 1, F10: 1, F11: 1, F12: 1 };
  function active() { const c = document.getElementById('s-con'); return c && c.classList.contains('on') && typeof RL !== 'undefined' && RL.online; }
  document.addEventListener('keydown', e => {
    if (!active()) return;
    const t = e.target; if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && t.id !== 'rkbd') return;  /* ne pas voler les champs de l'appli */
    const mods = []; if (e.ctrlKey) mods.push('Control'); if (e.altKey) mods.push('Alt'); if (e.metaKey) mods.push('Meta'); if (e.shiftKey) mods.push('Shift');
    const base = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (mods.length && !['Control', 'Alt', 'Meta', 'Shift'].includes(e.key)) { RL.send({ t: 'combo', keys: mods.concat([base]) }); e.preventDefault(); return; }
    if (e.key.length === 1) { RL.send({ t: 'txt', s: e.key }); e.preventDefault(); return; }
    if (NAMED[e.key]) { RL.send({ t: 'k', k: e.key }); e.preventDefault(); }
  }, true);
})();
