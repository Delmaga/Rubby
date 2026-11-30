/* App : TikTok (démo) — flux vertical de clips de démonstration animés
   (générés localement, fictifs), navigation par défilement, flèches et
   boutons, mentions j'aime/commentaires/partage. Une vidéo TikTok publique
   peut être intégrée via le lecteur officiel quand la page l'autorise. */
{
const N = window.NOVA, esc = N.esc;
const CSS = `.tk-sun{position:absolute;left:50%;width:46%;aspect-ratio:1;border-radius:50%;background:radial-gradient(#ffe08a,#ff8a3d);transform:translateX(-50%);animation:tkrise 6s ease-in-out infinite alternate;filter:drop-shadow(0 0 40px #ff9a3d)}
@keyframes tkrise{from{bottom:-30%}to{bottom:38%}}
.tk-ball{position:absolute;bottom:10%;width:16%;aspect-ratio:1;border-radius:50%;animation:tkbounce 1.1s cubic-bezier(.3,0,.7,1) infinite alternate}
@keyframes tkbounce{to{transform:translateY(-260%)}}
.tk-wave{position:absolute;left:-50%;width:200%;height:40%;bottom:0;animation:tkwave 5s linear infinite}
@keyframes tkwave{to{transform:translateX(25%)}}
.tk-word{position:absolute;left:8%;right:8%;text-align:center;font-weight:900;font-size:clamp(22px,7cqh,64px);line-height:1;color:#fff;opacity:0;animation:tkword 4.5s infinite}
@keyframes tkword{0%,8%{opacity:0;transform:scale(.6)}14%,30%{opacity:1;transform:scale(1)}36%,100%{opacity:0;transform:scale(1.15)}}
.tk-sq{position:absolute;left:50%;top:50%;border:4px solid #fff;animation:tkspin 6s linear infinite}
@keyframes tkspin{to{transform:translate(-50%,-50%) rotate(360deg)}}
.tk-drop{position:absolute;top:-10%;width:2px;height:12%;background:linear-gradient(transparent,#9fd8ff);animation:tkrain .9s linear infinite}
@keyframes tkrain{to{transform:translateY(1000%)}}
.tk-conf{position:absolute;top:-5%;width:3%;aspect-ratio:1/2;animation:tkfall 3s linear infinite}
@keyframes tkfall{to{transform:translateY(2200%) rotate(720deg)}}
.tk-eq{position:absolute;bottom:18%;width:8%;border-radius:6px 6px 0 0;animation:tkeq .6s ease-in-out infinite alternate;transform-origin:bottom}
@keyframes tkeq{from{transform:scaleY(.2)}to{transform:scaleY(1)}}`;
const sc = {
  sunrise: () => `<div class="sc" style="background:linear-gradient(#0f2b5b,#f08a5d 70%,#2b1d3a)"><div class="tk-sun"></div><div style="position:absolute;inset:auto 0 0;height:30%;background:#1c1530"></div></div>`,
  balls: () => `<div class="sc" style="background:#14213d">${['#fca311', '#e5e5e5', '#ff5d8f', '#3ddc97'].map((c, i) => `<i class="tk-ball" style="left:${10 + i * 22}%;background:${c};animation-delay:${i * .18}s"></i>`).join('')}</div>`,
  waves: () => `<div class="sc" style="background:linear-gradient(#89f7fe,#66a6ff)">${[0, 1, 2].map(i => `<svg class="tk-wave" viewBox="0 0 400 100" preserveAspectRatio="none" style="bottom:${-i * 8}%;animation-duration:${4 + i * 2}s;opacity:${.5 + i * .2}"><path d="M0 50 Q50 20 100 50 T200 50 T300 50 T400 50 V100 H0Z" fill="${['#2d6cdf', '#1b4fb3', '#0f3477'][i]}"/></svg>`).join('')}</div>`,
  words: () => `<div class="sc" style="background:linear-gradient(135deg,#8e2de2,#4a00e0);container-type:size">${['Ctrl + Z', 'annule', 'tout.', '(presque)'].map((w, i) => `<b class="tk-word" style="top:${36}%;animation-delay:${i * 1.1}s">${w}</b>`).join('')}</div>`,
  squares: () => `<div class="sc" style="background:#111">${[30, 50, 70, 90].map((s, i) => `<i class="tk-sq" style="width:${s}%;aspect-ratio:1;border-color:hsl(${i * 60 + 180} 90% 60%);animation-duration:${4 + i * 2}s;animation-direction:${i % 2 ? 'reverse' : 'normal'}"></i>`).join('')}</div>`,
  rain: () => `<div class="sc" style="background:linear-gradient(#1f2a38,#3b4a5c)">${Array.from({ length: 28 }, (_, i) => `<i class="tk-drop" style="left:${(i * 37) % 100}%;animation-delay:${(i * .13) % .9}s;animation-duration:${.6 + (i % 5) * .1}s"></i>`).join('')}</div>`,
  confetti: () => `<div class="sc" style="background:#fff4e6">${Array.from({ length: 30 }, (_, i) => `<i class="tk-conf" style="left:${(i * 29) % 100}%;background:hsl(${i * 47} 85% 55%);animation-delay:${(i * .21) % 3}s;animation-duration:${2.4 + (i % 4) * .4}s"></i>`).join('')}</div>`,
  eq: () => `<div class="sc" style="background:radial-gradient(circle at 50% 80%,#ff3cac,#2b0a3d 70%)">${Array.from({ length: 9 }, (_, i) => `<i class="tk-eq" style="left:${6 + i * 10}%;height:${30 + (i * 17) % 40}%;background:hsl(${300 + i * 12} 90% 65%);animation-delay:${i * .07}s;animation-duration:${.4 + (i % 3) * .15}s"></i>`).join('')}</div>`
};
const CLIPS = [['sunrise', 'leve.tot', 'Le lever de soleil le plus calme de la semaine', 'Aube douce — démo', 12400], ['balls', 'physique.fun', 'Rebonds synchronisés (ou presque)', 'Ping-pong — démo', 8300], ['words', 'astuces.pc', 'L’astuce qui sauve tout le monde', 'Clavier — démo', 23100], ['waves', 'ocean.loop', 'Boucle parfaite, regardez jusqu’au bout', 'Marée — démo', 5400], ['eq', 'studio.ondes', 'Teaser du festival : la scène s’allume', 'Basses — démo', 17800], ['squares', 'geo.art', 'Hypnotique en 6 secondes', 'Spirale — démo', 9100], ['rain', 'pluie.douce', 'Bruit de pluie pour travailler', 'Pluie — démo', 3300], ['confetti', 'fete.ici', 'Quand le site est enfin en ligne', 'Victoire — démo', 15600]];
const st = () => Object.assign({ liked: {}, follow: {}, comments: {}, embeds: [] }, N.storage.get('tiktok', {}));
const save = s => N.storage.set('tiktok', s);
const fmt = n => n >= 1000 ? (n / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' k' : String(n);

N.app({ id: 'tiktok', name: 'TikTok (démo)', icon: 'music', color: '#0f172a', cat: 'Social', single: true, w: 460, h: 760, size: '42 Mo',
  desc: 'Démonstration inspirée de TikTok : flux vertical de clips animés fictifs, j’aime, commentaires, abonnements.',
  note: 'Les clips sont des animations de démonstration générées localement. Une vraie vidéo TikTok publique peut être intégrée par son lien quand la page l’autorise.',
  launch(win) {
    let feed = 'pour', muted = true, cur = 0, beat = 0, paused = new Set();
    win.body.innerHTML = `<style>${CSS}</style><div class="nv-tk"><div class="nv-demo" style="background:#f59e0b33;color:#fff;border-color:#ffffff22">${N.ic('info', 14)}<span>Démo inspirée de TikTok — clips fictifs.</span><a href="https://www.tiktok.com" target="_blank" rel="noopener noreferrer">Ouvrir tiktok.com ↗</a></div>
      <div style="position:relative;flex:1;min-height:0;display:flex;flex-direction:column"><div class="nv-tkt"><button data-feed="abos">Abonnements</button><button data-feed="pour">Pour toi</button></div><div class="nv-tkf" data-f tabindex="0" aria-label="Flux de clips"></div>
      <div class="nv-tknav"><button data-nav="-1" aria-label="Clip précédent">${N.ic('up', 18)}</button><button data-nav="1" aria-label="Clip suivant" style="transform:rotate(180deg)">${N.ic('up', 18)}</button><button data-mute aria-label="Son">${N.ic('mute', 18)}</button><button data-embed aria-label="Intégrer une vidéo TikTok">${N.ic('plus', 18)}</button></div></div></div>`;
    const root = win.body.querySelector('.nv-tk'), f = win.body.querySelector('[data-f]');
    const list = () => { const s = st(); const base = CLIPS.map((c, i) => ({ i, k: c[0], u: c[1], cap: c[2], snd: c[3], likes: c[4] })); const em = s.embeds.map((e, i) => ({ i: 'e' + i, embed: e, u: 'vidéo intégrée', cap: 'Vidéo TikTok publique', snd: 'Son original', likes: 0 })); const all = em.concat(base); return feed === 'abos' ? all.filter(c => s.follow[c.u]) : all; };
    function draw() {
      const s = st(), L = list(); win.body.querySelectorAll('[data-feed]').forEach(b => b.setAttribute('aria-pressed', b.dataset.feed === feed));
      f.innerHTML = L.map(c => { const liked = s.liked[c.i], com = (s.comments[c.i] || []).length;
        return `<section class="nv-clip" data-clip="${c.i}"><div class="nv-clipv">${c.embed ? `<iframe src="https://www.tiktok.com/embed/v2/${esc(c.embed)}" title="Vidéo TikTok" allow="encrypted-media; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" style="position:absolute;inset:0;width:100%;height:100%;border:0;background:#000"></iframe><a class="nv-btn pri sm" href="https://www.tiktok.com/video/${esc(c.embed)}" target="_blank" rel="noopener noreferrer" style="position:absolute;top:44px;left:10px;z-index:2">Ouvrir sur tiktok.com ↗</a>` : sc[c.k]()}
          <div class="nv-clipt"><b>@${esc(c.u)}</b>${esc(c.cap)}<div style="opacity:.85;margin-top:4px">${N.ic('music', 12).replace('<svg', '<svg style="display:inline;vertical-align:-1px"')} ${esc(c.snd)}</div></div>
          <div class="nv-rail"><button data-fol="${esc(c.u)}" aria-label="S’abonner"><i style="background:hsl(${N.hash(c.u) % 360} 60% 45%);font-weight:800;font-style:normal">${s.follow[c.u] ? '✓' : esc(c.u[0].toUpperCase())}</i></button><button data-like="${c.i}" class="${liked ? 'liked' : ''}" aria-label="J’aime" aria-pressed="${!!liked}"><i>${N.ic('heart')}</i>${fmt(c.likes + (liked ? 1 : 0))}</button><button data-com="${c.i}" aria-label="Commentaires"><i>${N.ic('chat')}</i>${com}</button><button data-share="${c.i}" aria-label="Partager"><i>${N.ic('send')}</i>Partager</button></div></div></section>`; }).join('') || `<section class="nv-clip"><p style="padding:30px;text-align:center">Abonnez-vous à des créateurs (bouton rond) pour remplir ce fil.</p></section>`;
      observe();
    }
    let io = null;
    function observe() { if (io) io.disconnect(); io = new IntersectionObserver(es => es.forEach(e => { const id = e.target.dataset.clip; if (e.isIntersecting && e.intersectionRatio > .6) { cur = [...f.children].indexOf(e.target); e.target.classList.toggle('nv-paused', paused.has(id)); } else e.target.classList.add('nv-paused'); }), { root: f, threshold: [0, .6, 1] }); [...f.children].forEach(c => io.observe(c)); }
    const go = d => { const el = f.children[Math.max(0, Math.min(f.children.length - 1, cur + d))]; if (el) el.scrollIntoView({ behavior: window.RT.reduced ? 'auto' : 'smooth' }); };
    function music(on) {
      clearInterval(beat); if (!on) return; const notes = [261.6, 329.6, 392, 523.3, 392, 329.6];
      let k = 0; beat = setInterval(() => { const c = N.sound.ac(), v = N.settings.get('sound.vol'); if (!c || !v) return; const o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.type = 'triangle'; o.frequency.value = notes[(k++ + cur) % notes.length] * (1 + (cur % 3) * .125); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.06 * v, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .28); o.connect(g).connect(c.destination); o.start(t); o.stop(t + .3); }, 300);
    }
    win.body.addEventListener('click', e => {
      const fd = e.target.closest('[data-feed]'); if (fd) { feed = fd.dataset.feed; draw(); f.scrollTop = 0; return; }
      const nv = e.target.closest('[data-nav]'); if (nv) return go(+nv.dataset.nav);
      const mu = e.target.closest('[data-mute]'); if (mu) { muted = !muted; mu.innerHTML = N.ic(muted ? 'mute' : 'vol', 18); music(!muted); N.notify({ title: muted ? 'Son coupé' : 'Son activé', body: 'Musique synthétisée de démonstration.', app: 'tiktok' }); return; }
      if (e.target.closest('[data-embed]')) return embedSheet();
      const lk = e.target.closest('[data-like]'); if (lk) { const s = st(); s.liked[lk.dataset.like] = !s.liked[lk.dataset.like]; if (!s.liked[lk.dataset.like]) delete s.liked[lk.dataset.like]; save(s); const sc0 = f.scrollTop; draw(); f.scrollTop = sc0; return; }
      const fo = e.target.closest('[data-fol]'); if (fo) { const s = st(); s.follow[fo.dataset.fol] = !s.follow[fo.dataset.fol]; save(s); const sc0 = f.scrollTop; draw(); f.scrollTop = sc0; return; }
      const sh = e.target.closest('[data-share]'); if (sh) { navigator.clipboard.writeText('Clip de démonstration — aucun lien public').then(() => N.notify({ title: 'Texte copié', body: 'Clip fictif : il n’existe pas de lien public.', app: 'tiktok' }), () => {}); return; }
      const cm = e.target.closest('[data-com]'); if (cm) return comments(cm.dataset.com);
      if (e.target.closest('[data-closesheet]')) return root.querySelector('.nv-sheet').remove();
      const clip = e.target.closest('.nv-clip'); if (clip && !e.target.closest('.nv-rail,a,iframe') && clip.dataset.clip) { const id = clip.dataset.clip; paused.has(id) ? paused.delete(id) : paused.add(id); clip.classList.toggle('nv-paused', paused.has(id)); }
    });
    function comments(id) {
      const s = st(), l = s.comments[id] || []; root.querySelectorAll('.nv-sheet').forEach(x => x.remove());
      root.insertAdjacentHTML('beforeend', `<div class="nv-sheet" style="color:var(--ink)"><div class="nv-sh" style="padding:10px 14px;border-bottom:1px solid var(--line)"><b>${l.length} commentaire(s)</b><button class="nv-ib" data-closesheet aria-label="Fermer">${N.ic('x')}</button></div><div>${l.map(t => `<p><b>vous</b> ${esc(t)}</p>`).join('') || '<p class="nv-mut">Soyez le premier à commenter.</p>'}</div><form data-cf="${esc(id)}"><input class="nv-in" placeholder="Ajouter un commentaire…" maxlength="150" aria-label="Commentaire"><button class="nv-btn pri">Envoyer</button></form></div>`);
    }
    function embedSheet() {
      root.querySelectorAll('.nv-sheet').forEach(x => x.remove());
      root.insertAdjacentHTML('beforeend', `<div class="nv-sheet" style="color:var(--ink)"><div class="nv-sh" style="padding:10px 14px;border-bottom:1px solid var(--line)"><b>Intégrer une vidéo TikTok publique</b><button class="nv-ib" data-closesheet aria-label="Fermer">${N.ic('x')}</button></div><div><p class="nv-mut">Collez le lien d’une vidéo (…/video/1234567890123456789). Elle sera lue avec le lecteur officiel si la page l’autorise ; sinon un bouton l’ouvre sur tiktok.com.</p></div><form data-ef><input class="nv-in" placeholder="https://www.tiktok.com/@compte/video/…" aria-label="Lien TikTok"><button class="nv-btn pri">Ajouter</button></form></div>`);
      root.querySelector('.nv-sheet input').focus();
    }
    win.body.addEventListener('submit', e => {
      e.preventDefault(); const cf = e.target.closest('[data-cf]'), ef = e.target.closest('[data-ef]');
      if (cf) { const v = cf.querySelector('input').value.trim(); if (!v) return; const s = st(); (s.comments[cf.dataset.cf] = s.comments[cf.dataset.cf] || []).push(v); save(s); comments(cf.dataset.cf); const sc0 = f.scrollTop; draw(); f.scrollTop = sc0; }
      if (ef) { const m = /video\/(\d{8,25})/.exec(ef.querySelector('input').value) || /^(\d{8,25})$/.exec(ef.querySelector('input').value.trim()); if (!m) { N.notify({ title: 'Lien non reconnu', body: 'Il faut un lien de vidéo TikTok contenant /video/ suivi du numéro.', app: 'tiktok' }); return; } const s = st(); s.embeds = [m[1]].concat(s.embeds.filter(x => x !== m[1])).slice(0, 5); save(s); root.querySelector('.nv-sheet').remove(); feed = 'pour'; draw(); f.scrollTop = 0; }
    });
    f.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); go(1); } if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); go(-1); } if (e.key === ' ') { e.preventDefault(); const c = f.children[cur]; c && c.click(); } });
    f.addEventListener('dblclick', e => { const c = e.target.closest('[data-clip]'); if (c && !e.target.closest('.nv-rail')) { const s = st(); s.liked[c.dataset.clip] = true; save(s); const b = c.querySelector('[data-like]'); if (b) { b.classList.add('liked'); } } });
    win.on('close', () => { clearInterval(beat); if (io) io.disconnect(); });
    draw(); f.focus();
  } });
}
