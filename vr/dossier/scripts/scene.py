import bpy, bmesh, math, random, sys, os
from mathutils import Vector, Matrix, Euler

random.seed(7)
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
RES = int(ARGS[0]) if len(ARGS) > 0 else 1280
SPP = int(ARGS[1]) if len(ARGS) > 1 else 40
VIEWS = ARGS[2].split(',') if len(ARGS) > 2 else None
MODE = ARGS[3] if len(ARGS) > 3 else 'soir'
OUT = os.environ.get('OUT', '/home/claude/roof/out')
os.makedirs(OUT, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
col = sc.collection

def P(x, z, h=0.0):
    return Vector((x - 23.0, 15.5 - z, h))

# ---------------- materials ----------------
MATS = {}
def mat(name, color, rough=0.5, metal=0.0, trans=0.0, ior=1.45, emit=None, estr=0.0, alpha=1.0, sss=0.0):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Transmission Weight'].default_value = trans
    b.inputs['IOR'].default_value = ior
    b.inputs['Alpha'].default_value = alpha
    if sss: b.inputs['Subsurface Weight'].default_value = sss
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = estr
    MATS[name] = m
    return m

def nodes(m):
    return m.node_tree.nodes, m.node_tree.links, m.node_tree.nodes['Principled BSDF']

def noise_bump(m, scale=40, strength=0.15, dist=0.01):
    n, l, b = nodes(m)
    t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = 6
    bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = strength; bp.inputs['Distance'].default_value = dist
    l.new(t.outputs['Fac'], bp.inputs['Height']); l.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m

def wood_mat(name, c1, c2, rough=0.35, plank=(1, 9, 1), scale=2.5):
    m = mat(name, c1, rough)
    n, l, b = nodes(m)
    tc = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = plank
    l.new(tc.outputs['Object'], mp.inputs['Vector'])
    t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = 10
    l.new(mp.outputs['Vector'], t.inputs['Vector'])
    cr = n.new('ShaderNodeValToRGB')
    cr.color_ramp.elements[0].color = (*c1, 1); cr.color_ramp.elements[1].color = (*c2, 1)
    l.new(t.outputs['Fac'], cr.inputs['Fac']); l.new(cr.outputs['Color'], b.inputs['Base Color'])
    return m

M = dict(
    deck=mat('deck', (0.045, 0.045, 0.05), 0.55),
    runoff=mat('runoff', (0.025, 0.035, 0.055), 0.45),
    court=wood_mat('court', (0.55, 0.33, 0.16), (0.72, 0.48, 0.26), 0.22),
    key=mat('key', (0.22, 0.025, 0.03), 0.3),
    line=mat('line', (0.85, 0.85, 0.82), 0.4),
    gold=mat('gold', (1.0, 0.72, 0.38), 0.25, 1.0),
    steel=mat('steel', (0.12, 0.12, 0.13), 0.3, 1.0),
    chrome=mat('chrome', (0.8, 0.8, 0.82), 0.12, 1.0),
    glass=mat('glass', (0.9, 0.95, 0.95), 0.02, 0.0, 1.0, 1.45),
    water=mat('water', (0.55, 0.8, 0.75), 0.02, 0.0, 1.0, 1.333),
    pondbed=mat('pondbed', (0.09, 0.1, 0.085), 0.8),
    stone=mat('stone', (0.08, 0.075, 0.07), 0.75),
    basalt=mat('basalt', (0.03, 0.03, 0.032), 0.6),
    gravel=mat('gravel', (0.42, 0.41, 0.39), 0.9),
    bark=mat('bark', (0.06, 0.035, 0.025), 0.85),
    petal=mat('petal', (1.0, 0.62, 0.74), 0.55, sss=0.25),
    darkwood=wood_mat('darkwood', (0.05, 0.025, 0.015), (0.11, 0.055, 0.03), 0.4, (1, 6, 1), 3),
    fabric=mat('fabric', (0.62, 0.56, 0.48), 0.85),
    cushion=mat('cushion', (0.35, 0.05, 0.05), 0.8),
    marble=mat('marble', (0.02, 0.02, 0.022), 0.12),
    ledw=mat('ledw', (1, 0.8, 0.55), 0.5, emit=(1.0, 0.62, 0.3), estr=12),
    ledc=mat('ledc', (0.8, 0.9, 1), 0.5, emit=(0.55, 0.8, 1.0), estr=10),
    lamp=mat('lamp', (1, 1, 1), 0.5, emit=(1.0, 0.9, 0.75), estr=40),
    paper=mat('paper', (1, 0.85, 0.6), 0.6, emit=(1.0, 0.6, 0.28), estr=2.5),
    rim=mat('rim', (0.85, 0.18, 0.04), 0.35, 1.0),
    net=mat('net', (0.92, 0.92, 0.9), 0.7),
    white=mat('white', (0.9, 0.9, 0.9), 0.4),
    pad=mat('pad', (0.03, 0.03, 0.035), 0.6),
    ball=mat('ball', (0.62, 0.17, 0.03), 0.62),
    seam=mat('seam', (0.01, 0.01, 0.01), 0.6),
    koi_o=mat('koi_o', (0.95, 0.25, 0.02), 0.35, sss=0.2),
    koi_w=mat('koi_w', (0.95, 0.93, 0.9), 0.35, sss=0.2),
    foam=mat('foam', (0.95, 0.97, 1.0), 0.6),
    facade=mat('facade', (0.03, 0.03, 0.035), 0.3),
)
noise_bump(M['ball'], 400, 0.35, 0.002)
def petal_var(m):
    n, l, b = nodes(m)
    t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 3; t.inputs['Detail'].default_value = 4
    cr = n.new('ShaderNodeValToRGB'); e = cr.color_ramp.elements
    e[0].color = (1.0, 0.8, 0.86, 1); e[1].color = (0.9, 0.38, 0.55, 1)
    l.new(t.outputs['Fac'], cr.inputs['Fac']); l.new(cr.outputs['Color'], b.inputs['Base Color'])
    t2 = n.new('ShaderNodeTexVoronoi'); t2.inputs['Scale'].default_value = 60
    bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.6
    l.new(t2.outputs['Distance'], bp.inputs['Height']); l.new(bp.outputs['Normal'], b.inputs['Normal'])
petal_var(M['petal'])
noise_bump(M['stone'], 8, 0.4, 0.03)
noise_bump(M['basalt'], 6, 0.5, 0.05)
noise_bump(M['gravel'], 60, 0.6, 0.01)
noise_bump(M['bark'], 20, 0.6, 0.02)
# water: wavy normal
def water_waves(m, scale=6, strength=0.08):
    n, l, b = nodes(m)
    t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = 4
    bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = strength; bp.inputs['Distance'].default_value = 0.02
    l.new(t.outputs['Fac'], bp.inputs['Height']); l.new(bp.outputs['Normal'], b.inputs['Normal'])
water_waves(M['water'])
# koi: orange/white blotches
def koi_mat():
    m = mat('koi', (1, 1, 1), 0.35, sss=0.15)
    n, l, b = nodes(m)
    t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 2.2; t.inputs['Detail'].default_value = 1
    cr = n.new('ShaderNodeValToRGB'); e = cr.color_ramp.elements
    e[0].position = 0.48; e[0].color = (0.95, 0.93, 0.9, 1); e[1].position = 0.52; e[1].color = (0.95, 0.22, 0.02, 1)
    l.new(t.outputs['Fac'], cr.inputs['Fac']); l.new(cr.outputs['Color'], b.inputs['Base Color'])
    return m
M['koi'] = koi_mat()
# waterfall sheet: streaky foam with transparency
def fall_mat():
    m = bpy.data.materials.new('fall'); m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n['Principled BSDF']
    b.inputs['Base Color'].default_value = (0.9, 0.95, 1, 1); b.inputs['Roughness'].default_value = 0.2
    tc = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (40, 1, 1.5)
    l.new(tc.outputs['Object'], mp.inputs['Vector'])
    t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 3; t.inputs['Detail'].default_value = 8
    l.new(mp.outputs['Vector'], t.inputs['Vector'])
    cr = n.new('ShaderNodeValToRGB'); e = cr.color_ramp.elements
    e[0].position = 0.4; e[0].color = (0.05, 0.05, 0.05, 1); e[1].position = 0.62; e[1].color = (1, 1, 1, 1)
    l.new(t.outputs['Fac'], cr.inputs['Fac'])
    l.new(cr.outputs['Color'], b.inputs['Alpha'])
    return m
M['fall'] = fall_mat()
# city facade with random lit windows
def city_mat():
    m = bpy.data.materials.new('city'); m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n['Principled BSDF']
    b.inputs['Base Color'].default_value = (0.02, 0.022, 0.028, 1); b.inputs['Roughness'].default_value = 0.25
    geo = n.new('ShaderNodeNewGeometry')
    sn = n.new('ShaderNodeVectorMath'); sn.operation = 'SNAP'; sn.inputs[1].default_value = (2.4, 2.4, 3.6)
    l.new(geo.outputs['Position'], sn.inputs[0])
    nz = n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 37.3; nz.inputs['Detail'].default_value = 0
    l.new(sn.outputs['Vector'], nz.inputs['Vector'])
    gt = n.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = 0.6
    l.new(nz.outputs['Fac'], gt.inputs[0])
    # window mask: floor bands
    sep = n.new('ShaderNodeSeparateXYZ'); l.new(geo.outputs['Position'], sep.inputs[0])
    md = n.new('ShaderNodeMath'); md.operation = 'PINGPONG'; md.inputs[1].default_value = 1.7
    l.new(sep.outputs['Z'], md.inputs[0])
    band = n.new('ShaderNodeMath'); band.operation = 'GREATER_THAN'; band.inputs[1].default_value = 0.75
    l.new(md.outputs[0], band.inputs[0])
    ad = n.new('ShaderNodeMath'); ad.operation = 'ADD'
    l.new(sep.outputs['X'], ad.inputs[0]); l.new(sep.outputs['Y'], ad.inputs[1])
    md2 = n.new('ShaderNodeMath'); md2.operation = 'PINGPONG'; md2.inputs[1].default_value = 0.8
    l.new(ad.outputs[0], md2.inputs[0])
    col2 = n.new('ShaderNodeMath'); col2.operation = 'GREATER_THAN'; col2.inputs[1].default_value = 0.25
    l.new(md2.outputs[0], col2.inputs[0])
    m1 = n.new('ShaderNodeMath'); m1.operation = 'MULTIPLY'
    l.new(band.outputs[0], m1.inputs[0]); l.new(col2.outputs[0], m1.inputs[1])
    mul = n.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'
    l.new(gt.outputs[0], mul.inputs[0]); l.new(m1.outputs[0], mul.inputs[1])
    s = n.new('ShaderNodeMath'); s.operation = 'MULTIPLY'; s.inputs[1].default_value = 0.7
    l.new(mul.outputs[0], s.inputs[0])
    b.inputs['Emission Color'].default_value = (1.0, 0.72, 0.42, 1)
    l.new(s.outputs[0], b.inputs['Emission Strength'])
    return m
M['city'] = city_mat()

# ---------------- geometry helpers ----------------
def link(o, m=None):
    if m is not None:
        o.data.materials.clear(); o.data.materials.append(m)
    return o

def box(x0, z0, x1, z1, h0, h1, m, bevel=0.0, name='box'):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.active_object; o.name = name
    c = P((x0 + x1) / 2, (z0 + z1) / 2, (h0 + h1) / 2)
    o.location = c; o.scale = (abs(x1 - x0), abs(z1 - z0), abs(h1 - h0))
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        md = o.modifiers.new('b', 'BEVEL'); md.width = bevel; md.segments = 3
    for p in o.data.polygons: p.use_smooth = bool(bevel)
    return link(o, m)

def cyl(x, z, h0, h1, r, m, verts=24, name='cyl'):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h1 - h0, location=P(x, z, (h0 + h1) / 2))
    o = bpy.context.active_object; o.name = name
    bpy.ops.object.shade_smooth()
    return link(o, m)

