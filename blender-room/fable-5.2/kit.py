"""kit.py - shared helpers for building the room in Blender 5.x (bpy, background mode).

Conventions
-----------
* metres, Z up. Prop builders create geometry around the origin with the base
  resting on z=0 and return ONE root object (an Empty made with kit.group())
  that the caller moves / rotates.
* All materials are procedural node materials (no image files).
* Use kit.mat_*() helpers where possible so the picture stays coherent.
"""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix, Euler

# --------------------------------------------------------------------------
# scene / object helpers
# --------------------------------------------------------------------------

def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scn = bpy.context.scene
    return scn


def link(obj, coll=None):
    (coll or bpy.context.scene.collection).objects.link(obj)
    return obj


def group(name, children, loc=(0, 0, 0), rot=(0, 0, 0)):
    """Parent `children` to a new Empty and return the Empty."""
    e = bpy.data.objects.new(name, None)
    e.empty_display_size = 0.1
    link(e)
    for c in children:
        if c is None:
            continue
        if c.parent is None:
            c.parent = e
    e.location = loc
    e.rotation_euler = rot
    return e


def place(obj, loc=None, rot=None, scale=None):
    if loc is not None:
        obj.location = loc
    if rot is not None:
        obj.rotation_euler = rot
    if scale is not None:
        obj.scale = scale if hasattr(scale, '__len__') else (scale,) * 3
    return obj


def mesh_obj(name, bm, mat=None, smooth=False):
    """Turn a bmesh into a linked object (frees the bmesh)."""
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    link(ob)
    if mat is not None:
        me.materials.append(mat)
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    return ob


def set_smooth(ob, smooth=True):
    for p in ob.data.polygons:
        p.use_smooth = smooth
    return ob


def add_bevel(ob, width=0.003, segments=2):
    m = ob.modifiers.new('bevel', 'BEVEL')
    m.width = width
    m.segments = segments
    m.limit_method = 'ANGLE'
    m.angle_limit = math.radians(40)
    return ob


def add_subsurf(ob, levels=2):
    m = ob.modifiers.new('subsurf', 'SUBSURF')
    m.levels = levels
    m.render_levels = levels
    set_smooth(ob)
    return ob


def add_solidify(ob, thickness=0.002, offset=0.0):
    m = ob.modifiers.new('solid', 'SOLIDIFY')
    m.thickness = thickness
    m.offset = offset
    return ob


# --------------------------------------------------------------------------
# primitive builders (all return linked objects)
# --------------------------------------------------------------------------

def box(name, size, loc=(0, 0, 0), mat=None, rot=(0, 0, 0), bevel=0.0, base=False):
    """Axis-aligned box of `size` (x,y,z) centred at loc.  base=True -> loc is
    the centre of the bottom face."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= size[0]
        v.co.y *= size[1]
        v.co.z *= size[2]
        if base:
            v.co.z += size[2] / 2
    ob = mesh_obj(name, bm, mat)
    ob.location = loc
    ob.rotation_euler = rot
    if bevel > 0:
        add_bevel(ob, bevel)
    return ob


def cyl(name, r, h, loc=(0, 0, 0), mat=None, rot=(0, 0, 0), seg=32, r2=None, base=True, cap=True, smooth=True):
    """Cylinder / cone frustum along Z. base=True -> bottom at loc."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=cap, cap_tris=False, segments=seg,
                          radius1=r, radius2=(r if r2 is None else r2), depth=h)
    if base:
        for v in bm.verts:
            v.co.z += h / 2
    ob = mesh_obj(name, bm, mat)
    ob.location = loc
    ob.rotation_euler = rot
    if smooth:
        set_smooth(ob)
        try:
            m = ob.modifiers.new('wn', 'WEIGHTED_NORMAL')
            m.keep_sharp = True
        except Exception:
            pass
        for e in ob.data.edges:
            pass
        _auto_smooth(ob, 40)
    return ob


def _auto_smooth(ob, angle_deg=40):
    """Mark edges sharper than angle as sharp (Blender 4.1+ has no auto smooth flag)."""
    me = ob.data
    bm = bmesh.new()
    bm.from_mesh(me)
    lim = math.radians(angle_deg)
    for e in bm.edges:
        if len(e.link_faces) == 2:
            try:
                a = e.calc_face_angle()
            except Exception:
                a = 0
            e.smooth = a < lim
        else:
            e.smooth = False
    bm.to_mesh(me)
    bm.free()


def auto_smooth(ob, angle_deg=40):
    set_smooth(ob)
    _auto_smooth(ob, angle_deg)
    return ob


