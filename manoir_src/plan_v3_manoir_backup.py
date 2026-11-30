# Plan du manoir de Rubby (coordonnées three.js : x = est, y = haut, z = sud ; la ville est au nord, z < 0)
# Ce fichier est la seule source : Blender (build.py) construit/cuit ce plan, gen.py écrit layout.js pour le jeu.
import math
PI = math.pi
BOXES, CYLS, COLL, SURF, PROPS, GLASS, WATER = [], [], [], [], [], [], []
LIGHTS = {'jour': [], 'nuit': []}
ANCH = {}
H1, H2, HB = 4.2, 8.0, 7.0
X0, X1, ZN, ZS, ZT = -30.0, 30.0, -12.0, 16.0, -28.0
WARM = (1.0, 0.76, 0.52)

def zone_of(x, z):
    if z < ZN - 0.01: return 'ext'
    if z < -1: return 'ouest' if x < -14 else ('est' if x > 14 else 'centre')
    return 'ouest' if x < -6 else ('est' if x > 6 else 'centre')

def box(name, mat, cx, cy, cz, sx, sy, sz, bevel=0.0, zone=None, floor=False):
    BOXES.append(dict(name=name, mat=mat, c=(cx, cy, cz), s=(sx, sy, sz), bevel=bevel, zone=zone or zone_of(cx, cz), floor=floor))
def cyl(name, mat, cx, cy, cz, r, h, seg=32, zone=None, r2=None):
    CYLS.append(dict(name=name, mat=mat, c=(cx, cy, cz), r=r, r2=r if r2 is None else r2, h=h, seg=seg, zone=zone or zone_of(cx, cz)))
def coll(x0, z0, x1, z1, h=3.0, kind='obj'):
    COLL.append([round(min(x0, x1), 3), round(min(z0, z1), 3), round(max(x0, x1), 3), round(max(z0, z1), 3), round(h, 2), kind])
def surf(x0, x1, z0, z1, y): SURF.append([round(min(x0, x1), 3), round(max(x0, x1), 3), round(min(z0, z1), 3), round(max(z0, z1), 3), round(y, 3)])
def prop(name, x, y, z, ry=0.0, sc=1.0): PROPS.append([name, x, y, z, round(ry, 5)] + ([sc] if sc != 1 else []))
def light(ph, kind, x, y, z, energy, color=WARM, size=0.08, rot=None):
    LIGHTS[ph].append(dict(kind=kind, p=(x, y, z), e=energy, c=color, size=size, rot=rot))

# repère local de meuble : (lx, lz) tournés de rot autour de y (l'avant local est +z)
def R(x, z, rot, lx, lz):
    c, s = math.cos(rot), math.sin(rot)
    return x + lx * c + lz * s, z - lx * s + lz * c
def lbox(name, mat, x, z, rot, lx, ly, lz, sx, sy, sz, bevel=0.0, zone=None):
    px, pz = R(x, z, rot, lx, lz)
    q = round(rot / (PI / 2)) % 2
    if q: sx, sz = sz, sx
    box(name, mat, px, ly, pz, sx, sy, sz, bevel, zone)
    return px, pz, sx, sz

# ---------------------------------------------------------------- murs
def wall(name, x0, z0, x1, z1, h, mat='wall_plaster', holes=(), y0=0.0, t=0.25, base=True, frame='bronze', collide=True):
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
                    if vert: box('%s_pl' % name, 'marble', cc, 0.06, mu, 0.02, 0.12, h0 - u)
                    else: box('%s_pl' % name, 'marble', mu, 0.06, cc, h0 - u, 0.12, 0.02)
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
    if cove:   # plafond suspendu périphérique + ruban LED caché (lumière indirecte)
        d = 0.55; y = h - 0.22
        for (cx, cz, sx, sz) in [((x0 + x1) / 2, z0 + d / 2, x1 - x0, d), ((x0 + x1) / 2, z1 - d / 2, x1 - x0, d), (x0 + d / 2, (z0 + z1) / 2, d, z1 - z0 - 2 * d), (x1 - d / 2, (z0 + z1) / 2, d, z1 - z0 - 2 * d)]:
            box(name + '_soffite', mat, cx, y + 0.11, cz, sx, 0.22, sz)
        for (cx, cz, sx, sz) in [((x0 + x1) / 2, z0 + d + 0.02, x1 - x0 - 2 * d, 0.03), ((x0 + x1) / 2, z1 - d - 0.02, x1 - x0 - 2 * d, 0.03), (x0 + d + 0.02, (z0 + z1) / 2, 0.03, z1 - z0 - 2 * d), (x1 - d - 0.02, (z0 + z1) / 2, 0.03, z1 - z0 - 2 * d)]:
            box(name + '_led', 'led', cx, y + 0.24, cz, sx, 0.02, sz)

def floor(name, mat, x0, x1, z0, z1, y=0.0):
    box(name, mat, (x0 + x1) / 2, y - 0.1, (z0 + z1) / 2, x1 - x0, 0.2, z1 - z0, floor=True)

def spots(x0, x1, z0, z1, h, step=3.0, e=60, color=WARM):
    nx = max(1, round((x1 - x0) / step)); nz = max(1, round((z1 - z0) / step))
    for i in range(nx):
        for j in range(nz):
            x = x0 + (i + 0.5) * (x1 - x0) / nx; z = z0 + (j + 0.5) * (z1 - z0) / nz
            light('nuit', 'POINT', x, h - 0.1, z, e, color, 0.05)
            box('spot_led', 'led', x, h - 0.005, z, 0.12, 0.01, 0.12)

# ---------------------------------------------------------------- mobilier (biseauté)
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

def table(nm, x, z, sx, sz, h=0.75, top='marble', legs='gold', th=0.05, rot=0.0):
    if round(rot / (PI / 2)) % 2: sx, sz = sz, sx
    box(nm + '_plateau', top, x, h - th / 2, z, sx, th, sz, 0.01)
    for dx in (-1, 1):
        for dz in (-1, 1): box(nm + '_pied', legs, x + dx * (sx / 2 - 0.12), (h - th) / 2, z + dz * (sz / 2 - 0.12), 0.05, h - th, 0.05)
    coll(x - sx / 2, z - sz / 2, x + sx / 2, z + sz / 2, h); surf(x - sx / 2, x + sx / 2, z - sz / 2, z + sz / 2, h)

def block_table(nm, x, z, sx, sz, h, mat='marble', rot=0.0):
    if round(rot / (PI / 2)) % 2: sx, sz = sz, sx
    box(nm, mat, x, h / 2, z, sx, h, sz, 0.015)
    coll(x - sx / 2, z - sz / 2, x + sx / 2, z + sz / 2, h); surf(x - sx / 2, x + sx / 2, z - sz / 2, z + sz / 2, h)

