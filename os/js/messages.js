/* ==========================================================================
   Messages — discute avec tes amis directement dans Rubby (numéro de téléphone
   comme identifiant). Serveur : ton projet Supabase gratuit.
   ========================================================================== */
(() => {
const N = window.NOVA, esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
N.icons.users = N.icons.users || '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0113 0M16 4.5a3.5 3.5 0 010 7M18 14a5 5 0 013.5 6"/></svg>';
N.icons.more = N.icons.more || '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>';
N.icons.chat = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z"/><path d="M8 11h.01M12 11h.01M16 11h.01"/></svg>';
const CFG = 'msg.cfg';
const phoneNorm = p => { let d = String(p || '').replace(/[^\d+]/g, ''); if (d.startsWith('00')) d = '+' + d.slice(2); if (/^0\d{9}$/.test(d)) d = '+33' + d.slice(1); if (!d.startsWith('+') && d.length >= 9) d = '+' + d; return d; };
const emailOf = ph => ph.replace(/\D/g, '') + '@rubby-messages.app';
const fmtPhone = p => String(p || '').replace(/^\+33(\d)(\d{2})(\d{2})(\d{2})(\d{2})$/, '0$1 $2 $3 $4 $5');
const timeOf = t => { const d = new Date(t), n = new Date(); return d.toDateString() === n.toDateString() ? d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }); };
const initials = n => String(n || '?').split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase();
const hue = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };

/* ---------- client partagé (reste connecté en arrière-plan pour les notifications) ---------- */
const M = N.msg = { sb: null, me: null, convs: [], profiles: {}, listeners: new Set(), channel: null, ready: false };
function client() {
  const c = N.storage.get(CFG, null); if (!c || !c.url || !c.key || !window.supabase) return null;
  if (!M.sb) M.sb = window.supabase.createClient(c.url, c.key, { auth: { persistSession: true, storageKey: 'rubby-msg-auth' }, realtime: { params: { eventsPerSecond: 5 } } });
  return M.sb;
}
const emit = (type, data) => M.listeners.forEach(f => { try { f(type, data); } catch (e) {} });
async function loadMe() {
  const sb = client(); if (!sb) return null; const { data: { user } } = await sb.auth.getUser(); if (!user) { M.me = null; return null; }
  const { data } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle(); M.me = data; M.profiles[user.id] = data; return data;
}
async function loadConvs() {
  const sb = client(); if (!sb || !M.me) return [];
  const { data: mem } = await sb.from('members').select('conversation_id,last_read').eq('user_id', M.me.id);
  const ids = (mem || []).map(m => m.conversation_id); if (!ids.length) { M.convs = []; return []; }
  const [{ data: convs }, { data: all }] = await Promise.all([sb.from('conversations').select('*').in('id', ids).order('last_at', { ascending: false }), sb.from('members').select('conversation_id,user_id').in('conversation_id', ids)]);
  const uids = [...new Set((all || []).map(m => m.user_id))].filter(u => !M.profiles[u]);
  if (uids.length) { const { data: ps } = await sb.from('profiles').select('*').in('id', uids); (ps || []).forEach(p => M.profiles[p.id] = p); }
  const lastRead = Object.fromEntries((mem || []).map(m => [m.conversation_id, m.last_read]));
  M.convs = await Promise.all((convs || []).map(async c => {
    const users = (all || []).filter(m => m.conversation_id === c.id).map(m => M.profiles[m.user_id]).filter(Boolean);
    const other = users.find(u => u.id !== M.me.id);
    const { data: last } = await sb.from('messages').select('*').eq('conversation_id', c.id).order('created_at', { ascending: false }).limit(1);
    const { count } = await sb.from('messages').select('id', { count: 'exact', head: true }).eq('conversation_id', c.id).gt('created_at', lastRead[c.id] || '1970-01-01').neq('sender_id', M.me.id);
    return Object.assign(c, { users, title: c.is_group ? (c.name || 'Groupe') : (other ? other.name : 'Moi'), phone: other && other.phone, last: last && last[0], unread: count || 0 });
  }));
  return M.convs;
}
function subscribe() {
  const sb = client(); if (!sb || !M.me || M.channel) return;
  M.channel = sb.channel('rubby-msg').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, async p => {
    const m = p.new; let c = M.convs.find(x => x.id === m.conversation_id); if (!c) { await loadConvs(); c = M.convs.find(x => x.id === m.conversation_id); }
    if (c) { c.last = m; c.last_at = m.created_at; if (m.sender_id !== M.me.id && M.open !== c.id) c.unread = (c.unread || 0) + 1; M.convs.sort((a, b) => new Date(b.last_at) - new Date(a.last_at)); }
    emit('message', m);
    if (m.sender_id !== M.me.id && (M.open !== m.conversation_id || !document.hasFocus())) { const who = M.profiles[m.sender_id]; N.notify({ title: (who ? who.name : 'Nouveau message') + (c && c.is_group ? ' · ' + c.title : ''), body: m.body || '📷 Photo', app: 'messages' }); }
    badge();
  }).subscribe();
}
function badge() { const n = M.convs.reduce((s, c) => s + (c.unread || 0), 0); M.unread = n; try { N.emit('badge', { app: 'messages', n }); } catch (e) {} }
async function boot() { try { if (!client()) return; if (await loadMe()) { await loadConvs(); subscribe(); badge(); } } catch (e) { console.warn('[messages]', e); } }
N.on('booted', () => { if (!N.secondary) setTimeout(boot, 3000); if (!N.storage.get('msg.pinned', false)) { N.storage.set('msg.pinned', true); const a = N.settings.get('apps.pinned') || []; if (!a.includes('messages')) N.settings.set('apps.pinned', a.concat('messages')); } });

