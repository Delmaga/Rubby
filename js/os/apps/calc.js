/* App : Calculatrice — priorités opératoires, parenthèses, pourcentage,
   historique, saisie au clavier. Sans eval(). */
{
const N = window.NOVA;
function evalM(s) {
  if (!/^[\d+\-*/().%]+$/.test(s)) return null; let i = 0;
  const num = () => { const st = i; while (/[\d.]/.test(s[i] || '')) i++; const v = parseFloat(s.slice(st, i)); if (isNaN(v)) throw 0; if (s[i] === '%') { i++; return v / 100; } return v; };
  const fac = () => { if (s[i] === '(') { i++; const v = exp(); if (s[i++] !== ')') throw 0; return v; } if (s[i] === '-') { i++; return -fac(); } return num(); };
  const term = () => { let v = fac(); while (s[i] === '*' || s[i] === '/') { const o = s[i++], r = fac(); v = o === '*' ? v * r : v / r; } return v; };
  const exp = () => { let v = term(); while (s[i] === '+' || s[i] === '-') { const o = s[i++], r = term(); v = o === '+' ? v + r : v - r; } return v; };
  try { const v = exp(); return i === s.length && isFinite(v) ? Math.round(v * 1e10) / 1e10 : null; } catch (e) { return null; }
}
N.calc = evalM;
N.app({ id: 'calc', name: 'Calculatrice', icon: 'calc', color: '#059669', cat: 'Outils', single: true, w: 330, h: 500, size: '1 Mo',
  desc: 'Calculatrice avec priorités opératoires, parenthèses, pourcentages et historique.',
  launch(win) {
    let ex = '', last = '';
    win.body.innerHTML = `<div class="nv-calc" tabindex="0"><div class="hist" data-h></div><output aria-live="polite">0</output>${['C', '(', ')', '/', '7', '8', '9', '*', '4', '5', '6', '-', '1', '2', '3', '+', '%', '0', '.', '⌫'].map(k => `<button data-k="${k}" class="${'/*-+'.includes(k) ? 'o' : ''}" aria-label="${{ '/': 'diviser', '*': 'multiplier', '-': 'moins', '+': 'plus', '⌫': 'effacer' }[k] || k}">${k === '*' ? '×' : k === '/' ? '÷' : k}</button>`).join('')}<button data-k="=" class="o" style="grid-column:1/-1" aria-label="égal">=</button></div>`;
    const o = win.body.querySelector('output'), h = win.body.querySelector('[data-h]');
    const show = () => { o.textContent = (ex || '0').replace(/\*/g, '×').replace(/\//g, '÷').replace(/\./g, ','); };
    const press = k => { if (k === 'C') ex = ''; else if (k === '⌫') ex = ex.slice(0, -1); else if (k === '=') { const r = evalM(ex); if (r === null) { o.textContent = 'Erreur'; N.sound.play('error'); return; } last = `${ex.replace(/\*/g, '×').replace(/\//g, '÷')} = ${String(r).replace('.', ',')}`; h.textContent = last; ex = String(r); } else ex += k; show(); };
    win.body.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) press(b.dataset.k); });
    win.body.addEventListener('keydown', e => { const m = { Enter: '=', '=': '=', Backspace: '⌫', Escape: 'C', ',': '.' }; const k = m[e.key] || e.key; if (/^[\d+\-*/().%]$/.test(k) || ['=', '⌫', 'C'].includes(k)) { e.preventDefault(); press(k); } });
    win.body.querySelector('.nv-calc').focus();
  } });
}
