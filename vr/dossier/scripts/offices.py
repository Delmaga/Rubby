import os, sys, math, random
src = open('/home/claude/roof/scene.py').read()
exec(src[:src.index('# ---------------- building + deck')])   # materials + helpers (P, box, cyl, sphere, strip, join, mat...)
from mathutils import Vector, Euler
import bpy

TEX = '/home/claude/rubby/vr/assets/tex'
PH = '/home/claude/ph/src'
MODELS = '/home/claude/rubby/vr/assets/models'
SCR = '/home/claude/roof/scr'
CEIL = 3.6

# ---------------- PBR materials from ambientCG sets ----------------
def pbr(name, setname, scale=1.0, tint=None, rough_mul=1.0, metal=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n['Principled BSDF']
    tc = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale, scale, scale)
    l.new(tc.outputs['Object'], mp.inputs['Vector'])
    def img(kind, non_color):
        p = f'{TEX}/{setname}_{kind}.jpg'
        if not os.path.exists(p): return None
        t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(p, check_existing=True)
        t.projection = 'BOX'; t.projection_blend = 0.2
        if non_color: t.image.colorspace_settings.name = 'Non-Color'
        l.new(mp.outputs['Vector'], t.inputs['Vector'])
        return t
    c = img('Color', False)
    if c:
        if tint:
            mix = n.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs['Factor'].default_value = 1
            l.new(c.outputs['Color'], mix.inputs[6]); mix.inputs[7].default_value = (*tint, 1)
            l.new(mix.outputs[2], b.inputs['Base Color'])
        else:
            l.new(c.outputs['Color'], b.inputs['Base Color'])
    r = img('Roughness', True)
    if r:
        mm = n.new('ShaderNodeMath'); mm.operation = 'MULTIPLY'; mm.inputs[1].default_value = rough_mul
        l.new(r.outputs['Color'], mm.inputs[0]); l.new(mm.outputs[0], b.inputs['Roughness'])
    nm = img('NormalGL', True)
    if nm:
        nmap = n.new('ShaderNodeNormalMap'); nmap.inputs['Strength'].default_value = 0.8
        l.new(nm.outputs['Color'], nmap.inputs['Color']); l.new(nmap.outputs['Normal'], b.inputs['Normal'])
    mt = img('Metalness', True)
    if mt: l.new(mt.outputs['Color'], b.inputs['Metallic'])
    elif metal is not None: b.inputs['Metallic'].default_value = metal
    return m

def screen_mat(name, path, strength=2.2):
    m = bpy.data.materials.new(name); m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n['Principled BSDF']
    t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(path, check_existing=True)
    l.new(t.outputs['Color'], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = strength
    b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Roughness'].default_value = 0.08
    b.inputs['Coat Weight'].default_value = 0.6
    return m

X = dict(
    oak=pbr('oak', 'Wood051', 0.7, rough_mul=0.8, tint=(0.75, 0.62, 0.5)),
    walnut=pbr('walnut', 'Wood095', 0.6, tint=(0.55, 0.42, 0.35)),
    herring=pbr('herring', 'Chevron', 1.0, tint=(0.6, 0.45, 0.35)),
    travert=pbr('travert', 'Travertine009', 0.35),
    plaster=pbr('plaster', 'Plaster001', 0.4, tint=(0.42, 0.41, 0.4)),
    ceil=pbr('ceil', 'Plaster001', 0.4, tint=(0.16, 0.16, 0.17)),
    carpet=pbr('carpet', 'Carpet016', 0.5, tint=(0.35, 0.33, 0.32)),
    mnoir=pbr('mnoir', 'MarbleNoir', 0.5),
    mor=pbr('mor', 'MarbreOr', 0.4),
    mwhite=pbr('mwhite', 'Marble012', 0.4),
    leather=pbr('leather', 'Leather035D', 2.0, tint=(0.12, 0.1, 0.09)),
    fabric=pbr('fabric', 'Fabric030', 2.0, tint=(0.55, 0.5, 0.45)),
    fabdark=pbr('fabdark', 'Fabric082A', 2.0, tint=(0.18, 0.18, 0.2)),
    brushed=pbr('brushed', 'Metal009', 1.0),
)
SCREENS = {k: screen_mat('scr_' + k, f'{SCR}/{k}.png') for k in ('code1', 'code2', 'code3', 'dash1', 'dash2', 'dash3', 'chat', 'map')}
SRV = {k: screen_mat('srv_' + k, f'{SCR}/{k}.png', 3.0) for k in ('srv1', 'srv2')}
M['frame'] = mat('frame', (0.015, 0.015, 0.017), 0.35, 1.0)
M['slat'] = M['darkwood']
M['ledw2'] = mat('ledw2', (1, 0.8, 0.55), 0.5, emit=(1.0, 0.68, 0.38), estr=6)
M['cove'] = mat('cove', (1, 0.8, 0.55), 0.5, emit=(1.0, 0.72, 0.45), estr=18)
M['keys'] = mat('keys', (0.03, 0.03, 0.035), 0.5)
M['plastic_w'] = mat('plastic_w', (0.75, 0.75, 0.74), 0.35)
M['bluewall'] = mat('bluewall', (0.02, 0.03, 0.05), 0.4)
M['ledb'] = mat('ledb', (0.4, 0.7, 1), 0.5, emit=(0.3, 0.6, 1.0), estr=14)
M['water_fall'] = M['fall']

# ---------------- model import (as reusable collections) ----------------
LIB = {}
lib_root = bpy.data.collections.new('LIB'); bpy.context.scene.collection.children.link(lib_root)
def lib(name):
    if name in LIB: return LIB[name]
    p = f'{PH}/{name}/{name}.gltf'
    if not os.path.exists(p):
        p = f'{MODELS}/ph_{name}.glb' if os.path.exists(f'{MODELS}/ph_{name}.glb') else f'{MODELS}/{name}.glb'
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=p)
    objs = [o for o in bpy.data.objects if o not in before]
    c = bpy.data.collections.new('L_' + name); lib_root.children.link(c)
    for o in objs:
        for uc in list(o.users_collection): uc.objects.unlink(o)
        c.objects.link(o)
    # bounds
    mn = Vector((1e9,) * 3); mx = Vector((-1e9,) * 3)
    bpy.context.view_layer.update()
    for o in objs:
        if o.type != 'MESH': continue
        for v in o.bound_box:
            w = o.matrix_world @ Vector(v); mn = Vector(map(min, mn, w)); mx = Vector(map(max, mx, w))
    LIB[name] = (c, mn, mx)
    return LIB[name]

