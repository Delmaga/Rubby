# Construit le manoir de Rubby dans Blender (plan.py), cuit la lumière jour + nuit par zone, exporte pour Rubby VR.
# usage : python3 build.py [samples] [taille_lightmap] [jour|nuit|tout] [zones séparées par des virgules]
import bpy, bmesh, math, sys, os, time
from mathutils import Vector, Matrix
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import plan as P
OUT = os.path.join(HERE, os.environ.get('OUTDIR', 'out')); os.makedirs(OUT, exist_ok=True)
MODELS = '/home/claude/rubby/vr/assets/models'
SAMPLES = int(sys.argv[1]) if len(sys.argv) > 1 else 64
LMSIZE = int(sys.argv[2]) if len(sys.argv) > 2 else 2048
WHICH = sys.argv[3] if len(sys.argv) > 3 else 'tout'
ZONES = sys.argv[4].split(',') if len(sys.argv) > 4 else ['ouest', 'centre', 'est', 'ext']

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'; scene.cycles.device = 'CPU'
scene.cycles.samples = SAMPLES; scene.cycles.use_denoising = False
scene.cycles.max_bounces = 6; scene.cycles.diffuse_bounces = 4; scene.cycles.glossy_bounces = 1; scene.cycles.transmission_bounces = 2
try: scene.cycles.use_light_tree = True
except Exception: pass
def B(x, y, z): return Vector((x, -z, y))

# ---------- matériaux : couleur moyenne (pour les rebonds) ; les vraies textures sont posées dans three.js
MATS = {}
def mat(name, color, rough=0.5, metal=0.0, emit=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 0.0
    MATS[name] = m
for n, c, r, mt in [('floor_marble', (0.86, 0.84, 0.80), 0.15, 0), ('floor_chevron', (0.45, 0.30, 0.18), 0.45, 0), ('floor_noir', (0.05, 0.05, 0.05), 0.2, 0),
                    ('carpet', (0.22, 0.05, 0.06), 1, 0), ('wall_plaster', (0.84, 0.82, 0.79), 0.8, 0), ('ceiling', (0.86, 0.85, 0.83), 0.9, 0),
                    ('marble', (0.86, 0.84, 0.80), 0.2, 0), ('noir', (0.04, 0.04, 0.04), 0.2, 0), ('travertine', (0.72, 0.64, 0.52), 0.6, 0),
                    ('wood_dark', (0.16, 0.10, 0.06), 0.5, 0), ('wood_light', (0.55, 0.40, 0.27), 0.5, 0), ('gold', (0.85, 0.68, 0.40), 0.3, 1),
                    ('bronze', (0.08, 0.06, 0.05), 0.4, 0.8), ('black', (0.02, 0.02, 0.02), 0.3, 0), ('white', (0.85, 0.84, 0.82), 0.6, 0),
                    ('gravel', (0.30, 0.28, 0.26), 0.9, 0), ('soil', (0.12, 0.09, 0.07), 1, 0), ('rug', (0.78, 0.72, 0.62), 1, 0), ('rug_dark', (0.25, 0.22, 0.2), 1, 0),
                    ('fabric', (0.55, 0.52, 0.48), 1, 0), ('fabric_light', (0.80, 0.77, 0.72), 1, 0), ('fabric_red', (0.45, 0.04, 0.05), 1, 0),
                    ('leather', (0.45, 0.28, 0.15), 0.5, 0), ('leather_red', (0.35, 0.04, 0.05), 0.5, 0), ('felt', (0.05, 0.25, 0.12), 1, 0),
                    ('acoustic', (0.08, 0.06, 0.07), 1, 0), ('deck', (0.72, 0.65, 0.54), 0.6, 0), ('mosaic', (0.55, 0.78, 0.84), 0.2, 0),
                    ('court', (0.16, 0.25, 0.36), 0.7, 0), ('wall_marble', (0.86, 0.83, 0.78), 0.2, 0), ('lacquer', (0.88, 0.86, 0.82), 0.25, 0),
                    ('rug_shag', (0.86, 0.83, 0.78), 1, 0), ('rug_runner', (0.80, 0.74, 0.64), 1, 0), ('fabric_white', (0.86, 0.84, 0.80), 1, 0),
                    ('steel', (0.6, 0.6, 0.6), 0.3, 1), ('mirror', (0.9, 0.9, 0.9), 0.02, 1), ('stone_white', (0.85, 0.83, 0.79), 0.4, 0),
                    ('towel', (0.92, 0.9, 0.86), 1, 0), ('raked', (0.85, 0.83, 0.78), 0.9, 0), ('travertine_floor', (0.74, 0.67, 0.56), 0.5, 0)]:
    mat(n, c, r, mt)
mat('led', (1.0, 0.8, 0.5), 0.5, 0, (1.0, 0.72, 0.42))
mat('shoji', (0.95, 0.92, 0.85), 0.9, 0, (1.0, 0.85, 0.62))

# ---------- géométrie : un maillage fixe par zone + un objet par meuble mobile (bmesh, biseaux) ----------
ZB = {}
def getZ(zone, grp):
    k = (zone, grp)
    if k not in ZB: ZB[k] = dict(bm=bmesh.new(), mats=[])
    return ZB[k]
GZONE = {}
for b in P.BOXES:
    if b.get('grp'): GZONE.setdefault(b['grp'], b['zone'])
for c in P.CYLS:
    if c.get('grp'): GZONE.setdefault(c['grp'], c['zone'])
def midx(Z, m):
    if m not in MATS and '@' in m:
        base = MATS[m.split('@')[0]]; c = base.copy(); c.name = m; MATS[m] = c
    if m not in Z['mats']: Z['mats'].append(m)
    return Z['mats'].index(m)
for b in P.BOXES:
    g = b.get('grp'); Z = getZ(GZONE[g] if g else b['zone'], g); bm = Z['bm']; (x, y, z), (sx, sy, sz) = b['c'], b['s']
    r = bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation(B(x, y, z)) @ Matrix.Diagonal((sx, sz, sy, 1)))
    vs = r['verts']; mi = midx(Z, b['mat'])
    faces = list({f for v in vs for f in v.link_faces})
    for f in faces: f.material_index = mi
    bv = min(b['bevel'], 0.45 * min(sx, sy, sz))
    if bv > 0.002:
        edges = list({e for v in vs for e in v.link_edges})
        nf = bmesh.ops.bevel(bm, geom=edges + vs, offset=bv, segments=b.get('seg', 2), profile=0.5, affect='EDGES', clamp_overlap=True)
        for f in nf.get('faces', []): f.material_index = mi
