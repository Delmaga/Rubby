import os, sys, math, random, time
_o = open('/home/claude/roof/offices.py').read()
exec(_o[:_o.index('# ---------------- building shell')])          # prelude + X materials + screens + lib/place
exec(_o[_o.index('# interior walls'):_o.index('glass_wall(14, 0, 14, 11)')])   # solid_wall / glass_wall
exec(_o[_o.index('def office_chair'):_o.index('# ---------------- YOUR OFFICE')])  # office_chair, monitor, desk3
import bmesh
from mathutils import Vector, Euler
CEIL = 4.2
SCR = '/home/claude/roof/scr'

def safe_place(*a, **k):
    try: return place(*a, **k)
    except Exception as e: print('place fail', a[0], e)

def img_mat(name, path, strength=2.0, emissive=True, rough=0.4):
    m = bpy.data.materials.new(name); m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']
    t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(path, check_existing=True)
    if emissive:
        l.new(t.outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = strength
        b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Roughness'].default_value = 0.1; b.inputs['Coat Weight'].default_value = 0.5
    else:
        l.new(t.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough
    return m

def holo_mat(name, path, strength=2.5, tint=(0.35, 0.8, 1.0)):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; n, l = nt.nodes, nt.links
    for x in list(n): n.remove(x)
    out = n.new('ShaderNodeOutputMaterial')
    t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(path, check_existing=True)
    em = n.new('ShaderNodeEmission'); em.inputs['Strength'].default_value = strength
    mix_c = n.new('ShaderNodeMix'); mix_c.data_type = 'RGBA'; mix_c.blend_type = 'MULTIPLY'; mix_c.inputs[0].default_value = 1
    l.new(t.outputs['Color'], mix_c.inputs[6]); mix_c.inputs[7].default_value = (*tint, 1)
    l.new(mix_c.outputs[2], em.inputs['Color'])
    tr = n.new('ShaderNodeBsdfTransparent')
    bw = n.new('ShaderNodeRGBToBW'); l.new(t.outputs['Color'], bw.inputs['Color'])
    mr = n.new('ShaderNodeMapRange'); mr.inputs['From Max'].default_value = 0.35
    l.new(bw.outputs['Val'], mr.inputs['Value'])
    mx = n.new('ShaderNodeMixShader')
    l.new(mr.outputs['Result'], mx.inputs['Fac']); l.new(tr.outputs[0], mx.inputs[1]); l.new(em.outputs[0], mx.inputs[2])
    l.new(mx.outputs[0], out.inputs['Surface'])
    return m

def plane(x, z, h, w, hh, mat_, yaw=0.0, pitch=math.pi / 2, name='plane'):
    """vertical plane centred at (x,z,h), facing -Y rotated by yaw (default faces plan +z / south)"""
    bpy.ops.mesh.primitive_plane_add(size=1)
    p = bpy.context.active_object; p.name = name; p.scale = (w, hh, 1)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    p.rotation_euler = (pitch, 0, yaw); p.location = P(x, z, h)
    return link(p, mat_)

def YAW(facing):  # facing direction in plan: 'S','N','E','W'
    return {'S': 0.0, 'N': math.pi, 'E': math.pi / 2, 'W': -math.pi / 2}[facing]

# ---------------- extra materials ----------------
E = dict(
    neonp=mat('neonp', (1, 0.3, 0.7), 0.5, emit=(1.0, 0.18, 0.6), estr=25),
    neonb=mat('neonb', (0.3, 0.8, 1), 0.5, emit=(0.2, 0.75, 1.0), estr=25),
    holo=mat('holoe', (0.3, 0.8, 1), 0.5, emit=(0.3, 0.8, 1.0), estr=7),
    felt=mat('felt', (0.03, 0.22, 0.12), 0.9),
    flame=mat('flame', (1, 0.5, 0.2), 0.5, emit=(1.0, 0.42, 0.12), estr=30),
    velvet=pbr('velvet', 'Fabric030', 3.0, tint=(0.35, 0.04, 0.06)),
    linen=pbr('linen', 'Fabric030', 3.0, tint=(0.92, 0.9, 0.86)),
    gloss_black=mat('gloss_black', (0.005, 0.005, 0.006), 0.05),
    white_lac=mat('white_lac', (0.85, 0.84, 0.82), 0.25),
    gold_mat=M['gold'],
    fishb=mat('fishb', (0.1, 0.4, 1.0), 0.3), fisho=mat('fisho', (1.0, 0.45, 0.05), 0.3), fishy=mat('fishy', (1.0, 0.85, 0.1), 0.3),
    weed=mat('weed', (0.08, 0.35, 0.12), 0.6, sss=0.3),
    redlac=mat('redlac', (0.6, 0.03, 0.04), 0.25),
    sauna=pbr('sauna', 'Wood051', 1.0, tint=(1.0, 0.8, 0.6)),
)
IM = {k: img_mat('im_' + k, f'{SCR}/{k}.png', s) for k, s in (('tv_ui', 2.0), ('manga', 2.0), ('arc1', 3.0), ('arc2', 3.0), ('arc3', 3.0), ('arc4', 3.0), ('racing', 2.5), ('landscape', 2.5))}
ART = {f'art{i}': img_mat(f'art{i}', f'{SCR}/art{i}.png', emissive=False) for i in range(1, 8)}
HOLO = {k: holo_mat('h_' + k, f'{SCR}/{k}.png') for k in ('holo_globe', 'holo1', 'holo2', 'holo3')}
STARS = img_mat('stars', f'{SCR}/stars.png', 3.0); STARS.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = 0; STARS.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.9

# ---------------- shell ----------------
def floor(x0, z0, x1, z1, m): box(x0, z0, x1, z1, -0.12, 0, m)
floor(0, 0, 13, 12, X['travert']); floor(13, 0, 36, 12, X['herring']); floor(36, 0, 46, 8, X['travert'])
floor(0, 12, 38, 14.5, X['mnoir'])
floor(0, 14.5, 11, 22, X['mnoir']); floor(0, 22, 11, 31, X['fabdark'])
floor(11, 14.5, 22, 31, X['oak']); floor(22, 14.5, 29, 31, X['travert']); floor(29, 14.5, 38, 31, E['velvet'])
floor(38, 8, 46, 24, X['oak']); floor(38, 24, 46, 31, X['mwhite'])
box(0, 0, 46, 31, CEIL, CEIL + 0.4, X['ceil'], name='ceiling')
box(0, 0, 46, 31, -4.5, -0.12, M['facade'])
# corridor gold inlays
for z in (12.15, 14.35): box(0, z - 0.01, 38, z + 0.01, 0, 0.002, M['gold'])

# facade glazing (all 4 sides) except hall door opening
def facade_side(x0, z0, x1, z1, gap=None):
    horiz = abs(x1 - x0) > abs(z1 - z0)
    segs = [(x0, x1) if horiz else (z0, z1)]
    if gap: segs = [(segs[0][0], gap[0]), (gap[1], segs[0][1])]
    for a, b in segs:
        if horiz: box(a, z0 - 0.03, b, z0 + 0.03, 0, CEIL, M['glass'])
        else: box(x0 - 0.03, a, x0 + 0.03, b, 0, CEIL, M['glass'])
        k = int((b - a) / 1.5) + 1
        for i in range(k + 1):
            t = a + (b - a) * i / k
            if horiz: box(t - 0.03, z0 - 0.06, t + 0.03, z0 + 0.06, 0, CEIL, M['frame'])
            else: box(x0 - 0.06, t - 0.03, x0 + 0.06, t + 0.03, 0, CEIL, M['frame'])
facade_side(0, 0, 46, 0); facade_side(0, 31, 46, 31, gap=(24.3, 26.7)); facade_side(0, 0, 0, 31); facade_side(46, 0, 46, 31)
# Solid facade (opaque) where rooms need privacy / dark: JARVIS + game (west), cinema (south) -> dark cladding inside
box(0.05, 14.5, 0.2, 31, 0, CEIL, X['plaster']); box(29, 30.8, 38, 30.95, 0, CEIL, X['plaster'])

# ---------------- interior walls (match plan) ----------------
solid_wall(13, 0, 13, 12, gaps=[(6.75, 5.5)])
solid_wall(0, 12, 13, 12, slats=-1, gaps=[(10, 1.2)])
solid_wall(13, 12, 36, 12, gaps=[(21.5, 2.2)])
solid_wall(36, 0, 36, 12, gaps=[(10.0, 1.4)])
solid_wall(36, 8, 46, 8, gaps=[(41.5, 1.2)])
solid_wall(0, 14.5, 38, 14.5, slats=1, gaps=[(6.5, 1.6), (12.2, 1.2), (25.5, 2.6), (33.0, 1.4)])
glass_wall(0, 22, 11, 22, gaps=[(10.0, 1.2)])
solid_wall(11, 14.5, 11, 31); solid_wall(22, 14.5, 22, 31, gaps=[(23.8, 1.4)])
solid_wall(29, 14.5, 29, 31, gaps=[(25.0, 1.4)])
solid_wall(38, 8, 38, 31, gaps=[(10.0, 1.2)])
glass_wall(38, 20, 46, 20, gaps=[(42, 1.2)])
solid_wall(38, 24, 46, 24, gaps=[(42, 1.0)])
solid_wall(22, 26, 24.6, 26); solid_wall(24.6, 26, 24.6, 28.2, gaps=[(27.1, 0.8)])
# stairs / elevator
box(42.0, 1.4, 44.6, 4.0, 0, CEIL, M['frame']); box(41.95, 1.9, 42.0, 3.5, 0.0, 2.4, X['brushed'])
box(36.5, 1.2, 40.5, 6.8, 0, 0.02, X['mnoir'])
for i in range(14):
    box(36.6, 1.3 + i * 0.4, 40.4, 1.3 + (i + 1) * 0.4, 0.0, 0.18 * (i + 1), M['darkwood'] if False else X['walnut'])
box(36.45, 1.2, 36.5, 6.8, 0, CEIL, M['glass'])

# ---------------- CUISINE ----------------
box(0.15, 0.8, 0.8, 11.2, 0, 0.9, X['walnut'], bevel=0.004)
box(0.12, 0.8, 0.82, 11.2, 0.9, 0.94, X['mor'])
box(0.15, 0.8, 0.45, 11.2, 0.94, 2.4, X['mwhite'])
box(0.15, 4.4, 0.8, 11.2, 2.4, 3.2, X['walnut'], bevel=0.004); box(0.8, 4.4, 0.82, 11.2, 2.38, 2.4, M['ledw'])
for i, z0 in enumerate((1.0, 2.0, 3.0, 4.0)):
    box(0.15, z0, 0.8, z0 + 0.95, 0, 3.2, X['brushed'] if i < 2 else E['gloss_black'], bevel=0.005)
    box(0.8, z0 + 0.78, 0.83, z0 + 0.82, 0.9, 1.9, M['gold'])
box(0.8, 3.15, 0.81, 3.85, 1.0, 1.55, M['ledw2'])   # oven glow
box(0.15, 5.2, 0.8, 6.6, 0.94, 2.4, E['gloss_black']); box(0.6, 5.6, 0.75, 6.2, 1.1, 1.5, X['brushed'])  # coffee station
safe_place('jug_01', 0.5, 6.0, 0.94, 90)
for zz in (7.3, 7.9, 8.5, 9.1):
    for hh in (1.25, 1.75): safe_place('potted_plant_04', 0.45, zz, hh, 0, 0.35)
box(0.15, 7.0, 0.3, 9.6, 1.0, 2.3, M['darkwood'])
box(1.0, 11.3, 12.6, 11.9, 0, 0.9, X['walnut'], bevel=0.004); box(0.98, 11.28, 12.62, 11.92, 0.9, 0.94, X['mor'])
box(6.0, 11.4, 7.6, 11.85, 0.94, 0.945, E['gloss_black'])
box(1.0, 11.55, 12.6, 11.92, 0.94, 2.4, X['mwhite'])
box(5.6, 11.2, 8.0, 11.9, 2.6, 3.4, X['brushed'], bevel=0.01)
# island
box(4.0, 4.6, 9.4, 6.4, 0, 0.88, X['walnut'], bevel=0.005)
box(3.9, 4.5, 9.5, 6.5, 0.88, 0.95, X['mwhite'], bevel=0.006)
box(4.6, 5.2, 5.4, 5.8, 0.9, 0.951, X['brushed'])
cyl_between(P(5.0, 4.9, 0.95), P(5.0, 4.9, 1.3), 0.015, M['chrome'], 10); cyl_between(P(5.0, 4.9, 1.3), P(5.0, 5.3, 1.3), 0.015, M['chrome'], 10)
box(7.0, 5.0, 8.6, 5.9, 0.95, 0.953, E['gloss_black'])
for x in (5.2, 6.4, 7.6, 8.8): safe_place('bar_chair_round_01', x, 7.0, 0, 180)
for x in (5.0, 6.7, 8.4): safe_place('modern_ceiling_lamp_01', x, 5.5, CEIL - 1.9, 0, 1.0)
safe_place('vintage_electric_kettle', 2.0, 11.6, 0.94, 0); safe_place('wooden_cutting_board', 4.0, 11.6, 0.94, 10)
safe_place('wooden_bowl_01', 6.0, 5.5, 0.95, 0); safe_place('food_pomegranate_01', 6.0, 5.5, 0.99, 0); safe_place('food_lime_01', 6.1, 5.45, 0.99, 0)
safe_place('wine_bottles_01', 9.0, 5.6, 0.95, 30); safe_place('croissant', 8.2, 6.0, 0.95, 0)
box(10.5, 0.4, 12.6, 3.0, 0, 3.0, X['walnut'], bevel=0.005)
box(9.8, 8.2, 12.2, 10.2, 0.72, 0.76, X['mnoir'], bevel=0.004); cyl(11.0, 9.2, 0, 0.72, 0.08, M['frame'])
for x in (9.6, 12.4): safe_place('dining_chair_02', x, 9.2, 0, 90 if x < 11 else -90)
safe_place('potted_plant_02', 12.3, 7.0, 0, 0)

# ---------------- SALLE À MANGER ----------------
box(15.2, 3.0, 16.6, 9.0, 0.72, 0.78, X['mnoir'], bevel=0.006)
for zz in (3.6, 8.4): box(15.5, zz - 0.1, 16.3, zz + 0.1, 0, 0.72, X['brushed'])
for zz in (3.6, 4.8, 6.0, 7.2, 8.4):
    safe_place('dining_chair_02', 14.55, zz, 0, 90); safe_place('dining_chair_02', 17.25, zz, 0, -90)
safe_place('dining_chair_02', 15.9, 2.35, 0, 0); safe_place('dining_chair_02', 15.9, 9.65, 0, 180)
for zz in (4.5, 7.5): safe_place('lantern_chandelier_01', 15.9, zz, CEIL - 1.6, 0, 1.0)
safe_place('brass_vase_02', 15.9, 6.0, 0.78, 0); safe_place('tea_set_01', 15.9, 4.6, 0.78, 0)
# aquarium wall
box(18.6, 3.0, 19.0, 9.0, 0, 0.6, X['mnoir']); box(18.6, 3.0, 19.0, 9.0, 2.6, CEIL, X['mnoir'])
box(18.62, 3.02, 18.98, 8.98, 0.6, 2.6, M['glass'])
box(18.65, 3.05, 18.95, 8.95, 0.6, 2.5, M['water'])
box(18.66, 3.06, 18.94, 8.94, 0.6, 0.7, M['gravel'])
box(18.66, 3.06, 18.94, 8.94, 2.55, 2.58, M['ledc'])
rnd = random.Random(4)
for i in range(26):
    fz = rnd.uniform(3.3, 8.7); fh = rnd.uniform(0.9, 2.3)
    sphere(P(18.8, fz, fh), 1, rnd.choice([E['fishb'], E['fisho'], E['fishy']]), 12, (0.02, rnd.uniform(0.05, 0.09), rnd.uniform(0.025, 0.04)))
for i in range(14):
    fz = rnd.uniform(3.2, 8.8)
    cyl_between(P(18.8, fz, 0.7), P(18.8 + rnd.uniform(-0.05, 0.05), fz + rnd.uniform(-0.1, 0.1), 0.7 + rnd.uniform(0.3, 1.1)), 0.012, E['weed'], 6, 0.004)
lp = bpy.data.lights.new('aq', 'AREA'); lp.energy = 60; lp.color = (0.5, 0.85, 1); lp.size = 0.3; lp.size_y = 5.8
o = bpy.data.objects.new('aq', lp); col.objects.link(o); o.location = P(18.8, 6.0, 2.5)

# ---------------- SALON ----------------
box(23.4, 3.0, 33.6, 10.6, 0.0, 0.015, X['carpet'])
def sofa_block(x0, z0, x1, z1, back_side):
    box(x0, z0, x1, z1, 0.0, 0.12, M['frame'])
    box(x0, z0, x1, z1, 0.12, 0.44, X['fabric'], bevel=0.05)
    bx = {'N': (x0, z0, x1, z0 + 0.25), 'S': (x0, z1 - 0.25, x1, z1), 'W': (x0, z0, x0 + 0.25, z1), 'E': (x1 - 0.25, z0, x1, z1)}[back_side]
    box(*bx, 0.44, 0.85, X['fabric'], bevel=0.06)
    # seat cushions
    horiz = abs(x1 - x0) > abs(z1 - z0)
    L_ = (x1 - x0) if horiz else (z1 - z0); n = max(1, int(L_ / 0.95))
    for i in range(n):
        if horiz:
            a = x0 + i * L_ / n; zz0, zz1 = (z0 + 0.25, z1) if back_side == 'N' else (z0, z1 - 0.25)
            box(a + 0.02, zz0 + 0.02, a + L_ / n - 0.02, zz1 - 0.02, 0.44, 0.58, X['fabric'], bevel=0.06)
            box(a + 0.1, zz0 - 0.0 if back_side == 'N' else zz1 - 0.18, a + L_ / n - 0.1, zz0 + 0.18 if back_side == 'N' else zz1, 0.58, 0.95, X['fabric'] if i % 2 else E['velvet'], bevel=0.07)
        else:
            a = z0 + i * L_ / n; xx0, xx1 = (x0 + 0.25, x1) if back_side == 'W' else (x0, x1 - 0.25)
            box(xx0 + 0.02, a + 0.02, xx1 - 0.02, a + L_ / n - 0.02, 0.44, 0.58, X['fabric'], bevel=0.06)
            box(xx0 if back_side == 'W' else xx1 - 0.18, a + 0.1, xx0 + 0.18 if back_side == 'W' else xx1, a + L_ / n - 0.1, 0.58, 0.95, X['fabric'] if i % 2 else E['velvet'], bevel=0.07)
sofa_block(24.2, 3.4, 25.2, 10.0, 'W'); sofa_block(25.2, 3.4, 32.8, 4.4, 'N'); sofa_block(31.8, 4.4, 32.8, 8.0, 'E')
box(26.6, 5.6, 30.4, 7.8, 0.0, 0.38, X['mnoir'], bevel=0.01); box(26.55, 5.55, 30.45, 7.85, 0.36, 0.4, M['gold'])
safe_place('chess_set', 27.5, 6.6, 0.4, 20); safe_place('ceramic_vase_03', 29.6, 6.4, 0.4, 0); safe_place('postcard_set_01', 28.8, 7.2, 0.4, 0)
for (x, z) in ((26.0, 9.2), (30.0, 9.2)): safe_place('Ottoman_01', x, z, 0, 0)
safe_place('mid_century_lounge_chair', 33.6, 9.4, 0, -140)
# TV wall: walnut slat panel + 110" TV + console
for i in range(int(10.0 / 0.09)):
    t = 23.4 + 0.045 + i * 0.09; box(t - 0.03, 11.78, t + 0.03, 11.88, 0, CEIL, M['darkwood'])
box(23.6, 11.3, 33.0, 11.78, 0.2, 0.6, X['walnut'], bevel=0.005); box(23.6, 11.75, 33.0, 11.78, 0.15, 0.2, M['ledw'])
plane(28.25, 11.74, 1.75, 2.44, 1.37, IM['tv_ui'], yaw=YAW('N'))
box(26.98, 11.75, 29.52, 11.77, 1.02, 2.48, E['gloss_black'])
safe_place('gaming_console', 31.0, 11.5, 0.6, 180)
# fireplace on east wall
box(35.0, 2.6, 35.9, 8.4, 0, CEIL, X['mnoir'])
box(34.98, 3.0, 35.0, 8.0, 0.4, 0.95, E['gloss_black'])
for i in range(24):
    zz = 3.1 + i * 0.2
    bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.09, depth=random.uniform(0.25, 0.45), location=P(35.2, zz, 0.62))
    link(bpy.context.active_object, E['flame'])
box(35.1, 3.05, 35.5, 7.95, 0.4, 0.45, M['basalt'])
lp = bpy.data.lights.new('fire', 'AREA'); lp.energy = 220; lp.color = (1, 0.45, 0.15); lp.size = 0.5; lp.size_y = 5
o = bpy.data.objects.new('fire', lp); col.objects.link(o); o.location = P(34.8, 5.5, 0.8); o.rotation_euler = (0, -math.pi / 2, 0)
safe_place('mantel_clock_01', 35.4, 4.0, 1.2, -90); safe_place('brass_vase_01', 35.4, 7.0, 1.2, -90)
# bar
box(19.5, 0.5, 23.0, 1.3, 0, 1.05, X['mnoir'], bevel=0.006); box(19.45, 0.45, 23.05, 1.35, 1.05, 1.1, M['gold'])
box(19.55, 1.3, 22.95, 1.32, 0.1, 0.14, M['ledw'])
for x in (20.1, 21.2, 22.3): safe_place('bar_chair_round_01', x, 1.9, 0, 180)
safe_place('brass_goblets', 20.6, 0.9, 1.1, 0); safe_place('wine_bottles_01', 22.2, 0.9, 1.1, 0)
# piano (upright, glossy)
box(13.4, 10.6, 14.6, 11.8, 0, 1.3, E['gloss_black'], bevel=0.01); box(13.35, 10.55, 14.65, 10.9, 0.7, 0.75, E['white_lac'])
# arc lamp
cyl(24.0, 2.6, 0, 0.05, 0.25, X['mnoir'], 24)
pts = [P(24.0 + 1.6 * math.sin(t / 10 * math.pi / 2), 2.6 + 1.4 * math.sin(t / 10 * math.pi / 2), 0.05 + 2.3 * math.sin(t / 10 * math.pi) + (0.0 if t < 5 else 0)) for t in range(11)]
for a_, b_ in zip(pts, pts[1:]): cyl_between(a_, b_, 0.015, M['chrome'], 8)
sphere(pts[-1] + Vector((0, 0, -0.15)), 0.22, M['paper'], 20, (1, 1, 0.6))
for (x, z) in ((34.8, 0.9), (19.6, 11.2), (23.2, 10.9)): safe_place('potted_plant_01', x, z, 0, 0, 1.3)
safe_place('marble_bust_01', 33.4, 1.2, 0.0, 200, 1.0)
box(32.9, 0.7, 33.9, 1.7, 0, 0.9, X['mwhite'], bevel=0.005)
safe_place('throw_pillows_01', 24.7, 5.5, 0.55, 90)

# ---------------- COULOIR : galerie ----------------
for i, x in enumerate((3, 8, 15, 20, 30, 35)):
    box(x - 0.85, 12.08, x + 0.85, 12.12, 1.2, 2.6, M['gold'])
    plane(x, 12.13, 1.9, 1.5, 1.2, ART[f'art{i % 7 + 1}'], yaw=YAW('S'))
    L_ = bpy.data.lights.new('sp', 'SPOT'); L_.energy = 60; L_.spot_size = math.radians(50); L_.color = (1, 0.85, 0.65); L_.shadow_soft_size = 0.05
    o = bpy.data.objects.new('sp', L_); col.objects.link(o); o.location = P(x, 13.0, CEIL - 0.05)
    o.rotation_euler = (P(x, 12.1, 1.9) - o.location).to_track_quat('-Z', 'Y').to_euler()
box(26.5, 13.8, 28.5, 14.3, 0, 0.45, X['walnut'], bevel=0.01)
for x in (24.0, 31.0): safe_place('potted_plant_02', x, 13.6, 0, 0)

# ---------------- JARVIS ----------------
box(0.2, 14.6, 10.9, 21.9, CEIL - 0.02, CEIL - 0.01, M['bluewall'])
bpy.ops.mesh.primitive_torus_add(major_radius=2.1, minor_radius=0.02, major_segments=96, location=P(5.6, 18.2, 0.01)); link(bpy.context.active_object, E['holo'])
bpy.ops.mesh.primitive_torus_add(major_radius=2.1, minor_radius=0.02, major_segments=96, location=P(5.6, 18.2, CEIL - 0.05)); link(bpy.context.active_object, E['holo'])
cyl(5.6, 18.2, 0, 0.9, 0.9, X['mnoir'], 64); cyl(5.6, 18.2, 0.9, 0.95, 1.15, E['gloss_black'], 64)
bpy.ops.mesh.primitive_torus_add(major_radius=1.12, minor_radius=0.015, major_segments=96, location=P(5.6, 18.2, 0.95)); link(bpy.context.active_object, E['holo'])
cyl(5.6, 18.2, 0.95, 0.96, 0.6, E['holo'], 64)
# globe hologram
bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=0.55, location=P(5.6, 18.2, 1.75))
g = bpy.context.active_object; wm = g.modifiers.new('w', 'WIREFRAME'); wm.thickness = 0.006; link(g, E['holo'])
for k in range(3):
    bpy.ops.mesh.primitive_torus_add(major_radius=0.75 + k * 0.12, minor_radius=0.005, major_segments=96, location=P(5.6, 18.2, 1.75), rotation=(0.4 + k * 0.5, k * 0.7, 0))
    link(bpy.context.active_object, E['holo'])
