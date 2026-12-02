import math
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Rectangle, Circle, Polygon, Arc

fig, ax = plt.subplots(figsize=(14, 9.8), dpi=110)
ax.set_aspect('equal')

def C(x, z):  # plan coords -> centered metres
    return x - 23.0, z - 15.5

def rect(x0, z0, x1, z1, fc, ec='none', lw=0.8, z=1, alpha=1.0, ls='-', hatch=None):
    a, b = C(x0, z0)
    ax.add_patch(Rectangle((a, b), x1 - x0, z1 - z0, fc=fc, ec=ec, lw=lw, zorder=z, alpha=alpha, ls=ls, hatch=hatch))

def circ(x, zz, r, fc, ec='none', lw=0.8, z=3):
    ax.add_patch(Circle(C(x, zz), r, fc=fc, ec=ec, lw=lw, zorder=z))

def line(pts, c, lw, z=3, ls='-'):
    xs, ys = zip(*[C(x, zz) for x, zz in pts])
    ax.plot(xs, ys, color=c, lw=lw, zorder=z, ls=ls, solid_capstyle='butt')

def label(x, z, t):
    a, b = C(x, z)
    ax.plot(a, b, marker='^', color='green', ms=7, zorder=9)
    ax.text(a + 0.25, b + 0.55, t, color='green', fontsize=8, zorder=9)

FURN, FURN_E = '#b89470', '#d9a441'
# deck
rect(0, 0, 46, 31, '#f7f3ec', z=0)
# court + run-off
rect(2, 6, 34, 25, '#b9c2cc', z=1)
rect(4, 8, 32, 23, '#e7cfa6', z=2)
for k0, k1 in ((4, 9.8), (26.2, 32)):
    rect(k0, 13.05, k1, 17.95, '#8e2a2e', z=2.5, alpha=0.85)
circ(18, 15.5, 1.8, '#8e2a2e', z=2.5)
W = '#ffffff'
line([(4, 8), (32, 8), (32, 23), (4, 23), (4, 8)], W, 1.4, 3)
line([(18, 8), (18, 23)], W, 1.4, 3)
ax.add_patch(Circle(C(18, 15.5), 1.8, fc='none', ec=W, lw=1.4, zorder=3))
for side in (0, 1):
    bx = 4 if side == 0 else 32; sg = 1 if side == 0 else -1
    hx = bx + sg * 1.575; ft = bx + sg * 5.8
    line([(bx, 13.05), (ft, 13.05), (ft, 17.95), (bx, 17.95)], W, 1.4, 3)
    dz = 6.6; dx = math.sqrt(6.75 ** 2 - dz ** 2)
    line([(bx, 8.9), (hx + sg * dx, 8.9)], W, 1.4, 3); line([(bx, 22.1), (hx + sg * dx, 22.1)], W, 1.4, 3)
    ang = math.degrees(math.atan2(dz, dx))
    c = C(hx, 15.5)
    if side == 0:
        ax.add_patch(Arc(c, 13.5, 13.5, theta1=-ang, theta2=ang, ec=W, lw=1.4, zorder=3))
        ax.add_patch(Arc(C(ft, 15.5), 3.6, 3.6, theta1=-90, theta2=90, ec=W, lw=1.4, zorder=3))
    else:
        ax.add_patch(Arc(c, 13.5, 13.5, theta1=180 - ang, theta2=180 + ang, ec=W, lw=1.4, zorder=3))
        ax.add_patch(Arc(C(ft, 15.5), 3.6, 3.6, theta1=90, theta2=270, ec=W, lw=1.4, zorder=3))
    # hoop: pole pad, arm, backboard, rim
    px = bx - sg * 1.4
    rect(px - 0.6, 14.9, px + 0.6, 16.1, '#333333', z=4)
    line([(px, 15.5), (bx + sg * 1.2, 15.5)], '#333333', 2.2, 4)
    line([(bx + sg * 1.2, 14.6), (bx + sg * 1.2, 16.4)], '#3b6ea8', 3, 5)
    ax.add_patch(Circle(C(hx, 15.5), 0.23, fc='none', ec='#d0451b', lw=1.8, zorder=5))
