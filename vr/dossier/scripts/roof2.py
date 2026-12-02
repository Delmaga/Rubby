import os, sys, math, random, time
_o = open('/home/claude/roof/offices.py').read()
exec(_o[:_o.index('# ---------------- building shell')])          # scene prelude + PBR helpers + lib/place
import bmesh
from mathutils import Vector, Euler, Matrix

def safe_place(*a, **k):
    try: return place(*a, **k)
    except Exception as e: print('place fail', a[0], e)

# ---------------- upgraded materials ----------------
M['deck'] = pbr('deck2', 'Travertine009', 0.25, tint=(0.38, 0.36, 0.34), rough_mul=1.1)
M['court'] = pbr('court2', 'Wood051', 0.9, tint=(1.0, 0.8, 0.58), rough_mul=0.55)
M['court'].node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = 0.15
M['court'].node_tree.nodes['Principled BSDF'].inputs['Coat Roughness'].default_value = 0.08
M['stone'] = pbr('stone2', 'Marble021', 0.6, tint=(0.45, 0.44, 0.42), rough_mul=1.3)
M['darkwood'] = pbr('dw2', 'Wood095', 0.6, tint=(0.35, 0.25, 0.2))
M['water'] = mat('water2', (0.82, 0.94, 0.9), 0.01, 0.0, 1.0, 1.333)
water_waves(M['water'], 4, 0.05)
FY = M['fall'].copy(); FY.name = 'fall_y'
for nd in FY.node_tree.nodes:
    if nd.type == 'MAPPING': nd.inputs['Scale'].default_value = (1, 40, 1.5)
# raked gravel: straight rake lines
g = M['gravel']; n, l, b = nodes(g)
wv = n.new('ShaderNodeTexWave'); wv.inputs['Scale'].default_value = 0.9; wv.bands_direction = 'Y'
bp2 = n.new('ShaderNodeBump'); bp2.inputs['Strength'].default_value = 0.6
l.new(wv.outputs['Fac'], bp2.inputs['Height'])
old = b.inputs['Normal'].links[0].from_node if b.inputs['Normal'].links else None
if old: l.new(old.outputs['Normal'], bp2.inputs['Normal'])
l.new(bp2.outputs['Normal'], b.inputs['Normal'])
M['moss'] = noise_bump(mat('moss', (0.06, 0.16, 0.04), 0.9), 30, 0.8, 0.01)
M['lily'] = mat('lily', (0.05, 0.25, 0.06), 0.4, sss=0.1)
M['lotus'] = mat('lotus', (1.0, 0.72, 0.82), 0.5, sss=0.4)
M['fin'] = mat('fin', (1.0, 0.85, 0.75), 0.3, sss=0.6, alpha=0.75)