for i in range(20):
    a = random.uniform(0, 6.28); e = random.uniform(-1.2, 1.2)
    sphere(P(5.6, 18.2, 1.75) + Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e))) * 0.56, 0.012, mat('dot', (1, .7, .3), .5, emit=(1, .6, .2), estr=30), 8)
# floating panels
for k, (ang, key) in enumerate(((150, 'holo1'), (200, 'holo2'), (250, 'holo3'))):
    a = math.radians(ang); r = 3.1
    px, pz = 5.6 + math.cos(a) * r, 18.2 - math.sin(a) * r
    yaw = math.atan2(-(5.6 - px), (18.2 - pz) * -1) if False else 0
    p = plane(px, pz, 1.7, 1.6, 1.0, HOLO[key])
    d = Vector((5.6 - px, -(18.2 - pz), 0)).normalized()   # direction to centre in Blender XY
    p.rotation_euler = (math.pi / 2, 0, math.atan2(d.x, -d.y) + math.pi)
for k, (ang) in enumerate((95, 300)):
    a = math.radians(ang); px, pz = 5.6 + math.cos(a) * 2.6, 18.2 - math.sin(a) * 2.6
    p = plane(px, pz, 1.4, 1.1, 1.1, HOLO['holo_globe'])
    d = Vector((5.6 - px, -(18.2 - pz), 0)).normalized(); p.rotation_euler = (math.pi / 2, 0, math.atan2(d.x, -d.y) + math.pi)
