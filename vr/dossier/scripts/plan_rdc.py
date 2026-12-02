import math
src = open('/home/claude/roof/plan_bureaux.py').read()
exec(src[:src.index('# floor\n')])   # helpers: C, rect, circ, line, label, glass, door, desk, screens, FURN...
from matplotlib.patches import Circle, Arc, Polygon, Ellipse

def chair(x, z, r=0.25): circ(x, z, r, '#6d6d6d', '#333333', 0.6)
def stool(x, z): circ(x, z, 0.2, '#2a2a2a', FURN_E, 0.8)
def plant(x, z, r=0.4): circ(x, z, r, '#7ab27a', '#3f6e3f', 0.8)
def lamp(x, z): circ(x, z, 0.13, 'black', z=8)

# ---------------- zones ----------------
rect(0, 0, 46, 31, '#f7f3ec', z=0)
rect(0, 0, 13, 12, '#efe6d6', z=0.5)        # cuisine
rect(13, 0, 36, 12, '#f2e7da', z=0.5)       # salon + salle à manger
rect(36, 0, 46, 8, '#e6e1d9', z=0.5)        # arrivée
rect(0, 12, 38, 14.5, '#faf7f1', z=0.5)     # couloir
rect(0, 14.5, 11, 22, '#1a2030', z=0.5)     # JARVIS (sombre)
rect(0, 22, 11, 31, '#241c30', z=0.5)       # salle de jeux
rect(11, 14.5, 22, 31, '#efe0cf', z=0.5)    # bibliothèque
rect(22, 14.5, 29, 31, '#ece7df', z=0.5)    # hall
rect(29, 14.5, 38, 31, '#e8e0d4', z=0.5)    # salon cinéma / détente
rect(38, 8, 46, 20, '#f1e6d8', z=0.5)       # chambre
rect(38, 20, 46, 24, '#e6dccf', z=0.5)      # dressing
rect(38, 24, 46, 31, '#e3e7ea', z=0.5)      # salle de bain

# ---------------- vertical circulation ----------------
rect(42.0, 1.4, 44.6, 4.0, '#3a3a3a', '#2f3b8f', 1.6, z=4); rect(42.4, 1.8, 44.2, 3.6, '#5a5a5a', z=5)
rect(36.5, 1.2, 40.5, 6.8, '#e0dbd2', '#2f3b8f', 1.2, z=3)
for i in range(1, 20): line([(36.5, 1.2 + i * 0.28), (40.5, 1.2 + i * 0.28)], '#9a958c', 0.6, 4)
ax.annotate('', xy=C(38.5, 1.8), xytext=C(38.5, 6.4), arrowprops=dict(arrowstyle='<->', color='#555555'), zorder=6)

# ---------------- CUISINE (interactive) ----------------
rect(0.15, 0.8, 0.8, 11.2, '#2a2a2a', FURN_E, 1.0, z=4)                  # linéaire ouest (évier mural, lave-vaisselle)
for z0 in (1.0, 2.0, 3.0, 4.0):                                            # colonnes : frigo x2, four, cave à vin
    rect(0.15, z0, 0.8, z0 + 0.95, '#555555', '#d9a441', 0.8, z=5)
rect(1.0, 11.3, 12.6, 11.9, '#2a2a2a', FURN_E, 1.0, z=4)                  # linéaire sud (plaque, hotte)
rect(4.0, 4.6, 9.4, 6.4, '#ece6dc', '#d9a441', 1.2, z=5)                  # îlot marbre
for x in (5.2, 6.4, 7.6, 8.8): stool(x, 6.95)
circ(5.0, 5.5, 0.25, '#8fd3cf', '#2f3b8f', 0.8, z=6)                      # évier îlot
rect(7.0, 5.0, 8.6, 5.9, '#111111', z=6)                                   # plaque induction
rect(6.0, 11.4, 7.6, 11.85, '#111111', z=6)
rect(10.5, 0.4, 12.6, 3.0, '#c9b9a5', FURN_E, 0.8, z=4)                   # cellier (porte)
plant(12.3, 7.0)