def place(name, x, z, h=0.0, yaw_deg=0.0, s=1.0):
    c, mn, mx = lib(name)
    e = bpy.data.objects.new(name, None); e.instance_type = 'COLLECTION'; e.instance_collection = c
    c.instance_offset = Vector(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z))
    e.location = P(x, z, h); e.rotation_euler = (0, 0, math.radians(yaw_deg)); e.scale = (s, s, s)
    col.objects.link(e)
    return e

# ---------------- building shell ----------------
box(0, 0, 46, 31, -8.4, -0.12, M['facade'], name='lower')
box(0, 0, 46, 31, CEIL + 0.02, CEIL + 0.6, M['facade'], name='slab')
for hh in (-4.2,):
    box(-0.05, -0.05, 46.05, 31.05, hh - 0.04, hh, M['ledw'])
# floors per zone
box(0, 0, 14, 11, -0.12, 0, X['herring'])          # your office: herringbone
box(14, 0, 36, 11, -0.12, 0, X['oak'])
box(36, 0, 46, 31, -0.12, 0, X['travert'])
box(10, 11, 36, 24, -0.12, 0, X['oak'])
box(0, 11, 10, 13, -0.12, 0, X['oak'])
box(0, 13, 10, 24, -0.12, 0, X['carpet'])
box(0, 24, 14, 31, -0.12, 0, X['mnoir'])
box(14, 24, 36, 31, -0.12, 0, X['travert'])
# ceiling with cove + linear LED slots
box(0, 0, 46, 31, CEIL, CEIL + 0.02, X['ceil'], name='ceiling')
for x in range(12, 36, 4):
    box(x - 0.03, 11.6, x + 0.03, 23.4, CEIL - 0.005, CEIL, M['cove'])
for x in (3.5, 7, 10.5):
    box(x - 0.03, 1.0, x + 0.03, 10.0, CEIL - 0.005, CEIL, M['cove'])
for cx in (17.75, 25.25, 32.5):
    box(cx - 2.5, 4.5 - 0.03, cx + 2.5, 4.5 + 0.03, CEIL - 0.005, CEIL, M['cove'])
# facade glazing with mullions
def facade(pts_axis):
    pass
GH = CEIL
for (x0, z0, x1, z1) in ((0, -0.03, 46, 0.03), (0, 30.97, 46, 31.03), (-0.03, 0, 0.03, 31), (45.97, 0, 46.03, 31)):
    box(x0, z0, x1, z1, 0, GH, M['glass'], name='facade_glass')
for x in [i * 1.5 for i in range(31)] + [46]:
    for z in (0, 31): box(x - 0.03, z - 0.06, x + 0.03, z + 0.06, 0, GH, M['frame'])
