"""Geometry helpers. Everything in the room is built from these, from an empty file."""
import math
import random

import bmesh
import bpy
from mathutils import Matrix, Vector

TAU = math.tau

_collection = None


def set_collection(name):
    """Route new objects into a named collection so the .blend is browsable."""
    global _collection
    col = bpy.data.collections.get(name)
    if col is None:
        col = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(col)
    _collection = col
    return col


def link(ob):
    (_collection or bpy.context.scene.collection).objects.link(ob)
    return ob


def place(ob, loc=(0, 0, 0), rot=(0, 0, 0), parent=None):
    ob.location = loc
    ob.rotation_euler = rot
    if parent is not None:
        ob.parent = parent
    return ob


def empty(name, loc=(0, 0, 0), rot=(0, 0, 0), parent=None):
    ob = bpy.data.objects.new(name, None)
    ob.empty_display_size = 0.05
    link(ob)
    return place(ob, loc, rot, parent)


def mesh(name, verts, faces, mat=None, smooth=False, loc=(0, 0, 0), rot=(0, 0, 0),
         parent=None, uvs=None, sharp=40):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces])
    me.update()
    if uvs is not None:
        layer = me.uv_layers.new(name="UVMap")
        for poly in me.polygons:
            for li in poly.loop_indices:
                layer.data[li].uv = uvs[me.loops[li].vertex_index]
    if smooth:
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(sharp))
    ob = bpy.data.objects.new(name, me)
    if mat is not None:
        me.materials.append(mat)
    link(ob)
    return place(ob, loc, rot, parent)


def _from_bmesh(name, bm, mat, smooth, loc, rot, parent, sharp=40):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(sharp))
    ob = bpy.data.objects.new(name, me)
    if mat is not None:
        me.materials.append(mat)
    link(ob)
    return place(ob, loc, rot, parent)


def box(name, size, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, bevel=0.0, segments=2,
        parent=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if bevel > 0:
        bevel = min(bevel, min(size) * 0.45)
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=segments,
                        affect='EDGES', profile=0.6)
    return _from_bmesh(name, bm, mat, bevel > 0, loc, rot, parent)


def cyl(name, r, h, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, segments=40, r2=None,
        bevel=0.0, parent=None, caps=True):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=caps, cap_tris=False, segments=segments,
                          radius1=r, radius2=r if r2 is None else r2, depth=h)
    if bevel > 0:
        rim = [e for e in bm.edges if len(e.link_faces) == 2
               and e.calc_face_angle(0) > math.radians(50)]
        if rim:
            bmesh.ops.bevel(bm, geom=rim, offset=bevel, segments=2, affect='EDGES',
                            profile=0.6)
    return _from_bmesh(name, bm, mat, True, loc, rot, parent)


def sphere(name, r, loc=(0, 0, 0), mat=None, scale=(1, 1, 1), rot=(0, 0, 0),
           parent=None, sub=3, noise_amp=0.0, noise_scale=1.0, seed=0):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    if noise_amp:
        from mathutils import noise
        off = Vector((seed * 3.1, seed * 7.7, seed * 1.3))
        for v in bm.verts:
            n = noise.noise(v.co * noise_scale + off)
            v.co += v.co.normalized() * n * noise_amp
    bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
    return _from_bmesh(name, bm, mat, True, loc, rot, parent, sharp=180)


def lathe(name, profile, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, segments=56,
          parent=None, sharp=45):
    """Revolve a list of (radius, z) points around Z."""
    verts, faces = [], []
    n = len(profile)
    for s in range(segments):
        a = TAU * s / segments
        ca, sa = math.cos(a), math.sin(a)
        for r, z in profile:
            verts.append((r * ca, r * sa, z))
    for s in range(segments):
        s2 = (s + 1) % segments
        for i in range(n - 1):
            a, b = s * n + i, s2 * n + i
            faces.append((a, b, b + 1, a + 1))
    ob = mesh(name, verts, faces, mat, smooth=False, loc=loc, rot=rot, parent=parent)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.shade_smooth()
    ob.data.set_sharp_from_angle(angle=math.radians(sharp))
    return ob