def chair(nm, x, z, rot, mat='fabric', legs='gold'):
    lbox(nm + '_assise', mat, x, z, rot, 0, 0.47, 0, 0.5, 0.08, 0.5, 0.025)
    lbox(nm + '_dos', mat, x, z, rot, 0, 0.82, -0.23, 0.48, 0.62, 0.06, 0.025)
    for dx in (-1, 1):
        for dz in (-1, 1): lbox(nm + '_pied', legs, x, z, rot, dx * 0.21, 0.215, dz * 0.21, 0.03, 0.43, 0.03)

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

def lounger(nm, x, z, rot):
    lbox(nm + '_base', 'wood_light', x, z, rot, 0, 0.2, 0.15, 0.75, 0.12, 1.6, 0.02)
    lbox(nm + '_mat', 'fabric_light', x, z, rot, 0, 0.32, 0.25, 0.7, 0.1, 1.4, 0.04)
    px, pz = R(x, z, rot, 0, -0.75)
    CYLS  # dossier incliné : petite pile de boîtes
    for k in range(4): lbox(nm + '_dos', 'fabric_light', x, z, rot, 0, 0.42 + k * 0.1, -0.55 - k * 0.07, 0.7, 0.12, 0.2, 0.04)
    for dz in (-0.6, 0.8): lbox(nm + '_pied', 'wood_light', x, z, rot, 0, 0.07, dz, 0.7, 0.14, 0.06)
    p = R(x, z, rot, 0, 0); coll(p[0] - 0.5, p[1] - 0.9, p[0] + 0.5, p[1] + 0.9, 0.5)

def planter(nm, x, z, r=0.45, h=0.6, mat='travertine'):
    cyl(nm, mat, x, h / 2, z, r, h, 28, r2=r * 0.82); cyl(nm + '_terre', 'soil', x, h - 0.02, z, r * 0.9, 0.04, 28)
    coll(x - r, z - r, x + r, z + r, h)

# ================================================================ ARCHITECTURE
# ---- sols
floor('sol_bureau', 'floor_chevron', -30, -14, ZN, -1)
floor('sol_salon', 'floor_marble', -14, 14, ZN, -1)
floor('sol_cuisine', 'floor_noir', 14, 30, ZN, -1)
floor('sol_biblio', 'floor_chevron', -30, -16, -1, ZS)
floor('sol_galerie_o', 'floor_marble', -16, -6, -1, 3)
floor('sol_chambre', 'floor_chevron', -16, -6, 3, ZS)
floor('sol_atrium', 'floor_marble', -6, 6, -1, ZS)
floor('sol_galerie_e', 'floor_marble', 6, 18, -1, 3)
floor('sol_jeu', 'floor_chevron', 6, 18, 3, ZS)
floor('sol_atelier', 'floor_marble', 18, 30, -1, 7)
floor('sol_cinema', 'carpet', 18, 30, 7, ZS)

# ---- plafonds (le salon et l'atrium montent à 8 m, la bibliothèque à 7 m)
room_ceiling('pl_bureau', -30, -14, ZN, -1, H1)
room_ceiling('pl_salon', -14, 14, ZN, -1, H2)
room_ceiling('pl_cuisine', 14, 30, ZN, -1, H1)
room_ceiling('pl_biblio', -30, -16, -1, ZS, HB, mat='wood_dark', cove=False)
room_ceiling('pl_galerie_o', -16, -6, -1, 3, H1, cove=False)
room_ceiling('pl_chambre', -16, -6, 3, ZS, H1)
room_ceiling('pl_atrium', -6, 6, -1, ZS, H2, hole=(-4, 4, 3, 13), cove=False)
room_ceiling('pl_galerie_e', 6, 18, -1, 3, H1, cove=False)
room_ceiling('pl_jeu', 6, 18, 3, ZS, H1)
room_ceiling('pl_atelier', 18, 30, -1, 7, H1)
room_ceiling('pl_cinema', 18, 30, 7, ZS, H1, mat='acoustic', cove=False)
# caissons du salon (poutres plaquées bois + filet d'or)
for i in range(1, 7):
    x = -14 + i * 4; box('caisson_x', 'wood_light', x, H2 - 0.25, -6.5, 0.3, 0.5, 11); box('caisson_xo', 'gold', x, H2 - 0.505, -6.5, 0.08, 0.01, 11)
for j in range(1, 3):
    z = ZN + j * 11 / 3; box('caisson_z', 'wood_light', 0, H2 - 0.25, z, 28, 0.5, 0.3); box('caisson_zo', 'gold', 0, H2 - 0.505, z, 28, 0.01, 0.08)
# poutres sombres de la bibliothèque
for i in range(1, 6): box('poutre_biblio', 'wood_dark', -30 + i * 14 / 6 * 1.0 + 0.0, HB - 0.25, 7.5, 0.3, 0.5, 17)
# verrière de l'atrium : structure bronze
for i in range(5): box('verriere_x', 'bronze', -4 + i * 2, H2 + 0.35, 8, 0.08, 0.1, 10)
for j in range(6): box('verriere_z', 'bronze', 0, H2 + 0.35, 3 + j * 2, 8, 0.1, 0.08)
for (cx, cz, sx, sz) in [(0, 3, 8.2, 0.25), (0, 13, 8.2, 0.25), (-4, 8, 0.25, 10), (4, 8, 0.25, 10)]: box('puits', 'ceiling', cx, H2 + 0.15, cz, sx, 0.6, sz)
GLASS.append(dict(roof=True, x0=-4, x1=4, z0=3, z1=13, y=H2 + 0.42))

# ---- façade nord vitrée (on peut sortir sur la terrasse par le salon, la cuisine et le bureau)
FACADE_OPEN = [(-22.5, 3.0), (0, 5.0), (22.5, 3.0)]
for (x0, x1, h) in [(-30, -14, H1), (-14, 14, H2), (14, 30, H1)]:
    box('facade_seuil', 'bronze', (x0 + x1) / 2, 0.02, ZN, x1 - x0, 0.04, 0.16)
    box('facade_linteau', 'bronze', (x0 + x1) / 2, h - 0.08, ZN, x1 - x0, 0.16, 0.18)
    n = round((x1 - x0) / 2.0)
    for i in range(n + 1): box('meneau', 'bronze', x0 + i * (x1 - x0) / n, h / 2, ZN, 0.07, h, 0.14)
    if h > 5: box('traverse', 'bronze', (x0 + x1) / 2, 4.2, ZN, x1 - x0, 0.07, 0.14)
    GLASS.append(dict(vert=False, c=ZN, u0=x0, u1=x1, y0=0, y1=h, facade=True))
u = X0
for (cx, w) in FACADE_OPEN:
    coll(u, ZN - 0.08, cx - w / 2, ZN + 0.08, 8, 'wall'); u = cx + w / 2