for z in [i * 1.5 for i in range(21)] + [31]:
    for x in (0, 46): box(x - 0.06, z - 0.03, x + 0.06, z + 0.03, 0, GH, M['frame'])
for (x0, z0, x1, z1) in ((0, -0.08, 46, 0.08), (0, 30.92, 46, 31.08), (-0.08, 0, 0.08, 31), (45.92, 0, 46.08, 31)):
    box(x0, z0, x1, z1, 0, 0.08, M['frame']); box(x0, z0, x1, z1, GH - 0.06, GH, M['frame'])

# interior walls: dark plaster with walnut slat cladding on feature sides
def solid_wall(x0, z0, x1, z1, slats=None, gaps=()):
    """axis-aligned wall 0.15 thick; gaps=[(c,w)] along its length"""
    horiz = abs(x1 - x0) > abs(z1 - z0)
    a0, a1 = (x0, x1) if horiz else (z0, z1)
    cuts = sorted(gaps); segs = []; cur = a0
    for c, w in cuts: segs.append((cur, c - w / 2)); cur = c + w / 2
    segs.append((cur, a1))
    for s0, s1 in segs:
        if s1 - s0 < 0.05: continue
        if horiz: box(s0, z0 - 0.075, s1, z0 + 0.075, 0, CEIL, X['plaster'])
        else: box(x0 - 0.075, s0, x0 + 0.075, s1, 0, CEIL, X['plaster'])
        if slats:
            side = slats
            n = int((s1 - s0) / 0.09)
            for i in range(n):
                t = s0 + 0.045 + i * 0.09
                if horiz: box(t - 0.03, z0 + side * 0.075, t + 0.03, z0 + side * 0.125, 0.0, CEIL, M['slat'])
                else: box(x0 + side * 0.075, t - 0.03, x0 + side * 0.125, t + 0.03, 0.0, CEIL, M['slat'])
    for c, w in cuts:   # header above doors
        if horiz: box(c - w / 2, z0 - 0.075, c + w / 2, z0 + 0.075, 2.5, CEIL, X['plaster'])
        else: box(x0 - 0.075, c - w / 2, x0 + 0.075, c + w / 2, 2.5, CEIL, X['plaster'])

def glass_wall(x0, z0, x1, z1, gaps=()):
    horiz = abs(x1 - x0) > abs(z1 - z0)
    a0, a1 = (x0, x1) if horiz else (z0, z1)
    cuts = sorted(gaps); segs = []; cur = a0
    for c, w in cuts: segs.append((cur, c - w / 2)); cur = c + w / 2
    segs.append((cur, a1))
    for s0, s1 in segs:
        if s1 - s0 < 0.05: continue
        if horiz: box(s0, z0 - 0.01, s1, z0 + 0.01, 0.02, CEIL, M['glass'])
        else: box(x0 - 0.01, s0, x0 + 0.01, s1, 0.02, CEIL, M['glass'])
        k = max(1, int((s1 - s0) / 1.2))
        for i in range(k + 1):
            t = s0 + (s1 - s0) * i / k
            if horiz: box(t - 0.025, z0 - 0.03, t + 0.025, z0 + 0.03, 0, CEIL, M['frame'])
            else: box(x0 - 0.03, t - 0.025, x0 + 0.03, t + 0.025, 0, CEIL, M['frame'])
    if horiz:
        box(a0, z0 - 0.035, a1, z0 + 0.035, 0, 0.06, M['frame']); box(a0, z0 - 0.035, a1, z0 + 0.035, CEIL - 0.06, CEIL, M['frame'])
    else:
        box(x0 - 0.035, a0, x0 + 0.035, a1, 0, 0.06, M['frame']); box(x0 - 0.035, a0, x0 + 0.035, a1, CEIL - 0.06, CEIL, M['frame'])

glass_wall(14, 0, 14, 11); glass_wall(0, 11, 14, 11, gaps=[(12.5, 1.4)])
for x in (21.5, 29, 36): glass_wall(x, 0, x, 9)
glass_wall(14, 9, 36, 9, gaps=[(18.5, 1.2), (26, 1.2), (33.3, 1.2)])
solid_wall(0, 13, 10, 13, slats=1)
glass_wall(10, 13, 10, 24, gaps=[(18.5, 1.4)])
solid_wall(0, 24, 36, 24, slats=-1, gaps=[(3, 1.0), (10, 1.0), (20, 2.5), (31, 2.5)])
solid_wall(6, 24, 6, 31); solid_wall(14, 24, 14, 31)
solid_wall(36, 9, 36, 15, slats=-1); solid_wall(36, 20, 36, 31, slats=-1)
glass_wall(36, 24.5, 46, 24.5, gaps=[(41, 1.2)])
solid_wall(36, 9, 41, 9)

