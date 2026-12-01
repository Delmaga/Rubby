# Plan du penthouse de Rubby, version 4 (direction artistique = images de référence 1_pieces/*)
# 40 m × 17,6 m (≈ 700 m²), plafonds 4,2 m (salon 4,5 m) + terrasse avec piscine à débordement et basket.
# Marbre blanc veiné d'or, or champagne, shoji rétroéclairés, niches éclairées, LED dorées, touches de rouge.
import random
from kit import *
random.seed(4)
ZC, ZK = 0.0, 2.6        # mur sud des pièces côté ville / mur nord des pièces côté cour
HS = 4.5                  # salon

# ================================================================ SOLS / PLAFONDS
floor('sol_bureau', 'floor_marble@bureau', -20, -11, ZN, ZC)
floor('sol_salon', 'floor_marble@salon', -11, 7, ZN, ZC)
floor('sol_chambre', 'floor_marble@chambre', 7, 20, ZN, ZC)
floor('sol_couloir', 'floor_marble@couloir', -20, 20, ZC, ZK)
floor('sol_biblio', 'floor_marble@biblio', -20, -13, ZK, ZS)
floor('sol_atelier', 'floor_marble@atelier', -13, -7, ZK, ZS)
floor('sol_cuisine', 'floor_marble@cuisine', -7, 1, ZK, ZS)
floor('sol_zen', 'floor_marble@the', 1, 8, ZK, ZS)
floor('sol_jeu', 'floor_marble@jeu', 8, 14, ZK, ZS)
floor('sol_sdb', 'travertine_floor@sdb', 14, 20, ZK, ZS)

room_ceiling('pl_bureau', -20, -11, ZN, ZC, H1, cove='coffre')
room_ceiling('pl_salon', -11, 7, ZN, ZC, HS, cove='coffre')
room_ceiling('pl_chambre', 7, 20, ZN, ZC, H1, cove='coffre')
room_ceiling('pl_couloir', -20, 20, ZC, ZK, 3.6)
room_ceiling('pl_biblio', -20, -13, ZK, ZS, H1, cove='coffre')
room_ceiling('pl_atelier', -13, -7, ZK, ZS, H1, cove='coffre')
room_ceiling('pl_cuisine', -7, 1, ZK, ZS, H1, cove='coffre')
room_ceiling('pl_zen', 1, 8, ZK, ZS, H1, hole=(2.2, 6.8, 4.0, 8.4), cove=False)
room_ceiling('pl_jeu', 8, 14, ZK, ZS, H1, cove='coffre')
room_ceiling('pl_sdb', 14, 20, ZK, ZS, H1)
for i in range(4): box('verriere', 'gold', 2.2 + i * 1.533, H1 + 0.35, 6.2, 0.06, 0.08, 4.4)
for j in range(4): box('verriere', 'gold', 4.5, H1 + 0.35, 4.0 + j * 1.467, 4.6, 0.08, 0.06)
for (cx, cz, sx, sz) in [(4.5, 3.9, 4.8, 0.2), (4.5, 8.5, 4.8, 0.2), (2.1, 6.2, 0.2, 4.4), (6.9, 6.2, 0.2, 4.4)]: box('puits', 'ceiling', cx, H1 + 0.2, cz, sx, 0.5, sz)
GLASS.append(dict(roof=True, x0=2.2, x1=6.8, z0=4.0, z1=8.4, y=H1 + 0.42))
box('couloir_led', 'led', 0, 3.595, 1.3, 39.6, 0.01, 0.04); box('couloir_or', 'gold', 0, 3.59, 1.3, 39.6, 0.006, 0.12)

# ================================================================ FAÇADE VITRÉE (profilés or champagne)
FACADE_OPEN = [(-15.5, 2.4), (-2.0, 4.0), (16.5, 2.4)]
for (x0, x1, h) in [(-20, -11, H1), (-11, 7, HS), (7, 20, H1)]:
    box('facade_seuil', 'gold', (x0 + x1) / 2, 0.015, ZN, x1 - x0, 0.03, 0.14)
    box('facade_linteau', 'gold', (x0 + x1) / 2, h - 0.06, ZN, x1 - x0, 0.12, 0.16)
    n = round((x1 - x0) / 2.25)
    for i in range(n + 1): box('meneau', 'gold', x0 + i * (x1 - x0) / n, h / 2, ZN, 0.06, h, 0.12)
    GLASS.append(dict(vert=False, c=ZN, u0=x0, u1=x1, y0=0, y1=h, facade=True))
u = X0
for (cx, w) in FACADE_OPEN: coll(u, ZN - 0.08, cx - w / 2, ZN + 0.08, 5, 'wall'); u = cx + w / 2
coll(u, ZN - 0.08, X1, ZN + 0.08, 5, 'wall')
ANCH['facadeOpen'] = FACADE_OPEN
box('dalle_toit', 'ceiling', 0, HS + 0.45, 0.8, 40.6, 0.25, 18.0, zone='ext')
box('acrotere_or', 'gold', 0, HS + 0.45, ZN - 0.5, 40.6, 0.27, 0.03, zone='ext')
box('auvent', 'ceiling', 0, HS + 0.38, ZN - 1.25, 40.6, 0.2, 2.5, zone='ext')
for i in range(10): light('nuit', 'POINT', -18 + i * 4, HS + 0.18, ZN - 1.3, 45, WARM, 0.05); box('spot_auvent', 'led', -18 + i * 4, HS + 0.275, ZN - 1.3, 0.1, 0.01, 0.1, zone='ext')

# ================================================================ MURS
wall('mur_o_bureau', X0, ZN, X0, ZC, H1, holes=[(-4.0, 3.2, 0.9, 3.4)])
wall('mur_o_couloir', X0, ZC, X0, ZK, 3.6)
wall('mur_o_biblio', X0, ZK, X0, ZS, H1, holes=[(6.1, 2.6, 0.6, 3.5)])
wall('mur_e_chambre', X1, ZN, X1, ZC, H1)
wall('mur_e_couloir', X1, ZC, X1, ZK, 3.6)
wall('mur_e_sdb', X1, ZK, X1, ZS, H1, holes=[(6.1, 2.0, 1.2, 3.4)])
wall('mur_s', X0, ZS, X1, ZS, H1, holes=[(-10.0, 2.4, 1.0, 3.3), (-3.0, 3.0, 1.0, 3.3), (11.0, 2.4, 1.0, 3.3)])
wall('cl_bureau_salon', -11, ZN, -11, ZC, HS, holes=[(-1.4, 2.0, 0.0, 2.8)])
wall('cl_salon_chambre', 7, ZN, 7, ZC, HS)
wall('cl_nord', X0, ZC, X1, ZC, HS, holes=[(-15.5, 2.0, 0.0, 2.8), (-2.0, 6.0, 0.0, 3.2), (9.6, 1.8, 0.0, 2.6)])
wall('cl_sud', X0, ZK, X1, ZK, H1, holes=[(-16.5, 2.0, 0.0, 2.8), (-10.0, 2.0, 0.0, 2.8), (-3.0, 4.0, 0.0, 3.0), (4.5, 4.0, 0.0, 3.0), (11.0, 2.0, 0.0, 2.8), (17.0, 1.6, 0.0, 2.6)])
wall('cl_biblio_atelier', -13, ZK, -13, ZS, H1)
wall('cl_atelier_cuisine', -7, ZK, -7, ZS, H1)
wall('cl_cuisine_zen', 1, ZK, 1, ZS, H1, mat='wall_marble')
wall('cl_zen_jeu', 8, ZK, 8, ZS, H1, mat='wall_marble')
wall('cl_jeu_sdb', 14, ZK, 14, ZS, H1)
DOORS = []
def sliding(nm, x, z, w, h, vert, open_dir=1):
    DOORS.append(dict(name=nm, x=x, z=z, w=w, h=h, vert=vert, dir=open_dir))
sliding('porte_bureau_salon', -11, -1.4, 2.0, 2.8, True)
sliding('porte_bureau', -15.5, ZC, 2.0, 2.8, False)
sliding('porte_chambre', 9.6, ZC, 1.8, 2.6, False)
sliding('porte_biblio', -16.5, ZK, 2.0, 2.8, False)
sliding('porte_atelier', -10.0, ZK, 2.0, 2.8, False)
sliding('porte_jeu', 11.0, ZK, 2.0, 2.8, False)
sliding('porte_sdb', 17.0, ZK, 1.6, 2.6, False)
ANCH['doors'] = DOORS