coll(u, ZN - 0.08, X1, ZN + 0.08, 8, 'wall')
ANCH['facadeOpen'] = FACADE_OPEN
# acrotères et débord de toit (vus depuis la terrasse)
box('toit_salon', 'ceiling', 0, H2 + 0.45, -6.5, 28.6, 0.3, 12.0)
box('bandeau_salon', 'gold', 0, H2 + 0.45, ZN - 0.3, 28.6, 0.32, 0.04)
for (x0, x1) in [(-30, -14), (14, 30)]:
    box('auvent', 'ceiling', (x0 + x1) / 2, H1 + 0.45, ZN - 1.5, x1 - x0, 0.3, 3.0)
    box('auvent_or', 'gold', (x0 + x1) / 2, H1 + 0.45, ZN - 3.0, x1 - x0, 0.32, 0.04)
    for i in range(4): light('nuit', 'POINT', x0 + (i + 0.5) * (x1 - x0) / 4, H1 + 0.2, ZN - 1.5, 50, WARM, 0.05)
box('toit_bas', 'ceiling', 0, H1 + 0.6, 7.5, 60.4, 0.01, 17.4, zone='ext')

# ---- murs extérieurs
wall('mur_o_bureau', X0, ZN, X0, -1, H1, holes=[(-6.5, 3.0, 0.9, 3.4)])
wall('mur_o_biblio', X0, -1, X0, ZS, HB)
wall('mur_e_cuisine', X1, ZN, X1, -1, H1, holes=[(-6.5, 5.0, 1.05, 3.4)])
wall('mur_e_atelier', X1, -1, X1, 7, H1, holes=[(3.0, 4.0, 1.0, 3.4)])
wall('mur_e_cinema', X1, 7, X1, ZS, H1)
wall('mur_s_biblio', -30, ZS, -16, ZS, HB, holes=[(-23, 3.0, 1.0, 5.8)])
wall('mur_s_chambre', -16, ZS, -6, ZS, H1, holes=[(-11, 4.0, 0.7, 3.4)])
wall('mur_s_atrium', -6, ZS, 6, ZS, H2, mat='travertine', holes=[(0, 3.2, 0.0, 4.6)], collide=False)
coll(-6, ZS - 0.13, 6, ZS + 0.13, 8, 'wall')
box('porte_entree_g', 'bronze', -0.8, 2.3, ZS - 0.08, 1.58, 4.6, 0.08); box('porte_entree_d', 'bronze', 0.8, 2.3, ZS - 0.08, 1.58, 4.6, 0.08)
for x in (-0.15, 0.15): box('poignee', 'gold', x, 1.3, ZS - 0.15, 0.04, 1.2, 0.04)
wall('mur_s_jeu', 6, ZS, 18, ZS, H1, holes=[(7.8, 2.4, 1.0, 3.4), (16.2, 2.4, 1.0, 3.4)])
wall('mur_s_cinema', 18, ZS, 30, ZS, H1)

# ---- cloisons
wall('cl_bureau_salon', -14, ZN, -14, -1, H2, holes=[(-6.5, 4.0, 0.0, 3.6)])
wall('cl_salon_cuisine', 14, ZN, 14, -1, H2, holes=[(-6.5, 4.0, 0.0, 3.6)])
wall('cl_bureau_sud', -30, -1, -16, -1, HB, holes=[(-23, 2.4, 0.0, 3.0)])
wall('cl_bureau_sud2', -16, -1, -14, -1, H1)
wall('cl_cuisine_sud', 14, -1, 30, -1, H1, holes=[(16.2, 2.4, 0.0, 3.0), (21.0, 2.4, 0.0, 3.0)])
wall('retombee_o', -14, -1, -6, -1, H2, y0=H1, base=False, frame=None)
wall('retombee_e', 6, -1, 14, -1, H2, y0=H1, base=False, frame=None)
wall('cl_biblio_est', -16, -1, -16, ZS, HB, holes=[(1.0, 2.4, 0.0, 3.0)])
wall('cl_chambre_nord', -16, 3, -6, 3, H1, holes=[(-8.2, 2.0, 0.0, 2.8)])
wall('cl_chambre_atrium', -6, 3, -6, ZS, H2, mat='travertine')
wall('retombee_ao', -6, -1, -6, 3, H2, y0=H1, base=False, frame=None)
wall('cl_jeu_atrium', 6, 3, 6, ZS, H2, mat='travertine')
wall('retombee_ae', 6, -1, 6, 3, H2, y0=H1, base=False, frame=None)
wall('cl_jeu_nord', 6, 3, 18, 3, H1, holes=[(12, 3.0, 0.0, 3.0)])
wall('cl_est', 18, -1, 18, ZS, H1, holes=[(1.0, 2.4, 0.0, 3.0), (11.5, 2.0, 0.0, 2.8)])
wall('cl_atelier_cinema', 18, 7, 30, 7, H1)
# colonnes marbre entre salon et atrium
for x in (-6, 6):
    box('colonne', 'marble', x, H1 / 2, -1, 0.6, H1, 0.6, 0.02); coll(x - 0.3, -1.3, x + 0.3, -0.7, H1, 'wall')
    box('colonne_bague', 'gold', x, 0.15, -1, 0.66, 0.06, 0.66)

# ================================================================ TERRASSE, PISCINE À DÉBORDEMENT, BASKET
PX0, PX1, PZ0, PZ1 = -11.0, 11.0, -27.0, -18.5
floor('terrasse_o', 'deck', X0, PX0, ZT, ZN)
floor('terrasse_e', 'deck', PX1, X1, ZT, ZN)
floor('terrasse_s', 'deck', PX0, PX1, PZ1, ZN)
box('bassin_fond', 'mosaic', 0, -1.45, (PZ0 + PZ1) / 2, PX1 - PX0, 0.1, PZ1 - PZ0, zone='ext')
for (cx, cz, sx, sz) in [(PX0 - 0.1, (PZ0 + PZ1) / 2, 0.2, PZ1 - PZ0), (PX1 + 0.1, (PZ0 + PZ1) / 2, 0.2, PZ1 - PZ0), (0, PZ1 + 0.1, PX1 - PX0 + 0.4, 0.2)]:
    box('bassin_paroi', 'mosaic', cx, -0.72, cz, sx, 1.45, sz, zone='ext')
