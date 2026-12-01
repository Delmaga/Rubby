# Kit de construction du penthouse (coordonnées three.js : x = est, y = haut, z = sud ; la ville est au nord, z < 0)
import math
PI = math.pi
BOXES, CYLS, COLL, SURF, PROPS, GLASS, WATER = [], [], [], [], [], [], []
LIGHTS = {'jour': [], 'nuit': []}
ANCH = {}
H1, H2, HB = 4.2, 4.5, 4.2
X0, X1, ZN, ZS, ZT = -20.0, 20.0, -8.0, 9.6, -22.0
WARM = (1.0, 0.70, 0.42)

def zone_of(x, z):
    if z < ZN - 0.01: return 'ext'
    if z < 0: return 'ouest' if x < -11 else ('est' if x > 7 else 'centre')
    return 'ouest' if x < -7 else ('est' if x > 8 else 'centre')

# meubles mobiles : tout ce qui est construit entre begin() et end() (ou par un helper de meuble) devient un objet séparé,
# déplaçable en mode Déco, avec sa lumière cuite dans l'atlas de sa zone
GRP = [None]; GRP_N = {}
def begin(name):
    GRP_N[name] = GRP_N.get(name, 0) + 1; GRP[0] = name if GRP_N[name] == 1 else '%s_%d' % (name, GRP_N[name])
def end(): GRP[0] = None
def furniture(fn):
    def w(nm, *a, **k):
        if GRP[0] is not None: return fn(nm, *a, **k)
        begin(nm)
        try: return fn(nm, *a, **k)
        finally: end()
    return w
def box(name, mat, cx, cy, cz, sx, sy, sz, bevel=0.0, zone=None, floor=False, seg=2):
    BOXES.append(dict(name=name, mat=mat, c=(cx, cy, cz), s=(sx, sy, sz), bevel=bevel, zone=zone or zone_of(cx, cz), floor=floor, seg=seg, grp=GRP[0]))
def cyl(name, mat, cx, cy, cz, r, h, seg=32, zone=None, r2=None):
    CYLS.append(dict(name=name, mat=mat, c=(cx, cy, cz), r=r, r2=r if r2 is None else r2, h=h, seg=seg, zone=zone or zone_of(cx, cz), grp=GRP[0]))
def coll(x0, z0, x1, z1, h=3.0, kind='obj'):
    COLL.append([round(min(x0, x1), 3), round(min(z0, z1), 3), round(max(x0, x1), 3), round(max(z0, z1), 3), round(h, 2), kind] + ([GRP[0]] if GRP[0] and kind != 'wall' else []))
def surf(x0, x1, z0, z1, y): SURF.append([round(min(x0, x1), 3), round(max(x0, x1), 3), round(min(z0, z1), 3), round(max(z0, z1), 3), round(y, 3)] + ([GRP[0]] if GRP[0] else []))
def prop(name, x, y, z, ry=0.0, sc=1.0): PROPS.append([name, x, y, z, round(ry, 5)] + ([sc] if sc != 1 else []))
def light(ph, kind, x, y, z, energy, color=WARM, size=0.08, rot=None):
    LIGHTS[ph].append(dict(kind=kind, p=(x, y, z), e=energy, c=color, size=size, rot=rot))

# repère local de meuble : (lx, lz) tournés de rot autour de y (l'avant local est +z)
def R(x, z, rot, lx, lz):
    c, s = math.cos(rot), math.sin(rot)
    return x + lx * c + lz * s, z - lx * s + lz * c
def lbox(name, mat, x, z, rot, lx, ly, lz, sx, sy, sz, bevel=0.0, zone=None, seg=2):
    px, pz = R(x, z, rot, lx, lz)
    q = round(rot / (PI / 2)) % 2
    if q: sx, sz = sz, sx
    box(name, mat, px, ly, pz, sx, sy, sz, bevel, zone, seg=seg)
    return px, pz, sx, sz