def cyl_between(a, b, r, m, verts=10, r2=None):
    a, b = Vector(a), Vector(b)
    d = b - a
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r2 if r2 is not None else r, depth=d.length,
                                    location=(a + b) / 2)
    o = bpy.context.active_object
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    bpy.ops.object.shade_smooth()
    return link(o, m)

def sphere(loc, r, m, seg=24, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=r, location=loc)
    o = bpy.context.active_object; o.scale = scale
    bpy.ops.object.shade_smooth()
    return link(o, m)

def strip(pts, w, h, m, closed=False, name='line'):
    """pts in plan coords (x,z)"""
    bm = bmesh.new()
    n = len(pts)
    vl, vr = [], []
    for i, (x, z) in enumerate(pts):
        p = Vector((x, z))
        a = Vector(pts[(i - 1) % n]) if (closed or i > 0) else None
        c = Vector(pts[(i + 1) % n]) if (closed or i < n - 1) else None
        if a is None: d = (c - p)
        elif c is None: d = (p - a)
        else: d = (c - p).normalized() + (p - a).normalized()
        d = d.normalized(); nn = Vector((-d.y, d.x)) * (w / 2)
        vl.append(bm.verts.new(P(x + nn.x, z + nn.y, h)))
        vr.append(bm.verts.new(P(x - nn.x, z - nn.y, h)))
    rng = range(n if closed else n - 1)
    for i in rng:
        j = (i + 1) % n
        bm.faces.new((vl[i], vl[j], vr[j], vr[i]))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); col.objects.link(o)
    return link(o, m)