# ---------------- SALLE À MANGER ----------------
rect(15.2, 3.0, 16.6, 9.0, '#2a2a2a', FURN_E, 1.2, z=5)
for z in (3.6, 4.8, 6.0, 7.2, 8.4): chair(14.6, z); chair(17.2, z)
chair(15.9, 2.4); chair(15.9, 9.6)
for z in (4.5, 7.5): lamp(15.9, z)

# ---------------- SALON ----------------
rect(23.4, 3.0, 33.6, 10.6, '#c9b9a5', FURN_E, 0.8, z=2)                 # grand tapis
rect(24.2, 3.4, 25.2, 10.0, FURN, FURN_E, 1.0, z=4)                       # canapé en U
rect(25.2, 3.4, 32.8, 4.4, FURN, FURN_E, 1.0, z=4)
rect(31.8, 4.4, 32.8, 8.0, FURN, FURN_E, 1.0, z=4)
rect(26.6, 5.6, 30.4, 7.8, '#2a2a2a', FURN_E, 1.0, z=5)                  # table basse marbre
circ(33.6, 9.4, 0.5, FURN, FURN_E, 1.0)                                    # fauteuil
rect(23.6, 11.6, 33.0, 11.95, '#3a3a3a', z=4)                             # meuble TV
rect(25.5, 11.95, 31.0, 12.05, '#111111', z=6)                            # TV 110" + interface vidéo
rect(35.3, 3.0, 35.9, 8.0, '#d24a1c', '#3a3a3a', 1.0, z=5)               # cheminée linéaire
rect(19.5, 0.5, 23.0, 1.3, '#2a2a2a', FURN_E, 1.0, z=5)                  # bar
for x in (20.1, 21.2, 22.3): stool(x, 1.9)
circ(22.7, 10.6, 0.45, '#b5b0a8', '#777', 0.8)                            # lampadaire arc
plant(34.8, 0.9, 0.5); plant(19.6, 11.2, 0.5)
for (x, z) in ((25.5, 6.5), (28.5, 6.5), (31.5, 6.5), (20.5, 6.0)): lamp(x, z)

# ---------------- JARVIS (holographic room) ----------------
def note(x, z, t, c='#9aa3b2'):
    a_, b_ = C(x, z); ax.text(a_, b_, t, color=c, fontsize=6.3, ha='center', va='center', zorder=10)
HOLO = '#47b6ff'
circ(5.6, 18.2, 2.2, 'none', HOLO, 1.0, z=4); circ(5.6, 18.2, 2.0, '#132036', 'none', z=4)      # anneau LED au sol
circ(5.6, 18.2, 1.15, '#0e1a2e', HOLO, 2.0, z=5)                                                 # table holographique
circ(5.6, 18.2, 0.55, HOLO, z=6)                                                                  # projection (planète / plans de la villa)
for k in range(6):                                                                                # 6 postes debout
    a = k * math.pi / 3 + 0.5; circ(5.6 + math.cos(a) * 1.55, 18.2 + math.sin(a) * 1.55, 0.12, '#cfe9ff', z=6)
for (t0, t1) in ((105, 160), (175, 230), (245, 300)):                                             # 3 panneaux holo flottants
    ax.add_patch(Arc(C(5.6, 18.2), 6.2, 6.2, theta1=t0, theta2=t1, ec=HOLO, lw=3.0, zorder=6))
rect(0.15, 15.0, 0.45, 21.6, '#0b0f18', HOLO, 1.2, z=5)                                           # mur d'écrans incurvés
rect(1.1, 17.4, 2.1, 19.0, '#2a2f3a', HOLO, 1.0, z=5)                                             # fauteuil de commandement
rect(9.6, 15.0, 10.7, 16.6, '#0b0f18', HOLO, 1.0, z=5)                                            # colonne serveur / IA
rect(9.4, 19.6, 10.8, 21.6, '#0b0f18', '#cfe9ff', 1.0, z=5)                                       # vitrine drones
circ(10.1, 20.6, 0.35, 'none', '#cfe9ff', 0.8, z=6)
rect(4.6, 21.2, 6.6, 21.7, '#2a2f3a', HOLO, 0.8, z=5)                                             # scanner d'entrée
for (x, z) in ((3.2, 16.0), (8.0, 16.0), (3.2, 20.4), (8.0, 20.4), (5.6, 15.4), (5.6, 21.0)): circ(x, z, 0.12, HOLO, z=8)   # projecteurs plafond
note(5.6, 16.6, 'table holo 360°', '#cfe9ff'); note(1.6, 16.9, 'écrans', '#cfe9ff'); note(10.15, 17.0, 'IA', '#cfe9ff')
note(10.1, 19.3, 'drones', '#cfe9ff'); note(5.6, 21.95, 'scanner', '#cfe9ff')