# west wall of screens (3x2)
for i in range(3):
    for j in range(2):
        z = 15.6 + i * 2.1; h = 1.1 + j * 1.25
        plane(0.42, z, h + 0.55, 1.9, 1.07, SCREENS[['map', 'dash1', 'code1', 'dash3', 'map', 'dash2'][i * 2 + j]], yaw=YAW('E'))
        box(0.36, z - 1.0, 0.4, z + 1.0, h - 0.02, h + 1.12, M['frame'])
office_chair(1.9, 18.2, -math.pi / 2)
# IA column
cyl(10.15, 15.8, 0, CEIL, 0.45, M['glass'], 48); cyl(10.15, 15.8, 0.2, CEIL - 0.2, 0.12, E['holo'], 24)
for k in range(12): bpy.ops.mesh.primitive_torus_add(major_radius=0.3, minor_radius=0.008, location=P(10.15, 15.8, 0.3 + k * 0.32)); link(bpy.context.active_object, E['holo'])
# drone showcase
box(9.4, 19.6, 10.8, 21.6, 0, 0.9, X['mnoir'], bevel=0.01); box(9.4, 19.6, 10.8, 21.6, 0.9, 2.0, M['glass'])
box(9.8, 20.3, 10.4, 20.9, 1.15, 1.22, M['frame'], bevel=0.01)
for (dx, dz) in ((-0.35, -0.35), (0.35, -0.35), (-0.35, 0.35), (0.35, 0.35)):
    bpy.ops.mesh.primitive_torus_add(major_radius=0.14, minor_radius=0.01, location=P(10.1 + dx, 20.6 + dz, 1.22)); link(bpy.context.active_object, M['frame'])
    cyl_between(P(10.1, 20.6, 1.2), P(10.1 + dx, 20.6 + dz, 1.22), 0.012, M['frame'], 6)