def arc(cx, cz, r, a0, a1, n=48):
    return [(cx + r * math.cos(a0 + (a1 - a0) * i / n), cz + r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]

def disc(cx, cz, r, h, m, n=48):
    bpy.ops.mesh.primitive_circle_add(vertices=n, radius=r, fill_type='NGON', location=P(cx, cz, h))
    return link(bpy.context.active_object, m)

def join(objs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join(); o = bpy.context.active_object; o.name = name
    return o

# ---------------- building + deck ----------------
box(0, 0, 46, 31, -16, -0.3, M['facade'], name='building')
# lower floors window bands (emissive LED lines)
for hh in (-4.3, -8.6, -12.9):
    box(-0.05, -0.05, 46.05, 31.05, hh - 0.04, hh, M['ledw'])
deck = box(0, 0, 46, 31, -0.3, 0.0, M['deck'], name='deck')
# stair opening (boolean)
cut = box(36.5, 1.2, 40.5, 6.8, -1, 1, None, name='cut'); cut.display_type = 'WIRE'
bo = deck.modifiers.new('hole', 'BOOLEAN'); bo.object = cut; bo.operation = 'DIFFERENCE'
bpy.context.view_layer.objects.active = deck; bpy.ops.object.modifier_apply(modifier='hole')
bpy.data.objects.remove(cut)
# stairs going down
for i in range(14):
    box(36.6, 1.3 + i * 0.28, 40.4, 1.3 + (i + 1) * 0.28, -0.3 - (14 - i) * 0.3 - 0.2, -0.3 - (14 - i) * 0.3 + 0.18 + 0.3, M['darkwood'])
box(36.5, 1.2, 40.5, 6.8, -5, -4.9, M['marble'])
# stair glass railing
for (a, b2, c, d) in ((36.45, 1.15, 40.55, 1.2), (36.45, 1.15, 36.5, 6.85), (40.5, 1.15, 40.55, 6.85)):
    box(a, b2, c, d, 0, 1.05, M['glass'])
    box(a, b2, c, d, 1.05, 1.09, M['gold'])
# deck tile grooves
for i in range(1, 46):
    strip([(i, 0), (i, 31)], 0.01, 0.001, M['basalt'])
for j in range(1, 31):
    strip([(0, j), (46, j)], 0.01, 0.001, M['basalt'])

# ---------------- court ----------------
box(2, 6, 34, 25, 0, 0.006, M['runoff'], name='runoff')
box(4, 8, 32, 23, 0.006, 0.009, M['court'], name='court')
for (k0, k1) in ((4, 9.8), (26.2, 32)):
    box(k0, 13.05, k1, 17.95, 0.009, 0.011, M['key'])
disc(18, 15.5, 1.8, 0.011, M['key'])
L = 0.05; LH = 0.013
strip([(4, 8), (32, 8), (32, 23), (4, 23)], L, LH, M['line'], closed=True)
strip([(18, 8), (18, 23)], L, LH, M['line'])
strip(arc(18, 15.5, 1.8, 0, 2 * math.pi, 64), L, LH, M['line'], closed=True)
for side in (0, 1):
    bx = 4 if side == 0 else 32
    sg = 1 if side == 0 else -1
    hx = bx + sg * 1.575
    ft = bx + sg * 5.8
    strip([(bx, 13.05), (ft, 13.05), (ft, 17.95), (bx, 17.95)], L, LH, M['line'])
    strip(arc(ft, 15.5, 1.8, -math.pi / 2, math.pi / 2, 32) if side == 0 else arc(ft, 15.5, 1.8, math.pi / 2, 3 * math.pi / 2, 32), L, LH, M['line'])
    # three point
    dz = 15.5 - 8.9
    dx = math.sqrt(6.75 ** 2 - dz ** 2)
    if side == 0:
        a0 = math.atan2(-dz, dx); a1 = math.atan2(dz, dx)
    else:
        a0 = math.atan2(-dz, -dx); a1 = math.atan2(dz, -dx) - 2 * math.pi
    pts = [(bx, 8.9)] + arc(hx, 15.5, 6.75, a0, a1, 64)
    pts += [(bx, 22.1)]
    strip(pts, L, LH, M['line'])
    strip(arc(hx, 15.5, 1.25, -math.pi / 2, math.pi / 2, 24) if side == 0 else arc(hx, 15.5, 1.25, math.pi / 2, 3 * math.pi / 2, 24), L, LH, M['line'])
# gold center emblem ring
strip(arc(18, 15.5, 0.9, 0, 2 * math.pi, 48), 0.06, 0.0125, M['gold'], closed=True)

# ---------------- hoops ----------------
def hoop(side):
    bx = 4 if side == 0 else 32
    sg = 1 if side == 0 else -1
    px = bx - sg * 1.4
    objs = []
    objs.append(box(px - 0.6, 14.9, px + 0.6, 16.1, 0, 0.9, M['pad'], bevel=0.05))
    objs.append(cyl(px, 15.5, 0.9, 3.75, 0.11, M['steel']))
    bbx = bx + sg * 1.2
    objs.append(cyl_between(P(px, 15.5, 3.6), P(bbx - sg * 0.05, 15.5, 3.6), 0.06, M['steel']))
    objs.append(cyl_between(P(px, 15.5, 2.6), P(bbx - sg * 0.05, 15.5, 3.3), 0.045, M['steel']))
    box(bbx - 0.015, 14.6, bbx + 0.015, 16.4, 2.9, 3.95, M['glass'], name='backboard')
    for (z0, z1, h0, h1) in ((14.6, 16.4, 3.9, 3.95), (14.6, 16.4, 2.9, 2.95), (14.6, 14.65, 2.9, 3.95), (16.35, 16.4, 2.9, 3.95),
                             (15.205, 15.795, 3.4, 3.45), (15.205, 15.795, 3.0, 3.05), (15.205, 15.255, 3.0, 3.45), (15.745, 15.795, 3.0, 3.45)):
        box(bbx + sg * 0.016, z0, bbx + sg * 0.02, z1, h0, h1, M['white'])
    rx = bx + sg * 1.575
    bpy.ops.mesh.primitive_torus_add(major_radius=0.2325, minor_radius=0.01, major_segments=48, minor_segments=8, location=P(rx, 15.5, 3.05))
    bpy.ops.object.shade_smooth(); link(bpy.context.active_object, M['rim'])
    box(bbx, 15.4, rx - sg * 0.22, 15.6, 3.0, 3.06, M['rim'])
    bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=0.15, radius2=0.225, depth=0.42, end_fill_type='NOTHING', location=P(rx, 15.5, 3.05 - 0.21))
    n = bpy.context.active_object
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.subdivide(number_cuts=3); bpy.ops.object.mode_set(mode='OBJECT')
    w = n.modifiers.new('w', 'WIREFRAME'); w.thickness = 0.006
    link(n, M['net'])
hoop(0); hoop(1)

# ---------------- basketball (instanced collection) ----------------
bc = bpy.data.collections.new('BALL'); bpy.context.scene.collection.children.link(bc)
def make_ball():
    R = 0.121
    objs = [sphere((0, 0, 0), R, M['ball'], 32)]
    for rot, rad, off in (((0, 0, 0), R, 0), ((math.pi / 2, 0, 0), R, 0), ((0, math.pi / 2, 0), R * 0.78, 0.075), ((0, math.pi / 2, 0), R * 0.78, -0.075)):
        bpy.ops.mesh.primitive_torus_add(major_radius=rad + 0.0005, minor_radius=0.0025, major_segments=64, minor_segments=6, location=(off, 0, 0), rotation=rot)
        o = bpy.context.active_object; link(o, M['seam']); objs.append(o)
    b = join(objs, 'ball')
    for c in b.users_collection: c.objects.unlink(b)
    bc.objects.link(b)
make_ball()
bpy.context.view_layer.layer_collection.children['BALL'].exclude = True

def ball_at(loc, rot=None):
    e = bpy.data.objects.new('b', None); e.instance_type = 'COLLECTION'; e.instance_collection = bc
    e.location = loc; e.rotation_euler = rot or (random.random() * 6, random.random() * 6, random.random() * 6)
    col.objects.link(e); return e

# ---------------- ball racks ----------------
def rack(x, z, yaw):
    # local: width along u (1.3), depth along v (0.55)
    parts = []
    W, D = 1.32, 0.56
    def L2W(u, v, h):
        c, s = math.cos(yaw), math.sin(yaw)
        return P(x + u * c - v * s, z + u * s + v * c, h)
    for u in (-W / 2, W / 2):
        parts.append(cyl_between(L2W(u, -D / 2, 0), L2W(u, -D / 2 + 0.08, 1.05), 0.018, M['steel'], 8))
        parts.append(cyl_between(L2W(u, D / 2, 0), L2W(u, D / 2 - 0.08, 1.05), 0.018, M['steel'], 8))
        parts.append(cyl_between(L2W(u, -D / 2 + 0.08, 1.05), L2W(u, D / 2 - 0.08, 1.05), 0.018, M['steel'], 8))
        parts.append(cyl_between(L2W(u, -D / 2 + 0.02, 0.2), L2W(u, D / 2 - 0.02, 0.2), 0.015, M['steel'], 8))
    for (v, h) in ((-0.14, 0.55), (0.0, 0.5), (-0.14, 0.12), (0.0, 0.07), (0.14, 0.8), (0.24, 0.76)):
        parts.append(cyl_between(L2W(-W / 2, v, h), L2W(W / 2, v, h), 0.012, M['chrome'], 8))
    parts.append(cyl_between(L2W(-W / 2, -D / 2 + 0.08, 1.05), L2W(W / 2, -D / 2 + 0.08, 1.05), 0.02, M['gold'], 8))
    for wu in (-W / 2, W / 2):
        for wv in (-D / 2, D / 2):
            parts.append(sphere(L2W(wu, wv, 0.03), 0.03, M['pad'], 12))
    join(parts, 'rack')
    for i in range(5):
        u = -0.5 + i * 0.25
        ball_at(L2W(u, -0.07, 0.69))
        ball_at(L2W(u, -0.07, 0.26))
for i, x in enumerate((8, 13, 18, 23, 28)):
    rack(x, 5.2, 0)
for z in (9.5, 12.5, 15.5, 18.5, 21.5):
    rack(34.6, z, math.pi / 2)
# loose balls on the court
ball_at(P(8.3, 16.4, 0.121)); ball_at(P(14.0, 11.0, 0.121)); ball_at(P(5.9, 14.6, 0.121))

# ---------------- north bleachers + water station ----------------
for i, (z0, h) in enumerate(((3.6, 0.45), (2.6, 0.9), (1.6, 1.35))):
    box(6, z0, 30, z0 + 1.0, 0, h, M['darkwood'], bevel=0.01)
    box(6, z0 + 0.98, 30, z0 + 1.0, h - 0.1, h - 0.07, M['ledw'])
    box(6, 1.6, 30, z0, h - 0.0001, h, M['darkwood']) if False else None
box(31.0, 1.8, 31.6, 2.4, 0, 1.1, M['chrome'], bevel=0.03)
box(30.95, 1.75, 31.65, 2.45, 1.1, 1.13, M['marble'])

# ---------------- glass parapet ----------------
H = 3.0
for (x0, z0, x1, z1) in ((0, -0.02, 46, 0.02), (0, 30.98, 46, 31.02), (-0.02, 0, 0.02, 31), (45.98, 0, 46.02, 31)):
    box(x0, z0, x1, z1, 0.0, H, M['glass'], name='parapet')
    box(x0 - 0.02, z0 - 0.02, x1 + 0.02, z1 + 0.02, H, H + 0.06, M['steel'])
    box(x0 - 0.02, z0 - 0.02, x1 + 0.02, z1 + 0.02, 0, 0.12, M['steel'])
    box(x0 - 0.01, z0 - 0.01, x1 + 0.01, z1 + 0.01, 0.12, 0.14, M['ledw'])
for x in [i * 2.3 for i in range(21)] + [46]:
    for z in (0, 31):
        box(x - 0.04, z - 0.04, x + 0.04, z + 0.04, 0, H, M['steel'])
for z in [i * 2.3 for i in range(14)] + [31]:
    for x in (0, 46):
        box(x - 0.04, z - 0.04, x + 0.04, z + 0.04, 0, H, M['steel'])

# ---------------- floodlight masts ----------------
SPOTS = []
for (x, z) in ((2.5, 6.4), (18, 6.4), (33.5, 6.4), (2.5, 24.6), (18, 24.6), (33.5, 24.6)):
    cyl(x, z, 0, 9.0, 0.09, M['steel'])
    hz = 0.5 if z < 15 else -0.5
    box(x - 0.8, z - 0.15 + hz * 0.3, x + 0.8, z + 0.15 + hz * 0.3, 9.0, 9.35, M['steel'])
    box(x - 0.75, z + hz * 0.3 + (0.16 if hz > 0 else -0.18), x + 0.75, z + hz * 0.3 + (0.18 if hz > 0 else -0.16), 9.03, 9.32, M['lamp'])
    SPOTS.append((x, z))

# ---------------- sakura ----------------
def sakura(x, z, s=1.0, seed=0):
    rnd = random.Random(seed)
    parts, blobs = [], []
    def branch(p, d, length, r, depth):
        e = p + d * length
        parts.append(cyl_between(p, e, r, M['bark'], 8, r * 0.7))
        if depth == 0:
            for _ in range(30):
                o = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.5, 0.7))) * 1.05 * s
                bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=rnd.uniform(0.2, 0.42) * s, location=e + o)
                bo_ = bpy.context.active_object; bo_.scale = (1, 1, 0.7); bpy.ops.object.shade_smooth()
                blobs.append(link(bo_, M['petal']))
            return
        for k in range(3 if depth > 1 else 2):
            nd = (d + Vector((rnd.uniform(-0.9, 0.9), rnd.uniform(-0.9, 0.9), rnd.uniform(-0.1, 0.5)))).normalized()
            branch(e, nd, length * rnd.uniform(0.6, 0.8), r * 0.62, depth - 1)
    base = P(x, z, 0)
    branch(base, Vector((0.1, 0, 1)).normalized(), 1.6 * s, 0.17 * s, 3)
    t = join(parts, 'trunk'); c = join(blobs, 'canopy')
    dm = c.modifiers.new('d', 'DISPLACE'); tex = bpy.data.textures.new('cn', 'CLOUDS'); tex.noise_scale = 0.12 * s; dm.texture = tex; dm.strength = 0.18 * s
    # fallen petals
    bm = bmesh.new()
    for _ in range(int(260 * s)):
        a = rnd.uniform(0, 6.283); r = rnd.uniform(0, 3.2 * s)
        cx, cz = x + math.cos(a) * r, z + math.sin(a) * r
        if not (0.2 < cx < 45.8 and 0.2 < cz < 30.8): continue
        pc = P(cx, cz, 0.015); rot = rnd.uniform(0, 6.28)
        vs = [bm.verts.new(pc + Vector((math.cos(rot + q * 1.5708) * 0.025, math.sin(rot + q * 1.5708) * 0.018, 0))) for q in range(4)]
        bm.faces.new(vs)
    me = bpy.data.meshes.new('petals'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('petals', me); col.objects.link(o); link(o, M['petal'])
    # planter ring
    cyl(x, z, 0, 0.25, 0.9 * s, M['basalt'], 32)
    cyl(x, z, 0.25, 0.27, 0.8 * s, M['gravel'], 32)

# ---------------- south pond + waterfall ----------------
KOI_FOCUS = None
def pond(x0, z0, x1, z1, rim_h=0.5, koi=8, seed=1):
    t = 0.3
    box(x0, z0, x1, z0 + t, 0, rim_h, M['stone'], bevel=0.02)
    box(x0, z1 - t, x1, z1, 0, rim_h, M['stone'], bevel=0.02)
    box(x0, z0, x0 + t, z1, 0, rim_h, M['stone'], bevel=0.02)
    box(x1 - t, z0, x1, z1, 0, rim_h, M['stone'], bevel=0.02)
    box(x0 + t, z0 + t, x1 - t, z1 - t, 0, 0.02, M['pondbed'])
    box(x0 + t, z0 + t, x1 - t, z1 - t, rim_h - 0.12, rim_h - 0.08, M['water'], name='water')
    # LED under coping
    box(x0 + t - 0.01, z0 + t, x0 + t, z1 - t, rim_h - 0.06, rim_h - 0.04, M['ledw'])
    box(x0 + t, z0 + t - 0.01, x1 - t, z0 + t, rim_h - 0.06, rim_h - 0.04, M['ledw'])
    rnd = random.Random(seed)
    # pebbles on bed
    for _ in range(int((x1 - x0) * (z1 - z0) * 3)):
        sphere(P(rnd.uniform(x0 + t, x1 - t), rnd.uniform(z0 + t, z1 - t), 0.02), rnd.uniform(0.03, 0.08), M['stone'], 8, (1, 1, 0.5))
    placed = []
    for i in range(koi):
        for _try in range(60):
            if i < koi * 2 // 3 and KOI_FOCUS:
                kx, kz = rnd.uniform(KOI_FOCUS[0] - 2.0, KOI_FOCUS[0] + 2.0), rnd.uniform(z0 + 0.8, z1 - 0.8)
            else:
                kx, kz = rnd.uniform(x0 + 0.8, x1 - 0.8), rnd.uniform(z0 + 0.8, z1 - 0.8)
            if all((kx - px) ** 2 + (kz - pz) ** 2 > 0.8 ** 2 for px, pz in placed): break
        placed.append((kx, kz))
        yaw = rnd.uniform(0, 6.28); L = rnd.uniform(0.38, 0.55)
        hb = rim_h - 0.28
        d = Vector((math.cos(yaw), -math.sin(yaw), 0))
        c0 = P(kx, kz, hb)
        body = sphere(c0, 1, M['koi'], 24, (L / 2, L * 0.11, L * 0.09)); body.rotation_euler = (0, 0, -yaw)
        tail = sphere(c0 - d * (L * 0.55), 1, M['koi_o'] if i % 2 else M['koi_w'], 12, (L * 0.13, L * 0.11, L * 0.015)); tail.rotation_euler = (0, 0, -yaw)
        for sgn in (1, -1):
            fin = sphere(c0 + d * (L * 0.12) + Vector((-d.y, d.x, 0)) * sgn * L * 0.1, 1, M['koi_w'], 10, (L * 0.06, L * 0.08, L * 0.01))
            fin.rotation_euler = (0, 0, -yaw + sgn * 0.6)
KOI_FOCUS = (14.0,)
pond(3, 26, 33, 30.4, koi=15, seed=3)
KOI_FOCUS = None
# waterfall wall
box(10, 30.4, 26, 30.95, 0, 2.4, M['basalt'], bevel=0.03, name='fallwall')
box(10, 30.1, 26, 30.95, 2.4, 2.5, M['basalt'], bevel=0.02)
box(10.05, 30.08, 25.95, 30.11, 2.38, 2.41, M['ledw'])
fs = box(10.4, 30.36, 25.6, 30.39, 0.42, 2.38, M['fall'], name='fall')
for i in range(70):
    sphere(P(random.uniform(10.4, 25.6), random.uniform(29.9, 30.3), 0.42), random.uniform(0.05, 0.14), M['foam'], 10, (1.4, 1, 0.35))
sakura(6.0, 28.0, 1.0, 11)
sakura(30.0, 28.2, 1.05, 12)

# ---------------- east garden ----------------
box(35, 8.6, 46, 20.2, 0, 0.04, M['gravel'], name='gravel')
pond(36.2, 13.0, 44.6, 18.0, koi=6, seed=5)
# rock waterfall
rnd = random.Random(9)
for i in range(16):
    hh = rnd.uniform(0.3, 1.8)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=rnd.uniform(0.4, 0.8), location=P(44.9 + rnd.uniform(-0.3, 0.6), rnd.uniform(13.4, 17.6), hh * 0.6))
    o = bpy.context.active_object; o.scale = (rnd.uniform(0.8, 1.3), rnd.uniform(0.8, 1.3), rnd.uniform(0.6, 1.2))
    d = o.modifiers.new('d', 'DISPLACE'); tx = bpy.data.textures.new('r', 'VORONOI'); tx.noise_scale = 0.5; d.texture = tx; d.strength = 0.15
    link(o, M['basalt'])