# ================================================================ SALON (réf. 01 + 05)
box('salon_dalle_tv', 'wall_marble', 6.86, 2.25, -4.0, 0.04, 4.5, 4.4)
box('salon_dalle_tv_or', 'gold', 6.84, 2.25, -6.22, 0.03, 4.5, 0.04); box('salon_dalle_tv_or2', 'gold', 6.84, 2.25, -1.78, 0.03, 4.5, 0.04)
box('salon_tv_cadre', 'black', 6.8, 2.15, -4.0, 0.05, 1.55, 2.7, 0.01)
ANCH['tv'] = dict(x=6.77, y=2.15, z=-4.0, w=2.62, h=1.47, rot=-PI / 2)
marble_cabinet('salon_meuble_tv', 6.55, -4.0, 0.5, 3.4, 0.5)
s1 = niche('salon_niche_n', 6.75, -7.75, 6.75, -6.35, 0.5, 3.9, 5, face=-1)
s2 = niche('salon_niche_s', 6.75, -1.65, 6.75, -0.25, 0.5, 3.9, 5, face=-1)
shoji('salon_shoji_1', -10.86, -7.8, -10.86, -5.0, 0.15, 3.9, face=1, light_e=60)
s3 = niche('salon_niche_o', -10.88, -4.8, -10.88, -2.6, 0.45, 3.5, 4, face=1)
@furniture
def soft_sofa(nm, x0, z0, L, D, rot, back=True, arm_l=True, arm_r=True):
    lbox(nm + '_base', 'fabric_white', x0, z0, rot, 0, 0.11, 0, L, 0.2, D, 0.08, seg=5)
    n = max(1, round(L / 0.95)); cw = L / n
    for i in range(n):
        lbox(nm + '_assise', 'fabric_white', x0, z0, rot, -L / 2 + cw * (i + 0.5), 0.31, 0.1, cw - 0.01, 0.22, D - 0.18, 0.1, seg=6)
        if back: lbox(nm + '_dossier', 'fabric_white', x0, z0, rot, -L / 2 + cw * (i + 0.5), 0.63, -D / 2 + 0.18, cw - 0.02, 0.5, 0.3, 0.14, seg=6)
    if back: lbox(nm + '_dos', 'fabric_white', x0, z0, rot, 0, 0.36, -D / 2 + 0.06, L, 0.52, 0.12, 0.05, seg=4)
    for s, on in ((-1, arm_l), (1, arm_r)):
        if on: lbox(nm + '_acc', 'fabric_white', x0, z0, rot, s * (L / 2 - 0.11), 0.38, 0.0, 0.24, 0.56, D, 0.11, seg=6)
    p = R(x0, z0, rot, 0, 0); q = round(rot / (PI / 2)) % 2; sx, sz = (D, L) if q else (L, D)
    coll(p[0] - sx / 2, p[1] - sz / 2, p[0] + sx / 2, p[1] + sz / 2, 0.45); surf(p[0] - sx / 2 + 0.1, p[0] + sx / 2 - 0.1, p[1] - sz / 2 + 0.1, p[1] + sz / 2 - 0.1, 0.41)
rug('salon_tapis', -2.0, -4.4, 6.2, 4.2, 'rug_shag')
soft_sofa('salon_canape_s', -2.4, -2.05, 4.6, 1.05, PI, arm_r=False)
soft_sofa('salon_canape_o', -5.15, -4.4, 2.6, 1.05, PI / 2, arm_l=False)
box('salon_plaid', 'fabric_red', -4.7, 0.52, -2.6, 1.3, 0.04, 0.9, 0.02)
box('salon_plaid_chute', 'fabric_red', -4.7, 0.28, -2.08, 1.3, 0.46, 0.04, 0.02)
for (x, z, r) in [(-4.2, -2.35, 0.15), (-3.2, -2.35, -0.1), (-1.0, -2.35, 0.1), (0.0, -2.35, -0.2), (-5.4, -3.6, PI / 2 + 0.1), (-5.4, -5.2, PI / 2 - 0.1)]:
    lbox('salon_coussin', 'fabric_red', x, z, r, 0, 0.66, 0, 0.5, 0.42, 0.14, 0.07, seg=5)
for (x, z, r) in [(-2.1, -2.35, 0.05), (-5.4, -4.4, PI / 2)]:
    lbox('salon_coussin_b', 'fabric_white', x, z, r, 0, 0.66, 0, 0.5, 0.42, 0.14, 0.07, seg=5)
begin('salon_table')
box('salon_table_plateau', 'marble', -2.0, 0.36, -4.6, 1.9, 0.12, 1.1, 0.02, seg=3)
box('salon_table_socle', 'marble', -2.0, 0.16, -4.6, 1.6, 0.28, 0.8, 0.01)
box('salon_table_or', 'gold', -2.0, 0.3, -4.6, 1.62, 0.01, 0.82)
underglow('salon_table_glow', -2.0, -4.6, 1.6, 0.8, 0.015, 0.0)
coll(-2.95, -5.15, -1.05, -4.05, 0.42); surf(-2.95, -1.05, -5.15, -4.05, 0.42)
end()
prop('ph_tea_set_01', -2.0, 0.42, -4.65, 0.2, 0.75)
prop('21_service_the', -2.55, 0.42, -4.5, 0.4)
prop('06_vase_branche_sakura', -1.35, 0.42, -4.45, 0.3, 0.9)
prop('ph_brass_goblets', -2.65, 0.42, -4.85, 0.0, 0.6)
for (x, z) in [(-6.0, -1.95), (0.25, -1.75)]:
    begin('salon_appoint'); box('salon_appoint', 'marble', x, 0.28, z, 0.5, 0.56, 0.5, 0.02); box('salon_appoint_or', 'gold', x, 0.565, z, 0.5, 0.01, 0.5); coll(x - 0.25, z - 0.25, x + 0.25, z + 0.25, 0.57); end()
    prop('11_sphere_doree', x, 0.57, z, 0)
    light('nuit', 'POINT', x, 0.78, z, 30, (1, 0.75, 0.45), 0.12)
box('salon_jardiniere', 'marble', -8.6, 0.3, -6.3, 3.4, 0.6, 2.4, 0.02)
box('salon_jardiniere_or', 'gold', -8.6, 0.605, -6.3, 3.42, 0.012, 2.42)
box('salon_jardiniere_terre', 'gravel', -8.6, 0.6, -6.3, 3.2, 0.01, 2.2)
coll(-10.3, -7.5, -6.9, -5.1, 0.6)
prop('02_grand_sakura', -8.6, 0.6, -6.3, 0.6, 1.25)
prop('10_rochers_zen', -8.0, 0.6, -5.7, 0.4, 0.45)
light('nuit', 'SPOT', -8.6, 0.65, -5.2, 220, (1.0, 0.8, 0.85), 0.05, rot=(PI - 0.35, 0, 0))
for (x, z) in [(-6.5, -7.4), (5.9, -7.4), (-6.9, -0.6), (1.3, -0.6), (-10.4, -4.5)]:
    prop('04_lanterne_doree_sol', x, 0, z, 0.2)
    light('nuit', 'POINT', x, 0.3, z, 35, (1, 0.72, 0.42), 0.12)
for (x, z) in [(-2.0, -4.6), (3.5, -6.2), (-8.6, -6.3)]:
    ANCH.setdefault('paperLanterns', []).append([x, 3.1, z, 0.55])
    light('nuit', 'POINT', x, 3.1, z, 90, (1, 0.8, 0.55), 0.25)
for (x, z) in [(-0.6, -7.5), (5.6, -6.2), (-10.3, -1.0)]: prop('ph_potted_plant_01', x, 0, z, 0, 1.25)
prop('18_fauteuil_lecture', 3.4, 0, -4.2, -PI / 2 - 0.4, 0.75)
prop('ph_side_table_tall_01', 2.9, 0, -3.2, 0)
prop('ph_book_encyclopedia_set_01', 2.9, 0.76, -3.2, 0.3, 0.5)
DECO_GOLD = ['ph_brass_vase_01', 'ph_brass_vase_02', 'ph_brass_vase_03', 'ph_brass_pot_01', 'ph_ceramic_vase_01', 'ph_ceramic_vase_02', 'ph_ceramic_vase_03', 'ph_ceramic_vase_04', 'ph_antique_ceramic_vase_01', '11_sphere_doree', 'ph_potted_plant_04', 'ph_lambis_shell', 'ph_carved_wooden_elephant', 'ph_brass_goblets', 'ph_marble_bust_01', 'ph_mantel_clock_01']
HGT = {'ph_brass_vase_01': 0.69, 'ph_brass_vase_02': 0.53, 'ph_brass_vase_03': 0.2, 'ph_brass_pot_01': 0.29, 'ph_ceramic_vase_01': 0.4, 'ph_ceramic_vase_02': 0.31, 'ph_ceramic_vase_03': 0.41, 'ph_ceramic_vase_04': 0.34, 'ph_antique_ceramic_vase_01': 0.44, '11_sphere_doree': 0.35, '05_bonsai': 0.45, 'ph_potted_plant_04': 0.27, 'ph_lambis_shell': 0.05, 'ph_carved_wooden_elephant': 0.1, 'ph_brass_goblets': 0.27, 'ph_marble_bust_01': 0.52, 'ph_mantel_clock_01': 0.16, 'ph_book_encyclopedia_set_01': 0.24, 'ph_chess_set': 0.11, 'ph_katana_stand_01': 0.18, 'ph_gamepad': 0.02, '23_manette': 0.1, '24_casque_audio': 0.3, 'ph_gaming_console': 0.1}
def deco(slots, pool, fill=0.8, maxs=1.0):
    for s in slots:
        if random.random() > fill: continue
        nm = random.choice(pool); hh = HGT.get(nm, 0.3); sc = min(maxs, 1.0, (s['h'] * 0.85) / hh) if hh else 1
        if sc < 0.3: continue
        x, y, z = s['p']; ry = (-PI / 2 if s['face'] < 0 else PI / 2) if s['vert'] else (0 if s['face'] > 0 else PI)
        prop(nm, round(x, 3), round(y, 3), round(z, 3), ry + random.uniform(-0.4, 0.4), round(sc, 3))