box('bassin_debord', 'noir', 0, -0.78, PZ0 - 0.15, PX1 - PX0 + 0.4, 1.38, 0.3, zone='ext')   # bord à débordement (affleurant sous l'eau)
box('bassin_caniveau', 'noir', 0, -0.4, PZ0 - 0.65, PX1 - PX0 + 0.4, 0.2, 0.7, zone='ext')
box('bassin_rebord', 'deck', 0, -0.2, ZT + 0.15, PX1 - PX0 + 0.4, 0.4, 0.3, zone='ext')
box('margelle_s', 'travertine', 0, 0.02, PZ1 + 0.25, PX1 - PX0 + 0.5, 0.06, 0.5, zone='ext')
for x in (PX0 - 0.25, PX1 + 0.25): box('margelle', 'travertine', x, 0.02, (PZ0 + PZ1) / 2, 0.5, 0.06, PZ1 - PZ0, zone='ext')
WATER.append(dict(x0=PX0, x1=PX1, z0=PZ0 - 0.3, z1=PZ1, y=-0.12, kind='piscine'))
coll(PX0, PZ0 - 1.0, PX1, PZ1, 0.0, 'water')
for i in range(6):     # projecteurs immergés
    light('nuit', 'AREA', PX0 + 2 + i * (PX1 - PX0 - 4) / 5, -0.7, PZ1 - 0.15, 90, (0.45, 0.8, 1.0), 0.6, rot=(PI / 2, 0, 0))
# garde-corps en verre tout autour (on ne tombe pas !)
for (x0, z0, x1, z1) in [(X0, ZT, X1, ZT), (X0, ZT, X0, ZN), (X1, ZT, X1, ZN)]:
    vert = x0 == x1
    box('gc_socle', 'bronze', (x0 + x1) / 2, 0.04, (z0 + z1) / 2, 0.1 if vert else x1 - x0, 0.08, z1 - z0 if vert else 0.1, zone='ext')
    box('gc_main', 'gold', (x0 + x1) / 2, 1.1, (z0 + z1) / 2, 0.06 if vert else x1 - x0, 0.04, z1 - z0 if vert else 0.06, zone='ext')
    GLASS.append(dict(vert=vert, c=x0 if vert else z0, u0=z0 if vert else x0, u1=z1 if vert else x1, y0=0.08, y1=1.08, rail=True))
    coll(x0 - 0.1, z0 - 0.1, x1 + 0.1, z1 + 0.1, 1.1, 'wall')
# terrain de basket (demi-terrain) à l'est de la terrasse
CX0, CX1, CZ0, CZ1 = 15.5, 29.5, -27.5, -13.0
box('terrain', 'court', (CX0 + CX1) / 2, 0.006, (CZ0 + CZ1) / 2, CX1 - CX0, 0.012, CZ1 - CZ0, zone='ext', floor=True)
HOOP = dict(x=22.5, z=CZ0 + 0.3, face=0.0)       # le panier regarde vers le sud (+z)
box('panier_poteau', 'black', HOOP['x'], 1.75, HOOP['z'] - 0.2, 0.16, 3.5, 0.16, zone='ext'); coll(HOOP['x'] - 0.15, HOOP['z'] - 0.35, HOOP['x'] + 0.15, HOOP['z'] - 0.05, 3.5, 'wall')
box('panier_bras', 'black', HOOP['x'], 3.25, HOOP['z'] + 0.25, 0.1, 0.1, 0.9, zone='ext')
for k in range(2):
    light('nuit', 'SPOT', [CX0 + 0.3, CX1 - 0.3][k], 6.0, (CZ0 + CZ1) / 2, 900, (1, 0.95, 0.88), 0.2, rot=(0, [-0.6, 0.6][k], 0))
    cyl('mat_eclairage', 'black', [CX0 + 0.3, CX1 - 0.3][k], 3.0, (CZ0 + CZ1) / 2, 0.07, 6.0, 12, zone='ext')
    box('projecteur', 'led', [CX0 + 0.45, CX1 - 0.45][k], 6.0, (CZ0 + CZ1) / 2, 0.15, 0.4, 1.0, zone='ext')
ANCH['court'] = dict(x0=CX0, x1=CX1, z0=CZ0, z1=CZ1)
ANCH['hoop'] = HOOP
ANCH['ball'] = [21.0, -16.5]

# salon d'extérieur + brasero à l'ouest de la terrasse
sofa('ext_canape_n', -24, -22.8, 0.0, L=4.0, D=1.0, mat='fabric_light')
sofa('ext_canape_e', -19.8, -19.5, -PI / 2, L=3.2, D=1.0, mat='fabric_light')
sofa('ext_canape_o', -28.2, -19.5, PI / 2, L=3.2, D=1.0, mat='fabric_light')
cyl('brasero', 'noir', -24, 0.2, -19.4, 1.0, 0.4, 40); cyl('brasero_feu', 'gravel', -24, 0.41, -19.4, 0.75, 0.02, 40)
coll(-25, -20.4, -23, -18.4, 0.4); surf(-24.9, -23.1, -20.3, -18.5, 0.41)
light('nuit', 'POINT', -24, 0.7, -19.4, 220, (1.0, 0.55, 0.22), 0.4)
ANCH['fire'] = [-24, 0.43, -19.4]
# transats + parasols côté sud de la piscine
for i, x in enumerate([-8, -4.5, 4.5, 8]):
    lounger('transat%d' % i, x, -15.6, PI)
for x in (-6.25, 6.25):
    cyl('parasol_mat', 'wood_light', x, 1.3, -15.9, 0.035, 2.6, 10); cyl('parasol_toile', 'fabric_light', x, 2.55, -15.9, 0.05, 0.35, 24, r2=1.6)
    table('table_transat%d' % (x > 0), x, -15.9, 0.5, 0.5, 0.45, top='travertine', legs='wood_light')
# jardinières
for (x, z) in [(-13.5, -14.0), (13.5, -14.0), (-13.5, -26.5), (13.5, -26.5), (-29, -13.5), (-29, -26.5), (29.2, -12.8)]:
    planter('jardiniere', x, z, 0.55, 0.65)
for (x, z) in [(-13.5, -14.0), (13.5, -14.0), (-13.5, -26.5), (13.5, -26.5), (-29, -13.5), (-29, -26.5)]: prop('07_bambou_en_pot', x, 0.62, z, 0, 1.25)
for x in range(-28, 15, 4):   # balises lumineuses
    if PX0 - 1 < x < PX1 + 1: continue
    box('balise', 'bronze', x, 0.3, ZT + 0.5, 0.12, 0.6, 0.12, zone='ext'); box('balise_led', 'led', x, 0.52, ZT + 0.56, 0.1, 0.06, 0.02, zone='ext')
    light('nuit', 'POINT', x, 0.5, ZT + 0.7, 25, WARM, 0.05)