# ---------------- furniture builders ----------------
def office_chair(x, z, yaw, mat_seat=None):
    parts = []
    c, s = math.cos(yaw), math.sin(yaw)
    def W(u, v, h): return P(x + u * c - v * s, z + u * s + v * c, h)
    for k in range(5):
        a = k * 2 * math.pi / 5
        parts.append(cyl_between(W(0, 0, 0.1), W(math.cos(a) * 0.33, math.sin(a) * 0.33, 0.07), 0.022, M['frame'], 8))
        parts.append(sphere(W(math.cos(a) * 0.33, math.sin(a) * 0.33, 0.035), 0.035, M['frame'], 10))
    parts.append(cyl_between(W(0, 0, 0.1), W(0, 0, 0.42), 0.03, M['chrome'], 12))
    o = box(x - 0.26, z - 0.25, x + 0.26, z + 0.25, 0.42, 0.5, mat_seat or X['leather'], bevel=0.04); parts.append(o)
    bk = box(x - 0.24, z - 0.04, x + 0.24, z + 0.04, 0.55, 1.15, mat_seat or X['leather'], bevel=0.04)
    bk.location = W(0, 0.28, 0.85); bk.rotation_euler = (0, 0, yaw); bk.rotation_euler.rotate(Euler((0, 0, 0)))
    parts.append(bk)
    o.location = W(0, 0, 0.46); o.rotation_euler = (0, 0, yaw)
    for sg in (-1, 1):
        parts.append(cyl_between(W(sg * 0.27, 0.05, 0.48), W(sg * 0.27, 0.05, 0.68), 0.015, M['frame'], 8))
        a = box(0, 0, 0.06, 0.28, 0, 0.03, M['frame'], bevel=0.01); a.location = W(sg * 0.27, -0.03, 0.69); a.rotation_euler = (0, 0, yaw); parts.append(a)
    return parts

def monitor(x, z, h, yaw, w, scr, desk_h=0.76):
    c, s_ = math.cos(yaw), math.sin(yaw)
    hh = w * 9 / 16
    f = Vector((s_, -c, 0))
    o = box(-w / 2 - 0.01, -0.012, w / 2 + 0.01, 0.012, 0, hh + 0.02, M['frame'], bevel=0.003)
    o.location = P(x, z, h + (hh + 0.02) / 2); o.rotation_euler = (0, 0, yaw)
    bpy.ops.mesh.primitive_plane_add(size=1)
    p = bpy.context.active_object; p.scale = (w, hh, 1)
    bpy.ops.object.transform_apply(scale=True)
    p.rotation_euler = (math.pi / 2, 0, yaw)
    p.location = P(x, z, h + hh / 2 + 0.01) + f * 0.0135
    link(p, scr)
    bk = P(x, z, 0) - f * 0.07
    cyl_between((bk.x, bk.y, desk_h), (bk.x, bk.y, h + hh * 0.5), 0.018, X['brushed'], 10)
    bs = box(-0.13, -0.1, 0.13, 0.1, 0, 0.012, X['brushed'], bevel=0.004)
    bs.location = (bk.x, bk.y, desk_h + 0.006); bs.rotation_euler = (0, 0, yaw)
    return p

def desk3(x, z, top_mat, n_scr, scr_keys, facing_deg=0, w=3.2, d=1.0, lamp=False, deco=True):
    """facing_deg=0 : user faces north (-z in plan), screens on the north side"""
    yaw = math.radians(facing_deg)
    box(x - w / 2, z - d / 2, x + w / 2, z + d / 2, 0.72, 0.76, top_mat, bevel=0.006)
    box(x - w / 2 + 0.02, z - d / 2 + 0.02, x + w / 2 - 0.02, z + d / 2 - 0.02, 0.715, 0.72, M['ledw2'])
    for sx in (-1, 1):
        box(x + sx * (w / 2 - 0.08) - 0.03, z - d / 2 + 0.05, x + sx * (w / 2 - 0.08) + 0.03, z + d / 2 - 0.05, 0, 0.72, M['frame'])
    sw = 0.62 if n_scr == 3 else 0.6
    for i in range(n_scr):
        u = (i - (n_scr - 1) / 2) * (sw + 0.04)
        ang = (-(i - (n_scr - 1) / 2)) * 0.32 if n_scr == 3 else (-(i - 0.5)) * 0.18
        mz = z - d / 2 + 0.22 + abs(i - (n_scr - 1) / 2) * 0.09
        monitor(x + u, mz, 0.86, ang, sw, SCREENS[scr_keys[i % len(scr_keys)]])
    box(x - 0.23, z + 0.02, x + 0.23, z + 0.17, 0.76, 0.782, M['keys'], bevel=0.005)
    box(x + 0.33, z + 0.05, x + 0.39, z + 0.15, 0.76, 0.785, M['keys'], bevel=0.012)
    box(x - 0.45, z + 0.0, x + 0.45, z + 0.32, 0.76, 0.763, X['leather'])
    office_chair(x, z + d / 2 + 0.35, 0.0)
    if lamp: place('desk_lamp_arm_01', x + w / 2 - 0.25, z - 0.15, 0.76, 200)
    if deco:
        place('office_notepads', x - w / 2 + 0.35, z + 0.1, 0.76, 15)

