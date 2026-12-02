import math
src = open('/home/claude/roof/plan_bureaux.py').read()
exec(src[:src.index('# floor\n')])
from matplotlib.patches import Circle, Arc, Ellipse, Polygon

def chair(x, z, r=0.25): circ(x, z, r, '#6d6d6d', '#333333', 0.6)
def stool(x, z): circ(x, z, 0.2, '#2a2a2a', FURN_E, 0.8)
def plant(x, z, r=0.4): circ(x, z, r, '#7ab27a', '#3f6e3f', 0.8)
def lamp(x, z): circ(x, z, 0.13, 'black', z=8)
def note(x, z, t, c='#777'):
    a_, b_ = C(x, z); ax.text(a_, b_, t, color=c, fontsize=6.3, ha='center', va='center', zorder=10)
NEON = '#d24aa0'; CY = '#47b6ff'

# zones
rect(0, 0, 46, 31, '#f7f3ec', z=0)
rect(0, 0, 36, 9.5, '#e9e3da', z=0.5)        # bowling
rect(36, 0, 46, 8, '#e6e1d9', z=0.5)         # arrivée
rect(0, 9.5, 14, 22, '#1d1a26', z=0.5)       # club / piste de danse
rect(14, 9.5, 26, 20, '#2a2420', z=0.5)      # bar
rect(26, 9.5, 38, 20, '#2b2228', z=0.5)      # lounge VIP
rect(14, 20, 38, 22, '#faf7f1', z=0.5)       # couloir
rect(0, 22, 8, 31, '#3a2a22', z=0.5)         # cave à vin
rect(8, 22, 20, 31, '#ecebe7', z=0.5)        # réserve déco
rect(20, 22, 38, 31, '#d9d9d9', z=0.5)       # garage
rect(38, 8, 46, 16, '#e3e7ea', z=0.5)        # vestiaires / WC
rect(38, 16, 46, 31, '#e8e4dc', z=0.5)       # salle de sport + spa

# circulation
rect(42.0, 1.4, 44.6, 4.0, '#3a3a3a', '#2f3b8f', 1.6, z=4); rect(42.4, 1.8, 44.2, 3.6, '#5a5a5a', z=5)
rect(36.5, 1.2, 40.5, 6.8, '#e0dbd2', '#2f3b8f', 1.2, z=3)
for i in range(1, 20): line([(36.5, 1.2 + i * 0.28), (40.5, 1.2 + i * 0.28)], '#9a958c', 0.6, 4)
ax.annotate('', xy=C(38.5, 6.4), xytext=C(38.5, 1.8), arrowprops=dict(arrowstyle='->', color='#555555'), zorder=6)

# ---------------- BOWLING : 4 pistes réglementaires (18,29 m) ----------------
for i in range(4):
    z0 = 0.8 + i * 1.95
    rect(1.0, z0 - 0.12, 25.9, z0, '#444444', z=3)                       # gouttière
    rect(1.0, z0, 25.9, z0 + 1.066, '#e7cfa6', '#c9a77a', 0.6, z=3)      # piste bois
    rect(1.0, z0 + 1.066, 25.9, z0 + 1.19, '#444444', z=3)
    for r in range(4):                                                    # quilles (triangle de 10)
        for k in range(r + 1):
            circ(2.2 + (3 - r) * 0.26, z0 + 0.533 + (k - r / 2) * 0.3, 0.06, '#ffffff', '#c8323a', 0.5, z=5)
    line([(16.8, z0 + 0.15), (16.8, z0 + 0.9)], '#c8323a', 0.8, 4, ':')   # flèches de visée
    line([(21.3, z0), (21.3, z0 + 1.066)], '#c8323a', 1.2, 4)                  # ligne de faute à 18,29 m des quilles
rect(0.2, 0.4, 1.0, 8.6, '#111111', z=4); note(0.6, 9.0, 'machines', '#555')
rect(21.3, 0.4, 25.9, 8.6, 'none', '#d9a441', 0.8, z=4, ls='--'); note(23.6, 9.05, "zone d'élan", '#555')
for i in range(2):
    rect(26.2, 1.4 + i * 3.9, 27.0, 3.0 + i * 3.9, '#2a2a2a', CY, 1.0, z=5)   # retour de boules
    for k in range(5): circ(26.6, 1.6 + i * 3.9 + k * 0.32, 0.11, ['#c8323a', '#47b6ff', '#7a3aa0', '#e0a030', '#2a2a2a'][k], z=6)
for i in range(4):
    rect(27.6, 0.6 + i * 2.1, 30.6, 1.6 + i * 2.1, FURN, FURN_E, 1.0, z=4)   # banquettes joueurs
rect(31.0, 0.3, 31.2, 8.8, '#111111', z=6); note(32.2, 4.5, 'écrans de score', '#555')
rect(32.4, 1.0, 35.6, 3.0, '#2a2a2a', FURN_E, 1.0, z=5); note(34.0, 3.4, 'comptoir chaussures', '#555')
rect(32.6, 5.2, 35.6, 8.6, '#c9b9a5', FURN_E, 0.8, z=4); note(34.1, 6.9, 'râtelier boules', '#555')
for (x) in (6, 12, 18): lamp(x, 4.6)