# ---------------------------------------------------------------- murs
def wall(name, x0, z0, x1, z1, h, mat='wall_plaster', holes=(), y0=0.0, t=0.25, base=True, frame='gold', collide=True):
    """mur droit ; holes = [(centre le long du mur, largeur, bas, haut)] (bas 0 = porte)"""
    vert = abs(x1 - x0) < 1e-6
    a0, a1 = (min(z0, z1), max(z0, z1)) if vert else (min(x0, x1), max(x0, x1))
    c = x0 if vert else z0
    def seg(nm, u0, u1, ya, yb, m=mat, th=t):
        if u1 - u0 < 1e-3 or yb - ya < 1e-3: return
        mu = (u0 + u1) / 2
        if vert: box(nm, m, c, (ya + yb) / 2, mu, th, yb - ya, u1 - u0)
        else: box(nm, m, mu, (ya + yb) / 2, c, u1 - u0, yb - ya, th)
    hs = sorted(holes)
    u = a0; k = 0
    for (hc, hw, hb, ht) in hs:
        h0, h1 = hc - hw / 2, hc + hw / 2
        seg('%s_%d' % (name, k), u, h0, y0, h); k += 1
        seg('%s_%d' % (name, k), h0, h1, ht, h); k += 1          # linteau
        if hb > 0.01: seg('%s_%d' % (name, k), h0, h1, y0, hb); k += 1   # allège (fenêtre)
        if collide and y0 < 0.01:
            if u < h0: coll(*( (c - t / 2, u, c + t / 2, h0) if vert else (u, c - t / 2, h0, c + t / 2) ), h, 'wall')
            if hb > 0.01: coll(*( (c - t / 2, h0, c + t / 2, h1) if vert else (h0, c - t / 2, h1, c + t / 2) ), hb, 'wall')
        # chambranle doré/bronze autour de l'ouverture
        if frame:
            fw, fd = 0.06, t + 0.04
            for uu in (h0 - fw / 2, h1 + fw / 2): seg('%s_cad%d' % (name, k), uu - fw / 2, uu + fw / 2, hb, ht, frame, fd); k += 1
            seg('%s_cad%d' % (name, k), h0 - fw, h1 + fw, ht, ht + fw, frame, fd); k += 1
            if hb > 0.01: seg('%s_cad%d' % (name, k), h0 - fw, h1 + fw, hb - fw, hb, frame, fd); k += 1
        if hb > 0.01 or ht < h - 0.01:
            GLASS.append(dict(vert=vert, c=c, u0=h0, u1=h1, y0=hb, y1=ht)) if hb > 0.01 else None
        u = h1
    seg('%s_%d' % (name, k), u, a1, y0, h)
    if collide and y0 < 0.01 and u < a1: coll(*( (c - t / 2, u, c + t / 2, a1) if vert else (u, c - t / 2, a1, c + t / 2) ), h, 'wall')
    # plinthes des deux côtés (hors portes)
    if base and y0 < 0.01:
        u = a0
        for (hc, hw, hb, ht) in hs + [(a1 + 10, 0, 0, 0)]:
            h0 = min(hc - hw / 2, a1)
            if hb < 0.01:
                if h0 <= u: u = max(u, hc + hw / 2); continue
                for sgn in (-1, 1):
                    cc = c + sgn * (t / 2 + 0.01)
                    mu = (u + h0) / 2
                    if vert: box('%s_pl' % name, 'marble', cc, 0.05, mu, 0.02, 0.1, h0 - u); box('%s_plo' % name, 'gold', cc + sgn * 0.011, 0.1, mu, 0.004, 0.006, h0 - u)
                    else: box('%s_pl' % name, 'marble', mu, 0.05, cc, h0 - u, 0.1, 0.02); box('%s_plo' % name, 'gold', mu, 0.1, cc + sgn * 0.011, h0 - u, 0.006, 0.004)
                u = hc + hw / 2
            elif hb >= 0.01 and False: pass