deco(s1 + s2 + s3, DECO_GOLD)
spots(-11, 7, ZN, ZC, HS, 3.0, 70)

# ================================================================ BUREAU (réf. 02)
begin('bureau_desk')
box('bureau_plateau', 'marble', -15.5, 0.75, -5.6, 3.2, 0.07, 1.0, 0.012, seg=3)
box('bureau_plateau_or', 'gold', -15.5, 0.712, -5.6, 3.21, 0.012, 1.01)
box('bureau_jambe', 'marble', -17.0, 0.36, -5.6, 0.1, 0.72, 0.95, 0.01)
box('bureau_facade', 'marble', -15.9, 0.42, -5.15, 2.0, 0.55, 0.06, 0.01)
box('bureau_caisson', 'marble', -14.3, 0.36, -5.6, 0.7, 0.72, 0.92, 0.01)
for k in range(3): box('bureau_tiroir_joint', 'gold', -14.3, 0.2 + k * 0.2, -5.13, 0.66, 0.008, 0.01); box('bureau_poignee', 'gold', -14.3, 0.27 + k * 0.2, -5.12, 0.2, 0.015, 0.015)
underglow('bureau_glow', -15.5, -5.6, 3.0, 0.9, 0.012, 0.0)
coll(-17.1, -6.1, -13.9, -5.1, 0.78); surf(-17.1, -13.9, -6.1, -5.1, 0.785)
end()
ANCH['desk'] = [-15.5, 0.785, -5.6]
prop('12_fauteuil_gaming', -15.5, 0, -4.65, PI)
prop('13_tasse_the', -14.5, 0.785, -5.45, 0.3); prop('14_pot_crayons', -14.2, 0.785, -5.85, 0); prop('11_sphere_doree', -16.8, 0.785, -5.85, 0)
prop('06_vase_branche_sakura', -14.0, 0.785, -5.95, 0.2, 0.9); prop('ph_office_notepads', -16.4, 0.785, -5.4, 0.2, 0.5)
prop('05_bonsai', -17.5, 0.0, -6.6, 0.3, 1.6)
rug('bureau_tapis', -15.5, -4.6, 3.6, 2.6, 'rug_shag')
s4 = niche('bureau_niche', -19.86, -7.7, -19.86, -5.6, 0.85, 3.6, 4, face=1)
marble_cabinet('bureau_rangement', -19.6, -6.65, 0.5, 2.1, 0.85, glow=True)
shoji('bureau_shoji', -19.86, -2.4, -19.86, -0.3, 0.15, 3.9, face=1, light_e=50)
s5 = niche('bureau_niche_e', -11.14, -7.7, -11.14, -3.2, 0.85, 3.6, 4, face=-1)
marble_cabinet('bureau_rangement_e', -11.4, -5.45, 0.5, 4.5, 0.85)
deco(s4 + s5, DECO_GOLD + ['ph_book_encyclopedia_set_01', 'ph_chess_set'])
sofa('bureau_banquette', -15.5, -0.75, PI, L=2.8, D=0.85, mat='fabric_white')
for (x, z) in [(-19.3, -0.6), (-11.7, -7.5)]: prop('04_lanterne_doree_sol', x, 0, z, 0); light('nuit', 'POINT', x, 0.3, z, 35, (1, 0.72, 0.42), 0.12)
ANCH.setdefault('paperLanterns', []).extend([[-17.8, 3.0, -6.6, 0.5], [-13.2, 3.0, -6.6, 0.5]])
for (x, z) in [(-17.8, -6.6), (-13.2, -6.6)]: light('nuit', 'POINT', x, 3.0, z, 80, (1, 0.8, 0.55), 0.25)
spots(-20, -11, ZN, ZC, H1, 3.0, 55)

# ================================================================ CHAMBRE (suite, vue depuis le lit)
BEDX, BEDZ = 13.5, -1.35
box('lit_tete_mur', 'wall_marble', BEDX, 2.1, -0.16, 4.4, 4.2, 0.06)
begin('lit')
box('lit_tete', 'fabric_white', BEDX, 0.95, -0.27, 2.4, 1.3, 0.14, 0.05, seg=4)
for i in range(6): box('lit_capiton', 'fabric_white', BEDX - 1.0 + i * 0.4, 0.95, -0.33, 0.36, 1.18, 0.06, 0.03, seg=4)
box('lit_cadre', 'fabric_white', BEDX, 0.18, BEDZ, 2.3, 0.3, 2.25, 0.04, seg=3)
box('lit_cadre_or', 'gold', BEDX, 0.035, BEDZ, 2.25, 0.07, 2.2)
box('lit_matelas', 'white', BEDX, 0.45, BEDZ, 2.1, 0.24, 2.1, 0.07, seg=4)
box('lit_drap', 'white', BEDX, 0.585, BEDZ - 0.1, 2.16, 0.05, 1.7, 0.03, seg=3)
box('lit_couette_rouge', 'fabric_red', BEDX, 0.62, BEDZ - 0.75, 2.2, 0.05, 0.6, 0.025, seg=3)
box('lit_couette_chute', 'fabric_red', BEDX, 0.42, BEDZ - 1.07, 2.2, 0.42, 0.04, 0.02)
for dx in (-0.55, 0.55): box('lit_oreiller', 'white', BEDX + dx, 0.68, -0.6, 0.9, 0.2, 0.45, 0.09, seg=5)
for dx in (-0.6, 0.0, 0.6): box('lit_coussin', 'fabric_red' if dx else 'fabric_white', BEDX + dx, 0.72, -0.82, 0.45, 0.38, 0.13, 0.06, seg=5)
coll(BEDX - 1.15, -2.5, BEDX + 1.15, -0.2, 0.7); surf(BEDX - 1.05, BEDX + 1.05, -2.4, -0.3, 0.64)
end()
ANCH['bed'] = dict(x=BEDX, z=BEDZ)
for dx in (-1.6, 1.6):
    marble_cabinet('chevet', BEDX + dx, -0.5, 0.6, 0.5, 0.55)
    prop('ph_ceramic_vase_02' if dx < 0 else 'ph_alarm_clock_01', BEDX + dx + 0.12, 0.55, -0.5, 0)
    ANCH.setdefault('pendants', []).append([BEDX + dx, 1.45, -0.55])
    light('nuit', 'POINT', BEDX + dx, 1.4, -0.55, 40, (1, 0.8, 0.55), 0.1)
begin('banc_lit')
box('banc_lit', 'fabric_white', BEDX, 0.23, -2.85, 1.8, 0.46, 0.45, 0.06, seg=4); box('banc_lit_or', 'gold', BEDX, 0.035, -2.85, 1.7, 0.07, 0.4)
coll(BEDX - 0.9, -3.1, BEDX + 0.9, -2.6, 0.47)
end()
rug('chambre_tapis', BEDX, -2.2, 4.0, 3.4, 'rug_shag')
prop('18_fauteuil_lecture', 9.4, 0, -6.2, -0.4, 0.75); prop('ph_side_table_01', 10.6, 0, -6.6, 0, 0.8)
prop('ph_tea_set_01', 10.6, 0.44, -6.6, 0.8, 0.5)
for k in range(5):
    z = -7.6 + k * 1.2
    box('dressing_porte', 'lacquer', 19.68, 1.6, z + 0.6, 0.6, 3.2, 1.18, 0.01); box('dressing_poignee', 'gold', 19.36, 1.3, z + 1.1, 0.03, 0.9, 0.03)