# ---------------- SALLE DE JEUX ----------------
NEON = '#d24aa0'
for i in range(4): rect(0.3, 22.6 + i * 0.95, 1.1, 23.4 + i * 0.95, '#5b2a86', NEON, 1.0, z=5)  # 4 bornes arcade
for i in range(2): rect(1.5 + i * 0.95, 22.4, 2.2 + i * 0.95, 23.7, '#3a1a5a', '#47d7ff', 1.0, z=5)  # 2 flippers
rect(4.4, 24.4, 7.2, 25.8, '#2a6b3a', '#5a3a1a', 2.0, z=5)                                       # billard
for (x, z) in ((4.4, 24.4), (7.2, 24.4), (4.4, 25.8), (7.2, 25.8), (5.8, 24.4), (5.8, 25.8)): circ(x, z, 0.06, 'black', z=6)
rect(8.4, 22.6, 10.6, 23.8, '#e8f6ff', '#47d7ff', 1.0, z=5)                                      # air hockey
rect(8.2, 25.0, 10.7, 26.6, '#1a1a1a', NEON, 1.0, z=5)                                           # simulateur de course
rect(9.0, 25.3, 9.9, 26.3, '#3a3a3a', z=6)
desk(9.3, 29.7, 2.2, 0.8, 3, 'S', person=None)                                                    # setup gaming 3 écrans
rect(2.4, 29.6, 6.6, 30.6, FURN, FURN_E, 1.0, z=4)                                               # canapé console
rect(3.4, 28.4, 5.6, 29.0, '#2a2a2a', FURN_E, 0.8, z=4)                                          # table basse
rect(1.0, 27.2, 1.1, 30.4, '#111111', z=6)                                                       # écran 100" console
rect(0.3, 30.2, 1.6, 30.8, '#2a2a2a', '#47d7ff', 0.8, z=5)                                       # frigo néon
rect(6.6, 27.0, 8.2, 28.6, 'none', NEON, 1.0, z=4, ls='--')                                      # zone VR (tapis omni)
circ(7.4, 27.8, 0.35, 'none', NEON, 1.0, z=5)
for z in (22.2, 30.9): line([(0.2, z), (10.8, z)], NEON, 1.2, 7)                                 # bandes néon
for (x, z) in ((3, 24.5), (8, 24.5), (5.5, 28.0), (9.3, 28.5)): lamp(x, z)
note(0.7, 26.6, 'arcade', '#f0b8e0'); note(2.3, 24.0, 'flippers', '#bfefff'); note(5.8, 26.3, 'billard', '#f0b8e0')
note(9.5, 24.15, 'air hockey', '#bfefff'); note(9.45, 26.95, 'simu course', '#f0b8e0'); note(4.5, 31.4, '', '#f0b8e0')
note(7.4, 28.9, 'VR', '#f0b8e0'); note(4.5, 28.1, 'console', '#f0b8e0'); note(9.3, 30.75, 'PC gaming', '#f0b8e0')

# ---------------- BIBLIOTHÈQUE LABYRINTHE ----------------
BK = '#8a5a3a'
# rangées horizontales parallèles (allée centrale + allées latérales)
for i in range(8):
    z = 16.0 + i * 1.4
    line([(11.9, z), (15.8, z)], BK, 5.0, 6)
    line([(17.2, z), (21.1, z)], BK, 5.0, 6)