def sphere(name, r, loc=(0, 0, 0), mat=None, seg=24, rings=16, scale=(1, 1, 1)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r)
    for v in bm.verts:
        v.co.x *= scale[0]
        v.co.y *= scale[1]
        v.co.z *= scale[2]
    ob = mesh_obj(name, bm, mat, smooth=True)
    ob.location = loc
    return ob


def plane(name, sx, sy, loc=(0, 0, 0), mat=None, rot=(0, 0, 0), subdiv=0):
    """Flat quad in local XY (normal +Z), size sx by sy, with UVs 0..1."""
    bm = bmesh.new()
    n = subdiv + 1
    bmesh.ops.create_grid(bm, x_segments=n, y_segments=n, size=0.5)
    uv = bm.loops.layers.uv.new('UVMap')
    for f in bm.faces:
        for l in f.loops:
            l[uv].uv = (l.vert.co.x + 0.5, l.vert.co.y + 0.5)
    for v in bm.verts:
        v.co.x *= sx
        v.co.y *= sy
    ob = mesh_obj(name, bm, mat)
    ob.location = loc
    ob.rotation_euler = rot
    return ob


def lathe(name, profile, mat=None, seg=32, loc=(0, 0, 0), smooth=True, cap_bottom=False, cap_top=False):
    """Revolve a list of (radius, z) points around Z."""
    bm = bmesh.new()
    rings = []
    for (r, z) in profile:
        ring = []
        for i in range(seg):
            a = 2 * math.pi * i / seg
            ring.append(bm.verts.new((r * math.cos(a), r * math.sin(a), z)))
        rings.append(ring)
    for j in range(len(rings) - 1):
        for i in range(seg):
            a, b = rings[j][i], rings[j][(i + 1) % seg]
            c, d = rings[j + 1][(i + 1) % seg], rings[j + 1][i]
            bm.faces.new((a, b, c, d))
    if cap_bottom:
        bm.faces.new(list(reversed(rings[0])))
    if cap_top:
        bm.faces.new(rings[-1])
    ob = mesh_obj(name, bm, mat)
    ob.location = loc
    if smooth:
        auto_smooth(ob, 50)
    return ob


