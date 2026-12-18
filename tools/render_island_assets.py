# IDEA FORGE — рендер 3D-картинок для «Острова чудо-штук».
# Запуск (Blender в фоне, без окна):
#   blender.exe --background --python tools/render_island_assets.py -- assets/3d [имя1 имя2 ...]
# Без имён рендерятся все модели. Всё моделируется примитивами, внешних файлов и сети не нужно.
import bpy, math, random, sys
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = argv[0] if argv else "assets/3d"
ONLY = set(argv[1:])

def hexc(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c)

mats = {}
parts = []

def mat(color, rough=0.45, emit=0.0, metal=0.0, trans=0.0):
    key = (color, rough, emit, metal, trans)
    if key in mats:
        return mats[key]
    m = bpy.data.materials.new("m")
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if trans > 0:
        b.inputs["Transmission Weight"].default_value = trans
        b.inputs["IOR"].default_value = 1.05
    if emit > 0:
        b.inputs["Emission Color"].default_value = (*color, 1)
        b.inputs["Emission Strength"].default_value = emit
    mats[key] = m
    return m

def fin(o, color, smooth=True, **kw):
    o.data.materials.append(mat(color, **kw))
    if smooth and o.type == "MESH":
        for p in o.data.polygons:
            p.use_smooth = True
    parts.append(o)
    return o

def active():
    return bpy.context.active_object

def sphere(loc, s, color, rot=(0, 0, 0), seg=32, **kw):
    if not isinstance(s, (tuple, list)):
        s = (s, s, s)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=1, location=loc, rotation=rot)
    o = active(); o.scale = s
    return fin(o, color, **kw)

def cyl(loc, r, h, color, rot=(0, 0, 0), r2=None, verts=32, scale=(1, 1, 1), smooth=True, **kw):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h, location=loc, rotation=rot)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r2, depth=h, location=loc, rotation=rot)
    o = active(); o.scale = scale
    return fin(o, color, smooth=smooth, **kw)

def cone_dir(base, d, r, h, color, **kw):
    d = Vector(d).normalized()
    bpy.ops.mesh.primitive_cone_add(vertices=20, radius1=r, radius2=0, depth=h, location=Vector(base) + d * h / 2)
    o = active(); o.rotation_mode = "QUATERNION"; o.rotation_quaternion = d.to_track_quat("Z", "Y")
    return fin(o, color, **kw)

def box(loc, s, color, rot=(0, 0, 0), bevel=0.05, **kw):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = active(); o.scale = s
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        m = o.modifiers.new("b", "BEVEL"); m.width = bevel; m.segments = 4
    return fin(o, color, **kw)

def torus(loc, major, minor, color, rot=(0, 0, 0), **kw):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, location=loc, rotation=rot, major_segments=48, minor_segments=16)
    return fin(active(), color, **kw)

def tube(points, r, color, **kw):
    cu = bpy.data.curves.new("c", "CURVE")
    cu.dimensions = "3D"; cu.bevel_depth = r; cu.bevel_resolution = 4; cu.use_fill_caps = True
    sp = cu.splines.new("POLY"); sp.points.add(len(points) - 1)
    for i, p in enumerate(points):
        sp.points[i].co = (p[0], p[1], p[2], 1)
    o = bpy.data.objects.new("c", cu)
    bpy.context.collection.objects.link(o)
    o.data.materials.append(mat(color, **kw))
    parts.append(o)
    return o

def poly(verts, color, thick=0.1, bevel=0.0, **kw):
    me = bpy.data.meshes.new("p")
    me.from_pydata(verts, [], [list(range(len(verts)))])
    me.update()
    o = bpy.data.objects.new("p", me)
    bpy.context.collection.objects.link(o)
    s = o.modifiers.new("s", "SOLIDIFY"); s.thickness = thick; s.offset = 0
    if bevel:
        b = o.modifiers.new("b", "BEVEL"); b.width = bevel; b.segments = 3
    return fin(o, color, **kw)

def eye(loc, r, d, white=(1, 1, 1)):
    d = Vector(d).normalized()
    sphere(loc, r, hexc("#ffffff"))
    p = Vector(loc) + d * r * 0.55
    sphere(p, r * 0.68, hexc("#1b1b2b"), rough=0.2)
    sphere(p + d * r * 0.3 + Vector((0, 0, r * 0.28)), r * 0.2, hexc("#ffffff"), emit=1)

def drop(loc, s, color, **kw):
    sphere(loc, s, color, **kw)
    cone_dir(Vector(loc) + Vector((0, 0, s * 0.7)), (0, 0, 1), s * 0.62, s * 1.3, color, **kw)

def star_pts(R, r, n=5):
    pts = []
    for i in range(n * 2):
        a = math.pi / 2 + i * math.pi / n
        rad = R if i % 2 == 0 else r
        pts.append((rad * math.cos(a), 0, rad * math.sin(a)))
    return pts

# ---------------- модели: предметы ----------------
def m_umbrella():
    cone_dir((0, 0, 0.9), (0, 0, 1), 1.45, 0.9, hexc("#ef476f"), rough=0.4)
    sphere((0, 0, 1.85), 0.09, hexc("#ffd166"))
    cyl((0, 0, 0.8), 0.05, 1.6, hexc("#5b4636"))
    tube([(0.3 * (1 + math.cos(t)), 0, 0.3 * math.sin(t)) for t in [math.pi + i * math.pi / 12 for i in range(13)]], 0.05, hexc("#5b4636"))
    for i in range(8):
        a = i * math.pi / 4
        tube([(0, 0, 1.8), (1.4 * math.cos(a), 1.4 * math.sin(a), 0.92)], 0.025, hexc("#ffd166"))

def m_bucket():
    cyl((0, 0, 0.6), 0.65, 1.2, hexc("#4cc9f0"), r2=0.9, rough=0.35)
    cyl((0, 0, 1.19), 0.82, 0.03, hexc("#1d7fa8"))
    torus((0, 0, 1.2), 0.9, 0.06, hexc("#3aa3c7"))
    tube([(0.92 * math.cos(t), 0, 1.2 + 0.92 * math.sin(t)) for t in [i * math.pi / 14 for i in range(15)]], 0.045, hexc("#c9d1d9"), metal=0.8, rough=0.25)

def m_balloon():
    sphere((0, 0, 1.7), (1, 1, 1.18), hexc("#ff4d6d"), rough=0.22)
    cone_dir((0, 0, 0.55), (0, 0, -1), 0.14, 0.28, hexc("#d6335a"))
    tube([(0.1 * math.sin(i * 0.8), 0, 0.28 - i * 0.12) for i in range(8)], 0.025, hexc("#f4f1de"))
    sphere((-0.38, -0.7, 2.25), (0.16, 0.08, 0.28), hexc("#ffffff"), rot=(0, 0.5, 0), emit=1.2)

def m_magnet():
    pts = [(-0.75, 0, 0.35), (-0.75, 0, 1.3)] + [(0.75 * math.cos(t), 0, 1.3 + 0.75 * math.sin(t)) for t in [math.pi - i * math.pi / 16 for i in range(17)]] + [(0.75, 0, 1.3), (0.75, 0, 0.35)]
    tube(pts, 0.27, hexc("#e63946"), rough=0.3, metal=0.2)
    for x in (-0.75, 0.75):
        cyl((x, 0, 0.3), 0.29, 0.6, hexc("#e8eef2"), metal=0.8, rough=0.25)

def m_dryer():
    cyl((0, 0, 1.5), 0.72, 1.9, hexc("#ff8fab"), rot=(0, math.pi / 2, 0), rough=0.3)
    cyl((1.3, 0, 1.5), 0.72, 0.6, hexc("#f4f1ff"), r2=0.52, rot=(0, math.pi / 2, 0))
    cyl((1.62, 0, 1.5), 0.45, 0.05, hexc("#2b2d42"), rot=(0, math.pi / 2, 0))
    box((-0.1, 0, 0.55), (0.45, 0.5, 1.3), hexc("#ff6b9a"), rot=(0, 0.22, 0), bevel=0.12)
    sphere((0, 0, 2.25), (0.16, 0.16, 0.08), hexc("#ffd166"))
    cyl((-0.95, 0, 1.5), 0.6, 0.12, hexc("#c9ada7"), rot=(0, math.pi / 2, 0))