box('dressing_corniche', 'gold', 19.68, 3.22, -4.6, 0.62, 0.04, 6.0); led('dressing_led', 19.36, 3.18, -4.6, 0.01, 0.01, 5.9)
coll(19.35, -7.6, 20, -1.6, 3.2)
marble_cabinet('coiffeuse', 7.45, -3.3, 0.5, 1.4, 0.76, glow=False)
box('coiffeuse_miroir', 'mirror', 7.15, 1.65, -3.3, 0.03, 1.0, 1.0); box('coiffeuse_miroir_led', 'led', 7.14, 1.65, -3.3, 0.02, 1.08, 1.08)
ANCH['mirrors'] = [dict(x=7.17, y=1.65, z=-3.3, w=0.96, h=0.96, rot=PI / 2)]
prop('06_vase_branche_sakura', 7.5, 0.76, -3.75, 0, 0.8)
ANCH['curtains'] = [dict(x0=7.2, x1=20.0, z=ZN + 0.25, h=H1 - 0.15)]
for (x, z) in [(8.0, -7.5), (19.0, -7.5)]: prop('ph_potted_plant_01', x, 0, z, 0, 1.2)
prop('04_lanterne_doree_sol', 11.3, 0, -0.6, 0); light('nuit', 'POINT', 11.3, 0.3, -0.6, 30, (1, 0.72, 0.42), 0.12)
spots(7, 20, ZN, ZC, H1, 3.2, 45)

# ================================================================ COULOIR (galerie)
for (x0, x1) in [(-19.6, -17.6), (-13.4, -12.2), (-7.8, -5.2), (6.8, 9.8), (12.6, 15.6), (18.1, 19.6)]:
    shoji('couloir_shoji_s', x0, ZK - 0.14, x1, ZK - 0.14, 0.15, 3.3, face=-1, light_e=30)
for (cx, cz) in [(-8.3, 0.25), (4.8, 0.25)]:
    marble_cabinet('couloir_console', cx, cz + 0.05, 1.8, 0.4, 0.8)
    prop('ph_ceramic_vase_01', cx - 0.5, 0.8, cz + 0.05, 0); prop('06_vase_branche_sakura', cx + 0.4, 0.8, cz + 0.05, 0.4, 0.9)
rug('couloir_tapis', 0, 1.3, 30, 1.2, 'rug_runner')
spots(-20, 20, ZC, ZK, 3.6, 3.0, 30)

# ================================================================ BIBLIOTHÈQUE (réf. 04)
def lit_bookcase(nm, x0, z0, x1, z1, face, rows=7):
    vert = abs(x1 - x0) < 1e-6
    L = abs((z1 - z0) if vert else (x1 - x0)); cu = ((z0 + z1) / 2) if vert else ((x0 + x1) / 2); c = x0 if vert else z0
    depth = 0.4; h = H1 - 0.3; n = max(1, round(L / 0.9))
    if vert: box(nm + '_fond', 'lacquer', c + face * 0.01, h / 2, cu, 0.02, h, L)
    else: box(nm + '_fond', 'lacquer', cu, h / 2, c + face * 0.01, L, h, 0.02)
    base_h = 0.75
    if vert: box(nm + '_bas', 'marble', c + face * 0.22, base_h / 2, cu, 0.44, base_h, L, 0.008)
    else: box(nm + '_bas', 'marble', cu, base_h / 2, c + face * 0.22, L, base_h, 0.44, 0.008)
    ys = [base_h + k * (h - base_h) / rows for k in range(rows + 1)]
    for y in ys:
        if vert: box(nm + '_tab', 'lacquer', c + face * depth / 2, y, cu, depth, 0.035, L); led(nm + '_led', c + face * (depth - 0.03), y - 0.022, cu, 0.012, 0.008, L - 0.05)
        else: box(nm + '_tab', 'lacquer', cu, y, c + face * depth / 2, L, 0.035, depth); led(nm + '_led', cu, y - 0.022, c + face * (depth - 0.03), L - 0.05, 0.008, 0.012)
    for i in range(n + 1):
        u = cu - L / 2 + i * L / n
        if vert: box(nm + '_mont', 'gold', c + face * depth / 2, h / 2, u, depth, h, 0.04)
        else: box(nm + '_mont', 'gold', u, h / 2, c + face * depth / 2, 0.04, h, depth)
    if vert: coll(min(c, c + face * 0.44), cu - L / 2, max(c, c + face * 0.44), cu + L / 2, h)
    else: coll(cu - L / 2, min(c, c + face * 0.44), cu + L / 2, max(c, c + face * 0.44), h)
    ANCH.setdefault('shelves', []).append(dict(vert=vert, c=round(c + face * 0.21, 3), a0=cu - L / 2, a1=cu + L / 2, n=n, ys=[round(y + 0.02, 3) for y in ys[:-1]], gap=round((h - base_h) / rows, 3), depth=0.3, face=face))
    light('nuit', 'AREA', *( (c + face * 0.7, h / 2 + 0.3, cu) if vert else (cu, h / 2 + 0.3, c + face * 0.7) ), 30 * L, (1, 0.8, 0.55), min(L, 3), rot=((0, PI / 2 * face, 0) if vert else (-PI / 2 * face, 0, 0)))
lit_bookcase('biblio_s', -19.8, ZS - 0.14, -13.2, ZS - 0.14, -1)
lit_bookcase('biblio_e', -13.14, ZK + 0.2, -13.14, 7.0, -1)
lit_bookcase('biblio_n', -19.8, ZK + 0.14, -18.0, ZK + 0.14, 1)
box('biblio_rail', 'gold', -16.5, 3.55, ZS - 0.62, 6.4, 0.03, 0.03)
for dx in (-0.22, 0.22): box('echelle_montant', 'gold', -15.2 + dx, 1.8, ZS - 0.95, 0.035, 3.6, 0.035)
for k in range(10): box('echelle_barreau', 'gold', -15.2, 0.3 + k * 0.34, ZS - 0.95, 0.44, 0.025, 0.025)
prop('18_fauteuil_lecture', -17.3, 0, 5.4, PI * 0.8, 0.75)
box('lampadaire_pied', 'gold', -18.6, 0.02, 4.4, 0.36, 0.04, 0.36, 0.01)
ANCH['arcLamp'] = dict(x=-18.6, z=4.4, tx=-17.6, tz=5.0, h=2.0)
light('nuit', 'POINT', -17.6, 1.75, 5.0, 60, (1, 0.8, 0.55), 0.15)
begin('biblio_table')
box('biblio_table', 'marble', -16.4, 0.42, 6.0, 0.9, 0.06, 0.9, 0.02); box('biblio_table_pied', 'gold', -16.4, 0.2, 6.0, 0.5, 0.4, 0.5, 0.02)
coll(-16.85, 5.55, -15.95, 6.45, 0.45); surf(-16.85, -15.95, 5.55, 6.45, 0.45)
end()
ANCH['book'] = [-16.35, 0.45, 6.0]
prop('13_tasse_the', -16.1, 0.45, 5.8, 0); prop('ph_book_encyclopedia_set_01', -16.6, 0.45, 6.2, 0.4, 0.45)
prop('19_banquette', -18.8, 0, 6.1, PI / 2, 0.85)
for (x, z) in [(-18.8, 5.2), (-18.8, 7.0)]: prop('09_coussin_rouge', x, 0.48, z, PI / 2 + 0.2, 0.8)
rug('biblio_tapis', -16.6, 5.8, 3.6, 3.0, 'rug_shag')
prop('06_vase_branche_sakura', -14.0, 0, 3.4, 0, 1.8)
for (x, z) in [(-19.5, 3.0), (-13.6, 9.0)]: prop('04_lanterne_doree_sol', x, 0, z, 0); light('nuit', 'POINT', x, 0.3, z, 30, (1, 0.72, 0.42), 0.12)
for (x, z, r) in [(-19.3, 9.2, 0), (-14.5, 9.2, 0), (-13.4, 4.0, -PI / 2)]: prop('08_plante_tombante', x, 3.15, z, r)
prop('ph_katana_stand_01', -16.5, 0.75, ZS - 0.38, 0); prop('ph_antique_katana_01', -16.5, 0.86, ZS - 0.38, PI / 2)
spots(-20, -13, ZK, ZS, H1, 3.0, 50)