# ================================================================ SALON (double hauteur)
rug('tapis_salon', -2.0, -6.0, 7.0, 5.0)
sofa('salon_canape_s', -2.0, -3.6, PI, L=5.0, D=1.1)
sofa('salon_canape_o', -6.0, -6.4, PI / 2, L=3.6, D=1.0)
sofa('salon_canape_e', 2.2, -6.4, -PI / 2, L=3.6, D=1.0)
block_table('table_basse_salon', -2.0, -6.4, 2.4, 1.2, 0.36, 'noir')
block_table('table_basse_salon2', -2.0, -6.4, 1.6, 0.8, 0.42, 'marble')
# cheminée linéaire en marbre noir, adossée au mur du bureau
box('cheminee_salon', 'noir', -13.7, 0.5, -3.2, 0.5, 1.0, 3.2, 0.01); box('cheminee_salon_haut', 'noir', -13.8, 4.0, -3.2, 0.3, 6.0, 3.6)
box('cheminee_salon_foyer', 'black', -13.44, 0.55, -3.2, 0.02, 0.35, 2.6); coll(-14, -4.8, -13.4, -1.6, 1.0)
light('nuit', 'AREA', -13.3, 0.6, -3.2, 120, (1.0, 0.55, 0.25), 2.4, rot=(0, -PI / 2, 0))
ANCH['fireSalon'] = [-13.42, 0.55, -3.2, 2.6]
# salle à manger côté est
rug('tapis_repas', 8.5, -6.5, 5.6, 3.6, 'rug_dark')
table('table_repas', 8.5, -6.5, 4.0, 1.3, 0.76, top='noir', legs='gold')
for i in range(4):
    for s in (-1, 1): chair('chaise_%d_%d' % (i, s), 7.0 + i, -6.5 + s * 1.0, 0.0 if s < 0 else PI)
for s in (-1, 1): chair('chaise_bout', 8.5 + s * 2.4, -6.5, s * PI / 2 * -1)
ANCH['diningLight'] = [8.5, 3.2, -6.5]
# piano à queue (forme simplifiée)
box('piano_caisse', 'black', -9.6, 0.85, -9.4, 1.5, 0.35, 1.9, 0.03); box('piano_couvercle', 'black', -9.6, 1.25, -9.6, 1.45, 0.03, 1.6)
box('piano_clavier', 'white', -9.6, 0.78, -8.38, 1.4, 0.04, 0.18)
for dx, dz in [(-0.6, -8.6), (0.6, -8.6), (0, -10.2)]: box('piano_pied', 'black', -9.6 + dx, 0.34, dz, 0.1, 0.68, 0.1)
box('piano_banc', 'black', -9.6, 0.45, -7.7, 0.8, 0.08, 0.35, 0.02); coll(-10.4, -10.4, -8.8, -8.3, 1.0)
# grand miroir doré + consoles
for x in (-10.5, 10.5):
    if x < 0: block_table('console_salon', x, -1.45, 2.2, 0.45, 0.8, 'marble')
# lustre (dessiné dans le jeu) + lumières cuites
for k in range(8):
    a = k * PI / 4; light('nuit', 'POINT', -2 + 1.1 * math.cos(a), 5.6, -6.4 + 1.1 * math.sin(a), 90, (1, 0.82, 0.6), 0.12)
light('nuit', 'POINT', 8.5, 3.1, -6.5, 140, (1, 0.8, 0.55), 0.3)
spots(-14, 14, ZN, -1, H2, 4.0, 160)
ANCH['chandeliers'] = [[-2.0, 5.6, -6.4, 1.3], [0.0, 5.6, 8.0, 1.0]]
prop('20_canape_angle', 10.8, 0, -2.9, PI)          # coin lecture face à la vue
prop('21_service_the', -2.0, 0.42, -6.4, 0.4)
for (x, z, r) in [(-4.6, -4.0, 0.3), (0.6, -4.0, -0.2), (-2, -3.4, 0.0)]: prop('09_coussin_rouge', x, 0.42, z, r)
for (x, z) in [(-12.8, -11.2), (12.8, -11.2)]: prop('04_lanterne_doree_sol', x, 0, z, 0)
for (x, z) in [(-12.8, -1.8), (12.8, -1.8)]: prop('07_bambou_en_pot', x, 0, z, 0, 1.3)
prop('11_sphere_doree', -11.2, 0.8, -1.45, 0); prop('06_vase_branche_sakura', -9.8, 0.8, -1.45, 0.3)

# ================================================================ BUREAU
rug('tapis_bureau', -22, -6.5, 6.0, 4.4, 'rug_dark')
box('bureau_plateau', 'noir', -22, 0.74, -8.6, 3.0, 0.06, 1.0, 0.01); box('bureau_flanc', 'noir', -23.47, 0.36, -8.6, 0.06, 0.72, 1.0)
box('bureau_caisson', 'noir', -21.0, 0.36, -8.6, 0.7, 0.72, 0.9, 0.01); box('bureau_filet', 'gold', -22, 0.712, -8.09, 3.0, 0.01, 0.01)
coll(-23.5, -9.1, -20.5, -8.1, 0.77); surf(-23.5, -20.5, -9.1, -8.1, 0.77)
ANCH['desk'] = [-22.0, 0.77, -8.6]
block_table('credence', -29.6, -6.5, 0.55, 3.2, 0.8, 'wood_dark'); box('credence_dessus', 'marble', -29.6, 0.815, -6.5, 0.57, 0.03, 3.22)
sofa('bureau_canape', -22, -2.6, PI, L=3.0, D=0.95, mat='leather')
block_table('bureau_table_basse', -22, -4.2, 1.4, 0.7, 0.4, 'marble')
shelves('bureau_etag', -14.4, -11.4, -14.4, -8.6, 3.4, 6, 0.38, face=-1)
spots(-30, -14, ZN, -1, H1, 3.2, 60)
prop('12_fauteuil_gaming', -22.0, 0, -7.7, PI); prop('13_tasse_the', -21.1, 0.77, -8.6, 0.3); prop('14_pot_crayons', -20.8, 0.77, -8.85, 0)
prop('11_sphere_doree', -23.2, 0.77, -8.8, 0); prop('05_bonsai', -29.6, 0.83, -7.4, PI / 2); prop('06_vase_branche_sakura', -29.6, 0.83, -5.4, 0.2)
prop('04_lanterne_doree_sol', -29.2, 0, -11.3, 0); prop('07_bambou_en_pot', -15.0, 0, -1.8, 0, 1.2)