box(9.45, 19.65, 10.75, 21.55, 1.96, 1.98, M['ledc'])
# scanner arch at door
box(5.6, 21.75, 5.7, 21.85, 0, 2.4, E['holo']); box(7.3, 21.75, 7.4, 21.85, 0, 2.4, E['holo']); box(5.6, 21.75, 7.4, 21.85, 2.35, 2.45, E['holo'])
for (x, z) in ((3.2, 16.0), (8.0, 16.0), (3.2, 20.4), (8.0, 20.4)): cyl(x, z, CEIL - 0.12, CEIL, 0.08, E['holo'], 16)

for (a0, b0, a1, b1) in ((0.2, 14.6, 10.9, 14.7), (10.8, 14.6, 10.9, 21.9), (0.2, 14.6, 0.3, 21.9)):
    box(a0, b0, a1, b1, 0, CEIL, M['bluewall'])
for k in range(8):
    box(0.3 + k * 1.33, 14.7, 0.33 + k * 1.33, 14.72, 0.2, CEIL - 0.2, E['holo'])

# ---------------- SALLE DE JEUX ----------------
for z in (22.25, 30.85):
    box(0.2, z - 0.02, 10.9, z + 0.02, 0.02, 0.06, E['neonp']); box(0.2, z - 0.02, 10.9, z + 0.02, CEIL - 0.06, CEIL - 0.02, E['neonb'])