line([(11.4, 15.0), (11.4, 30.6)], BK, 5.0, 6); line([(21.6, 15.0), (21.6, 22.8)], BK, 5.0, 6)
line([(11.4, 15.0), (21.6, 15.0)], BK, 5.0, 6)
# coin lecture au sud
rect(12.4, 27.2, 15.6, 27.6, '#111111', z=7)                               # borne manga numérique (mur d'écran)
rect(13.0, 28.3, 15.0, 29.5, '#2a2a2a', FURN_E, 1.0, z=5)                 # table de lecture
for (x, z) in ((12.4, 28.9), (15.6, 28.9)): circ(x, z, 0.32, FURN, FURN_E, 0.8)
rect(16.6, 29.6, 20.8, 30.5, FURN, FURN_E, 1.0, z=5)                      # banquette
for (x, z) in ((17.6, 28.2), (19.6, 28.2)): circ(x, z, 0.4, FURN, FURN_E, 1.0)
circ(18.6, 28.6, 0.3, '#2a2a2a', FURN_E, 0.8)
plant(21.1, 27.0, 0.4)
for (x, z) in ((16.5, 18.0), (16.5, 22.0), (16.5, 25.5), (14.0, 28.9), (18.6, 29.2)): lamp(x, z)

# ---------------- HALL D'ENTRÉE ----------------
rect(23.0, 28.6, 28.0, 29.4, '#2a2a2a', FURN_E, 1.0, z=4)                 # console + miroir
rect(22.15, 16.0, 22.5, 22.0, '#8fd3cf', '#2f3b8f', 1.0, z=5)             # mur d'eau
circ(25.5, 21.5, 0.6, '#d9d6d0', '#888', 1.0)                              # sculpture
rect(28.2, 22.0, 28.85, 27.0, '#c9b9a5', FURN_E, 0.8, z=4)                # placard
rect(22.2, 26.0, 24.6, 28.2, '#e3e7ea', '#777', 0.8, z=4)                 # WC invités
circ(23.0, 27.4, 0.22, '#ffffff', '#777', 0.6)
plant(28.3, 30.2, 0.5); plant(22.8, 30.2, 0.5)
lamp(25.5, 18.0); lamp(25.5, 24.0)

# ---------------- SALON CINÉMA / DÉTENTE ----------------
rect(29.6, 15.0, 37.5, 15.3, '#111111', z=6)                               # écran
for r, zz in ((0, 21.5), (1, 24.0)):
    rect(30.5, zz, 36.6, zz + 1.0, '#5a2a2a', FURN_E, 1.0, z=4)           # 2 rangées de fauteuils
rect(30.2, 28.0, 36.8, 30.6, FURN, FURN_E, 1.0, z=4)                       # lit-canapé
rect(36.6, 17.0, 37.6, 19.0, '#2a2a2a', FURN_E, 0.8, z=4)                 # minibar

# ---------------- SUITE PARENTALE ----------------
rect(38.3, 11.8, 40.6, 14.4, '#ffffff', FURN_E, 1.2, z=4)                 # lit king (tête à l'ouest)
rect(38.2, 11.6, 38.4, 14.6, '#3a2a1a', z=5)
rect(38.3, 11.0, 38.9, 11.6, '#2a2a2a', FURN_E, 0.8, z=5); rect(38.3, 14.6, 38.9, 15.2, '#2a2a2a', FURN_E, 0.8, z=5)
rect(40.9, 11.5, 44.5, 14.8, '#c9b9a5', FURN_E, 0.6, z=2)                 # tapis
rect(41.6, 12.6, 42.4, 13.6, FURN, FURN_E, 0.8, z=4)                      # banc
for (x, z) in ((44.6, 17.6), (44.6, 18.8)): circ(x, z, 0.4, FURN, FURN_E, 1.0)
rect(38.2, 17.4, 38.4, 19.4, '#111111', z=6)                               # TV
plant(45.3, 9.0, 0.5)
for x0 in (38.4, 45.0): rect(x0, 20.3, x0 + 0.6, 23.7, '#c9b9a5', FURN_E, 0.8, z=4)   # dressing
rect(41.0, 21.4, 42.4, 22.6, '#2a2a2a', FURN_E, 0.8, z=4)                 # îlot bijoux
Ell = Ellipse(C(43.6, 29.0), 1.7, 0.85, fc='#ffffff', ec='#777', lw=1.0, zorder=5); ax.add_patch(Ell)   # baignoire îlot
rect(38.4, 24.4, 41.0, 26.6, '#cfe6ee', GLASS, 1.2, z=4)                  # douche italienne
rect(38.3, 28.0, 38.9, 30.6, '#2a2a2a', FURN_E, 0.8, z=4)                 # double vasque
circ(41.5, 30.4, 0.25, '#ffffff', '#777', 0.6)                             # WC
for (x, z) in ((41, 13), (41, 22), (42, 27.5)): lamp(x, z)