# ---------------- YOUR OFFICE ----------------
desk3(6.5, 4.0, X['mnoir'], 3, ['code1', 'dash1', 'map'], lamp=True)
# back wall shelving (north is glass, so bookcase on west wall)
for i in range(5):
    box(0.15, 1.0, 0.55, 6.0, 0.4 + i * 0.6, 0.43 + i * 0.6, X['walnut'])
box(0.15, 1.0, 0.55, 1.05, 0, 3.0, X['walnut']); box(0.15, 5.95, 0.55, 6.0, 0, 3.0, X['walnut'])
box(0.15, 1.0, 0.55, 6.0, 0.0, 0.4, X['walnut'])
for i in range(1, 5):
    for k in range(3):
        if (i + k) % 3 == 0: place('brass_vase_0%d' % (1 + k % 3), 0.35, 1.8 + k * 1.5, 0.43 + i * 0.6, 0, 1.0)
        else: place('book_encyclopedia_set_01', 0.36, 1.6 + k * 1.6, 0.43 + i * 0.6, 90)
box(0.6, 1.0, 0.62, 6.0, 2.95, 3.0, M['ledw2'])
# lounge corner
place('sofa_02', 10.9, 4.0, 0.0, -90)
box(7.6, 1.8, 12.0, 6.2, 0.0, 0.012, X['carpet'])
box(4.2, 2.6, 8.8, 6.4, 0.0, 0.01, X['carpet'])
place('modern_coffee_table_01', 9.0, 4.0, 0.0, 0)
place('mid_century_lounge_chair', 2.4, 8.2, 0, 140)
place('mid_century_lounge_chair', 4.2, 9.2, 0, 200)
box(1.0, 7.0, 4.6, 10.0, 0.0, 0.012, X['carpet'])
place('side_table_01', 3.1, 8.0, 0.0, 0)
place('potted_plant_01', 1.0, 10.2, 0.0, 30)
place('potted_plant_02', 13.2, 1.0, 0.0, 0)
place('marble_bust_01', 3.2, 8.0, 0.55, 220, 0.6)
# water wall
box(12.15, 8.6, 12.25, 10.6, 0, 3.2, M['basalt'])
box(12.25, 8.65, 12.3, 10.55, 0.25, 3.1, M['water_fall'])
box(12.2, 8.6, 13.6, 10.6, 0, 0.25, M['stone']); box(12.3, 8.7, 13.5, 10.5, 0.18, 0.2, M['water'])
box(12.26, 8.65, 12.3, 10.55, 3.1, 3.13, M['ledw'])

# ---------------- RUBBY + FRIENDS ----------------
for cx, scr in ((17.75, ['chat', 'code2', 'dash2']), (25.25, ['dash3', 'code3', 'map']), (32.5, ['code1', 'dash1', 'code2'])):
    desk3(cx, 3.6, X['walnut'], 3, scr, w=3.0, d=0.95, lamp=True)
    box(cx - 2.8, 0.3, cx - 0.8, 0.75, 0, 0.12, M['frame'])
    for sx in (cx - 2.8, cx - 0.86): box(sx, 0.3, sx + 0.06, 0.75, 0, 2.2, M['frame'])
    for i in range(4): box(cx - 2.75, 0.32, cx - 0.85, 0.74, 0.5 + i * 0.55, 0.53 + i * 0.55, X['walnut'])
    place('book_encyclopedia_set_01', cx - 1.8, 0.5, 1.07, 0)
    place('modern_arm_chair_01', cx + 2.2, 7.4, 0, 200)
    place('potted_plant_01', cx - 2.6, 8.0, 0, 10)
for cx in (17.75, 25.25, 32.5):
    box(cx - 1.6, 5.2, cx + 1.6, 7.8, 0.0, 0.012, X['carpet'])
    for i in range(3): place('book_encyclopedia_set_01', cx - 2.2 + i * 0.0, 0.52, 0.52 + i * 0.55, 0) if i else None
    place('ceramic_vase_02', cx - 1.3, 0.52, 1.62, 0)