box(10.8, 22.2, 10.85, 31, 0.02, 0.06, E['neonb'])
def arcade_cab(x, z, key, yaw_facing='E'):
    box(x - 0.4, z - 0.38, x + 0.4, z + 0.38, 0, 1.85, E['gloss_black'], bevel=0.01)
    box(x - 0.41, z - 0.39, x + 0.41, z + 0.39, 1.85, 1.9, E['neonp'])
    box(x + 0.4, z - 0.3, x + 0.42, z + 0.3, 1.62, 1.82, E['neonb'])
    plane(x + 0.41, z, 1.3, 0.5, 0.62, IM[key], yaw=YAW('E'))
    box(x + 0.4, z - 0.36, x + 0.7, z + 0.36, 0.9, 0.98, E['gloss_black'], bevel=0.01)
    for k in range(4): sphere(P(x + 0.6, z - 0.2 + k * 0.13, 0.99), 0.022, [E['neonp'], E['neonb'], E['fishy'], E['redlac']][k], 10)
    cyl_between(P(x + 0.5, z + 0.22, 0.98), P(x + 0.5, z + 0.22, 1.06), 0.008, M['frame'], 6); sphere(P(x + 0.5, z + 0.22, 1.07), 0.022, E['redlac'], 10)
for i, key in enumerate(('arc1', 'arc2', 'arc3', 'arc4')): arcade_cab(0.7, 23.0 + i * 0.95, key)
for i in range(2):   # pinballs
    x = 1.85 + i * 0.95
    b_ = box(x - 0.33, 22.4, x + 0.33, 23.7, 0.75, 0.95, E['gloss_black'], bevel=0.01)
    box(x - 0.3, 22.43, x + 0.3, 23.65, 0.95, 0.96, M['glass'])
    box(x - 0.35, 22.35, x + 0.35, 22.5, 0.95, 1.8, E['gloss_black']); plane(x, 22.51, 1.45, 0.6, 0.5, IM['arc%d' % (i + 2)], yaw=YAW('S'))
    for (dx, dz) in ((-0.28, 23.6), (0.28, 23.6), (-0.28, 22.5), (0.28, 22.5)): cyl_between(P(x + dx, dz, 0), P(x + dx, dz, 0.75), 0.02, M['chrome'], 8)
# billiard
box(4.4, 24.4, 7.2, 25.8, 0.62, 0.78, X['walnut'], bevel=0.02); box(4.5, 24.5, 7.1, 25.7, 0.78, 0.8, E['felt'])
for (x, z) in ((4.5, 24.5), (7.1, 24.5), (4.5, 25.7), (7.1, 25.7)): cyl(x, z, 0, 0.62, 0.09, X['walnut'], 16)
rnd = random.Random(8)
for i in range(16): sphere(P(rnd.uniform(4.7, 6.9), rnd.uniform(24.7, 25.5), 0.828), 0.028, rnd.choice([E['redlac'], E['fishy'], E['fishb'], E['white_lac'], E['gloss_black'], E['fisho']]), 16)
cyl_between(P(5.0, 24.8, 0.83), P(6.2, 25.6, 0.86), 0.008, X['walnut'], 8)
for x in (5.1, 6.5): safe_place('modern_ceiling_lamp_01', x, 25.1, CEIL - 1.5, 0)
# air hockey
box(8.4, 22.6, 10.6, 23.8, 0, 0.8, E['gloss_black'], bevel=0.01); box(8.45, 22.65, 10.55, 23.75, 0.8, 0.81, E['white_lac'])
box(8.4, 22.6, 10.6, 23.8, 0.81, 0.86, E['neonb'])
# racing simulator
box(8.3, 25.1, 10.6, 26.5, 0, 0.12, M['frame'])
office_chair(9.6, 26.0, math.pi)
bpy.ops.mesh.primitive_torus_add(major_radius=0.17, minor_radius=0.02, location=P(9.6, 25.45, 0.95), rotation=(1.2, 0, 0)); link(bpy.context.active_object, M['frame'])
for k, ang in enumerate((-0.6, 0, 0.6)):
    plane(9.6 + math.sin(ang) * 0.75, 25.0 - math.cos(ang) * 0.1, 1.25, 0.7, 0.4, IM['racing'], yaw=YAW('S') + ang * -1)