def tube(name, pts, radius, mat=None, seg=8, cyclic=False, smooth_curve=True, cap=True):
    """A round tube following a list of 3D points (curve object with bevel)."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = radius
    cu.bevel_resolution = max(1, seg // 4)
    cu.use_fill_caps = cap
    if smooth_curve:
        sp = cu.splines.new('NURBS')
        sp.points.add(len(pts) - 1)
        for p, co in zip(sp.points, pts):
            p.co = (co[0], co[1], co[2], 1.0)
        sp.use_endpoint_u = True
        sp.order_u = min(4, len(pts))
        sp.use_cyclic_u = cyclic
        cu.resolution_u = 6
    else:
        sp = cu.splines.new('POLY')
        sp.points.add(len(pts) - 1)
        for p, co in zip(sp.points, pts):
            p.co = (co[0], co[1], co[2], 1.0)
        sp.use_cyclic_u = cyclic
    ob = bpy.data.objects.new(name, cu)
    link(ob)
    if mat is not None:
        cu.materials.append(mat)
    return ob


def prism(name, outline, depth, mat=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    """Extrude a 2D outline [(x,z),...] (in the local XZ plane) along +Y by depth."""
    bm = bmesh.new()
    front = [bm.verts.new((x, 0, z)) for (x, z) in outline]
    back = [bm.verts.new((x, depth, z)) for (x, z) in outline]
    n = len(outline)
    bm.faces.new(front)
    bm.faces.new(list(reversed(back)))
    for i in range(n):
        bm.faces.new((front[i], back[i], back[(i + 1) % n], front[(i + 1) % n]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = mesh_obj(name, bm, mat)
    ob.location = loc
    ob.rotation_euler = rot
    return ob


def flat_poly(name, outline, mat=None, loc=(0, 0, 0), rot=(0, 0, 0), uv_scale=1.0):
    """Flat n-gon in local XY from [(x,y),...] with UV = xy * uv_scale."""
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, 0)) for (x, y) in outline]
    f = bm.faces.new(vs)
    uv = bm.loops.layers.uv.new('UVMap')
    for l in f.loops:
        l[uv].uv = (l.vert.co.x * uv_scale, l.vert.co.y * uv_scale)
    bmesh.ops.triangulate(bm, faces=[f])
    ob = mesh_obj(name, bm, mat)
    ob.location = loc
    ob.rotation_euler = rot
    return ob


def join(objs, name=None):
    """Join mesh objects into the first one (applies modifiers = no)."""
    objs = [o for o in objs if o is not None]
    if not objs:
        return None
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    if name:
        ob.name = name
    return ob


# --------------------------------------------------------------------------
# materials
# --------------------------------------------------------------------------

def _new_mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    return m, nt, bsdf, out


def N(nt, kind, **props):
    """Create a node; props set attributes, keys starting with 'in_' set input defaults by name/index."""
    n = nt.nodes.new(kind)
    for k, v in props.items():
        if k.startswith('in_'):
            key = k[3:]
            try:
                key = int(key)
            except ValueError:
                key = key.replace('_', ' ')
            n.inputs[key].default_value = v
        else:
            setattr(n, k, v)
    return n


def L(nt, a, b):
    nt.links.new(a, b)


def rgba(c, a=1.0):
    return (c[0], c[1], c[2], a)


def hex_rgb(h):
    """'#rrggbb' sRGB -> linear rgb tuple."""
    h = h.lstrip('#')
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255.0
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return tuple(out)


def mat_simple(name, color, rough=0.5, metallic=0.0, spec=0.5, emission=None, emission_strength=0.0,
               transmission=0.0, ior=1.45, alpha=1.0, coat=0.0, sheen=0.0):
    m, nt, b, out = _new_mat(name)
    b.inputs['Base Color'].default_value = rgba(color)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metallic
    b.inputs['Specular IOR Level'].default_value = spec
    b.inputs['IOR'].default_value = ior
    b.inputs['Transmission Weight'].default_value = transmission
    b.inputs['Alpha'].default_value = alpha
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Sheen Weight'].default_value = sheen
    if emission is not None:
        b.inputs['Emission Color'].default_value = rgba(emission)
        b.inputs['Emission Strength'].default_value = emission_strength
    return m


def mat_noisy(name, color_a, color_b, scale=20.0, rough=0.6, rough_var=0.1, bump=0.0, bump_scale=None,
              metallic=0.0, detail=4.0, stretch=(1, 1, 1), coord='Object', sheen=0.0, coat=0.0):
    """Two-colour noise mottling with optional bump - good for paint, plastic, plaster, cloth, card."""
    m, nt, b, out = _new_mat(name)
    tc = N(nt, 'ShaderNodeTexCoord')
    mp = N(nt, 'ShaderNodeMapping')
    mp.inputs['Scale'].default_value = stretch
    L(nt, tc.outputs[coord], mp.inputs['Vector'])
    nz = N(nt, 'ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = scale
    nz.inputs['Detail'].default_value = detail
    L(nt, mp.outputs['Vector'], nz.inputs['Vector'])
    mix = N(nt, 'ShaderNodeMix', data_type='RGBA')
    mix.inputs['A'].default_value = rgba(color_a)
    mix.inputs['B'].default_value = rgba(color_b)
    L(nt, nz.outputs['Fac'], mix.inputs['Factor'])
    L(nt, mix.outputs['Result'], b.inputs['Base Color'])
    mr = N(nt, 'ShaderNodeMapRange')
    mr.inputs['To Min'].default_value = rough - rough_var
    mr.inputs['To Max'].default_value = rough + rough_var
    L(nt, nz.outputs['Fac'], mr.inputs['Value'])
    L(nt, mr.outputs['Result'], b.inputs['Roughness'])
    b.inputs['Metallic'].default_value = metallic
    b.inputs['Sheen Weight'].default_value = sheen
    b.inputs['Coat Weight'].default_value = coat
    if bump > 0:
        nz2 = N(nt, 'ShaderNodeTexNoise')
        nz2.inputs['Scale'].default_value = bump_scale or scale * 4
        nz2.inputs['Detail'].default_value = 3
        L(nt, mp.outputs['Vector'], nz2.inputs['Vector'])
        bp = N(nt, 'ShaderNodeBump')
        bp.inputs['Strength'].default_value = bump
        bp.inputs['Distance'].default_value = 0.002
        L(nt, nz2.outputs['Fac'], bp.inputs['Height'])
        L(nt, bp.outputs['Normal'], b.inputs['Normal'])
    return m


def mat_wood(name, light=(0.55, 0.36, 0.18), dark=(0.30, 0.17, 0.07), scale=1.0, rough=0.45,
             axis='X', ring=18.0, coat=0.0, bump=0.15):
    """Grainy wood. axis = direction the grain runs along in object space."""
    m, nt, b, out = _new_mat(name)
    tc = N(nt, 'ShaderNodeTexCoord')
    mp = N(nt, 'ShaderNodeMapping')
    s = [ring * scale] * 3
    idx = 'XYZ'.index(axis)
    s[idx] = 0.9 * scale
    mp.inputs['Scale'].default_value = s
    L(nt, tc.outputs['Object'], mp.inputs['Vector'])
    nz = N(nt, 'ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = 1.0
    nz.inputs['Detail'].default_value = 6.0
    nz.inputs['Roughness'].default_value = 0.65
    nz.inputs['Distortion'].default_value = 1.2
    L(nt, mp.outputs['Vector'], nz.inputs['Vector'])
    # fine pores
    mp2 = N(nt, 'ShaderNodeMapping')
    s2 = [220 * scale] * 3
    s2[idx] = 6 * scale
    mp2.inputs['Scale'].default_value = s2
    L(nt, tc.outputs['Object'], mp2.inputs['Vector'])
    nz2 = N(nt, 'ShaderNodeTexNoise')
    nz2.inputs['Scale'].default_value = 1.0
    nz2.inputs['Detail'].default_value = 2.0
    L(nt, mp2.outputs['Vector'], nz2.inputs['Vector'])
    ramp = N(nt, 'ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position = 0.32
    ramp.color_ramp.elements[0].color = rgba(dark)
    ramp.color_ramp.elements[1].position = 0.68
    ramp.color_ramp.elements[1].color = rgba(light)
    L(nt, nz.outputs['Fac'], ramp.inputs['Fac'])
    mix = N(nt, 'ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY')
    mix.inputs['Factor'].default_value = 0.35
    L(nt, ramp.outputs['Color'], mix.inputs['A'])
    L(nt, nz2.outputs['Fac'], mix.inputs['B'])
    L(nt, mix.outputs['Result'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    b.inputs['Coat Weight'].default_value = coat
    if bump > 0:
        bp = N(nt, 'ShaderNodeBump')
        bp.inputs['Strength'].default_value = bump
        bp.inputs['Distance'].default_value = 0.001
        L(nt, nz2.outputs['Fac'], bp.inputs['Height'])
        L(nt, bp.outputs['Normal'], b.inputs['Normal'])
    return m


def mat_cloth(name, color, color2=None, weave=900.0, rough=0.9, sheen=0.4, bump=0.3, fuzz=0.0):
    """Woven cloth: fine crossed wave bump, sheen, slight colour mottling."""
    m, nt, b, out = _new_mat(name)
    color2 = color2 or tuple(c * 0.8 for c in color)
    tc = N(nt, 'ShaderNodeTexCoord')
    w1 = N(nt, 'ShaderNodeTexWave', wave_type='BANDS', bands_direction='X')
    w1.inputs['Scale'].default_value = weave / 6.28
    w2 = N(nt, 'ShaderNodeTexWave', wave_type='BANDS', bands_direction='Y')
    w2.inputs['Scale'].default_value = weave / 6.28
    L(nt, tc.outputs['Object'], w1.inputs['Vector'])
    L(nt, tc.outputs['Object'], w2.inputs['Vector'])
    mx = N(nt, 'ShaderNodeMath', operation='MAXIMUM')
    L(nt, w1.outputs['Fac'], mx.inputs[0])
    L(nt, w2.outputs['Fac'], mx.inputs[1])
    nz = N(nt, 'ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = 14.0
    nz.inputs['Detail'].default_value = 5.0
    L(nt, tc.outputs['Object'], nz.inputs['Vector'])
    mix = N(nt, 'ShaderNodeMix', data_type='RGBA')
    mix.inputs['A'].default_value = rgba(color2)
    mix.inputs['B'].default_value = rgba(color)
    L(nt, nz.outputs['Fac'], mix.inputs['Factor'])
    L(nt, mix.outputs['Result'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    b.inputs['Sheen Weight'].default_value = sheen
    b.inputs['Sheen Roughness'].default_value = 0.5
    bp = N(nt, 'ShaderNodeBump')
    bp.inputs['Strength'].default_value = bump
    bp.inputs['Distance'].default_value = 0.0006
    L(nt, mx.outputs['Value'], bp.inputs['Height'])
    L(nt, bp.outputs['Normal'], b.inputs['Normal'])
    return m


def mat_glass(name, color=(1, 1, 1), rough=0.02, ior=1.5):
    m, nt, b, out = _new_mat(name)
    b.inputs['Base Color'].default_value = rgba(color)
    b.inputs['Roughness'].default_value = rough
    b.inputs['IOR'].default_value = ior
    b.inputs['Transmission Weight'].default_value = 1.0
    return m


def mat_metal(name, color=(0.8, 0.8, 0.82), rough=0.3, scratch=0.15):
    m, nt, b, out = _new_mat(name)
    b.inputs['Base Color'].default_value = rgba(color)
    b.inputs['Metallic'].default_value = 1.0
    tc = N(nt, 'ShaderNodeTexCoord')
    nz = N(nt, 'ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = 60.0
    nz.inputs['Detail'].default_value = 4.0
    L(nt, tc.outputs['Object'], nz.inputs['Vector'])
    mr = N(nt, 'ShaderNodeMapRange')
    mr.inputs['To Min'].default_value = max(0.02, rough - scratch)
    mr.inputs['To Max'].default_value = rough + scratch
    L(nt, nz.outputs['Fac'], mr.inputs['Value'])
    L(nt, mr.outputs['Result'], b.inputs['Roughness'])
    return m


def mat_emit(name, color, strength=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    e = nt.nodes.new('ShaderNodeEmission')
    e.inputs['Color'].default_value = rgba(color)
    e.inputs['Strength'].default_value = strength
    nt.links.new(e.outputs[0], out.inputs['Surface'])
    return m


# shared palette (linear rgb) -------------------------------------------------
YELLOW = hex_rgb('#f1c63e')       # the new paint: warm butter yellow
LILAC = hex_rgb('#a9a3c4')        # the old wall: faded lilac
TAPE_BLUE = hex_rgb('#2f6fb5')    # painter's tape
WHITE_GLOSS = hex_rgb('#e9e4d8')  # old gloss woodwork
CANVAS = hex_rgb('#c9c0aa')       # drop cloth

_cache = {}


def shared(name, fn):
    """Create-once material cache: kit.shared('yellow_paint', lambda: kit.mat_simple(...))."""
    if name not in _cache or _cache[name].name not in bpy.data.materials:
        _cache[name] = fn()
    return _cache[name]


def yellow_paint(wet=True):
    """The wall paint - use for every drip, splat, smear, bristle tip and thumbprint."""
    key = 'paint_yellow_wet' if wet else 'paint_yellow_dry'
    return shared(key, lambda: mat_noisy(key, YELLOW, tuple(c * 0.93 for c in YELLOW), scale=30,
                                         rough=0.22 if wet else 0.5, rough_var=0.06, bump=0.15,
                                         bump_scale=300, coat=0.3 if wet else 0.0))


# --------------------------------------------------------------------------
# render helpers
# --------------------------------------------------------------------------

def setup_cycles(scn, samples=64, res=(480, 300), threads=None):
    scn.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'CUDA'
    try:
        prefs.refresh_devices()
    except Exception:
        prefs.get_devices()
    for d in prefs.devices:
        d.use = (d.type == 'CUDA')
    scn.cycles.device = 'GPU'
    scn.cycles.samples = samples
    scn.cycles.use_adaptive_sampling = True
    scn.cycles.adaptive_threshold = 0.02
    scn.cycles.use_denoising = True
    try:
        scn.cycles.denoiser = 'OPENIMAGEDENOISE'
    except Exception:
        pass
    scn.render.resolution_x, scn.render.resolution_y = res
    scn.render.resolution_percentage = 100
    scn.render.image_settings.file_format = 'PNG'
    if threads:
        scn.render.threads_mode = 'FIXED'
        scn.render.threads = threads
    return scn


def quick_stage(cam_loc=(1.2, -1.6, 1.0), look_at=(0, 0, 0.3), lens=40, res=(640, 400), samples=48,
                floor=True, light_power=150):
    """Small neutral stage for testing a prop on its own: floor, key light, camera."""
    scn = bpy.context.scene
    setup_cycles(scn, samples=samples, res=res, threads=3)
    if floor:
        plane('stage_floor', 8, 8, mat=mat_noisy('stage_floor', (0.35, 0.33, 0.3), (0.3, 0.28, 0.25), scale=3, rough=0.8))
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    link(cam)
    cam.data.lens = lens
    cam.location = cam_loc
    d = Vector(look_at) - Vector(cam_loc)
    cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    scn.camera = cam
    li = bpy.data.objects.new('key', bpy.data.lights.new('key', 'AREA'))
    link(li)
    li.data.energy = light_power
    li.data.size = 1.0
    li.data.color = (1.0, 0.85, 0.7)
    li.location = (-1.5, -1.5, 2.2)
    d = Vector(look_at) - li.location
    li.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    w = bpy.data.worlds.new('w')
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.05, 0.06, 0.09, 1)
    scn.world = w
    scn.view_settings.view_transform = 'AgX'
    return scn


def render_to(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