def m_drum():
    cyl((0, 0, 0.7), 1.0, 1.1, hexc("#e63946"), rough=0.35)
    cyl((0, 0, 1.27), 0.96, 0.06, hexc("#fff1e0"), rough=0.6)
    torus((0, 0, 1.27), 0.99, 0.06, hexc("#c9d1d9"), metal=0.9, rough=0.25)
    torus((0, 0, 0.15), 0.99, 0.06, hexc("#c9d1d9"), metal=0.9, rough=0.25)
    for i in range(8):
        a = i * math.pi / 4
        box((1.0 * math.cos(a), 1.0 * math.sin(a), 0.7), (0.1, 0.1, 1.0), hexc("#c9d1d9"), rot=(0, 0, a), bevel=0.02, metal=0.9, rough=0.3)
    for sx, rz in ((-0.3, 0.5), (0.3, -0.5)):
        cyl((sx * 0.8, -0.1, 1.75), 0.06, 1.3, hexc("#c68b59"), rot=(1.2, 0, rz))
        sphere((sx * 0.8 + math.sin(rz) * 0.2, -0.1 - 0.55, 1.45), 0.11, hexc("#c68b59"))

def m_torch():
    cyl((0, 0, 0.8), 0.33, 1.6, hexc("#ffd166"), rough=0.35)
    for z in (0.35, 0.8, 1.25):
        torus((0, 0, z), 0.33, 0.035, hexc("#d9a43b"))
    cyl((0, 0, 1.95), 0.34, 0.7, hexc("#3d405b"), r2=0.68, rough=0.3)
    cyl((0, 0, 2.31), 0.62, 0.05, hexc("#fffbe0"), emit=6)
    box((0.35, 0, 0.95), (0.12, 0.2, 0.3), hexc("#ef476f"), bevel=0.04)

def m_pillow():
    box((0, 0, 0.55), (2.0, 1.55, 0.7), hexc("#b79cff"), bevel=0.33, rough=0.8)
    sphere((0, 0, 0.92), (0.12, 0.12, 0.05), hexc("#7d5fd6"))
    for x, y in ((-1.0, -0.78), (1.0, -0.78), (-1.0, 0.78), (1.0, 0.78)):
        sphere((x, y, 0.55), (0.12, 0.12, 0.12), hexc("#ffd166"))

def m_sprinkler():
    cyl((0, 0, 0.1), 0.65, 0.2, hexc("#8d99ae"))
    cyl((0, 0, 0.7), 0.15, 1.2, hexc("#3a86ff"))
    sphere((0, 0, 1.4), 0.5, hexc("#4cc9f0"), rough=0.25)
    for i in range(7):
        a = i * 2 * math.pi / 7
        cone_dir((0.4 * math.cos(a), 0.4 * math.sin(a), 1.5), (math.cos(a), math.sin(a), 0.7), 0.1, 0.3, hexc("#1d6fb8"))
        drop((0.95 * math.cos(a), 0.95 * math.sin(a), 1.55 - (i % 3) * 0.2), 0.1, hexc("#7dd3fc"), rough=0.1)
    tube([(0.6, 0, 0.18), (1.2, 0.2, 0.1), (1.7, -0.1, 0.12)], 0.1, hexc("#3a86ff"))

def m_spring():
    N = 140; pts = []
    for i in range(N + 1):
        t = i / N * 6 * 2 * math.pi
        pts.append((0.7 * math.cos(t), 0.7 * math.sin(t), 0.3 + 1.9 * i / N))
    tube(pts, 0.1, hexc("#ff9f1c"), metal=0.6, rough=0.28)
    cyl((0, 0, 0.18), 0.95, 0.14, hexc("#3d405b"))
    cyl((0, 0, 2.3), 0.95, 0.14, hexc("#3d405b"))

def m_freezer():
    box((0, 0, 1.4), (1.6, 1.3, 2.6), hexc("#eaf6ff"), bevel=0.16, rough=0.25)
    box((0, -0.67, 1.95), (1.45, 0.05, 0.03), hexc("#9ad0ec"), bevel=0.0)
    box((0.58, -0.7, 2.2), (0.1, 0.1, 0.6), hexc("#8d99ae"), bevel=0.03, metal=0.8, rough=0.3)
    box((0.58, -0.7, 1.3), (0.1, 0.1, 0.9), hexc("#8d99ae"), bevel=0.03, metal=0.8, rough=0.3)
    for x in (-0.6, 0.6):
        cyl((x, 0, 0.05), 0.1, 0.1, hexc("#5c6b7a"))
    for i, (x, y, z, r) in enumerate([(-0.3, 0, 2.9, 0.2), (0.2, 0.1, 2.88, 0.17), (0.0, -0.2, 3.05, 0.14)]):
        box((x, y, z), (r * 2, r * 2, r * 2), hexc("#b8ecff"), rot=(0.3, 0.2, 0.5 + i), bevel=0.03, rough=0.05)

# ---------------- модели: чудо-свойства ----------------
def m_growing():
    cyl((0, 0, 0.3), 0.6, 0.6, hexc("#c1693c"), r2=0.45)
    cyl((0, 0, 0.62), 0.58, 0.05, hexc("#5b3a28"))
    tube([(0, 0, 0.6), (0.05, 0, 1.2), (0, 0.05, 1.8), (-0.05, 0, 2.3)], 0.07, hexc("#3a9d4a"))
    sphere((0.45, 0, 1.55), (0.5, 0.2, 0.12), hexc("#4ade80"), rot=(0, -0.5, 0), rough=0.4)
    sphere((-0.45, 0, 2.0), (0.5, 0.2, 0.12), hexc("#4ade80"), rot=(0, 0.5, 0), rough=0.4)
    sphere((0, 0, 2.45), (0.3, 0.3, 0.2), hexc("#22c55e"))

def m_inflatable():
    sphere((0, 0, 1.1), 1.0, hexc("#9bdcff"), rough=0.05, emit=0.1)
    sphere((-0.38, -0.65, 1.6), (0.2, 0.08, 0.32), hexc("#ffffff"), rot=(0, 0.5, 0), emit=1.5)
    sphere((0.9, -0.2, 0.5), 0.32, hexc("#b7e6ff"), rough=0.05)
    sphere((-0.85, -0.3, 2.0), 0.2, hexc("#b7e6ff"), rough=0.05)

def m_sticky():
    sphere((0, 0, 0.8), 0.85, hexc("#ffb703"), rough=0.08)
    cone_dir((0, 0, 1.25), (0, 0, 1), 0.55, 1.0, hexc("#ffb703"), rough=0.08)
    cyl((0, 0, 0.05), 1.3, 0.1, hexc("#fb8500"), rough=0.08, scale=(1, 0.9, 1))
    sphere((-0.35, -0.6, 1.15), (0.14, 0.08, 0.3), hexc("#fff3c4"), rot=(0, 0.5, 0), emit=1.2)
    drop((1.05, 0.2, 0.28), 0.18, hexc("#ffb703"), rough=0.08)

def m_icy():
    ic = hexc("#aee9ff")
    box((0, 0, 1.2), (0.9, 0.9, 1.5), ic, rot=(0, 0, math.pi / 4), bevel=0.03, rough=0.05, emit=0.25)
    cyl((0, 0, 2.2), 0.64, 0.7, ic, r2=0.0, verts=4, rot=(0, 0, math.pi / 4), rough=0.05, emit=0.25, smooth=False)
    cyl((0, 0, 0.15), 0.64, 0.4, ic, r2=0.0, verts=4, rot=(math.pi, 0, math.pi / 4), rough=0.05, emit=0.25, smooth=False)
    for x, y, h in ((-0.9, -0.3, 0.9), (0.85, -0.2, 0.7)):
        cyl((x, y, h / 2 + 0.1), 0.3, h, ic, r2=0.0, verts=4, rough=0.05, emit=0.25, smooth=False)

def m_singing():
    pu = hexc("#8338ec")
    for x in (-0.7, 0.5):
        sphere((x, 0, 0.35), (0.55, 0.42, 0.38), pu, rot=(0, -0.35, 0), rough=0.3)
        cyl((x + 0.45, 0, 1.55), 0.07, 2.4, pu)
    box((0.25, 0, 2.7), (1.4, 0.16, 0.34), pu, rot=(0, -0.12, 0), bevel=0.05)
    sphere((-0.85, -0.2, 0.55), (0.1, 0.05, 0.05), hexc("#ffffff"), emit=1.5)

def m_glowing():
    poly(star_pts(1.3, 0.55), hexc("#ffe14d"), thick=0.45, bevel=0.1, rough=0.25, emit=3.0)
    for x, z, r in ((1.2, 1.0, 0.1), (-1.25, -0.9, 0.12), (-1.0, 1.1, 0.08)):
        sphere((x, 0, z), r, hexc("#fff7b0"), emit=4)

def m_bouncy():
    sphere((0, 0, 1.0), 1.0, hexc("#ff4d6d"), rough=0.2)
    torus((0, 0, 1.0), 1.0, 0.07, hexc("#ffffff"), rot=(math.pi / 2, 0, 0))
    torus((0, 0, 1.0), 1.0, 0.07, hexc("#ffffff"), rot=(math.pi / 2, 0, math.pi / 2))
    cyl((0, 0, 0.0), 0.9, 0.04, hexc("#8d99ae"), scale=(1, 0.5, 1))
    for k in range(3):
        tube([(1.15 + k * 0.0, 0, 0.9 + k * 0.5), (1.5, 0, 1.2 + k * 0.5)], 0.04, hexc("#ffd166"))