def koi_pattern(name, base, patch, spot=None, metal=0.0, scale=3.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; n, l = nt.nodes, nt.links; b = n['Principled BSDF']
    b.inputs['Roughness'].default_value = 0.22; b.inputs['Metallic'].default_value = metal
    b.inputs['Subsurface Weight'].default_value = 0.15; b.inputs['Coat Weight'].default_value = 0.8
    tc = n.new('ShaderNodeTexCoord')
    t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = 2; t.inputs['Roughness'].default_value = 0.4
    l.new(tc.outputs['Object'], t.inputs['Vector'])
    cr = n.new('ShaderNodeValToRGB'); e = cr.color_ramp.elements
    e[0].position = 0.5; e[0].color = (*base, 1); e[1].position = 0.53; e[1].color = (*patch, 1)
    l.new(t.outputs['Fac'], cr.inputs['Fac'])
    last = cr.outputs['Color']
    if spot:
        v = n.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = 9
        l.new(tc.outputs['Object'], v.inputs['Vector'])
        th = n.new('ShaderNodeMath'); th.operation = 'LESS_THAN'; th.inputs[1].default_value = 0.12
        l.new(v.outputs['Distance'], th.inputs[0])
        mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'
        l.new(th.outputs[0], mx.inputs[0]); l.new(last, mx.inputs[6]); mx.inputs[7].default_value = (*spot, 1)
        last = mx.outputs[2]
    l.new(last, b.inputs['Base Color'])
    # scale shimmer
    vb = n.new('ShaderNodeTexVoronoi'); vb.inputs['Scale'].default_value = 140
    l.new(tc.outputs['Object'], vb.inputs['Vector'])
    bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.25
    l.new(vb.outputs['Distance'], bp.inputs['Height']); l.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m
KOI_MATS = [
    koi_pattern('kohaku', (0.97, 0.96, 0.94), (0.95, 0.1, 0.02)),
    koi_pattern('sanke', (0.95, 0.94, 0.9), (0.85, 0.12, 0.03), spot=(0.02, 0.02, 0.02)),
    koi_pattern('ogon', (1.0, 0.62, 0.18), (1.0, 0.75, 0.3), metal=0.7),
    koi_pattern('showa', (0.03, 0.03, 0.03), (0.9, 0.2, 0.04), spot=(0.95, 0.94, 0.9)),
    koi_pattern('chagoi', (0.55, 0.32, 0.12), (0.65, 0.4, 0.15)),
]

def koi_fish(cx, cz, h, yaw, L, m, bend=0.3):
    """lofted koi body + tail + fins, built with bmesh"""
    bm = bmesh.new(); N, R = 26, 14
    rings = []
    for i in range(N + 1):
        t = i / N
        r = L * 0.115 * (t ** 0.45) * ((1 - t) ** 0.85) / (0.45 ** 0.45 * 0.55 ** 0.85)
        r = max(r, L * 0.012)
        x = -L / 2 + t * L
        off = bend * L * 0.12 * math.sin(math.pi * t) * t
        ring = []
        for k in range(R):
            a = 2 * math.pi * k / R
            ring.append(bm.verts.new((x, off + math.cos(a) * r * 0.85, math.sin(a) * r * 1.05)))
        rings.append(ring)
    for i in range(N):
        for k in range(R):
            bm.faces.new((rings[i][k], rings[i][(k + 1) % R], rings[i + 1][(k + 1) % R], rings[i + 1][k]))
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    # reverse: head at -x ; tail at +x
    me = bpy.data.meshes.new('koi'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('koi', me); col.objects.link(o)
    for p_ in me.polygons: p_.use_smooth = True
    sub = o.modifiers.new('s', 'SUBSURF'); sub.levels = 1; sub.render_levels = 2
    link(o, m)
    # tail fin
    tb = bmesh.new()
    tx = L / 2; toff = bend * L * 0.12 * math.sin(math.pi * 1.0)
    pts = [(tx - 0.02 * L, 0, 0), (tx + 0.28 * L, 0.03 * L, 0.16 * L), (tx + 0.22 * L, 0.0, 0.0), (tx + 0.28 * L, 0.03 * L, -0.16 * L)]
    vs = [tb.verts.new(p_) for p_ in pts]; tb.faces.new(vs)
    me2 = bpy.data.meshes.new('tail'); tb.to_mesh(me2); tb.free()
    t_ = bpy.data.objects.new('tail', me2); col.objects.link(t_); t_.parent = o; link(t_, M['fin'])
    so = t_.modifiers.new('so', 'SOLIDIFY'); so.thickness = 0.003
    for sg in (-1, 1):   # pectoral fins
        fb = bmesh.new()
        pts = [(-L * 0.25, sg * L * 0.08, -L * 0.04), (-L * 0.1, sg * L * 0.2, -L * 0.08), (-L * 0.05, sg * L * 0.09, -L * 0.05)]
        vs = [fb.verts.new(p_) for p_ in pts]; fb.faces.new(vs)
        me3 = bpy.data.meshes.new('fin'); fb.to_mesh(me3); fb.free()
        f_ = bpy.data.objects.new('fin', me3); col.objects.link(f_); f_.parent = o; link(f_, M['fin'])
    # dorsal fin
    db = bmesh.new()
    pts = [(-L * 0.12, 0, L * 0.1), (L * 0.18, 0, L * 0.06), (-L * 0.02, 0, L * 0.19)]
    vs = [db.verts.new(p_) for p_ in pts]; db.faces.new(vs)
    me4 = bpy.data.meshes.new('dfin'); db.to_mesh(me4); db.free()
    d_ = bpy.data.objects.new('dfin', me4); col.objects.link(d_); d_.parent = o; link(d_, M['fin'])
    o.location = P(cx, cz, h); o.rotation_euler = (0, 0, yaw)
    return o

# ---------------- blossom cluster collection (for particle instancing) ----------------
blc = bpy.data.collections.new('BLOSSOM'); bpy.context.scene.collection.children.link(blc)
def make_blossom():
    bm = bmesh.new(); rnd = random.Random(1)
    for f in range(6):
        c = Vector((rnd.uniform(-0.035, 0.035), rnd.uniform(-0.035, 0.035), rnd.uniform(-0.02, 0.02)))
        nrm = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(0.2, 1))).normalized()
        q = nrm.to_track_quat('Z', 'Y')
        for p in range(5):
            a = p * 2 * math.pi / 5
            pts = [Vector((0, 0, 0)), Vector((math.cos(a - 0.35) * 0.012, math.sin(a - 0.35) * 0.012, 0.002)),
                   Vector((math.cos(a) * 0.016, math.sin(a) * 0.016, 0.004)), Vector((math.cos(a + 0.35) * 0.012, math.sin(a + 0.35) * 0.012, 0.002))]
            vs = [bm.verts.new(c + q @ p_) for p_ in pts]; bm.faces.new(vs)
    me = bpy.data.meshes.new('blossom'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('blossom', me); blc.objects.link(o); link(o, M['petal'])
make_blossom()
bpy.context.view_layer.layer_collection.children['BLOSSOM'].exclude = True
M['petal'].node_tree.nodes['Principled BSDF'].inputs['Subsurface Weight'].default_value = 0.5
M['petal'].use_backface_culling = False

def sakura(x, z, s=1.0, seed=0):
    rnd = random.Random(seed)
    parts, emit = [], []
    def branch(p, d, length, r, depth):
        # slightly bent branch (2 segments)
        mid = p + d * length * 0.5 + Vector((rnd.uniform(-0.15, 0.15), rnd.uniform(-0.15, 0.15), rnd.uniform(-0.05, 0.1))) * length
        e = mid + (d + Vector((rnd.uniform(-0.3, 0.3), rnd.uniform(-0.3, 0.3), 0.1))).normalized() * length * 0.5
        parts.append(cyl_between(p, mid, r, M['bark'], 10, r * 0.85)); parts.append(cyl_between(mid, e, r * 0.85, M['bark'], 10, r * 0.65))
        if depth == 0:
            for _ in range(5):
                o = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.3, 0.7))) * 0.7 * s
                bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=rnd.uniform(0.35, 0.6) * s, location=e + o)
                emit.append(bpy.context.active_object)
            return
        k = 3 if depth > 1 else 2
        for i in range(k):
            nd = (d + Vector((rnd.uniform(-1.0, 1.0), rnd.uniform(-1.0, 1.0), rnd.uniform(-0.15, 0.45)))).normalized()
            branch(e, nd, length * rnd.uniform(0.62, 0.8), r * 0.6, depth - 1)
    base = P(x, z, 0.25)
    branch(base, Vector((0.12, 0.05, 1)).normalized(), 1.5 * s, 0.2 * s, 4)
    join(parts, 'trunk')
    em = join(emit, 'canopy_emit')
    ps = em.modifiers.new('ps', 'PARTICLE_SYSTEM').particle_system
    st = ps.settings; st.type = 'HAIR'; st.use_advanced_hair = True; st.count = int(22000 * s * s); st.hair_length = 1.0
    st.render_type = 'COLLECTION'; st.instance_collection = blc; st.particle_size = 2.0; st.size_random = 0.5
    st.use_rotations = True; st.rotation_mode = 'NOR'; st.rotation_factor_random = 0.6; st.phase_factor_random = 2.0
    em.show_instancer_for_render = False; st.emit_from = 'VOLUME'; st.distribution = 'RAND'
    ps.seed = seed
    # fallen petals carpet
    bm = bmesh.new()
    for _ in range(int(900 * s)):
        a = rnd.uniform(0, 6.283); r = abs(rnd.gauss(0, 1.7 * s))
        cx, cz = x + math.cos(a) * r, z + math.sin(a) * r
        if not (0.3 < cx < 45.7 and 0.3 < cz < 30.7): continue
        pc = P(cx, cz, 0.012 + rnd.uniform(0, 0.003)); rot = rnd.uniform(0, 6.28)
        vs = [bm.verts.new(pc + Vector((math.cos(rot + q * 1.5708) * 0.014, math.sin(rot + q * 1.5708) * 0.01, 0))) for q in range(4)]
        bm.faces.new(vs)
    # drifting petals in the air
    for _ in range(int(160 * s)):
        pc = P(x + rnd.uniform(-4, 4) * s, z + rnd.uniform(-4, 4) * s, rnd.uniform(0.3, 3.5))
        rv = Euler((rnd.uniform(0, 6), rnd.uniform(0, 6), rnd.uniform(0, 6))).to_matrix()
        vs = [bm.verts.new(pc + rv @ Vector((math.cos(q * 1.5708) * 0.014, math.sin(q * 1.5708) * 0.01, 0))) for q in range(4)]
        bm.faces.new(vs)
    me = bpy.data.meshes.new('petals'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('petals', me); col.objects.link(o); link(o, M['petal'])
    # planter: stone ring + moss
    cyl(x, z, 0, 0.3, 0.95 * s, M['stone'], 48)
    cyl(x, z, 0.3, 0.31, 0.85 * s, M['moss'], 48)

KOI_FOCUS = None
def pond(x0, z0, x1, z1, rim_h=0.5, koi=8, seed=1):
    t = 0.3
    for (a, b_, c_, d_) in ((x0, z0, x1, z0 + t), (x0, z1 - t, x1, z1), (x0, z0, x0 + t, z1), (x1 - t, z0, x1, z1)):
        box(a, b_, c_, d_, 0, rim_h, M['stone'], bevel=0.03)
    box(x0 + t, z0 + t, x1 - t, z1 - t, 0, 0.02, M['pondbed'])
    box(x0 + t, z0 + t, x1 - t, z1 - t, rim_h - 0.12, rim_h - 0.08, M['water'], name='water')
    box(x0 + t - 0.01, z0 + t, x0 + t, z1 - t, rim_h - 0.06, rim_h - 0.04, M['ledw'])
    box(x0 + t, z0 + t - 0.01, x1 - t, z0 + t, rim_h - 0.06, rim_h - 0.04, M['ledw'])
    rnd = random.Random(seed)
    for _ in range(int((x1 - x0) * (z1 - z0) * 4)):
        sphere(P(rnd.uniform(x0 + t, x1 - t), rnd.uniform(z0 + t, z1 - t), 0.02), rnd.uniform(0.02, 0.05), rnd.choice([M['basalt'], M['gravel'], M['bark']]), 8, (1, 1, 0.5))
    # natural rocks on the rim
    rocks = ['rock_07', 'rock_09', 'stone_01', 'boulder_01']
    for i in range(int((x1 - x0 + z1 - z0) / 2.2)):
        side = rnd.random()
        if side < 0.5: rx, rz = rnd.uniform(x0, x1), (z0 + 0.15 if rnd.random() < 0.5 else z1 - 0.15)
        else: rx, rz = (x0 + 0.15 if rnd.random() < 0.5 else x1 - 0.15), rnd.uniform(z0, z1)
        safe_place(rnd.choice(rocks), rx, rz, rim_h - 0.15, rnd.uniform(0, 360), rnd.uniform(0.35, 0.7))
    # lily pads + lotus
    for _ in range(int((x1 - x0) * (z1 - z0) * 0.35)):
        lx, lz = rnd.uniform(x0 + 0.5, x1 - 0.5), rnd.uniform(z0 + 0.5, z1 - 0.5)
        bpy.ops.mesh.primitive_circle_add(vertices=24, radius=rnd.uniform(0.12, 0.24), fill_type='NGON', location=P(lx, lz, rim_h - 0.075))
        lp_ = bpy.context.active_object; lp_.rotation_euler = (0, 0, rnd.uniform(0, 6.28)); link(lp_, M['lily'])
        if rnd.random() < 0.25:
            for k in range(8):
                a = k * math.pi / 4
                bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=6, radius=0.035, location=P(lx, lz, rim_h - 0.05) + Vector((math.cos(a) * 0.03, math.sin(a) * 0.03, 0.02)))
                pt = bpy.context.active_object; pt.scale = (1, 0.5, 1.2); pt.rotation_euler = (0.5, 0, a); link(pt, M['lotus'])
    placed = []
    for i in range(koi):
        for _try in range(80):
            if i < koi * 2 // 3 and KOI_FOCUS:
                kx, kz = rnd.uniform(KOI_FOCUS[0] - 2.4, KOI_FOCUS[0] + 2.4), rnd.uniform(z0 + 0.8, z1 - 0.8)
            else:
                kx, kz = rnd.uniform(x0 + 0.8, x1 - 0.8), rnd.uniform(z0 + 0.8, z1 - 0.8)
            if all((kx - px) ** 2 + (kz - pz) ** 2 > 0.75 ** 2 for px, pz in placed): break
        placed.append((kx, kz))
        koi_fish(kx, kz, rim_h - 0.24 + rnd.uniform(-0.04, 0.04), rnd.uniform(0, 6.28), rnd.uniform(0.42, 0.68), rnd.choice(KOI_MATS), rnd.uniform(-0.8, 0.8))