place('throw_pillows_01', 17.75 + 2.2, 7.4, 0.42, 200, 0.7)

# ---------------- OPEN SPACE ----------------
keys = ['code1', 'dash1', 'code2', 'dash2', 'code3', 'dash3', 'map', 'chat']
k = 0
for ix in (15.5, 27.0):
    # bench desks: two rows facing each other separated by low acoustic screen
    for row, facing in ((16.7, 180), (17.7, 0)):
        for j in range(3):
            x = ix + (j - 1) * 1.7
            z = row
            sgn = 1 if facing == 0 else -1
            box(x - 0.8, z - 0.4, x + 0.8, z + 0.4, 0.72, 0.75, X['oak'], bevel=0.004)
            for sx in (-1, 1): box(x + sx * 0.75 - 0.025, z - 0.35, x + sx * 0.75 + 0.025, z + 0.35, 0, 0.72, M['frame'])
            for i in range(2):
                u = (i - 0.5) * 0.64
                ang = (-(i - 0.5)) * 0.25
                if facing == 0:
                    monitor(x + u, z - 0.18, 0.84, ang, 0.6, SCREENS[keys[k % 8]], 0.75)
                else:
                    monitor(x + u, z + 0.18, 0.84, math.pi + ang, 0.6, SCREENS[keys[k % 8]], 0.75)
                k += 1
            box(x - 0.22, z + sgn * 0.08, x + 0.22, z + sgn * 0.22, 0.75, 0.77, M['keys'], bevel=0.004)
            office_chair(x, z + sgn * 0.7, 0.0 if facing == 0 else math.pi, X['fabdark'])
    box(ix - 2.6, 17.18, ix + 2.6, 17.22, 0.75, 1.25, X['fabdark'], bevel=0.01)
# planters + big plants
for x in (12, 21.25, 33):
    box(x - 0.6, 21.8, x + 0.6, 22.6, 0, 0.5, M['basalt'], bevel=0.01)
    place('potted_plant_01', x - 0.25, 22.2, 0.4, 0, 1.2); place('potted_plant_01', x + 0.3, 22.2, 0.4, 120, 1.1)
# feature: holographic media wall on east wall of open space (x=36, z 15..20 gap) -> big LED wall
bpy.ops.mesh.primitive_plane_add(size=1); p = bpy.context.active_object; p.scale = (4.8, 2.2, 1); bpy.ops.object.transform_apply(scale=True)
p.rotation_euler = (math.pi / 2, 0, math.pi / 2); p.location = P(35.85, 17.5, 1.75); link(p, screen_mat('wall_scr', f'{SCR}/dash1.png', 1.6))
box(35.86, 15.0, 35.95, 20.0, 0.55, 2.95, M['frame'])

# ---------------- MEETING ROOM ----------------
box(2.0, 15.5, 7.6, 21.5, 0.72, 0.77, X['mnoir'], bevel=0.01)
box(4.4, 16.0, 5.2, 21.0, 0, 0.72, M['frame'])
for z in (16.3, 17.6, 18.9, 20.2):
    place('dining_chair_02', 1.3, z + 0.3, 0, 90); place('dining_chair_02', 8.3, z + 0.3, 0, -90)
bpy.ops.mesh.primitive_plane_add(size=1); p = bpy.context.active_object; p.scale = (3.6, 2.0, 1); bpy.ops.object.transform_apply(scale=True)
p.rotation_euler = (math.pi / 2, 0, 0); p.location = P(4.8, 13.12, 1.6); link(p, SCREENS['dash2'])
place('modern_ceiling_lamp_01', 4.8, 17.2, CEIL - 0.95, 0); place('modern_ceiling_lamp_01', 4.8, 19.8, CEIL - 0.95, 0)