def room_ceiling(name, x0, x1, z0, z1, h, mat='ceiling', hole=None, cove=True):
    th = 0.3
    if hole:
        hx0, hx1, hz0, hz1 = hole
        box(name + '_a', mat, (x0 + x1) / 2, h + th / 2, (z0 + hz0) / 2, x1 - x0, th, hz0 - z0)
        box(name + '_b', mat, (x0 + x1) / 2, h + th / 2, (hz1 + z1) / 2, x1 - x0, th, z1 - hz1)
        box(name + '_c', mat, (x0 + hx0) / 2, h + th / 2, (hz0 + hz1) / 2, hx0 - x0, th, hz1 - hz0)
        box(name + '_d', mat, (hx1 + x1) / 2, h + th / 2, (hz0 + hz1) / 2, x1 - hx1, th, hz1 - hz0)
    else:
        box(name, mat, (x0 + x1) / 2, h + th / 2, (z0 + z1) / 2, x1 - x0, th, z1 - z0)
    if cove == 'coffre':   # caissons : grille de filets d'or dans le plafond central
        d = 0.6
        nx = max(1, round((x1 - x0 - 2 * d) / 2.4)); nz = max(1, round((z1 - z0 - 2 * d) / 2.4))
        for i in range(1, nx): box(name + '_cais', mat, x0 + d + i * (x1 - x0 - 2 * d) / nx, h - 0.06, (z0 + z1) / 2, 0.16, 0.12, z1 - z0 - 2 * d); box(name + '_caiso', 'gold', x0 + d + i * (x1 - x0 - 2 * d) / nx, h - 0.122, (z0 + z1) / 2, 0.035, 0.004, z1 - z0 - 2 * d)
        for j in range(1, nz): box(name + '_cais', mat, (x0 + x1) / 2, h - 0.06, z0 + d + j * (z1 - z0 - 2 * d) / nz, x1 - x0 - 2 * d, 0.12, 0.16); box(name + '_caiso', 'gold', (x0 + x1) / 2, h - 0.122, z0 + d + j * (z1 - z0 - 2 * d) / nz, x1 - x0 - 2 * d, 0.004, 0.035)
    if cove:   # plafond suspendu périphérique + ruban LED caché (lumière indirecte)
        d = 0.55; y = h - 0.22
        for (cx, cz, sx, sz) in [((x0 + x1) / 2, z0 + d / 2, x1 - x0, d), ((x0 + x1) / 2, z1 - d / 2, x1 - x0, d), (x0 + d / 2, (z0 + z1) / 2, d, z1 - z0 - 2 * d), (x1 - d / 2, (z0 + z1) / 2, d, z1 - z0 - 2 * d)]:
            box(name + '_soffite', mat, cx, y + 0.11, cz, sx, 0.22, sz)
        for (cx, cz, sx, sz) in [((x0 + x1) / 2, z0 + d + 0.02, x1 - x0 - 2 * d, 0.03), ((x0 + x1) / 2, z1 - d - 0.02, x1 - x0 - 2 * d, 0.03), (x0 + d + 0.02, (z0 + z1) / 2, 0.03, z1 - z0 - 2 * d), (x1 - d - 0.02, (z0 + z1) / 2, 0.03, z1 - z0 - 2 * d)]:
            box(name + '_led', 'led', cx, y + 0.24, cz, sx, 0.02, sz); box(name + '_bord', 'gold', cx, y - 0.005, cz, sx if sx > 0.1 else 0.012, 0.01, sz if sz > 0.1 else 0.012)

def floor(name, mat, x0, x1, z0, z1, y=0.0):
    box(name, mat, (x0 + x1) / 2, y - 0.1, (z0 + z1) / 2, x1 - x0, 0.2, z1 - z0, floor=True)

def spots(x0, x1, z0, z1, h, step=3.0, e=60, color=WARM):
    e = e * 0.55
    nx = max(1, round((x1 - x0) / step)); nz = max(1, round((z1 - z0) / step))
    for i in range(nx):
        for j in range(nz):
            x = x0 + (i + 0.5) * (x1 - x0) / nx; z = z0 + (j + 0.5) * (z1 - z0) / nz
            light('nuit', 'POINT', x, h - 0.1, z, e, color, 0.05)
            box('spot_led', 'led', x, h - 0.005, z, 0.12, 0.01, 0.12)

