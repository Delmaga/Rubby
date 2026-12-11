/* ==========================================================================
   RUBBY — appel vocal (mains libres)
   • Écoute en continu (reconnaissance vocale du navigateur), détecte la fin de tes phrases.
   • Tu peux lui couper la parole : dès que tu parles, elle s'arrête.
   • Sa voix suit son émotion (hauteur, vitesse, petites pauses entre les phrases).
   Dépend de ce que l'appareil sait faire : Chrome / Edge sur ordinateur et Android, Safari sur iPhone.
   ========================================================================== */
(function (G) {
  const SR = G.SpeechRecognition || G.webkitSpeechRecognition;
  const PROSODY = { joyeuse: [1.18, 1.06], enthousiaste: [1.25, 1.12], tendre: [1.12, .95], vexee: [1.0, 1.0], triste: [.98, .88], inquiete: [1.08, 1.02], fatiguee: [.98, .86], concentree: [1.08, 1.0], neutre: [1.12, 1.0], boude: [1.02, .92], colere: [1.0, 1.15], timide: [1.2, .92], amusee: [1.22, 1.1], surprise: [1.25, 1.1] };
  const FEM = /denise|eloise|vivienne|hortense|julie|amélie|amelie|audrey|marie|aurélie|aurelie|léa|lea\b|celine|céline|chantal|sylvie|female|femme|google fran|samantha|zira|jenny|aria|monica|paulina|elsa|alice|kyoko|yuna|ting/i, MALE = /paul|henri|thomas|claude|remi|rémi|antoine|guillaume|\bmale\b|homme|david|mark|george|daniel|jorge|diego/i;
  const pickVoice = lang => { try { const vs = speechSynthesis.getVoices().filter(v => v.lang && v.lang.toLowerCase().startsWith(lang)); const sc = v => (FEM.test(v.name) ? 10 : 0) - (MALE.test(v.name) ? 20 : 0) + (/natural|online|neural|premium|enhanced/i.test(v.name) ? 5 : 0); return vs.sort((a, b) => sc(b) - sc(a))[0] || null; } catch (e) { return null; } };
  const LOC = { fr: 'fr-FR', en: 'en-US', es: 'es-ES', de: 'de-DE', it: 'it-IT', pt: 'pt-PT', ja: 'ja-JP', ko: 'ko-KR', zh: 'zh-CN', ar: 'ar-SA', ru: 'ru-RU' };
  const clean = t => String(t || '').replace(/```[\s\S]*?```/g, ' (je t’ai mis le code à l’écran) ').replace(/[*_#>`]/g, '').replace(/\bmdr+\b|😂|🤣|😆/gi, ' haha, ').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '').replace(/\s+/g, ' ').trim();
  const sim = (a, b) => { const A = new Set(String(a).toLowerCase().split(/\W+/).filter(w => w.length > 2)), Bw = String(b).toLowerCase().split(/\W+/).filter(w => w.length > 2); if (!Bw.length) return 0; return Bw.filter(w => A.has(w)).length / Bw.length; };

  function create(o = {}) {
    let rec = null, active = false, muted = false, speakingText = '', lang = 'fr', speakQueue = 0;
    const V = {
      supported: () => !!SR && typeof speechSynthesis !== 'undefined',
      active: () => active,
      setLang(l) { lang = LOC[l] ? l : 'fr'; if (rec) rec.lang = LOC[lang]; },
      /* démarre l'écoute continue */
      start() { if (!SR) throw new Error('Ton appareil ne sait pas faire la reconnaissance vocale ici.'); active = true; listen(); o.onState && o.onState('ecoute'); },
      stop() { active = false; try { rec && rec.abort(); } catch (e) {} rec = null; V.hush(); o.onState && o.onState('fin'); },
      mute(m) { muted = !!m; if (muted) { try { rec && rec.abort(); } catch (e) {} } else if (active) listen(); o.onState && o.onState(muted ? 'muet' : 'ecoute'); },
      /* elle se tait immédiatement (interruption) */
      hush() { try { speechSynthesis.cancel(); } catch (e) {} speakingText = ''; speakQueue = 0; o.onSpeak && o.onSpeak(false); },
      speaking: () => !!speakingText,
      /* elle parle : phrase par phrase, avec la prosodie de son émotion */
      say(text, mood) { V.hush(); const t = clean(text); if (!t) return Promise.resolve(); speakingText = t;
        const parts = t.match(/[^.!?…]+[.!?…]*/g) || [t], [pitch, rate] = PROSODY[mood] || PROSODY.neutre, voice = pickVoice(lang);
        speakQueue = parts.length; o.onSpeak && o.onSpeak(true); o.onState && o.onState('parle');
        return new Promise(res => { parts.forEach((p, i) => { const u = new SpeechSynthesisUtterance(p.trim()); u.lang = LOC[lang]; if (voice) u.voice = voice;
          u.pitch = pitch + (Math.random() - .5) * .06; u.rate = rate * (p.length < 25 ? .97 : 1) + (Math.random() - .5) * .04;
          u.onboundary = () => o.onWord && o.onWord();
          u.onend = u.onerror = () => { if (--speakQueue <= 0) { speakingText = ''; o.onSpeak && o.onSpeak(false); if (active) o.onState && o.onState(muted ? 'muet' : 'ecoute'); res(); } };
          speechSynthesis.speak(u); }); }); }
    };
    function listen() {
      if (!active || muted) return; try { rec && rec.abort(); } catch (e) {}
      rec = new SR(); rec.lang = LOC[lang]; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 1;
      rec.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) { const r = e.results[i], txt = r[0].transcript.trim(); if (!txt) continue;
          /* si elle parle et que ce n'est pas l'écho de sa propre voix : on lui coupe la parole */
          if (speakingText && txt.split(/\s+/).length >= 2 && sim(speakingText, txt) < .5) { V.hush(); o.onInterrupt && o.onInterrupt(); }
          if (r.isFinal) { if (speakingText && sim(speakingText, txt) >= .5) continue; o.onFinal && o.onFinal(txt); } else o.onInterim && o.onInterim(txt); } };
      rec.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { active = false; o.onError && o.onError('Micro refusé : autorise le micro pour parler à Rubby.'); }
        else if (e.error === 'network') { active = false; o.onError && o.onError('La reconnaissance vocale n’est pas disponible ici (elle a besoin d’Internet et d’un navigateur compatible).'); } };
      rec.onend = () => { if (active && !muted) setTimeout(listen, 250); };   /* le navigateur coupe après un silence : on relance */
      try { rec.start(); } catch (e) {}
    }
    return V;
  }
  G.RubbyVoice = { create, supported: () => !!SR, PROSODY, clean };
})(typeof window !== 'undefined' ? window : globalThis);