# ---------------- KITCHEN / FOUNTAIN ----------------
box(15.0, 30.0, 25.0, 30.8, 0, 0.88, X['walnut'], bevel=0.005)
box(14.98, 29.95, 25.02, 30.82, 0.88, 0.92, X['mor'])
box(15.0, 30.6, 25.0, 30.8, 0.92, 2.4, X['mwhite'])
box(15.0, 30.35, 25.0, 30.8, 2.4, 3.3, X['walnut'], bevel=0.005)
box(15.0, 30.33, 25.0, 30.35, 2.37, 2.4, M['ledw'])
box(18.0, 26.6, 22.6, 27.6, 0, 0.88, X['walnut'], bevel=0.005)
box(17.9, 26.5, 22.7, 27.7, 0.88, 0.93, X['mor'], bevel=0.004)
for x in (18.6, 19.8, 21.0, 22.2): place('bar_chair_round_01', x, 28.1, 0, 180)
place('vintage_electric_kettle', 16.2, 30.3, 0.92, 0)
place('jug_01', 19.0, 27.0, 0.93, 0); place('wooden_bowl_01', 21.2, 27.1, 0.93, 0)
place('food_apple_01', 21.2, 27.1, 0.97, 0); place('food_pears_asian_01', 21.35, 27.0, 0.97, 30)
place('wooden_cutting_board', 22.5, 30.35, 0.92, 0)
# water fountain (employees refill here)
box(15.0, 25.0, 15.8, 25.8, 0, 1.05, M['chrome'], bevel=0.02)
cyl(15.4, 25.4, 1.05, 1.45, 0.17, M['glass'], 32); cyl(15.4, 25.4, 1.07, 1.40, 0.155, M['water'], 32)
box(15.25, 25.75, 15.55, 25.82, 0.75, 0.85, M['ledb'])
for i in range(4): cyl(15.9 + i * 0.12, 25.2, 0.0, 0.0, 0.0, M['glass']) if False else None
for i in range(4): cyl(16.1 + i * 0.13, 25.25, 0.93 - 0.93 + 1.05, 1.17, 0.035, M['glass'], 16) if False else None
# lounge
place('sofa_03', 30.0, 30.0, 0, 180); place('sofa_02', 33.4, 28.8, 0, -90)
place('coffee_table_round_01', 30.2, 27.9, 0, 0)
place('potted_plant_02', 27.0, 25.0, 0, 0)

# ---------------- SERVER ROOM ----------------
for i in range(4):
    x0 = 7.0 + i * 1.7
    box(x0, 29.4, x0 + 1.2, 30.6, 0, 2.3, M['frame'], bevel=0.01)
    bpy.ops.mesh.primitive_plane_add(size=1); p = bpy.context.active_object; p.scale = (1.1, 2.15, 1); bpy.ops.object.transform_apply(scale=True)
    p.rotation_euler = (math.pi / 2, 0, 0); p.location = P(x0 + 0.6, 29.39, 1.15); link(p, SRV['srv1' if i % 2 else 'srv2'])
    box(x0, 29.3, x0 + 1.2, 29.34, 0, 2.3, M['glass'])
box(6.1, 24.1, 13.9, 24.15, 3.4, 3.45, M['ledb'])
for x in (7.5, 10.0, 12.5): box(x - 0.4, 26.0, x + 0.4, 26.02, CEIL - 0.01, CEIL, M['ledb'])
box(6.1, 30.95, 13.9, 31.0, 0, CEIL, M['bluewall'])
# raised floor grid
for i in range(int(8 / 0.6)):
    strip([(6 + i * 0.6, 24), (6 + i * 0.6, 31)], 0.01, 0.002, M['frame'])

# ---------------- ARRIVAL + EAST ----------------
box(42.0, 1.4, 44.6, 4.0, 0, CEIL, M['frame'])
box(41.95, 1.9, 42.0, 3.5, 0.0, 2.4, X['brushed'])
box(41.94, 2.68, 42.0, 2.72, 0, 2.4, M['frame'])
box(40.8, 6.6, 45.4, 7.4, 0, 1.05, X['mnoir'], bevel=0.01)
box(40.75, 6.55, 45.45, 7.45, 1.05, 1.1, X['mor'])
box(40.82, 7.4, 45.38, 7.42, 0.1, 0.13, M['ledw'])
place('sofa_02', 38.25, 12.5, 0, 90)
place('coffee_table_round_01', 41.7, 12.5, 0, 0)
for z0 in (17.2, 20.6):
    for (a, b2, c2, d2) in ((42.6, z0, 45.6, z0 + 0.02), (42.6, z0 + 2.98, 45.6, z0 + 3.0), (42.6, z0, 42.62, z0 + 3.0)):
        box(a, b2, c2, d2, 0, 2.6, M['glass'])
    box(42.6, z0, 45.6, z0 + 3.0, 2.6, 2.7, M['frame'])
    place('modern_arm_chair_01', 44.8, z0 + 1.5, 0, -90)
place('potted_plant_01', 45.3, 10.0, 0, 0)

# ---------------- city outside (night) ----------------
rc = random.Random(42)
for i in range(300):
    a = rc.uniform(0, 2 * math.pi); r = rc.uniform(90, 650)
    w = rc.uniform(16, 45); d = rc.uniform(16, 45); h = rc.uniform(15, 70) + (rc.uniform(40, 170) if rc.random() < 0.3 else 0)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(math.cos(a) * r, math.sin(a) * r, -8.4 + h / 2))
    o = bpy.context.active_object; o.scale = (w, d, h); o.rotation_euler = (0, 0, rc.uniform(0, 1.5)); link(o, M['city'])