# ---------------- CLUB / PISTE DE DANSE ----------------
for i in range(6):
    for j in range(6):
        c = ['#47b6ff', '#d24aa0', '#7a3aa0', '#e0a030'][(i + j) % 4]
        rect(2.5 + i * 1.3, 12.5 + j * 1.3, 3.7 + i * 1.3, 13.7 + j * 1.3, c, '#111', 0.4, z=4, alpha=0.75)
note(6.4, 20.6, 'piste LED interactive', '#ddd')
rect(10.8, 13.0, 13.4, 18.0, '#111111', NEON, 1.4, z=5); note(12.1, 15.5, 'DJ', '#f0b8e0')
for (x, z) in ((0.6, 10.2), (0.6, 21.4), (13.3, 10.2), (13.3, 21.4)): rect(x - 0.45, z - 0.45, x + 0.45, z + 0.45, '#111', '#555', 0.8, z=5)   # enceintes
rect(0.3, 13.0, 1.6, 20.0, FURN, FURN_E, 1.0, z=4); note(1.0, 21.0, 'banquette', '#ddd')
for (x, z) in ((4, 11), (9, 11), (4, 21.3), (9, 21.3)): circ(x, z, 0.15, CY, z=8)
line([(2.3, 12.3), (10.4, 12.3), (10.4, 20.5), (2.3, 20.5), (2.3, 12.3)], NEON, 1.2, 7)   # rampe lumières

# ---------------- BAR ----------------
rect(15.0, 10.0, 25.0, 10.6, '#2a2a2a', FURN_E, 1.0, z=4); note(20.0, 10.3, 'étagères rétroéclairées', '#ddd')
pts = [(15.5, 12.0), (24.5, 12.0), (24.5, 13.0), (16.5, 13.0), (16.5, 14.5), (15.5, 14.5)]
ax.add_patch(Polygon([C(*p) for p in pts], fc='#3a3a3a', ec='#d9a441', lw=1.2, zorder=5)); note(20.5, 12.5, 'comptoir onyx rétroéclairé', '#f2d8a0')
for x in (17.6, 18.8, 20.0, 21.2, 22.4, 23.6): stool(x, 13.6)
for (x, z) in ((18.0, 17.0), (21.0, 17.0), (24.0, 17.0)):
    circ(x, z, 0.45, '#2a2a2a', FURN_E, 0.8)
    for a in range(3): chair(x + math.cos(a * 2.1) * 0.85, z + math.sin(a * 2.1) * 0.85, 0.22)
for (x) in (17, 20, 23): lamp(x, 12.5)

# ---------------- LOUNGE VIP ----------------
rect(26.6, 10.2, 37.4, 10.6, '#8fd3cf', '#2f3b8f', 1.2, z=5); note(32.0, 10.9, "aquarium mural", '#ddd')
for x0 in (27.0, 31.4):
    rect(x0, 12.0, x0 + 3.6, 12.9, FURN, FURN_E, 1.0, z=4); rect(x0, 12.9, x0 + 0.9, 15.2, FURN, FURN_E, 1.0, z=4)
    rect(x0 + 1.4, 13.6, x0 + 3.0, 14.6, '#2a2a2a', FURN_E, 0.8, z=5)
rect(35.6, 12.0, 37.6, 18.0, FURN, FURN_E, 1.0, z=4)
rect(27.0, 18.8, 34.0, 19.4, '#d24a1c', '#3a3a3a', 1.0, z=5); note(30.5, 18.4, 'cheminée', '#ddd')
for (x, z) in ((28.5, 16.6), (31.5, 16.6)): circ(x, z, 0.4, FURN, FURN_E, 1.0)
plant(37.4, 19.4, 0.4)

# ---------------- CAVE À VIN ----------------
for z in (24.0, 25.6, 27.2, 28.8, 30.4): rect(0.3, z - 0.25, 7.6, z + 0.25, '#5a2a2a', '#3a1a1a', 0.8, z=4)
rect(2.5, 25.2, 5.5, 26.4, '#2a2a2a', FURN_E, 0.8, z=5)
note(4.0, 22.6, 'cave 1 200 bouteilles + dégustation', '#f2d8c0')

# ---------------- RÉSERVE DÉCO (mode Déco) ----------------
for z in (23.0, 25.0, 27.0, 29.0):
    rect(8.6, z - 0.3, 19.4, z + 0.3, '#c9b9a5', '#8a7a65', 0.8, z=4)
    for k in range(14): rect(8.8 + k * 0.75, z - 0.25, 9.3 + k * 0.75, z + 0.25, ['#7ab27a', '#d9a441', '#47b6ff', '#c8323a', '#ffffff'][k % 5], z=5, alpha=0.8)
rect(9.0, 30.0, 12.0, 30.8, '#111111', CY, 1.0, z=5); note(10.5, 29.6, 'catalogue tactile', '#555')
note(14.0, 30.5, 'tout est attrapable et posable partout', '#555')