box(44.3, 14.6, 44.34, 16.4, 0.42, 1.7, M['fall'])
for i in range(20):
    sphere(P(random.uniform(43.8, 44.3), random.uniform(14.6, 16.4), 0.42), random.uniform(0.04, 0.1), M['foam'], 10, (1.2, 1, 0.35))
sakura(39.5, 10.6, 1.35, 21)
# stone lanterns
for (x, z) in ((36.0, 19.3), (45.2, 9.5)):
    cyl(x, z, 0, 0.12, 0.25, M['stone'], 6); cyl(x, z, 0.12, 0.8, 0.07, M['stone'], 6)
    box(x - 0.18, z - 0.18, x + 0.18, z + 0.18, 0.8, 1.1, M['paper'])
    bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.38, radius2=0.05, depth=0.25, location=P(x, z, 1.22)); link(bpy.context.active_object, M['stone'])
# stepping stones
for i in range(7):
    cyl(35.6 + i * 0.25, 8.9 + i * 0.0, 0.0, 0.06, 0.28, M['stone'], 12) if False else None
for i, (x, z) in enumerate(((41.5, 8.0), (40.6, 9.0), (38.0, 12.0), (36.4, 12.4), (35.6, 19.8), (37.5, 20.0))):
    cyl(x, z, 0, 0.07, 0.32, M['stone'], 14)