# ---------------------------------------------------------------- mobilier (biseauté)
@furniture
def sofa(nm, x, z, rot, L=3.0, D=1.0, mat='fabric', h=0.42, arms=True, back=True):
    lbox(nm + '_socle', mat, x, z, rot, 0, 0.1, 0, L, 0.2, D, 0.02)
    na = 0.18 if arms else 0
    n = max(1, round((L - 2 * na) / 1.0)); cw = (L - 2 * na) / n
    for i in range(n): lbox(nm + '_assise', mat, x, z, rot, -L / 2 + na + cw * (i + 0.5), 0.2 + (h - 0.2) / 2, 0.08, cw - 0.02, h - 0.2, D - 0.24, 0.06)
    if back:
        lbox(nm + '_dos', mat, x, z, rot, 0, 0.42, -D / 2 + 0.11, L, 0.84, 0.22, 0.05)
        for i in range(n): lbox(nm + '_coussin', mat, x, z, rot, -L / 2 + na + cw * (i + 0.5), h + 0.24, -D / 2 + 0.3, cw - 0.06, 0.44, 0.16, 0.07)
    if arms:
        for s in (-1, 1): lbox(nm + '_bras', mat, x, z, rot, s * (L / 2 - na / 2), 0.33, 0.0, na, 0.66, D, 0.05)
    px, pz = R(x, z, rot, 0, 0); q = round(rot / (PI / 2)) % 2
    sx, sz = (D, L) if q else (L, D); coll(px - sx / 2, pz - sz / 2, px + sx / 2, pz + sz / 2, h)
    surf(px - sx / 2 + 0.1, px + sx / 2 - 0.1, pz - sz / 2 + 0.1, pz + sz / 2 - 0.1, h)

@furniture
def table(nm, x, z, sx, sz, h=0.75, top='marble', legs='gold', th=0.05, rot=0.0):
    if round(rot / (PI / 2)) % 2: sx, sz = sz, sx
    box(nm + '_plateau', top, x, h - th / 2, z, sx, th, sz, 0.01)
    for dx in (-1, 1):
        for dz in (-1, 1): box(nm + '_pied', legs, x + dx * (sx / 2 - 0.12), (h - th) / 2, z + dz * (sz / 2 - 0.12), 0.05, h - th, 0.05)
    coll(x - sx / 2, z - sz / 2, x + sx / 2, z + sz / 2, h); surf(x - sx / 2, x + sx / 2, z - sz / 2, z + sz / 2, h)

@furniture
def block_table(nm, x, z, sx, sz, h, mat='marble', rot=0.0):
    if round(rot / (PI / 2)) % 2: sx, sz = sz, sx
    box(nm, mat, x, h / 2, z, sx, h, sz, 0.015)
    coll(x - sx / 2, z - sz / 2, x + sx / 2, z + sz / 2, h); surf(x - sx / 2, x + sx / 2, z - sz / 2, z + sz / 2, h)

@furniture
def chair(nm, x, z, rot, mat='fabric', legs='gold'):
    lbox(nm + '_assise', mat, x, z, rot, 0, 0.47, 0, 0.5, 0.08, 0.5, 0.025)
    lbox(nm + '_dos', mat, x, z, rot, 0, 0.82, -0.23, 0.48, 0.62, 0.06, 0.025)
    for dx in (-1, 1):
        for dz in (-1, 1): lbox(nm + '_pied', legs, x, z, rot, dx * 0.21, 0.215, dz * 0.21, 0.03, 0.43, 0.03)

@furniture
def rug(nm, x, z, sx, sz, mat='rug'):
    box(nm, mat, x, 0.006, z, sx, 0.012, sz, floor=True)

def shelves(nm, x0, z0, x1, z1, h, rows, depth=0.4, mat='wood_dark', face=1):
    """étagère murale le long d'une ligne ; face = côté (+1/-1) où sont tournés les livres (pour les ancres)"""
    vert = abs(x1 - x0) < 1e-6; L = abs((z1 - z0) if vert else (x1 - x0)); n = max(1, round(L / 1.0))
    a0 = min(z0, z1) if vert else min(x0, x1)
    ys = [0.12 + k * (h - 0.2) / rows for k in range(rows + 1)]
    for y in ys:
        if vert: box(nm + '_tab', mat, x0, y, (z0 + z1) / 2, depth, 0.035, L)
        else: box(nm + '_tab', mat, (x0 + x1) / 2, y, z0, L, 0.035, depth)
    for i in range(n + 1):
        u = a0 + i * L / n
        if vert: box(nm + '_mont', mat, x0, h / 2, u, depth, h, 0.05)
        else: box(nm + '_mont', mat, u, h / 2, z0, 0.05, h, depth)
    if vert: box(nm + '_fond', mat, x0 - face * (depth / 2 - 0.01), h / 2, (z0 + z1) / 2, 0.02, h, L)
    else: box(nm + '_fond', mat, (x0 + x1) / 2, h / 2, z0 - face * (depth / 2 - 0.01), L, h, 0.02)
    if vert: coll(x0 - depth / 2, a0, x0 + depth / 2, a0 + L, h)
    else: coll(a0, z0 - depth / 2, a0 + L, z0 + depth / 2, h)
    ANCH.setdefault('shelves', []).append(dict(vert=vert, c=x0 if vert else z0, a0=a0, a1=a0 + L, n=n, ys=[round(y + 0.02, 3) for y in ys[:-1]], gap=round((h - 0.2) / rows, 3), depth=depth, face=face))