# console corner
plane(1.08, 28.8, 1.6, 2.2, 1.24, IM['landscape'], yaw=YAW('E'))
safe_place('sofa_02', 4.5, 30.2, 0, 180); safe_place('gamepad', 4.4, 28.7, 0.42, 30)
box(3.4, 28.4, 5.6, 29.0, 0, 0.4, X['mnoir'], bevel=0.01)
desk3(9.3, 29.7, X['mnoir'], 3, ['racing', 'code3', 'dash2'], w=2.2, d=0.8, facing_deg=0, lamp=False, deco=False) if False else None
box(8.2, 29.3, 10.4, 30.1, 0.72, 0.76, E['gloss_black']); box(8.22, 29.32, 10.38, 30.08, 0.715, 0.72, E['neonp'])
for k in range(3): monitor(8.65 + k * 0.65, 29.55, 0.86, (1 - k) * 0.3 + math.pi, 0.6, [IM['racing'], SCREENS['code3'], SCREENS['dash2']][k]) if False else monitor(8.65 + k * 0.65, 30.0, 0.86, (k - 1) * 0.3, 0.6, [IM['racing'], SCREENS['code3'], SCREENS['dash2']][k])
office_chair(9.3, 28.9, math.pi)
# neon fridge + VR platform
box(0.3, 30.2, 1.6, 30.8, 0, 1.8, M['glass']); box(0.32, 30.22, 1.58, 30.78, 0.02, 0.05, E['neonb'])
for i in range(8): cyl(0.5 + (i % 4) * 0.3, 30.5, 0.3 + (i // 4) * 0.6, 0.55 + (i // 4) * 0.6, 0.035, [E['redlac'], E['fishb'], E['fishy']][i % 3], 12)
cyl(7.4, 27.8, 0, 0.05, 0.75, E['gloss_black'], 48)
bpy.ops.mesh.primitive_torus_add(major_radius=0.75, minor_radius=0.015, location=P(7.4, 27.8, 0.05)); link(bpy.context.active_object, E['neonp'])

# ---------------- BIBLIOTHÈQUE ----------------
BOOKMATS = [mat(f'bk{i}', c, 0.55) for i, c in enumerate(((0.35, 0.05, 0.05), (0.05, 0.12, 0.25), (0.08, 0.2, 0.1), (0.6, 0.45, 0.2), (0.85, 0.8, 0.7), (0.1, 0.1, 0.1), (0.45, 0.25, 0.1), (0.7, 0.2, 0.3), (0.2, 0.4, 0.6)))]
def shelf_unit(x0, x1, zc, h=2.6, double=True, depth=0.4):
    box(x0, zc - depth / 2, x1, zc + depth / 2, 0, 0.1, M['darkwood'])
    box(x0, zc - 0.01, x1, zc + 0.01, 0.1, h, X['walnut'])
    n = int((x1 - x0) / 0.9)
    for i in range(n + 1):
        xx = x0 + i * (x1 - x0) / n; box(xx - 0.02, zc - depth / 2, xx + 0.02, zc + depth / 2, 0, h, X['walnut'])
    levels = [0.1 + k * 0.5 for k in range(6)]
    for lv in levels[1:]: box(x0, zc - depth / 2, x1, zc + depth / 2, lv - 0.025, lv, X['walnut'])
    box(x0, zc - depth / 2, x1, zc + depth / 2, h, h + 0.04, X['walnut'])
    # books via bmesh, one mesh per material
    bms = [bmesh.new() for _ in BOOKMATS]
    rnd_ = random.Random(int(zc * 100 + x0 * 10))
    sides = (-1, 1) if double else (1,)
    for sd in sides:
        for lv in levels[:-1]:
            xx = x0 + 0.04
            while xx < x1 - 0.06:
                w = rnd_.uniform(0.025, 0.06); hb = rnd_.uniform(0.25, 0.42); d = rnd_.uniform(0.16, 0.19)
                if rnd_.random() < 0.06: xx += rnd_.uniform(0.08, 0.2); continue
                k = rnd_.randrange(len(BOOKMATS)); bm = bms[k]
                z0 = zc + (0.015 if sd > 0 else -0.015 - d); z1 = z0 + d
                lean = 0
                c0 = P(xx, z0, lv); c1 = P(xx + w, z1, lv + hb)
                vs = [bm.verts.new((a, b_, c)) for a in (c0.x, c1.x) for b_ in (c0.y, c1.y) for c in (c0.z, c1.z)]
                for f in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)):
                    bm.faces.new([vs[i] for i in f])
                xx += w + 0.002
    for k, bm in enumerate(bms):
        me = bpy.data.meshes.new('books'); bm.to_mesh(me); bm.free()
        ob = bpy.data.objects.new('books', me); col.objects.link(ob); link(ob, BOOKMATS[k])
    box(x0, zc - depth / 2 - 0.01, x1, zc - depth / 2, h - 0.05, h, M['ledw'])
for i in range(8):
    zc = 16.0 + i * 1.4
    shelf_unit(11.9, 15.8, zc); shelf_unit(17.2, 21.1, zc)
shelf_unit(11.5, 21.5, 14.85, h=3.4, double=False)
# reading corner
plane(14.0, 27.35, 1.5, 3.0, 1.69, IM['manga'], yaw=YAW('S'))
box(12.4, 27.2, 15.6, 27.32, 0.55, 2.45, M['frame'])
box(13.0, 28.3, 15.0, 29.5, 0.72, 0.76, X['walnut'], bevel=0.005); cyl(14.0, 28.9, 0, 0.72, 0.1, M['frame'])
safe_place('desk_lamp_arm_01', 14.6, 28.6, 0.76, 200)
for (x, yaw) in ((12.4, 90), (15.6, -90)): safe_place('modern_arm_chair_01', x, 28.9, 0, yaw)
safe_place('sofa_03', 18.7, 30.1, 0, 180)
for x in (17.6, 19.6): safe_place('mid_century_lounge_chair', x, 28.2, 0, 0)
safe_place('side_table_tall_01', 18.6, 28.6, 0, 0)
safe_place('potted_plant_01', 21.1, 27.0, 0, 0, 1.2)
safe_place('standing_picture_frame_01', 13.4, 28.7, 0.76, 0)

# ---------------- HALL ----------------
box(24.3, 30.9, 26.7, 31.05, 0, 3.6, X['walnut'], bevel=0.01)          # pivot entrance door
box(25.9, 30.85, 26.0, 30.9, 0.9, 1.9, M['gold'])
box(24.3, 30.9, 26.7, 31.05, 3.6, CEIL, M['frame'])
box(22.15, 16.0, 22.5, 22.0, 0, CEIL, M['basalt'])                        # water wall
FY = M['fall'].copy(); FY.name = 'fall_y'
for nd in FY.node_tree.nodes:
    if nd.type == 'MAPPING': nd.inputs['Scale'].default_value = (1, 40, 0.6)
