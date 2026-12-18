"""
make.py -- builds the room from an empty Blender file.

    blender --background --python make.py

Writes room.blend and room.png (1920x1200) next to this file.
Everything (geometry, cloth, materials, light) is generated here.
No image files, no downloaded models.

Env overrides (for working previews):
    ROOM_RES=640        width of the render (height follows 16:10)
    ROOM_SAMPLES=64     Cycles samples
    ROOM_OUT=/path.png  where to write the picture
    ROOM_NOBLEND=1      skip writing room.blend
"""
import bpy, bmesh, math, random, os, sys, time
from mathutils import Vector, Matrix, Euler, noise
from mathutils.bvhtree import BVHTree

T0 = time.time()
HERE = os.path.dirname(os.path.abspath(__file__))
RES = int(os.environ.get("ROOM_RES", "1920"))
SAMPLES = int(os.environ.get("ROOM_SAMPLES", "512"))
OUT_PNG = os.environ.get("ROOM_OUT", os.path.join(HERE, "room.png"))
NOBLEND = bool(os.environ.get("ROOM_NOBLEND"))
ONLY = os.environ.get("ROOM_ONLY")  # debug: camera override name

def log(*a):
    print("[room %6.1fs]" % (time.time() - T0), *a, flush=True)

random.seed(1947)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
COLL = scene.collection

# ---------------------------------------------------------------------------
# Room dimensions (metres).  x: left wall (window) -> right wall
#                            y: camera wall -> back wall
W, D, H = 4.3, 4.7, 2.55
WIN_Y0, WIN_Y1 = 2.05, 3.25     # window opening on the left wall
WIN_Z0, WIN_Z1 = 0.88, 2.18

# ---------------------------------------------------------------------------
# node helpers

def nd(nt, typ, props=None, **ins):
    n = nt.nodes.new(typ)
    for k, v in (props or {}).items():
        setattr(n, k, v)
    for k, v in ins.items():
        key = k.replace("_", " ")
        sock = n.inputs[key]
        if isinstance(v, bpy.types.NodeSocket):
            nt.links.new(v, sock)
        else:
            sock.default_value = v
    return n

def link(nt, a, b):
    nt.links.new(a, b)

def setin(nt, sock, v):
    if isinstance(v, bpy.types.NodeSocket):
        nt.links.new(v, sock)
    else:
        sock.default_value = v

def math_(nt, op, a, b=0.0, clamp=False):
    n = nt.nodes.new("ShaderNodeMath")
    n.operation = op
    n.use_clamp = clamp
    setin(nt, n.inputs[0], a)
    setin(nt, n.inputs[1], b)
    return n.outputs[0]

def mixc(nt, fac, a, b, blend="MIX"):
    n = nt.nodes.new("ShaderNodeMix")
    n.data_type = "RGBA"
    n.blend_type = blend
    setin(nt, n.inputs[0], fac)
    setin(nt, n.inputs[6], a)
    setin(nt, n.inputs[7], b)
    return n.outputs[2]

def ramp(nt, fac, stops):
    """stops: list of (pos, (r,g,b,a))"""
    n = nt.nodes.new("ShaderNodeValToRGB")
    cr = n.color_ramp
    while len(cr.elements) > len(stops):
        cr.elements.remove(cr.elements[-1])
    while len(cr.elements) < len(stops):
        cr.elements.new(0.5)
    for el, (p, c) in zip(cr.elements, stops):
        el.position = p
        el.color = c if len(c) == 4 else (*c, 1.0)
    setin(nt, n.inputs[0], fac)
    return n.outputs[0]

def srgb(h):
    """hex -> linear rgba"""
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    lin = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return (*lin, 1.0)

def coord(nt, kind="Object"):
    tc = nt.nodes.get("TexCoord") or nt.nodes.new("ShaderNodeTexCoord")
    tc.name = "TexCoord"
    return tc.outputs[kind]

def new_mat(name):
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.name = "OUT"
    return m, nt, out

def principled(nt, **kw):
    return nd(nt, "ShaderNodeBsdfPrincipled", **kw)

def bump(nt, height, strength=0.2, distance=0.01, normal=None):
    b = nd(nt, "ShaderNodeBump", Strength=strength, Distance=distance)
    link(nt, height, b.inputs["Height"])
    if normal is not None:
        link(nt, normal, b.inputs["Normal"])
    return b.outputs[0]

def add_dust(m, amount=0.6, scale=1.0, color="#a49c90", even=0.0):
    """Wrap an existing material: a soft grey felt on surfaces that face up."""
    nt = m.node_tree
    out = nt.nodes["OUT"]
    old = out.inputs["Surface"].links[0].from_socket
    geo = nd(nt, "ShaderNodeNewGeometry")
    sep = nd(nt, "ShaderNodeSeparateXYZ", Vector=geo.outputs["Normal"])
    up = math_(nt, "POWER", math_(nt, "MAXIMUM", sep.outputs[2], 0.0), 3.0)
    nz = nd(nt, "ShaderNodeTexNoise", Vector=coord(nt), Scale=38.0 * scale, Detail=6.0, Roughness=0.65)
    nz2 = nd(nt, "ShaderNodeTexNoise", Vector=coord(nt), Scale=4.0 * scale, Detail=3.0)
    patchy = math_(nt, "MULTIPLY", math_(nt, "SUBTRACT", nz.outputs[0], 0.25), 1.9, clamp=True)
    broad = math_(nt, "MULTIPLY", math_(nt, "SUBTRACT", nz2.outputs[0], 0.2), 1.6, clamp=True)
    cover = math_(nt, "ADD", math_(nt, "MULTIPLY", math_(nt, "MULTIPLY", patchy, broad), 1.0 - even), even)
    fac = math_(nt, "MULTIPLY", math_(nt, "MULTIPLY", up, cover), amount, clamp=True)
    dust = principled(nt, Base_Color=srgb(color), Roughness=1.0, Sheen_Weight=0.6, Sheen_Roughness=0.6)
    dust.inputs["Specular IOR Level"].default_value = 0.2
    mix = nd(nt, "ShaderNodeMixShader", Fac=fac)
    link(nt, old, mix.inputs[1])
    link(nt, dust.outputs[0], mix.inputs[2])
    link(nt, mix.outputs[0], out.inputs["Surface"])
    return m

MATS = {}

def M(name):
    return MATS[name]

# ----------------------------------------------------------------- materials

def mat_simple(name, color, rough=0.5, metal=0.0, spec=0.5, coat=0.0, sheen=0.0, sss=0.0, bumpscale=0.0, bumpstr=0.1):
    m, nt, out = new_mat(name)
    p = principled(nt, Base_Color=srgb(color) if isinstance(color, str) else color,
                   Roughness=rough, Metallic=metal, Specular_IOR_Level=spec,
                   Coat_Weight=coat, Sheen_Weight=sheen, Subsurface_Weight=sss)
    if bumpscale:
        nz = nd(nt, "ShaderNodeTexNoise", Vector=coord(nt), Scale=bumpscale, Detail=8.0)
        link(nt, bump(nt, nz.outputs[0], bumpstr), p.inputs["Normal"])
    link(nt, p.outputs[0], out.inputs["Surface"])
    MATS[name] = m
    return m

def mat_wood(name, c_light, c_dark, scale=1.0, rough=0.35, coat=0.6, axis="X", rings=6.0, figure=1.0):
    """Varnished wood: stretched ring pattern along `axis` (object coords)."""
    m, nt, out = new_mat(name)
    co = coord(nt)
    # stretch coordinates so grain runs along the chosen axis
    s = {"X": (0.08, 1.0, 1.0), "Y": (1.0, 0.08, 1.0), "Z": (1.0, 1.0, 0.08)}[axis]
    mp = nd(nt, "ShaderNodeMapping", Vector=co, Scale=(s[0] * scale, s[1] * scale, s[2] * scale))
    warp = nd(nt, "ShaderNodeTexNoise", Vector=mp.outputs[0], Scale=2.0, Detail=4.0)
    wv = nd(nt, "ShaderNodeTexWave", props={"wave_type": "RINGS", "rings_direction": axis},
            Vector=mp.outputs[0], Scale=rings, Distortion=6.0 * figure, Detail=6.0, Detail_Scale=1.5, Detail_Roughness=0.6)
    fine = nd(nt, "ShaderNodeTexNoise", Vector=nd(nt, "ShaderNodeMapping", Vector=co,
              Scale=(s[0] * 40, s[1] * 40, s[2] * 40)).outputs[0], Scale=6.0, Detail=10.0)
    g = math_(nt, "MULTIPLY", wv.outputs["Fac"], 0.75)
    g = math_(nt, "ADD", g, math_(nt, "MULTIPLY", fine.outputs[0], 0.35))
    col = ramp(nt, g, [(0.25, srgb(c_dark)), (0.55, srgb(c_light)), (0.8, srgb(c_dark))])
    var = nd(nt, "ShaderNodeTexNoise", Vector=co, Scale=1.3, Detail=2.0)
    col = mixc(nt, math_(nt, "MULTIPLY", var.outputs[0], 0.35), col, srgb(c_dark), "MULTIPLY")
    rr = math_(nt, "ADD", rough, math_(nt, "MULTIPLY", fine.outputs[0], 0.15))
    p = principled(nt, Base_Color=col, Roughness=rr, Coat_Weight=coat, Coat_Roughness=0.12)
    link(nt, bump(nt, g, 0.05, 0.002), p.inputs["Normal"])
    link(nt, p.outputs[0], out.inputs["Surface"])
    MATS[name] = m
    return m

def mat_floor():
    m, nt, out = new_mat("floorboards")
    co = coord(nt)
    # boards run along y (toward the back wall)
    sw = nd(nt, "ShaderNodeSeparateXYZ", Vector=co)
    cmb = nd(nt, "ShaderNodeCombineXYZ", X=sw.outputs[1], Y=sw.outputs[0], Z=sw.outputs[2])
    br = nd(nt, "ShaderNodeTexBrick", props={"offset": 0.37, "offset_frequency": 1, "squash": 1.0},
            Vector=cmb.outputs[0], Color1=(1, 1, 1, 1), Color2=(0, 0, 0, 1), Mortar=(0, 0, 0, 1),
            Scale=1.0, Mortar_Size=0.0018, Mortar_Smooth=0.2, Bias=0.0, Brick_Width=1.35, Row_Height=0.115)
    # per-board random value comes out of Color (color1/color2 blend with bias)
    boardv = br.outputs["Color"]
    grain_mp = nd(nt, "ShaderNodeMapping", Vector=co, Scale=(1.0, 0.06, 1.0))
    wv = nd(nt, "ShaderNodeTexWave", props={"wave_type": "BANDS", "bands_direction": "X"},
            Vector=grain_mp.outputs[0], Scale=9.0, Distortion=9.0, Detail=5.0, Detail_Scale=1.0)
    fine = nd(nt, "ShaderNodeTexNoise", Vector=nd(nt, "ShaderNodeMapping", Vector=co, Scale=(30, 1.5, 30)).outputs[0],
              Scale=5.0, Detail=8.0)
    g = math_(nt, "ADD", math_(nt, "MULTIPLY", wv.outputs["Fac"], 0.6), math_(nt, "MULTIPLY", fine.outputs[0], 0.4))
    col = ramp(nt, g, [(0.2, srgb("#5a3a22")), (0.55, srgb("#9a6a40")), (0.85, srgb("#6b4428"))])
    bv = nd(nt, "ShaderNodeSeparateColor", Color=boardv)
    tint = ramp(nt, bv.outputs[0], [(0.0, srgb("#c8a888")), (1.0, srgb("#ffffff"))])
    col = mixc(nt, 1.0, col, tint, "MULTIPLY")
    # worn path: lighter, rougher wax in the middle of the room
    wearn = nd(nt, "ShaderNodeTexNoise", Vector=co, Scale=0.9, Detail=3.0)
    rough = math_(nt, "ADD", 0.22, math_(nt, "MULTIPLY", wearn.outputs[0], 0.35))
    p = principled(nt, Base_Color=col, Roughness=rough, Coat_Weight=0.35, Coat_Roughness=0.25)
    gap = math_(nt, "SUBTRACT", 1.0, br.outputs["Fac"])
    h = math_(nt, "ADD", math_(nt, "MULTIPLY", gap, -1.0), math_(nt, "MULTIPLY", g, 0.05))
    link(nt, bump(nt, h, 0.35, 0.003), p.inputs["Normal"])
    link(nt, p.outputs[0], out.inputs["Surface"])
    MATS["floorboards"] = m
    return m

def mat_wallpaper():
    m, nt, out = new_mat("wallpaper")
    co = coord(nt)
    sep = nd(nt, "ShaderNodeSeparateXYZ", Vector=co)
    # stripes run vertically: use horizontal coordinate (x on back wall, y on side walls)
    horiz = math_(nt, "ADD", sep.outputs[0], sep.outputs[1])
    st = math_(nt, "SINE", math_(nt, "MULTIPLY", horiz, 2 * math.pi / 0.095))
    st = math_(nt, "MULTIPLY", math_(nt, "ADD", st, 1.0), 0.5)
    st2 = math_(nt, "SINE", math_(nt, "MULTIPLY", horiz, 2 * math.pi / 0.0475 * 3))
    pattern = math_(nt, "ADD", math_(nt, "POWER", st, 8.0), math_(nt, "MULTIPLY", st2, 0.06))
    base = ramp(nt, pattern, [(0.0, srgb("#b9bc98")), (1.0, srgb("#d6d0ae"))])
    # little sprigs: voronoi dots between stripes
    vor = nd(nt, "ShaderNodeTexVoronoi", Vector=nd(nt, "ShaderNodeCombineXYZ", X=horiz, Y=sep.outputs[2]).outputs[0],
             Scale=14.0, Randomness=0.4)
    dots = math_(nt, "LESS_THAN", vor.outputs["Distance"], 0.07)
    base = mixc(nt, math_(nt, "MULTIPLY", dots, 0.0), base, srgb("#9a8a6a"))
    # age: yellowing + faint water mark
    age = nd(nt, "ShaderNodeTexNoise", Vector=co, Scale=0.6, Detail=4.0)
    base = mixc(nt, math_(nt, "MULTIPLY", age.outputs[0], 0.10), base, srgb("#c4ad82"), "MULTIPLY")
    paper = nd(nt, "ShaderNodeTexNoise", Vector=co, Scale=180.0, Detail=4.0)
    p = principled(nt, Base_Color=base, Roughness=0.78, Specular_IOR_Level=0.35)
    link(nt, bump(nt, paper.outputs[0], 0.06, 0.002), p.inputs["Normal"])
    link(nt, p.outputs[0], out.inputs["Surface"])
    MATS["wallpaper"] = m
    return m

def mat_paint(name, color, rough=0.32, chips=True):
    """Gloss paint: slightly orange-peel, with brush drag and a few knocks."""
    m, nt, out = new_mat(name)
    co = coord(nt)
    peel = nd(nt, "ShaderNodeTexNoise", Vector=co, Scale=140.0, Detail=2.0)
    drag = nd(nt, "ShaderNodeTexNoise", Vector=nd(nt, "ShaderNodeMapping", Vector=co, Scale=(60, 60, 4)).outputs[0],
              Scale=4.0, Detail=6.0)
    col = srgb(color)
    yel = nd(nt, "ShaderNodeTexNoise", Vector=co, Scale=2.0, Detail=2.0)
    colo = mixc(nt, math_(nt, "MULTIPLY", yel.outputs[0], 0.25), col, srgb("#cdbb8f"), "MULTIPLY")
    p = principled(nt, Base_Color=colo, Roughness=rough, Specular_IOR_Level=0.5)
    h = math_(nt, "ADD", math_(nt, "MULTIPLY", peel.outputs[0], 0.4), math_(nt, "MULTIPLY", drag.outputs[0], 0.6))
    link(nt, bump(nt, h, 0.08, 0.002), p.inputs["Normal"])
    link(nt, p.outputs[0], out.inputs["Surface"])
    MATS[name] = m
    return m