def m_whirling():
    cols = ["#9be7ff", "#6cc3ec", "#9be7ff", "#6cc3ec", "#9be7ff", "#6cc3ec", "#9be7ff"]
    for i in range(7):
        torus((0.08 * math.sin(i), 0, 0.2 + i * 0.36), 0.25 + i * 0.16, 0.13, hexc(cols[i]), rough=0.3)
    sphere((0.5, -0.9, 2.6), 0.12, hexc("#ffffff"), emit=1.5)

# ---------------- модели: жители ----------------
def m_hedgehog():
    random.seed(3)
    BR, FACE, SP = hexc("#9a6b45"), hexc("#f3d2a8"), hexc("#4e3322")
    sphere((0, 0, 0.9), (1.25, 1.0, 0.95), BR)
    n = 0
    while n < 150:
        d = Vector((random.uniform(-1, 0.25), random.uniform(-1, 1), random.uniform(-0.15, 1)))
        if d.length < 0.2:
            continue
        d.normalize()
        p = Vector((d.x * 1.2, d.y * 0.95, 0.9 + d.z * 0.9))
        cone_dir(p, d, 0.11, 0.42, SP if n % 3 else hexc("#6b4630"))
        n += 1
    sphere((1.0, 0, 0.75), (0.65, 0.58, 0.52), FACE)
    sphere((1.62, 0, 0.7), (0.2, 0.2, 0.17), hexc("#2b2d42"), rough=0.2)
    for s in (-1, 1):
        eye((1.35, 0.27 * s, 1.0), 0.12, (1, 0.25 * s, 0))
        sphere((1.3, 0.42 * s, 0.7), (0.12, 0.08, 0.09), hexc("#ff9aa2"))
        sphere((0.85, 0.42 * s, 1.3), (0.15, 0.12, 0.17), FACE)
        sphere((0.55, 0.5 * s, 0.13), (0.28, 0.17, 0.13), FACE)
        sphere((-0.5, 0.5 * s, 0.13), (0.28, 0.17, 0.13), FACE)

def m_snowman():
    W = hexc("#f4fbff")
    sphere((0, 0, 1.0), 1.0, W, rough=0.7); sphere((0, 0, 2.4), 0.75, W, rough=0.7); sphere((0, 0, 3.4), 0.56, W, rough=0.7)
    cone_dir((0, -0.5, 3.35), (0, -1, -0.12), 0.1, 0.55, hexc("#ff8c1a"))
    for s in (-1, 1):
        eye((0.21 * s, -0.46, 3.55), 0.09, (0, -1, 0))
        sphere((0.34 * s, -0.5, 3.3), (0.1, 0.05, 0.07), hexc("#ff9aa2"))
        tube([(0.5 * s, -0.4, 2.5), (0.95 * s, -0.4, 2.9), (1.25 * s, -0.4, 3.35)], 0.05, hexc("#6b4630"))
    for i in range(7):
        a = math.pi * 1.1 + i * 0.2
        sphere((0.18 * math.cos(a * 1.7) * 0.0 + (i - 3) * 0.075, -0.53 + 0.0, 3.2 - 0.07 * (1 - abs(i - 3) / 3.0) * 0.0 - 0.1 * (1 - ((i - 3) / 3.0) ** 2) + 0.05), 0.03, hexc("#2b2d42"))
    for z, y in ((2.7, -0.72), (2.4, -0.75), (2.1, -0.72)):
        sphere((0, y, z), 0.07, hexc("#2b2d42"))
    torus((0, 0, 2.9), 0.5, 0.15, hexc("#ef476f"), rough=0.8)
    box((0.35, -0.45, 2.55), (0.22, 0.12, 0.7), hexc("#ef476f"), rot=(0.2, 0, 0.1), bevel=0.04, rough=0.8)
    # панама и очки — пляжный снеговик
    cyl((0, 0, 3.85), 0.7, 0.06, hexc("#ffd166"), rough=0.7)
    cyl((0, 0, 4.05), 0.38, 0.4, hexc("#ffd166"), rough=0.7)
    torus((0, 0, 3.97), 0.39, 0.05, hexc("#ef476f"))

def m_seal():
    G, L = hexc("#7f93a8"), hexc("#e9eef2")
    sphere((0, 0, 0.8), (1.6, 0.95, 0.85), G, rough=0.4)
    sphere((0.35, 0, 0.55), (1.2, 0.8, 0.55), L, rough=0.5)
    sphere((1.25, 0, 1.35), (0.62, 0.58, 0.55), G, rough=0.4)
    sphere((1.62, 0, 1.2), (0.3, 0.32, 0.26), L)
    sphere((1.88, 0, 1.28), (0.1, 0.12, 0.09), hexc("#2b2d42"), rough=0.2)
    for s in (-1, 1):
        eye((1.55, 0.3 * s, 1.55), 0.13, (1, 0.3 * s, 0))
        sphere((0.8, 0.85 * s, 0.45), (0.42, 0.16, 0.12), G, rot=(0, 0, 0.5 * s))
        sphere((-1.7, 0.3 * s, 0.45), (0.42, 0.2, 0.08), G, rot=(0, 0, 0.5 * s))
        for k in (-1, 0, 1):
            tube([(1.8, 0.18 * s, 1.18 + k * 0.05), (1.95, 0.55 * s, 1.2 + k * 0.12)], 0.012, hexc("#ffffff"))
    sphere((-1.4, 0, 0.35), (0.35, 0.3, 0.22), G)

# ---------------- модели: декорации ----------------
def m_apple():
    sphere((0, 0, 0.9), (1.0, 1.0, 0.9), hexc("#ef233c"), rough=0.2)
    sphere((0, 0, 1.0), (0.25, 0.25, 0.1), hexc("#c1121f"))
    tube([(0, 0, 1.7), (0.05, 0, 1.95), (0.15, 0, 2.15)], 0.06, hexc("#5b3a28"))
    sphere((0.4, 0, 2.0), (0.38, 0.16, 0.08), hexc("#3fbf5f"), rot=(0, -0.5, 0))
    sphere((-0.35, -0.7, 1.3), (0.14, 0.06, 0.28), hexc("#ffffff"), rot=(0, 0.4, 0), emit=1.2)

def m_tree():
    cyl((0, 0, 1.3), 0.45, 2.6, hexc("#8a5a3c"), r2=0.3)
    for x, y, z, r, c in ((0, 0, 3.3, 1.5, "#3fbf5f"), (-1.0, 0.1, 2.9, 1.1, "#35a853"), (1.0, -0.1, 3.0, 1.15, "#4ccf6d"), (0.1, 0.1, 4.3, 1.05, "#44c466")):
        sphere((x, y, z), r, hexc(c), rough=0.7)

def m_boat(hull="#ef476f", sail="#fff6dd"):
    box((0, 0, 0.35), (2.2, 0.9, 0.5), hexc(hull), bevel=0.2, rough=0.35)
    box((0, -0.46, 0.5), (2.0, 0.04, 0.1), hexc("#fff6dd"), bevel=0.0)
    cyl((0, 0, 1.4), 0.05, 2.2, hexc("#5b3a28"))
    poly([(0.08, 0, 0.7), (1.0, 0, 0.7), (0.08, 0, 2.4)], hexc(sail), thick=0.06, rough=0.7)
    poly([(-0.08, 0, 0.8), (-0.8, 0, 0.8), (-0.08, 0, 2.0)], hexc(hull), thick=0.06, rough=0.7)
    sphere((0, 0, 2.55), 0.09, hexc("#ffd166"))

def m_sun():
    sphere((0, 0, 0), 1.0, hexc("#ffd23f"), emit=2.2, rough=0.5)
    for i in range(12):
        a = i * math.pi / 6
        cone_dir((1.15 * math.cos(a), 0, 1.15 * math.sin(a)), (math.cos(a), 0, math.sin(a)), 0.2, 0.7, hexc("#ffb703"), emit=1.5)
    for s in (-1, 1):
        sphere((0.35 * s, -0.95, 0.2), (0.1, 0.05, 0.14), hexc("#7a3e00"))
    tube([(-0.3 + 0.6 * i / 8, -0.97, -0.25 - 0.14 * math.sin(i / 8 * math.pi)) for i in range(9)], 0.04, hexc("#7a3e00"))