# ================================================================ ATELIER (réf. 03)
begin('atelier_ilot')
box('atelier_ilot', 'marble', -10.0, 0.47, 6.2, 3.4, 0.9, 1.3, 0.01)
box('atelier_ilot_plateau', 'marble', -10.0, 0.955, 6.2, 3.6, 0.07, 1.45, 0.012, seg=3)
box('atelier_ilot_or', 'gold', -10.0, 0.918, 6.2, 3.61, 0.012, 1.46)
for sx in (-1, 1):
    for k in range(3): box('atelier_tiroir', 'gold', -10.0 + sx * 1.15, 0.25 + k * 0.25, 5.47, 0.8, 0.008, 0.01); box('atelier_poignee', 'gold', -10.0 + sx * 1.15, 0.33 + k * 0.25, 5.46, 0.25, 0.015, 0.015)
underglow('atelier_glow', -10.0, 6.2, 3.4, 1.3, 0.012, 0.0)
coll(-11.8, 5.45, -8.2, 6.95, 0.99); surf(-11.8, -8.2, 5.45, 6.95, 0.99)
end()
ANCH['bench'] = [-10.0, 0.99, 6.2]
ANCH['benchPanel'] = dict(dx=0.0, dy=0.95, dz=0.25, rot=PI)
ANCH['vitrine'] = dict(x=-7.25, z=6.1, rot=-PI / 2)
coll(-7.6, 4.6, -7.0, 7.6, 2.4)
prop('17_panneau_outils', -12.85, 1.4, 4.6, PI / 2, 2.2); prop('17_panneau_outils', -12.85, 1.4, 7.6, PI / 2, 2.2)
marble_cabinet('atelier_meuble_o', -12.6, 6.1, 0.6, 3.6, 0.9)
prop('15_tabouret', -10.0, 0, 5.0, 0); prop('16_tablette_etabli', -9.0, 0.99, 6.2, -0.4); prop('14_pot_crayons', -11.2, 0.99, 6.5, 0)
prop('ph_desk_lamp_arm_01', -11.5, 0.99, 6.7, 0.6, 0.9); prop('05_bonsai', -12.6, 0.9, 7.4, 0.2)
ANCH.setdefault('paperLanterns', []).extend([[-11.2, 3.0, 4.6, 0.5], [-8.8, 3.0, 8.2, 0.5]])
for (x, z) in [(-11.2, 4.6), (-8.8, 8.2)]: light('nuit', 'POINT', x, 3.0, z, 80, (1, 0.8, 0.55), 0.25)
spots(-13, -7, ZK, ZS, H1, 3.0, 55)

# ================================================================ CUISINE
begin('cuisine_ilot')
box('cuisine_ilot', 'marble', -3.0, 0.46, 5.6, 3.4, 0.86, 1.2, 0.01)
box('cuisine_ilot_plateau', 'marble', -3.0, 0.92, 5.6, 3.8, 0.06, 1.35, 0.01, seg=3)
box('cuisine_ilot_or', 'gold', -3.0, 0.886, 5.6, 3.81, 0.01, 1.36)
underglow('cuisine_ilot_glow', -3.0, 5.6, 3.3, 1.1, 0.012, 0.0)
box('cuisine_evier', 'steel', -2.2, 0.948, 5.75, 0.7, 0.01, 0.45); cyl('cuisine_robinet', 'gold', -2.2, 1.15, 6.05, 0.015, 0.45, 12)
coll(-4.9, 4.9, -1.1, 6.3, 0.95); surf(-4.9, -1.1, 4.92, 6.28, 0.95)
end()
for i in range(4): prop('15_tabouret', -4.3 + i * 0.85, 0, 4.4, 0, 0.9)
box('cuisine_bas', 'lacquer', -3.0, 0.45, 9.27, 7.6, 0.9, 0.62, 0.01)
for k in range(8): box('cuisine_bas_poignee', 'gold', -6.4 + k * 0.97, 0.82, 8.95, 0.4, 0.015, 0.015)
box('cuisine_plan', 'marble', -3.0, 0.92, 9.24, 7.8, 0.05, 0.68, 0.008)
box('cuisine_credence', 'wall_marble', -3.0, 1.55, 9.45, 7.8, 1.2, 0.02)
box('cuisine_hauts', 'lacquer', -3.0, 2.6, 9.38, 7.6, 0.9, 0.38, 0.01)
for k in range(8): box('cuisine_haut_poignee', 'gold', -6.4 + k * 0.97, 2.2, 9.18, 0.4, 0.015, 0.015)
led('cuisine_led_sous', -3.0, 2.14, 9.25, 7.5, 0.01, 0.02)
light('nuit', 'AREA', -3.0, 2.1, 9.15, 160, (1, 0.82, 0.6), 3.0, rot=(0, 0, 0))
box('cuisine_plaque', 'black', -1.2, 0.947, 9.2, 0.75, 0.01, 0.5); box('cuisine_hotte', 'steel', -1.2, 2.0, 9.25, 0.8, 0.25, 0.45, 0.01)
coll(-6.9, 8.9, 0.9, 9.6, 0.95); surf(-6.9, 0.9, 8.95, 9.55, 0.945)
box('cuisine_colonne', 'lacquer', -6.6, 1.6, 6.0, 0.7, 3.2, 1.6, 0.01); box('frigo_poignee', 'gold', -6.24, 1.4, 5.7, 0.03, 1.2, 0.03); box('frigo_poignee2', 'gold', -6.24, 1.4, 6.3, 0.03, 1.2, 0.03)
coll(-6.95, 5.2, -6.25, 6.8, 3.2)
box('cafe_machine', 'steel', 0.2, 1.12, 9.25, 0.36, 0.42, 0.38, 0.02); box('cafe_machine_or', 'gold', 0.2, 1.05, 9.04, 0.2, 0.06, 0.02)
prop('ph_vintage_electric_kettle', -0.6, 0.945, 9.2, 0.2, 0.8); prop('ph_wine_bottles_01', -5.3, 0.945, 9.3, 0, 0.9)
prop('ph_wooden_cutting_board', -4.2, 0.945, 9.15, 0.1); prop('ph_jug_01', -6.0, 0.945, 9.2, 0.4)
prop('ph_wooden_bowl_01', -3.2, 0.95, 5.6, 0); prop('ph_food_apple_01', -3.25, 0.99, 5.55, 0); prop('ph_food_pears_asian_01', -3.1, 0.99, 5.65, 0.6); prop('ph_food_pomegranate_01', -3.3, 0.99, 5.7, 1.1)
prop('ph_croissant', -2.6, 0.95, 5.3, 0.3); prop('ph_brass_goblets', -3.9, 0.95, 5.5, 0.2, 0.7); prop('06_vase_branche_sakura', -4.4, 0.95, 5.75, 0.2, 0.8)
for x in (-4.2, -3.0, -1.8): ANCH.setdefault('pendants', []).append([x, 2.3, 5.6]); light('nuit', 'POINT', x, 2.25, 5.6, 55, (1, 0.8, 0.55), 0.08)
spots(-7, 1, ZK, ZS, H1, 3.0, 50)

# ================================================================ JARDIN ZEN (verrière, cerisier, fontaine)
box('zen_estrade', 'marble', 4.5, 0.06, 6.2, 6.2, 0.12, 5.6, 0.01)
box('zen_estrade_or', 'gold', 4.5, 0.122, 6.2, 6.22, 0.006, 5.62)
box('zen_gravier', 'raked', 4.5, 0.125, 6.2, 5.8, 0.01, 5.2, floor=True)
box('zen_ile', 'marble', 4.5, 0.32, 6.4, 2.2, 0.4, 2.2, 0.02); box('zen_ile_or', 'gold', 4.5, 0.525, 6.4, 2.22, 0.01, 2.22); box('zen_terre', 'soil', 4.5, 0.522, 6.4, 2.0, 0.01, 2.0)
prop('02_grand_sakura', 4.5, 0.52, 6.4, 0.2, 1.3)
prop('10_rochers_zen', 2.8, 0.13, 8.0, 0.5, 0.6); prop('ph_rock_07', 6.6, 0.13, 4.2, 0.3, 2.5); prop('ph_rock_09', 6.2, 0.13, 8.3, 1.2, 4.0); prop('ph_stone_01', 2.6, 0.13, 4.6, 0.6, 3.0)
coll(3.4, 5.3, 5.6, 7.5, 0.55)
cyl('fontaine_bassin', 'travertine', 6.9, 0.32, 8.5, 0.42, 0.4, 28); cyl('fontaine_eau', 'black', 6.9, 0.52, 8.5, 0.34, 0.01, 28)
cyl('fontaine_bambou', 'wood_light', 6.9, 0.85, 9.2, 0.035, 0.9, 10)
ANCH['fountain'] = dict(x=6.9, y=0.525, z=8.5, r=0.34, spout=[6.9, 1.05, 9.05])
coll(6.45, 8.05, 7.35, 9.4, 0.6)
prop('09_coussin_rouge', 2.4, 0.13, 3.3, 0.0, 1.0)
for (x, z) in [(1.5, 3.1), (7.5, 3.1), (1.5, 9.2), (7.5, 9.2)]: prop('04_lanterne_doree_sol', x, 0.13, z, 0.3); light('nuit', 'POINT', x, 0.42, z, 30, (1, 0.72, 0.42), 0.12)
light('nuit', 'SPOT', 4.5, 0.6, 4.9, 260, (1, 0.8, 0.85), 0.05, rot=(PI - 0.3, 0, 0))
shoji('zen_shoji_e', 7.86, 3.0, 7.86, 9.3, 0.15, 3.9, face=-1, light_e=50)
spots(1, 8, ZK, 4.0, H1, 3.0, 40)