box(22.5, 16.05, 22.55, 21.95, 0.3, CEIL - 0.1, FY)
box(22.5, 16.0, 23.1, 22.0, 0, 0.3, M['stone']); box(22.55, 16.05, 23.05, 21.95, 0.22, 0.25, M['water'])
box(22.5, 16.0, 22.56, 22.0, CEIL - 0.1, CEIL - 0.06, M['ledw'])
cyl(25.5, 21.5, 0, 0.9, 0.45, X['mwhite'], 48)
bpy.ops.mesh.primitive_torus_add(major_radius=0.55, minor_radius=0.12, major_segments=64, location=P(25.5, 21.5, 1.6), rotation=(1.2, 0.3, 0)); link(bpy.context.active_object, M['gold'])
sphere(P(25.5, 21.5, 1.6), 0.28, M['basalt'], 32)
L_ = bpy.data.lights.new('sc', 'SPOT'); L_.energy = 120; L_.spot_size = math.radians(30); L_.color = (1, 0.85, 0.65)
o = bpy.data.objects.new('sc', L_); col.objects.link(o); o.location = P(25.5, 21.5, CEIL - 0.05)
box(23.0, 28.6, 28.0, 29.4, 0.0, 0.85, X['mnoir'], bevel=0.008); box(22.98, 28.58, 28.02, 29.42, 0.85, 0.89, M['gold'])
bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=0.75, depth=0.03, location=P(25.5, 29.38, 1.85), rotation=(math.pi / 2, 0, 0)); link(bpy.context.active_object, M['mirror'] if 'mirror' in M else M['chrome'])
bpy.ops.mesh.primitive_torus_add(major_radius=0.76, minor_radius=0.02, location=P(25.5, 29.37, 1.85), rotation=(math.pi / 2, 0, 0)); link(bpy.context.active_object, M['gold'])
safe_place('ceramic_vase_01', 23.8, 29.0, 0.89, 0); safe_place('lambis_shell', 27.2, 29.0, 0.89, 30)
box(26.4, 25.0, 28.0, 25.5, 0, 0.45, X['walnut'], bevel=0.01)
box(28.2, 22.0, 28.85, 27.0, 0, 3.0, X['walnut'], bevel=0.005)
for x in (22.8, 28.3): safe_place('potted_plant_02', x, 30.2, 0, 0, 1.2)
safe_place('chinese_chandelier', 25.5, 18.0, CEIL - 1.2, 0, 1.0)

# ---------------- CINÉMA ----------------
box(29.1, 14.6, 37.9, 30.9, CEIL - 0.03, CEIL - 0.02, STARS)
plane(33.5, 15.12, 2.0, 4.0, 2.25, IM['landscape'], yaw=YAW('S'))
box(31.3, 15.0, 35.7, 15.1, 0.8, 3.2, M['frame'])
for i in range(int(14.5 / 0.5)):
    zz = 15.5 + i * 0.5
    box(29.1, zz, 29.18, zz + 0.45, 0.3, 3.4, X['fabdark'], bevel=0.01); box(37.82, zz, 37.9, zz + 0.45, 0.3, 3.4, X['fabdark'], bevel=0.01)
for r, zz in enumerate((19.3, 21.5, 24.0)):
    box(30.3, zz - 0.1, 36.8, zz + 1.1, 0, 0.15 + r * 0.2, M['darkwood'])
    for k in range(5):
        x = 30.9 + k * 1.25; h0 = 0.15 + r * 0.2
        box(x - 0.5, zz, x + 0.5, zz + 0.9, h0, h0 + 0.45, E['velvet'], bevel=0.06)
        box(x - 0.5, zz + 0.7, x + 0.5, zz + 0.95, h0 + 0.45, h0 + 1.05, E['velvet'], bevel=0.07)
        for sx in (-0.55, 0.55): box(x + sx - 0.06, zz + 0.05, x + sx + 0.06, zz + 0.9, h0, h0 + 0.62, E['velvet'], bevel=0.04)
    box(30.3, zz - 0.12, 36.8, zz - 0.1, 0.02, 0.05, M['ledw'])
box(30.2, 28.0, 36.8, 30.6, 0, 0.5, E['velvet'], bevel=0.08); box(30.2, 30.2, 36.8, 30.6, 0.5, 1.0, E['velvet'], bevel=0.08)
box(36.6, 20.0, 37.6, 21.2, 0, 0.9, E['redlac'], bevel=0.01); box(36.65, 20.05, 37.55, 21.15, 0.9, 1.6, M['glass'])
box(36.6, 17.0, 37.6, 19.0, 0, 1.0, E['gloss_black'], bevel=0.01)

for zz in (19.25, 21.45, 23.95):
    for x in (30.4, 36.7): sphere(P(x, zz, 0.05), 0.04, M['ledw'], 8)

# ---------------- CHAMBRE ----------------
plane(42.0, 8.12, 1.9, 2.4, 1.6, ART['art5'], yaw=YAW('S')); box(40.75, 8.08, 43.25, 8.11, 1.05, 2.75, M['gold'])
for zz in (11.6, 14.6): safe_place('modern_ceiling_lamp_01', 39.0, zz, CEIL - 1.6, 0, 0.8)
for i in range(int(4.0 / 0.09)):
    t = 11.0 + i * 0.09; box(38.08, t, 38.2, t + 0.06, 0, 2.2, M['darkwood'])
box(38.2, 11.0, 38.25, 15.0, 2.18, 2.22, M['ledw'])
box(38.3, 11.8, 40.6, 14.4, 0, 0.32, X['walnut'], bevel=0.01)
box(38.35, 11.85, 40.55, 14.35, 0.32, 0.58, E['linen'], bevel=0.06)
box(39.2, 11.8, 40.65, 14.4, 0.56, 0.64, E['velvet'], bevel=0.05)
for zz in (12.4, 13.8):
    sphere(P(38.65, zz, 0.72), 0.28, E['linen'], 20, (0.6, 1.6, 0.5))
for zz in (12.0, 13.1, 14.2): sphere(P(38.95, zz, 0.7), 0.18, E['velvet'] if zz == 13.1 else E['linen'], 16, (0.5, 1.4, 1))
for zz in (11.3, 14.9):
    box(38.3, zz - 0.3, 38.9, zz + 0.3, 0, 0.5, X['mnoir'], bevel=0.01)
    safe_place('ceramic_vase_04', 38.6, zz + 0.12, 0.5, 0, 0.8)
    cyl_between(P(38.3, zz, 1.4), P(38.55, zz, 1.4), 0.01, M['gold'], 6); sphere(P(38.6, zz, 1.38), 0.07, M['paper'], 16)
box(40.9, 11.5, 44.5, 14.8, 0, 0.015, X['carpet'])
box(41.6, 12.6, 42.4, 13.6, 0, 0.45, E['velvet'], bevel=0.05)
for (x, z) in ((44.6, 17.6), (44.6, 18.8)): safe_place('modern_arm_chair_01', x, z, 0, -90)
plane(38.27, 18.4, 1.5, 2.0, 1.12, IM['landscape'], yaw=YAW('E'))
box(42.8, 15.8, 45.6, 16.3, 0, 1.2, X['mnoir']); box(42.95, 15.75, 45.45, 15.8, 0.3, 0.75, E['gloss_black'])
for i in range(12):
    bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.07, depth=random.uniform(0.18, 0.32), location=P(43.1 + i * 0.2, 15.95, 0.45)); link(bpy.context.active_object, E['flame'])