# ---------------- détails supplémentaires ----------------
# cuisine
rect(0.15, 5.2, 0.8, 6.6, '#555555', '#d9a441', 0.8, z=5); note(1.5, 5.9, 'café', '#777')
rect(0.15, 7.0, 0.8, 9.6, '#3f6e3f', '#7ab27a', 0.8, z=5); note(1.6, 8.3, 'mur herbes', '#777')
note(1.6, 2.5, 'frigos / four', '#777'); note(6.7, 4.2, 'îlot marbre', '#777'); note(11.5, 1.7, 'cellier', '#777')
rect(9.8, 8.2, 12.2, 10.2, '#2a2a2a', FURN_E, 0.8, z=5); circ(11.0, 9.2, 0.0, 'none')   # coin petit-déj
for (x, z) in ((9.6, 9.2), (12.4, 9.2)): chair(x, z, 0.22)
# salon
rect(13.4, 10.6, 14.6, 11.8, '#2a2a2a', FURN_E, 0.8, z=5); note(14.0, 11.2, 'piano', '#bbb')
rect(18.6, 3.0, 19.0, 9.0, '#8fd3cf', '#2f3b8f', 1.2, z=5); note(19.9, 6.0, 'aquarium', '#777')
for (x, z) in ((26.0, 9.2), (30.0, 9.2)): circ(x, z, 0.35, FURN, FURN_E, 0.8)            # poufs
note(28.5, 6.7, 'table basse', '#ddd'); note(28.3, 12.6, 'TV 110" + interface vidéo', '#777')
note(34.4, 2.4, 'cheminée', '#777'); note(21.2, 2.4, 'bar', '#777')
# couloir : galerie d'art
for x in (3, 8, 15, 20, 30, 35):
    rect(x - 0.8, 12.12, x + 0.8, 12.22, '#d9a441', z=7); lamp(x, 12.6)
rect(26.5, 13.8, 28.5, 14.3, FURN, FURN_E, 0.8, z=5)
plant(24.0, 13.6, 0.35); plant(31.0, 13.6, 0.35)
# hall
rect(26.4, 25.0, 28.0, 25.5, FURN, FURN_E, 0.8, z=5); note(25.5, 22.4, 'sculpture', '#777'); note(23.0, 19.0, "mur d'eau", '#777')
# cinéma : 3 rangées + ciel étoilé
rect(30.5, 18.8, 36.6, 19.8, '#5a2a2a', FURN_E, 1.0, z=4)
rect(36.6, 20.0, 37.6, 21.2, '#c8323a', '#777', 0.8, z=4); note(35.8, 20.6, 'pop-corn', '#777')
note(33.5, 15.9, 'écran 4 m + son 7.1', '#777'); note(33.5, 27.4, 'plafond étoilé', '#777')
# chambre
for (x, z) in ((38.6, 11.3), (38.6, 14.9)): circ(x, z, 0.1, '#ffd28a', z=8)
rect(44.2, 9.0, 45.6, 10.4, '#2a2a2a', FURN_E, 0.8, z=5); note(44.9, 10.8, 'coiffeuse', '#777')
rect(42.8, 15.8, 45.6, 16.3, '#d24a1c', '#3a3a3a', 0.8, z=5); note(44.2, 16.6, 'cheminée', '#777')
note(39.5, 13.1, 'lit king', '#777')
# salle de bain : sauna
rect(43.8, 24.4, 45.8, 26.6, '#b07a4a', '#5a3a1a', 1.0, z=4); note(44.8, 25.5, 'sauna', '#fff')
note(43.6, 28.2, 'baignoire', '#777'); note(39.7, 25.5, 'douche', '#777')