# ================================================================ SALLE DE JEU (réf. 06)
begin('jeu_bureau')
box('jeu_bureau', 'marble', 11.0, 0.75, 8.95, 4.6, 0.06, 0.95, 0.01, seg=3); box('jeu_bureau_or', 'gold', 11.0, 0.715, 8.95, 4.61, 0.012, 0.96)
marble_cabinet('jeu_caisson_g', 9.2, 8.95, 0.9, 0.9, 0.72, glow=False); marble_cabinet('jeu_caisson_d', 12.8, 8.95, 0.9, 0.9, 0.72, glow=False)
underglow('jeu_glow', 11.0, 8.95, 4.4, 0.8, 0.012, 0.0)
coll(8.7, 8.45, 13.3, 9.45, 0.78); surf(8.7, 13.3, 8.48, 9.42, 0.78)
end()
box('jeu_mur', 'wall_marble', 11.0, 2.1, 9.44, 5.9, 4.2, 0.03)
ANCH['tvGame'] = dict(x=11.0, y=1.55, z=9.38, w=3.2, h=1.0, r=3.0)
ANCH['neon'] = dict(x=11.0, y=3.25, z=9.41, w=1.1, h=0.65)
prop('12_fauteuil_gaming', 11.0, 0, 7.85, 0)
prop('25_enceinte', 9.25, 0.78, 9.0, PI); prop('25_enceinte', 12.75, 0.78, 9.0, PI)
prop('ph_gamepad', 11.6, 0.78, 8.7, 0.3, 0.6); prop('23_manette', 10.3, 0.78, 8.7, 3.0)
s6 = niche('jeu_niche_o', 8.14, 3.2, 8.14, 6.8, 0.8, 3.6, 4, face=1)
for s in s6:
    if random.random() < 0.75:
        x, y, z = s['p']; nm = random.choice(['ph_gamepad', '23_manette', '24_casque_audio', 'ph_gaming_console', '11_sphere_doree', '23_manette'])
        prop(nm, x, y, z, PI / 2 + random.uniform(-0.3, 0.3), 0.6 if nm == 'ph_gamepad' else 1.0)
marble_cabinet('jeu_meuble_o', 8.4, 5.0, 0.5, 3.6, 0.8)
prop('22_mini_frigo', 13.6, 0, 4.0, -PI / 2, 1.0)
ANCH['fridge'] = dict(x=13.6, z=4.0)
rug('jeu_tapis', 11.0, 6.6, 4.0, 3.0, 'rug_shag')
soft_sofa('jeu_canape', 11.0, 3.35, 2.6, 0.95, PI, arm_l=True, arm_r=True)
for (x, z, r) in [(10.4, 3.1, 0.1), (11.6, 3.1, -0.15)]: lbox('jeu_coussin', 'fabric_red', x, z, r + PI, 0, 0.66, 0, 0.5, 0.42, 0.14, 0.07, seg=5)
prop('08_plante_tombante', 13.6, 3.3, 9.3, PI)
ANCH.setdefault('paperLanterns', []).append([11.0, 3.0, 6.0, 0.55])
light('nuit', 'POINT', 11.0, 3.0, 6.0, 80, (1, 0.8, 0.55), 0.25)
light('nuit', 'AREA', 11.0, 1.55, 9.0, 80, (0.85, 0.6, 1.0), 3.0, rot=(-PI / 2, 0, 0))
led('jeu_led_plafond', 11.0, H1 - 0.24, 6.1, 5.0, 0.01, 0.02)
spots(8, 14, ZK, ZS, H1, 3.0, 40)

# ================================================================ SALLE DE BAIN (spa japonais)
box('sdb_mur_pierre', 'wall_marble', 19.86, 2.1, 6.1, 0.03, 4.2, 7.0)
# spa : banc en bois, tabouret de bain, tapis, porte-serviettes doré, niche éclairée de la douche, suspensions
begin('sdb_banc'); box('sdb_banc', 'wood_light', 14.45, 0.42, 5.0, 0.42, 0.06, 1.6, 0.01); [box('sdb_banc_pied', 'wood_light', 14.45, 0.2, 5.0 + dz, 0.38, 0.4, 0.06) for dz in (-0.7, 0.7)]
coll(14.2, 4.2, 14.7, 5.8, 0.45); surf(14.25, 14.65, 4.25, 5.75, 0.45); end()
begin('sdb_tabouret'); box('sdb_tabouret', 'wood_light', 15.2, 0.2, 7.0, 0.36, 0.06, 0.26, 0.01); box('sdb_tabouret_pied', 'wood_light', 15.2, 0.09, 7.0, 0.3, 0.18, 0.04); end()
rug('sdb_tapis', 16.0, 6.9, 1.2, 0.7, 'rug_shag')
for k in range(3): box('sdb_porte_serviette', 'gold', 18.2 + k * 0.001, 1.2 + k * 0.35, 9.5, 0.9, 0.02, 0.02)
for k in range(2): box('sdb_serviette_susp', 'towel', 18.2, 1.05 + k * 0.35, 9.48, 0.6, 0.32, 0.03, 0.01)
box('douche_niche', 'wall_marble', 19.9, 1.3, 8.4, 0.02, 0.5, 0.8); led('douche_niche_led', 19.85, 1.53, 8.4, 0.02, 0.01, 0.76)
for dz in (-0.6, 0.6): ANCH.setdefault('pendants', []).append([19.2, 2.65, 4.6 + dz]); light('nuit', 'POINT', 19.2, 2.6, 4.6 + dz, 35, (1, 0.8, 0.55), 0.08)
for (cx, cz, sx, sz) in [(16.0, 7.6, 2.0, 0.12), (16.0, 9.0, 2.0, 0.12), (15.06, 8.3, 0.12, 1.52), (16.94, 8.3, 0.12, 1.52)]:
    box('baignoire_paroi', 'stone_white', cx, 0.3, cz, sx, 0.6, sz, 0.04, seg=3)
box('baignoire_fond', 'stone_white', 16.0, 0.05, 8.3, 1.9, 0.1, 1.4, 0.02)
WATER.append(dict(x0=15.12, x1=16.88, z0=7.66, z1=8.94, y=0.5, kind='bain'))
coll(14.95, 7.5, 17.05, 9.1, 0.6)
cyl('baignoire_robinet', 'gold', 16.0, 0.75, 9.25, 0.02, 1.5, 12)
box('douche_sol', 'travertine_floor', 18.6, 0.005, 8.4, 2.4, 0.01, 2.2)
box('douche_paroi_or', 'gold', 17.4, 1.1, 8.4, 0.025, 2.2, 0.025)
GLASS.append(dict(vert=True, c=17.4, u0=7.3, u1=9.5, y0=0, y1=2.2))
box('douche_pluie', 'gold', 18.6, 2.6, 8.4, 0.35, 0.02, 0.35); box('douche_bras', 'gold', 18.6, 3.0, 8.95, 0.02, 0.8, 0.02)
coll(17.35, 7.25, 17.45, 9.5, 2.2, 'wall')
marble_cabinet('sdb_meuble', 19.65, 4.6, 0.6, 2.4, 0.85)
for dz in (-0.6, 0.6): box('vasque', 'stone_white', 19.55, 0.92, 4.6 + dz, 0.42, 0.12, 0.42, 0.05, seg=4); cyl('robinet', 'gold', 19.82, 1.05, 4.6 + dz, 0.012, 0.25, 10)
box('sdb_miroir', 'mirror', 19.83, 1.9, 4.6, 0.02, 1.0, 2.0); box('sdb_miroir_led', 'led', 19.84, 1.9, 4.6, 0.01, 1.08, 2.08)
ANCH['mirrors'].append(dict(x=19.82, y=1.9, z=4.6, w=1.96, h=0.96, rot=-PI / 2))
light('nuit', 'AREA', 19.6, 1.9, 4.6, 60, (1, 0.85, 0.65), 1.5, rot=(0, -PI / 2, 0))
for k in range(3): box('serviette', 'towel', 19.6, 0.98 + k * 0.07, 5.55, 0.32, 0.065, 0.3, 0.03, seg=3)
for k in range(3): box('flacon', 'gold' if k == 1 else 'white', 19.65, 0.98, 3.65 + k * 0.1, 0.05, 0.16, 0.05, 0.015)
prop('ph_potted_plant_04', 19.6, 0.85, 3.4, 0); prop('ph_potted_plant_01', 14.6, 0, 3.3, 0, 1.1); prop('ph_wicker_basket_02', 14.5, 0, 6.0, 0)
spots(14, 20, ZK, ZS, H1, 2.5, 40)