lp = bpy.data.lights.new('f2', 'AREA'); lp.energy = 90; lp.color = (1, 0.45, 0.15); lp.size = 2.5; lp.size_y = 0.3
o = bpy.data.objects.new('f2', lp); col.objects.link(o); o.location = P(44.2, 15.6, 0.55); o.rotation_euler = (-math.pi / 2, 0, 0)
box(44.2, 9.0, 45.6, 10.4, 0.0, 0.75, X['mnoir'], bevel=0.01); safe_place('potted_plant_02', 45.3, 8.9, 0, 0)
safe_place('alarm_clock_01', 38.6, 14.75, 0.5, 90)
# dressing + bathroom (light detail)
for x0 in (38.4, 45.0): box(x0, 20.3, x0 + 0.6, 23.7, 0, CEIL - 0.3, X['walnut'], bevel=0.005)
box(41.0, 21.4, 42.4, 22.6, 0, 0.9, X['mnoir'], bevel=0.01); box(41.0, 21.4, 42.4, 22.6, 0.9, 0.92, M['glass'])
bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=1, depth=0.6, location=P(43.6, 29.0, 0.3)); t = bpy.context.active_object; t.scale = (0.9, 0.45, 1); link(t, E['white_lac'])
box(38.4, 24.4, 41.0, 26.6, 0, 2.3, M['glass']); box(38.45, 24.45, 40.95, 26.55, 0, 0.02, M['basalt'])
box(38.3, 28.0, 38.9, 30.6, 0.0, 0.85, X['mnoir'], bevel=0.01); box(38.2, 27.9, 38.95, 30.7, 0.85, 0.9, X['mwhite'])
box(43.8, 24.4, 45.8, 26.6, 0, 2.4, E['sauna'], bevel=0.01)

# ---------------- outside ----------------
bpy.ops.mesh.primitive_plane_add(size=300, location=(0, 0, -0.25)); link(bpy.context.active_object, mat('lawn', (0.01, 0.02, 0.012), 0.9))
rc = random.Random(42)
for i in range(260):
    a = rc.uniform(0, 2 * math.pi); r = rc.uniform(160, 700)
    w = rc.uniform(16, 45); d = rc.uniform(16, 45); h = rc.uniform(15, 70) + (rc.uniform(40, 170) if rc.random() < 0.3 else 0)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(math.cos(a) * r, math.sin(a) * r, -4.5 + h / 2))
    o = bpy.context.active_object; o.scale = (w, d, h); o.rotation_euler = (0, 0, rc.uniform(0, 1.5)); link(o, M['city'])
for i in range(40):   # garden bollard lights
    a = i / 40 * 2 * math.pi; x, y = math.cos(a) * 38, math.sin(a) * 30
    cyl_between((x, y, -0.25), (x, y, 0.5), 0.05, M['ledw'], 8)

# ---------------- lighting ----------------
world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True
wn = world.node_tree.nodes; wn['Background'].inputs['Color'].default_value = (0.006, 0.009, 0.02, 1)
def area(x, z, h, sx, sz, e, c=(1, 0.78, 0.55)):
    L_ = bpy.data.lights.new('A', 'AREA'); L_.shape = 'RECTANGLE'; L_.size = sx; L_.size_y = sz; L_.energy = e; L_.color = c
    o = bpy.data.objects.new('A', L_); col.objects.link(o); o.location = P(x, z, h); o.visible_camera = False
# cove strips (visible) + area lights
def cove(x0, z0, x1, z1):
    box(x0, z0, x1, z1, CEIL - 0.006, CEIL, M['cove'])
for (x0, z0, x1, z1, e) in ((0.5, 0.5, 12.5, 11.5, 500), (13.5, 0.5, 35.5, 11.5, 1100), (0.5, 12.2, 37.5, 14.3, 250),
                            (11.5, 15, 21.5, 30.5, 500), (22.5, 15, 28.5, 30.5, 280), (38.5, 8.5, 45.5, 19.5, 320),
                            (38.5, 20.2, 45.5, 23.8, 120), (38.5, 24.2, 45.5, 30.5, 220), (36.5, 0.5, 45.5, 7.5, 250)):
    area((x0 + x1) / 2, (z0 + z1) / 2, CEIL - 0.05, x1 - x0, z1 - z0, e)
    for (a0, b0, a1, b1) in ((x0, z0, x1, z0 + 0.06), (x0, z1 - 0.06, x1, z1), (x0, z0, x0 + 0.06, z1), (x1 - 0.06, z0, x1, z1)): cove(a0, b0, a1, b1)
area(5.6, 18.2, CEIL - 0.05, 9, 6, 25, (0.35, 0.7, 1.0))
area(5.5, 26.5, CEIL - 0.05, 9, 7, 120, (0.9, 0.35, 0.8))
area(33.5, 22.5, CEIL - 0.05, 7, 13, 140, (1, 0.7, 0.45))
for (x, z) in ((2, 26.5), (9, 26.5)):
    lp = bpy.data.lights.new('np', 'POINT'); lp.energy = 40; lp.color = (1, 0.2, 0.7); o = bpy.data.objects.new('np', lp); col.objects.link(o); o.location = P(x, z, 0.5)
lp = bpy.data.lights.new('hb', 'POINT'); lp.energy = 12; lp.color = (0.3, 0.75, 1); o = bpy.data.objects.new('hb', lp); col.objects.link(o); o.location = P(5.6, 18.2, 1.75)

# ---------------- render ----------------
sc.render.engine = 'CYCLES'; cy = sc.cycles
cy.device = 'CPU'; cy.samples = SPP; cy.use_adaptive_sampling = True; cy.adaptive_threshold = 0.02
cy.use_denoising = True; cy.use_light_tree = True
cy.max_bounces = 8; cy.diffuse_bounces = 3; cy.glossy_bounces = 4; cy.transmission_bounces = 8; cy.transparent_max_bounces = 16
cy.caustics_reflective = False; cy.caustics_refractive = False; cy.blur_glossy = 1.0
sc.render.resolution_x = RES; sc.render.resolution_y = RES * 9 // 16
sc.render.use_persistent_data = True
sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 92
sc.view_settings.view_transform = 'AgX'
try: sc.view_settings.look = 'AgX - Medium High Contrast'
except Exception: pass
sc.view_settings.exposure = float(os.environ.get('EXPO', '0.8'))

CAMS = {
    'salon': ((20.2, 10.9, 1.7), (30.5, 4.8, 0.9), 20),
    'cuisine': ((12.3, 4.6, 1.7), (2.5, 8.6, 0.9), 20),
    'jarvis': ((8.6, 21.2, 1.7), (2.0, 17.0, 1.4), 20),
    'salle_jeux': ((10.6, 28.0, 1.75), (1.0, 24.6, 1.0), 18),
    'bibliotheque': ((16.5, 15.4, 1.65), (16.5, 27.0, 1.2), 22),
    'hall': ((27.6, 27.9, 1.65), (23.5, 18.5, 1.8), 20),
    'cinema': ((33.5, 29.4, 1.9), (33.5, 15.3, 1.6), 22),
    'chambre': ((43.4, 9.0, 1.65), (38.8, 13.6, 0.8), 18),
}
for name, (pos, tgt, lens) in CAMS.items():
    if VIEWS and name not in VIEWS: continue
    cd = bpy.data.cameras.new(name); cd.lens = lens; cd.clip_end = 3000
    co = bpy.data.objects.new(name, cd); col.objects.link(co)
    co.location = P(*pos); co.rotation_euler = (P(*tgt) - co.location).to_track_quat('-Z', 'Y').to_euler()
    sc.camera = co; sc.render.filepath = f'{OUT}/{name}.jpg'
    t0 = time.time(); bpy.ops.render.render(write_still=True); print('DONE', name, round(time.time() - t0), flush=True)