# ================================================================ CUISINE (sol en marbre noir)
block_table('ilot', 22, -6.0, 5.0, 1.4, 0.92, 'marble'); box('ilot_socle', 'noir', 22, 0.05, -6.0, 4.8, 0.1, 1.2)
box('ilot_evier', 'black', 23.4, 0.925, -6.0, 0.8, 0.01, 0.5)
box('plan_mural', 'noir', 29.55, 0.45, -6.0, 0.7, 0.9, 9.6, 0.01); box('plan_mural_dessus', 'marble', 29.5, 0.925, -6.0, 0.8, 0.05, 9.6)
coll(29.1, -10.8, 30, -1.2, 0.95); surf(29.1, 29.9, -10.8, -1.2, 0.95)
box('colonne_frigo', 'wood_dark', 25.5, 1.9, -1.45, 3.0, 3.8, 0.7); box('frigo_poignees', 'gold', 25.5, 1.4, -1.81, 0.04, 1.4, 0.03)
for x in (24.6, 26.4): box('frigo_poignee', 'gold', x, 1.4, -1.81, 0.03, 1.2, 0.03)
coll(24, -1.8, 27, -1.1, 3.8)
box('cave_vin', 'black', 28.5, 1.4, -1.45, 2.0, 2.8, 0.6); coll(27.5, -1.75, 29.5, -1.15, 2.8)
ANCH['wine'] = [28.5, -1.76, 2.0, 2.8]
for i in range(4): prop('15_tabouret', 20.4 + i * 1.05, 0, -4.85, 0)
prop('21_service_the', 21.0, 0.92, -6.1, 0.2); prop('06_vase_branche_sakura', 23.9, 0.92, -6.2, 0, 0.9)
ANCH['pendants'] = [[20.4, 2.4, -6.0], [22.0, 2.4, -6.0], [23.6, 2.4, -6.0]]
for x in (20.4, 22.0, 23.6): light('nuit', 'POINT', x, 2.2, -6.0, 70, WARM, 0.08)
table('table_petitdej', 17.5, -9.0, 1.4, 1.4, 0.75, top='marble', legs='black')
for (dx, dz, r) in [(0, -1, 0.0), (0, 1, PI), (-1, 0, PI / 2), (1, 0, -PI / 2)]: chair('chaise_pdj', 17.5 + dx * 0.95, -9.0 + dz * 0.95, r, 'leather', 'black')
spots(14, 30, ZN, -1, H1, 3.2, 60)
prop('04_lanterne_doree_sol', 29.2, 0, -11.3, 0)

# ================================================================ BIBLIOTHÈQUE (7 m, livres jusqu'au plafond)
shelves('biblio_o', -29.75, -0.6, -29.75, 15.6, 6.6, 12, 0.42, face=1)
shelves('biblio_s', -29.5, 15.75, -24.8, 15.75, 6.6, 12, 0.42, face=-1)
shelves('biblio_s2', -21.2, 15.75, -16.5, 15.75, 6.6, 12, 0.42, face=-1)
shelves('biblio_n', -29.5, -0.75, -24.4, -0.75, 6.6, 12, 0.42, face=1)
# coursive (mezzanine décorative) + échelle sur rail doré
box('coursive', 'wood_dark', -29.0, 3.3, 7.5, 1.1, 0.12, 16.2); box('coursive_rambarde', 'gold', -28.47, 4.25, 7.5, 0.04, 0.04, 16.2)
for i in range(17): box('coursive_barreau', 'gold', -28.47, 3.8, -0.5 + i, 0.025, 0.9, 0.025)
box('rail_echelle', 'gold', -29.45, 3.0, 7.5, 0.03, 0.03, 16.2)
for dz in (-0.25, 0.25): box('echelle_montant', 'wood_dark', -28.85, 1.55, 5.0 + dz, 0.05, 3.1, 0.05)
for k in range(9): box('echelle_barreau', 'gold', -28.85, 0.3 + k * 0.33, 5.0, 0.04, 0.03, 0.5)
# cheminée monumentale
box('cheminee_b', 'marble', -16.4, 0.65, 8.0, 0.6, 1.3, 3.0, 0.02); box('cheminee_b_foyer', 'black', -16.11, 0.6, 8.0, 0.02, 0.7, 1.8)
box('cheminee_b_manteau', 'marble', -16.4, 1.35, 8.0, 0.75, 0.1, 3.4, 0.01); box('cheminee_b_hotte', 'travertine', -16.3, 4.2, 8.0, 0.4, 5.6, 2.6)
coll(-16.8, 6.3, -16, 9.7, 1.4)
light('nuit', 'AREA', -16.0, 0.6, 8.0, 160, (1.0, 0.55, 0.25), 1.6, rot=(0, -PI / 2, 0))
ANCH['fireBiblio'] = [-16.1, 0.6, 8.0, 1.8]
rug('tapis_biblio', -20.5, 8.0, 5.5, 4.2)
table('table_ronde', -21.0, 6.6, 1.1, 1.1, 0.48, top='marble', legs='gold')
block_table('grande_table_lecture', -24.0, 2.6, 3.2, 1.2, 0.76, 'wood_dark')
for i in range(3):
    for s in (-1, 1): chair('chaise_lect', -25.1 + i * 1.1, 2.6 + s * 0.85, 0.0 if s < 0 else PI, 'leather', 'black')
prop('18_fauteuil_lecture', -19.2, 0, 6.8, -2.3); prop('18_fauteuil_lecture', -19.2, 0, 9.4, -0.8)
prop('19_banquette', -23.5, 0, 9.4, PI / 2)
prop('21_service_the', -21.0, 0.48, 6.4, 0); prop('13_tasse_the', -20.8, 0.48, 6.8, 0)
ANCH['book'] = [-21.15, 0.49, 6.85]
for (x, z, r) in [(-29.6, 2.0, PI / 2), (-29.6, 12.0, PI / 2), (-27.0, 15.6, 0)]: prop('08_plante_tombante', x, 6.2, z, r)
for z in (2.5, 7.5, 12.5): light('nuit', 'POINT', -22.5, HB - 0.6, z, 120, WARM, 0.1)
light('nuit', 'POINT', -19.6, 1.6, 8.1, 60, WARM, 0.1)
for z in (1, 5, 9, 13): light('nuit', 'POINT', -28.3, 3.0, z, 35, WARM, 0.05)

# ================================================================ CHAMBRE DE RUBBY
BED = dict(x=-14.55, z=9.5)  # tête de lit contre le mur ouest (x = -16)
box('lit_tete', 'fabric', -15.8, 1.0, 9.5, 0.2, 2.0, 2.6, 0.05)
box('lit_tete_or', 'gold', -15.68, 2.02, 9.5, 0.04, 0.04, 2.6)
box('lit_cadre', 'wood_dark', -14.6, 0.2, 9.5, 2.3, 0.3, 2.2, 0.03)
box('lit_matelas', 'white', -14.55, 0.48, 9.5, 2.15, 0.26, 2.05, 0.06)
box('lit_couette', 'fabric_red', -14.2, 0.62, 9.5, 1.55, 0.06, 2.12, 0.03)
for dz in (-0.5, 0.5): box('lit_oreiller', 'white', -15.45, 0.68, 9.5 + dz, 0.38, 0.16, 0.85, 0.07)
box('lit_jete', 'gold', -13.55, 0.66, 9.5, 0.4, 0.02, 2.14)
coll(-16, 8.3, -13.4, 10.7, 0.7); surf(-15.6, -13.5, 8.6, 10.4, 0.66)
ANCH['bed'] = BED
for dz in (-1.75, 1.75):
    block_table('chevet', -15.6, 9.5 + dz, 0.55, 0.5, 0.55, 'noir')
    light('nuit', 'POINT', -15.6, 1.1, 9.5 + dz, 30, WARM, 0.08)