# ---------------- «острова-диорамы» ----------------
def m_ground_hill():
    cyl((0, 0, -0.4), 1, 0.8, hexc("#8a5a3c"), verts=64, scale=(3.2, 0.95, 1))
    cyl((0, 0, 0.05), 1, 0.3, hexc("#5fd068"), verts=64, scale=(3.25, 0.98, 1), rough=0.8)
    random.seed(5)
    for i in range(9):
        sphere((random.uniform(-2.7, 2.7), random.uniform(-0.6, 0.6), 0.2), (random.uniform(.3, .6), random.uniform(.2, .35), 0.12), hexc("#74dd7b"), rough=0.8)
    for i in range(14):
        x, y = random.uniform(-2.9, 2.9), random.uniform(-0.75, 0.75)
        sphere((x, y, 0.32), 0.07, hexc(random.choice(["#ffd166", "#ff8fab", "#ffffff", "#c77dff"])))

def m_ground_beach():
    cyl((0, 0, -0.45), 1, 0.2, hexc("#7fd0ee"), verts=64, scale=(3.45, 1.0, 1), rough=0.15)
    cyl((0, 0, -0.33), 1, 0.07, hexc("#ffffff"), verts=64, scale=(3.28, 0.97, 1), rough=0.8)
    cyl((0, 0, -0.15), 1, 0.4, hexc("#e8c97a"), verts=64, scale=(3.15, 0.9, 1), rough=0.9)
    cyl((0, 0, 0.08), 1, 0.12, hexc("#f6dea0"), verts=64, scale=(3.1, 0.88, 1), rough=0.9)
    random.seed(8)
    for i in range(12):
        sphere((random.uniform(-2.6, 2.6), random.uniform(-0.6, 0.6), 0.16), (random.uniform(.1, .2), random.uniform(.08, .14), .06), hexc(random.choice(["#d9b25a", "#c9ada7", "#fff1e0"])))

def m_ground_pier():
    random.seed(11)
    for x in (-2.7, -0.9, 0.9, 2.7):
        for y in (-0.55, 0.55):
            cyl((x, y, -0.5), 0.14, 1.2, hexc("#4a3426"))
    for i in range(9):
        shade = ["#b9854f", "#a8743f", "#c4925a"][i % 3]
        box((-2.9 + i * 0.725, 0, 0.0), (0.68, 1.55, 0.2), hexc(shade), bevel=0.05, rough=0.8)
    for x in (-3.1, 3.1):
        cyl((x, -0.75, 0.55), 0.1, 1.0, hexc("#5b4636"))
    tube([(-3.1, -0.75, 0.9), (0, -0.75, 0.62), (3.1, -0.75, 0.9)], 0.04, hexc("#f4f1de"))


# ---------------- новые предметы ----------------
def m_rope():
    for i in range(4):
        torus((0.03 * i, 0, 0.16 + i * 0.27), 0.9, 0.15, hexc("#d9b26f"), rough=0.9)
    tube([(0.9, 0, 1.0), (1.4, -0.3, 0.6), (1.8, -0.1, 0.15), (2.2, 0.2, 0.15)], 0.15, hexc("#d9b26f"), rough=0.9)
    sphere((2.25, 0.2, 0.2), 0.2, hexc("#c49a55"), rough=0.9)

def m_sponge():
    box((0, 0, 0.55), (1.9, 1.2, 1.0), hexc("#ffd84d"), bevel=0.28, rough=0.95)
    box((0, 0, 1.12), (1.9, 1.2, 0.28), hexc("#2fbf71"), bevel=0.1, rough=0.95)
    random.seed(21)
    for i in range(9):
        sphere((random.uniform(-0.7, 0.7), -0.6, random.uniform(0.25, 0.9)), (0.13, 0.07, 0.13), hexc("#d9a400"))
    drop((1.15, -0.2, 0.1), 0.14, hexc("#7dd3fc"), rough=0.1)

def m_trampoline():
    torus((0, 0, 1.0), 1.45, 0.11, hexc("#ef476f"), rough=0.3)
    cyl((0, 0, 1.0), 1.43, 0.05, hexc("#3a86ff"), rough=0.6)
    torus((0, 0, 1.0), 0.8, 0.04, hexc("#ffffff"))
    for x, y in ((1.0, 1.0), (-1.0, 1.0), (1.0, -1.0), (-1.0, -1.0)):
        cyl((x, y, 0.5), 0.07, 1.0, hexc("#8d99ae"), metal=0.7, rough=0.3)
        sphere((x, y, 0.02), (0.16, 0.16, 0.06), hexc("#3d405b"))

def m_musicbox():
    box((0, 0, 0.5), (1.9, 1.2, 0.9), hexc("#b5651d"), bevel=0.1, rough=0.5)
    box((0, 0.62, 1.25), (1.9, 0.09, 0.9), hexc("#c9792a"), rot=(-0.35, 0, 0), bevel=0.04, rough=0.5)
    box((0, 0, 0.99), (1.5, 0.7, 0.05), hexc("#ffd166"), bevel=0.02, metal=0.9, rough=0.3)
    for i in range(7):
        box((-0.6 + i * 0.2, -0.05, 1.04), (0.07, 0.5, 0.04), hexc("#fff1b0"), bevel=0.0, metal=0.9, rough=0.3)
    tube([(0.95, 0, 0.5), (1.3, 0, 0.5), (1.3, -0.3, 0.5)], 0.05, hexc("#8d99ae"), metal=0.8)
    sphere((1.3, -0.32, 0.5), 0.12, hexc("#ffd166"), metal=0.8, rough=0.3)
    sphere((-0.3, 0, 1.55), (0.12, 0.1, 0.1), hexc("#8338ec"))
    cyl((-0.2, 0, 1.8), 0.025, 0.55, hexc("#8338ec"))

def m_tent():
    cyl((0, 0, 0.62), 1.25, 2.0, hexc("#ff9f1c"), rot=(0, -math.pi / 2, 0), verts=3, smooth=False, rough=0.8)
    poly([(-0.42, -1.03, 0.0), (0.42, -1.03, 0.0), (0.0, -1.03, 0.85)], hexc("#3d2b1f"), thick=0.04)
    tube([(0, 0, 1.8), (0, 0, 2.5)], 0.03, hexc("#5b4636"))
    poly([(0, 0, 2.5), (0.6, 0, 2.3), (0, 0, 2.1)], hexc("#ef476f"), thick=0.03)
    for x in (-0.9, 0.9):
        tube([(x, -1.0, 0.1), (x * 1.5, -1.6, 0.02)], 0.025, hexc("#f4f1de"))

# ---------------- новые чудо-свойства ----------------
def m_fluffy():
    random.seed(4)
    sphere((0, 0, 1.0), 0.95, hexc("#ffd6e8"), rough=1.0)
    for i in range(90):
        d = Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1))).normalized()
        sphere(Vector((0, 0, 1.0)) + d * 0.82, 0.3, hexc(random.choice(["#ffe3ef", "#ffcfe3", "#fff0f6"])), rough=1.0, seg=12)

def m_magnetic():
    pts = [(-0.7, 0, 0.55), (-0.7, 0, 1.3)] + [(0.7 * math.cos(t), 0, 1.3 + 0.7 * math.sin(t)) for t in [math.pi - i * math.pi / 14 for i in range(15)]] + [(0.7, 0, 1.3), (0.7, 0, 0.55)]
    tube(pts, 0.25, hexc("#3a86ff"), rough=0.3, metal=0.2)
    for x in (-0.7, 0.7):
        cyl((x, 0, 0.45), 0.27, 0.5, hexc("#e8eef2"), metal=0.8, rough=0.25)
    for k, w in enumerate((0.0, 0.25)):
        tube([(-0.7, w, 0.2), (-0.45, w, -0.35), (0, w, -0.55), (0.45, w, -0.35), (0.7, w, 0.2)], 0.03, hexc("#bde0ff"), emit=2)

def m_moon():
    R, r, cx = 1.0, 0.85, 0.45
    xi = (R * R - r * r + cx * cx) / (2 * cx); zi = math.sqrt(R * R - xi * xi)
    a0 = math.atan2(zi, xi)
    pts = []
    for i in range(31):
        a = a0 + (2 * math.pi - 2 * a0) * i / 30
        pts.append((R * math.cos(a), 0, 1.2 + R * math.sin(a)))
    b0 = math.atan2(zi, xi - cx)
    for i in range(31):
        a = (2 * math.pi - b0) - (2 * math.pi - 2 * b0) * i / 30
        pts.append((cx + r * math.cos(a), 0, 1.2 + r * math.sin(a)))
    poly(pts, hexc("#ffe27a"), thick=0.5, bevel=0.1, rough=0.4, emit=1.3)
    for x, z, rr in ((0.9, 2.2, 0.1), (1.1, 0.4, 0.08), (0.4, 2.55, 0.06)):
        sphere((x, 0, z), rr, hexc("#fff7b0"), emit=4)