# ---------------- scene body from scene.py with patches ----------------
_s = open('/home/claude/roof/scene.py').read()
body = _s[_s.index('# ---------------- building + deck'):_s.index('# ---------------- render settings')]
def cut(txt, start, end):
    a = txt.index(start); b = txt.index(end, a); return txt[:a] + txt[b:]
body = cut(body, '# ---------------- sakura ----------------', '# ---------------- south pond')
body = cut(body, 'KOI_FOCUS = None\ndef pond', 'KOI_FOCUS = (14.0,)')
body = body.replace('for i in range(16):\n    hh = rnd.uniform(0.3, 1.8)', 'for i in range(0):\n    hh = rnd.uniform(0.3, 1.8)')
body = body.replace("box(44.3, 14.6, 44.34, 16.4, 0.42, 1.7, M['fall'])", "box(44.3, 14.6, 44.34, 16.4, 0.42, 1.7, FY)")
body = body.replace("pond(3, 26, 33, 30.4, koi=15, seed=3)", "pond(3, 26, 33, 30.4, koi=22, seed=3)")
body = body.replace("pond(36.2, 13.0, 44.6, 18.0, koi=6, seed=5)", "pond(36.2, 13.0, 44.6, 18.0, koi=9, seed=5)")
body = body.replace("sakura(6.0, 28.0, 1.0, 11)", "sakura(6.0, 28.0, 1.05, 11)")
exec(body)