for c in P.CYLS:
    g = c.get('grp'); Z = getZ(GZONE[g] if g else c['zone'], g); bm = Z['bm']; x, y, z = c['c']
    r = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=c['seg'], radius1=c['r'], radius2=c['r2'], depth=c['h'], matrix=Matrix.Translation(B(x, y, z)))
    mi = midx(Z, c['mat'])
    for f in {f for v in r['verts'] for f in v.link_faces}: f.material_index = mi
OBJS = {}
for (zn, grp), Z in ZB.items():
    name = 'Z_' + zn if not grp else 'F_%s__%s' % (zn, grp)
    me = bpy.data.meshes.new(name); bm = Z['bm']; bm.normal_update()
    # UV0 « boîte » en mètres, calculée en coordonnées monde (textures continues)
    uv0 = bm.loops.layers.uv.new('uv_m')
    for f in bm.faces:
        n = f.normal; a = (abs(n.x), abs(n.y), abs(n.z))
        for lp in f.loops:
            co = lp.vert.co
            if a[2] >= a[0] and a[2] >= a[1]: lp[uv0].uv = (co.x, co.y)
            elif a[0] >= a[1]: lp[uv0].uv = (co.y, co.z)
            else: lp[uv0].uv = (co.x, co.z)
    org = Vector((0, 0, 0))
    if grp:   # origine du meuble = centre de sa base (pour le tourner sur place)
        xs = [v.co.x for v in bm.verts]; ys = [v.co.y for v in bm.verts]; zs = [v.co.z for v in bm.verts]
        org = Vector(((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, min(zs)))
        for v in bm.verts: v.co -= org
    bm.to_mesh(me); bm.free()
    for m in Z['mats']: me.materials.append(MATS[m])
    o = bpy.data.objects.new(name, me); o.location = org; scene.collection.objects.link(o)
    me.uv_layers.new(name='lightmap')
    OBJS.setdefault(zn, []).append(o)
for zn, objs in OBJS.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True); o.data.uv_layers.active = o.data.uv_layers['lightmap']
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.004, scale_to_bounds=False)
    bpy.ops.uv.pack_islands(margin=0.004)
    bpy.ops.object.mode_set(mode='OBJECT')
    for o in objs: o.data.uv_layers['uv_m'].active_render = True
    print('zone', zn, 'objets', len(objs), 'faces', sum(len(o.data.polygons) for o in objs))

# ---------- meubles Meshy : seulement pour les ombres ----------
cache = {}
for row in P.PROPS:
    name, x, y, z, ry = row[:5]; sc = row[5] if len(row) > 5 else 1
    path = os.path.join(MODELS, name + '.glb')
    if not os.path.exists(path): continue
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    root = bpy.data.objects.new('occ_' + name, None); scene.collection.objects.link(root)
    for o in new:
        if o.parent is None: o.parent = root
    root.location = B(x, y, z); root.rotation_euler = (0, 0, ry); root.scale = (sc, sc, sc)
print('meubles importés', len(P.PROPS))

# ---------- lumières ----------
world = bpy.data.worlds.new('ciel'); scene.world = world; world.use_nodes = True
wn = world.node_tree.nodes; bg = wn['Background']
sky = wn.new('ShaderNodeTexSky')
def mklight(L, ph):
    kind = L['kind']; d = bpy.data.lights.new('l_' + ph, kind); d.energy = L['e']; d.color = L['c']
    if kind == 'AREA': d.size = L['size']
    elif kind == 'SPOT': d.spot_size = math.radians(70); d.spot_blend = 0.6; d.shadow_soft_size = L['size']
    elif kind == 'POINT': d.shadow_soft_size = L['size']
    o = bpy.data.objects.new('l_' + ph, d); scene.collection.objects.link(o); o.location = B(*L['p'])
    if L['rot']: o.rotation_euler = L['rot']
    return o
