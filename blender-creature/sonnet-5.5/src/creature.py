"""Assemble the animal: skin, accessories, armature, weights."""
import bpy
import numpy as np

import body
import extras
import look
import rig
import sdf


def mesh_object(name, verts, faces, collection, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata(np.asarray(verts).tolist(), [], [list(map(int, f)) for f in faces])
    me.update()
    if smooth:
        me.shade_smooth()
    ob = bpy.data.objects.new(name, me)
    collection.objects.link(ob)
    return ob


class Creature:
    pass


def build(detail=1.0, log=print, fur_count=115000):
    c = Creature()
    V, Q, adj, prims, feat = body.build_body(detail, log)
    c.V, c.Q, c.adj, c.prims, c.feat = V, Q, adj, prims, feat
    col = bpy.data.collections.new('creature')
    bpy.context.scene.collection.children.link(col)
    c.collection = col
    table = rig.bone_table(feat)
    c.table = table
    c.names = [b[0] for b in table]
    c.arm = rig.make_armature(table, col)
    c.body = mesh_object('rootler_skin', V, Q, col)
    c.top, c.vals = rig.compute_weights(V, adj, prims, feat, c.names, log)
    rig.bind(c.body, c.arm, c.names, c.top, c.vals)
    dress(c, log, fur_count)
    return c


def dress(c, log=print, fur_count=115000):
    N = sdf.vertex_normals(c.V, c.Q)
    colour, rough, fur = look.paint(c, c.V, N)
    look.dress(c.body, colour, rough)
    c.body.data.materials.append(look.skin_material())
    mats = {'eye': look.plain_material('rootler_eye', 0.03, coat=1.0), 'lid': look.skin_material(),
            'horn': look.plain_material('rootler_horn', 0.50), 'ivory': look.plain_material('rootler_ivory', 0.28),
            'whisker': look.plain_material('rootler_whisker', 0.4)}
    mats['lid'].name = 'rootler_lid'

    def colour_at(P):
        out = np.empty((len(P), 3))
        for i in range(0, len(P), 400):
            d = ((P[i:i + 400, None, :] - c.V[None, :, :]) ** 2).sum(axis=2)
            out[i:i + 400] = colour[np.argmin(d, axis=1)]
        return out

    extras.eyes(c, mats)
    extras.lids(c, mats, colour_at)
    extras.claws(c, mats)
    extras.tusks(c, mats)
    extras.whiskers(c, mats)
    c.hair = extras.coat(c, extras.hair_material(), colour, fur, N, count=fur_count) if fur_count else None