@furniture
def lounger(nm, x, z, rot):
    lbox(nm + '_base', 'wood_light', x, z, rot, 0, 0.2, 0.15, 0.75, 0.12, 1.6, 0.02)
    lbox(nm + '_mat', 'fabric_light', x, z, rot, 0, 0.32, 0.25, 0.7, 0.1, 1.4, 0.04)
    px, pz = R(x, z, rot, 0, -0.75)
    CYLS  # dossier incliné : petite pile de boîtes
    for k in range(4): lbox(nm + '_dos', 'fabric_light', x, z, rot, 0, 0.42 + k * 0.1, -0.55 - k * 0.07, 0.7, 0.12, 0.2, 0.04)
    for dz in (-0.6, 0.8): lbox(nm + '_pied', 'wood_light', x, z, rot, 0, 0.07, dz, 0.7, 0.14, 0.06)
    p = R(x, z, rot, 0, 0); coll(p[0] - 0.5, p[1] - 0.9, p[0] + 0.5, p[1] + 0.9, 0.5)

@furniture
def planter(nm, x, z, r=0.45, h=0.6, mat='travertine'):
    cyl(nm, mat, x, h / 2, z, r, h, 28, r2=r * 0.82); cyl(nm + '_terre', 'soil', x, h - 0.02, z, r * 0.9, 0.04, 28)
    coll(x - r, z - r, x + r, z + r, h)


# ---------------------------------------------------------------- éléments du style (références)
def led(nm, cx, cy, cz, sx, sy, sz, zone=None): box(nm, 'led', cx, cy, cz, sx, sy, sz, zone=zone)

def shoji(nm, x0, z0, x1, z1, y0, y1, t=0.06, face=1, light_e=0):
    """panneau shoji rétroéclairé (papier lumineux + cadre or) le long d'un mur"""
    vert = abs(x1 - x0) < 1e-6
    L = abs((z1 - z0) if vert else (x1 - x0)); cu = ((z0 + z1) / 2) if vert else ((x0 + x1) / 2); c = x0 if vert else z0
    h = y1 - y0; cy = (y0 + y1) / 2
    if vert: box(nm, 'shoji', c, cy, cu, 0.03, h, L)
    else: box(nm, 'shoji', cu, cy, c, L, h, 0.03)
    fw = 0.05
    for (a, b, sa, sb) in [(cu - L / 2 + fw / 2, cy, fw, h), (cu + L / 2 - fw / 2, cy, fw, h), (cu, y0 + fw / 2, L, fw), (cu, y1 - fw / 2, L, fw)]:
        if vert: box(nm + '_cad', 'gold', c + face * 0.02, b, a, t, sb, sa)
        else: box(nm + '_cad', 'gold', a, b, c + face * 0.02, sa, sb, t)
    ANCH.setdefault('shoji', []).append(dict(vert=vert, c=round(c + face * 0.017, 3), u0=round(cu - L / 2, 3), u1=round(cu + L / 2, 3), y0=y0, y1=y1, face=face))
    if light_e:
        n = max(1, round(L / 1.5))
        for i in range(n):
            u = cu - L / 2 + (i + 0.5) * L / n
            light('nuit', 'AREA', *( (c + face * 0.05, cy, u) if vert else (u, cy, c + face * 0.05) ), light_e, (1.0, 0.82, 0.6), 1.2, rot=((0, PI / 2 * face, 0) if vert else (-PI / 2 * face, 0, 0)))