LIGHTS = {ph: [mklight(L, ph) for L in ls] for ph, ls in P.LIGHTS.items()}
sun = bpy.data.objects.new('soleil', bpy.data.lights.new('soleil', 'SUN')); scene.collection.objects.link(sun)
sun.data.energy = 3.4; sun.data.color = (1, 0.95, 0.88); sun.data.angle = math.radians(1.5)
sun.rotation_euler = (math.radians(52), 0, math.radians(205)); 
print('lumières', {k: len(v) for k, v in LIGHTS.items()})

def setup(phase):
    for k, ls in LIGHTS.items():
        for o in ls: o.hide_render = (k != ('nuit' if phase == 'soir' else phase))
    for o in LIGHTS['nuit']:
        if 'e0' not in o: o['e0'] = o.data.energy
        o.data.energy = o['e0'] * (0.45 if phase == 'soir' else 1.0)
    sun.hide_render = phase == 'nuit'
    MATS['led'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = {'jour': 0.0, 'soir': 12.0, 'nuit': 22.0}[phase]
    MATS['shoji'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = {'jour': 1.0, 'soir': 3.0, 'nuit': 5.0}[phase]
    if phase in ('jour', 'soir'):
        try: sky.sky_type = 'NISHITA'
        except Exception: pass
        el, rot = (38, 205) if phase == 'jour' else (4, 235)
        try: sky.sun_elevation = math.radians(el); sky.sun_rotation = math.radians(rot)
        except Exception: pass
        if phase == 'jour': sun.data.energy = 3.4; sun.data.color = (1, 0.95, 0.88); sun.rotation_euler = (math.radians(52), 0, math.radians(205))
        else: sun.data.energy = 2.6; sun.data.color = (1, 0.55, 0.3); sun.rotation_euler = (math.radians(84), 0, math.radians(235))
        bg.inputs['Strength'].default_value = 0.35 if phase == 'jour' else 0.45
        world.node_tree.links.new(sky.outputs['Color'], bg.inputs['Color'])
    else:
        for l in list(bg.inputs['Color'].links): world.node_tree.links.remove(l)
        bg.inputs['Color'].default_value = (0.02, 0.025, 0.06, 1); bg.inputs['Strength'].default_value = 1.0

def bake(phase, zn):
    objs = OBJS[zn]
    img = bpy.data.images.new('lm_%s_%s' % (zn, phase), LMSIZE, LMSIZE, float_buffer=True)
    for m in {m for o in objs for m in o.data.materials}:
        nt = m.node_tree
        for x in nt.nodes: x.select = False
        n = nt.nodes.get('BAKE') or nt.nodes.new('ShaderNodeTexImage'); n.name = 'BAKE'; n.image = img; n.select = True; nt.nodes.active = n
    for o in objs: o.data.uv_layers.active = o.data.uv_layers['lightmap']
    scene.render.bake.use_pass_color = False; scene.render.bake.use_pass_direct = True; scene.render.bake.use_pass_indirect = True
    scene.render.bake.margin = 4
    t = time.time()
    scene.render.bake.margin = 3
    # on cuit une copie fusionnée de la zone (mêmes UV), puis on la supprime : rapide et sans excès de mémoire
    bpy.ops.object.select_all(action='DESELECT')
    dups = []
    for o in objs:
        d = o.copy(); d.data = o.data.copy(); scene.collection.objects.link(d); dups.append(d)
    for o in objs: o.hide_render = True
    for d in dups: d.select_set(True)
    bpy.context.view_layer.objects.active = dups[0]; bpy.ops.object.join(); J = bpy.context.view_layer.objects.active
    J.data.uv_layers.active = J.data.uv_layers['lightmap']
    bpy.ops.object.select_all(action='DESELECT'); J.select_set(True); bpy.context.view_layer.objects.active = J
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'})
    me = J.data; bpy.data.objects.remove(J); bpy.data.meshes.remove(me)
    for o in objs: o.hide_render = False
    print('cuisson', zn, phase, round(time.time() - t), 's', flush=True)
    img.filepath_raw = os.path.join(OUT, 'lm_%s_%s.exr' % (zn, phase)); img.file_format = 'OPEN_EXR'; img.save()

for ph in (['jour', 'soir', 'nuit'] if WHICH == 'tout' else WHICH.split(',')):
    setup(ph)
    for zn in ZONES: bake(ph, zn)

# ---------- export (architecture seule, 4 zones) ----------
ALL = [o for objs in OBJS.values() for o in objs]
for o in ALL:
    for m in o.data.materials:
        n = m.node_tree.nodes.get('BAKE')
        if n: m.node_tree.nodes.remove(n)
    o.data.uv_layers.active = o.data.uv_layers['uv_m']
bpy.ops.object.select_all(action='DESELECT')
for o in ALL: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'manoir.glb'), use_selection=True, export_texcoords=True, export_normals=True, export_materials='EXPORT', export_yup=True)
print('export ok', flush=True)