def m_floating():
    torus((0, 0, 1.0), 1.0, 0.38, hexc("#ef476f"), rot=(math.pi / 2, 0, 0), rough=0.35)
    for i in range(4):
        a = i * math.pi / 2 + math.pi / 4
        box((math.cos(a), 0, 1.0 + math.sin(a)), (0.5, 0.82, 0.82), hexc("#ffffff"), rot=(0, -(a + math.pi / 2), 0), bevel=0.1, rough=0.35)
    tube([(math.cos(a) * 1.4, 0, 1.0 + math.sin(a) * 1.4) for a in [i * 2 * math.pi / 24 for i in range(25)]], 0.025, hexc("#f4f1de"))

# ---------------- новые жители и декорации ----------------
def m_penguin():
    D, W, O = hexc("#20304f"), hexc("#ffffff"), hexc("#ff9f1c")
    sphere((0, 0, 1.15), (0.85, 0.75, 1.15), D)
    sphere((0, -0.3, 1.05), (0.64, 0.5, 0.95), W)
    sphere((0, -0.02, 2.3), (0.62, 0.56, 0.56), D)
    sphere((0, -0.3, 2.25), (0.42, 0.3, 0.38), W)
    cone_dir((0, -0.55, 2.2), (0, -1, -0.15), 0.13, 0.4, O)
    for s in (-1, 1):
        eye((0.22 * s, -0.5, 2.4), 0.1, (0, -1, 0))
        sphere((0.86 * s, -0.05, 1.15), (0.13, 0.3, 0.55), D, rot=(0, 0.35 * s, 0))
        sphere((0.3 * s, -0.4, 0.06), (0.3, 0.42, 0.1), O)
        sphere((0.36 * s, -0.55, 2.15), (0.1, 0.06, 0.07), hexc("#ff9aa2"))
    torus((0, -0.02, 1.8), 0.5, 0.12, hexc("#3fbf5f"), rough=0.8)
    box((0.3, -0.45, 1.5), (0.2, 0.1, 0.55), hexc("#3fbf5f"), rot=(0.1, 0, 0.1), bevel=0.04, rough=0.8)

def m_bear():
    B, L = hexc("#8b5a3c"), hexc("#d9a77a")
    sphere((0, 0, 1.0), (1.0, 0.9, 1.0), B)
    sphere((0, -0.55, 0.95), (0.66, 0.4, 0.75), L)
    sphere((0, -0.05, 2.3), (0.82, 0.74, 0.7), B)
    sphere((0, -0.68, 2.15), (0.36, 0.3, 0.27), hexc("#e8c39a"))
    sphere((0, -0.93, 2.25), (0.11, 0.08, 0.08), hexc("#2b2d42"), rough=0.2)
    for s in (-1, 1):
        sphere((0.62 * s, 0.0, 2.9), 0.26, B); sphere((0.62 * s, -0.1, 2.9), 0.14, L)
        tube([(0.18 * s + x, -0.66, 2.42 - 0.06 * math.sin((x + 0.1) / 0.2 * math.pi)) for x in (-0.1, -0.05, 0, 0.05, 0.1)] if False else [(0.3 * s - 0.1, -0.64, 2.42), (0.3 * s, -0.66, 2.36), (0.3 * s + 0.1, -0.64, 2.42)], 0.03, hexc("#2b2d42"))
        sphere((1.0 * s, -0.25, 1.05), (0.3, 0.3, 0.56), B)
        sphere((0.58 * s, -0.75, 0.2), (0.4, 0.55, 0.3), B)
        sphere((0.58 * s, -1.05, 0.2), (0.22, 0.16, 0.2), L)
    cone_dir((0, 0.05, 2.85), (0.25, 0.2, 1), 0.5, 1.0, hexc("#3a86ff"))
    sphere((0.35, 0.3, 3.8), 0.17, hexc("#ffffff"), rough=1.0)

def m_mole():
    G, P = hexc("#6b6785"), hexc("#ff9aa2")
    sphere((0, 0, 0.95), (0.95, 0.85, 0.9), G, rough=0.8)
    sphere((0, -0.3, 1.25), (0.7, 0.6, 0.6), G, rough=0.8)
    cone_dir((0, -0.72, 1.2), (0, -1, -0.12), 0.26, 0.55, P)
    sphere((0, -1.28, 1.12), 0.15, P)
    for s in (-1, 1):
        eye((0.28 * s, -0.66, 1.55), 0.07, (0, -1, 0))
        sphere((0.85 * s, -0.5, 0.5), (0.4, 0.2, 0.3), P)
        for k in (-1, 0, 1):
            cone_dir((0.85 * s + 0.16 * k, -0.68, 0.48), (0.2 * k, -1, -0.1), 0.06, 0.28, hexc("#fff1e0"))
        sphere((0.35 * s, -0.3, 0.1), (0.3, 0.4, 0.1), P)
    sphere((0, -0.2, 1.88), (0.6, 0.55, 0.32), hexc("#ffd23f"))
    cyl((0, -0.3, 1.74), 0.78, 0.06, hexc("#ffd23f"), scale=(1, 0.9, 1))
    sphere((0, -0.75, 1.9), (0.14, 0.08, 0.1), hexc("#fff7b0"), emit=2)

def m_igloo():
    cyl((0, 0, -0.55), 1.9, 1.3, hexc("#f4fbff"), scale=(1, 0.9, 1), rough=0.6)
    sphere((0, 0, 0.1), (1.4, 1.3, 1.15), hexc("#ffffff"), rough=0.5)
    for z in (0.45, 0.9):
        torus((0, 0, z), 1.28 * math.sqrt(max(0.05, 1 - ((z - 0.1) / 1.15) ** 2)), 0.02, hexc("#bfe3f5"))
    cyl((0, -1.25, 0.32), 0.5, 1.0, hexc("#ffffff"), rot=(math.pi / 2, 0, 0), rough=0.5)
    cyl((0, -1.76, 0.3), 0.36, 0.04, hexc("#2b3a55"), rot=(math.pi / 2, 0, 0))

def m_cloud():
    W = hexc("#eef4fb")
    for x, z, r in ((-1.0, 1.4, 0.7), (-0.3, 1.8, 0.9), (0.5, 1.9, 0.85), (1.1, 1.5, 0.65), (0.0, 1.35, 0.9)):
        sphere((x, 0, z), r, W, rough=0.9)
    for x, z in ((-0.9, 0.5), (-0.2, 0.1), (0.5, 0.45), (1.0, -0.1), (0.1, -0.5)):
        drop((x, 0.0, z), 0.09, hexc("#5cb8ff"), rough=0.1)

def m_ground_floe():
    cyl((0, 0, -0.45), 1, 0.2, hexc("#6ec1e4"), verts=64, scale=(3.45, 1.0, 1), rough=0.15)
    cyl((0, 0, -0.33), 1, 0.07, hexc("#ffffff"), verts=64, scale=(3.3, 0.97, 1), rough=0.8)
    cyl((0, 0, -0.1), 1, 0.45, hexc("#bfe8ff"), verts=64, scale=(3.1, 0.9, 1), rough=0.2)
    cyl((0, 0, 0.14), 1, 0.12, hexc("#f4fbff"), verts=64, scale=(3.05, 0.88, 1), rough=0.6)
    random.seed(13)
    for i in range(7):
        sphere((random.uniform(-2.5, 2.5), random.uniform(-0.55, 0.55), 0.2), (random.uniform(.25, .5), random.uniform(.15, .3), .1), hexc("#ffffff"), rough=0.5)


# ---------------- волна 3: предметы ----------------
import bmesh
def dome(loc, sc, color, **kw):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=1, location=loc)
    o = active(); o.scale = sc
    bpy.ops.object.transform_apply(scale=True)
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(0, 0, 1), clear_inner=True)
    bm.to_mesh(o.data); bm.free()
    m = o.modifiers.new("s", "SOLIDIFY"); m.thickness = 0.05
    return fin(o, color, **kw)

def m_parachute():
    dome((0, 0, 1.9), (1.5, 1.5, 1.0), hexc("#ff7a45"), rough=0.6)
    torus((0, 0, 2.0), 1.0, 0.04, hexc("#ffffff"), rot=(0, 0, 0))
    for i in range(8):
        a = i * math.pi / 4
        tube([(1.5 * math.cos(a), 1.5 * math.sin(a), 1.9), (0, 0, 0.7)], 0.04, hexc("#5b4636"))
    box((0, 0, 0.45), (0.9, 0.9, 0.6), hexc("#8a5a3c"), bevel=0.12)
    sphere((0, 0, 2.9), 0.1, hexc("#ffd166"))