NICHE_SLOTS = []
def niche(nm, x0, z0, x1, z1, y0, y1, rows, face=1, depth=0.38, back='wall_marble'):
    """étagère-niche encastrée éclairée (cadre or, LED sous chaque tablette) ; retourne les emplacements pour les objets"""
    vert = abs(x1 - x0) < 1e-6
    L = abs((z1 - z0) if vert else (x1 - x0)); cu = ((z0 + z1) / 2) if vert else ((x0 + x1) / 2); c = x0 if vert else z0
    cd = c + face * depth / 2
    def B_(n, m, u, y, su, sy, sd):
        if vert: box(n, m, cd + (sd - depth) * 0 , y, u, sd, sy, su)
        else: box(n, m, u, y, cd, su, sy, sd)
    if vert: box(nm + '_fond', back, c + face * 0.01, (y0 + y1) / 2, cu, 0.02, y1 - y0, L)
    else: box(nm + '_fond', back, cu, (y0 + y1) / 2, c + face * 0.01, L, y1 - y0, 0.02)
    ys = [y0 + k * (y1 - y0) / rows for k in range(rows + 1)]
    for y in ys:
        B_(nm + '_tab', 'marble', cu, y, L, 0.04, depth)
        if y < y1 - 0.01:
            if vert: led(nm + '_led', c + face * (depth - 0.04), y + 0.035 if y > y0 else y + 0.03, cu, 0.015, 0.01, L - 0.08)
    for u in (cu - L / 2, cu + L / 2):
        B_(nm + '_mont', 'gold', u, (y0 + y1) / 2, 0.05, y1 - y0, depth)
    # filet d'or en façade
    for y in ys:
        if vert: box(nm + '_or', 'gold', c + face * depth, y, cu, 0.01, 0.045, L)
        else: box(nm + '_or', 'gold', cu, y, c + face * depth, L, 0.045, 0.01)
    if not vert:
        for y in ys[:-1]: led(nm + '_led', cu, y + 0.035, c + face * (depth - 0.04), L - 0.08, 0.01, 0.015)
    slots = []
    n = max(1, round(L / 0.55))
    for k, y in enumerate(ys[:-1]):
        for i in range(n):
            u = cu - L / 2 + (i + 0.5) * L / n
            p = (c + face * depth * 0.5, y + 0.02, u) if vert else (u, y + 0.02, c + face * depth * 0.5)
            slots.append(dict(p=p, h=(y1 - y0) / rows - 0.06, face=face, vert=vert))
    NICHE_SLOTS.extend(slots)
    if vert: coll(c, cu - L / 2, c + face * depth, cu + L / 2, y1)
    else: coll(cu - L / 2, c, cu + L / 2, c + face * depth, y1)
    light('nuit', 'AREA', *( (c + face * (depth + 0.05), (y0 + y1) / 2, cu) if vert else (cu, (y0 + y1) / 2, c + face * (depth + 0.05)) ), 40 * L, (1.0, 0.8, 0.55), min(L, 2.0), rot=((0, PI / 2 * face, 0) if vert else (-PI / 2 * face, 0, 0)))
    return slots

def underglow(nm, x, z, sx, sz, y=0.03, inset=0.06):
    """bande LED sous un meuble (la lueur dorée au sol des références)"""
    for (cx, cz, a, b) in [(x, z - sz / 2 + inset, sx - 2 * inset, 0.012), (x, z + sz / 2 - inset, sx - 2 * inset, 0.012), (x - sx / 2 + inset, z, 0.012, sz - 2 * inset), (x + sx / 2 - inset, z, 0.012, sz - 2 * inset)]:
        led(nm, cx, y, cz, a, 0.01, b)
    light('nuit', 'AREA', x, 0.02, z, 25 * (sx + sz), (1.0, 0.75, 0.45), min(1.5, max(sx, sz)), rot=(PI, 0, 0))

@furniture
def marble_cabinet(nm, x, z, sx, sz, h, rot=0.0, drawers=2, kick=0.08, glow=True):
    """meuble en marbre blanc veiné d'or, joints et poignées or, socle en retrait éclairé"""
    if round(rot / (PI / 2)) % 2: sx, sz = sz, sx
    box(nm + '_socle', 'gold', x, kick / 2, z, sx - 0.08, kick, sz - 0.08)
    box(nm, 'marble', x, kick + (h - kick) / 2, z, sx, h - kick, sz, 0.008)
    box(nm + '_filet', 'gold', x, h - 0.012, z, sx + 0.004, 0.012, sz + 0.004)
    if glow: underglow(nm + '_glow', x, z, sx - 0.1, sz - 0.1, 0.015, 0.0)
    coll(x - sx / 2, z - sz / 2, x + sx / 2, z + sz / 2, h); surf(x - sx / 2, x + sx / 2, z - sz / 2, z + sz / 2, h)