prop('03_lanterne_papier', -15.6, 0.56, 7.75, 0, 0.6); prop('03_lanterne_papier', -15.6, 0.56, 11.25, 0, 0.6)
box('banc_lit', 'fabric', -12.9, 0.24, 9.5, 0.45, 0.48, 1.8, 0.04); coll(-13.2, 8.6, -12.6, 10.4, 0.48)
rug('tapis_chambre', -13.0, 9.5, 4.6, 4.0)
box('dressing', 'wood_dark', -12.8, 1.6, 3.45, 5.0, 3.2, 0.6, 0.01); coll(-15.3, 3.1, -10.3, 3.8, 3.2)
for i in range(5): box('dressing_poignee', 'gold', -14.8 + i, 1.4, 3.77, 0.03, 0.9, 0.03)
block_table('coiffeuse', -6.6, 11.5, 0.5, 1.4, 0.76, 'marble')
sofa('chambre_fauteuil', -8.0, 5.0, PI * 0.75, L=1.0, D=0.9, mat='fabric_red')
spots(-16, -6, 3, ZS, H1, 3.2, 45)
for (x, z, r) in [(-15.4, 9.0, 0.2), (-15.4, 10.0, -0.2)]: prop('09_coussin_rouge', x, 0.7, z, r, 0.8)
prop('06_vase_branche_sakura', -6.6, 0.77, 12.0, 0); prop('07_bambou_en_pot', -6.6, 0, 3.6, 0, 1.1)

# ================================================================ ATRIUM DU SAKURA (verrière, bassin miroir)
box('ile_sakura', 'travertine', 0, 0.2, 8.0, 3.2, 0.4, 3.2, 0.03)
box('ile_terre', 'soil', 0, 0.405, 8.0, 2.9, 0.02, 2.9)
for (cx, cz, sx, sz) in [(0, 3.85, 8.3, 0.3), (0, 12.15, 8.3, 0.3), (-4.0, 8, 0.3, 8.0), (4.0, 8, 0.3, 8.0)]: box('bassin_mir_bord', 'noir', cx, 0.12, cz, sx, 0.24, sz, 0.01)
box('bassin_mir_fond', 'noir', 0, 0.01, 8, 7.9, 0.02, 7.9)
WATER.append(dict(x0=-3.85, x1=3.85, z0=4.0, z1=12.0, y=0.2, kind='miroir'))
coll(-4.15, 3.7, 4.15, 12.3, 0.25, 'water')
prop('02_grand_sakura', 0, 0.4, 8.0, 0.4, 1.55)
prop('10_rochers_zen', 1.8, 0.21, 10.6, 0, 0.7)
for (x, z) in [(-5.3, 4.2), (5.3, 4.2), (-5.3, 14.8), (5.3, 14.8)]: prop('04_lanterne_doree_sol', x, 0, z, 0)
prop('19_banquette', -5.1, 0, 9.0, PI / 2); prop('19_banquette', 5.1, 0, 9.0, -PI / 2)
for (x, z) in [(-2.5, 15.2), (2.5, 15.2)]: planter('pot_atrium', x, z, 0.4, 0.7, 'noir')
for (x, z) in [(-2.5, 15.2), (2.5, 15.2)]: prop('07_bambou_en_pot', x, 0.68, z, 0, 1.2)
for (x, z) in [(-1.5, 6.6), (1.5, 6.6), (-1.5, 9.4), (1.5, 9.4)]: light('nuit', 'SPOT', x, 0.45, z, 140, (1, 0.8, 0.85), 0.05, rot=(PI, 0, 0))
spots(-6, 6, -1, 3, H2, 3.0, 120); spots(-6, 6, 13, ZS, H2, 3.0, 120)
for (x, z) in [(-5.3, 4.2), (5.3, 4.2), (-5.3, 14.8), (5.3, 14.8)]: light('nuit', 'POINT', x, 0.4, z, 30, (1, 0.7, 0.4), 0.1)

# ================================================================ GALERIES (tableaux)
for (x0, x1) in [(-16, -6), (6, 18)]:
    spots(x0, x1, -1, 3, H1, 3.4, 45)
    rug('tapis_galerie', (x0 + x1) / 2, 1.0, (x1 - x0) - 2.0, 1.6)

# ================================================================ SALLE DE JEU
box('jeu_bureau', 'noir', 12, 0.74, 15.2, 3.8, 0.06, 0.9, 0.01)
for dx in (-1.85, 1.85): box('jeu_bureau_pied', 'noir', 12 + dx, 0.36, 15.2, 0.06, 0.72, 0.9)
coll(10.1, 14.75, 13.9, 16, 0.77); surf(10.1, 13.9, 14.75, 15.65, 0.77)
box('jeu_panneau', 'travertine', 12, 1.9, 15.83, 4.4, 2.8, 0.06)
ANCH['tv'] = [12.0, 1.6, 15.75]
# billard
box('billard_caisse', 'wood_dark', 11.5, 0.62, 8.8, 1.6, 0.25, 2.8, 0.03); box('billard_tapis', 'felt', 11.5, 0.755, 8.8, 1.36, 0.02, 2.56)
for (dx, dz) in [(-0.65, -1.25), (0.65, -1.25), (-0.65, 1.25), (0.65, 1.25)]: box('billard_pied', 'gold', 11.5 + dx, 0.25, 8.8 + dz, 0.14, 0.5, 0.14)
coll(10.7, 7.4, 12.3, 10.2, 0.8); surf(10.75, 12.25, 7.55, 10.05, 0.77)
ANCH['billiard'] = [11.5, 0.775, 8.8]
ANCH['billiardLamp'] = [11.5, 1.75, 8.8]
light('nuit', 'AREA', 11.5, 1.65, 8.8, 120, (1, 0.9, 0.75), 1.4, rot=(0, 0, 0))
sofa('jeu_canape', 7.2, 10.5, PI / 2, L=3.2, D=1.0, mat='leather')
block_table('jeu_bar', 17.3, 6.0, 0.6, 3.0, 1.05, 'noir')
shelves('jeu_etag', 17.8, 7.6, 17.8, 10.4, 2.6, 4, 0.34, face=-1)
spots(6, 18, 3, ZS, H1, 3.4, 40)
light('nuit', 'AREA', 12, 1.6, 15.4, 70, (0.75, 0.55, 1.0), 3.0, rot=(PI / 2, 0, 0))
prop('12_fauteuil_gaming', 12.0, 0, 14.0, 0); prop('25_enceinte', 10.35, 0.77, 15.3, PI); prop('25_enceinte', 13.65, 0.77, 15.3, PI)
prop('23_manette', 12.5, 0.77, 15.0, 3.4); prop('24_casque_audio', 17.75, 1.38, 8.4, -PI / 2); prop('23_manette', 17.75, 0.73, 9.4, -PI / 2)
prop('22_mini_frigo', 17.4, 0, 13.8, -PI / 2); prop('08_plante_tombante', 17.7, 2.5, 7.9, -PI / 2)
prop('07_bambou_en_pot', 6.8, 0, 15.2, 0, 1.2)

