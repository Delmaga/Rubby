/* ==========================================================================
   Mail — boîte de réception, lecture, réponse, envoi (dans l'appli installée)
   ========================================================================== */
(() => {
const N = window.NOVA, RN = window.rubbyNative, esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
N.icons.inbox = N.icons.inbox || '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 13l3-8h12l3 8v6H3z"/><path d="M3 13h5l1.5 2.5h5L16 13h5"/></svg>';
N.icons.archive = N.icons.archive || '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10h14V9M10 13h4"/></svg>';
N.icons.file = N.icons.file || '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/></svg>';
N.icons.mail = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3.5 6.5l8.5 6.5 8.5-6.5"/></svg>';
const clean = e => String(e && e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
const when = d => { const x = new Date(d), n = new Date(); return x.toDateString() === n.toDateString() ? x.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : x.getFullYear() === n.getFullYear() ? x.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : x.toLocaleDateString('fr-FR'); };
const FIC = { '\\Inbox': 'inbox', '\\Sent': 'send', '\\Drafts': 'pen', '\\Trash': 'trash', '\\Junk': 'shield', '\\Flagged': 'star', '\\All': 'archive' };
const FNAME = { '\\Inbox': 'Boîte de réception', '\\Sent': 'Envoyés', '\\Drafts': 'Brouillons', '\\Trash': 'Corbeille', '\\Junk': 'Spam', '\\Flagged': 'Suivis', '\\All': 'Tous les messages' };
const HELP = {
  Gmail: ['Gmail demande un « mot de passe d’application » :', '1. Active la validation en deux étapes sur ton compte Google.', '2. Va sur myaccount.google.com/apppasswords, crée un mot de passe nommé « Rubby » et colle-le ici (16 lettres).', 'https://myaccount.google.com/apppasswords'],
  iCloud: ['iCloud demande un « mot de passe pour app » :', 'Va sur account.apple.com → Connexion et sécurité → Mots de passe pour app → « + », puis colle-le ici.', '', 'https://account.apple.com/account/manage'],
  Yahoo: ['Yahoo demande un « mot de passe d’application » :', 'Sécurité du compte → Générer un mot de passe d’application, puis colle-le ici.', '', 'https://login.yahoo.com/account/security'],
  Outlook: ['Outlook / Hotmail n’accepte plus la connexion par mot de passe pour les applis comme Rubby.', 'Astuce : dans Outlook.com, transfère automatiquement tes mails vers une adresse Gmail, ou ajoute ce compte plus tard quand Rubby gérera la connexion Microsoft.', '', '']
};

N.app({ id: 'mail', name: 'Mail', icon: 'mail', color: '#2563eb', cat: 'Communication', system: true, single: true, w: 1180, h: 720, size: '3 Mo',
  desc: 'Tes e-mails (Gmail, iCloud, Yahoo, Orange, Free…) directement dans Rubby.',
  async launch(win) {
    const B = win.body; B.classList.add('ml-host');
    if (!RN || !RN.mail) { B.innerHTML = `<div class="ml-setup"><div class="ml-logo">${N.ic('mail', 34)}</div><h2>Mail</h2><p class="nv-mut">L’appli Mail se connecte directement à ta boîte : elle fonctionne dans la version installée de Rubby OS (le .exe).</p></div>`; return; }
    let accounts = await RN.mail.accounts(), A = accounts[0] || null, folders = [], F = 'INBOX', list = [], page = 0, sel = null, q = '', showImg = false;
    const offNew = RN.mail.onNew(({ id }) => { if (A && id === A.id && F.toUpperCase() === 'INBOX') loadList(); loadFolders(); });
    win.onClose = () => offNew && offNew();

    /* ---------- ajout d'un compte ---------- */
    async function addAccount(err, prev = {}) {
      B.innerHTML = `<div class="ml-setup"><div class="ml-logo">${N.ic('mail', 34)}</div><h2>Ajouter une boîte mail</h2>
        ${err ? `<p class="ml-err">${esc(err)}</p>` : ''}
        <label class="nv-lbl">Adresse e-mail<input class="nv-in" data-em value="${esc(prev.email || '')}" placeholder="toi@gmail.com" autocomplete="off"></label>
        <div class="ml-help" data-help hidden></div>
        <label class="nv-lbl">Mot de passe (d’application)<input class="nv-in" data-pw type="password" value="${esc(prev.password || '')}"></label>
        <label class="nv-lbl">Ton nom (affiché à tes destinataires)<input class="nv-in" data-nm value="${esc(prev.name || '')}"></label>
        <details class="ml-adv"><summary>Réglages avancés (serveurs)</summary>
          <div class="ml-grid"><label class="nv-lbl">Serveur IMAP<input class="nv-in" data-imap value="${esc(prev.imap || '')}"></label><label class="nv-lbl">Port<input class="nv-in" data-ip value="${esc(prev.imapPort || 993)}"></label>
          <label class="nv-lbl">Serveur SMTP<input class="nv-in" data-smtp value="${esc(prev.smtp || '')}"></label><label class="nv-lbl">Port<input class="nv-in" data-sp value="${esc(prev.smtpPort || 465)}"></label>
          <label class="nv-lbl" style="grid-column:1/-1">Identifiant (si différent de l’adresse)<input class="nv-in" data-user value="${esc(prev.user || '')}"></label></div></details>
        <div class="nv-row" style="gap:8px">${accounts.length ? '<button class="nv-btn" data-cancel>Annuler</button>' : ''}<button class="nv-btn pri" data-add>Connecter</button></div>
        <p class="nv-mut" style="font-size:12px">Ton mot de passe est chiffré par Windows sur ce PC et n’est envoyé qu’à ton fournisseur de mails.</p></div>`;
      const em = B.querySelector('[data-em]'), help = B.querySelector('[data-help]');
      const upd = async () => { const g = await RN.mail.guess(em.value); const h = HELP[g.provider]; help.hidden = !h; if (h) help.innerHTML = `<b>${esc(h[0])}</b><p>${esc(h[1])}</p>${h[2] ? `<p>${esc(h[2])}</p>` : ''}${h[3] ? `<button class="nv-btn sm" data-open="${esc(h[3])}">Ouvrir la page</button>` : ''}`; if (!B.querySelector('[data-imap]').value || B.querySelector('[data-imap]').dataset.auto) { B.querySelector('[data-imap]').value = g.imap; B.querySelector('[data-imap]').dataset.auto = 1; B.querySelector('[data-smtp]').value = g.smtp; } };
      em.addEventListener('change', upd); em.addEventListener('blur', upd); if (prev.email) upd();
      B.querySelector('[data-cancel]') && (B.querySelector('[data-cancel]').onclick = home);
      B.querySelector('[data-add]').onclick = async () => {
        const o = { email: em.value.trim(), password: B.querySelector('[data-pw]').value, name: B.querySelector('[data-nm]').value.trim(), imap: B.querySelector('[data-imap]').value.trim(), smtp: B.querySelector('[data-smtp]').value.trim(), imapPort: B.querySelector('[data-ip]').value, smtpPort: B.querySelector('[data-sp]').value, user: B.querySelector('[data-user]').value.trim() };
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(o.email)) return addAccount('Adresse e-mail invalide.', o); if (!o.password) return addAccount('Mot de passe manquant.', o);
        const btn = B.querySelector('[data-add]'); btn.disabled = true; btn.textContent = 'Connexion…';
        try { const a = await RN.mail.add(o); accounts = await RN.mail.accounts(); A = accounts.find(x => x.id === a.id); F = 'INBOX'; home(); } catch (e) { addAccount(clean(e), o); }
      };
    }
    B.addEventListener('click', e => { const o = e.target.closest('[data-open]'); if (o) RN.openExternal(o.dataset.open); });

    /* ---------- écran principal ---------- */
    function home() {
      if (!A) return addAccount();
      B.innerHTML = `<div class="ml"><aside class="ml-side"><button class="nv-btn pri ml-new" data-compose>${N.ic('pen', 16)} Nouveau message</button>
          <div class="ml-accs">${accounts.map(a => `<button class="ml-acc${a.id === A.id ? ' on' : ''}" data-acc="${a.id}" title="${esc(a.email)}"><i>${esc(a.email[0].toUpperCase())}</i><span>${esc(a.email)}</span></button>`).join('')}<button class="ml-acc add" data-addacc>${N.ic('plus', 15)}<span>Ajouter un compte</span></button></div>
          <nav class="ml-folders" data-folders><p class="nv-mut" style="padding:8px">Chargement…</p></nav></aside>
        <section class="ml-list"><label class="ml-search">${N.ic('search', 14)}<input placeholder="Rechercher dans ${esc(A.email)}" data-q value="${esc(q)}"></label><div class="ml-items" data-items></div></section>
        <main class="ml-read" data-read><div class="ml-empty">${N.ic('mail', 46)}<p class="nv-mut">Choisis un message pour le lire.</p></div></main></div>`;
      loadFolders(); loadList();
      B.querySelector('[data-q]').addEventListener('keydown', e => { if (e.key === 'Enter') { q = e.target.value.trim(); page = 0; loadList(); } });
    }
    async function loadFolders() {
      try { folders = await RN.mail.folders(A.id); } catch (e) { const n = B.querySelector('[data-folders]'); if (n) n.innerHTML = `<p class="ml-err">${esc(clean(e))}</p>`; return; }
      const n = B.querySelector('[data-folders]'); if (!n) return;
      n.innerHTML = folders.map(f => `<button class="ml-f${f.path === F ? ' on' : ''}" data-f="${esc(f.path)}">${N.ic(FIC[f.use] || 'folder', 16)}<span>${esc(FNAME[f.use] || f.name)}</span>${f.unseen ? `<em>${f.unseen}</em>` : ''}</button>`).join('');
      const inbox = folders.find(f => f.use === '\\Inbox'); try { N.emit('badge', { app: 'mail', n: inbox ? inbox.unseen : 0 }); } catch (e) {}
    }
    async function loadList(more) {
      const box = B.querySelector('[data-items]'); if (!box) return; if (!more) { page = 0; box.innerHTML = '<p class="nv-mut ml-pad">Chargement…</p>'; }
      try { const r = await RN.mail.list(A.id, F, page, q); list = more ? list.concat(r.items) : r.items; drawList(r.total); } catch (e) { box.innerHTML = `<p class="ml-err ml-pad">${esc(clean(e))}</p>`; }
    }
    function drawList(total) {
      const box = B.querySelector('[data-items]'); if (!box) return;
      box.innerHTML = list.length ? list.map(m => `<button class="ml-it${m.seen ? '' : ' unread'}${sel && sel.uid === m.uid ? ' on' : ''}" data-uid="${m.uid}"><div class="ml-it1"><b>${esc(m.from || m.fromAddr)}</b><time>${when(m.date)}</time></div><div class="ml-it2">${m.flagged ? '<span class="ml-flag">★</span>' : ''}${esc(m.subject)}${m.attach ? ' 📎' : ''}</div></button>`).join('') + (list.length < total && !q ? '<button class="nv-btn sm ml-more" data-more>Messages plus anciens</button>' : '') : '<p class="nv-mut ml-pad">Aucun message.</p>';
    }
    async function openMsg(uid) {
      const it = list.find(x => x.uid === uid); if (it) it.seen = true; drawList(1e9);
      const R = B.querySelector('[data-read]'); R.innerHTML = '<p class="nv-mut ml-pad">Ouverture…</p>';
      try { sel = await RN.mail.get(A.id, F, uid); } catch (e) { R.innerHTML = `<p class="ml-err ml-pad">${esc(clean(e))}</p>`; return; }
      showImg = false; drawMsg(); loadFolders();
    }
    function drawMsg() {
      const m = sel, R = B.querySelector('[data-read]'); if (!m || !R) return;
      let html = m.html || `<pre style="white-space:pre-wrap;font:14px/1.5 'Segoe UI',sans-serif">${esc(m.text)}</pre>`;
      (m.attachments || []).forEach(a => { if (a.cid && a.data) html = html.split('cid:' + a.cid).join(a.data); });
      const remote = /<img[^>]+src=["']?https?:/i.test(html);
      const csp = `default-src 'none'; style-src 'unsafe-inline' https: http:; font-src https: data:; img-src data:${showImg ? ' https: http:' : ''};`;
      const doc = `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><base target="_blank"><style>body{margin:0;padding:18px;font:14px/1.55 'Segoe UI',Arial,sans-serif;color:#111;background:#fff;word-wrap:break-word}img{max-width:100%;height:auto}</style></head><body>${html}</body></html>`;
      R.innerHTML = `<header class="ml-h"><h2>${esc(m.subject)}</h2><div class="ml-meta"><i>${esc((m.from || '?').replace(/["<]/g, '').trim()[0] || '?')}</i><div><b>${esc(m.from)}</b><small>À : ${esc(m.to || '')}${m.cc ? ' · Cc : ' + esc(m.cc) : ''}</small></div><time>${new Date(m.date).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })}</time></div>
        <div class="ml-acts"><button class="nv-btn sm" data-reply="1">${N.ic('back', 14)} Répondre</button><button class="nv-btn sm" data-reply="all">Répondre à tous</button><button class="nv-btn sm" data-reply="fwd">Transférer</button><span></span><button class="nv-ib" data-unread title="Marquer comme non lu">${N.ic('mail', 16)}</button><button class="nv-ib" data-star title="Suivre">${N.ic('star', 16)}</button><button class="nv-ib" data-del title="Supprimer">${N.ic('trash', 16)}</button></div>
        ${remote && !showImg ? '<div class="ml-imgs">Les images distantes sont bloquées pour protéger ta vie privée. <button class="nv-btn sm" data-showimg>Afficher les images</button></div>' : ''}</header>
        <iframe class="ml-frame" sandbox="allow-popups allow-popups-to-escape-sandbox allow-same-origin" referrerpolicy="no-referrer"></iframe>
        ${(m.attachments || []).filter(a => !a.cid).length ? `<div class="ml-att">${m.attachments.filter(a => !a.cid).map(a => `<a class="ml-file" ${a.data ? `href="${a.data}" download="${esc(a.name)}"` : ''}>${N.ic('file', 16)}<span>${esc(a.name)}</span><small>${(a.size / 1024).toFixed(0)} Ko</small></a>`).join('')}</div>` : ''}`;
      const fr = R.querySelector('iframe'); fr.srcdoc = doc;
    }
    /* ---------- écrire ---------- */
    function compose(kind) {
      const m = sel, re = kind && m, fwd = kind === 'fwd';
      const to = re && !fwd ? (m.fromAddr || '') : '', cc = kind === 'all' && m ? [m.to, m.cc].filter(Boolean).join(', ').split(',').map(s => s.trim()).filter(s => s && !s.includes(A.email)).join(', ') : '';
      const subj = re ? (fwd ? 'Tr : ' : 'Re : ') + m.subject.replace(/^(re|tr|fwd?)\s*:\s*/i, '') : '';
      const quote = re ? `<br><br><div style="border-left:3px solid #ccc;padding-left:10px;color:#555">Le ${new Date(m.date).toLocaleString('fr-FR')}, ${esc(m.from)} a écrit :<br>${m.html ? m.html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, '') : esc(m.text).replace(/\n/g, '<br>')}</div>` : '';
      const ov = document.createElement('div'); ov.className = 'ml-compose';
      ov.innerHTML = `<div class="ml-cbox"><header><b>${re ? (fwd ? 'Transférer' : 'Répondre') : 'Nouveau message'}</b><button class="nv-ib" data-x>${N.ic('x', 16)}</button></header>
        <label>À<input data-to value="${esc(to)}" placeholder="adresse@exemple.fr"></label><label>Cc<input data-cc value="${esc(cc)}"></label><label>Objet<input data-subj value="${esc(subj)}"></label>
        <div class="ml-tools"><button data-cmd="bold"><b>G</b></button><button data-cmd="italic"><i>I</i></button><button data-cmd="underline"><u>S</u></button><button data-cmd="insertUnorderedList">• Liste</button><label class="ml-attach">📎 Joindre<input type="file" multiple hidden data-files></label><span data-flist></span></div>
        <div class="ml-editor" contenteditable="true" data-ed>${quote}</div>
        <footer><span class="nv-mut" data-st></span><button class="nv-btn pri" data-send>${N.ic('send', 15)} Envoyer</button></footer></div>`;
      B.appendChild(ov); const files = []; const ed = ov.querySelector('[data-ed]'); setTimeout(() => (to ? ed : ov.querySelector('[data-to]')).focus(), 30);
      ov.addEventListener('click', e => { const c = e.target.closest('[data-cmd]'); if (c) { e.preventDefault(); document.execCommand(c.dataset.cmd); ed.focus(); } if (e.target.closest('[data-x]')) ov.remove(); });
      ov.querySelector('[data-files]').onchange = async e => { for (const f of e.target.files) { const d = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(f); }); files.push({ name: f.name, data: d }); } ov.querySelector('[data-flist]').textContent = files.map(f => f.name).join(', '); };
      ov.querySelector('[data-send]').onclick = async () => {
        const t = ov.querySelector('[data-to]').value.trim(); if (!t) return ov.querySelector('[data-to]').focus();
        const st = ov.querySelector('[data-st]'), btn = ov.querySelector('[data-send]'); btn.disabled = true; st.textContent = 'Envoi…';
        try { await RN.mail.send(A.id, { to: t, cc: ov.querySelector('[data-cc]').value.trim(), subject: ov.querySelector('[data-subj]').value, html: ed.innerHTML, text: ed.innerText, inReplyTo: re && !fwd ? m.messageId : undefined, references: re && !fwd ? [].concat(m.references || [], m.messageId || []).join(' ') : undefined, attachments: files });
          ov.remove(); N.notify({ title: 'Mail envoyé', body: 'À ' + t, app: 'mail' }); }
        catch (e) { st.textContent = clean(e); btn.disabled = false; }
      };
    }
    B.addEventListener('click', async e => {
      const t = e.target;
      const a = t.closest('[data-acc]'); if (a) { A = accounts.find(x => x.id === a.dataset.acc); F = 'INBOX'; sel = null; q = ''; return home(); }
      if (t.closest('[data-addacc]')) return addAccount();
      const f = t.closest('[data-f]'); if (f) { F = f.dataset.f; sel = null; B.querySelectorAll('.ml-f').forEach(x => x.classList.toggle('on', x === f)); return loadList(); }
      const it = t.closest('[data-uid]'); if (it) return openMsg(+it.dataset.uid);
      if (t.closest('[data-more]')) { page++; return loadList(true); }
      if (t.closest('[data-compose]')) return compose(null);
      const r = t.closest('[data-reply]'); if (r) return compose(r.dataset.reply === '1' ? 'reply' : r.dataset.reply);
      if (t.closest('[data-showimg]')) { showImg = true; return drawMsg(); }
      if (t.closest('[data-del]') && sel) { await RN.mail.trash(A.id, F, sel.uid).catch(er => N.notify({ title: 'Erreur', body: clean(er) })); list = list.filter(x => x.uid !== sel.uid); sel = null; drawList(1e9); B.querySelector('[data-read]').innerHTML = `<div class="ml-empty">${N.ic('mail', 46)}<p class="nv-mut">Message supprimé.</p></div>`; return loadFolders(); }
      if (t.closest('[data-unread]') && sel) { await RN.mail.flag(A.id, F, sel.uid, '\\Seen', false); const x = list.find(y => y.uid === sel.uid); if (x) x.seen = false; drawList(1e9); return loadFolders(); }
      if (t.closest('[data-star]') && sel) { const x = list.find(y => y.uid === sel.uid); const on = !(x && x.flagged); await RN.mail.flag(A.id, F, sel.uid, '\\Flagged', on); if (x) x.flagged = on; return drawList(1e9); }
    });
    B.addEventListener('contextmenu', e => { const a = e.target.closest('[data-acc]'); if (!a) return; e.preventDefault(); N.shell.menu(e, [{ l: 'Retirer ce compte', ic: 'trash', f: async () => { if (!await N.ui.confirm('Retirer le compte', 'Retirer ce compte de Rubby ? Tes mails restent sur le serveur.', 'Retirer', true)) return; await RN.mail.remove(a.dataset.acc); accounts = await RN.mail.accounts(); A = accounts[0] || null; home(); } }]); });
    home();
  } });
N.on('booted', () => { if (!RN || N.storage.get('mail.pinned', false)) return; N.storage.set('mail.pinned', true); const a = N.settings.get('apps.pinned') || []; if (!a.includes('mail')) N.settings.set('apps.pinned', a.concat('mail')); });
})();