# ---------------- extra realism ----------------
# east garden: real rocks for the waterfall + scattered boulders + moss
rnd = random.Random(19)
for i in range(9):
    safe_place(rnd.choice(['boulder_01', 'rock_07', 'rock_09']), 45.0 + rnd.uniform(-0.2, 0.4), rnd.uniform(13.3, 17.7), 0.0 + rnd.uniform(0, 0.9), rnd.uniform(0, 360), rnd.uniform(0.7, 1.2))
for (x, z, s_) in ((37.2, 10.0, 1.0), (43.6, 10.4, 0.8), (36.4, 18.8, 0.7), (44.8, 19.4, 0.9)):
    safe_place('boulder_01', x, z, 0.0, rnd.uniform(0, 360), s_)
    bpy.ops.mesh.primitive_circle_add(vertices=32, radius=1.0 * s_, fill_type='NGON', location=P(x, z, 0.045)); link(bpy.context.active_object, M['moss'])
# pavilion: real furniture, fire pit, hanging lanterns
safe_place('sofa_03', 43.4, 26.0, 0.15, -90, 1.0)
safe_place('stone_fire_pit', 39.0, 26.0, 0.15, 0, 1.0)
for (x, z) in ((38.5, 25), (42.5, 25), (38.5, 28), (42.5, 28)): safe_place('lantern_chandelier_01', x, z, 2.1, 0, 0.9)
for (x, z) in ((36.6, 22.6), (44.9, 29.8)): safe_place('potted_plant_02', x, z, 0.15, 0, 1.3)
safe_place('tea_set_01', 40.2, 26.0, 0.5, 0)
lp = bpy.data.lights.new('pit', 'POINT'); lp.energy = 60; lp.color = (1, 0.45, 0.15); lp.shadow_soft_size = 0.3
o = bpy.data.objects.new('pit', lp); col.objects.link(o); o.location = P(39.0, 26.0, 0.6)
# bleachers: cushions + towels + water bottles
for x in (8, 13, 18, 23, 28):
    box(x - 0.9, 3.65, x + 0.9, 4.5, 0.45, 0.52, X['fabdark'], bevel=0.03)