/* ---------- l'application ---------- */
N.app({ id: 'messages', name: 'Messages', icon: 'chat', color: '#16a34a', cat: 'Communication', system: true, single: true, w: 980, h: 640, size: '2 Mo',
  desc: 'Discute avec tes amis directement dans Rubby, avec ton numéro.',
  launch(win) {
    let view = 'list', cur = null, msgs = [], q = '';
    const body = win.body; body.classList.add('msg-host');
    const listen = (type, m) => { if (type === 'message') { if (cur && m.conversation_id === cur.id) { if (!msgs.some(x => x.id === m.id)) { msgs.push(m); drawMsgs(true); markRead(); } } drawList(); } };
    M.listeners.add(listen); win.onClose = () => { M.listeners.delete(listen); if (M.open) M.open = null; };

    /* 1. configuration du serveur */
    function setup(err) {
      const c = N.storage.get(CFG, {}) || {};
      body.innerHTML = `<div class="msg-setup"><div class="msg-logo">${N.ic('chat', 34)}</div><h2>Configurer Messages</h2>
        <p class="nv-mut">Messages a besoin d’un serveur pour faire passer les messages entre vous. Colle ici les deux codes de ton projet <b>Supabase</b> (Project Settings → API).</p>
        ${err ? `<p class="msg-err">${esc(err)}</p>` : ''}
        <label class="nv-lbl">Project URL<input class="nv-in" data-sburl placeholder="https://xxxxxxxx.supabase.co" value="${esc(c.url || '')}"></label>
        <label class="nv-lbl">Clé « anon public »<input class="nv-in" data-sbkey placeholder="eyJhbGciOi..." value="${esc(c.key || '')}"></label>
        <button class="nv-btn pri" data-save>Continuer</button></div>`;
      body.querySelector('[data-save]').onclick = async () => {
        const url = body.querySelector('[data-sburl]').value.trim().replace(/^(https?:\/\/[^/]+).*$/i, '$1'), key = body.querySelector('[data-sbkey]').value.trim();
        if (!/^https:\/\/[\w-]+\.supabase\.co$/.test(url) || key.length < 40) return setup('URL ou clé invalide.');
        N.storage.set(CFG, { url, key }); M.sb = null; auth();
      };
    }
    /* 2. connexion / inscription avec le numéro */
    function auth(err, mode) { if (!mode) mode = localStorage.getItem('rubby.msg.had') ? 'login' : 'signup';
      body.innerHTML = `<div class="msg-setup"><div class="msg-logo">${N.ic('chat', 34)}</div><h2>${mode === 'login' ? 'Connexion' : 'Créer mon compte'}</h2>
        <div class="msg-tabs"><button class="${mode === 'login' ? 'on' : ''}" data-m="login">J’ai un compte</button><button class="${mode === 'signup' ? 'on' : ''}" data-m="signup">Nouveau</button></div>
        ${err ? `<p class="msg-err">${esc(err)}</p>` : ''}
        <p class="nv-mut" style="font-size:12.5px">${mode === 'login' ? 'Déjà inscrit : ton numéro + le mot de passe que tu as choisi.' : 'Première fois : choisis un mot de passe pour ton compte Messages (pas celui de ton téléphone ni d’un autre site).'}</p>
        <label class="nv-lbl">Numéro de téléphone<input class="nv-in" data-ph inputmode="tel" placeholder="06 12 34 56 78"></label>
        ${mode === 'signup' ? '<label class="nv-lbl">Ton prénom (ce que tes amis verront)<input class="nv-in" data-nm maxlength="40"></label>' : ''}
        <label class="nv-lbl">Mot de passe<input class="nv-in" data-pw type="password" placeholder="6 caractères minimum"></label>
        <button class="nv-btn pri" data-go>${mode === 'login' ? 'Se connecter' : 'Créer mon compte'}</button>
        <button class="nv-btn sm" data-cfg style="margin-top:6px">Changer de serveur</button></div>`;
      body.querySelectorAll('[data-m]').forEach(b => b.onclick = () => auth(null, b.dataset.m));
      body.querySelector('[data-cfg]').onclick = () => setup();
      body.querySelector('[data-go]').onclick = async () => {
        const sb = client(); if (!sb) return setup('Serveur non configuré.');
        const ph = phoneNorm(body.querySelector('[data-ph]').value), pw = body.querySelector('[data-pw]').value, nm = mode === 'signup' ? body.querySelector('[data-nm]').value.trim() : '';
        if (ph.length < 10) return auth('Numéro invalide.', mode); if (pw.length < 6) return auth('Mot de passe trop court (6 caractères minimum).', mode); if (mode === 'signup' && !nm) return auth('Indique ton prénom.', mode);
        try {
          if (mode === 'signup') { const { data, error } = await sb.auth.signUp({ email: emailOf(ph), password: pw }); if (error) throw error; try { localStorage.setItem('rubby.msg.had', '1'); } catch (e) {} if (!data.session) throw new Error('Désactive « Confirm email » dans Supabase (Authentication → Sign In / Providers → Email), puis réessaie.');
            const { error: e2 } = await sb.from('profiles').insert({ id: data.user.id, phone: ph, name: nm }); if (e2) throw e2; }
          else { const { error } = await sb.auth.signInWithPassword({ email: emailOf(ph), password: pw }); if (error) throw new Error(/invalid/i.test(error.message) ? 'Numéro ou mot de passe incorrect.' : error.message); }
          await boot(); home();
        } catch (e) { auth(e.message || String(e), mode); }
      };
    }
    /* 3. discussions */
    function home() {
      body.innerHTML = `<div class="msg"><aside class="msg-side"><header><div class="msg-me"><i style="--h:${hue(M.me.phone)}">${esc(initials(M.me.name))}</i><div><b>${esc(M.me.name)}</b><small>${esc(fmtPhone(M.me.phone))}</small></div></div>
          <button class="nv-ib" data-new title="Nouvelle discussion">${N.ic('pen', 17)}</button><button class="nv-ib" data-more title="Plus">${N.ic('more', 17)}</button></header>
          <label class="msg-search">${N.ic('search', 14)}<input placeholder="Rechercher" data-q></label><div class="msg-list" data-list></div></aside>
        <main class="msg-main" data-main><div class="msg-empty">${N.ic('chat', 48)}<h3>Tes messages</h3><p class="nv-mut">Choisis une discussion, ou démarre-en une avec le numéro d’un ami qui a Rubby.</p><button class="nv-btn pri" data-new>Nouvelle discussion</button></div></main></div>`;
      drawList();
      body.querySelector('[data-q]').oninput = e => { q = e.target.value.toLowerCase(); drawList(); };
    }
    function drawList() {
      const box = body.querySelector('[data-list]'); if (!box) return;
      const l = M.convs.filter(c => !q || (c.title + ' ' + (c.phone || '')).toLowerCase().includes(q));
      box.innerHTML = l.length ? l.map(c => `<button class="msg-c${cur && cur.id === c.id ? ' on' : ''}" data-c="${c.id}"><i style="--h:${hue(c.title)}">${c.is_group ? N.ic('users', 18) : esc(initials(c.title))}</i><div><b>${esc(c.title)}</b><small>${c.last ? (c.last.sender_id === M.me.id ? 'Toi : ' : '') + esc((c.last.body || '📷 Photo').slice(0, 60)) : '<em>Nouvelle discussion</em>'}</small></div><span><time>${c.last ? timeOf(c.last.created_at) : ''}</time>${c.unread ? `<em class="msg-badge">${c.unread}</em>` : ''}</span></button>`).join('') : '<p class="nv-mut msg-none">Aucune discussion pour l’instant.</p>';
    }
    async function openConv(id) {
      const sb = client(); cur = M.convs.find(c => c.id === id); if (!cur) return; M.open = id; cur.unread = 0; badge(); drawList();
      const main = body.querySelector('[data-main]');
      main.innerHTML = `<header class="msg-head"><i style="--h:${hue(cur.title)}">${cur.is_group ? N.ic('users', 18) : esc(initials(cur.title))}</i><div><b>${esc(cur.title)}</b><small>${cur.is_group ? cur.users.map(u => esc(u.name)).join(', ') : esc(fmtPhone(cur.phone))}</small></div></header>
        <div class="msg-scroll" data-scroll><div class="msg-load">Chargement…</div></div>
        <form class="msg-input" data-form><label class="nv-ib" title="Envoyer une photo">${N.ic('image', 18)}<input type="file" accept="image/*" hidden data-img></label><textarea rows="1" placeholder="Écris un message…" data-txt></textarea><button class="msg-send" title="Envoyer">${N.ic('send', 18)}</button></form>`;
      const { data } = await sb.from('messages').select('*').eq('conversation_id', id).order('created_at', { ascending: true }).limit(300);
      msgs = data || []; drawMsgs(); markRead();
      const ta = main.querySelector('[data-txt]'); ta.focus();
      ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
      ta.addEventListener('input', () => { ta.style.height = 'auto'; ta.style.height = Math.min(120, ta.scrollHeight) + 'px'; });
      main.querySelector('[data-form]').onsubmit = e => { e.preventDefault(); send(); };
      main.querySelector('[data-img]').onchange = async e => { const f = e.target.files[0]; if (!f) return; const path = `${M.me.id}/${Date.now()}-${f.name.replace(/[^\w.-]/g, '_')}`; const { error } = await sb.storage.from('chat').upload(path, f); if (error) return N.notify({ title: 'Photo non envoyée', body: error.message }); const { data: u } = sb.storage.from('chat').getPublicUrl(path); await sb.from('messages').insert({ conversation_id: id, sender_id: M.me.id, image: u.publicUrl }); };
      async function send() { const t = ta.value.trim(); if (!t) return; ta.value = ''; ta.style.height = 'auto'; const { error } = await sb.from('messages').insert({ conversation_id: id, sender_id: M.me.id, body: t }); if (error) { N.notify({ title: 'Message non envoyé', body: error.message }); ta.value = t; } }
    }
    function drawMsgs(smooth) {
      const box = body.querySelector('[data-scroll]'); if (!box) return; let day = '';
      box.innerHTML = msgs.length ? msgs.map((m, i) => { const d = new Date(m.created_at).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }); const sep = d !== day ? `<div class="msg-day">${d}</div>` : ''; day = d;
        const mine = m.sender_id === M.me.id, who = M.profiles[m.sender_id], prev = msgs[i - 1], grouped = prev && prev.sender_id === m.sender_id && new Date(m.created_at) - new Date(prev.created_at) < 120000;
        return sep + `<div class="msg-b${mine ? ' me' : ''}${grouped ? ' g' : ''}">${cur.is_group && !mine && !grouped ? `<small class="msg-who" style="--h:${hue(who && who.name)}">${esc(who ? who.name : '?')}</small>` : ''}${m.image ? `<img src="${esc(m.image)}" alt="" loading="lazy">` : ''}${m.body ? `<p>${esc(m.body).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank">$1</a>')}</p>` : ''}<time>${new Date(m.created_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</time></div>`; }).join('') : '<div class="msg-load">Dis bonjour 👋</div>';
      box.scrollTo({ top: box.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
    }
    async function markRead() { if (!cur) return; await client().from('members').update({ last_read: new Date().toISOString() }).eq('conversation_id', cur.id).eq('user_id', M.me.id); }
    async function newChat() {
      const v = await N.ui.dialog({ title: 'Nouvelle discussion', html: `<label class="nv-lbl">Numéro de ton ami<input class="nv-in" name="ph" inputmode="tel" placeholder="06 12 34 56 78"></label><p class="nv-mut" style="font-size:12.5px">Ton ami doit avoir créé son compte Rubby Messages avec ce numéro.</p><label class="nv-row" style="gap:8px;margin-top:8px"><input type="checkbox" name="grp"> Créer un groupe (plusieurs numéros séparés par des virgules)</label><label class="nv-lbl">Nom du groupe<input class="nv-in" name="gn"></label>`,
        buttons: [{ l: 'Annuler', v: null }, { l: 'Démarrer', pri: true, v: o => ({ ph: o.querySelector('[name=ph]').value, grp: o.querySelector('[name=grp]').checked, gn: o.querySelector('[name=gn]').value.trim() }) }] });
      if (!v) return; const sb = client();
      try { let id;
        if (v.grp) { const phones = v.ph.split(/[,;]/).map(phoneNorm).filter(p => p.length >= 10); const { data, error } = await sb.rpc('create_group', { p_name: v.gn || 'Groupe', p_phones: phones }); if (error) throw error; id = data; }
        else { const { data, error } = await sb.rpc('start_dm', { p_phone: phoneNorm(v.ph) }); if (error) throw error; id = data; }
        await loadConvs(); drawList(); openConv(id);
      } catch (e) { N.notify({ title: 'Impossible', body: e.message }); }
    }
    body.addEventListener('click', e => {
      const c = e.target.closest('[data-c]'); if (c) return openConv(c.dataset.c);
      if (e.target.closest('[data-new]')) return newChat();
      if (e.target.closest('[data-more]')) N.shell.menu(e, [{ l: 'Actualiser', ic: 'reload', f: async () => { await loadConvs(); drawList(); } }, { l: 'Se déconnecter', ic: 'power', f: async () => { await client().auth.signOut(); M.me = null; M.convs = []; if (M.channel) { client().removeChannel(M.channel); M.channel = null; } auth(); } }, { l: 'Changer de serveur', ic: 'gear', f: () => setup() }]);
    });
    (async () => { if (!window.supabase) { body.innerHTML = '<div class="msg-setup"><p>Bibliothèque Supabase introuvable.</p></div>'; return; }
      if (!client()) return setup(); body.innerHTML = '<div class="msg-setup"><p class="nv-mut">Connexion…</p></div>';
      try { if (!M.me) await loadMe(); if (!M.me) return auth(); await loadConvs(); subscribe(); home(); } catch (e) { auth(e.message); } })();
  } });
})();