def m_rocket():
    cyl((0, 0, 1.3), 0.55, 2.0, hexc("#f4f1ff"), rough=0.3)
    cone_dir((0, 0, 2.3), (0, 0, 1), 0.55, 0.95, hexc("#ef476f"))
    torus((0, 0, 0.95), 0.56, 0.07, hexc("#ef476f"))
    sphere((0, -0.5, 1.7), (0.2, 0.1, 0.2), hexc("#6ec1e4"), rough=0.05)
    torus((0, -0.5, 1.7), 0.2, 0.05, hexc("#8d99ae"), rot=(math.pi / 2, 0, 0), metal=0.8)
    for k in range(3):
        a = math.pi / 2 + k * 2 * math.pi / 3
        box((0.75 * math.cos(a), 0.75 * math.sin(a), 0.6), (0.6, 0.08, 0.95), hexc("#ef476f"), rot=(0, 0, a), bevel=0.03)
    cone_dir((0, 0, 0.3), (0, 0, -1), 0.4, 0.9, hexc("#ff9f1c"), emit=3)
    cone_dir((0, 0, 0.3), (0, 0, -1), 0.22, 0.6, hexc("#ffe14d"), emit=4)

def m_mirror():
    torus((0, 0, 1.75), 0.9, 0.1, hexc("#ffd166"), rot=(math.pi / 2, 0, 0), metal=0.8, rough=0.25)
    cyl((0, 0, 1.75), 0.9, 0.06, hexc("#d7f1ff"), rot=(math.pi / 2, 0, 0), metal=1.0, rough=0.03)
    cyl((0, 0, 0.55), 0.1, 1.2, hexc("#ffd166"), metal=0.8, rough=0.25)
    sphere((0, 0, -0.05), 0.16, hexc("#ffd166"), metal=0.8, rough=0.25)
    sphere((-0.4, -0.08, 2.1), (0.1, 0.02, 0.3), hexc("#ffffff"), rot=(0, 0.5, 0), emit=1.5)

def m_shiny():
    cyl((0, 0, 1.55), 0.95, 1.1, hexc("#d9f1ff"), r2=0.0, verts=8, smooth=False, rough=0.02, emit=0.2)
    cyl((0, 0, 0.45), 0.95, 1.1, hexc("#b8dcff"), r2=0.0, verts=8, rot=(math.pi, 0, 0), smooth=False, rough=0.02, emit=0.2)
    for x, z, r in ((1.3, 1.9, 0.1), (-1.2, 0.3, 0.12), (-1.0, 1.9, 0.08), (1.1, 0.2, 0.07)):
        sphere((x, 0, z), r, hexc("#ffffff"), emit=5)

def m_wet():
    drop((0, 0, 1.0), 1.0, hexc("#2ec5ff"), rough=0.02)
    sphere((-0.4, -0.6, 1.2), (0.14, 0.06, 0.34), hexc("#ffffff"), rot=(0, 0.4, 0), emit=1.8)
    torus((0, 0, 0.05), 1.4, 0.05, hexc("#bfeaff"))
    torus((0, 0, 0.05), 0.95, 0.04, hexc("#bfeaff"))

def m_hot():
    sphere((0, 0, 0.95), (0.85, 0.85, 0.95), hexc("#ff6a00"), emit=2.2, rough=0.5)
    cone_dir((0, 0, 1.4), (0, 0, 1), 0.75, 1.5, hexc("#ff6a00"), emit=2.2, rough=0.5)
    sphere((0, -0.2, 0.8), (0.5, 0.5, 0.6), hexc("#ffd23f"), emit=3.5)
    cone_dir((0, -0.1, 1.1), (0, 0, 1), 0.42, 0.9, hexc("#ffd23f"), emit=3.5)
    for x in (-0.5, 0.5):
        cyl((x, 0, 0.12), 0.13, 1.4, hexc("#5b3a28"), rot=(0, math.pi / 2, 0.3 * x))

# ---------------- волна 3: жители и декорации ----------------
def m_rabbit():
    S, F, P, O = hexc("#f4f6fb"), hexc("#ffffff"), hexc("#ffb3c1"), hexc("#ff9f1c")
    sphere((0, 0, 1.0), (0.85, 0.75, 1.0), S, rough=0.5)
    box((0, 0.6, 1.25), (0.7, 0.35, 0.9), hexc("#8d99ae"), bevel=0.1)
    box((0, -0.72, 1.25), (0.4, 0.05, 0.3), hexc("#ef476f"), bevel=0.02)
    torus((0, 0, 1.85), 0.75, 0.09, hexc("#c9d1d9"), metal=0.8, rough=0.3)
    sphere((0, -0.1, 2.35), (0.5, 0.46, 0.5), F)
    sphere((0, -0.5, 2.27), (0.07, 0.05, 0.05), P)
    for s in (-1, 1):
        sphere((0.2 * s, 0.0, 3.35), (0.14, 0.1, 0.62), F)
        sphere((0.2 * s, -0.06, 3.35), (0.07, 0.04, 0.45), P)
        eye((0.2 * s, -0.5, 2.45), 0.09, (0, -1, 0))
        sphere((0.35 * s, -0.05, 0.1), (0.3, 0.42, 0.12), O)
        sphere((0.9 * s, -0.1, 1.1), (0.2, 0.2, 0.5), S)
    sphere((0, -0.1, 2.35), 0.98, hexc("#cfefff"), rough=0.02, trans=1.0)

def m_snail():
    B = hexc("#e8c27a")
    sphere((0, 0, 0.38), (1.7, 0.55, 0.4), B, rough=0.6)
    sphere((1.5, 0, 0.8), (0.42, 0.4, 0.5), B, rough=0.6)
    for s in (-1, 1):
        tube([(1.5, 0.15 * s, 1.15), (1.62, 0.3 * s, 1.65)], 0.05, B)
        eye((1.62, 0.3 * s, 1.72), 0.12, (1, 0, 0.0))
    sphere((1.85, 0, 0.75), (0.1, 0.12, 0.1), hexc("#ff9aa2"))
    ctr = (-0.3, 0, 1.45)
    tube([(ctr[0] + (0.12 + i * 0.1 * 0.055) * math.cos(i * 0.1), 0, ctr[2] + (0.12 + i * 0.1 * 0.055) * math.sin(i * 0.1)) for i in range(150)], 0.22, hexc("#ef476f"), rough=0.35)
    cyl((ctr[0], 0.1, ctr[2]), 0.95, 0.3, hexc("#c92e55"), rot=(math.pi / 2, 0, 0), rough=0.4)

def m_elephant():
    G, D, P = hexc("#9fb0c4"), hexc("#8496ab"), hexc("#ffb3c1")
    sphere((0, 0, 1.55), (1.35, 0.95, 1.0), G)
    for x, y in ((0.8, 0.5), (0.8, -0.5), (-0.8, 0.5), (-0.8, -0.5)):
        cyl((x, y, 0.55), 0.3, 1.1, D)
    sphere((1.5, 0, 2.15), (0.7, 0.65, 0.65), G)
    tube([(2.05, 0, 1.95), (2.5, 0, 1.5), (2.65, 0, 0.9), (2.45, 0, 0.55)], 0.2, G)
    for s in (-1, 1):
        sphere((1.3, 0.8 * s, 2.25), (0.55, 0.1, 0.62), G)
        sphere((1.34, 0.86 * s, 2.25), (0.4, 0.06, 0.48), P)
        eye((2.0, 0.3 * s, 2.35), 0.1, (1, 0.2 * s, 0))
    tube([(-1.3, 0, 1.6), (-1.7, 0, 1.2), (-1.8, 0, 0.8)], 0.07, D)
    sphere((-1.8, 0, 0.75), 0.12, D)

def m_station():
    cyl((0, 0, 1.2), 0.5, 2.2, hexc("#e8eef2"), rot=(0, math.pi / 2, 0), metal=0.3, rough=0.35)
    sphere((1.1, 0, 1.2), 0.55, hexc("#cfd8e2"), metal=0.3)
    sphere((-1.1, 0, 1.2), 0.55, hexc("#cfd8e2"), metal=0.3)
    for x in (-2.0, 2.0):
        box((x, 0, 1.2), (1.1, 0.05, 1.9), hexc("#1d3a8a"), bevel=0.02, metal=0.5, rough=0.3)
        tube([(x * 0.55, 0, 1.2), (x * 0.8, 0, 1.2)], 0.05, hexc("#8d99ae"))
    tube([(0, 0, 1.7), (0, 0, 2.0)], 0.04, hexc("#8d99ae"))
    cyl((0, -0.3, 1.75), 0.3, 0.05, hexc("#ffd166"), rot=(math.pi / 2, 0, 0), metal=0.8)
    sphere((0.6, -0.5, 1.3), (0.15, 0.05, 0.15), hexc("#6ec1e4"), emit=0.6)

