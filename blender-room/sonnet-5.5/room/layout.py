"""Shared measurements and the camera, so objects can be composed in screen space."""
import math

from mathutils import Vector

W, H = 1920, 1200

# room (metres): x right, y away from the camera, z up
BACK = 1.55          # inner face of the back wall
LEFT, RIGHT = -2.20, 2.15
FRONT = -2.9
CEIL = 2.62
WALL_T = 0.24
DOOR_X0, DOOR_X1, DOOR_H = 0.42, 1.52, 2.07

TABLE_C = (-0.40, -0.02)
TABLE_W, TABLE_D, TZ = 1.40, 0.80, 0.76

CAM = Vector((0.0, -1.60, 1.55))
PITCH = math.radians(-13.0)
LENS = 27.0
SENSOR = 36.0
TH = SENSOR / 2 / LENS

FWD = Vector((0.0, math.cos(PITCH), math.sin(PITCH)))
UP = Vector((0.0, -math.sin(PITCH), math.cos(PITCH)))
RT = Vector((1.0, 0.0, 0.0))


def ray(sx, sy):
    """Direction (unit depth along the view axis) through pixel (sx, sy)."""
    nx = (sx - W / 2) / (W / 2) * TH
    ny = (H / 2 - sy) / (W / 2) * TH
    return FWD + RT * nx + UP * ny


def at_depth(sx, sy, depth):
    return CAM + ray(sx, sy) * depth


def on_plane_z(sx, sy, z):
    d = ray(sx, sy)
    t = (z - CAM.z) / d.z
    return CAM + d * t


def on_plane_y(sx, sy, y):
    d = ray(sx, sy)
    t = (y - CAM.y) / d.y
    return CAM + d * t


def project(p):
    v = Vector(p) - CAM
    z = v.dot(FWD)
    return (W / 2 + v.dot(RT) / z / TH * W / 2, H / 2 - v.dot(UP) / z / TH * W / 2, z)
