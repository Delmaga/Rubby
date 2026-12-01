// Navigation dans le manoir : grille d'occupation (murs, meubles, bassins) pour
//  - empêcher le joueur de traverser les murs (glisse le long),
//  - faire marcher Rubby par les portes (A* + lissage).
import { COLL, SIZE } from './layout.js';
const CELL = 0.2;
export class Nav {
  constructor() {
    this.x0 = SIZE.x0 - 1; this.z0 = SIZE.z0 - 1;
    this.nx = Math.ceil((SIZE.x1 - SIZE.x0 + 2) / CELL); this.nz = Math.ceil((SIZE.z1 - SIZE.z0 + 2) / CELL);
    this.coll = COLL.map(c => c.slice()); this.build();
  }
  build() {
    this.player = this._grid(0.18, c => c[5] === 'wall' || c[5] === 'water' || c[4] > 0.6);   // le joueur enjambe les objets bas
    this.rubby = this._grid(0.32, () => true);
  }
  // un meuble a été déplacé / tourné / rangé en mode Déco : ses obstacles suivent
  setGroup(it) {
    const grp = it.src.slice(6), th = (it.r[1] || 0) * Math.PI / 180, c0 = Math.cos(th), s0 = Math.sin(th);
    const [bx, , bz] = it.base, dx = it.p[0] - bx, dz = it.p[2] - bz;
    COLL.forEach((c, i) => {
      if (c[6] !== grp) return;
      if (it.hidden) { this.coll[i] = [0, 0, 0, 0, 0, 'none']; return; }
      const xs = [], zs = [];
      for (const [x, z] of [[c[0], c[1]], [c[2], c[1]], [c[0], c[3]], [c[2], c[3]]]) { const lx = x - bx, lz = z - bz; xs.push(bx + lx * c0 + lz * s0 + dx); zs.push(bz - lx * s0 + lz * c0 + dz); }
      this.coll[i] = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), c[4], c[5], c[6]];
    });
    clearTimeout(this._bt); this._bt = setTimeout(() => this.build(), 150);
  }
  _grid(r, keep) {
    const g = new Uint8Array(this.nx * this.nz).fill(0);
    for (let i = 0; i < this.nx; i++) for (let j = 0; j < this.nz; j++) {
      const x = this.x0 + (i + 0.5) * CELL, z = this.z0 + (j + 0.5) * CELL;
      if (x < SIZE.x0 + r || x > SIZE.x1 - r || z < SIZE.z0 + r || z > SIZE.z1 - r) { g[i + j * this.nx] = 1; continue; }
    }
    for (const c of this.coll || COLL) {
      if (c[5] === 'none' || !keep(c)) continue;
      const i0 = Math.max(0, Math.floor((c[0] - r - this.x0) / CELL)), i1 = Math.min(this.nx - 1, Math.floor((c[2] + r - this.x0) / CELL));
      const j0 = Math.max(0, Math.floor((c[1] - r - this.z0) / CELL)), j1 = Math.min(this.nz - 1, Math.floor((c[3] + r - this.z0) / CELL));
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) g[i + j * this.nx] = 1;
    }
    return g;
  }
  cell(x, z) { return [Math.floor((x - this.x0) / CELL), Math.floor((z - this.z0) / CELL)]; }
  blocked(g, x, z) { const [i, j] = this.cell(x, z); if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) return true; return g[i + j * this.nx] === 1; }
  free(x, z, who = 'player') { return !this.blocked(this[who], x, z); }
  // déplacement du joueur de (x,z) vers (x+dx, z+dz) : glisse le long des murs
  slide(x, z, dx, dz) {
    const g = this.player;
    if (this.blocked(g, x, z)) return [x + dx, z + dz];           // déjà « dans » un obstacle (téléport) : on laisse sortir
    if (!this.blocked(g, x + dx, z + dz)) return [x + dx, z + dz];
    if (!this.blocked(g, x + dx, z)) return [x + dx, z];
    if (!this.blocked(g, x, z + dz)) return [x, z + dz];
    return [x, z];
  }
  nearestFree(x, z, who = 'player') {
    const g = this[who]; if (!this.blocked(g, x, z)) return [x, z];
    const [ci, cj] = this.cell(x, z);
    for (let r = 1; r < 40; r++) for (let di = -r; di <= r; di++) for (const dj of [-r, r]) for (const [a, b] of [[di, dj], [dj, di]]) {
      const i = ci + a, j = cj + b; if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) continue;
      if (!g[i + j * this.nx]) return [this.x0 + (i + 0.5) * CELL, this.z0 + (j + 0.5) * CELL];
    }
    return [x, z];
  }
  los(g, ax, az, bx, bz) {
    const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / (CELL * 0.5));
    for (let k = 1; k < n; k++) if (this.blocked(g, ax + (bx - ax) * k / n, az + (bz - az) * k / n)) return false;
    return true;
  }
  // chemin de Rubby : liste de points [x, z]
  path(ax, az, bx, bz) {
    const g = this.rubby;
    [ax, az] = this.nearestFree(ax, az, 'rubby'); const goal = [bx, bz]; [bx, bz] = this.nearestFree(bx, bz, 'rubby');
    if (this.los(g, ax, az, bx, bz)) return [[bx, bz], goal];
    const nx = this.nx, [si, sj] = this.cell(ax, az), [ti, tj] = this.cell(bx, bz), s = si + sj * nx, tgt = ti + tj * nx;
    const N = nx * this.nz, gs = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const heap = []; const push = (k, f) => { heap.push([f, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    const h = k => Math.hypot((k % nx) - ti, ((k / nx) | 0) - tj);
    gs[s] = 0; push(s, h(s)); let found = false, it = 0;
    while (heap.length && it++ < 200000) {
      const [, k] = pop(); if (closed[k]) continue; closed[k] = 1; if (k === tgt) { found = true; break; }
      const i = k % nx, j = (k / nx) | 0;
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        if (!di && !dj) continue; const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= this.nz) continue;
        const q = a + b * nx; if (g[q] || closed[q]) continue;
        if (di && dj && (g[i + di + j * nx] || g[i + (j + dj) * nx])) continue;   // pas de coin coupé
        const ng = gs[k] + (di && dj ? 1.4142 : 1); if (ng < gs[q]) { gs[q] = ng; from[q] = k; push(q, ng + h(q)); }
      }
    }
    if (!found) return [goal];
    const pts = []; for (let k = tgt; k !== -1; k = from[k]) pts.push([this.x0 + ((k % nx) + 0.5) * CELL, this.z0 + (((k / nx) | 0) + 0.5) * CELL]);
    pts.reverse();
    // lissage : on garde les points dont on ne peut pas se passer
    const out = []; let cur = [ax, az], i = 0;
    while (i < pts.length - 1) { let j = pts.length - 1; while (j > i + 1 && !this.los(g, cur[0], cur[1], pts[j][0], pts[j][1])) j--; out.push(pts[j]); cur = pts[j]; i = j; }
    out.push(goal);
    return out;
  }
}