safe_place('wicker_basket_02', 31.8, 3.0, 0.0, 0)
# court: sideline LED + gold center logo ring already; add scoreboard on north bleacher wall
box(14.0, 0.25, 22.0, 0.45, 3.3, 5.3, E_sb := mat('sb', (0.01, 0.01, 0.01), 0.3))
bpy.ops.mesh.primitive_plane_add(size=1); p_ = bpy.context.active_object; p_.scale = (7.6, 1.8, 1); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
p_.rotation_euler = (math.pi / 2, 0, 0); p_.location = P(18.0, 0.46, 4.3); link(p_, SCREENS['dash3'])
cyl(14.4, 0.35, 0, 3.3, 0.07, M['steel']); cyl(21.6, 0.35, 0, 3.3, 0.07, M['steel'])

for o in bpy.data.objects:
    if o.type == 'LIGHT' and o.data.type == 'SPOT' and o.data.energy == 2200: o.data.energy = 3200
bpy.context.view_layer.layer_collection.children['LIB'].exclude = True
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
sc.view_settings.exposure = float(os.environ.get('EXPO', '0.4'))

CAMS = {
    'terrain': ((-3.0, 36.0, 17.0), (19, 15.0, 0), 22),
    'panier': ((9.6, 17.6, 2.0), (5.5, 15.5, 2.9), 30),
    'porte_ballon': ((14.6, 7.5, 1.35), (13.0, 5.1, 0.5), 32),
    'koi': ((14.0, 27.3, 1.75), (14.0, 28.4, 0.25), 28),
    'bassin': ((26.0, 21.0, 2.4), (15.0, 29.5, 1.0), 22),
    'sakura': ((34.6, 15.0, 1.6), (40.0, 10.8, 2.6), 22),
    'ascenseur': ((37.6, 10.2, 1.7), (43.2, 2.6, 1.8), 26),
    'vue_match': ((37.3, 24.2, 1.25), (18, 15.2, 1.4), 26),
}
for name, (pos, tgt, lens) in CAMS.items():
    if VIEWS and name not in VIEWS: continue
    cd = bpy.data.cameras.new(name); cd.lens = lens; cd.clip_end = 3000
    co = bpy.data.objects.new(name, cd); col.objects.link(co)
    co.location = P(*pos); co.rotation_euler = (P(*tgt) - co.location).to_track_quat('-Z', 'Y').to_euler()
    sc.camera = co; sc.render.filepath = f'{OUT}/{name}.jpg'
    t0 = time.time(); bpy.ops.render.render(write_still=True); print('DONE', name, round(time.time() - t0), flush=True)
