import math
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Rectangle, Circle

fig, ax = plt.subplots(figsize=(14, 9.8), dpi=110)
ax.set_aspect('equal')

def C(x, z): return x - 23.0, z - 15.5
def rect(x0, z0, x1, z1, fc, ec='none', lw=0.8, z=1, alpha=1.0, ls='-', hatch=None):
    a, b = C(min(x0, x1), min(z0, z1))
    ax.add_patch(Rectangle((a, b), abs(x1 - x0), abs(z1 - z0), fc=fc, ec=ec, lw=lw, zorder=z, alpha=alpha, ls=ls, hatch=hatch))
def circ(x, zz, r, fc, ec='none', lw=0.8, z=5):
    ax.add_patch(Circle(C(x, zz), r, fc=fc, ec=ec, lw=lw, zorder=z))
def line(pts, c, lw, z=6, ls='-'):
    xs, ys = zip(*[C(x, zz) for x, zz in pts]); ax.plot(xs, ys, color=c, lw=lw, zorder=z, ls=ls, solid_capstyle='butt')
def label(x, z, t):
    a, b = C(x, z); ax.plot(a, b, marker='^', color='green', ms=7, zorder=9)
    ax.text(a + 0.25, b + 0.55, t, color='green', fontsize=8, zorder=9)

FURN, FURN_E = '#b89470', '#d9a441'
WALL = '#c8323a'; GLASS = '#3b6ea8'
def wall(pts, doors=()):  # doors: list of (x,z) centres on that segment, width 1.0
    line(pts, WALL, 3.2, 7)
def glass(pts): line(pts, GLASS, 1.6, 7)
def door(x, z, horiz=True, w=1.0):
    if horiz: line([(x - w / 2, z), (x + w / 2, z)], '#f7f3ec', 4.5, 8)
    else: line([(x, z - w / 2), (x, z + w / 2)], '#f7f3ec', 4.5, 8)
def screens(x, z, n, facing):
    # screens row behind a desk; facing: 'S' means user looks north->screens on north side
    w = 0.62
    for i in range(n):
        off = (i - (n - 1) / 2) * (w + 0.05)
        if facing in 'NS':
            zz = z + (-0.32 if facing == 'N' else 0.32)
            rect(x + off - w / 2, zz - 0.04, x + off + w / 2, zz + 0.04, '#111111', z=6)
        else:
            xx = x + (-0.32 if facing == 'W' else 0.32)
            rect(xx - 0.04, z + off - w / 2, xx + 0.04, z + off + w / 2, '#111111', z=6)
def desk(x, z, w, d, n, facing, chair=True, person=None):
    rect(x - w / 2, z - d / 2, x + w / 2, z + d / 2, '#2a2a2a', FURN_E, 1.0, z=5) if n == 3 else rect(x - w / 2, z - d / 2, x + w / 2, z + d / 2, FURN, FURN_E, 1.0, z=5)
    screens(x, z, n, facing)
    if chair:
        dx, dz = {'N': (0, 0.75), 'S': (0, -0.75), 'W': (0.75, 0), 'E': (-0.75, 0)}[facing]
        circ(x + dx, z + dz, 0.28, '#6d6d6d', '#333333', 0.6, z=5)
        if person: circ(x + dx, z + dz, 0.16, person, z=6)

# floor
rect(0, 0, 46, 31, '#f7f3ec', z=0)
# room fills
rect(0, 0, 14, 11, '#efe0cf', z=0.5)          # ton bureau
for x0, x1 in ((14, 21.5), (21.5, 29), (29, 36)):
    rect(x0, 0, x1, 9, '#f1e6d8', z=0.5)      # Rubby + amis
rect(36, 0, 46, 9, '#e6e1d9', z=0.5)          # arrivée
rect(0, 13, 10, 24, '#dcdde3', z=0.5)         # réunion
rect(10, 11, 36, 24, '#faf7f1', z=0.5)        # open space
rect(36, 9, 46, 31, '#ece7df', z=0.5)         # est
rect(0, 24, 6, 31, '#e3e7ea', z=0.5)          # wc
rect(6, 24, 14, 31, '#cfd8e6', z=0.5)         # serveurs
rect(14, 24, 26, 31, '#efe6d6', z=0.5)        # cuisine
rect(26, 24, 36, 31, '#efe0cf', z=0.5)        # lounge