def m_cake():
    cyl((0, 0, 0.45), 1.2, 0.9, hexc("#ffb3c1"), rough=0.7)
    cyl((0, 0, 1.15), 0.85, 0.55, hexc("#fff6dd"), rough=0.7)
    torus((0, 0, 0.9), 1.2, 0.08, hexc("#ffffff"))
    torus((0, 0, 1.42), 0.85, 0.07, hexc("#ef476f"))
    sphere((0, 0, 1.7), 0.2, hexc("#ef233c"), rough=0.2)
    for x, y in ((-0.35, 0.1), (0.35, 0.1), (0, -0.35)):
        cyl((x, y, 1.75), 0.05, 0.4, hexc("#6ec1e4"))
        sphere((x, y, 2.05), (0.06, 0.06, 0.1), hexc("#ffd23f"), emit=5)

def m_ground_moon():
    cyl((0, 0, -0.4), 1, 0.8, hexc("#6f7487"), verts=64, scale=(3.2, 0.95, 1))
    cyl((0, 0, 0.05), 1, 0.3, hexc("#c7cad6"), verts=64, scale=(3.25, 0.98, 1), rough=0.9)
    random.seed(17)
    for x, y, r in ((-2.0, 0.2, 0.55), (0.3, -0.35, 0.4), (1.9, 0.3, 0.6), (-0.6, 0.5, 0.3), (2.6, -0.4, 0.25)):
        cyl((x, y, 0.2), r, 0.03, hexc("#a9adbd"), scale=(1, 0.6, 1), rough=0.9)
        torus((x, y, 0.21), r, 0.045, hexc("#dfe1ea"), rot=(0, 0, 0)).scale = (1, 0.6, 1)
    for i in range(8):
        sphere((random.uniform(-2.8, 2.8), random.uniform(-0.7, 0.7), 0.22), (random.uniform(.08, .18), random.uniform(.06, .12), .08), hexc("#9aa0b3"), rough=0.9)


# ---------- волна 4 ----------
def m_kite():
    poly([(0, 1.7), (1.0, 0.5), (0, -1.1), (-1.0, 0.5)], hexc("#ff6b6b"), thick=0.08, bevel=0.02, rot=(math.pi / 2, 0, 0)) if False else None
    box((0, 0, 1.2), (1.5, 0.06, 1.5), hexc("#ff6b6b"), rot=(0, math.pi / 4, 0), bevel=0.02)
    box((0, -0.04, 1.2), (0.12, 0.05, 2.1), hexc("#ffd166"), bevel=0.01)
    box((0, -0.04, 1.2), (2.1, 0.05, 0.12), hexc("#ffd166"), bevel=0.01)
    tube([(0, 0, 0.1 + 0.18 * i) if False else (0.22 * math.sin(i * 1.3), 0, 0.1 - 0.0 * i + (0.1 - i * 0.14)) for i in range(7)], 0.025, hexc("#f4f1de"))
    for i, c in enumerate(("#4cc9f0", "#ffd166", "#06d6a0")):
        poly([(-0.18, 0.0), (0.18, 0.0), (0, 0.32)], hexc(c), thick=0.04, rot=(math.pi / 2, 0, 0)) if False else sphere((0.18 * (-1) ** i, 0, -0.1 - i * 0.28), (0.14, 0.04, 0.09), hexc(c))

def m_fan():
    for i in range(7):
        a = math.radians(-60 + i * 20)
        box((1.0 * math.sin(a), 0, 0.2 + 1.0 * math.cos(a)), (0.3, 0.05, 2.0), hexc("#ff9f1c" if i % 2 else "#ffd166"), rot=(0, a, 0), bevel=0.01)
    sphere((0, 0, 0.2), 0.13, hexc("#5b4636"))

def m_candle():
    cyl((0, 0, 0.8), 0.45, 1.6, hexc("#fff3d6"), rough=0.6)
    cyl((0, 0, 1.62), 0.04, 0.25, hexc("#3d405b"))
    sphere((0, 0, 1.95), (0.17, 0.17, 0.32), hexc("#ffb703"), emit=6)
    cyl((0, 0, 0.05), 0.75, 0.1, hexc("#6ec1e4"), metal=0.4)

def m_basket():
    cyl((0, 0, 0.8), 0.85, 1.6, hexc("#c98b4e"), r2=1.1, rough=0.8)
    for z in (0.35, 0.8, 1.25):
        torus((0, 0, z), 0.9 + z * 0.15, 0.04, hexc("#8a5a2b"))
    torus((0, 0, 1.6), 1.1, 0.07, hexc("#8a5a2b"))
    tube([(1.1 * math.cos(t), 0, 1.6 + 1.0 * math.sin(t)) for t in [i * math.pi / 14 for i in range(15)]], 0.06, hexc("#8a5a2b"))

def m_plunger():
    cyl((0, 0, 1.1), 0.08, 1.8, hexc("#c98b4e"))
    cyl((0, 0, 0.35), 0.75, 0.7, hexc("#ef476f"), r2=0.12, rough=0.35)

def m_bell():
    cyl((0, 0, 0.9), 0.35, 1.4, hexc("#ffd166"), r2=0.95, metal=0.8, rough=0.25)
    sphere((0, 0, 1.6), (0.36, 0.36, 0.3), hexc("#ffd166"), metal=0.8, rough=0.25)
    torus((0, 0, 1.95), 0.15, 0.04, hexc("#d9a43b"))
    sphere((0, 0, 0.1), 0.2, hexc("#d9a43b"), metal=0.8)

def m_ladder():
    for x in (-0.55, 0.55):
        cyl((x, 0, 1.2), 0.07, 2.4, hexc("#c98b4e"))
    for z in (0.3, 0.85, 1.4, 1.95):
        cyl((0, 0, z), 0.05, 1.1, hexc("#e0a96d"), rot=(0, math.pi / 2, 0))

def m_loud():
    cone_dir((0, 0, 0.4), (1, 0, 0.0), 0.25, 0.1, hexc("#ef476f")) if False else None
    cyl((0, 0, 1.0), 0.3, 0.9, hexc("#ef476f"), r2=0.9, rot=(0, math.pi / 2, 0), rough=0.3)
    cyl((-0.55, 0, 1.0), 0.25, 0.3, hexc("#3d405b"), rot=(0, math.pi / 2, 0))
    box((-0.3, 0, 0.5), (0.2, 0.15, 0.45), hexc("#3d405b"), bevel=0.03)
    for i, r in enumerate((0.5, 0.8, 1.1)):
        torus((0.7 + i * 0.3, 0, 1.0), r * 0.5, 0.03, hexc("#ffd166"), rot=(0, math.pi / 2, 0))

def m_long():
    box((0, 0, 1.2), (0.35, 0.18, 2.6), hexc("#ffd166"), bevel=0.04)
    for i in range(10):
        box((0.12, -0.1, 0.0 + i * 0.26), (0.18 if i % 5 else 0.3, 0.03, 0.03), hexc("#3d405b"), bevel=0.0)
    cone_dir((0, 0, 2.5), (0, 0, 1), 0.28, 0.5, hexc("#ef476f"))
    cone_dir((0, 0, -0.1), (0, 0, -1), 0.28, 0.5, hexc("#ef476f"))

def m_sweet():
    cyl((0, 0, 0.7), 0.05, 1.4, hexc("#f4f1de"))
    cyl((0, 0, 1.75), 0.8, 0.22, hexc("#ff5d8f"), rot=(math.pi / 2, 0, 0), rough=0.2)
    for r, c in ((0.55, "#ffffff"), (0.3, "#ff5d8f")):
        torus((0, -0.12, 1.75), r, 0.05, hexc(c), rot=(math.pi / 2, 0, 0))

def m_sea():
    drop((0, 0, 1.1), 1.3, hexc("#3a86ff"), rough=0.12)
    for k in range(7):
        a = k * 2 * math.pi / 7
        sphere((0.95 * math.cos(a), 0.95 * math.sin(a), 0.15), (0.38, 0.38, 0.2), hexc("#ffffff"), rough=0.3)

def m_rubber():
    sphere((0, 0, 0.8), (0.75, 0.6, 0.65), hexc("#ffd23f"), rough=0.2)
    sphere((0.55, 0, 1.5), 0.42, hexc("#ffd23f"), rough=0.2)
    cone_dir((0.95, 0, 1.45), (1, 0, 0), 0.17, 0.3, hexc("#ff7b00"))
    eye((0.82, 0.22, 1.6), 0.07, (1, 0.3, 0))
    eye((0.82, -0.22, 1.6), 0.07, (1, -0.3, 0))
    sphere((-0.4, 0, 1.0), (0.35, 0.12, 0.25), hexc("#f2b705"), rot=(0, 0.3, 0))