# racks (movable)
def rack(x, z, rot):
    if rot:
        rect(x - 0.28, z - 0.66, x + 0.28, z + 0.66, FURN, FURN_E, 1.0, z=4)
        for i in range(5): circ(x, z - 0.5 + i * 0.25, 0.11, '#e07a2e', '#7a3a10', 0.4, z=5)
    else:
        rect(x - 0.66, z - 0.28, x + 0.66, z + 0.28, FURN, FURN_E, 1.0, z=4)
        for i in range(5): circ(x - 0.5 + i * 0.25, z, 0.11, '#e07a2e', '#7a3a10', 0.4, z=5)
for x in (8, 13, 18, 23, 28): rack(x, 5.2, 0)
for z in (9.5, 12.5, 15.5, 18.5, 21.5): rack(34.6, z, 1)
for (x, z) in ((8.3, 16.4), (14.0, 11.0), (5.9, 14.6)): circ(x, z, 0.14, '#e07a2e', '#7a3a10', 0.4, z=5)
# bleachers
for z0 in (1.6, 2.6, 3.6):
    rect(6, z0, 30, z0 + 1.0, FURN, FURN_E, 1.0, z=3, alpha=0.55 + 0.15 * (z0 - 1.6))
rect(31.0, 1.8, 31.6, 2.4, '#888888', '#444444', 0.8, z=4)
# floodlight masts (lights)
for (x, z) in ((2.5, 6.4), (18, 6.4), (33.5, 6.4), (2.5, 24.6), (18, 24.6), (33.5, 24.6)):
    circ(x, z, 0.22, 'black', z=6)
# south pond + waterfall
rect(3, 26, 33, 30.4, '#c8a57a', z=2)
rect(3.3, 26.3, 32.7, 30.1, '#8fd3cf', '#2f3b8f', 1.2, z=3)
rect(10, 30.4, 26, 30.95, '#3a3a3a', z=3)
rect(10.4, 30.0, 25.6, 30.4, '#e8f6ff', '#9fc6dd', 0.6, z=4, hatch='|||')
# koi
import random
rnd = random.Random(3)
for i in range(15):
    kx = rnd.uniform(11.8, 16.2) if i < 10 else rnd.uniform(4, 32)
    kz = rnd.uniform(26.8, 29.6); a = rnd.uniform(0, 6.28)
    p = C(kx, kz)
    ax.add_patch(Polygon([(p[0] + math.cos(a) * 0.3, p[1] + math.sin(a) * 0.3), (p[0] + math.cos(a + 2.6) * 0.15, p[1] + math.sin(a + 2.6) * 0.15),
                          (p[0] + math.cos(a + 3.7) * 0.15, p[1] + math.sin(a + 3.7) * 0.15)], fc='#f06a1c', ec='none', zorder=5))
# sakuras
for (x, z, r) in ((6.0, 28.0, 2.4), (30.0, 28.2, 2.5), (39.5, 10.6, 3.2)):
    circ(x, z, r, '#f4b6c8', '#d97a99', 1.0, z=6)
    circ(x, z, 0.25, '#5a3a2a', z=7)
# east garden
rect(35, 8.6, 46, 20.2, '#d9d6d0', z=1)
rect(36.2, 13.0, 44.6, 18.0, '#c8a57a', z=2)
rect(36.5, 13.3, 44.3, 17.7, '#8fd3cf', '#2f3b8f', 1.2, z=3)
for (x, z) in ((45.0, 13.8), (45.2, 14.8), (44.9, 15.8), (45.3, 16.8), (45.0, 17.5)):
    circ(x, z, 0.5, '#4a4a4a', z=4)
rect(44.0, 14.6, 44.35, 16.4, '#e8f6ff', '#9fc6dd', 0.6, z=5, hatch='|||')
for (x, z) in ((41.5, 8.0), (40.6, 9.0), (38.0, 12.0), (36.4, 12.4), (35.6, 19.8), (37.5, 20.0)):
    circ(x, z, 0.32, '#9a958c', '#6d6860', 0.6, z=4)