bpy.ops.mesh.primitive_plane_add(size=1600, location=(0, 0, -8.4)); link(bpy.context.active_object, mat('ground', (0.01, 0.01, 0.012), 0.9))

# ---------------- lighting ----------------
world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True
wn = world.node_tree.nodes; wn['Background'].inputs['Color'].default_value = (0.006, 0.009, 0.02, 1); wn['Background'].inputs['Strength'].default_value = 1.0
def area(x, z, h, sx, sz, e, c=(1, 0.78, 0.55), name='A'):
    L_ = bpy.data.lights.new(name, 'AREA'); L_.shape = 'RECTANGLE'; L_.size = sx; L_.size_y = sz; L_.energy = e; L_.color = c
    o = bpy.data.objects.new(name, L_); col.objects.link(o); o.location = P(x, z, h)
    o.visible_camera = False
    return o
for x in range(12, 36, 4): area(x, 17.5, CEIL - 0.05, 0.3, 11.5, 420)
for x in (3.5, 7, 10.5): area(x, 5.5, CEIL - 0.05, 0.3, 9, 260)
for cx in (17.75, 25.25, 32.5): area(cx, 4.5, CEIL - 0.05, 5, 0.3, 220)
area(4.8, 18.5, CEIL - 0.05, 3, 5, 320)
area(20, 28.5, CEIL - 0.05, 9, 4, 600)
area(31, 28.0, CEIL - 0.05, 6, 4, 300)
area(10, 27.5, CEIL - 0.05, 7, 5, 160, (0.4, 0.65, 1.0))
area(3, 27.5, CEIL - 0.05, 4, 5, 120)
area(41, 5, CEIL - 0.05, 8, 7, 400)
area(41, 14, CEIL - 0.05, 8, 8, 350)
area(41, 22, CEIL - 0.05, 8, 5, 250)
area(41, 28, CEIL - 0.05, 8, 5, 250)
area(21, 10, CEIL - 0.05, 20, 1.6, 300)
# accent: desk lamps
for (x, z) in ((7.9, 3.85), (19.0, 3.45), (26.5, 3.45), (33.75, 3.45)):
    lp = bpy.data.lights.new('dl', 'POINT'); lp.energy = 12; lp.color = (1, 0.75, 0.5); lp.shadow_soft_size = 0.05
    o = bpy.data.objects.new('dl', lp); col.objects.link(o); o.location = P(x, z, 1.25)

# ---------------- render ----------------
sc.render.engine = 'CYCLES'; cy = sc.cycles
cy.device = 'CPU'; cy.samples = SPP; cy.use_adaptive_sampling = True; cy.adaptive_threshold = 0.02
cy.use_denoising = True
cy.max_bounces = 8; cy.diffuse_bounces = 3; cy.glossy_bounces = 4; cy.transmission_bounces = 8; cy.transparent_max_bounces = 8
cy.caustics_reflective = False; cy.caustics_refractive = False; cy.blur_glossy = 1.0
cy.use_light_tree = True
sc.render.resolution_x = RES; sc.render.resolution_y = RES * 9 // 16
sc.render.use_persistent_data = True
sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 92
sc.view_settings.view_transform = 'AgX'
try: sc.view_settings.look = 'AgX - Medium High Contrast'
except Exception: pass
sc.view_settings.exposure = float(os.environ.get('EXPO', '0.6'))

CAMS = {
    'ton_bureau': ((13.3, 7.6, 1.6), (4.6, 3.0, 1.0), 20),
    'bureau_rubby': ((20.6, 8.5, 1.6), (16.6, 2.6, 1.0), 20),
    'open_space': ((34.6, 22.8, 1.75), (17.0, 15.5, 0.9), 22),
    'cuisine': ((25.6, 25.0, 1.65), (16.5, 29.0, 0.9), 20),
    'reunion': ((9.4, 23.3, 1.7), (3.0, 15.5, 0.8), 22),
    'serveurs': ((13.4, 24.8, 1.6), (8.5, 30.5, 1.1), 20),
}
import time
for name, (pos, tgt, lens) in CAMS.items():
    if VIEWS and name not in VIEWS: continue
    cd = bpy.data.cameras.new(name); cd.lens = lens; cd.clip_end = 3000
    co = bpy.data.objects.new(name, cd); col.objects.link(co)
    co.location = P(*pos); co.rotation_euler = (P(*tgt) - co.location).to_track_quat('-Z', 'Y').to_euler()
    sc.camera = co; sc.render.filepath = f'{OUT}/{name}.jpg'
    t0 = time.time(); bpy.ops.render.render(write_still=True); print('DONE', name, round(time.time() - t0), flush=True)