# ---------------- arrival: elevator ----------------
ex0, ez0, ex1, ez1 = 42.0, 1.4, 44.6, 4.0
for (x, z) in ((ex0, ez0), (ex1, ez0), (ex0, ez1), (ex1, ez1)):
    box(x - 0.06, z - 0.06, x + 0.06, z + 0.06, 0, 3.4, M['steel'])
box(ex0, ez0, ex1, ez0 + 0.02, 0, 3.4, M['glass'])
box(ex0, ez1 - 0.02, ex1, ez1, 0, 3.4, M['glass'])
box(ex1 - 0.02, ez0, ex1, ez1, 0, 3.4, M['glass'])
# door side (west) — two glass leaves with gold frame, slightly open
box(ex0 - 0.02, ez0, ex0, ez0 + 0.9, 0, 3.4, M['glass'])
box(ex0 - 0.02, ez1 - 0.9, ex0, ez1, 0, 3.4, M['glass'])
box(ex0 - 0.05, ez0 + 0.9, ex0 - 0.03, ez1 - 0.9, 2.7, 3.4, M['steel'])
box(ex0 - 0.07, ez0 + 0.88, ex0 - 0.03, ez0 + 0.92, 0, 2.7, M['gold'])
box(ex0 - 0.07, ez1 - 0.92, ex0 - 0.03, ez1 - 0.88, 0, 2.7, M['gold'])
box(ex0 - 0.3, ez0 - 0.3, ex1 + 0.3, ez1 + 0.3, 3.4, 3.6, M['steel'], bevel=0.02)
box(ex0 - 0.31, ez0 - 0.31, ex1 + 0.31, ez1 + 0.31, 3.42, 3.46, M['ledc'])
# cabin
box(ex0 + 0.15, ez0 + 0.15, ex1 - 0.15, ez1 - 0.15, 0, 0.03, M['marble'])
box(ex0 + 0.25, ez0 + 0.25, ex1 - 0.25, ez1 - 0.25, 3.1, 3.12, M['ledc'])
box(ex1 - 0.12, ez0 + 0.3, ex1 - 0.08, ez1 - 0.3, 0.95, 1.0, M['gold'])
box(ex0 - 0.08, ez1 + 0.15, ex0 - 0.04, ez1 + 0.35, 1.2, 1.5, M['ledc'])
# shaft core (dark) behind glass
box(ex0 + 0.1, ez0 + 0.1, ex1 - 0.1, ez0 + 0.12, 0, 3.0, M['marble'])
# entrance mat & sign
box(40.8, 1.6, 41.9, 3.8, 0, 0.012, M['darkwood'])