def mat_glass(name, color="#ffffff", rough=0.0, ior=1.47):
    m, nt, out = new_mat(name)
    p = principled(nt, Base_Color=srgb(color), Roughness=rough, IOR=ior, Transmission_Weight=1.0)
    link(nt, p.outputs[0], out.inputs["Surface"])
    MATS[name] = m
    return m

def mat_thin_glass(name, refl=0.06):
    """Window pane: lets the sun through (no caustic blocking), keeps a faint reflection."""
    m, nt, out = new_mat(name)
    tr = nd(nt, "ShaderNodeBsdfTransparent", Color=(0.97, 0.98, 0.97, 1))
    gl = nd(nt, "ShaderNodeBsdfGlossy", Roughness=0.02)
    fr = nd(nt, "ShaderNodeFresnel", IOR=1.52)
    smudge = nd(nt, "ShaderNodeTexNoise", Vector=coord(nt), Scale=12.0, Detail=6.0)
    f = math_(nt, "ADD", math_(nt, "MULTIPLY", fr.outputs[0], 0.35), math_(nt, "MULTIPLY", smudge.outputs[0], refl))
    mx = nd(nt, "ShaderNodeMixShader", Fac=f)
    link(nt, tr.outputs[0], mx.inputs[1]); link(nt, gl.outputs[0], mx.inputs[2])
    link(nt, mx.outputs[0], out.inputs["Surface"])
    MATS[name] = m
    return m

def mat_fabric(name, c1, c2=None, pattern=None, scale=1.0, sheen=0.8, rough=0.85, weave=320.0, sss=0.0):
    """Cloth with a woven bump.  pattern: None | 'stripe' | 'dots' | 'check' | 'paisley' | 'chenille'"""
    m, nt, out = new_mat(name)
    co = coord(nt)
    col = srgb(c1)
    sep = nd(nt, "ShaderNodeSeparateXYZ", Vector=co)
    if pattern == "stripe":
        d = math_(nt, "ADD", sep.outputs[0], sep.outputs[1])
        s = math_(nt, "SINE", math_(nt, "MULTIPLY", d, 2 * math.pi / (0.022 * scale)))
        f = math_(nt, "GREATER_THAN", s, 0.55)
        col = mixc(nt, f, col, srgb(c2))
    elif pattern == "dots":
        vor = nd(nt, "ShaderNodeTexVoronoi", Vector=co, Scale=110.0 / scale, Randomness=0.0)
        f = math_(nt, "LESS_THAN", vor.outputs["Distance"], 0.18)
        col = mixc(nt, f, col, srgb(c2))
    elif pattern == "check":
        a = math_(nt, "GREATER_THAN", math_(nt, "SINE", math_(nt, "MULTIPLY", sep.outputs[0], 2 * math.pi / (0.012 * scale))), 0.3)
        b = math_(nt, "GREATER_THAN", math_(nt, "SINE", math_(nt, "MULTIPLY", sep.outputs[1], 2 * math.pi / (0.012 * scale))), 0.3)
        f = math_(nt, "MULTIPLY", math_(nt, "ADD", a, b), 0.5)
        col = mixc(nt, f, col, srgb(c2))
    elif pattern == "paisley":
        nz = nd(nt, "ShaderNodeTexNoise", Vector=co, Scale=60.0 / scale, Detail=2.0, Distortion=2.5)
        vor = nd(nt, "ShaderNodeTexVoronoi", Vector=co, Scale=45.0 / scale)
        f = math_(nt, "GREATER_THAN", math_(nt, "ADD", nz.outputs[0], math_(nt, "MULTIPLY", vor.outputs[0], -0.35)), 0.42)
        col = mixc(nt, f, col, srgb(c2))
    wv1 = nd(nt, "ShaderNodeTexWave", props={"wave_type": "BANDS", "bands_direction": "X"}, Vector=co, Scale=weave * scale, Distortion=0.3)
    wv2 = nd(nt, "ShaderNodeTexWave", props={"wave_type": "BANDS", "bands_direction": "Y"}, Vector=co, Scale=weave * scale, Distortion=0.3)
    w = math_(nt, "MULTIPLY", wv1.outputs["Fac"], wv2.outputs["Fac"])
    fuzz = nd(nt, "ShaderNodeTexNoise", Vector=co, Scale=25.0, Detail=4.0)
    col = mixc(nt, math_(nt, "MULTIPLY", fuzz.outputs[0], 0.25), col, (0.5, 0.5, 0.5, 1), "MULTIPLY") if False else col
    p = principled(nt, Base_Color=col, Roughness=rough, Sheen_Weight=sheen, Sheen_Roughness=0.4,
                   Specular_IOR_Level=0.3, Subsurface_Weight=sss)
    link(nt, bump(nt, w, 0.25, 0.001), p.inputs["Normal"])
    link(nt, p.outputs[0], out.inputs["Surface"])
    MATS[name] = m
    return m

