/* ==========================================================================
   RUBBY — lien entre tes appareils (même compte Rubby uniquement)
   • Le téléphone / le casque VR posent la question → le PC allumé répond
     avec son cerveau (et peut ouvrir une appli sur le PC). Sans PC allumé :
     petit cerveau du téléphone.
   • Même mémoire partout : ce que Rubby sait de toi, son humeur, sa tenue.
   Tout passe par ton compte Rubby (chacun ne voit que ses propres données).
   ========================================================================== */
(function (G) {
  function create(o) {
    const sb = () => o.sb(), uid = () => o.uid();
    const C = {};
    /* --- côté téléphone / VR : demander au PC --- */
    /* si aucun PC n'a répondu récemment, on ne refait pas attendre 6 s à chaque message (sauf demande explicite pour le PC) */
    let noPcUntil = 0;
    C.ask = async (text, device, timeout, force) => {
      const s = sb(), me = uid(); if (!s || !me) return null;
      if (!force && Date.now() < noPcUntil) return null;
      const { data: row, error } = await s.from('ai_relay').insert({ text: String(text).slice(0, 2000), device: String(device || 'téléphone').slice(0, 80) }).select('id').single();
      if (error || !row) return null;
      const end = Date.now() + (timeout || 20000); let taken = false;
      while (Date.now() < end) {
        await new Promise(r => setTimeout(r, 900));
        const { data: x } = await s.from('ai_relay').select('status, reply, pc').eq('id', row.id).maybeSingle();
        if (x && x.status === 'done' && x.reply) { noPcUntil = 0; return Object.assign({ pc: x.pc }, x.reply); }
        if (x && x.status === 'taken' && !taken) { taken = true; }   /* un PC a pris la question : on lui laisse plus de temps */
        if (x && x.status === 'error') return null;
        if (!taken && Date.now() > end - (timeout || 20000) + 6000) { noPcUntil = Date.now() + 120000; break; }   /* aucun PC allumé après 6 s */
      }
      return null;
    };
    /* --- côté PC : répondre --- */
    let ch = null;
    C.serve = (pcName, handler) => {
      const s = sb(), me = uid(); if (!s || !me) return;
      C.stop();
      const take = async row => {
        if (!row || row.owner !== me || row.status !== 'new' || Date.now() - new Date(row.created_at) > 60000) return;
        const { data: got } = await s.from('ai_relay').update({ status: 'taken', pc: pcName }).eq('id', row.id).eq('status', 'new').select('id');
        if (!got || !got.length) return;   /* un autre PC s'en occupe */
        let reply = null; try { reply = await handler(row.text, row.device); } catch (e) { reply = null; }
        await s.from('ai_relay').update(reply ? { status: 'done', reply } : { status: 'error' }).eq('id', row.id);
      };
      ch = s.channel('ai-relay-' + me).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'ai_relay', filter: 'owner=eq.' + me }, p => take(p.new)).subscribe();
      s.from('ai_relay').select('*').eq('status', 'new').gt('created_at', new Date(Date.now() - 60000).toISOString()).then(({ data }) => (data || []).forEach(take));
    };
    C.stop = () => { try { if (ch) sb().removeChannel(ch); } catch (e) {} ch = null; };
    /* --- mémoire partagée --- */
    C.pull = async () => { const s = sb(); if (!s || !uid()) return null; const { data } = await s.from('ai_memory').select('*').eq('owner', uid()).maybeSingle(); return data || null; };
    let pt = 0;
    C.push = data => { clearTimeout(pt); pt = setTimeout(async () => { const s = sb(); if (!s || !uid()) return; try { await s.from('ai_memory').upsert(Object.assign({ owner: uid(), updated_at: new Date().toISOString() }, data)); } catch (e) {} }, 2500); };
    /* --- cerveau en ligne (secours quand le PC est éteint) --- */
    let offUntil = 0;
    C.brain = async msgs => {
      if (Date.now() < offUntil) return null; const s = sb(); if (!s || !uid() || !o.url) return null;
      try { const { data } = await s.auth.getSession(); const tok = data && data.session && data.session.access_token; if (!tok) return null;
        const r = await fetch(o.url + '/functions/v1/rubby-brain', { method: 'POST', headers: { 'content-type': 'application/json', apikey: o.anon, authorization: 'Bearer ' + tok }, body: JSON.stringify({ messages: msgs }) });
        const j = await r.json().catch(() => ({})); if (!r.ok) { if (r.status === 503 || r.status === 429) offUntil = Date.now() + 10 * 60000; return null; } return j.content || null; }
      catch (e) { offUntil = Date.now() + 60000; return null; }
    };
    /* le cerveau en ligne est-il branché ? (sans jamais voir les clés) */
    let stC = null, stAt = 0;
    C.status = async () => { if (stC && Date.now() - stAt < 5 * 60000) return stC; const s = sb(); if (!s || !uid() || !o.url) return { gemini: false, anthropic: false };
      try { const { data } = await s.auth.getSession(); const tok = data && data.session && data.session.access_token; if (!tok) return { gemini: false, anthropic: false };
        const r = await fetch(o.url + '/functions/v1/rubby-brain', { method: 'POST', headers: { 'content-type': 'application/json', apikey: o.anon, authorization: 'Bearer ' + tok }, body: JSON.stringify({ action: 'status' }) });
        stC = r.ok ? await r.json() : { gemini: false, anthropic: false }; stAt = Date.now(); return stC; } catch (e) { return { gemini: false, anthropic: false }; } };
    /* administrateur : brancher la clé du cerveau en ligne (testée par le serveur avant d'être gardée) */
    C.setKey = async (provider, key) => { const s = sb(); if (!s || !o.url) throw new Error('Hors ligne');
      const { data } = await s.auth.getSession(); const tok = data && data.session && data.session.access_token; if (!tok) throw new Error('Reconnecte-toi');
      const r = await fetch(o.url + '/functions/v1/rubby-brain', { method: 'POST', headers: { 'content-type': 'application/json', apikey: o.anon, authorization: 'Bearer ' + tok }, body: JSON.stringify({ action: 'setkey', provider, key }) });
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || ('Erreur ' + r.status)); stC = null; offUntil = 0; return j; };
    /* ses connaissances à elle (encyclopédie, météo) : passent par le serveur Rubby, sans clé */
    const fn = async body => { const s = sb(); if (!s || !uid() || !o.url) return null;
      try { const { data } = await s.auth.getSession(); const tok = data && data.session && data.session.access_token; if (!tok) return null;
        const r = await fetch(o.url + '/functions/v1/rubby-brain', { method: 'POST', headers: { 'content-type': 'application/json', apikey: o.anon, authorization: 'Bearer ' + tok }, body: JSON.stringify(body) });
        const j = await r.json().catch(() => null); return r.ok && j && j.ok ? j : null; } catch (e) { return null; } };
    C.know = q => fn({ action: 'savoir', q: String(q || '').slice(0, 120) });
    C.meteo = v => fn({ action: 'meteo', q: String(v || '').slice(0, 80) });
    C.online = async () => { const s = await C.status(); return !!(s.gemini || s.anthropic); };
    /* demande qui concerne le PC (ouvrir, fichier, sécurité…) : c'est le PC qui doit répondre */
    C.wantsPc = t => !/(prends? la main|prendre la main|ecran (de|du) (mon )?(pc|ordi)|^ouvre (mon|le) (pc|ordi)$|(pc|ordi) (est )?(allume|en ligne|eteint|en veille)|^(allume|rallume|reveille|demarre) (mon |le )?(pc|ordi))/.test(String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, ' ')) && /\b(pc|ordi|ordinateur)\b|\b(ouvre|lance|demarre|ferme|eteins|redemarre|verrouille)\b|fichier|dossier|securite|virus|musique|commande|\b(son|volume|luminosite)\b|plus fort|moins fort|allumage|prise en main|\ben veille\b|redemarre|fenetre|processus|telecharge/.test(String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
    return C;
  }
  G.RubbyCloud = { create };
})(window);