# ================================================================ ATELIER
box('etabli', 'marble', 29.3, 0.9, 3.0, 1.1, 0.08, 4.0, 0.01)
for dz in (-1.6, 1.6): box('etabli_caisson', 'wood_dark', 29.3, 0.43, 3.0 + dz, 1.0, 0.86, 0.8)
coll(28.75, 1.0, 30, 5.0, 0.94); surf(28.75, 29.85, 1.0, 5.0, 0.94)
ANCH['bench'] = [29.2, 0.94, 3.0]
ANCH['vitrine'] = dict(x=21.8, z=6.65, rot=PI)
coll(20.3, 6.3, 23.3, 7, 2.4)
block_table('atelier_table', 23.5, 2.5, 2.0, 1.0, 0.9, 'travertine')
spots(18, 30, -1, 7, H1, 3.2, 55)
prop('15_tabouret', 28.2, 0, 3.0, 0); prop('16_tablette_etabli', 29.4, 0.95, 4.1, -0.4 - PI / 2); prop('14_pot_crayons', 29.5, 0.95, 1.6, 0)
prop('17_panneau_outils', 27.5, 1.6, -0.8, 0); prop('04_lanterne_doree_sol', 19.0, 0, -0.3, 0)

# ================================================================ CINÉMA
box('cine_scene', 'acoustic', 29.2, 0.25, 11.5, 1.5, 0.5, 8.6, 0.02); coll(28.45, 7.2, 30, 15.8, 0.5)
box('cine_cadre', 'black', 29.9, 2.25, 11.5, 0.08, 3.7, 6.6)
ANCH['cinema'] = dict(x=29.84, y=2.25, z=11.5, w=6.2, h=3.4)
for (x, n) in [(25.6, 4), (22.4, 4)]:
    box('cine_estrade', 'carpet', x, 0.05 if x > 24 else 0.15, 11.5, 2.2, 0.1 if x > 24 else 0.3, 8.4, 0.01)
    y0 = 0.1 if x > 24 else 0.3
    for i in range(n):
        z = 11.5 + (i - (n - 1) / 2) * 1.05
        box('fauteuil_cine_assise', 'leather_red', x + 0.05, y0 + 0.24, z, 0.85, 0.28, 0.85, 0.06)
        box('fauteuil_cine_dos', 'leather_red', x - 0.42, y0 + 0.62, z, 0.22, 0.85, 0.85, 0.06)
        for dz in (-0.48, 0.48): box('fauteuil_cine_bras', 'leather_red', x, y0 + 0.36, z + dz, 0.95, 0.5, 0.12, 0.03)
    coll(x - 0.6, 9.2, x + 0.5, 13.8, 0.8)
for z in (8.0, 15.0): prop('25_enceinte', 29.1, 0.5, z, -PI / 2, 2.2)
for i in range(6): light('nuit', 'POINT', 18.4, 0.3, 8 + i * 1.5, 12, (1, 0.3, 0.35), 0.05)
light('nuit', 'AREA', 29.3, 2.2, 11.5, 60, (0.7, 0.75, 1.0), 4.0, rot=(0, PI / 2, 0))
ANCH['stars'] = dict(x0=18.5, x1=29.5, z0=7.5, z1=15.5, y=H1 - 0.02)

# ================================================================ PIÈCES (point de vue du joueur, place de Rubby)
ROOMS = {
    'salon':    dict(name='Grand salon', spot=[-2.0, -1.8], look=0.0, rubby=[0.4, -5.0]),
    'terrasse': dict(name='Terrasse & piscine', spot=[0.0, -13.5], look=0.0, rubby=[2.5, -16.6]),
    'basket':   dict(name='Terrain de basket', spot=[22.5, -14.5], look=0.0, rubby=[18.8, -17.0]),
    'bureau':   dict(name='Bureau', spot=[-22.0, -4.8], look=0.0, rubby=[-20.4, -7.6]),
    'cuisine':  dict(name='Cuisine', spot=[22.0, -2.6], look=0.0, rubby=[23.6, -7.2]),
    'the':      dict(name='Atrium du sakura', spot=[0.0, 1.2], look=PI, rubby=[2.4, 3.0]),
    'biblio':   dict(name='Bibliothèque', spot=[-18.6, 1.2], look=PI * 0.8, rubby=[-21.8, 7.6]),
    'chambre':  dict(name='Chambre', spot=[-8.4, 4.6], look=PI * 0.6, rubby=[-12.2, 7.6]),
    'jeu':      dict(name='Salle de jeu', spot=[12.0, 4.6], look=PI, rubby=[13.6, 11.4]),
    'atelier':  dict(name='Atelier', spot=[23.0, 0.6], look=-PI / 2, rubby=[27.6, 2.0]),
    'cinema':   dict(name='Cinéma', spot=[21.0, 11.5], look=-PI / 2, rubby=[24.0, 11.0]),
}
SLEEP = dict(pos=[-14.4, 9.5], yaw=-PI / 2, y=0.62)
ART = [   # [fichier, x, y, z, rotY, largeur, hauteur]
    ['fuji', -29.86, 2.3, -6.5, PI / 2, 2.4, 1.6],
    ['vague', -5.86, 3.4, 8.0, PI / 2, 5.0, 2.5],
    ['kitsune', 5.86, 3.2, 8.0, -PI / 2, 2.0, 3.0],
    ['sakura', -15.86, 2.75, 9.5, PI / 2, 1.0, 1.5],
    ['sakura', -11.6, 2.0, 2.86, PI, 1.2, 1.8],
    ['fuji', 8.3, 2.0, 2.86, PI, 2.4, 1.6],
    ['vague', 0.0, 6.0, -0.86, 0, 0, 0],
]
ART = [a for a in ART if a[5] > 0]
LAMPS = [[-2, 5.0, -6.4], [8.5, 2.8, -6.5], [-22, 3.4, -6.5], [22, 3.0, -6.0], [-22, 5.5, 7.0], [-11, 3.2, 9.5], [0, 6.0, 8.0], [12, 3.2, 9.0], [24, 3.2, 3.0], [24, 3.2, 11.5], [-12, 3.2, 1.0], [12, 3.2, 1.0]]
PROBES = {'ouest': [-22, 1.4, -5.0], 'centre': [-1.0, 1.4, -4.0], 'est': [22, 1.4, -4.0], 'ext': [0, 1.4, -15.0]}
SIZE = dict(x0=X0, x1=X1, z0=ZT, z1=ZS)
NOEL = [11.5, -2.8]