# vertical circulation (same footprint as roof)
rect(42.0, 1.4, 44.6, 4.0, '#3a3a3a', '#2f3b8f', 1.6, z=4); rect(42.4, 1.8, 44.2, 3.6, '#5a5a5a', z=5)
rect(36.5, 1.2, 40.5, 6.8, '#e0dbd2', '#2f3b8f', 1.2, z=3)
for i in range(1, 20): line([(36.5, 1.2 + i * 0.28), (40.5, 1.2 + i * 0.28)], '#9a958c', 0.6, 4)
ax.annotate('', xy=C(38.5, 1.8), xytext=C(38.5, 6.4), arrowprops=dict(arrowstyle='->', color='#555555'), zorder=6)
# reception desk
rect(40.8, 6.6, 45.4, 7.4, '#2a2a2a', FURN_E, 1.2, z=5); circ(43, 8.1, 0.28, '#6d6d6d', '#333', 0.6)

# ---- your office (NW) ----
desk(6.5, 4.0, 3.2, 1.0, 3, 'N', person=None)
rect(1.0, 0.4, 5.0, 0.9, FURN, FURN_E, 1.0, z=5)              # bibliothèque
rect(10.0, 2.0, 11.2, 6.0, FURN, FURN_E, 1.0, z=5)           # canapé
rect(8.6, 3.2, 9.6, 4.8, '#2a2a2a', FURN_E, 0.8, z=5)        # table basse
rect(1.0, 7.0, 4.6, 10.0, '#c9b9a5', FURN_E, 0.8, z=4)       # tapis
for (x, z) in ((2.0, 8.0), (3.6, 9.0)): circ(x, z, 0.4, FURN, FURN_E, 1.0)   # fauteuils
rect(12.2, 8.6, 13.6, 10.6, '#8fd3cf', '#2f3b8f', 0.8, z=4)  # aquarium/mur d'eau
circ(1.0, 10.3, 0.4, '#7ab27a', '#3f6e3f', 0.8)             # plante
# ---- Rubby + friends ----
for cx, who in ((17.75, 'Rubby'), (25.25, 'Ami 1'), (32.5, 'Ami 2')):
    desk(cx, 3.6, 3.0, 0.95, 3, 'N', person='#d4537e' if who == 'Rubby' else '#c020c0')
    rect(cx - 2.8, 0.4, cx - 0.8, 0.85, FURN, FURN_E, 1.0, z=5)
    rect(cx + 1.6, 6.4, cx + 2.8, 8.4, FURN, FURN_E, 1.0, z=5)
    circ(cx - 2.6, 8.0, 0.35, '#7ab27a', '#3f6e3f', 0.8)
# ---- meeting room ----
rect(2.0, 15.5, 7.6, 21.5, '#2a2a2a', FURN_E, 1.2, z=5)
for z in (16.3, 17.6, 18.9, 20.2): circ(1.4, z + 0.3, 0.28, '#6d6d6d', '#333', 0.6); circ(8.2, z + 0.3, 0.28, '#6d6d6d', '#333', 0.6)
rect(3.0, 13.2, 6.6, 13.4, '#111111', z=6)                  # écran géant
# ---- open space: 2 islands of 6 desks (2 screens) ----
occupied = 0
for ix in (15.5, 27.0):
    for row, facing in ((16.2, 'S'), (18.2, 'N')):
        for k in range(3):
            x = ix + (k - 1) * 1.7
            occupied += 1
            desk(x, row + (0.5 if facing == 'S' else -0.5), 1.6, 0.8, 2, facing,
                 person='#c020c0' if occupied <= 10 else None)
    rect(ix - 2.6, 17.15, ix + 2.6, 17.25, '#b5b0a8', z=6)       # cloison basse
# planters line
for x in (12, 21.25, 33): rect(x - 0.6, 21.8, x + 0.6, 22.6, '#7ab27a', '#3f6e3f', 0.8, z=4)
# ---- south services ----
for x in (1.0, 2.6, 4.2): rect(x, 29.6, x + 1.2, 30.8, '#ffffff', '#888', 0.6, z=4)  # cabines
rect(0.6, 25.0, 5.4, 25.8, '#ffffff', '#888', 0.6, z=4)                              # lavabos
for i in range(4): rect(7.0 + i * 1.7, 29.4, 8.2 + i * 1.7, 30.6, '#1d2b45', '#5aa0e0', 1.0, z=5)  # baies serveurs
rect(15.0, 30.0, 25.0, 30.7, '#2a2a2a', FURN_E, 1.0, z=5)    # plan de travail
rect(18.0, 26.6, 22.6, 27.6, '#2a2a2a', FURN_E, 1.0, z=5)    # îlot
for x in (18.6, 19.8, 21.0, 22.2): circ(x, 28.1, 0.22, '#6d6d6d', '#333', 0.6)
rect(15.0, 25.0, 15.8, 25.8, '#8fd3cf', '#2f3b8f', 1.2, z=6)  # fontaine à eau
rect(27.0, 29.6, 33.0, 30.6, FURN, FURN_E, 1.0, z=5); rect(33.0, 27.0, 34.0, 30.6, FURN, FURN_E, 1.0, z=5)
rect(29.0, 27.2, 31.4, 28.6, '#2a2a2a', FURN_E, 0.8, z=5)
# ---- east wing ----
rect(37.5, 10.5, 39.0, 14.5, FURN, FURN_E, 1.0, z=5); rect(41.0, 11.5, 42.4, 13.5, '#2a2a2a', FURN_E, 0.8, z=5)  # attente
for z0 in (17.2, 20.6):                                       # cabines téléphone
    rect(42.6, z0, 45.6, z0 + 3.0, '#dfe6ee', GLASS, 1.4, z=4); rect(44.6, z0 + 0.8, 45.4, z0 + 2.2, FURN, FURN_E, 0.8, z=5)