# ---------------- pavilion lounge ----------------
px0, pz0, px1, pz1 = 36.0, 22.0, 45.4, 30.2
box(px0, pz0, px1, pz1, 0, 0.15, M['darkwood'], name='pdeck')
for (x, z) in ((px0 + 0.3, pz0 + 0.3), (px1 - 0.3, pz0 + 0.3), (px0 + 0.3, pz1 - 0.3), (px1 - 0.3, pz1 - 0.3)):
    box(x - 0.13, z - 0.13, x + 0.13, z + 0.13, 0.15, 3.3, M['darkwood'])
box(px0 - 0.8, pz0 - 0.8, px1 + 0.8, pz1 + 0.8, 3.3, 3.55, M['darkwood'], bevel=0.02, name='proof')
box(px0 - 0.82, pz0 - 0.82, px1 + 0.82, pz1 + 0.82, 3.3, 3.33, M['gold'])
box(px0 - 0.6, pz0 - 0.6, px1 + 0.6, pz1 + 0.6, 3.28, 3.3, M['ledw'])
# paper pendant lanterns
for (x, z) in ((38.5, 25), (42.5, 25), (38.5, 28), (42.5, 28)):
    sphere(P(x, z, 2.6), 0.28, M['paper'], 20, (1, 1, 1.25))
    cyl_between(P(x, z, 2.95), P(x, z, 3.3), 0.006, M['steel'], 6)
