/* App : YouTube — lecteur intégré officiel (youtube-nocookie.com/embed) quand
   l'hébergement l'autorise, recherche transmise à YouTube dans un vrai onglet
   (l'API de recherche nécessite une clé), lecture directe d'un lien collé.
   Aucune connexion à un compte : le visiteur n'est jamais présenté comme connecté. */
{
const N = window.NOVA, esc = N.esc;
const PICKS = [
  { id: 'aqz-KE-bpKQ', t: 'Big Buck Bunny (court métrage libre)', c: 'Blender Foundation' },
  { id: 'eRsGyueVLvQ', t: 'Sintel (court métrage libre)', c: 'Blender Foundation' },
  { id: 'WhWc3b3KhnY', t: 'Spring (court métrage libre)', c: 'Blender Foundation' },
  { id: 'jNQXAC9IVRw', t: 'Me at the zoo — première vidéo publiée sur YouTube', c: 'jawed' }
];
const FRAMED = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
const parseId = s => { s = (s || '').trim(); const m = /(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/.exec(s); if (m) return m[1]; return /^[\w-]{11}$/.test(s) ? s : null; };
const hist = () => (N.storage.get('yt', {}).history || []);
N.app({ id: 'youtube', name: 'YouTube', icon: 'video', color: '#b91c1c', cat: 'Multimédia', single: true, w: 960, h: 620, size: '24 Mo',
  desc: 'Regardez de vraies vidéos YouTube grâce au lecteur intégré officiel, ou recherchez sur YouTube.',
  note: 'Utilise le lecteur intégré officiel de YouTube quand la page qui l’héberge l’autorise ; sinon la vidéo s’ouvre sur youtube.com. Aucun compte n’est connecté.',
  launch(win) {
    win.body.innerHTML = `<div class="nv-yt"><div class="nv-yth"><span class="nv-ytl"><i style="background:var(--acc)">${N.ic('play')}</i>Lecteur YouTube</span>
      <form class="nv-url" data-f style="flex:1;max-width:560px;height:36px">${N.ic('search', 16)}<input data-q placeholder="Rechercher, ou coller un lien YouTube" aria-label="Rechercher ou coller un lien YouTube"></form><button class="nv-btn sm" data-home>Accueil</button></div>
      <div class="nv-demo">${N.ic('info', 14)}<span>Non connecté — aucune connexion à un compte YouTube. La recherche s’ouvre sur youtube.com.</span></div><div class="nv-ytb" data-b></div></div>`;
    const b = win.body.querySelector('[data-b]');
    const card = v => `<button class="nv-ytc" data-play="${esc(v.id)}" data-t="${esc(v.t)}"><div class="nv-ytt"><div class="ph" style="background:linear-gradient(135deg,hsl(${N.hash(v.id) % 360} 50% 30%),#111)">${N.ic('play', 34)}</div><img alt="" loading="lazy" data-thumb="${esc(v.id)}"></div><b>${esc(v.t)}</b><small>${esc(v.c || 'Lien ajouté')}</small></button>`;
    const thumbs = () => b.querySelectorAll('[data-thumb]').forEach(img => { img.addEventListener('error', () => img.remove(), { once: true }); img.src = `https://i.ytimg.com/vi/${img.dataset.thumb}/hqdefault.jpg`; });
    function home() {
      win.setTitle('YouTube'); const h = hist();
      b.innerHTML = `<h3 style="margin:0 0 10px">Sélection</h3><p class="nv-mut" style="margin:0 0 12px">Courts métrages libres et vidéos publiques, lus avec le lecteur officiel.</p><div class="nv-ytg">${PICKS.map(card).join('')}</div>
        ${h.length ? `<h3 style="margin:22px 0 10px">Récemment regardées</h3><div class="nv-ytg">${h.slice(0, 8).map(v => card({ id: v.id, t: v.t, c: new Date(v.at).toLocaleDateString('fr-FR') })).join('')}</div>` : ''}`;
      thumbs();
    }
    function play(id, t) {
      const title = t || 'Vidéo YouTube', watch = `https://www.youtube.com/watch?v=${id}`;
      if (FRAMED) { win.setTitle(title + ' — YouTube'); b.innerHTML = `<div class="nv-card" style="max-width:720px;margin:20px auto;text-align:center"><div style="width:72px;height:72px;margin:0 auto 10px;border-radius:18px;display:grid;place-items:center;background:#b91c1c;color:#fff">${N.ic('play', 34)}</div><h3 style="margin:0 0 8px">${esc(title)}</h3><p class="nv-mut">Ici, dans l’aperçu Claude, la page est protégée : elle bloque tous les lecteurs vidéo externes, y compris celui de YouTube. Dans la <b>version locale de Rubby OS</b> (le zip, lancé avec « Lancer Rubby OS »), la vidéo se lit directement dans cette fenêtre.</p><div class="nv-row" style="justify-content:center;gap:8px;flex-wrap:wrap"><a class="nv-btn pri" href="${watch}" target="_blank" rel="noopener noreferrer">Regarder sur youtube.com ↗</a><button class="nv-btn" data-home>Retour</button></div></div>`; return; }
      const d = N.storage.get('yt', {}); d.history = [{ id, t: title, at: Date.now() }].concat((d.history || []).filter(v => v.id !== id)).slice(0, 30); if (N.settings.get('privacy.history')) N.storage.set('yt', d);
      win.setTitle(title + ' — YouTube');
      b.innerHTML = `<div class="nv-ytp" data-player></div><div style="max-width:960px;margin:12px auto 0"><h3 style="margin:0 0 6px">${esc(title)}</h3><div class="nv-row" style="flex-wrap:wrap"><a class="nv-btn" href="${watch}" target="_blank" rel="noopener noreferrer">Regarder sur youtube.com ↗</a><button class="nv-btn" data-copy="${watch}">Copier le lien</button><button class="nv-btn" data-home>‹ Retour</button></div></div>`;
      const p = b.querySelector('[data-player]'), fr = document.createElement('iframe');
      fr.src = `https://www.youtube-nocookie.com/embed/${id}?rel=0`; fr.title = title; fr.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture'; fr.allowFullscreen = true; fr.referrerPolicy = 'strict-origin-when-cross-origin';
      const fallback = () => { p.innerHTML = `<div style="position:absolute;inset:0;display:grid;place-items:center;text-align:center;padding:20px;color:#fff"><div>${N.ic('shield', 40)}<p style="margin:10px 0">Cette page n’autorise pas le lecteur intégré de YouTube.</p><a class="nv-btn pri" href="${watch}" target="_blank" rel="noopener noreferrer">Regarder sur youtube.com ↗</a></div></div>`; };
      const onV = e => { if (/youtube/.test(e.blockedURI || '')) fallback(); }; document.addEventListener('securitypolicyviolation', onV); win.on('close', () => document.removeEventListener('securitypolicyviolation', onV));
      p.appendChild(fr);
    }
    function search(q) {
      const id = parseId(q); if (id) return play(id, 'Vidéo YouTube');
      const ql = q.toLowerCase(), loc = PICKS.concat(hist().map(v => ({ id: v.id, t: v.t, c: 'Historique' }))).filter((v, i, a) => a.findIndex(x => x.id === v.id) === i && v.t.toLowerCase().includes(ql));
      win.setTitle('« ' + q + ' » — YouTube');
      b.innerHTML = `<div class="nv-card" style="max-width:720px"><h4>Rechercher « ${esc(q)} » sur YouTube</h4><p class="nv-mut">La recherche YouTube ne peut pas être affichée ici (elle demande une clé d’API et refuse l’intégration). Les résultats s’ouvrent dans un vrai onglet ; collez ensuite le lien d’une vidéo ici pour la regarder dans le lecteur.</p><a class="nv-btn pri" href="https://www.youtube.com/results?search_query=${encodeURIComponent(q)}" target="_blank" rel="noopener noreferrer">Voir les résultats sur youtube.com ↗</a></div>
        ${loc.length ? `<h3 style="margin:18px 0 10px">Dans votre sélection et votre historique</h3><div class="nv-ytg">${loc.map(card).join('')}</div>` : ''}`;
      thumbs();
    }
    win.body.addEventListener('submit', e => { e.preventDefault(); const q = win.body.querySelector('[data-q]').value.trim(); if (q) search(q); });
    win.body.addEventListener('click', e => {
      const p = e.target.closest('[data-play]'); if (p) return play(p.dataset.play, p.dataset.t);
      if (e.target.closest('[data-home]')) return home();
      const c = e.target.closest('[data-copy]'); if (c) navigator.clipboard.writeText(c.dataset.copy).then(() => N.notify({ title: 'Lien copié', app: 'youtube' }), () => N.notify({ title: 'Copie impossible', body: c.dataset.copy }));
    });
    home();
  } });
}
