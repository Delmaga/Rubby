/* App : Instagram (démo) — interface inspirée de l'application, avec des
   profils et publications FICTIFS générés localement. Aucune connexion au
   service réel ; les interactions (j'aime, commentaires, enregistrements,
   publications) sont conservées localement. */
{
const N = window.NOVA, esc = N.esc;
const USERS = [['lea.voyage', 'Léa M.', 'Voyages, lumière et cafés', 200], ['atelier.bois', 'Atelier Bois', 'Mobilier fait main à Bayonne', 30], ['chef_marco', 'Marco', 'Cuisine de saison', 10], ['pixel.nora', 'Nora', 'Illustration et pixel art', 280], ['rando.pyrenees', 'Rando Pyrénées', 'Sentiers et sommets', 140], ['studio.ondes', 'Studio Ondes', 'Musique et festivals', 320]];
const CAPS = ['Lumière du matin sur la côte', 'Nouvelle pièce terminée cette semaine', 'Le plat du jour : simple et généreux', 'Esquisse du soir, palette pastel', 'Lever de soleil à 2 000 m', 'Répétition avant la scène', 'Couleurs d’automne', 'Petit détail, grand effet', 'Retour au calme', 'Carnet de route, jour 3', 'Essai de composition', 'On prépare quelque chose…'];
const POSTS = Array.from({ length: 14 }, (_, i) => { const u = USERS[i % USERS.length]; const r = N.rng('ig' + i); return { id: 'p' + i, u: u[0], seed: 'ig-' + u[0] + '-' + i, cap: CAPS[i % CAPS.length], loc: ['Biarritz', 'Bayonne', 'Saint-Jean-de-Luz', 'Pau', 'Hendaye', 'Bilbao'][i % 6], likes: 40 + Math.floor(r() * 900), h: 1 + i * 3, com: [[USERS[(i + 2) % 6][0], 'Superbe !'], [USERS[(i + 4) % 6][0], 'J’adore les couleurs']] }; });
const st = () => Object.assign({ liked: {}, saved: {}, comments: {}, mine: [], follow: {} }, N.storage.get('social', {}));
const save = s => N.storage.set('social', s);
const user = u => USERS.find(x => x[0] === u) || ['vous', N.settings.get('sys.user') + ' (vous)', 'Profil local de démonstration', 0];
const av = (u, s = 34) => { const x = user(u); return `<i class="nv-av" style="width:${s}px;height:${s}px;font-size:${s * .42}px;background:linear-gradient(135deg,hsl(${x[3]} 70% 55%),hsl(${x[3] + 50} 70% 45%))">${esc(x[1][0])}</i>`; };
const imgOf = p => p.data || N.svgURL(N.art(p.seed, 600, 600));
const ago = h => h < 24 ? `il y a ${h} h` : `il y a ${Math.round(h / 24)} j`;

N.app({ id: 'instagram', name: 'Instagram (démo)', icon: 'camera', color: '#a21caf', cat: 'Social', single: true, w: 520, h: 720, size: '31 Mo',
  desc: 'Démonstration inspirée d’Instagram : fil d’actualité, stories, profils et publications fictifs.',
  note: 'Contenus 100 % fictifs, générés sur votre appareil. Aucun lien avec Instagram ni avec un compte réel.',
  launch(win) {
    let tab = 'feed', prof = null;
    win.body.innerHTML = `<div class="nv-soc" style="position:relative"><div class="nv-demo">${N.ic('info', 14)}<span>Démo inspirée d’Instagram — profils et publications fictifs.</span><a href="https://www.instagram.com" target="_blank" rel="noopener noreferrer">Ouvrir instagram.com ↗</a></div><div class="nv-ig" data-c></div>
      <nav class="nv-ign">${[['feed', 'home', 'Accueil'], ['explore', 'search', 'Explorer'], ['new', 'plus', 'Publier'], ['me', 'user', 'Profil']].map(([k, ic, l]) => `<button class="nv-ib" data-tab="${k}" aria-label="${l}" title="${l}">${N.ic(ic)}</button>`).join('')}</nav></div>`;
    const c = win.body.querySelector('[data-c]'), root = win.body.firstElementChild;
    const all = () => st().mine.map(m => Object.assign({ u: 'vous', likes: 0, com: [], loc: '' }, m)).concat(POSTS);
    const post = p => { const s = st(), liked = s.liked[p.id], saved = s.saved[p.id], n = p.likes + (liked ? 1 : 0), com = p.com.length + (s.comments[p.id] || []).length;
      return `<article class="nv-post" data-post="${p.id}"><div class="nv-ph">${av(p.u)}<span style="flex:1"><button data-prof="${p.u}">${esc(p.u)}</button><small class="nv-mut" style="display:block">${esc(p.loc || '')}</small></span></div>
        <div class="nv-pimg" data-dbl="${p.id}"><img src="${imgOf(p)}" alt="Publication de ${esc(p.u)}"></div>
        <div class="nv-pa"><button class="nv-ib ${liked ? 'liked' : ''}" data-like="${p.id}" aria-label="J’aime" aria-pressed="${!!liked}">${N.ic('heart')}</button><button class="nv-ib" data-com="${p.id}" aria-label="Commenter">${N.ic('chat')}</button><button class="nv-ib" data-share="${p.id}" aria-label="Partager">${N.ic('send')}</button><span style="flex:1"></span><button class="nv-ib ${saved ? 'saved' : ''}" data-save="${p.id}" aria-label="Enregistrer" aria-pressed="${!!saved}">${N.ic('bookmark')}</button></div>
        <div class="nv-pt"><p><b>${n.toLocaleString('fr-FR')} J’aime</b></p><p><b>${esc(p.u)}</b> ${esc(p.cap)}</p>${com ? `<p><button class="nv-link" style="padding:0;color:var(--mut)" data-com="${p.id}">Voir les ${com} commentaires</button></p>` : ''}<p class="nv-mut" style="font-size:11.5px">${p.h != null ? ago(p.h) : 'à l’instant'}</p></div></article>`; };
    const grid = list => `<div class="nv-igg">${list.map(p => `<button data-open="${p.id}" aria-label="Publication de ${esc(p.u)}"><img src="${imgOf(p)}" alt=""></button>`).join('')}</div>`;
    function draw() {
      win.body.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === tab));
      const s = st();
      if (tab === 'feed') c.innerHTML = `<div class="nv-igc"><div class="nv-stories">${USERS.map(u => `<button class="nv-story" data-story="${u[0]}">${av(u[0], 58)}<span>${esc(u[0].split('.')[0])}</span></button>`).join('')}</div>${all().map(post).join('')}</div>`;
      if (tab === 'explore') c.innerHTML = `<div class="nv-igc"><div style="padding:10px"><div class="nv-url">${N.ic('search', 16)}<input data-sq placeholder="Rechercher un profil (fictif)" aria-label="Rechercher un profil"></div><div class="nv-sl" data-sr style="margin-top:6px"></div></div>${grid(all().slice().sort((a, b) => N.hash(a.id) - N.hash(b.id)))}</div>`;
      if (tab === 'new') c.innerHTML = `<div class="nv-igc" style="padding:16px"><h3 style="margin:0 0 10px">Nouvelle publication</h3><div class="nv-pimg" style="border-radius:12px" data-prev><img alt="Aperçu" src="${N.svgURL(N.art('new-' + (s.mine.length), 600, 600))}"></div>
        <div class="nv-row" style="flex-wrap:wrap;margin:10px 0"><button class="nv-btn" data-regen>Autre illustration</button><label class="nv-btn">${N.ic('upload', 16)}Importer une image<input type="file" accept="image/*" data-file hidden></label></div>
        <label class="nv-lbl">Légende<textarea class="nv-in" data-cap rows="3" maxlength="300" placeholder="Écrivez une légende…"></textarea></label><button class="nv-btn pri" data-pub style="width:100%">Publier (localement)</button><p class="nv-mut" style="font-size:12px">La publication reste sur cet appareil, dans cette démonstration.</p></div>`;
      if (tab === 'me' || tab === 'prof') { const u = tab === 'me' ? 'vous' : prof, x = user(u), mine = all().filter(p => p.u === u), fol = s.follow[u];
        c.innerHTML = `<div class="nv-igc"><div class="nv-prof">${av(u, 80)}<div style="flex:1"><h3 style="margin:0">${esc(u)}</h3><p style="margin:2px 0">${esc(x[1])}</p><p class="nv-mut" style="margin:0 0 8px;font-size:13px">${esc(x[2])}</p><p style="margin:0;font-size:13px"><b>${mine.length}</b> publications · <b>${(N.hash(u) % 900) + 100 + (fol ? 1 : 0)}</b> abonnés</p>${u !== 'vous' ? `<button class="nv-btn ${fol ? '' : 'pri'} sm" data-follow="${u}" style="margin-top:8px">${fol ? 'Abonné' : 'S’abonner'}</button>` : ''}</div></div>
          ${grid(mine)}${u === 'vous' ? `<h4 style="padding:0 12px">Enregistrés</h4>${grid(all().filter(p => s.saved[p.id]))}` : ''}${!mine.length && u === 'vous' ? '<p class="nv-mut" style="padding:12px">Vous n’avez rien publié. Essayez l’onglet Publier.</p>' : ''}</div>`; }
      if (tab === 'one') c.innerHTML = `<div class="nv-igc"><button class="nv-link" data-tab="feed">‹ Retour</button>${post(all().find(p => p.id === prof))}</div>`;
    }
    function comments(id) {
      const p = all().find(x => x.id === id), s = st(), list = p.com.map(([u, t]) => ({ u, t })).concat(s.comments[id] || []);
      root.querySelectorAll('.nv-sheet').forEach(x => x.remove());
      root.insertAdjacentHTML('beforeend', `<div class="nv-sheet" role="dialog" aria-label="Commentaires"><div class="nv-sh" style="padding:10px 14px;border-bottom:1px solid var(--line)"><b>Commentaires</b><button class="nv-ib" data-closesheet aria-label="Fermer">${N.ic('x')}</button></div><div>${list.map(m => `<p style="display:flex;gap:8px;align-items:flex-start">${av(m.u, 26)}<span><b>${esc(m.u)}</b> ${esc(m.t)}</span></p>`).join('')}</div><form data-cf="${id}"><input class="nv-in" placeholder="Ajouter un commentaire…" maxlength="200" aria-label="Commentaire"><button class="nv-btn pri">Publier</button></form></div>`);
      root.querySelector('.nv-sheet input').focus();
    }
    function story(u) {
      const list = USERS.map(x => x[0]); let i = list.indexOf(u), t0 = 0, raf = 0;
      const ov = document.createElement('div'); ov.style.cssText = 'position:absolute;inset:0;z-index:6;background:#000;display:flex;flex-direction:column;color:#fff'; root.appendChild(ov);
      const show = () => { const uu = list[i], p = all().filter(x => x.u === uu)[0]; ov.innerHTML = `<div style="height:3px;margin:8px;background:#ffffff40;border-radius:2px"><i data-bar style="display:block;height:100%;width:0;background:#fff;border-radius:2px"></i></div><div class="nv-ph">${av(uu, 30)}<b>${esc(uu)}</b><span style="flex:1"></span><button class="nv-ib" data-x aria-label="Fermer la story" style="color:#fff">${N.ic('x')}</button></div><div style="flex:1;display:grid;place-items:center;cursor:pointer" data-nx><img src="${imgOf(p)}" alt="Story de ${esc(uu)}" style="max-width:100%;max-height:100%"></div>`; t0 = performance.now(); };
      const end = () => { cancelAnimationFrame(raf); ov.remove(); };
      const step = now => { const k = (now - t0) / 5000, bar = ov.querySelector('[data-bar]'); if (bar) bar.style.width = Math.min(100, k * 100) + '%'; if (k >= 1) { i++; if (i >= list.length) return end(); show(); } raf = requestAnimationFrame(step); };
      ov.addEventListener('click', e => { if (e.target.closest('[data-x]')) return end(); if (e.target.closest('[data-nx]')) { i++; if (i >= list.length) return end(); show(); } });
      show(); raf = requestAnimationFrame(step); win.on('close', () => cancelAnimationFrame(raf));
    }
    const like = (id, force) => { const s = st(); s.liked[id] = force ?? !s.liked[id]; if (!s.liked[id]) delete s.liked[id]; save(s); const el = c.querySelector(`[data-post="${id}"]`); if (el) el.outerHTML = post(all().find(p => p.id === id)); };
    win.body.addEventListener('click', e => {
      const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab; c.scrollTop = 0; draw(); return; }
      const l = e.target.closest('[data-like]'); if (l) return like(l.dataset.like);
      const sv = e.target.closest('[data-save]'); if (sv) { const s = st(); s.saved[sv.dataset.save] = !s.saved[sv.dataset.save]; if (!s.saved[sv.dataset.save]) delete s.saved[sv.dataset.save]; save(s); const el = c.querySelector(`[data-post="${sv.dataset.save}"]`); if (el) el.outerHTML = post(all().find(p => p.id === sv.dataset.save)); return; }
      const cm = e.target.closest('[data-com]'); if (cm) return comments(cm.dataset.com);
      if (e.target.closest('[data-closesheet]')) return root.querySelector('.nv-sheet').remove();
      const sh = e.target.closest('[data-share]'); if (sh) { const p = all().find(x => x.id === sh.dataset.share); navigator.clipboard.writeText(`${p.u} : ${p.cap} (publication de démonstration)`).then(() => N.notify({ title: 'Légende copiée', body: 'Publication fictive : aucun lien réel à partager.', app: 'instagram' }), () => N.notify({ title: 'Copie impossible', app: 'instagram' })); return; }
      const pr = e.target.closest('[data-prof]'); if (pr) { if (pr.dataset.prof === 'vous') tab = 'me'; else { tab = 'prof'; prof = pr.dataset.prof; } c.scrollTop = 0; draw(); return; }
      const op = e.target.closest('[data-open]'); if (op) { tab = 'one'; prof = op.dataset.open; c.scrollTop = 0; draw(); return; }
      const fo = e.target.closest('[data-follow]'); if (fo) { const s = st(); s.follow[fo.dataset.follow] = !s.follow[fo.dataset.follow]; save(s); draw(); return; }
      const so = e.target.closest('[data-story]'); if (so) return story(so.dataset.story);
      if (e.target.closest('[data-regen]')) { c.querySelector('[data-prev] img').src = N.svgURL(N.art('new-' + Math.random(), 600, 600)); c.querySelector('[data-prev]').dataset.seed = ''; return; }
      if (e.target.closest('[data-pub]')) { const s = st(), img = c.querySelector('[data-prev] img').src, cap = c.querySelector('[data-cap]').value.trim() || 'Nouvelle publication'; const p = { id: 'm' + Date.now(), cap, h: null }; if (img.startsWith('data:image/svg')) p.data = img; else p.data = img; s.mine.unshift(p); try { save(s); } catch (er) {} tab = 'me'; draw(); N.notify({ title: 'Publication ajoutée', body: 'Visible sur votre profil local.', app: 'instagram' }); }
    });
    win.body.addEventListener('dblclick', e => { const d = e.target.closest('[data-dbl]'); if (!d) return; like(d.dataset.dbl, true); const el = c.querySelector(`[data-dbl="${d.dataset.dbl}"]`); if (el) { el.insertAdjacentHTML('beforeend', `<i class="nv-heartpop">${N.ic('heart')}</i>`); setTimeout(() => el.querySelector('.nv-heartpop')?.remove(), 800); } });
    win.body.addEventListener('submit', e => { const f = e.target.closest('[data-cf]'); if (!f) return; e.preventDefault(); const v = f.querySelector('input').value.trim(); if (!v) return; const s = st(); (s.comments[f.dataset.cf] = s.comments[f.dataset.cf] || []).push({ u: 'vous', t: v }); save(s); comments(f.dataset.cf); const el = c.querySelector(`[data-post="${f.dataset.cf}"]`); if (el) el.outerHTML = post(all().find(p => p.id === f.dataset.cf)); });
    win.body.addEventListener('input', e => { if (!e.target.matches('[data-sq]')) return; const q = e.target.value.toLowerCase().trim(); c.querySelector('[data-sr]').innerHTML = q ? USERS.filter(u => (u[0] + u[1]).toLowerCase().includes(q)).map(u => `<button data-prof="${u[0]}">${av(u[0], 30)}<span>${esc(u[0])}<small>${esc(u[1])}</small></span></button>`).join('') || '<p class="nv-mut">Aucun profil.</p>' : ''; });
    win.body.addEventListener('change', e => { if (!e.target.matches('[data-file]')) return; const f = e.target.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => { const im = new Image(); im.onload = () => { const cv = document.createElement('canvas'), k = Math.min(1, 720 / Math.max(im.width, im.height)); cv.width = im.width * k; cv.height = im.height * k; cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); c.querySelector('[data-prev] img').src = cv.toDataURL('image/jpeg', .8); }; im.src = rd.result; }; rd.readAsDataURL(f); });
    draw();
  } });
}