# sofas facing west (towards court)
def sofa(x, z0, z1, facing=-1):
    box(x - 0.45, z0, x + 0.45, z1, 0.15, 0.55, M['fabric'], bevel=0.06)
    box(x + 0.3 * -facing, z0, x + 0.45 * -facing, z1, 0.55, 1.0, M['fabric'], bevel=0.06) if facing < 0 else None
    box(x + 0.25, z0, x + 0.45, z1, 0.55, 0.95, M['fabric'], bevel=0.06)
    box(x - 0.45, z0 - 0.2, x + 0.45, z0, 0.15, 0.75, M['fabric'], bevel=0.06)
    box(x - 0.45, z1, x + 0.45, z1 + 0.2, 0.15, 0.75, M['fabric'], bevel=0.06)
    n = int((z1 - z0) / 0.7)
    for i in range(n):
        zc = z0 + (i + 0.5) * (z1 - z0) / n
        box(x + 0.12, zc - 0.3, x + 0.25, zc + 0.3, 0.55, 0.95, M['cushion'] if i % 2 else M['fabric'], bevel=0.06)
sofa(42.2, 23.4, 28.6)
box(39.6, 24.6, 40.8, 27.4, 0.15, 0.5, M['marble'], bevel=0.02)
box(39.55, 24.55, 40.85, 27.45, 0.47, 0.5, M['gold'])
# lounge chairs
for z in (22.9, 29.3):
    box(38.2, z - 0.4, 39.0, z + 0.4, 0.15, 0.55, M['fabric'], bevel=0.06)
    box(38.2, z - 0.4, 38.35, z + 0.4, 0.55, 0.9, M['fabric'], bevel=0.06)
# a ball resting near sofa
ball_at(P(41.0, 23.0, 0.15 + 0.121))
# a small fridge/bar cabinet
box(44.6, 22.6, 45.2, 24.2, 0.15, 1.05, M['marble'], bevel=0.02)
box(44.58, 22.7, 44.6, 24.1, 0.9, 0.93, M['ledw'])

# ---------------- city ----------------
rc = random.Random(42)
for i in range(260):
    a = rc.uniform(0, 2 * math.pi); r = rc.uniform(170, 700)
    w = rc.uniform(16, 45); d = rc.uniform(16, 45); h = rc.uniform(10, 70) + (rc.uniform(40, 170) if rc.random() < 0.25 else 0)
    cx, cy = math.cos(a) * r, math.sin(a) * r
    bpy.ops.mesh.primitive_cube_add(size=1, location=(cx, cy, -16 + h / 2))
    o = bpy.context.active_object; o.scale = (w, d, h); o.rotation_euler = (0, 0, rc.uniform(0, 1.5))
    link(o, M['city'])
bpy.ops.mesh.primitive_plane_add(size=1200, location=(0, 0, -16)); link(bpy.context.active_object, mat('ground', (0.01, 0.01, 0.012), 0.9))