def mat_silk(name, c1, c2=None, pattern=None, scale=1.0):
    m = mat_fabric(name, c1, c2, pattern, scale=scale, sheen=0.3, rough=0.32, weave=900.0)
    p = [n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"][0]
    p.inputs["Anisotropic"].default_value = 0.6
    p.inputs["Specular IOR Level"].default_value = 0.55
    return m

def mat_emit(name, color, strength):
    m, nt, out = new_mat(name)
    e = nd(nt, "ShaderNodeEmission", Color=srgb(color), Strength=strength)
    link(nt, e.outputs[0], out.inputs["Surface"])
    MATS[name] = m
    return m

# ---------------------------------------------------------------- geometry

def obj(name, me, mat=None, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, smooth=False):
    ob = bpy.data.objects.new(name, me)
    COLL.objects.link(ob)
    ob.location = loc
    ob.rotation_euler = rot
    if mat is not None:
        mats = mat if isinstance(mat, (list, tuple)) else [mat]
        for mm in mats:
            me.materials.append(mm)
    if smooth and hasattr(me, "shade_smooth"):
        me.shade_smooth()
    if parent is not None:
        ob.parent = parent
    return ob

def bm_to_obj(name, bm, mat=None, loc=(0, 0, 0), rot=(0, 0, 0), smooth=False, parent=None):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    return obj(name, me, mat, loc, rot, parent, smooth)

def bevel(ob, w=0.004, seg=2):
    md = ob.modifiers.new("bevel", "BEVEL")
    md.width = w
    md.segments = seg
    md.limit_method = "ANGLE"
    md.angle_limit = math.radians(40)
    return ob

def subsurf(ob, lv=2):
    md = ob.modifiers.new("subd", "SUBSURF")
    md.levels = lv
    md.render_levels = lv
    return ob

def box(name, size, loc, mat, rot=(0, 0, 0), bev=0.004, parent=None, anchor="bottom"):
    sx, sy, sz = size
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= sx
        v.co.y *= sy
        v.co.z *= sz
        if anchor == "bottom":
            v.co.z += sz / 2
    ob = bm_to_obj(name, bm, mat, loc, rot, parent=parent)
    if bev:
        bevel(ob, bev)
    return ob

def cyl(name, r, h, loc, mat, rot=(0, 0, 0), verts=32, bev=0.0, parent=None, r2=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=verts, radius1=r,
                          radius2=r if r2 is None else r2, depth=h)
    for v in bm.verts:
        v.co.z += h / 2
    ob = bm_to_obj(name, bm, mat, loc, rot, parent=parent)
    me = ob.data
    for p in me.polygons:
        p.use_smooth = abs(p.normal.z) < 0.5
    if bev:
        bevel(ob, bev)
    return ob

def lathe(name, prof, loc, mat, rot=(0, 0, 0), segs=48, smooth=True, parent=None, subd=0):
    """prof: list of (r, z) points; revolved about local z."""
    bm = bmesh.new()
    verts = [bm.verts.new((max(r, 0.0), 0.0, z)) for r, z in prof]
    edges = [bm.edges.new((verts[i], verts[i + 1])) for i in range(len(verts) - 1)]
    bmesh.ops.spin(bm, geom=verts + edges, cent=(0, 0, 0), axis=(0, 0, 1), steps=segs,
                   angle=2 * math.pi, use_merge=True)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = bm_to_obj(name, bm, mat, loc, rot, smooth=smooth, parent=parent)
    if subd:
        subsurf(ob, subd)
    return ob

def tube(name, pts, radius, mat, res=10, loc=(0, 0, 0), rot=(0, 0, 0), kind="BEZIER", parent=None, caps=True, tilt=None):
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = radius
    cu.bevel_resolution = max(2, res // 4)
    cu.resolution_u = res
    cu.use_fill_caps = caps
    if kind == "BEZIER":
        sp = cu.splines.new("BEZIER")
        sp.bezier_points.add(len(pts) - 1)
        for bp, p in zip(sp.bezier_points, pts):
            bp.co = p
            bp.handle_left_type = bp.handle_right_type = "AUTO"
    else:
        sp = cu.splines.new("POLY")
        sp.points.add(len(pts) - 1)
        for bp, p in zip(sp.points, pts):
            bp.co = (*p, 1.0)
    ob = bpy.data.objects.new(name, cu)
    COLL.objects.link(ob)
    ob.location = loc
    ob.rotation_euler = rot
    if parent:
        ob.parent = parent
    if mat:
        cu.materials.append(mat)
    return ob

def text(name, body, size, loc, rot, mat, align="CENTER", extrude=0.0, spacing=1.0, parent=None):
    cu = bpy.data.curves.new(name, "FONT")
    cu.body = body
    cu.size = size
    cu.align_x = align
    cu.align_y = "CENTER"
    cu.extrude = extrude
    cu.space_line = spacing
    ob = bpy.data.objects.new(name, cu)
    COLL.objects.link(ob)
    ob.location = loc
    ob.rotation_euler = rot
    if parent:
        ob.parent = parent
    cu.materials.append(mat)
    return ob

def grid(name, nx, ny, sx, sy, mat=None, loc=(0, 0, 0)):
    bm = bmesh.new()
    bm.loops.layers.uv.new("UVMap")
    bmesh.ops.create_grid(bm, x_segments=nx, y_segments=ny, size=0.5, calc_uvs=True)
    for v in bm.verts:
        v.co.x *= sx
        v.co.y *= sy
    return bm_to_obj(name, bm, mat, loc)

def apply_mods(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev)
    old = ob.data
    ob.modifiers.clear()
    ob.data = me
    return ob

def deg(a):
    return math.radians(a)

R = deg

# ===========================================================================
# MATERIALS
# ===========================================================================
mat_floor()
mat_wallpaper()
mat_paint("gloss_white", "#e8e2d2", 0.28)
mat_paint("ceiling", "#e9e5da", 0.9)
mat_simple("plaster", "#ddd6c6", 0.9, bumpscale=40, bumpstr=0.05)
mat_wood("walnut", "#5e3a20", "#3a1e0e", scale=1.0, rough=0.3, coat=0.7, axis="X")
mat_wood("walnut_y", "#5e3a20", "#3a1e0e", scale=1.0, rough=0.3, coat=0.7, axis="Y")
mat_wood("walnut_z", "#5e3a20", "#3a1e0e", scale=1.0, rough=0.3, coat=0.7, axis="Z")
mat_wood("oak_pale", "#b08a5a", "#6d4f30", scale=1.5, rough=0.45, coat=0.3, axis="X")
mat_glass("glass")
mat_thin_glass("window_glass")
mat_simple("mirror", "#d8d8d4", 0.02, metal=1.0)
mat_simple("chrome", "#e6e6e6", 0.08, metal=1.0)
mat_simple("brass", "#c9a25a", 0.22, metal=1.0)
mat_simple("gold", "#f0c060", 0.12, metal=1.0)
mat_simple("steel_dull", "#9a9a98", 0.38, metal=1.0)
mat_simple("black_plastic", "#141414", 0.35)
mat_simple("cream_plastic", "#d9cfb6", 0.4)
mat_simple("china", "#f1eee6", 0.08, coat=0.6)
mat_simple("paper", "#ece6d6", 0.85, sss=0.05)
def mat_news():
    m, nt, out = new_mat("newsprint")
    co = coord(nt)
    sep = nd(nt, "ShaderNodeSeparateXYZ", Vector=co)
    lines = math_(nt, "GREATER_THAN", math_(nt, "SINE", math_(nt, "MULTIPLY", sep.outputs[1], 2 * math.pi / 0.006)), 0.1)
    cols_ = math_(nt, "GREATER_THAN", math_(nt, "SINE", math_(nt, "MULTIPLY", sep.outputs[0], 2 * math.pi / 0.07)), -0.85)
    words = nd(nt, "ShaderNodeTexNoise", Vector=nd(nt, "ShaderNodeMapping", Vector=co, Scale=(1.0, 8.0, 1.0)).outputs[0], Scale=90.0, Detail=1.0)
    ink = math_(nt, "MULTIPLY", math_(nt, "MULTIPLY", lines, cols_), math_(nt, "GREATER_THAN", words.outputs[0], 0.42))
    col = mixc(nt, math_(nt, "MULTIPLY", ink, 0.55), srgb("#cfc8b6"), srgb("#3a3a3a"))
    p = principled(nt, Base_Color=col, Roughness=0.9)
    link(nt, p.outputs[0], out.inputs["Surface"])
    MATS["newsprint"] = m
mat_news()
mat_simple("tissue", "#f6f4ee", 0.9, sss=0.3)
mat_simple("leather_black", "#0d0b0a", 0.28, coat=0.5, bumpscale=300, bumpstr=0.05)
mat_simple("leather_brown", "#3a2112", 0.5, bumpscale=250, bumpstr=0.08)
mat_simple("rubber", "#1c1a18", 0.7)
mat_simple("ink_red", "#a1121a", 0.5)
mat_simple("ink_black", "#1a1a1d", 0.6)
def mat_quilt():
    m, nt, out = new_mat("quilt")
    uv = coord(nt, "UV")
    sep = nd(nt, "ShaderNodeSeparateXYZ", Vector=uv)
    u = math_(nt, "MULTIPLY", sep.outputs[0], 2.30)
    v = math_(nt, "MULTIPLY", sep.outputs[1], 2.40)
    a = math_(nt, "ADD", u, v)
    b = math_(nt, "SUBTRACT", u, v)
    per = 0.11
    da = math_(nt, "ABSOLUTE", math_(nt, "SINE", math_(nt, "MULTIPLY", a, math.pi / per)))
    db = math_(nt, "ABSOLUTE", math_(nt, "SINE", math_(nt, "MULTIPLY", b, math.pi / per)))
    stitch = math_(nt, "MULTIPLY", da, db)          # 0 on the stitch lines
    puff = math_(nt, "POWER", stitch, 0.35)
    tuft = nd(nt, "ShaderNodeTexVoronoi", Vector=nd(nt, "ShaderNodeCombineXYZ", X=a, Y=b).outputs[0], Scale=1.0 / per * 0.5, Randomness=0.0)
    dots = math_(nt, "LESS_THAN", tuft.outputs["Distance"], 0.07)
    # border band near the hem
    edge = math_(nt, "MINIMUM", math_(nt, "MINIMUM", sep.outputs[0], math_(nt, "SUBTRACT", 1.0, sep.outputs[0])),
                 math_(nt, "MINIMUM", sep.outputs[1], math_(nt, "SUBTRACT", 1.0, sep.outputs[1])))
    band = math_(nt, "MULTIPLY", math_(nt, "GREATER_THAN", edge, 0.06), math_(nt, "LESS_THAN", edge, 0.085))
    col = mixc(nt, math_(nt, "MULTIPLY", math_(nt, "SUBTRACT", 1.0, puff), 0.5), srgb("#e3d3c0"), srgb("#a88f7e"))
    col = mixc(nt, math_(nt, "MULTIPLY", dots, 0.6), col, srgb("#b98a84"))
    col = mixc(nt, math_(nt, "MULTIPLY", band, 0.45), col, srgb("#b07870"))
    fuzz = nd(nt, "ShaderNodeTexNoise", Vector=coord(nt), Scale=300.0, Detail=4.0)
    p = principled(nt, Base_Color=col, Roughness=0.92, Sheen_Weight=1.0, Sheen_Roughness=0.35, Specular_IOR_Level=0.25)
    h = math_(nt, "ADD", math_(nt, "MULTIPLY", puff, 1.0), math_(nt, "ADD", math_(nt, "MULTIPLY", dots, 0.4), math_(nt, "MULTIPLY", fuzz.outputs[0], 0.15)))
    link(nt, bump(nt, h, 0.5, 0.004), p.inputs["Normal"])
    link(nt, p.outputs[0], out.inputs["Surface"])
    MATS["quilt"] = m
mat_quilt()
mat_fabric("sheet", "#efe9dc", sheen=0.5, rough=0.85, weave=500)
mat_fabric("pillow", "#ece4d2", sheen=0.5, rough=0.85, weave=500)
mat_fabric("cardigan", "#b49ab0", sheen=1.0, rough=0.95, weave=70)
mat_fabric("ironing_cover", "#c7c3b5", "#9fa7b0", pattern="check", scale=2.0, sheen=0.4, rough=0.9)
mat_fabric("curtain", "#a8875b", sheen=0.8, rough=0.9, weave=200, sss=0.3)
def mat_rug(hx=0.6, hy=0.33):
    m, nt, out = new_mat("rug")
    co = coord(nt)
    sep = nd(nt, "ShaderNodeSeparateXYZ", Vector=co)
    ax = math_(nt, "ABSOLUTE", sep.outputs[0]); ay = math_(nt, "ABSOLUTE", sep.outputs[1])
    dx = math_(nt, "SUBTRACT", hx, ax); dy = math_(nt, "SUBTRACT", hy, ay)
    de = math_(nt, "MINIMUM", dx, dy)                       # distance to the edge
    band1 = math_(nt, "MULTIPLY", math_(nt, "GREATER_THAN", de, 0.03), math_(nt, "LESS_THAN", de, 0.11))
    band2 = math_(nt, "MULTIPLY", math_(nt, "GREATER_THAN", de, 0.05), math_(nt, "LESS_THAN", de, 0.09))
    dia = math_(nt, "ADD", math_(nt, "MULTIPLY", ax, 1.0), math_(nt, "MULTIPLY", ay, 1.6))
    rings = math_(nt, "GREATER_THAN", math_(nt, "SINE", math_(nt, "MULTIPLY", dia, 90.0)), 0.5)
    medal = math_(nt, "LESS_THAN", dia, 0.2)
    nz = nd(nt, "ShaderNodeTexNoise", Vector=co, Scale=60.0, Detail=3.0)
    col = srgb("#5a1414")
    col = mixc(nt, math_(nt, "MULTIPLY", rings, 0.3), col, srgb("#1c1c34"))
    col = mixc(nt, medal, col, srgb("#8a6a40"))
    col = mixc(nt, math_(nt, "MULTIPLY", medal, rings), col, srgb("#5a1414"))
    col = mixc(nt, band1, col, srgb("#161a30"))
    col = mixc(nt, band2, col, srgb("#8a6a40"))
    col = mixc(nt, math_(nt, "MULTIPLY", nz.outputs[0], 0.3), col, srgb("#3a2a20"), "MULTIPLY")
    p = principled(nt, Base_Color=col, Roughness=0.95, Sheen_Weight=0.2, Sheen_Roughness=0.5, Specular_IOR_Level=0.15)
    pile = nd(nt, "ShaderNodeTexNoise", Vector=co, Scale=400.0, Detail=2.0)
    link(nt, bump(nt, pile.outputs[0], 0.3, 0.002), p.inputs["Normal"])
    link(nt, p.outputs[0], out.inputs["Surface"])
    MATS["rug"] = m
mat_rug()
mat_silk("tie_navy", "#1c3478", "#d0aa50", pattern="stripe", scale=1.3)
mat_silk("tie_red", "#8a0f22", "#e8dcc0", pattern="dots", scale=1.0)
mat_silk("tie_green", "#16603a", "#a8202e", pattern="stripe", scale=0.9)
mat_silk("tie_paisley", "#5a2a6a", "#d0a040", pattern="paisley", scale=0.6)
mat_silk("tie_brown", "#5a3a22", "#7a5a32", pattern="check", scale=0.5)
mat_silk("tie_blue", "#6d8fc0", "#1e2a54", pattern="stripe", scale=0.6)
mat_fabric("net", "#f2efe6", sheen=0.3, rough=0.8, weave=600)
# net curtain: translucent
_m = MATS["net"]
_p = [n for n in _m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"][0]
_p.inputs["Transmission Weight"].default_value = 0.0
_nt = _m.node_tree
_tr = nd(_nt, "ShaderNodeBsdfTranslucent", Color=srgb("#f6efdc"))
_tp = nd(_nt, "ShaderNodeBsdfTransparent")
_holes = nd(_nt, "ShaderNodeTexWave", props={"wave_type": "BANDS", "bands_direction": "Z"}, Vector=coord(_nt), Scale=180, Distortion=0.1)
_mix1 = nd(_nt, "ShaderNodeMixShader", Fac=0.5)
link(_nt, _p.outputs[0], _mix1.inputs[1]); link(_nt, _tr.outputs[0], _mix1.inputs[2])
_mix2 = nd(_nt, "ShaderNodeMixShader", Fac=math_(_nt, "ADD", 0.45, math_(_nt, "MULTIPLY", _holes.outputs["Fac"], 0.3)))
link(_nt, _mix1.outputs[0], _mix2.inputs[1]); link(_nt, _tp.outputs[0], _mix2.inputs[2])
link(_nt, _mix2.outputs[0], _m.node_tree.nodes["OUT"].inputs["Surface"])
log("materials", len(MATS))

# ===========================================================================
# ROOM SHELL
# ===========================================================================
T = 0.15  # wall thickness
floor = box("floor", (W, D, 0.05), (W / 2, D / 2, -0.05), M("floorboards"), bev=0)
ceil = box("ceiling", (W + 2 * T, D + 2 * T, 0.1), (W / 2, D / 2, H), M("ceiling"), bev=0)
backw = box("wall_back", (W + 2 * T, T, H), (W / 2, D + T / 2, 0), M("wallpaper"), bev=0)
frontw = box("wall_front", (W + 2 * T, T, H), (W / 2, -T / 2, 0), M("wallpaper"), bev=0)
rightw = box("wall_right", (T, D, H), (W + T / 2, D / 2, 0), M("wallpaper"), bev=0)
# left wall with a window opening
box("wall_left_a", (T, WIN_Y0, H), (-T / 2, WIN_Y0 / 2, 0), M("wallpaper"), bev=0)
box("wall_left_b", (T, D - WIN_Y1, H), (-T / 2, (WIN_Y1 + D) / 2, 0), M("wallpaper"), bev=0)
box("wall_left_c", (T, WIN_Y1 - WIN_Y0, WIN_Z0), (-T / 2, (WIN_Y0 + WIN_Y1) / 2, 0), M("wallpaper"), bev=0)
box("wall_left_d", (T, WIN_Y1 - WIN_Y0, H - WIN_Z1), (-T / 2, (WIN_Y0 + WIN_Y1) / 2, WIN_Z1), M("wallpaper"), bev=0)
# skirting boards
sk_h, sk_t = 0.14, 0.018
box("skirting_back", (W, sk_t, sk_h), (W / 2, D - sk_t / 2, 0), M("gloss_white"), bev=0.003)
box("skirting_right", (sk_t, D, sk_h), (W - sk_t / 2, D / 2, 0), M("gloss_white"), bev=0.003)
box("skirting_left_a", (sk_t, WIN_Y0, sk_h), (sk_t / 2, WIN_Y0 / 2, 0), M("gloss_white"), bev=0.003)
box("skirting_left_b", (sk_t, D - WIN_Y0, sk_h), (sk_t / 2, (WIN_Y0 + D) / 2, 0), M("gloss_white"), bev=0.003)
box("skirting_front", (W, sk_t, sk_h), (W / 2, sk_t / 2, 0), M("gloss_white"), bev=0.003)
# picture rail
box("picture_rail_back", (W, 0.02, 0.035), (W / 2, D - 0.01, 2.12), M("gloss_white"), bev=0.004)
box("picture_rail_right", (0.02, D, 0.035), (W - 0.01, D / 2, 2.12), M("gloss_white"), bev=0.004)
box("picture_rail_left_a", (0.02, WIN_Y0, 0.035), (0.01, WIN_Y0 / 2, 2.12), M("gloss_white"), bev=0.004)
box("picture_rail_left_b", (0.02, D - WIN_Y1, 0.035), (0.01, (WIN_Y1 + D) / 2, 2.12), M("gloss_white"), bev=0.004)

# window: frame, sash bars, glass, sill
wy = (WIN_Y0 + WIN_Y1) / 2
ww = WIN_Y1 - WIN_Y0
wh = WIN_Z1 - WIN_Z0
fr = 0.06
box("win_reveal_top", (T, ww, 0.02), (-T / 2, wy, WIN_Z1 - 0.0), M("plaster"), bev=0)
box("win_reveal_l", (T, 0.02, wh), (-T / 2, WIN_Y0 - 0.0, WIN_Z0), M("plaster"), bev=0)
box("win_reveal_r", (T, 0.02, wh), (-T / 2, WIN_Y1 + 0.0, WIN_Z0), M("plaster"), bev=0)
gx = -T + 0.05
box("win_frame_top", (0.06, ww, fr), (gx, wy, WIN_Z1 - fr), M("gloss_white"), bev=0.004)
box("win_frame_bot", (0.06, ww, fr), (gx, wy, WIN_Z0), M("gloss_white"), bev=0.004)
box("win_frame_l", (0.06, fr, wh), (gx, WIN_Y0 + fr / 2, WIN_Z0), M("gloss_white"), bev=0.004)
box("win_frame_r", (0.06, fr, wh), (gx, WIN_Y1 - fr / 2, WIN_Z0), M("gloss_white"), bev=0.004)
box("win_mullion", (0.05, 0.045, wh), (gx, wy, WIN_Z0), M("gloss_white"), bev=0.004)
box("win_transom", (0.07, ww, 0.05), (gx + 0.01, wy, WIN_Z0 + wh * 0.62), M("gloss_white"), bev=0.004)
for i, zz in enumerate([WIN_Z0 + wh * 0.62 + (wh * 0.38) / 2]):
    box("win_bar_h%d" % i, (0.03, ww, 0.022), (gx, wy, zz - 0.011), M("gloss_white"), bev=0.003)
box("win_glass", (0.006, ww - 0.04, wh - 0.04), (gx, wy, WIN_Z0 + 0.02), M("window_glass"), bev=0)
box("win_sill", (0.24, ww + 0.16, 0.035), (0.02, wy, WIN_Z0 - 0.035), M("gloss_white"), bev=0.006)
log("shell")

# ===========================================================================
# LIGHT: low evening sun through the west window. Sky fills from the same
# opening; everything else is bounce.
# ===========================================================================
SUN_EL = 24.0     # degrees above horizon
SUN_AZ = 8.0      # degrees: 0 = straight across the room (+x); + = toward back wall
sun_dir = Vector((math.cos(R(SUN_EL)) * math.cos(R(SUN_AZ)),
                  math.cos(R(SUN_EL)) * math.sin(R(SUN_AZ)),
                  -math.sin(R(SUN_EL))))  # direction light travels
sun_data = bpy.data.lights.new("sun", "SUN")
sun_data.energy = float(os.environ.get("ROOM_SUN", "12.0"))
sun_data.angle = R(0.6)
sun_data.color = (1.0, 0.72, 0.45)
sun = bpy.data.objects.new("sun", sun_data)
COLL.objects.link(sun)
sun.rotation_euler = sun_dir.to_track_quat("-Z", "Y").to_euler()

world = bpy.data.worlds.new("evening")
scene.world = world
wnt = world.node_tree
for n in list(wnt.nodes):
    wnt.nodes.remove(n)
wout = wnt.nodes.new("ShaderNodeOutputWorld")
sky = nd(wnt, "ShaderNodeTexSky", props={"sky_type": "MULTIPLE_SCATTERING", "sun_disc": False,
                                         "sun_elevation": R(SUN_EL),
                                         "sun_rotation": math.atan2(-sun_dir.y, -sun_dir.x) - math.pi / 2})
bg = nd(wnt, "ShaderNodeBackground", Color=sky.outputs[0], Strength=float(os.environ.get("ROOM_SKY", "0.7")))
link(wnt, bg.outputs[0], wout.inputs["Surface"])

# outside: a lawn and a hedge so the window isn't a white void
box("lawn", (30, 30, 0.1), (-15.5, 2.5, -0.6), mat_simple("lawn", "#3d5a26", 0.9), bev=0)

# ===========================================================================
# THE BED  (divan base, walnut headboard, quilt dropped by cloth simulation)
# ===========================================================================
BED_X0, BED_X1 = 2.25, 3.65
BED_Y0, BED_Y1 = 2.62, 4.64
BED_CX = (BED_X0 + BED_X1) / 2
MAT_TOP = 0.58
mat_fabric("divan", "#6d5f52", sheen=0.8, rough=0.9, weave=160)
mat_fabric("ticking", "#d9d2c0", "#8c97a8", pattern="stripe", scale=0.8)
divan = box("divan_base", (BED_X1 - BED_X0, BED_Y1 - BED_Y0 - 0.02, 0.30), (BED_CX, (BED_Y0 + BED_Y1) / 2 - 0.01, 0.06), M("divan"), bev=0.02)
for i, (lx, ly) in enumerate([(BED_X0 + 0.06, BED_Y0 + 0.06), (BED_X1 - 0.06, BED_Y0 + 0.06), (BED_X0 + 0.06, BED_Y1 - 0.08), (BED_X1 - 0.06, BED_Y1 - 0.08)]):
    cyl("castor_%d" % i, 0.025, 0.06, (lx, ly, 0.0), M("rubber"), verts=16)
mattress = box("mattress", (BED_X1 - BED_X0 - 0.02, BED_Y1 - BED_Y0 - 0.06, 0.22), (BED_CX, (BED_Y0 + BED_Y1) / 2 - 0.02, 0.36), M("ticking"), bev=0.05)
mattress.modifiers["bevel"].segments = 4
# headboard: panel between two posts, gently arched top rail
hb_y = D - 0.025
box("headboard_panel", (BED_X1 - BED_X0 + 0.02, 0.025, 0.62), (BED_CX, hb_y - 0.01, 0.38), M("walnut"), bev=0.004)
for i, px in enumerate([BED_X0 - 0.03, BED_X1 + 0.03]):
    box("headboard_post_%d" % i, (0.055, 0.055, 1.08), (px, hb_y - 0.01, 0.0), M("walnut_z"), bev=0.006)
    lathe("headboard_finial_%d" % i, [(0.0, 0), (0.03, 0), (0.032, 0.012), (0.022, 0.03), (0.026, 0.05), (0.0, 0.065)], (px, hb_y - 0.01, 1.08), M("walnut_z"), segs=24)
box("headboard_rail", (BED_X1 - BED_X0 + 0.06, 0.05, 0.07), (BED_CX, hb_y - 0.01, 1.0), M("walnut"), bev=0.008)
box("headboard_rail_lo", (BED_X1 - BED_X0 + 0.06, 0.04, 0.05), (BED_CX, hb_y - 0.01, 0.36), M("walnut"), bev=0.006)
log("bed frame")

def cloth_drop(ob, colliders, frames=40, mass=0.3, stiff=12.0, bend=0.6, pins=None, shrink=0.0, self_col=False, gravity=None, thickness=0.006):
    """Run a short cloth simulation and freeze the result into the mesh."""
    for c in colliders:
        cm = c.modifiers.new("collision", "COLLISION")
        c.collision.thickness_outer = 0.004
        c.collision.cloth_friction = 15.0
    md = ob.modifiers.new("cloth", "CLOTH")
    cs = md.settings
    cs.quality = 6
    cs.mass = mass
    cs.tension_stiffness = stiff
    cs.compression_stiffness = stiff
    cs.shear_stiffness = stiff * 0.5
    cs.bending_stiffness = bend
    cs.air_damping = 1.5
    if shrink:
        cs.shrink_min = shrink
    if pins:
        vg = ob.vertex_groups.new(name="pin")
        vg.add(pins, 1.0, "REPLACE")
        cs.vertex_group_mass = "pin"
    cc = md.collision_settings
    cc.distance_min = thickness
    cc.use_self_collision = self_col
    if self_col:
        cc.self_distance_min = thickness
    md.point_cache.frame_start = 1
    md.point_cache.frame_end = frames
    scene.frame_start = 1
    scene.frame_end = frames
    for f in range(1, frames + 1):
        scene.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    ob.modifiers.clear()
    ob.data = me
    for c in colliders:
        c.modifiers.remove(c.modifiers["collision"])
    scene.frame_set(1)
    return ob

# quilt: cut slightly larger than the bed so it falls over sides and foot
QW, QL = 2.12, 2.30
quilt = grid("quilt", 76, 80, QW, QL, M("quilt"), loc=(BED_CX, BED_Y1 - QL / 2 + 0.02, MAT_TOP + 0.05))
# a little slack so it doesn't land perfectly flat
for v in quilt.data.vertices:
    v.co.z += 0.02 * noise.noise(Vector((v.co.x * 2.2, v.co.y * 2.2, 0.3)))
cloth_drop(quilt, [divan, mattress], frames=45, mass=0.4, stiff=10.0, bend=0.25, thickness=0.008)
log("quilt uv layers", len(quilt.data.uv_layers))
log("quilt sim")

# where he sat to put his shoes on: a dent at the edge of his side, near the foot
SIT = Vector((BED_X0 + 0.16, BED_Y0 + 0.46))
for v in quilt.data.vertices:
    wv = quilt.matrix_world @ v.co
    d2 = (wv.x - SIT.x) ** 2 * 0.8 + (wv.y - SIT.y) ** 2
    f = math.exp(-d2 / (0.17 ** 2))
    if wv.z > MAT_TOP - 0.05:
        ang = math.atan2(wv.y - SIT.y, wv.x - SIT.x)
        rip = 0.006 * math.sin(ang * 7.0) * math.exp(-d2 / (0.3 ** 2)) * (1 - f)
        dz = -0.055 * f + rip
        v.co.z += dz
        v.co.x += 0.02 * f * (wv.x - SIT.x)
mattress_dent = SIT
sol = quilt.modifiers.new("solid", "SOLIDIFY"); sol.thickness = 0.012; sol.offset = 1.0
sub = quilt.modifiers.new("subd", "SUBSURF"); sub.levels = 1; sub.render_levels = 2
quilt.data.shade_smooth()

def world_bvh(ob):
    me = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    mw = ob.matrix_world
    verts = [mw @ v.co for v in me.vertices]
    polys = [tuple(p.vertices) for p in me.polygons]
    return BVHTree.FromPolygons(verts, polys)
QBVH = world_bvh(quilt)

def bed_z(x, y, default=MAT_TOP + 0.02):
    hit = QBVH.ray_cast(Vector((x, y, 2.0)), Vector((0, 0, -1)))
    return hit[0].z if hit[0] is not None else default

# --- pillows: his slept in and pushed about, hers plump and squared up -----
def pillow(name, cx, cy, w=0.66, l=0.44, h=0.15, dent=0.0, rot=0.0, mat="pillow", seed=0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2.0)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=14, use_grid_fill=True)
    rnd = random.Random(seed)
    off = Vector((rnd.random() * 10, rnd.random() * 10, 0))
    for v in bm.verts:
        x, y, z = v.co
        ex = max(0.0, 1 - abs(x) ** 2.5)
        ey = max(0.0, 1 - abs(y) ** 2.5)
        t = (ex * ey) ** 0.55
        zz = z * h / 2 * t
        r2 = (x * 0.9) ** 2 + (y * 1.1) ** 2
        if z > 0:
            zz -= dent * math.exp(-r2 / 0.35) * h
        nz = noise.noise(Vector((x * 1.6, y * 1.6, z * 1.6)) + off)
        v.co = Vector((x * w / 2 * (1 - 0.06 * (1 - ey)), y * l / 2 * (1 - 0.06 * (1 - ex)), zz + 0.012 * nz * t))
    ob = bm_to_obj(name, bm, M(mat), loc=(cx, cy, bed_z(cx, cy) + h * 0.42), rot=(0, 0, rot), smooth=True)
    subsurf(ob, 1)
    return ob
pillow("pillow_his", BED_X0 + 0.38, BED_Y1 - 0.33, dent=0.45, rot=R(-5), seed=3, h=0.14)
pillow("pillow_hers", BED_X1 - 0.37, BED_Y1 - 0.31, dent=0.0, rot=R(1), seed=8, h=0.17)

# --- the ties he tried and put back down ----------------------------------
def tie_width(s, L):
    # s from the blade tip (0) to the tail tip (L)
    if s < 0.055:
        return 0.088 * (s / 0.055) ** 0.9
    if s < 0.78:
        return 0.088 + (0.034 - 0.088) * ((s - 0.055) / (0.78 - 0.055)) ** 0.8
    if s < L - 0.09:
        return 0.034
    if s < L - 0.04:
        return 0.034 + 0.012 * (s - (L - 0.09)) / 0.05
    return 0.046 * max(0.0, (L - s) / 0.04) ** 0.9

def resample(pts, n):
    pts = [Vector((p[0], p[1], p[2] if len(p) > 2 else 0.0)) for p in pts]
    # catmull-rom through the points, then arc-length resample
    dense = []
    for i in range(len(pts) - 1):
        p0 = pts[max(i - 1, 0)]; p1 = pts[i]; p2 = pts[i + 1]; p3 = pts[min(i + 2, len(pts) - 1)]
        for k in range(20):
            t = k / 20
            t2, t3 = t * t, t * t * t
            dense.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    dense.append(pts[-1])
    acc = [0.0]
    for i in range(1, len(dense)):
        acc.append(acc[-1] + (dense[i] - dense[i - 1]).length)
    total = acc[-1]
    out = []
    j = 0
    for k in range(n):
        target = total * k / (n - 1)
        while j < len(acc) - 2 and acc[j + 1] < target:
            j += 1
        seg = acc[j + 1] - acc[j]
        t = 0 if seg == 0 else (target - acc[j]) / seg
        out.append(dense[j].lerp(dense[j + 1], t))
    return out, total

def tie(name, path2d, mat, L=1.45, lift=0.004, flip_twist=0.0, hang=None):
    """Lay a tie along a 2D path on the bedspread (z from ray casts)."""
    n = 140
    centre, total = resample(path2d, n)
    scale = L / total
    bm = bmesh.new()
    rows = []
    for i, c in enumerate(centre):
        s = L * i / (n - 1)
        a = centre[min(i + 1, n - 1)] - centre[max(i - 1, 0)]
        a.z = 0
        a.normalize()
        side = Vector((-a.y, a.x, 0))
        w = tie_width(s, L) / 2
        row = []
        for k in (-1, -0.5, 0, 0.5, 1):
            p = c + side * (w * k)
            z = bed_z(p.x, p.y) + lift + (0.0015 if abs(k) < 0.9 else 0.0)
            row.append(bm.verts.new((p.x, p.y, z)))
        rows.append(row)
    for i in range(n - 1):
        for k in range(4):
            bm.faces.new((rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    ob = bm_to_obj(name, bm, M(mat), smooth=True)
    so = ob.modifiers.new("solid", "SOLIDIFY"); so.thickness = 0.0025; so.offset = 1.0
    sub = ob.modifiers.new("subd", "SUBSURF"); sub.levels = 1; sub.render_levels = 1
    return ob

# laid out side by side across the foot of the bed, blades toward the foot,
# the way you line things up when you can't decide
bx, by = BED_X0, BED_Y0
TIES = [  # name, material, blade x, blade y, heading (deg from +y), bend, length
    ("tie_navy_stripe", "tie_navy", 0.15, 0.30, 19, 0.04, 1.40),
    ("tie_red_spot", "tie_red", 0.42, 0.16, 9, -0.05, 1.45),
    ("tie_green_regt", "tie_green", 0.71, 0.12, -3, 0.05, 1.45),
    ("tie_paisley", "tie_paisley", 0.99, 0.18, -13, -0.04, 1.42),
    ("tie_blue_stripe", "tie_blue", 1.25, 0.32, -23, 0.05, 1.36)]
for i, (nm, mt, x0, y0, hd, bend, L) in enumerate(TIES):
    a_ = R(hd)
    fwd = Vector((math.sin(a_), math.cos(a_)))
    side = Vector((fwd.y, -fwd.x))
    pts = []
    for k in range(9):
        t = k / 8.0
        # a lazy S, and the thin end curls off to one side the way silk lies
        off = bend * math.sin(t * math.pi * 1.4) + (0.10 * (t - 0.75) / 0.25 * (1 if i % 2 else -1) if t > 0.75 else 0.0) * 0.6
        p2 = Vector((bx + x0, by + y0)) + fwd * (L * 0.95 * t) + side * off
        pts.append((p2.x, p2.y))
    tie(nm, pts, mt, L=L, lift=0.0025)
log("pillows, ties")


# ===========================================================================
# OUTSIDE (seen through the window, and it shapes the light a little)
# ===========================================================================
mat_simple("hedge", "#2c4220", 0.9, bumpscale=30, bumpstr=0.6)
mat_simple("brick_out", "#8a5a48", 0.9, bumpscale=20, bumpstr=0.3)
hedge = box("hedge", (1.2, 14.0, 1.7), (-7.5, 2.0, -0.55), M("hedge"), bev=0)
d = hedge.modifiers.new("sub", "SUBSURF"); d.levels = 2; d.render_levels = 3
tx = bpy.data.textures.new("hedgeclouds", "CLOUDS"); tx.noise_scale = 0.25
dm = hedge.modifiers.new("disp", "DISPLACE"); dm.texture = tx; dm.strength = 0.35
hedge.data.shade_smooth()
hedge.modifiers.new("subd2", "SUBSURF").levels = 1

# ===========================================================================
# FURNITURE
# ===========================================================================
def drawer_handle(name, loc, parent=None):
    """small brass bail handle"""
    tube(name, [(-0.045, 0, 0), (-0.03, -0.018, -0.012), (0.0, -0.022, -0.016), (0.03, -0.018, -0.012), (0.045, 0, 0)],
         0.0035, M("brass"), loc=loc)
    for sx in (-0.045, 0.045):
        cyl(name + "_pl%d" % (sx > 0), 0.008, 0.006, (loc[0] + sx, loc[1] + 0.003, loc[2]), M("brass"), rot=(R(90), 0, 0), verts=12)

# --- dressing table: built against an imaginary back wall, then turned to
#     stand on the window wall where the daylight is ------------------------
_before_dresser = set(o.name for o in bpy.data.objects)
# --- dressing table (back wall, left corner) --------------------------------
DR_X0, DR_X1 = 0.30, 1.42
DR_Y1 = D - 0.01
DR_D = 0.46
DR_TOP = 0.79
drc = (DR_X0 + DR_X1) / 2
dry = DR_Y1 - DR_D / 2
for i, (lx, ly) in enumerate([(DR_X0 + 0.05, DR_Y1 - DR_D + 0.05), (DR_X1 - 0.05, DR_Y1 - DR_D + 0.05), (DR_X0 + 0.05, DR_Y1 - 0.05), (DR_X1 - 0.05, DR_Y1 - 0.05)]):
    cyl("dresser_leg_%d" % i, 0.022, 0.14, (lx, ly, 0.0), M("walnut_z"), r2=0.014, verts=16)
box("dresser_body", (DR_X1 - DR_X0, DR_D - 0.02, DR_TOP - 0.16 - 0.025), (drc, dry + 0.01, 0.14), M("walnut"), bev=0.004)
box("dresser_top", (DR_X1 - DR_X0 + 0.03, DR_D + 0.01, 0.025), (drc, dry, DR_TOP - 0.025), M("walnut"), bev=0.006)
# drawer fronts: two small over two long
fy = DR_Y1 - DR_D - 0.002
dw = (DR_X1 - DR_X0 - 0.04)
rows = [(0.585, 0.13, 2), (0.405, 0.165, 1), (0.215, 0.175, 1)]
for ri, (zc, hh, n) in enumerate(rows):
    for ci in range(n):
        wdt = dw / n - (0.01 if n > 1 else 0)
        xc = DR_X0 + 0.02 + (ci + 0.5) * dw / n
        box("drawer_%d_%d" % (ri, ci), (wdt, 0.02, hh), (xc, fy, zc - hh / 2), M("walnut"), bev=0.005)
        drawer_handle("drawer_handle_%d_%d" % (ri, ci), (xc, fy - 0.012, zc + 0.01))
# the top drawer on the left is pulled out a little: he was looking for cufflinks
dr = bpy.data.objects["drawer_0_0"]
dr.location.y -= 0.09
bpy.data.objects["drawer_handle_0_0"].location.y -= 0.09
for nme in ("drawer_handle_0_0_pl0", "drawer_handle_0_0_pl1"):
    bpy.data.objects[nme].location.y -= 0.09
box("drawer_0_0_side_l", (0.012, 0.09, 0.10), (DR_X0 + 0.04, fy + 0.055 - 0.09 + 0.02, 0.535), M("oak_pale"), bev=0.002)
# swing mirror on two uprights
mir_w, mir_h = 0.66, 0.78
mir_z = DR_TOP + 0.12
mir_y = DR_Y1 - 0.15
for i, sx in enumerate((-1, 1)):
    box("mirror_upright_%d" % i, (0.035, 0.05, 0.62), (drc + sx * (mir_w / 2 + 0.035), mir_y, DR_TOP), M("walnut_z"), bev=0.004)
    box("mirror_foot_%d" % i, (0.06, 0.16, 0.025), (drc + sx * (mir_w / 2 + 0.035), mir_y + 0.01, DR_TOP), M("walnut"), bev=0.004)
    lathe("mirror_knob_%d" % i, [(0, 0), (0.016, 0.0), (0.018, 0.012), (0.0, 0.02)], (drc + sx * (mir_w / 2 + 0.055), mir_y, DR_TOP + 0.5), M("brass"), rot=(0, R(90 * sx), 0), segs=16)
mirror_pivot = bpy.data.objects.new("mirror_pivot", None)
COLL.objects.link(mirror_pivot)
mirror_pivot.location = (drc, mir_y, DR_TOP + 0.5)
mirror_pivot.rotation_euler = (R(-6), 0, 0)
fw = 0.04
box("mirror_frame_t", (mir_w, 0.03, fw), (0, 0, mir_h / 2 - fw), M("walnut"), bev=0.006, parent=mirror_pivot)
box("mirror_frame_b", (mir_w, 0.03, fw), (0, 0, -mir_h / 2 + 0.0), M("walnut"), bev=0.006, parent=mirror_pivot)
box("mirror_frame_l", (fw, 0.03, mir_h), (-mir_w / 2 + fw / 2, 0, -mir_h / 2), M("walnut_z"), bev=0.006, parent=mirror_pivot)
box("mirror_frame_r", (fw, 0.03, mir_h), (mir_w / 2 - fw / 2, 0, -mir_h / 2), M("walnut_z"), bev=0.006, parent=mirror_pivot)
box("mirror_glass", (mir_w - 2 * fw + 0.01, 0.006, mir_h - 2 * fw + 0.01), (0, -0.004, -mir_h / 2 + fw - 0.005), M("mirror"), bev=0, parent=mirror_pivot)
box("mirror_back", (mir_w - 0.01, 0.008, mir_h - 0.01), (0, 0.012, -mir_h / 2 + 0.005), M("oak_pale"), bev=0, parent=mirror_pivot)

_dresser_objs = [o for o in bpy.data.objects if o.name not in _before_dresser]
# --- bedside cabinets ------------------------------------------------------
def bedside(name, x0, x1, y1=D - 0.02, h=0.56, depth=0.38, mat="walnut"):
    cx = (x0 + x1) / 2
    cyy = y1 - depth / 2
    for i, (lx, ly) in enumerate([(x0 + 0.03, y1 - depth + 0.03), (x1 - 0.03, y1 - depth + 0.03), (x0 + 0.03, y1 - 0.03), (x1 - 0.03, y1 - 0.03)]):
        cyl(name + "_leg%d" % i, 0.016, 0.12, (lx, ly, 0), M("walnut_z"), r2=0.011, verts=12)
    box(name + "_body", (x1 - x0, depth, h - 0.12 - 0.02), (cx, cyy, 0.12), M(mat), bev=0.004)
    box(name + "_top", (x1 - x0 + 0.02, depth + 0.015, 0.02), (cx, cyy - 0.005, h - 0.02), M(mat), bev=0.005)
    box(name + "_drawer", (x1 - x0 - 0.04, 0.015, 0.11), (cx, y1 - depth - 0.006, h - 0.17), M(mat), bev=0.004)
    box(name + "_door", (x1 - x0 - 0.04, 0.015, 0.24), (cx, y1 - depth - 0.006, 0.15), M(mat), bev=0.004)
    lathe(name + "_knob", [(0, 0), (0.012, 0), (0.014, 0.01), (0.0, 0.016)], (cx, y1 - depth - 0.013, h - 0.115), M("brass"), rot=(R(90), 0, 0), segs=16)
    return h
HIS_X0, HIS_X1 = 1.68, 2.16
HER_X0, HER_X1 = 3.74, 4.24
NS_H = bedside("his_cabinet", HIS_X0, HIS_X1)
mat_wood("walnut_dusty", "#5e3a20", "#3a1e0e", scale=1.0, rough=0.3, coat=0.7, axis="X")
add_dust(M("walnut_dusty"), 0.95, even=0.75)
bedside("her_cabinet", HER_X0, HER_X1, mat="walnut_dusty")
log("furniture")


# ===========================================================================
# PROPS
# ===========================================================================
mat_simple("silver", "#d6d3cc", 0.18, metal=1.0)
mat_glass("perfume_amber", "#e8b870", 0.02)
mat_glass("perfume_rose", "#f0c8c8", 0.02)
mat_glass("aftershave_green", "#9cc8a0", 0.02)
mat_simple("tortoiseshell", "#3a2010", 0.25, coat=0.5)
mat_simple("bristle", "#d8ccb0", 0.8)
mat_fabric("lampshade", "#e8d8b0", sheen=0.4, rough=0.8, weave=300, sss=0.2)
mat_simple("photo_sky", "#c8c4b8", 0.4)
mat_simple("photo_dark", "#24201c", 0.5)
mat_simple("photo_white", "#f2efe8", 0.5)
mat_simple("photo_skin", "#c8a088", 0.5)
mat_simple("velvet_blue", "#1a2240", 0.9, sheen=1.0)
mat_simple("pill_lids", "#7aa0c8", 0.3)
mat_simple("clock_face", "#efe8d6", 0.5)
mat_simple("leaf", "#22401a", 0.55, sss=0.05)
mat_simple("rose", "#6a0814", 0.5, sss=0.08)
mat_simple("terracotta", "#a65a3a", 0.8)
mat_simple("geranium", "#d8283a", 0.6, sss=0.2)
mat_simple("water", "#ffffff", 0.0)
MATS["water"] = mat_glass("water_glass_fill", "#f4f8f8", 0.0, ior=1.33)
mat_simple("card", "#e8e0cc", 0.8)
mat_simple("cord_white", "#ece6da", 0.5)
mat_simple("iron_body", "#7a8ea0", 0.3, coat=0.6)
mat_simple("pole_wood", "#4a2c18", 0.4, coat=0.4)
for nm in ("perfume_amber", "perfume_rose", "lampshade", "silver", "tortoiseshell", "bristle"):
    pass

TOP_DR = DR_TOP
def on_dresser(x, y):
    return (x, y, TOP_DR)

_before_dprops = set(o.name for o in bpy.data.objects)
# --- the wedding photograph -------------------------------------------------
def standing_frame(name, loc, yaw, w, h, framemat, picture_fn, lean=12.0, depth=0.012):
    piv = bpy.data.objects.new(name, None)
    COLL.objects.link(piv)
    piv.location = loc
    piv.rotation_euler = (R(-lean), 0, R(yaw))
    b = 0.014
    box(name + "_t", (w, depth, b), (0, 0, h - b), M(framemat), bev=0.002, parent=piv)
    box(name + "_b", (w, depth, b), (0, 0, 0), M(framemat), bev=0.002, parent=piv)
    box(name + "_l", (b, depth, h), (-w / 2 + b / 2, 0, 0), M(framemat), bev=0.002, parent=piv)
    box(name + "_r", (b, depth, h), (w / 2 - b / 2, 0, 0), M(framemat), bev=0.002, parent=piv)
    box(name + "_back", (w - 0.004, 0.004, h - 0.004), (0, 0.004, 0.002), M("velvet_blue"), bev=0, parent=piv)
    box(name + "_glass", (w - 2 * b, 0.0015, h - 2 * b), (0, -depth / 2 + 0.002, b), M("window_glass"), bev=0, parent=piv)
    # strut behind
    box(name + "_strut", (0.02, 0.004, h * 0.7), (0, 0.03, 0), M("velvet_blue"), rot=(R(lean + 18), 0, 0), bev=0, parent=piv)
    picture_fn(piv, w - 2 * b, h - 2 * b, b)
    return piv

def wedding_picture(piv, pw, ph, b):
    y = -0.0005
    box("wp_bg", (pw, 0.001, ph), (0, y + 0.002, b), M("photo_sky"), bev=0, parent=piv)
    # a soft vignette of a church door: dark arch behind them
    box("wp_arch", (pw * 0.9, 0.001, ph * 0.3), (0, y + 0.0015, b), mat_simple("photo_steps", "#9a948a", 0.5), bev=0, parent=piv)
    # bride: white dress (a cone) and veil, groom: dark suit
    s = ph / 0.15
    cone = cyl("wp_bride_dress", 0.026 * s, 0.075 * s, (0.016 * s, y - 0.002, b + 0.002), M("photo_white"), r2=0.008 * s, verts=16)
    cone.parent = piv; cone.scale = (1, 0.15, 1)
    sp = lathe("wp_bride_head", [(0, 0), (0.0075 * s, 0.003 * s), (0.008 * s, 0.009 * s), (0.0, 0.016 * s)], (0.016 * s, y - 0.002, b + 0.078 * s), M("photo_skin"), segs=12, parent=piv)
    sp.scale = (1, 0.3, 1)
    veil = cyl("wp_veil", 0.012 * s, 0.05 * s, (0.02 * s, y - 0.001, b + 0.045 * s), M("photo_white"), r2=0.007 * s, verts=12, parent=piv)
    veil.scale = (1, 0.12, 1)
    groom = box("wp_groom", (0.026 * s, 0.002, 0.082 * s), (-0.016 * s, y - 0.002, b + 0.002), M("photo_dark"), bev=0, parent=piv)
    gh = lathe("wp_groom_head", [(0, 0), (0.0075 * s, 0.003 * s), (0.008 * s, 0.009 * s), (0.0, 0.016 * s)], (-0.016 * s, y - 0.002, b + 0.084 * s), M("photo_skin"), segs=12, parent=piv)
    gh.scale = (1, 0.3, 1)
    box("wp_shirt", (0.006 * s, 0.001, 0.03 * s), (-0.016 * s, y - 0.0035, b + 0.05 * s), M("photo_white"), bev=0, parent=piv)
    box("wp_bouquet", (0.012 * s, 0.002, 0.01 * s), (0.008 * s, y - 0.0035, b + 0.04 * s), M("rose"), bev=0, parent=piv)

wedding = standing_frame("wedding_photo", (0.80, 4.42, TOP_DR), -40, 0.19, 0.25, "silver", wedding_picture)

# --- ring dish and the ring ---------------------------------------------------
dish = lathe("ring_dish", [(0, 0), (0.022, 0), (0.026, 0.003), (0.042, 0.012), (0.045, 0.016), (0.043, 0.017), (0.024, 0.006), (0.0, 0.005)],
             (0.64, 4.29, TOP_DR), M("china"), segs=40)
ring = bpy.data.objects.new("wedding_ring", None)
bm = bmesh.new()
bmesh.ops.create_circle(bm, segments=40, radius=0.0095)
me = bpy.data.meshes.new("ring"); bm.to_mesh(me); bm.free()
ringob = obj("wedding_ring", me, None, (0.644, 4.286, TOP_DR + 0.0085), (R(8), R(-4), 0))
cu_r = bpy.data.curves.new("ringcurve", "CURVE"); cu_r.dimensions = "3D"
ringob_c = tube("wedding_ring_band", [(0.0095 * math.cos(a), 0.0095 * math.sin(a), 0) for a in [i * 2 * math.pi / 16 for i in range(17)]],
                0.0018, M("gold"), loc=(0.644, 4.286, TOP_DR + 0.0075), rot=(R(8), R(-4), 0), kind="POLY")
ringob_c.data.bevel_resolution = 4
bpy.data.objects.remove(ringob)

# --- his things on the dresser ---------------------------------------------
# aftershave, cap off
lathe("aftershave", [(0, 0), (0.026, 0), (0.028, 0.004), (0.028, 0.085), (0.02, 0.098), (0.009, 0.104), (0.009, 0.115), (0.0, 0.115)],
      (0.96, 4.36, TOP_DR), M("aftershave_green"), segs=6, smooth=False)
cyl("aftershave_label", 0.0285, 0.03, (0.96, 4.36, TOP_DR + 0.03), M("card"), verts=6)
cyl("aftershave_cap", 0.012, 0.022, (1.02, 4.30, TOP_DR + 0.012), M("black_plastic"), rot=(R(90), 0, R(30)), verts=20, bev=0.001)
# comb
cm = box("comb", (0.13, 0.026, 0.003), (0.95, 4.25, TOP_DR), M("tortoiseshell"), rot=(0, 0, R(-12)), bev=0.0008)
for i in range(24):
    t = (i - 11.5) / 12
    box("comb_tooth_%d" % i, (0.0015, 0.012, 0.0025), (0.95 + t * 0.06 * math.cos(R(-12)) + 0.012 * math.sin(R(-12)), 4.25 + t * 0.06 * math.sin(R(-12)) - 0.018 * math.cos(R(-12)), TOP_DR), M("tortoiseshell"), rot=(0, 0, R(-12)), bev=0)
# clothes brush, bristles down
# cufflink box, open and empty
cb = box("cufflink_box", (0.06, 0.05, 0.022), (0.46, 4.36, TOP_DR), M("leather_black"), rot=(0, 0, R(-20)), bev=0.002)
box("cufflink_box_velvet", (0.052, 0.042, 0.004), (0.46, 4.36, TOP_DR + 0.019), M("velvet_blue"), rot=(0, 0, R(-20)), bev=0.001)
lid = box("cufflink_box_lid", (0.06, 0.05, 0.012), (0.46, 4.36 + 0.03, TOP_DR + 0.022), M("leather_black"), rot=(R(-100), 0, R(-20)), bev=0.002, anchor="bottom")
# shaving nick: a twist of tissue with a spot of blood
tbm = bmesh.new()
bmesh.ops.create_icosphere(tbm, subdivisions=3, radius=0.022)
for v in tbm.verts:
    v.co *= 1.0 + 0.45 * noise.noise(v.co * 90.0)
    v.co.z *= 0.6
tob = bm_to_obj("tissue_crumpled", tbm, M("tissue"), (0.38, 4.27, TOP_DR + 0.012))
mbl, ntb, outb = new_mat("tissue_blood")
pb = principled(ntb, Base_Color=srgb("#f6f4ee"), Roughness=0.9, Subsurface_Weight=0.3)
spot = nd(ntb, "ShaderNodeTexVoronoi", Vector=coord(ntb), Scale=40.0)
cb_ = mixc(ntb, math_(ntb, "LESS_THAN", spot.outputs["Distance"], 0.2), srgb("#f6f4ee"), srgb("#8a1010"))
link(ntb, cb_, pb.inputs["Base Color"])
link(ntb, pb.outputs[0], outb.inputs["Surface"])
tob.data.materials[0] = mbl

# --- her things on the dresser, untouched: mirrored tray, scent, brush -----
box("vanity_tray", (0.28, 0.16, 0.008), (1.27, 4.37, TOP_DR), M("mirror"), rot=(0, 0, R(3)), bev=0.003)
add_dust(M("perfume_amber"), 1.2, scale=1.5)
add_dust(M("perfume_rose"), 1.2, scale=1.5)
add_dust(M("silver"), 0.5, scale=2.0)
lathe("perfume_1", [(0, 0), (0.03, 0), (0.033, 0.01), (0.033, 0.06), (0.012, 0.075), (0.008, 0.08), (0.0, 0.08)], (1.19, 4.39, TOP_DR + 0.008), M("perfume_amber"), segs=8, smooth=False)
lathe("perfume_1_stopper", [(0, 0), (0.007, 0), (0.02, 0.02), (0.016, 0.035), (0.0, 0.04)], (1.19, 4.39, TOP_DR + 0.088), M("perfume_amber"), segs=8, smooth=False)
lathe("perfume_2", [(0, 0), (0.022, 0), (0.025, 0.04), (0.02, 0.07), (0.006, 0.08), (0.006, 0.09), (0, 0.09)], (1.28, 4.41, TOP_DR + 0.008), M("perfume_rose"), segs=32)
lathe("perfume_2_bulb", [(0, 0), (0.012, 0.004), (0.014, 0.02), (0.0, 0.03)], (1.295, 4.35, TOP_DR + 0.008), M("velvet_blue"), segs=16)
lathe("perfume_3", [(0, 0), (0.018, 0), (0.018, 0.05), (0.008, 0.058), (0.0, 0.058)], (1.36, 4.36, TOP_DR + 0.008), M("glass"), segs=24)
lathe("perfume_3_cap", [(0, 0), (0.009, 0), (0.009, 0.02), (0.0, 0.022)], (1.36, 4.36, TOP_DR + 0.066), M("gold"), segs=16)
# hairbrush, face down
hb = box("hairbrush", (0.21, 0.07, 0.022), (1.06, 4.45, TOP_DR + 0.012), M("silver"), rot=(0, 0, R(-4)), bev=0.01)
box("hairbrush_bristles", (0.12, 0.06, 0.012), (1.04, 4.45, TOP_DR), M("bristle"), rot=(0, 0, R(-4)), bev=0.003)
# jewellery box, shut
box("jewel_box", (0.16, 0.11, 0.07), (1.35, 4.61, TOP_DR), M("walnut"), bev=0.004)
box("jewel_box_lid", (0.165, 0.115, 0.018), (1.35, 4.61, TOP_DR + 0.07), M("walnut"), bev=0.005)
# roses from her garden; he took one with him (the cut stem end is on the dresser)
lathe("bud_vase", [(0, 0), (0.025, 0), (0.03, 0.02), (0.012, 0.11), (0.014, 0.15), (0.0, 0.15)], (0.72, 4.58, TOP_DR), M("glass"), segs=32)
for i, (dx, dy, hgt, tilt) in enumerate([(0.0, 0.0, 0.32, -8), (0.01, -0.005, 0.27, 12)]):
    tube("rose_stem_%d" % i, [(0, 0, 0), (dx * 0.5 + 0.005 * i, dy, hgt * 0.5), (dx + 0.02 * math.sin(R(tilt)), dy, hgt)], 0.0025, M("leaf"),
         loc=(0.72, 4.58, TOP_DR + 0.01))
    bud = bmesh.new()
    bmesh.ops.create_icosphere(bud, subdivisions=2, radius=0.022)
    for v in bud.verts:
        v.co *= 1.0 + 0.25 * noise.noise(v.co * 160.0 + Vector((i, 0, 0)))
    bm_to_obj("rose_head_%d" % i, bud, M("rose"), (0.72 + dx + 0.02 * math.sin(R(tilt)), 4.58 + dy, TOP_DR + 0.01 + hgt + 0.012), smooth=True)
tube("rose_cut_end", [(0, 0, 0), (0.06, 0.008, 0), (0.11, 0.0, 0.002)], 0.0025, M("leaf"), loc=(0.70, 4.26, TOP_DR + 0.003))
for i in range(3):
    lf = bmesh.new()
    bmesh.ops.create_circle(lf, cap_ends=True, segments=10, radius=0.016)
    for v in lf.verts:
        v.co.x *= 1.6
        v.co.z += 0.004 * (v.co.x / 0.025) ** 2
    bm_to_obj("rose_leaf_%d" % i, lf, M("leaf"), (0.74 + 0.035 * i, 4.255 + 0.01 * (i % 2), TOP_DR + 0.002), (0, 0, R(30 + 50 * i)))
# a note tucked into the mirror frame, in his capitals
note = box("note_in_mirror", (0.175, 0.001, 0.105), (-0.33 + 0.125, -0.02, 0.13), M("paper"), bev=0, parent=mirror_pivot, rot=(0, R(-4), 0))
nt_ = text("note_text", "BACK BY TEN\nLOVE, H", 0.024, (-0.33 + 0.125, -0.022, 0.19), (R(90), R(4), 0), M("ink_black"), parent=mirror_pivot, spacing=1.0)
nt_.data.offset_x = 0
_dresser_objs += [o for o in bpy.data.objects if o.name not in _before_dprops]
DRESSER_Y = 3.43
_mx = Matrix.Translation((0.0, DRESSER_Y, 0)) @ Matrix.Rotation(R(90), 4, "Z") @ Matrix.Translation((-DR_X0, -DR_Y1, 0))
bpy.context.view_layer.update()
for o in _dresser_objs:
    if o.parent is None:
        o.matrix_world = _mx @ o.matrix_world
log("dresser props")


# --- ironing board, still up, iron on its heel and still steaming ------------
IB_X, IB_Y0, IB_Y1, IB_Z = 1.0, 1.50, 2.70, 0.86
ib_len = IB_Y1 - IB_Y0
ibm = bmesh.new()
outline = []
for i in range(41):
    t = i / 40
    yy = IB_Y0 + t * ib_len
    # pointed nose toward the camera end (IB_Y0)
    half = 0.185 * (1 - (1 - min(1.0, t / 0.42)) ** 2.4) if t < 0.42 else 0.185
    half = max(half, 0.012)
    outline.append((yy, half))
top = [ibm.verts.new((IB_X + h, yy, IB_Z)) for yy, h in outline] + [ibm.verts.new((IB_X - h, yy, IB_Z)) for yy, h in reversed(outline)]
ibm.faces.new(top)
bmesh.ops.triangulate(ibm, faces=ibm.faces[:])
ext = bmesh.ops.extrude_face_region(ibm, geom=ibm.faces[:])
for v in [e for e in ext["geom"] if isinstance(e, bmesh.types.BMVert)]:
    v.co.z -= 0.025
board = bm_to_obj("ironing_board", ibm, M("ironing_cover"))
bevel(board, 0.01, 3)
for i, (y_a, y_b) in enumerate([(IB_Y0 + 0.25, IB_Y1 - 0.12), (IB_Y1 - 0.12, IB_Y0 + 0.25)]):
    tube("ib_leg_%d" % i, [(IB_X + (0.12 if i else -0.12), y_a, IB_Z - 0.03), (IB_X + (0.12 if i else -0.12), y_b, 0.012)], 0.011, M("steel_dull"), kind="POLY")
    tube("ib_foot_%d" % i, [(IB_X - 0.15, y_b, 0.012), (IB_X + 0.15, y_b, 0.012)], 0.012, M("rubber"), kind="POLY")
# wire iron rest at the square end
tube("ib_rest", [(IB_X - 0.09, IB_Y1 - 0.02, IB_Z - 0.01), (IB_X - 0.09, IB_Y1 + 0.14, IB_Z - 0.01), (IB_X + 0.09, IB_Y1 + 0.14, IB_Z - 0.01), (IB_X + 0.09, IB_Y1 - 0.02, IB_Z - 0.01)], 0.004, M("chrome"), kind="POLY")
# the iron, standing on its heel
iron_piv = bpy.data.objects.new("iron", None); COLL.objects.link(iron_piv)
iron_piv.location = (IB_X + 0.02, IB_Y1 + 0.02, IB_Z + 0.065)
iron_piv.rotation_euler = Euler((0, R(-90), R(-40)), "XYZ")
def sole_outline(n=28):
    pts = []
    for i in range(n):
        t = i / (n - 1)
        x = -0.065 + t * 0.215
        half = 0.056 if t < 0.45 else 0.056 * (1 - ((t - 0.45) / 0.55) ** 2.2)
        pts.append((x, max(half, 0.003)))
    return [(x, h) for x, h in pts] + [(x, -h) for x, h in reversed(pts[1:-1])]
ol = sole_outline()
irb = bmesh.new()
levels = [(0.0, 1.0, 0.0), (0.011, 1.0, 0.0), (0.013, 0.96, 0.0), (0.03, 0.93, 0.01), (0.055, 0.82, 0.02), (0.068, 0.62, 0.03), (0.072, 0.40, 0.035)]
rings = []
for z, sc, xoff in levels:
    rings.append([irb.verts.new(((x + 0.065) * sc - 0.065 + xoff * 0.4, y * sc, z)) for x, y in ol])
for r0, r1 in zip(rings[:-1], rings[1:]):
    for i in range(len(ol)):
        j = (i + 1) % len(ol)
        irb.faces.new((r0[i], r0[j], r1[j], r1[i]))
irb.faces.new(rings[0][::-1]); irb.faces.new(rings[-1])
bmesh.ops.recalc_face_normals(irb, faces=irb.faces)
iron_body = bm_to_obj("iron_body", irb, [M("iron_body"), M("chrome")], parent=iron_piv, smooth=True)
for pl in iron_body.data.polygons:
    zc = sum(iron_body.data.vertices[v].co.z for v in pl.vertices) / len(pl.vertices)
    pl.material_index = 1 if zc < 0.0115 else 0
subsurf(iron_body, 2)
tube("iron_handle", [(-0.07, 0, 0.06), (-0.055, 0, 0.12), (0.03, 0, 0.125), (0.1, 0, 0.065)], 0.011, M("black_plastic"), parent=iron_piv)
cyl("iron_dial", 0.017, 0.012, (-0.01, 0.0, 0.066), M("cream_plastic"), verts=20, parent=iron_piv)
cyl("iron_cord_boot", 0.01, 0.04, (-0.075, 0.0, 0.05), M("black_plastic"), rot=(0, R(-60), 0), verts=12, parent=iron_piv)
# flex from the iron's heel down to the socket on the wall
tube("iron_flex", [(IB_X - 0.02, IB_Y1 + 0.02, IB_Z - 0.02), (IB_X - 0.16, IB_Y1 + 0.08, IB_Z - 0.3), (IB_X - 0.32, IB_Y1 - 0.15, 0.2),
                   (0.38, 1.98, 0.012), (0.12, 1.84, 0.012), (0.03, 1.80, 0.30)], 0.0035, M("cord_white"))
box("wall_socket", (0.012, 0.085, 0.085), (0.006, 1.80, 0.27), M("cream_plastic"), bev=0.004)
cyl("wall_plug", 0.02, 0.035, (0.012, 1.80, 0.31), M("cream_plastic"), rot=(0, R(90), 0), verts=16)

# the steam: a thin plume rising from the soleplate into the sunbeam
STEAM_O = Vector((IB_X + 0.06, IB_Y1 - 0.03, IB_Z + 0.09))
spts = []
for i in range(10):
    t = i / 9
    spts.append(STEAM_O + Vector((0.035 * math.sin(t * 6.0) * t, -0.02 * t + 0.03 * math.sin(t * 4.3 + 1) * t, 0.34 * t)))
st_curve = tube("steam_path", [tuple(p) for p in spts], 0.05, None, res=8)
st_curve.data.bevel_depth = 0.03
st_curve.data.use_fill_caps = True
# taper so the plume opens as it rises
taper = bpy.data.curves.new("steam_taper", "CURVE"); taper.dimensions = "2D"
tsp = taper.splines.new("BEZIER"); tsp.bezier_points.add(2)
for bp, (x, y) in zip(tsp.bezier_points, [(0, 0.08), (0.5, 0.5), (1.0, 1.0)]):
    bp.co = (x, y, 0); bp.handle_left_type = bp.handle_right_type = "AUTO"
tob_ = bpy.data.objects.new("steam_taper", taper); COLL.objects.link(tob_); tob_.hide_render = True
st_curve.data.taper_object = tob_
stm, snt, sout = new_mat("steam")
sco = coord(snt)
snz = nd(snt, "ShaderNodeTexNoise", Vector=nd(snt, "ShaderNodeMapping", Vector=sco, Scale=(1, 1, 0.3)).outputs[0], Scale=16.0, Detail=8.0, Roughness=0.65, Distortion=2.0)
ssep = nd(snt, "ShaderNodeSeparateXYZ", Vector=sco)
fade = math_(snt, "SUBTRACT", 1.0, math_(snt, "DIVIDE", math_(snt, "SUBTRACT", ssep.outputs[2], STEAM_O.z), 0.34), clamp=True)
wisp = math_(snt, "MULTIPLY", math_(snt, "SUBTRACT", snz.outputs[0], 0.45), 4.0, clamp=True)
dens = math_(snt, "MULTIPLY", math_(snt, "MULTIPLY", wisp, math_(snt, "POWER", fade, 1.0)), 28.0)
svol = nd(snt, "ShaderNodeVolumePrincipled", Density=dens, Anisotropy=0.6, Color=srgb("#ffffff"))
link(snt, svol.outputs[0], sout.inputs["Volume"])
st_curve.data.materials.append(stm)

# spray starch can on the board's nose end
lathe("starch_can", [(0, 0), (0.032, 0), (0.033, 0.006), (0.033, 0.17), (0.026, 0.19), (0.0, 0.19)], (IB_X - 0.05, IB_Y0 + 0.62, IB_Z), M("chrome"), segs=24)
cyl("starch_label", 0.0335, 0.12, (IB_X - 0.05, IB_Y0 + 0.62, IB_Z + 0.025), mat_simple("starch_label", "#8a2a22", 0.4), verts=24)
cyl("starch_cap", 0.024, 0.04, (IB_X - 0.05, IB_Y0 + 0.62, IB_Z + 0.19), mat_simple("starch_cap", "#d8d0c0", 0.3), verts=20)

CAM_POS_GUESS = Vector((3.3, 0.3, 1.6))
# on the board, in the sun: the scissors, and what he trimmed off the rose he took
SC = Vector((IB_X + 0.02, IB_Y0 + 0.95, IB_Z + 0.001))
scis = bpy.data.objects.new("scissors", None); COLL.objects.link(scis)
scis.location = SC; scis.rotation_euler = (0, 0, R(-35))
for k, ang in enumerate((R(7), R(-7))):
    bl = bmesh.new()
    pts_ = [(0.0, -0.004), (0.095, -0.0015), (0.10, 0.0), (0.0, 0.006), (-0.012, 0.004)]
    vs_ = [bl.verts.new((x, y, 0.0015 * k)) for x, y in pts_]
    bl.faces.new(vs_)
    ex_ = bmesh.ops.extrude_face_region(bl, geom=bl.faces[:])
    for v in [e for e in ex_["geom"] if isinstance(e, bmesh.types.BMVert)]:
        v.co.z += 0.0015
    o_ = bm_to_obj("scissor_blade_%d" % k, bl, M("chrome"), parent=scis, rot=(0, 0, ang))
    ring_pts = [(-0.035 + 0.016 * math.cos(a_), (0.012 if k else -0.012) + 0.011 * math.sin(a_), 0.003) for a_ in [i * math.tau / 16 for i in range(17)]]
    tube("scissor_handle_%d" % k, ring_pts, 0.003, mat_simple("handle_black", "#151515", 0.4), kind="POLY", parent=scis)
    tube("scissor_shank_%d" % k, [(-0.012, 0.0, 0.003), (-0.022, (0.008 if k else -0.008), 0.003)], 0.0028, M("handle_black"), kind="POLY", parent=scis)
tube("rose_trim_stem", [(0, 0, 0), (0.05, 0.006, 0.0), (0.09, 0.0, 0.002)], 0.0028, M("leaf"), loc=(SC.x - 0.06, SC.y + 0.12, IB_Z + 0.003), rot=(0, 0, R(70)))
for k in range(4):
    lf = bmesh.new()
    bmesh.ops.create_circle(lf, cap_ends=True, segments=12, radius=0.017)
    for v in lf.verts:
        v.co.x *= 1.6
        v.co.z += 0.003 * (v.co.x / 0.027) ** 2
    bm_to_obj("rose_trim_leaf_%d" % k, lf, M("leaf"), (SC.x - 0.07 + 0.03 * k, SC.y + 0.06 + 0.035 * (k % 2), IB_Z + 0.004), (0, 0, R(20 + 70 * k)))
for k in range(2):
    pt = bmesh.new()
    bmesh.ops.create_circle(pt, cap_ends=True, segments=14, radius=0.014)
    for v in pt.verts:
        v.co.z += 0.004 * (v.co.length / 0.014) ** 2
        v.co.y *= 0.8
    bm_to_obj("rose_petal_%d" % k, pt, M("rose"), (SC.x + 0.05 + 0.03 * k, SC.y - 0.07 + 0.02 * k, IB_Z + 0.004), (0, 0, R(40 * k)))

# --- her chair, against the back wall, with her cardigan where she left it ---
CH = Vector((0.95, 4.28, 0))
chair_parts = []
for i, (lx, ly) in enumerate([(-0.2, -0.2), (0.2, -0.2), (-0.2, 0.2), (0.2, 0.2)]):
    hgt = 0.45 if ly < 0 else 0.92
    chair_parts.append(box("chair_leg_%d" % i, (0.032, 0.032, hgt), (CH.x + lx, CH.y + ly, 0), M("walnut_z"), bev=0.004))
seat = box("chair_seat", (0.46, 0.44, 0.05), (CH.x, CH.y, 0.42), mat_fabric("seat_fabric", "#5a6a50", sheen=0.8, weave=150), bev=0.015)
chair_parts.append(seat)
chair_parts.append(box("chair_rail_top", (0.46, 0.035, 0.09), (CH.x, CH.y + 0.2, 0.83), M("walnut"), bev=0.008))
for i in range(3):
    chair_parts.append(box("chair_slat_%d" % i, (0.03, 0.018, 0.34), (CH.x - 0.1 + 0.1 * i, CH.y + 0.2, 0.48), M("walnut_z"), bev=0.004))
# cardigan: body over the seat, shoulders over the back rail, sleeves hanging
cg = grid("her_cardigan", 64, 36, 1.30, 0.74, M("cardigan"), loc=(CH.x + 0.05, CH.y - 0.12, 0.98))
_bm = bmesh.new(); _bm.from_mesh(cg.data)
_kill = [f for f in _bm.faces if abs(f.calc_center_median().x) > 0.25 and f.calc_center_median().y < 0.19]
bmesh.ops.delete(_bm, geom=_kill, context="FACES")
_bm.to_mesh(cg.data); _bm.free()
cg.rotation_euler = (0, 0, R(-62))
_btn_idx = sorted([v.index for v in cg.data.vertices if abs(v.co.x) < 0.011 and -0.33 < v.co.y < 0.16], key=lambda i: cg.data.vertices[i].co.y)
for v in cg.data.vertices:
    v.co.z += 0.06 * noise.noise(Vector((v.co.x * 5, v.co.y * 5, 1.3))) + 0.12 * max(0.0, v.co.y)
cloth_drop(cg, chair_parts + [floor], frames=70, mass=0.25, stiff=5.0, bend=0.02, thickness=0.006, self_col=True)
s_ = cg.modifiers.new("solid", "SOLIDIFY"); s_.thickness = 0.008; s_.offset = 0
s2_ = cg.modifiers.new("subd", "SUBSURF"); s2_.levels = 1; s2_.render_levels = 2
cg.data.shade_smooth()
bpy.context.view_layer.update()
mat_simple("pearl", "#efe8e0", 0.2, coat=1.0)
for k, vi in enumerate(_btn_idx[::max(1, len(_btn_idx) // 5)][:5]):
    v = cg.data.vertices[vi]
    pw = cg.matrix_world @ v.co
    nw = (cg.matrix_world.to_3x3() @ v.normal).normalized()
    if nw.dot(CAM_POS_GUESS - pw) < 0:
        nw = -nw
    b_ = cyl("cardigan_button_%d" % k, 0.0065, 0.003, tuple(pw + nw * 0.004), M("pearl"), verts=16)
    b_.rotation_euler = nw.to_track_quat("Z", "Y").to_euler()
log("ironing, chair")

# --- rug at the foot of the bed --------------------------------------------
# a bedside rug on his side, where his feet go in the morning
rug = box("rug", (1.2, 0.66, 0.012), (1.88, 2.78, 0.0), M("rug"), rot=(0, 0, R(92)), bev=0.006)

# --- his slippers, stepped out of where he sat -----------------------------
def slipper(name, loc, yaw, matname, roll=0.0):
    """flat sole with a closed toe-cap over the front"""
    pv = bpy.data.objects.new(name, None); COLL.objects.link(pv)
    pv.location = loc; pv.rotation_euler = (roll, 0, yaw)
    sb = bmesh.new()
    ring_ = []
    for i in range(32):
        a = i / 32 * math.tau
        y = 0.135 * math.sin(a)
        wdt = 0.045 if y < 0 else 0.052 - 0.01 * (y / 0.135) ** 2
        ring_.append(sb.verts.new((wdt * math.cos(a), y, 0.0)))
    f = sb.faces.new(ring_)
    ex = bmesh.ops.extrude_face_region(sb, geom=[f])
    for v in [e for e in ex["geom"] if isinstance(e, bmesh.types.BMVert)]:
        v.co.z += 0.018
    bm_to_obj(name + "_sole", sb, M("rubber"), parent=pv)
    up = bmesh.new()
    bmesh.ops.create_uvsphere(up, u_segments=24, v_segments=12, radius=1.0)
    bmesh.ops.delete(up, geom=[v for v in up.verts if v.co.z < -0.05], context="VERTS")
    for v in up.verts:
        v.co = Vector((v.co.x * 0.05, v.co.y * 0.085 + 0.045, max(v.co.z, 0.0) * 0.05 + 0.016))
    o = bm_to_obj(name + "_upper", up, M(matname), parent=pv, smooth=True)
    sol = o.modifiers.new("solid", "SOLIDIFY"); sol.thickness = 0.006
    box(name + "_insole", (0.085, 0.25, 0.004), (0, 0.0, 0.018), M(matname), bev=0.002, parent=pv)
    return pv
mat_fabric("slipper_his", "#5a3a2a", "#2a2a36", pattern="check", scale=3.0, weave=100)
mat_fabric("slipper_hers", "#b8a0b8", sheen=1.0, rough=0.9, weave=200)
add_dust(M("slipper_hers"), 1.2)
slipper("slipper_l", (2.02, 2.70, 0.012), R(-24), "slipper_his")
slipper("slipper_r", (1.80, 2.50, 0.012), R(38), "slipper_his")
# hers: still paired, side by side, on her side of the bed where she stepped into them
slipper("her_slipper_l", (3.80, 3.86, 0.0), R(180 + 92), "slipper_hers")
slipper("her_slipper_r", (3.80, 3.73, 0.0), R(180 + 88), "slipper_hers")

# --- shoe things: newspaper on the floor, polish open, brush, duster --------
NP = Vector((1.70, 2.0, 0)); paper_ob = grid("newspaper", 12, 8, 0.58, 0.40, M("newsprint"), loc=(NP.x, NP.y, 0.003))
paper_ob.rotation_euler = (0, 0, R(14))
for v in paper_ob.data.vertices:
    v.co.z += 0.004 * max(0.0, v.co.x / 0.29) ** 2
text("newspaper_headline", "GAZETTE", 0.05, (NP.x - 0.09, NP.y + 0.09, 0.006), (0, 0, R(14)), M("ink_black"))
cyl("polish_tin", 0.038, 0.018, (NP.x - 0.13, NP.y - 0.08, 0.006), M("steel_dull"), verts=28)
cyl("polish_wax", 0.035, 0.002, (NP.x - 0.13, NP.y - 0.08, 0.024), M("leather_black"), verts=28)
lid_ = cyl("polish_lid", 0.039, 0.01, (NP.x - 0.04, NP.y - 0.15, 0.006), mat_simple("polish_lid", "#b8941e", 0.3, metal=0.8), verts=28)
box("shoe_brush", (0.15, 0.055, 0.03), (NP.x + 0.1, NP.y + 0.02, 0.02), M("walnut"), rot=(0, 0, R(40)), bev=0.008)
box("shoe_brush_bristle", (0.14, 0.05, 0.02), (NP.x + 0.1, NP.y + 0.02, 0.003), M("leather_black"), rot=(0, 0, R(40)), bev=0.002)
rag = grid("polish_rag", 14, 14, 0.22, 0.22, mat_fabric("rag", "#8a7a62", weave=120), loc=(NP.x - 0.25, NP.y + 0.12, 0.02))
for v in rag.data.vertices:
    v.co.z = 0.012 + 0.03 * max(0, noise.noise(Vector((v.co.x * 14, v.co.y * 14, 2.0))))
rag.modifiers.new("subd", "SUBSURF").levels = 1
rag.data.shade_smooth()
log("floor things")


# --- bedside things ----------------------------------------------------------
def table_lamp(name, x, y, z, shade_col="lampshade", dusty=False):
    base = lathe(name + "_base", [(0, 0), (0.07, 0), (0.072, 0.012), (0.05, 0.03), (0.06, 0.1), (0.045, 0.2), (0.018, 0.25), (0.012, 0.28), (0.0, 0.28)],
                 (x, y, z), M("china") if not dusty else M("her_china"), segs=40)
    cyl(name + "_stem", 0.006, 0.08, (x, y, z + 0.28), M("brass"), verts=12)
    shade = lathe(name + "_shade", [(0.16, 0.0), (0.155, 0.003), (0.10, 0.2), (0.098, 0.204), (0.096, 0.2), (0.152, 0.003)],
                  (x, y, z + 0.24), M(shade_col), segs=48)
    return shade

mat_simple("her_china", "#efe6dc", 0.15, coat=0.4)
mat_fabric("her_shade", "#b89088", sheen=0.4, rough=0.8, weave=300, sss=0.2)
for nm in ("her_china", "her_shade"):
    add_dust(M(nm), 0.8, even=0.6)

NS_TOP = NS_H
# his: lamp, alarm clock, pills, water, the book he is reading and the glasses he forgot
table_lamp("his_lamp", 1.80, 4.52, NS_TOP)
ck = bpy.data.objects.new("alarm_clock", None); COLL.objects.link(ck)
ck.location = (2.04, 4.38, NS_TOP); ck.rotation_euler = (0, 0, R(-20))
cyl("clock_body", 0.045, 0.035, (0, 0, 0.055), mat_simple("clock_red", "#7a1a14", 0.3, metal=0.3), rot=(R(90), 0, 0), verts=32, parent=ck)
cyl("clock_face", 0.04, 0.002, (0, -0.0185, 0.055), M("clock_face"), rot=(R(90), 0, 0), verts=32, parent=ck)
box("clock_hand_h", (0.0025, 0.001, 0.022), (0, -0.021, 0.055), M("ink_black"), rot=(0, R(-195), 0), bev=0, parent=ck)
box("clock_hand_m", (0.002, 0.001, 0.032), (0, -0.022, 0.055), M("ink_black"), rot=(0, R(-125), 0), bev=0, parent=ck)
for sx in (-1, 1):
    lathe("clock_bell_%d" % sx, [(0, 0), (0.022, 0.0), (0.02, 0.012), (0.0, 0.016)], (sx * 0.028, 0.0, 0.088), M("brass"), rot=(0, R(sx * 35), 0), segs=20, parent=ck)
    tube("clock_leg_%d" % sx, [(sx * 0.02, 0, 0.022), (sx * 0.032, 0, 0.0)], 0.003, M("brass"), parent=ck, kind="POLY")
box("pill_box", (0.16, 0.04, 0.022), (1.93, 4.36, NS_TOP), mat_simple("pill_base", "#e8e8e0", 0.3), rot=(0, 0, R(4)), bev=0.003)
for i in range(7):
    c = ["#c84040", "#e09030", "#e0d040", "#50a050", "#4080c0", "#7050a0", "#c060a0"][i]
    box("pill_lid_%d" % i, (0.02, 0.038, 0.004), (1.93 - 0.069 + 0.023 * i, 4.36 + 0.0016 * i, NS_TOP + 0.022), mat_simple("pill_lid_%d" % i, c, 0.3), rot=(0, 0, R(4)), bev=0.001)
# Saturday's lid left open
bpy.data.objects["pill_lid_5"].rotation_euler = (R(-110), 0, R(4))
bpy.data.objects["pill_lid_5"].location.y += 0.02
bpy.data.objects["pill_lid_5"].location.z += 0.004
lathe("water_glass", [(0, 0), (0.032, 0), (0.036, 0.11), (0.034, 0.11), (0.029, 0.004), (0.0, 0.004)], (2.06, 4.52, NS_TOP), M("glass"), segs=40)
lathe("water_in_glass", [(0, 0.004), (0.029, 0.004), (0.0318, 0.06), (0.0, 0.06)], (2.06, 4.52, NS_TOP), M("water_glass_fill"), segs=40)
book_his = box("his_book", (0.15, 0.22, 0.035), (1.86, 4.38, NS_TOP), mat_simple("book_green", "#24402c", 0.6), rot=(0, 0, R(80)), bev=0.002)
box("his_book_pages", (0.145, 0.212, 0.03), (1.862, 4.381, NS_TOP + 0.0025), M("paper"), rot=(0, 0, R(80)), bev=0.0)

def spectacles(name, loc, yaw, mat, pitch=0.0, w=0.135):
    pv = bpy.data.objects.new(name, None); COLL.objects.link(pv)
    pv.location = loc; pv.rotation_euler = (pitch, 0, yaw)
    for sx in (-1, 1):
        rim = [(sx * 0.033 + 0.024 * math.cos(a), 0.0, 0.017 * math.sin(a) + 0.017) for a in [i * 2 * math.pi / 20 for i in range(21)]]
        tube(name + "_rim%d" % sx, rim, 0.0016, M(mat), kind="POLY", parent=pv)
        lens = bmesh.new()
        bmesh.ops.create_circle(lens, cap_ends=True, segments=20, radius=1.0)
        for v in lens.verts:
            v.co = Vector((sx * 0.033 + 0.023 * v.co.x, 0.0, 0.017 + 0.016 * v.co.y))
        bm_to_obj(name + "_lens%d" % sx, lens, M("glass"), parent=pv)
        # folded arms
        tube(name + "_arm%d" % sx, [(sx * 0.057, 0.0, 0.025), (sx * 0.06, 0.01, 0.024), (-sx * 0.02, 0.012, 0.022)], 0.0013, M(mat), parent=pv)
    tube(name + "_bridge", [(-0.01, 0, 0.026), (0, 0, 0.03), (0.01, 0, 0.026)], 0.0015, M(mat), parent=pv)
    return pv
spectacles("his_glasses", (1.88, 4.37, NS_TOP + 0.036), R(-15), "tortoiseshell")

# hers: lamp, the book she didn't finish, her glasses on it, hand cream. Dust on all of it.
table_lamp("her_lamp", 4.08, 4.52, NS_TOP, shade_col="her_shade", dusty=True)
mat_simple("book_red", "#6a2020", 0.6); add_dust(M("book_red"), 0.9, even=0.6)
mat_simple("her_pages", "#e8e0cc", 0.85); add_dust(M("her_pages"), 0.9, even=0.6)
box("her_book", (0.14, 0.21, 0.028), (3.93, 4.40, NS_TOP), M("book_red"), rot=(0, 0, R(-6)), bev=0.002)
box("her_book_pages", (0.135, 0.205, 0.024), (3.932, 4.40, NS_TOP + 0.002), M("her_pages"), rot=(0, 0, R(-6)), bev=0)
box("her_bookmark", (0.012, 0.06, 0.001), (3.94, 4.29, NS_TOP + 0.016), mat_simple("ribbon", "#c8a040", 0.4), rot=(R(-70), 0, R(-6)), bev=0)
mat_simple("her_frames", "#5a1a3a", 0.3); add_dust(M("her_frames"), 0.9, even=0.6)
spectacles("her_glasses", (3.93, 4.41, NS_TOP + 0.029), R(10), "her_frames")
lathe("hand_cream", [(0, 0), (0.035, 0), (0.035, 0.035), (0.0, 0.035)], (4.10, 4.34, NS_TOP), mat_simple("cream_jar", "#3a5a8a", 0.3), segs=32)
add_dust(M("cream_jar"), 0.9, even=0.6)
add_dust(M("velvet_blue"), 0.0)
log("bedside things")

# --- walls: calendar, picture over the bed, curtains, radiator ------------------
# calendar on the back wall over his cabinet; Saturday the 14th is circled
cal_x, cal_z = 1.70, 1.42
box("calendar_back", (0.30, 0.006, 0.44), (cal_x, D - 0.003, cal_z), M("paper"), bev=0)
box("calendar_picture", (0.28, 0.002, 0.17), (cal_x, D - 0.007, cal_z + 0.255), mat_simple("cal_pic", "#5a7a9a", 0.6), bev=0)
box("calendar_picture_hill", (0.28, 0.002, 0.06), (cal_x, D - 0.0085, cal_z + 0.255), mat_simple("cal_hill", "#4a6a3a", 0.7), bev=0)
text("calendar_month", "SEPTEMBER", 0.032, (cal_x, D - 0.008, cal_z + 0.215), (R(90), 0, 0), M("ink_black"))
for r_ in range(5):
    for c_ in range(7):
        day = r_ * 7 + c_ - 1
        if 1 <= day <= 30:
            text("cal_d%d" % day, str(day), 0.016, (cal_x - 0.12 + c_ * 0.04, D - 0.008, cal_z + 0.17 - r_ * 0.034), (R(90), 0, 0),
                 M("ink_red") if c_ == 0 else M("ink_black"))
# the circle round the 14th, in red biro, with a time
cx_, cz_ = cal_x - 0.12 + 1 * 0.04 + 0.0, cal_z + 0.17 - 2 * 0.034
tube("cal_circle", [(cx_ + 0.022 * math.cos(a), D - 0.0085, cz_ + 0.016 * math.sin(a)) for a in [i * 2 * math.pi / 24 + 0.3 for i in range(27)]], 0.0012, M("ink_red"), kind="POLY")
text("cal_note", "7.00", 0.011, (cx_ + 0.004, D - 0.0085, cz_ - 0.021), (R(90), 0, 0), M("ink_red"))
tube("cal_nail", [(cal_x, D, cal_z + 0.44), (cal_x, D - 0.015, cal_z + 0.445)], 0.002, M("steel_dull"), kind="POLY")

# over the bed: their wedding portrait, hand-tinted, the one everybody has
def flat_poly(name, pts, mat, parent, depth):
    bm_ = bmesh.new()
    vs = [bm_.verts.new((x, -depth, z)) for x, z in pts]
    bm_.faces.new(vs)
    return bm_to_obj(name, bm_, mat, parent=parent)

def ellipse(cx, cz, rx, rz, n=28, rot=0.0):
    out = []
    for i in range(n):
        a_ = i / n * math.tau
        x, z = rx * math.cos(a_), rz * math.sin(a_)
        out.append((cx + x * math.cos(rot) - z * math.sin(rot), cz + x * math.sin(rot) + z * math.cos(rot)))
    return out

PW, PH = 0.66, 0.52        # outer frame
IW, IH = 0.42, 0.32        # photograph
portrait = bpy.data.objects.new("wedding_portrait", None); COLL.objects.link(portrait)
portrait.location = (BED_CX, D - 0.004, 1.30)
fr_m = mat_simple("portrait_frame", "#2a1a10", 0.35, coat=0.6)
for nm_, sz_, off_ in [("t", (PW, 0.035, 0.045), (0, PH - 0.045)), ("b", (PW, 0.035, 0.045), (0, 0)),
                       ("l", (0.045, 0.035, PH), (-PW / 2 + 0.0225, 0)), ("r", (0.045, 0.035, PH), (PW / 2 - 0.0225, 0))]:
    box("portrait_frame_" + nm_, sz_, (off_[0], -0.0175, off_[1]), fr_m, bev=0.008, parent=portrait)
box("portrait_mount", (PW - 0.08, 0.004, PH - 0.08), (0, -0.006, 0.04), mat_simple("mount", "#e8e0cc", 0.8), bev=0, parent=portrait)
box("portrait_glass", (PW - 0.08, 0.002, PH - 0.08), (0, -0.03, 0.04), M("window_glass"), bev=0, parent=portrait)
photo = bpy.data.objects.new("portrait_photo", None); COLL.objects.link(photo)
photo.parent = portrait
photo.location = (0, -0.009, PH / 2)
# sepia ground with a soft vignette
gm, gnt, gout = new_mat("portrait_ground")
gco = coord(gnt)
glen = nd(gnt, "ShaderNodeVectorMath", props={"operation": "LENGTH"})
link(gnt, nd(gnt, "ShaderNodeMapping", Vector=gco, Scale=(1.0 / 0.21, 1.0, 1.0 / 0.16)).outputs[0], glen.inputs[0])
gcol = ramp(gnt, glen.outputs[1], [(0.0, srgb("#d9cdb2")), (0.6, srgb("#b8a684")), (1.05, srgb("#5e4e3a"))])
gp = principled(gnt, Base_Color=gcol, Roughness=0.45)
link(gnt, gp.outputs[0], gout.inputs["Surface"])
flat_poly("photo_ground", [(-IW / 2, -IH / 2), (IW / 2, -IH / 2), (IW / 2, IH / 2), (-IW / 2, IH / 2)], gm, photo, 0.0)
suit = mat_simple("ph_suit", "#2b2622", 0.6)
shirt = mat_simple("ph_shirt", "#efe9dc", 0.6)
skin = mat_simple("ph_skin", "#d6b090", 0.6)
hair_g = mat_simple("ph_hair_g", "#3a2c22", 0.6)
hair_b = mat_simple("ph_hair_b", "#6a4a30", 0.6)
dress = mat_simple("ph_dress", "#f4efe4", 0.55)
veil = mat_simple("ph_veil", "#ece6da", 0.6)
lips = mat_simple("ph_lips", "#b0605a", 0.6)
# veil behind the bride
flat_poly("ph_veil", [(0.035, 0.115), (0.085, 0.118), (0.12, 0.07), (0.145, -0.02), (0.175, -0.16), (0.005, -0.16), (0.018, 0.03), (0.022, 0.09)], veil, photo, 0.0006)
# groom: suit, shirt front, tie, head
flat_poly("ph_groom_suit", [(-0.20, -0.16), (-0.185, -0.03), (-0.16, 0.012), (-0.12, 0.028), (-0.088, 0.036), (-0.052, 0.036), (-0.02, 0.026), (0.01, 0.0), (0.03, -0.06), (0.035, -0.16)], suit, photo, 0.0012)
flat_poly("ph_groom_shirt", [(-0.088, 0.036), (-0.052, 0.036), (-0.064, -0.035), (-0.076, -0.035)], shirt, photo, 0.0018)
flat_poly("ph_groom_tie", [(-0.073, 0.03), (-0.067, 0.03), (-0.065, -0.02), (-0.070, -0.028), (-0.075, -0.02)], suit, photo, 0.0024)
flat_poly("ph_groom_flower", ellipse(-0.115, 0.0, 0.009, 0.009, 12), shirt, photo, 0.0018)
flat_poly("ph_groom_neck", [(-0.083, 0.06), (-0.057, 0.06), (-0.055, 0.034), (-0.085, 0.034)], skin, photo, 0.0016)
flat_poly("ph_groom_hair", ellipse(-0.069, 0.098, 0.028, 0.026, 28, 0.15), hair_g, photo, 0.0014)
flat_poly("ph_groom_head", ellipse(-0.07, 0.078, 0.024, 0.031, 28, 0.12), skin, photo, 0.0020)
# bride: dress, shoulders, head tilted to him, bouquet
flat_poly("ph_bride_dress", [(-0.005, -0.16), (0.0, -0.06), (0.02, 0.0), (0.035, 0.018), (0.06, 0.012), (0.09, 0.018), (0.11, 0.0), (0.125, -0.06), (0.15, -0.16)], dress, photo, 0.0026)
flat_poly("ph_bride_neck", [(0.045, 0.05), (0.07, 0.05), (0.078, 0.016), (0.04, 0.016)], skin, photo, 0.0028)
flat_poly("ph_bride_hair", ellipse(0.058, 0.084, 0.03, 0.03, 28, -0.25), hair_b, photo, 0.0030)
flat_poly("ph_bride_head", ellipse(0.054, 0.072, 0.022, 0.029, 28, -0.25), skin, photo, 0.0034)
flat_poly("ph_bride_lips", ellipse(0.051, 0.057, 0.006, 0.0025, 12, -0.25), lips, photo, 0.0038)
flat_poly("ph_groom_lips", ellipse(-0.068, 0.062, 0.006, 0.002, 12, 0.12), mat_simple("ph_lips_g", "#a07060", 0.6), photo, 0.0024)
for k, (ex_, ez_) in enumerate([(-0.078, 0.082), (-0.062, 0.084), (0.046, 0.076), (0.06, 0.072)]):
    flat_poly("ph_eye_%d" % k, ellipse(ex_, ez_, 0.0032, 0.0018, 10), hair_g, photo, 0.0040)
rr_ = random.Random(11)
for k in range(16):
    bx_ = 0.045 + rr_.uniform(-0.03, 0.03)
    bz_ = -0.075 + rr_.uniform(-0.022, 0.022)
    flat_poly("ph_bouquet_%d" % k, ellipse(bx_, bz_, 0.009, 0.009, 10), mat_simple("ph_flower_%d" % (k % 3), ["#f2ece4", "#e8c8c0", "#d8b0a8"][k % 3], 0.6), photo, 0.0040 + 0.0002 * k)
for k in range(5):
    flat_poly("ph_leaf_%d" % k, ellipse(0.045 + rr_.uniform(-0.04, 0.04), -0.1 + rr_.uniform(-0.02, 0.0), 0.012, 0.005, 10, rr_.uniform(-1, 1)), mat_simple("ph_leaf", "#6a7a58", 0.6), photo, 0.0039)

# curtains, drawn back either side of the window, on a wooden pole
tube("curtain_pole", [(0.09, WIN_Y0 - 0.45, WIN_Z1 + 0.16), (0.09, WIN_Y1 + 0.45, WIN_Z1 + 0.16)], 0.016, M("pole_wood"), kind="POLY")
for sy in (0, 1):
    lathe("pole_finial_%d" % sy, [(0, 0), (0.02, 0.0), (0.03, 0.03), (0.0, 0.06)], (0.09, (WIN_Y0 - 0.45) if sy == 0 else (WIN_Y1 + 0.45), WIN_Z1 + 0.16), M("pole_wood"),
          rot=(R(90) if sy == 0 else R(-90), 0, 0), segs=16)
def curtain(name, y0, y1, gather=1.0):
    nx_, nz_ = 60, 40
    bm_ = bmesh.new()
    rows_ = []
    top_, bot_ = WIN_Z1 + 0.14, 0.02
    for j in range(nz_ + 1):
        t = j / nz_
        z = bot_ + (top_ - bot_) * t
        row = []
        for i in range(nx_ + 1):
            u = i / nx_
            # tie-back pinches the middle a little
            pinch = 1.0 - 0.25 * math.exp(-((z - 1.05) / 0.25) ** 2)
            yy = y0 + (y1 - y0) * (0.5 + (u - 0.5) * pinch)
            amp = 0.035 * (1.0 + 0.3 * (1 - t))
            xx = 0.10 + amp * (0.5 + 0.5 * math.sin(u * math.pi * 2 * 7 * gather + 0.4 * noise.noise(Vector((u * 4, t * 3, 0.5)))))
            row.append(bm_.verts.new((xx, yy, z)))
        rows_.append(row)
    for j in range(nz_):
        for i in range(nx_):
            bm_.faces.new((rows_[j][i], rows_[j][i + 1], rows_[j + 1][i + 1], rows_[j + 1][i]))
    ob_ = bm_to_obj(name, bm_, M("curtain"), smooth=True)
    sol_ = ob_.modifiers.new("solid", "SOLIDIFY"); sol_.thickness = 0.006
    return ob_
curtain("curtain_front", WIN_Y0 - 0.42, WIN_Y0 + 0.02)
curtain("curtain_back", WIN_Y1 - 0.02, WIN_Y1 + 0.42)

# radiator under the window
rad_y0, rad_y1 = WIN_Y0 + 0.08, WIN_Y1 - 0.08
for i in range(int((rad_y1 - rad_y0) / 0.05)):
    box("radiator_fin_%d" % i, (0.07, 0.035, 0.56), (0.09, rad_y0 + i * 0.05 + 0.02, 0.14), M("gloss_white"), bev=0.012)
tube("radiator_pipe", [(0.09, rad_y0, 0.16), (0.09, rad_y0 - 0.05, 0.14), (0.09, rad_y0 - 0.05, 0.0)], 0.011, M("gloss_white"), kind="POLY")
# her geranium on the sill, still watered
lathe("geranium_pot", [(0, 0), (0.05, 0), (0.07, 0.11), (0.075, 0.115), (0.075, 0.125), (0.0, 0.125)], (0.08, WIN_Y1 - 0.2, WIN_Z0), M("terracotta"), segs=32)
rr = random.Random(5)
for i in range(14):
    a = rr.random() * math.tau
    rad = 0.02 + rr.random() * 0.07
    lf = bmesh.new()
    bmesh.ops.create_circle(lf, cap_ends=True, segments=12, radius=0.03 + rr.random() * 0.012)
    for v in lf.verts:
        v.co.z += 0.008 * (v.co.length / 0.03) ** 2
    bm_to_obj("geranium_leaf_%d" % i, lf, M("leaf"), (0.08 + rad * math.cos(a) * 0.6, WIN_Y1 - 0.2 + rad * math.sin(a), WIN_Z0 + 0.13 + rr.random() * 0.12),
              (rr.uniform(-0.5, 0.5), rr.uniform(-0.5, 0.5), a))
for i in range(4):
    a = rr.random() * math.tau
    tube("geranium_stalk_%d" % i, [(0.08, WIN_Y1 - 0.2, WIN_Z0 + 0.12), (0.08 + 0.03 * math.cos(a), WIN_Y1 - 0.2 + 0.05 * math.sin(a), WIN_Z0 + 0.3 + 0.05 * i % 0.1)], 0.002, M("leaf"))
    fl = bmesh.new()
    bmesh.ops.create_icosphere(fl, subdivisions=2, radius=0.028)
    for v in fl.verts:
        v.co *= 1.0 + 0.35 * noise.noise(v.co * 150 + Vector((i, 0, 0)))
    bm_to_obj("geranium_flower_%d" % i, fl, M("geranium"), (0.08 + 0.03 * math.cos(a), WIN_Y1 - 0.2 + 0.05 * math.sin(a), WIN_Z0 + 0.32 + 0.05 * i % 0.1), smooth=True)

# his walking stick, left hooked on the bed post: he went without it
SX, SY = 1.42, D - 0.03
tube("walking_stick", [(SX + 0.16, SY - 0.06, 0.0), (SX, SY, 0.86)], 0.011, M("walnut_z"), kind="POLY")
tube("walking_stick_crook", [(SX, SY, 0.86), (SX - 0.005, SY - 0.005, 0.92), (SX - 0.03, SY - 0.03, 0.95), (SX - 0.07, SY - 0.045, 0.93), (SX - 0.085, SY - 0.05, 0.89)], 0.011, M("walnut_z"))
cyl("walking_stick_ferrule", 0.012, 0.03, (SX + 0.16, SY - 0.06, 0.0), M("rubber"), verts=12)
log("walls")

# ==== FINAL ====
# ===========================================================================
# CAMERA + RENDER
# ===========================================================================
cam_data = bpy.data.cameras.new("cam")
cam_data.lens = 24.0
cam_data.sensor_width = 36.0
cam_data.clip_start = 0.05
cam = bpy.data.objects.new("camera", cam_data)
COLL.objects.link(cam)
CAM_POS = Vector((3.40, 0.50, 1.48))
CAM_AIM = Vector((1.80, 4.10, 0.80))
cam.location = CAM_POS
CAM_SHIFT = -0.16
def aim_level(pos, aim, shift):
    d = aim - pos
    d.z = 0.0
    cam.location = pos
    cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    cam_data.shift_y = shift
aim_level(CAM_POS, CAM_AIM, CAM_SHIFT)
scene.camera = cam
if os.environ.get("ROOM_CAM"):
    _c = [float(x) for x in os.environ["ROOM_CAM"].split(",")]
    cam.location = _c[0:3]
    cam.rotation_euler = (Vector(_c[3:6]) - Vector(_c[0:3])).to_track_quat("-Z", "Y").to_euler()
    cam_data.lens = _c[6]
    if len(_c) > 7:
        aim_level(Vector(_c[0:3]), Vector(_c[3:6]), _c[7])

# air: a whisper of haze so the beam shows
haze = box("room_air", (W - 0.02, D - 0.02, H - 0.02), (W / 2, D / 2, 0.01), None, bev=0)
hm, hnt, hout = new_mat("air")
vol = nd(hnt, "ShaderNodeVolumePrincipled", Density=float(os.environ.get("ROOM_HAZE", "0.012")), Anisotropy=0.45, Color=srgb("#fff6ea"))
link(hnt, vol.outputs[0], hout.inputs["Volume"])
haze.data.materials.append(hm)
haze.visible_shadow = False

r = scene.render
r.engine = "CYCLES"
r.resolution_x = RES
r.resolution_y = int(RES * 1200 / 1920)
r.resolution_percentage = 100
r.image_settings.file_format = "PNG"
r.image_settings.color_depth = "8"
r.filepath = OUT_PNG
cy = scene.cycles
cy.device = "GPU"
cy.samples = SAMPLES
cy.use_adaptive_sampling = True
cy.adaptive_threshold = 0.01
cy.use_denoising = True
try:
    cy.denoiser = "OPENIMAGEDENOISE"
    cy.denoising_use_gpu = True
except Exception as e:
    log("denoiser", e)
cy.max_bounces = 10
cy.diffuse_bounces = 4
cy.glossy_bounces = 4
cy.transmission_bounces = 8
cy.transparent_max_bounces = 16
cy.volume_bounces = 1
cy.caustics_reflective = False
cy.caustics_refractive = False
cy.sample_clamp_indirect = 8.0
cy.volume_step_rate = 2.0
try:
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = os.environ.get("ROOM_LOOK", "AgX - Medium High Contrast")
except Exception as e:
    log("view", e)
scene.view_settings.exposure = float(os.environ.get("ROOM_EXPOSURE", "1.5"))

prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "CUDA"
prefs.get_devices()
for d in prefs.devices:
    d.use = d.type == "CUDA"

if not NOBLEND:
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "room.blend"), compress=True)
    log("saved blend")
log("rendering %dx%d @ %d spp" % (r.resolution_x, r.resolution_y, SAMPLES))
bpy.ops.render.render(write_still=True)
log("done ->", OUT_PNG)
