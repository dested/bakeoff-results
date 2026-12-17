"""Core geometry, mesh, curve, and scene helper utilities for Blender 5.2."""

import math
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler


def clear_scene():
    """Reset Blender to a completely empty scene."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    if scene.world is None:
        world = bpy.data.worlds.new("World")
        scene.world = world


def get_or_create_collection(name, parent=None):
    if name in bpy.data.collections:
        return bpy.data.collections[name]
    col = bpy.data.collections.new(name)
    if parent is None:
        bpy.context.scene.collection.children.link(col)
    else:
        parent.children.link(col)
    return col


def link_obj(obj, col_name="Scene"):
    col = get_or_create_collection(col_name)
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)
    return obj


def set_smooth(obj, smooth=True):
    if obj.type != 'MESH' or obj.data is None:
        return
    mesh = obj.data
    vals = [smooth] * len(mesh.polygons)
    if vals:
        mesh.polygons.foreach_set("use_smooth", vals)
    mesh.update()


def assign_material(obj, mat):
    if mat is None:
        return
    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)


def add_bevel(obj, width=0.004, segments=2, angle_limit=math.radians(30)):
    mod = obj.modifiers.new("Bevel", 'BEVEL')
    mod.width = width
    mod.segments = segments
    mod.limit_method = 'ANGLE'
    mod.angle_limit = angle_limit
    return mod


def add_subsurf(obj, levels=2, render_levels=None):
    mod = obj.modifiers.new("Subsurf", 'SUBSURF')
    mod.levels = levels
    mod.render_levels = render_levels if render_levels is not None else levels
    return mod


def add_solidify(obj, thickness=0.003, offset=-1.0):
    mod = obj.modifiers.new("Solidify", 'SOLIDIFY')
    mod.thickness = thickness
    mod.offset = offset
    return mod


def make_mesh_object(name, bm, mat=None, col="Scene", smooth=True, location=(0, 0, 0), rotation=(0, 0, 0)):
    mesh = bpy.data.meshes.new(name)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = location
    obj.rotation_euler = rotation
    link_obj(obj, col)
    set_smooth(obj, smooth)
    assign_material(obj, mat)
    return obj


def make_box(name, size=(1, 1, 1), location=(0, 0, 0), rotation=(0, 0, 0),
             mat=None, col="Scene", bevel=0.0, bevel_segs=2, smooth=False,
             uv_scale=1.0):
    """Create a box centered at `location` with optional bevel and box UV projection."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    sx, sy, sz = size
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(
            bm,
            geom=list(bm.edges),
            offset=min(bevel, min(sx, sy, sz) * 0.45),
            segments=bevel_segs,
            profile=0.5,
            affect='EDGES',
            clamp_overlap=True,
        )
    # Generate clean box UVs
    uv_layer = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                u, v = co.x, co.y
            elif ax >= ay and ax >= az:
                u, v = co.y, co.z
            else:
                u, v = co.x, co.z
            loop[uv_layer].uv = (u * uv_scale, v * uv_scale)
    obj = make_mesh_object(name, bm, mat=mat, col=col, smooth=smooth,
                           location=location, rotation=rotation)
    return obj


def make_lathe(name, profile, segments=48, mat=None, col="Scene",
               location=(0, 0, 0), rotation=(0, 0, 0), smooth=True, close_caps=False):
    """Create a revolved mesh around Z from list of (radius, z) points."""
    bm = bmesh.new()
    rings = []
    n_prof = len(profile)
    for pi, (r, z) in enumerate(profile):
        ring = []
        r_safe = max(r, 1e-5)
        for si in range(segments):
            ang = 2.0 * math.pi * si / segments
            v = bm.verts.new((r_safe * math.cos(ang), r_safe * math.sin(ang), z))
            ring.append(v)
        rings.append(ring)

    uv_layer = bm.loops.layers.uv.new("UVMap")
    for pi in range(n_prof - 1):
        r0 = rings[pi]
        r1 = rings[pi + 1]
        v0 = pi / max(1, n_prof - 1)
        v1 = (pi + 1) / max(1, n_prof - 1)
        for si in range(segments):
            sn = (si + 1) % segments
            u0 = si / segments
            u1 = (si + 1) / segments
            try:
                f = bm.faces.new((r0[si], r0[sn], r1[sn], r1[si]))
                f.loops[0][uv_layer].uv = (u0, v0)
                f.loops[1][uv_layer].uv = (u1, v0)
                f.loops[2][uv_layer].uv = (u1, v1)
                f.loops[3][uv_layer].uv = (u0, v1)
            except ValueError:
                pass

    if close_caps:
        if profile[0][0] > 1e-4:
            try:
                bm.faces.new(list(reversed(rings[0])))
            except ValueError:
                pass
        if profile[-1][0] > 1e-4:
            try:
                bm.faces.new(rings[-1])
            except ValueError:
                pass

    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    return make_mesh_object(name, bm, mat=mat, col=col, smooth=smooth,
                            location=location, rotation=rotation)