# ---------------- walls / glass / doors ----------------
line([(0, 0), (46, 0), (46, 31), (0, 31), (0, 0)], WALL, 4, 8)
line([(0, 0), (46, 0), (46, 31), (0, 31), (0, 0)], '#f2b8bb', 1.2, 8.5)
door(25.5, 31, True, 2.2)                                                  # entrée principale
wall([(13, 0), (13, 4)]); wall([(13, 9.5), (13, 12)])                     # cuisine semi-ouverte
wall([(0, 12), (13, 12)]); door(10, 12, True, 1.2)
wall([(13, 12), (23.4, 12)]); wall([(33.2, 12), (36, 12)]); line([(23.4, 12), (33.2, 12)], WALL, 3.2, 7)
door(21.5, 12, True, 2.2)
wall([(36, 0), (36, 12)]); door(36, 10.0, False, 1.4)
wall([(36, 8), (46, 8)]); door(41.5, 8, True, 1.2)
wall([(0, 14.5), (38, 14.5)])
door(6.5, 14.5, True, 1.6); door(12.2, 14.5, True, 1.2); door(25.5, 14.5, True, 2.6); door(33.0, 14.5, True, 1.4)
glass([(0, 22), (11, 22)]); door(10.0, 22, True, 1.2)
wall([(11, 14.5), (11, 31)]); wall([(22, 14.5), (22, 31)]); door(22, 23.8, False, 1.4)
wall([(29, 14.5), (29, 31)]); door(29, 25.0, False, 1.4)
wall([(38, 8), (38, 31)]); door(38, 10.0, False, 1.2)
glass([(38, 20), (46, 20)]); door(42, 20, True, 1.2)
wall([(38, 24), (46, 24)]); door(42, 24, True, 1.0)
wall([(22, 26), (24.6, 26)]); wall([(24.6, 26), (24.6, 28.2)]); door(24.6, 27.1, False, 0.8)

for (x, z, t) in ((3.0, 9.5, 'cuisine'), (14.0, 1.2, 'salle à manger'), (27.5, 2.2, 'salon'), (37.0, 0.9, 'escalier'),
                  (43.0, 0.9, 'ascenseur'), (39.0, 7.2, 'arrivée'), (17.0, 13.6, 'couloir'), (1.2, 15.2, 'JARVIS'),
                  (3.0, 27.0, 'salle de jeux'), (16.8, 26.8, 'bibliothèque'), (25.2, 19.2, 'hall'),
                  (30.4, 17.4, 'cinéma'), (40.0, 9.4, 'chambre'), (38.8, 23.4, 'dressing'), (42.0, 26.2, 'salle de bain')):
    label(x, z, t)
a, b = C(25.5, 31.0); ax.annotate('entrée', xy=(a, b - 0.2), xytext=(a, b + 1.8), ha='center', fontsize=8, color='#444',
                                  arrowprops=dict(arrowstyle='->', color='#444'), zorder=10)

ax.set_xlim(-25, 25); ax.set_ylim(18.5, -18)
ax.set_xticks(range(-20, 25, 10)); ax.set_yticks(range(-15, 20, 5))
ax.grid(True, color='#e6e6e6', lw=0.6, zorder=-1)
for s in ax.spines.values(): s.set_color('#bbbbbb')
ax.set_title("Niveau 1 — Étage de vie (46 × 31 m, plafond 4,2 m)  ·  rouge : murs  ·  bleu : verre  ·  points noirs : éclairages  ·  bleu clair : hologrammes", fontsize=8.5, color='#444444')
plt.tight_layout()
plt.savefig('/home/claude/roof/out/plan_niveau1.png', dpi=110)
print('ok')