# ---------------- lighting ----------------
world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True
wn, wl = world.node_tree.nodes, world.node_tree.links
bg = wn['Background']
sky = wn.new('ShaderNodeTexSky')
types = [i.identifier for i in sky.bl_rna.properties['sky_type'].enum_items]
for t in ('MULTIPLE_SCATTERING', 'NISHITA', 'SINGLE_SCATTERING', 'HOSEK_WILKIE'):
    if t in types: sky.sky_type = t; break
SUN_EL = {'soir': 4.0, 'jour': 35.0, 'nuit': -8.0}[MODE]
SUN_AZ = 250.0
try:
    sky.sun_elevation = math.radians(SUN_EL); sky.sun_rotation = math.radians(SUN_AZ)
    sky.altitude = 60
except Exception as e:
    print('sky', e)
wl.new(sky.outputs['Color'], bg.inputs['Color'])
bg.inputs['Strength'].default_value = {'soir': 0.35, 'jour': 0.25, 'nuit': 0.0}[MODE]
if MODE == 'nuit':
    wl.remove(bg.inputs['Color'].links[0]); bg.inputs['Color'].default_value = (0.004, 0.006, 0.012, 1); bg.inputs['Strength'].default_value = 1
sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = {'soir': 2.5, 'jour': 4.0, 'nuit': 0.0}[MODE]
sun.color = (1.0, 0.62, 0.35) if MODE == 'soir' else (1, 0.96, 0.9); sun.angle = math.radians(1.5)
so = bpy.data.objects.new('sun', sun); col.objects.link(so)
so.rotation_euler = Euler((math.radians(90 - max(SUN_EL, 1)), 0, math.radians(SUN_AZ + 90)))
if MODE != 'jour':
    for (x, z) in SPOTS:
        L_ = bpy.data.lights.new('spot', 'SPOT'); L_.energy = 4000 if MODE == 'nuit' else 2200; L_.spot_size = math.radians(95); L_.spot_blend = 0.6
        L_.color = (1.0, 0.92, 0.82); L_.shadow_soft_size = 0.6
        o = bpy.data.objects.new('spot', L_); col.objects.link(o)
        o.location = P(x, z + (0.6 if z < 15 else -0.6), 9.0)
        tgt = P(18 + (x - 18) * 0.35, 15.5, 0)
        o.rotation_euler = (tgt - o.location).to_track_quat('-Z', 'Y').to_euler()
    # warm lights in pavilion, elevator, lanterns
    for (x, z, h, e, c) in ((38.5, 25, 2.1, 22, (1, 0.6, 0.3)), (42.5, 25, 2.1, 22, (1, 0.6, 0.3)), (38.5, 28, 2.1, 22, (1, 0.6, 0.3)), (42.5, 28, 2.1, 22, (1, 0.6, 0.3)),
                            (43.3, 2.7, 2.9, 250, (0.7, 0.85, 1)), (36.0, 19.3, 0.95, 25, (1, 0.6, 0.3)), (45.2, 9.5, 0.95, 25, (1, 0.6, 0.3))):
        lp = bpy.data.lights.new('pt', 'POINT'); lp.energy = e; lp.color = c; lp.shadow_soft_size = 0.2
        o = bpy.data.objects.new('pt', lp); col.objects.link(o); o.location = P(x, z, h)
    # underwater pond glow
    for (x0, x1, z) in ((3.5, 32.5, 28.2), (36.8, 44, 15.5)):
        for k in range(int((x1 - x0) / 3) + 1):
            lp = bpy.data.lights.new('pw', 'AREA'); lp.energy = 25; lp.color = (0.5, 0.9, 0.85); lp.size = 2.5
            o = bpy.data.objects.new('pw', lp); col.objects.link(o); o.location = P(x0 + k * 3, z, 0.3)

# ---------------- render settings ----------------
sc.render.engine = 'CYCLES'
cy = sc.cycles
cy.device = 'CPU'; cy.samples = SPP; cy.use_adaptive_sampling = True; cy.adaptive_threshold = 0.03
cy.use_denoising = True
try: cy.denoiser = 'OPENIMAGEDENOISE'
except Exception: pass
cy.max_bounces = 6; cy.diffuse_bounces = 2; cy.glossy_bounces = 3; cy.transmission_bounces = 6; cy.transparent_max_bounces = 8
cy.caustics_reflective = False; cy.caustics_refractive = False
cy.blur_glossy = 1.0
sc.render.resolution_x = RES; sc.render.resolution_y = RES * 9 // 16
sc.render.use_persistent_data = True
sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 90
try:
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
except Exception as e:
    print('look', e)
sc.view_settings.exposure = {'soir': 0.3, 'jour': 0.0, 'nuit': 0.6}[MODE]

CAMS = {
    'terrain': ((-3.0, 36.0, 17.0), (19, 15.0, 0), 22),
    'panier': ((9.6, 17.6, 2.0), (5.5, 15.5, 2.9), 30),
    'porte_ballon': ((14.6, 7.5, 1.35), (13.0, 5.1, 0.5), 32),
    'koi': ((13.4, 26.5, 1.75), (14.0, 28.3, 0.15), 30),
    'bassin': ((26.0, 21.0, 2.4), (15.0, 29.5, 1.0), 22),
    'ascenseur': ((37.6, 10.2, 1.7), (43.2, 2.6, 1.8), 26),
    'vue_match': ((37.3, 24.2, 1.25), (18, 15.2, 1.4), 26),
}
for name, (pos, tgt, lens) in CAMS.items():
    if VIEWS and name not in VIEWS: continue
    cd = bpy.data.cameras.new(name); cd.lens = lens; cd.clip_end = 2000
    co = bpy.data.objects.new(name, cd); col.objects.link(co)
    co.location = P(*pos) if False else P(pos[0], pos[1], pos[2])
    co.rotation_euler = (P(tgt[0], tgt[1], tgt[2]) - co.location).to_track_quat('-Z', 'Y').to_euler()
    sc.camera = co
    sc.render.filepath = f'{OUT}/{name}_{MODE}.jpg'
    import time; t0 = time.time()
    bpy.ops.render.render(write_still=True)
    print('DONE', name, round(time.time() - t0), flush=True)