# имя -> (функция, размер, ортомасштаб, возвышение камеры, нормировать, поворот)
def spec(fn, w=320, h=320, ortho=3.5, elev=62, norm=True, rz=-28):
    return dict(fn=fn, w=w, h=h, ortho=ortho, elev=elev, norm=norm, rz=rz)

MODELS = {}
ELEV = dict(umbrella=22, bucket=35, balloon=12, magnet=18, dryer=25, drum=35, torch=22, pillow=40, sprinkler=28, spring=22, freezer=18)
for n in ["umbrella", "bucket", "balloon", "magnet", "dryer", "drum", "torch", "pillow", "sprinkler", "spring", "freezer"]:
    MODELS["base_" + n] = spec(globals()["m_" + n], ortho=3.0, elev=ELEV[n])
for n in ["growing", "inflatable", "sticky", "icy", "singing", "glowing", "bouncy", "whirling"]:
    MODELS["mod_" + n] = spec(globals()["m_" + n], ortho=3.0, elev=(8 if n in ("glowing", "singing") else 24), rz=-12)
MODELS["res_hedgehog"] = spec(m_hedgehog, 400, 360, 3.0, 28, True, -30)
MODELS["res_snowman"] = spec(m_snowman, 360, 440, 3.3, 14, True, 8)
MODELS["res_seal"] = spec(m_seal, 440, 340, 3.0, 26, True, -32)
MODELS["prop_apple"] = spec(m_apple, 200, 200, 3.0, 20, True, 0)
MODELS["prop_tree"] = spec(m_tree, 420, 460, 3.2, 18, True, 0)
MODELS["prop_sun"] = spec(m_sun, 300, 300, 3.0, 0, True, 0)
MODELS["prop_boat_red"] = spec(lambda: m_boat("#ef476f"), 300, 280, 3.0, 22, True, -22)
MODELS["prop_boat_yellow"] = spec(lambda: m_boat("#ffb703", "#e8f6ff"), 300, 280, 3.0, 22, True, 22)
MODELS["fx_star"] = spec(m_glowing, 160, 160, 3.0, 0, True, 0)
MODELS["ground_hill"] = spec(m_ground_hill, 1200, 380, 8.3, 52, False, 0)
MODELS["ground_beach"] = spec(m_ground_beach, 1200, 380, 8.5, 52, False, 0)
MODELS["ground_pier"] = spec(m_ground_pier, 1200, 380, 8.3, 52, False, 0)


for n, e in (("rope", 28), ("sponge", 28), ("trampoline", 30), ("musicbox", 28), ("tent", 22)):
    MODELS["base_" + n] = spec(globals()["m_" + n], ortho=3.0, elev=e)
MODELS["mod_fluffy"] = spec(m_fluffy, ortho=3.0, elev=20, rz=0)
MODELS["mod_magnetic"] = spec(m_magnetic, ortho=3.0, elev=16, rz=-12)
MODELS["mod_quiet"] = spec(m_moon, ortho=3.0, elev=6, rz=-12)
MODELS["mod_floating"] = spec(m_floating, ortho=3.0, elev=14, rz=-10)
MODELS["res_penguin"] = spec(m_penguin, 360, 440, 3.3, 14, True, 8)
MODELS["res_bear"] = spec(m_bear, 360, 440, 3.3, 14, True, 6)
MODELS["res_mole"] = spec(m_mole, 400, 360, 3.1, 18, True, -12)
MODELS["prop_igloo"] = spec(m_igloo, 380, 300, 3.1, 24, True, -10)
MODELS["prop_moon"] = spec(m_moon, 240, 240, 3.0, 0, True, 0)
MODELS["prop_cloud"] = spec(m_cloud, 400, 300, 3.1, 8, True, 0)
MODELS["ground_floe"] = spec(m_ground_floe, 1200, 380, 8.5, 52, False, 0)


for n, e in (("parachute", 22), ("rocket", 18), ("mirror", 14)):
    MODELS["base_" + n] = spec(globals()["m_" + n], ortho=3.0, elev=e)
MODELS["base_boat"] = spec(lambda: m_boat("#3a86ff"), ortho=3.0, elev=22, rz=-22)
MODELS["mod_shiny"] = spec(m_shiny, ortho=3.0, elev=16, rz=-12)
MODELS["mod_wet"] = spec(m_wet, ortho=3.0, elev=22, rz=0)
MODELS["mod_hot"] = spec(m_hot, ortho=3.0, elev=14, rz=-8)
MODELS["res_rabbit"] = spec(m_rabbit, 360, 440, 3.3, 14, True, 8)
MODELS["res_snail"] = spec(m_snail, 440, 340, 3.0, 12, True, -22)
MODELS["res_elephant"] = spec(m_elephant, 440, 380, 3.2, 16, True, -28)
MODELS["prop_station"] = spec(m_station, 380, 300, 3.2, 10, True, -8)
MODELS["prop_cake"] = spec(m_cake, 300, 300, 3.0, 24, True, 0)
MODELS["ground_moon"] = spec(m_ground_moon, 1200, 380, 8.3, 52, False, 0)

for n, e in (("kite", 14), ("fan", 20), ("candle", 20), ("basket", 22), ("plunger", 26), ("bell", 20), ("ladder", 16)):
    MODELS["base_" + n] = spec(globals()["m_" + n], ortho=3.0, elev=e)
for n, e in (("loud", 18), ("long", 12), ("sweet", 14), ("sea", 24), ("rubber", 18)):
    MODELS["mod_" + n] = spec(globals()["m_" + n], ortho=3.0, elev=e, rz=-12)

# ---------------- рендер ----------------
def setup_scene(sp):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mats.clear(); parts.clear()
    sc = bpy.context.scene
    for eng in ("CYCLES",):  # Eevee падает на некоторых видеодрайверах; Cycles на CPU надёжнее
        try:
            sc.render.engine = eng
            break
        except TypeError:
            continue
    sc.render.resolution_x, sc.render.resolution_y = sp["w"], sp["h"]
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.view_settings.view_transform = "Standard"
    try:
        sc.eevee.taa_render_samples = 48
    except Exception:
        pass
    if sc.render.engine == "CYCLES":
        sc.cycles.device = "CPU"; sc.cycles.samples = 40; sc.cycles.use_denoising = True
    w = bpy.data.worlds.new("w"); sc.world = w
    try:
        w.use_nodes = True
    except Exception:
        pass
    bg = w.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.85, 0.9, 1, 1); bg.inputs["Strength"].default_value = 0.6
    return sc

def render(name, sp):
    sc = setup_scene(sp)
    sp["fn"]()
    bpy.context.view_layer.update()
    root = bpy.data.objects.new("root", None); bpy.context.collection.objects.link(root)
    for o in parts:
        o.parent = root
    dg = bpy.context.evaluated_depsgraph_get()
    lo = Vector((1e9, 1e9, 1e9)); hi = Vector((-1e9, -1e9, -1e9))
    for o in parts:
        ev = o.evaluated_get(dg)
        for c in ev.bound_box:
            v = o.matrix_world @ Vector(c)
            lo = Vector(map(min, lo, v)); hi = Vector(map(max, hi, v))
    center = (lo + hi) / 2
    if sp["norm"]:
        k = 2.2 / max(hi - lo)
        root.matrix_world = Matrix.Rotation(math.radians(sp["rz"]), 4, "Z") @ Matrix.Scale(k, 4) @ Matrix.Translation(-center)
    cam_d = bpy.data.cameras.new("cam"); cam_d.type = "ORTHO"; cam_d.ortho_scale = sp["ortho"]
    cam = bpy.data.objects.new("cam", cam_d); bpy.context.collection.objects.link(cam)
    e = math.radians(sp["elev"])
    cam.location = (0, -9 * math.cos(e), 9 * math.sin(e))
    cam.rotation_euler = (math.pi / 2 - e, 0, 0)
    sc.camera = cam
    sun = bpy.data.lights.new("sun", "SUN"); sun.energy = 2.4; sun.angle = math.radians(12)
    so = bpy.data.objects.new("sun", sun); bpy.context.collection.objects.link(so)
    so.rotation_euler = (math.radians(48), 0, math.radians(28))
    fill = bpy.data.lights.new("fill", "AREA"); fill.energy = 260; fill.size = 6; fill.color = (0.75, 0.85, 1)
    fo = bpy.data.objects.new("fill", fill); bpy.context.collection.objects.link(fo)
    fo.location = (-5, -5, 3); fo.rotation_euler = (math.radians(65), 0, math.radians(-45))
    sc.render.filepath = f"{OUT}/{name}.png"
    bpy.ops.render.render(write_still=True)
    print("RENDERED", name)

for name, sp in MODELS.items():
    if ONLY and name not in ONLY:
        continue
    try:
        render(name, dict(sp))
    except Exception as ex:
        print("FAILED", name, repr(ex))