# ---------------- GARAGE ----------------
for i in range(3):
    x0 = 21.0 + i * 4.2
    rect(x0, 23.2, x0 + 2.0, 28.0, '#3a3a3a', '#111', 1.0, z=4)
    rect(x0 + 0.2, 24.6, x0 + 1.8, 26.8, '#555555', z=5)
    rect(x0 - 0.2, 22.6, x0 + 2.2, 28.6, 'none', '#ffffff', 0.8, z=4, ls='--')
    circ(x0 + 1.0, 29.5, 0.18, CY, z=6)
rect(33.0, 22.4, 37.8, 30.8, '#cfcfcf', '#888', 0.8, z=3)
for i in range(10): line([(33.0, 22.8 + i * 0.8), (37.8, 22.8 + i * 0.8)], '#999', 0.6, 4)
note(35.4, 26.6, 'rampe vers la rue', '#555'); note(25.2, 30.4, '3 places + recharge', '#555')
rect(20.2, 30.0, 22.0, 30.8, '#2a2a2a', z=5)

# ---------------- VESTIAIRES / SPORT / SPA ----------------
for k in range(3): rect(38.4 + k * 1.2, 8.4, 39.4 + k * 1.2, 9.4, '#ffffff', '#888', 0.6, z=4)
rect(42.4, 8.4, 45.6, 9.0, '#2a2a2a', z=4); rect(38.4, 12.0, 45.6, 12.6, '#c9b9a5', FURN_E, 0.8, z=4)
note(42.0, 10.6, 'vestiaires · douches · WC', '#555')
for k in range(3): rect(38.6 + k * 1.3, 17.0, 39.4 + k * 1.3, 19.0, '#3a3a3a', '#111', 0.8, z=4)   # tapis de course
rect(42.6, 17.0, 45.6, 20.0, '#c9b9a5', '#8a7a65', 0.8, z=4); note(44.1, 18.5, 'musculation', '#555')
rect(38.6, 21.0, 41.4, 23.0, '#3a3a3a', '#111', 0.8, z=4); note(40.0, 20.6, 'cardio', '#555')
rect(38.6, 24.4, 45.6, 29.4, '#8fd3cf', '#2f3b8f', 1.6, z=4); note(42.1, 26.9, 'bassin de nage 7 m', '#2f3b8f')
circ(44.6, 30.2, 0.6, '#cfe6ee', GLASS, 1.0); note(43.2, 30.4, 'jacuzzi', '#555')

# walls
line([(0, 0), (46, 0), (46, 31), (0, 31), (0, 0)], WALL, 4, 8)
wall([(0, 9.5), (36, 9.5)]); door(30.0, 9.5, True, 2.4); door(13.0, 9.5, True, 1.6)
wall([(36, 0), (36, 9.5)]); door(36, 8.6, False, 1.2)
wall([(36, 8), (46, 8)]); door(41.5, 8, True, 1.2)
wall([(14, 9.5), (14, 22)]); door(14, 18.5, False, 2.4)
glass([(26, 9.5), (26, 20)]); door(26, 16.0, False, 1.6)
wall([(14, 20), (26, 20)]); door(20, 20, True, 2.0); wall([(26, 20), (38, 20)]); door(31, 20, True, 1.6)
wall([(0, 22), (8, 22)]); door(4, 22, True, 1.0)
wall([(8, 22), (38, 22)]); door(14, 22, True, 2.0); door(29, 22, True, 1.6)
wall([(8, 22), (8, 31)])
wall([(20, 22), (20, 31)])
wall([(38, 8), (38, 31)]); door(38, 10.5, False, 1.2); door(38, 21.0, False, 1.2)
wall([(38, 16), (46, 16)]); door(42, 16, True, 1.2)
glass([(38, 23.8), (46, 23.8)])
door(35.4, 31, True, 4.6)

for (x, z, t) in ((1.2, 0.5, 'bowling'), (37.0, 0.9, 'escalier'), (43.0, 0.9, 'ascenseur'), (0.6, 10.6, 'club'),
                  (14.6, 11.2, 'bar'), (26.6, 11.6, 'lounge VIP'), (16.0, 21.4, 'couloir'), (0.6, 30.6, 'cave à vin'),
                  (8.6, 22.7, 'réserve déco'), (20.6, 22.7, 'garage'), (38.4, 15.4, 'vestiaires'), (38.4, 16.6, 'sport & spa')):
    label(x, z, t)
ax.set_xlim(-25, 25); ax.set_ylim(18.5, -18)
ax.set_xticks(range(-20, 25, 10)); ax.set_yticks(range(-15, 20, 5))
ax.grid(True, color='#e6e6e6', lw=0.6, zorder=-1)
for s in ax.spines.values(): s.set_color('#bbbbbb')
ax.set_title('Niveau -1 — Sous-sol club (46 × 31 m, plafond 4,5 m)  ·  rouge : murs  ·  bleu : verre  ·  points noirs : éclairages  ·  néons rose/bleu', fontsize=8.5, color='#444444')
plt.tight_layout(); plt.savefig('/home/claude/roof/out/plan_sous_sol.png', dpi=110); print('ok')