# ================================================================ TERRASSE (piscine à débordement + basket)
PX0, PX1, PZ0, PZ1 = -12.0, 2.0, -19.5, -13.5
floor('terrasse_o', 'deck', X0, PX0, ZT, ZN)
floor('terrasse_e', 'deck', PX1, X1, ZT, ZN)
floor('terrasse_s', 'deck', PX0, PX1, PZ1, ZN)
box('bassin_fond', 'mosaic', (PX0 + PX1) / 2, -1.45, (PZ0 + PZ1) / 2, PX1 - PX0, 0.1, PZ1 - PZ0, zone='ext')
for (cx, cz, sx, sz) in [(PX0 - 0.1, (PZ0 + PZ1) / 2, 0.2, PZ1 - PZ0), (PX1 + 0.1, (PZ0 + PZ1) / 2, 0.2, PZ1 - PZ0), ((PX0 + PX1) / 2, PZ1 + 0.1, PX1 - PX0 + 0.4, 0.2)]:
    box('bassin_paroi', 'mosaic', cx, -0.72, cz, sx, 1.45, sz, zone='ext')
box('bassin_debord', 'stone_white', (PX0 + PX1) / 2, -0.78, PZ0 - 0.15, PX1 - PX0 + 0.4, 1.38, 0.3, zone='ext')
box('bassin_caniveau', 'stone_white', (PX0 + PX1) / 2, -0.4, PZ0 - 0.85, PX1 - PX0 + 0.4, 0.2, 1.1, zone='ext')
box('bassin_rebord', 'deck', (PX0 + PX1) / 2, -0.2, ZT + 0.35, PX1 - PX0 + 0.4, 0.4, 0.7, zone='ext')
box('margelle_s', 'marble', (PX0 + PX1) / 2, 0.02, PZ1 + 0.25, PX1 - PX0 + 0.5, 0.06, 0.5, zone='ext')
for x in (PX0 - 0.25, PX1 + 0.25): box('margelle', 'marble', x, 0.02, (PZ0 + PZ1) / 2, 0.5, 0.06, PZ1 - PZ0, zone='ext')
WATER.append(dict(x0=PX0, x1=PX1, z0=PZ0 - 0.3, z1=PZ1, y=-0.12, kind='piscine'))
coll(PX0, PZ0 - 1.4, PX1, PZ1, 0.0, 'water')
for i in range(5): light('nuit', 'AREA', PX0 + 1.5 + i * (PX1 - PX0 - 3) / 4, -0.7, PZ1 - 0.15, 90, (0.45, 0.8, 1.0), 0.6, rot=(PI / 2, 0, 0))
for (x0, z0, x1, z1) in [(X0, ZT, X1, ZT), (X0, ZT, X0, ZN), (X1, ZT, X1, ZN)]:
    vert = x0 == x1
    box('gc_socle', 'gold', (x0 + x1) / 2, 0.03, (z0 + z1) / 2, 0.08 if vert else x1 - x0, 0.06, z1 - z0 if vert else 0.08, zone='ext')
    box('gc_main', 'gold', (x0 + x1) / 2, 1.1, (z0 + z1) / 2, 0.05 if vert else x1 - x0, 0.04, z1 - z0 if vert else 0.05, zone='ext')
    GLASS.append(dict(vert=vert, c=x0 if vert else z0, u0=z0 if vert else x0, u1=z1 if vert else x1, y0=0.06, y1=1.08, rail=True))
    coll(x0 - 0.1, z0 - 0.1, x1 + 0.1, z1 + 0.1, 1.1, 'wall')
CX0, CX1, CZ0, CZ1 = 6.0, 19.5, -21.5, -9.5
box('terrain', 'court', (CX0 + CX1) / 2, 0.006, (CZ0 + CZ1) / 2, CX1 - CX0, 0.012, CZ1 - CZ0, zone='ext', floor=True)
HOOP = dict(x=12.75, z=CZ0 + 0.3, face=0.0)
box('panier_poteau', 'black', HOOP['x'], 1.75, HOOP['z'] - 0.25, 0.16, 3.5, 0.16, zone='ext'); coll(HOOP['x'] - 0.15, HOOP['z'] - 0.4, HOOP['x'] + 0.15, HOOP['z'] - 0.1, 3.5, 'wall')
box('panier_bras', 'black', HOOP['x'], 3.35, HOOP['z'] - 0.1, 0.1, 0.1, 0.32, zone='ext')
for k in range(2):
    x = [CX0 + 0.3, CX1 - 0.3][k]
    light('nuit', 'SPOT', x, 6.0, (CZ0 + CZ1) / 2, 900, (1, 0.95, 0.88), 0.2, rot=(0, [-0.6, 0.6][k], 0))
    cyl('mat_eclairage', 'black', x, 3.0, (CZ0 + CZ1) / 2, 0.07, 6.0, 12, zone='ext'); box('projecteur', 'led', x + [0.15, -0.15][k], 6.0, (CZ0 + CZ1) / 2, 0.15, 0.4, 1.0, zone='ext')
ANCH['court'] = dict(x0=CX0, x1=CX1, z0=CZ0, z1=CZ1); ANCH['hoop'] = HOOP; ANCH['ball'] = [11.5, -12.5]
sofa('ext_canape_n', -16.5, -18.6, 0.0, L=3.6, D=1.0, mat='fabric_white')
sofa('ext_canape_e', -13.6, -15.6, -PI / 2, L=3.0, D=1.0, mat='fabric_white')
sofa('ext_canape_o', -19.3, -15.6, PI / 2, L=3.0, D=1.0, mat='fabric_white')
prop('ph_stone_fire_pit', -16.5, 0, -15.5, 0, 1.0); coll(-17.3, -16.3, -15.7, -14.7, 0.4)
light('nuit', 'POINT', -16.5, 0.6, -15.5, 220, (1.0, 0.55, 0.22), 0.4)
ANCH['fire'] = [-16.5, 0.3, -15.5]
for i, x in enumerate([-10.5, -7.5, -4.5, -1.5]): lounger('transat%d' % i, x, -11.8, PI)
for x in (-9.0, -3.0):
    begin('parasol'); cyl('parasol_mat', 'wood_light', x, 1.3, -11.9, 0.035, 2.6, 10); cyl('parasol_toile', 'fabric_white', x, 2.55, -11.9, 0.05, 0.35, 24, r2=1.6); end()
    table('table_transat%d' % (x > -5), x, -11.9, 0.5, 0.5, 0.45, top='marble', legs='gold')
for (x, z) in [(-19.2, -9.0), (-19.2, -21.2), (3.5, -9.0), (3.5, -21.2), (5.0, -9.0)]:
    planter('jardiniere', x, z, 0.5, 0.65, 'marble'); prop('ph_potted_plant_01', x, 0.62, z, 0, 1.25)
for x in range(-19, 5, 3):
    box('balise', 'gold', x, 0.3, ZT + 0.5, 0.1, 0.6, 0.1, zone='ext'); box('balise_led', 'led', x, 0.5, ZT + 0.56, 0.08, 0.06, 0.02, zone='ext')
    light('nuit', 'POINT', x, 0.5, ZT + 0.7, 25, WARM, 0.05)