rect(37.0, 17.6, 40.0, 19.2, FURN, FURN_E, 1.0, z=5)          # imprimante / rangement
rect(38.0, 26.0, 42.0, 28.4, '#2a2a2a', FURN_E, 1.0, z=5)     # studio visio
rect(37.6, 30.4, 44.4, 30.6, '#111111', z=6)

# ---- walls / glass / doors ----
line([(0, 0), (46, 0), (46, 31), (0, 31), (0, 0)], WALL, 4, 8)
line([(0, 0), (46, 0), (46, 31), (0, 31), (0, 0)], '#f2b8bb', 1.2, 8.5)
glass([(14, 0), (14, 11)]); glass([(0, 11), (14, 11)]); door(12.5, 11, True, 1.4)
for x in (21.5, 29, 36): glass([(x, 0), (x, 9)])
glass([(14, 9), (36, 9)])
for x in (18.5, 26, 33.3): door(x, 9, True, 1.2)
wall([(0, 13), (10, 13)]); glass([(10, 13), (10, 24)]); door(10, 18.5, False, 1.4)
wall([(0, 24), (36, 24)]); door(3, 24, True, 1.0); door(10, 24, True, 1.0); door(20, 24, True, 2.5); door(31, 24, True, 2.5)
wall([(6, 24), (6, 31)]); wall([(14, 24), (14, 31)]); line([(26, 24), (26, 31)], '#b5b0a8', 1.2, 7, '--')
wall([(36, 9), (36, 15)]); wall([(36, 20), (36, 31)])
glass([(36, 24.5), (46, 24.5)]); door(41, 24.5, True, 1.2)
wall([(36, 9), (41, 9)])

# lights (black)
for x in range(13, 36, 4):
    for z in (13, 20): circ(x, z, 0.14, 'black', z=7)
for (x, z) in ((5, 5.5), (17.75, 6), (25.25, 6), (32.5, 6), (5, 18.5), (20, 28), (31, 28), (10, 28), (41, 4.5), (41, 28)):
    circ(x, z, 0.14, 'black', z=7)

for (x, z, t) in ((4.0, 6.2, 'ton bureau'), (15.2, 6.8, 'Rubby'), (22.7, 6.8, 'ami 1'), (30.0, 6.8, 'ami 2'),
                  (4.0, 23.0, 'réunion'), (21.0, 13.0, 'open space'), (1.5, 27.0, 'WC'), (7.2, 27.0, 'serveurs'),
                  (16.0, 29.0, 'cuisine'), (27.5, 26.0, 'lounge'), (37.4, 8.4, 'arrivée'), (39.2, 15.7, 'attente'),
                  (37.2, 22.8, 'cabines'), (38.2, 29.6, 'studio visio'), (43.0, 0.9, 'ascenseur'), (37.0, 0.9, 'escalier')):
    label(x, z, t)

ax.set_xlim(-25, 25); ax.set_ylim(18, -18)
ax.set_xticks(range(-20, 25, 10)); ax.set_yticks(range(-15, 20, 5))
ax.grid(True, color='#e6e6e6', lw=0.6, zorder=-1)
for s in ax.spines.values(): s.set_color('#bbbbbb')
ax.set_title('Niveau 2 — Bureaux (46 × 31 m, plafond 3,6 m)  ·  rouge : murs  ·  bleu : verre  ·  barres noires : écrans  ·  violet : postes occupés (rose : Rubby)  ·  points noirs : éclairages', fontsize=8.5, color='#444444')
plt.tight_layout()
plt.savefig('/home/claude/roof/out/plan_bureaux.png', dpi=110)