def catmull(points, steps=8, closed=False):
    """Smooth a polyline with Catmull-Rom so bent things look bent, not folded."""
    pts = [Vector(p) for p in points]
    if len(pts) < 3:
        return pts
    out = []
    n = len(pts)
    segs = n if closed else n - 1
    for i in range(segs):
        p0 = pts[(i - 1) % n] if (closed or i > 0) else pts[0] * 2 - pts[1]
        p1 = pts[i % n]
        p2 = pts[(i + 1) % n]
        p3 = pts[(i + 2) % n] if (closed or i + 2 < n) else pts[-1] * 2 - pts[-2]
        for s in range(steps):
            t = s / steps
            t2, t3 = t * t, t * t * t
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t +
                              (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
                              (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    if not closed:
        out.append(pts[-1])
    return out


def tube(name, points, radius, mat=None, smooth=0, closed=False, radii=None,
         loc=(0, 0, 0), rot=(0, 0, 0), parent=None, res=3):
    """A bevelled curve. radii gives per-point thickness multipliers."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = radius
    cu.bevel_resolution = res
    cu.use_fill_caps = True
    pts = [Vector(p) for p in points]
    if smooth:
        if radii is not None:
            rv = catmull([(r, 0, 0) for r in radii], smooth, closed)
            radii = [v.x for v in rv]
        pts = catmull(pts, smooth, closed)
    sp = cu.splines.new('POLY')
    sp.points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        sp.points[i].co = (p.x, p.y, p.z, 1)
        if radii is not None:
            sp.points[i].radius = radii[min(i, len(radii) - 1)]
    sp.use_cyclic_u = closed
    sp.use_smooth = True
    ob = bpy.data.objects.new(name, cu)
    if mat is not None:
        cu.materials.append(mat)
    link(ob)
    return place(ob, loc, rot, parent)


def strokes(name, lines, radius, mat, loc=(0, 0, 0), rot=(0, 0, 0), parent=None,
            flat=1.0):
    """Many polylines in one curve object (handwriting, stitching, scratches)."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = radius
    cu.bevel_resolution = 1
    cu.use_fill_caps = True
    for line in lines:
        if len(line) < 2:
            continue
        sp = cu.splines.new('POLY')
        sp.points.add(len(line) - 1)
        for i, p in enumerate(line):
            sp.points[i].co = (p[0], p[1], p[2] if len(p) > 2 else 0.0, 1)
        sp.use_smooth = True
    ob = bpy.data.objects.new(name, cu)
    cu.materials.append(mat)
    link(ob)
    place(ob, loc, rot, parent)
    ob.scale.z = flat
    ob.visible_shadow = False  # ink and crayon sit in the paper, not above it
    return ob


_fonts = {}
FONTS = {
    'script': '/usr/share/fonts/opentype/urw-base35/Z003-MediumItalic.otf',
    'serif': '/usr/share/fonts/opentype/urw-base35/NimbusRoman-Regular.otf',
    'serifb': '/usr/share/fonts/opentype/urw-base35/NimbusRoman-Bold.otf',
    'book': '/usr/share/fonts/opentype/urw-base35/URWBookman-Demi.otf',
    'sans': '/usr/share/fonts/opentype/urw-base35/NimbusSans-Regular.otf',
    'sansb': '/usr/share/fonts/opentype/urw-base35/NimbusSans-Bold.otf',
    'century': '/usr/share/fonts/opentype/urw-base35/C059-Bold.otf',
    'mono': '/usr/share/fonts/opentype/urw-base35/NimbusMonoPS-Bold.otf',
}


def font(key):
    if key not in _fonts:
        try:
            _fonts[key] = bpy.data.fonts.load(FONTS[key])
        except (RuntimeError, KeyError):
            _fonts[key] = None  # Blender's built-in font
    return _fonts[key]


def text(name, body, size, mat, key='serif', loc=(0, 0, 0), rot=(0, 0, 0),
         parent=None, align='CENTER', extrude=0.00015, width=None, spacing=1.0,
         line=1.0, bold=0.0):
    cu = bpy.data.curves.new(name, 'FONT')
    cu.body = body
    f = font(key)
    if f is not None:
        cu.font = f
    cu.size = size
    cu.align_x = align
    cu.align_y = 'CENTER'
    cu.extrude = extrude
    cu.offset = bold
    cu.space_character = spacing
    cu.space_line = line
    ob = bpy.data.objects.new(name, cu)
    cu.materials.append(mat)
    link(ob)
    place(ob, loc, rot, parent)
    ob.visible_shadow = False
    if width:
        bpy.context.view_layer.update()
        w = ob.dimensions.x
        if w > width:
            ob.scale.x = width / w
    return ob


def sheet(name, w, h, mat, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, nx=28, ny=28,
          zf=None, thick=0.0):
    """A sheet of paper or cloth in XY. zf(u, v) gives height for u, v in [-1, 1]."""
    verts, faces, uvs = [], [], []
    for j in range(ny + 1):
        v = j / ny
        for i in range(nx + 1):
            u = i / nx
            z = zf(u * 2 - 1, v * 2 - 1) if zf else 0.0
            verts.append(((u - 0.5) * w, (v - 0.5) * h, z))
            uvs.append((u, v))
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            faces.append((a, a + 1, a + nx + 2, a + nx + 1))
    ob = mesh(name, verts, faces, mat, smooth=True, loc=loc, rot=rot, parent=parent,
              uvs=uvs, sharp=60)
    if thick:
        m = ob.modifiers.new('solid', 'SOLIDIFY')
        m.thickness = thick
        m.offset = 0
    return ob


def prism(name, outline, depth, mat=None, loc=(0, 0, 0), rot=(0, 0, 0), parent=None,
          bevel=0.0):
    """Extrude a 2D outline (XY) by depth along Z."""
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, -depth / 2)) for x, y in outline]
    f = bm.faces.new(vs)
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    top = [e for e in r['geom'] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, vec=(0, 0, depth), verts=top)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2,
                        affect='EDGES', profile=0.6)
    return _from_bmesh(name, bm, mat, bool(bevel), loc, rot, parent)


def look_rot(direction, track='-Z', up='Y'):
    return Vector(direction).to_track_quat(track, up).to_euler()


def rnd(a, b):
    return random.uniform(a, b)