for (x, z) in ((36.0, 19.3), (45.2, 9.5)):
    rect(x - 0.25, z - 0.25, x + 0.25, z + 0.25, '#ffd28a', '#8a6a3a', 0.8, z=6)
    circ(x, z, 0.08, 'black', z=7)
# arrival: elevator + stairs
rect(42.0, 1.4, 44.6, 4.0, '#3a3a3a', '#2f3b8f', 1.6, z=4)
rect(42.4, 1.8, 44.2, 3.6, '#5a5a5a', z=5)
line([(41.95, 2.3), (41.95, 3.1)], '#f7f3ec', 3, 6)
rect(36.5, 1.2, 40.5, 6.8, '#e0dbd2', '#2f3b8f', 1.2, z=3)
for i in range(1, 20):
    line([(36.5, 1.2 + i * 0.28), (40.5, 1.2 + i * 0.28)], '#9a958c', 0.6, 4)
ax.annotate('', xy=C(38.5, 6.4), xytext=C(38.5, 1.8), arrowprops=dict(arrowstyle='->', color='#555555'), zorder=6)
# pavilion
rect(36.0, 22.0, 45.4, 30.2, '#c9a988', z=2)
rect(35.2, 21.2, 46.2, 31.0, 'none', '#6b4a2e', 1.0, z=3, ls='--')
for (x, z) in ((36.3, 22.3), (45.1, 22.3), (36.3, 29.9), (45.1, 29.9)):
    rect(x - 0.13, z - 0.13, x + 0.13, z + 0.13, '#4a2e1a', z=4)
rect(41.75, 23.2, 42.65, 28.8, FURN, FURN_E, 1.0, z=4)
rect(39.6, 24.6, 40.8, 27.4, '#2a2a2a', '#d9a441', 1.0, z=4)
for z in (22.9, 29.3):
    rect(38.2, z - 0.4, 39.0, z + 0.4, FURN, FURN_E, 1.0, z=4)
rect(44.6, 22.6, 45.2, 24.2, '#2a2a2a', '#d9a441', 0.8, z=4)
for (x, z) in ((38.5, 25), (42.5, 25), (38.5, 28), (42.5, 28)):
    circ(x, z, 0.12, 'black', z=6)
# parapet (walls)
R = '#c8323a'
line([(0, 0), (46, 0), (46, 31), (0, 31), (0, 0)], R, 4, 8)
line([(0, 0), (46, 0), (46, 31), (0, 31), (0, 0)], '#f2b8bb', 1.2, 8.5)
# render viewpoints (magenta)
CAMS = {'terrain': (-3.0, 36.0), 'panier': (9.6, 17.6), 'porte_ballon': (14.6, 7.5), 'koi': (12.5, 26.6),
        'bassin': (26.0, 21.0), 'ascenseur': (37.6, 10.2), 'vue_match': (37.3, 24.2)}
for n, (x, z) in CAMS.items():
    if 0 <= x <= 46 and 0 <= z <= 31:
        circ(x, z, 0.35, '#c020c0', z=9)
# labels
for (x, z, t) in ((18, 12.0, 'terrain'), (18, 3.0, 'gradins'), (20, 27.2, 'bassin koï'), (40.5, 15.0, 'jardin'),
                  (38.5, 4.0, 'escalier'), (43.3, 2.7, 'ascenseur'), (40.5, 26.0, 'pavillon')):
    label(x, z, t)

ax.set_xlim(-25, 25); ax.set_ylim(18, -18)
ax.set_xticks(range(-20, 25, 10)); ax.set_yticks(range(-15, 20, 5))
ax.grid(True, color='#e6e6e6', lw=0.6, zorder=-1)
for s in ax.spines.values(): s.set_color('#bbbbbb')
ax.set_title('Niveau 3 — Toit (46 × 31 m)  ·  rouge : garde-corps vitré 3 m  ·  points noirs : éclairages  ·  points violets : points de vue des rendus', fontsize=9, color='#444444')
plt.tight_layout()
plt.savefig('/home/claude/roof/out/plan_toit.png', dpi=110)