# ================================================================ DENSITÉ (objets de vie, sans re-cuisson)
CANDLES = []
def candle(x, y, z, h=0.12): CANDLES.append([x, y, z, h])
# cuisine
prop('ph_potted_plant_04', -0.4, 0.945, 9.25, 0.3, 0.9); prop('ph_ceramic_vase_03', 0.6, 0.945, 9.3, 0); prop('ph_brass_pot_01', -5.0, 0.945, 9.2, 0.4, 0.7)
prop('ph_tea_set_01', -1.8, 0.95, 5.4, 0.6, 0.6); prop('ph_jug_01', -2.3, 0.95, 5.85, 1.0, 0.8); prop('ph_wicker_basket_02', -6.5, 0.0, 8.7, 0.2, 0.9)
prop('ph_potted_plant_01', 0.6, 0.0, 3.2, 0.0, 1.1); prop('13_tasse_the', -3.7, 0.95, 5.3, 0.2); prop('13_tasse_the', -2.7, 0.95, 5.9, 1.4)
for x in (-4.6, -1.4): candle(x, 0.95, 5.85)
# salle de bain : plantes, paniers, bougies, galets
prop('ph_potted_plant_02', 18.9, 0, 3.2, 0.3, 1.0); prop('ph_ceramic_vase_04', 19.6, 0.85, 5.75, 0, 0.6); prop('ph_potted_plant_04', 14.45, 0.45, 4.5, 0.2, 0.9); prop('13_tasse_the', 14.45, 0.45, 5.4, 0.3); prop('ph_lambis_shell', 19.55, 0.86, 3.85, 0.4)
prop('ph_rock_09', 16.3, 0.6, 9.1, 0.2, 2.0); prop('ph_stone_01', 15.4, 0.6, 9.1, 1.1, 1.6); prop('ph_wicker_basket_02', 17.9, 0, 3.0, 0.8, 0.8)
for (x, z) in [(15.3, 7.45), (16.7, 7.45), (17.0, 9.15)]: candle(x, 0.6, z, 0.1)
for (x, z) in [(14.5, 9.1), (19.5, 9.1)]: prop('04_lanterne_doree_sol', x, 0, z, 0.3)
# jardin zen : plantes basses, rochers, bougies dans les lanternes, coussins de méditation
prop('ph_potted_plant_04', 1.6, 0.13, 6.0, 0.4, 1.2); prop('ph_potted_plant_04', 7.4, 0.13, 6.2, 1.4, 1.2)
prop('ph_rock_07', 3.2, 0.13, 8.6, 1.9, 2.0); prop('ph_stone_01', 5.9, 0.13, 3.8, 2.2, 2.4)
prop('09_coussin_rouge', 3.2, 0.13, 3.3, 0.3, 1.0)
# salle de jeu : consoles, plantes, casque sur le bureau
prop('ph_gaming_console', 9.4, 0.72, 8.95, 0.1, 1.0); prop('24_casque_audio', 12.4, 0.78, 8.8, 0.4); prop('ph_potted_plant_01', 13.5, 0, 8.8, 0, 1.0)
prop('ph_side_table_01', 12.7, 0, 3.4, 0, 0.8); prop('ph_food_apple_01', 12.7, 0.44, 3.4, 0)
# salon : livres et magazines sur la table, bougies, sculptures
prop('ph_book_encyclopedia_set_01', -2.6, 0.42, -4.3, 1.4, 0.35); prop('ph_marble_bust_01', 6.6, 0.5, -5.6, -1.4, 0.7); prop('ph_chess_set', -6.0, 0.57, -1.95, 0.3, 0.45)
for (x, z) in [(-1.6, -4.85), (-1.45, -4.75)]: candle(x, 0.42, z, 0.1)
prop('ph_standing_picture_frame_01', 0.25, 0.57, -1.6, 2.8, 0.8)
# chambre : livres de chevet, bougies, plantes
prop('ph_book_encyclopedia_set_01', BEDX - 1.6, 0.55, -0.45, 0.1, 0.3); candle(BEDX + 1.45, 0.55, -0.4, 0.12); prop('ph_potted_plant_02', 19.0, 0, -0.8, 0, 1.0)
prop('ph_ceramic_vase_01', 7.45, 0.76, -2.75, 0, 0.8)
# bibliothèque & bureau
prop('ph_mantel_clock_01', -12.3, 0.85, -5.0, -1.57, 1.0); prop('ph_desk_lamp_arm_01', -17.0, 0.785, -5.9, 0.8, 0.9); candle(-16.15, 0.45, 6.25, 0.1)
prop('ph_potted_plant_02', -19.4, 0, 8.9, 0, 1.0)
ANCH['candles'] = CANDLES
# places où s'asseoir : [x, z, regard (yaw), hauteur d'assise, rayon de la zone cliquable]
SEATS = [[-3.4, -2.2, 0.0, 0.45, 0.45], [-1.4, -2.2, 0.0, 0.45, 0.45], [-5.3, -4.4, -PI / 2, 0.45, 0.45],      # salon (face à la vue / à l'écran)
         [-15.5, -4.65, 0.0, 0.5, 0.4], [11.0, 7.85, PI, 0.5, 0.4], [-17.3, 5.4, PI * 0.8, 0.45, 0.45], [9.4, -6.2, -0.4 + PI, 0.45, 0.45],
         [BEDX, -1.6, 0.0, 0.62, 0.6], [2.4, 3.3, PI, 0.25, 0.35], [-16.5, -17.9, PI, 0.45, 0.6], [-7.5, -11.6, 0.0, 0.4, 0.4], [-4.5, -11.6, 0.0, 0.4, 0.4]]
ANCH['seats'] = SEATS


# ================================================================ PIÈCES, RUBBY, ŒUVRES
ROOMS = {
    'salon':    dict(name='Salon', spot=[4.6, -1.0], look=1.05, rubby=[0.4, -3.4]),
    'terrasse': dict(name='Terrasse & piscine', spot=[-5.0, -9.4], look=0.0, rubby=[-3.0, -12.7]),
    'basket':   dict(name='Terrain de basket', spot=[12.75, -10.4], look=0.0, rubby=[9.0, -13.0]),
    'bureau':   dict(name='Bureau', spot=[-15.5, -2.6], look=0.0, rubby=[-13.0, -3.9]),
    'chambre':  dict(name='Chambre', spot=[10.0, -1.2], look=-0.5, rubby=[11.2, -3.4]),
    'cuisine':  dict(name='Cuisine', spot=[-3.0, 3.4], look=PI, rubby=[-1.0, 7.2]),
    'the':      dict(name='Jardin zen', spot=[4.5, 2.2], look=PI, rubby=[2.4, 4.0]),
    'biblio':   dict(name='Bibliothèque', spot=[-15.0, 3.4], look=PI * 0.8, rubby=[-17.6, 7.4]),
    'atelier':  dict(name='Atelier', spot=[-10.0, 3.4], look=PI, rubby=[-8.6, 4.6]),
    'jeu':      dict(name='Salle de jeu', spot=[11.0, 4.4], look=PI, rubby=[12.8, 6.6]),
    'sdb':      dict(name='Salle de bain', spot=[17.0, 3.4], look=PI, rubby=[17.2, 5.6]),
}
SLEEP = dict(pos=[BEDX + 0.25, -2.15], yaw=PI, y=0.7, lie=True)
ART = [
    ['fuji', -19.86, 2.3, -3.6, PI / 2, 1.5, 1.0],
    ['vague', 0.75, 2.0, ZK - 0.155, PI, 2.4, 1.2],
    ['kitsune', -14.45, 2.0, ZK - 0.155, PI, 0.8, 1.2],
    ['sakura', 7.14, 2.2, -1.2, PI / 2, 0.8, 1.2],
    ['sakura', -8.3, 2.1, 0.155, 0, 0.9, 1.35],
    ['fuji', 14.0, 2.0, 0.155, 0, 1.8, 1.2],
    ['kitsune', -19.86, 2.0, 1.3, PI / 2, 0.8, 1.2],
]
LAMPS = [[-2, 3.4, -4.4], [-15.5, 3.2, -4.6], [13.5, 3.2, -3.5], [0, 3.0, 1.3], [-16.5, 3.2, 6.0], [-10, 3.2, 6.0], [-3, 3.2, 6.0], [4.5, 3.4, 6.2], [11, 3.2, 6.0], [17, 3.2, 6.0], [-5, 3.4, -15], [12.7, 4.0, -15]]
PROBES = {'ouest': [-15.5, 1.3, -3.0], 'centre': [-2.0, 1.3, -4.0], 'est': [13.0, 1.3, -4.0], 'ext': [-5.0, 1.4, -11.0]}
SIZE = dict(x0=X0, x1=X1, z0=ZT, z1=ZS)
RBOX = {'bureau': [-20, -11, ZN, ZC, H1], 'salon': [-11, 7, ZN, ZC, HS], 'chambre': [7, 20, ZN, ZC, H1], 'couloir': [-20, 20, ZC, ZK, 3.6],
        'biblio': [-20, -13, ZK, ZS, H1], 'atelier': [-13, -7, ZK, ZS, H1], 'cuisine': [-7, 1, ZK, ZS, H1], 'the': [1, 8, ZK, ZS, H1],
        'jeu': [8, 14, ZK, ZS, H1], 'sdb': [14, 20, ZK, ZS, H1], 'terrasse': [X0, X1, ZT, ZN, 12]}
NOEL = [5.0, -1.4]
