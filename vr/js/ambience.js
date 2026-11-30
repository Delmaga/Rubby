// Sons d'ambiance spatialisés, fabriqués dans le navigateur (aucun fichier audio, aucune licence) :
//  - la fontaine du jardin zen (filet d'eau) : plus fort quand on s'approche,
//  - la piscine (clapotis) sur la terrasse,
//  - la ville au loin (rumeur grave) plus présente près des baies et dehors.
export class Ambience {
  constructor(app) { this.app = app; this.on = false; }
  _noise(AC, sec, color) {
    const len = AC.sampleRate * sec, buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0); let b = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; if (color === 'brown') { b = (b + 0.02 * w) / 1.02; d[i] = b * 3.5; } else d[i] = w * 0.5; }
    const s = AC.createBufferSource(); s.buffer = buf; s.loop = true; return s;
  }
  start(AC, dest) {
    if (this.on) return; this.on = true; this.AC = AC;
    // fontaine : bruit blanc filtré (bande 1–4 kHz) modulé finement = eau qui coule
    const f = this._noise(AC, 3), bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2200; bp.Q.value = 0.7;
    this.gF = AC.createGain(); this.gF.gain.value = 0; const lfo = AC.createOscillator(), lg = AC.createGain(); lfo.frequency.value = 7; lg.gain.value = 350; lfo.connect(lg).connect(bp.frequency); lfo.start();
    f.connect(bp).connect(this.gF).connect(dest); f.start();
    // piscine : bruit rose grave, très doux, clapotis lent
    const p = this._noise(AC, 4, 'brown'), lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
    this.gP = AC.createGain(); this.gP.gain.value = 0; const l2 = AC.createOscillator(), l2g = AC.createGain(); l2.frequency.value = 0.35; l2g.gain.value = 0.25; l2.connect(l2g).connect(this.gP.gain); l2.start();
    p.connect(lp).connect(this.gP).connect(dest); p.start();
    // ville : rumeur très grave et lointaine
    const c = this._noise(AC, 5, 'brown'), lc = AC.createBiquadFilter(); lc.type = 'lowpass'; lc.frequency.value = 220;
    this.gC = AC.createGain(); this.gC.gain.value = 0; c.connect(lc).connect(this.gC).connect(dest); c.start();
  }
  update(pos) {
    if (!this.on) return; const W = this.app.world, t = this.AC.currentTime;
    const fp = W.fountainPos; const df = fp ? Math.hypot(pos.x - fp.x, pos.z - fp.z) : 99;
    this.gF.gain.setTargetAtTime(Math.min(0.5, 0.6 / (1 + df * df * 0.25)), t, 0.3);
    const dp = Math.hypot(Math.max(0, Math.abs(pos.x + 5) - 7), Math.max(0, Math.abs(pos.z + 16.5) - 3));
    this.gP.gain.setTargetAtTime(pos.z < -8 ? Math.min(0.35, 0.5 / (1 + dp * 0.5)) : 0.02, t, 0.4);
    const out = pos.z < -8 ? 1 : Math.max(0, 1 - (pos.z + 8) / 8);
    this.gC.gain.setTargetAtTime(0.06 + 0.25 * out, t, 0.6);
  }
}