def make_cylinder(name, radius=0.05, depth=1.0, segments=32, location=(0, 0, 0),
                  rotation=(0, 0, 0), mat=None, col="Scene", smooth=True, bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segments,
        radius1=radius,
        radius2=radius,
        depth=depth,
    )
    if bevel > 0:
        end_edges = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-4]
        bmesh.ops.bevel(bm, geom=end_edges, offset=bevel, segments=2, affect='EDGES', clamp_overlap=True)
    return make_mesh_object(name, bm, mat=mat, col=col, smooth=smooth, location=location, rotation=rotation)


def make_curve_tube(name, points, radius=0.008, bevel_res=6, res_u=16,
                    radii=None, cyclic=False, mat=None, col="Scene",
                    location=(0, 0, 0), rotation=(0, 0, 0), use_bezier=False):
    """Create a smooth 3D tube along points using a Blender NURBS/Poly/Bezier curve."""
    curve_data = bpy.data.curves.new(name + "_Curve", type='CURVE')
    curve_data.dimensions = '3D'
    curve_data.resolution_u = res_u
    curve_data.bevel_depth = radius
    curve_data.bevel_resolution = bevel_res
    curve_data.use_fill_caps = True

    spline = curve_data.splines.new('NURBS' if not use_bezier else 'BEZIER')
    if not use_bezier:
        spline.points.add(len(points) - 1)
        for i, pt in enumerate(points):
            spline.points[i].co = (pt[0], pt[1], pt[2], 1.0)
            if radii is not None:
                spline.points[i].radius = radii[i]
        spline.use_endpoint_u = not cyclic
        spline.use_cyclic_u = cyclic
        spline.order_u = min(4, len(points))
    else:
        spline.bezier_points.add(len(points) - 1)
        for i, pt in enumerate(points):
            bp = spline.bezier_points[i]
            bp.co = pt
            bp.handle_left_type = 'AUTO'
            bp.handle_right_type = 'AUTO'
            if radii is not None:
                bp.radius = radii[i]
        spline.use_cyclic_u = cyclic

    obj = bpy.data.objects.new(name, curve_data)
    obj.location = location
    obj.rotation_euler = rotation
    link_obj(obj, col)
    assign_material(obj, mat)
    return obj


def make_ribbon_mesh(name, center_pts, widths, normals=None, thickness=0.001,
                     mat=None, col="Scene", location=(0, 0, 0)):
    """Build a smooth double-sided / solidified flat ribbon along a 3D path."""
    bm = bmesh.new()
    n = len(center_pts)
    uv_layer = bm.loops.layers.uv.new("UVMap")
    left_verts = []
    right_verts = []

    pts = [Vector(p) for p in center_pts]
    for i in range(n):
        if i == 0:
            tangent = (pts[1] - pts[0]).normalized()
        elif i == n - 1:
            tangent = (pts[-1] - pts[-2]).normalized()
        else:
            tangent = (pts[i + 1] - pts[i - 1]).normalized()
        if tangent.length < 1e-6:
            tangent = Vector((1, 0, 0))

        if normals is not None:
            up = Vector(normals[i]).normalized()
        else:
            up = Vector((0, 0, 1))
            if abs(tangent.dot(up)) > 0.92:
                up = Vector((1, 0, 0))
        side = tangent.cross(up)
        if side.length < 1e-6:
            side = Vector((0, 1, 0))
        else:
            side.normalize()

        hw = widths[i] * 0.5 if isinstance(widths, (list, tuple)) else widths * 0.5
        vl = bm.verts.new(pts[i] - side * hw)
        vr = bm.verts.new(pts[i] + side * hw)
        left_verts.append(vl)
        right_verts.append(vr)

    for i in range(n - 1):
        v0 = i / max(1, n - 1)
        v1 = (i + 1) / max(1, n - 1)
        f = bm.faces.new((left_verts[i], right_verts[i], right_verts[i + 1], left_verts[i + 1]))
        f.loops[0][uv_layer].uv = (0.0, v0)
        f.loops[1][uv_layer].uv = (1.0, v0)
        f.loops[2][uv_layer].uv = (1.0, v1)
        f.loops[3][uv_layer].uv = (0.0, v1)

    obj = make_mesh_object(name, bm, mat=mat, col=col, smooth=True, location=location)
    if thickness > 0:
        add_solidify(obj, thickness=thickness, offset=0.0)
    return obj


def set_origin_and_transform(obj, location=(0, 0, 0), rotation=(0, 0, 0), scale=(1, 1, 1)):
    obj.location = location
    obj.rotation_euler = rotation
    obj.scale = scale
    return obj
