/* Relais Rubby : chiffrement partagé PC ↔ téléphone (AES-GCM, clé dérivée du jeton du téléphone) */
window.RubbyRelay = (() => {
  const enc = new TextEncoder(), dec = new TextDecoder();
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  const sha = async s => crypto.subtle.digest('SHA-256', enc.encode(s));
  const b64 = u => { let s = ''; const a = new Uint8Array(u); for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); };
  const ub64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  /* th = empreinte SHA-256 (hex) du jeton du téléphone */
  async function open(th) {
    const ch = 'rl-' + hex(await sha('rubby-relay-ch:' + th)).slice(0, 40);
    const key = await crypto.subtle.importKey('raw', await sha('rubby-relay-key:' + th), 'AES-GCM', false, ['encrypt', 'decrypt']);
    return {
      ch,
      async seal(obj) { const iv = crypto.getRandomValues(new Uint8Array(12)); const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj))); return { i: b64(iv), d: b64(c) }; },
      async open(p) { try { const b = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ub64(p.i) }, key, ub64(p.d)); return JSON.parse(dec.decode(b)); } catch (e) { return null; } }
    };
  }
  const tokenHash = async token => hex(await sha(String(token)));
  return { open, tokenHash };
})();
