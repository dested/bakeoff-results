"""Every material, made from Blender's procedural nodes. No image files anywhere."""
import bpy

_cache = {}


def lin(c):
    """'#rrggbb' (sRGB) to linear RGBA."""
    if isinstance(c, str):
        c = c.lstrip('#')
        v = [int(c[i:i + 2], 16) / 255 for i in (0, 2, 4)]
        v = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in v]
        return (v[0], v[1], v[2], 1.0)
    return tuple(c) if len(c) == 4 else (*c, 1.0)


class NT:
    def __init__(self, name):
        self.mat = bpy.data.materials.new(name)
        self.nt = self.mat.node_tree
        self.nt.nodes.clear()
        self.out = self.n('ShaderNodeOutputMaterial')
        self.bsdf = self.n('ShaderNodeBsdfPrincipled')
        self.link(self.bsdf.outputs[0], self.out.inputs['Surface'])
        self._tc = None

    def n(self, kind, **props):
        node = self.nt.nodes.new(kind)
        for k, v in props.items():
            setattr(node, k, v)
        return node

    def link(self, a, b):
        self.nt.links.new(a, b)

    def feed(self, socket, value):
        if value is None:
            return
        if isinstance(value, bpy.types.NodeSocket):
            self.link(value, socket)
        else:
            socket.default_value = value

    def set(self, name, value):
        if name in ('Base Color', 'Emission Color', 'Sheen Tint', 'Coat Tint') and \
                not isinstance(value, bpy.types.NodeSocket):
            value = lin(value)
        self.feed(self.bsdf.inputs[name], value)

    def coords(self, kind='Object', scale=(1, 1, 1), loc=(0, 0, 0), rot=(0, 0, 0),
               jitter=False):
        if self._tc is None:
            self._tc = self.n('ShaderNodeTexCoord')
        m = self.n('ShaderNodeMapping')
        src = self._tc.outputs[kind]
        if jitter:
            info = self.n('ShaderNodeObjectInfo')
            mul = self.n('ShaderNodeVectorMath', operation='SCALE')
            self.link(info.outputs['Random'], mul.inputs[0])
            mul.inputs['Scale'].default_value = 37.0
            add = self.n('ShaderNodeVectorMath', operation='ADD')
            self.link(src, add.inputs[0])
            self.link(mul.outputs[0], add.inputs[1])
            src = add.outputs[0]
        self.link(src, m.inputs['Vector'])
        m.inputs['Scale'].default_value = scale
        m.inputs['Location'].default_value = loc
        m.inputs['Rotation'].default_value = rot
        return m.outputs[0]

    def noise(self, vec, scale=5.0, detail=4.0, rough=0.55, distortion=0.0):
        t = self.n('ShaderNodeTexNoise')
        self.feed(t.inputs['Vector'], vec)
        t.inputs['Scale'].default_value = scale
        t.inputs['Detail'].default_value = detail
        t.inputs['Roughness'].default_value = rough
        t.inputs['Distortion'].default_value = distortion
        return t.outputs['Factor']

    def voronoi(self, vec, scale=5.0, feature='F1', randomness=1.0, out='Distance'):
        t = self.n('ShaderNodeTexVoronoi', feature=feature)
        self.feed(t.inputs['Vector'], vec)
        t.inputs['Scale'].default_value = scale
        t.inputs['Randomness'].default_value = randomness
        return t.outputs[out]

    def wave(self, vec, scale=5.0, direction='X', distortion=0.0, detail=0.0):
        t = self.n('ShaderNodeTexWave', wave_type='BANDS', bands_direction=direction)
        self.feed(t.inputs['Vector'], vec)
        t.inputs['Scale'].default_value = scale
        t.inputs['Distortion'].default_value = distortion
        t.inputs['Detail'].default_value = detail
        return t.outputs['Factor']

    def ramp(self, fac, stops, interp='LINEAR'):
        r = self.n('ShaderNodeValToRGB')
        self.feed(r.inputs['Fac'], fac)
        cr = r.color_ramp
        cr.interpolation = interp
        while len(cr.elements) < len(stops):
            cr.elements.new(0.5)
        for el, (pos, col) in zip(cr.elements, stops):
            el.position = pos
            el.color = lin(col) if isinstance(col, str) else (col, col, col, 1) \
                if isinstance(col, (int, float)) else lin(col)
        return r.outputs['Color']

    def mix(self, fac, a, b, blend='MIX'):
        m = self.n('ShaderNodeMix', data_type='RGBA', blend_type=blend)
        self.feed(m.inputs[0], fac)
        self.feed(m.inputs[6], a if isinstance(a, bpy.types.NodeSocket) else lin(a))
        self.feed(m.inputs[7], b if isinstance(b, bpy.types.NodeSocket) else lin(b))
        return m.outputs[2]

    def math(self, op, a, b=None, clamp=False):
        m = self.n('ShaderNodeMath', operation=op, use_clamp=clamp)
        self.feed(m.inputs[0], a)
        if b is not None:
            self.feed(m.inputs[1], b)
        return m.outputs[0]

    def bump(self, height, strength=0.5, distance=0.001, normal=None):
        b = self.n('ShaderNodeBump')
        b.inputs['Strength'].default_value = strength
        b.inputs['Distance'].default_value = distance
        self.feed(b.inputs['Height'], height)
        if normal is not None:
            self.link(normal, b.inputs['Normal'])
        return b.outputs[0]


def cached(fn):
    def wrap(name, *a, **k):
        if name not in _cache:
            _cache[name] = fn(name, *a, **k)
        return _cache[name]
    return wrap


def add_dust(t, color, normal_socket=None, amount=0.6, scale=9.0):
    """Dust settles on upward faces, unevenly. Returns (color, roughness_mask)."""
    geo = t.n('ShaderNodeNewGeometry')
    sep = t.n('ShaderNodeSeparateXYZ')
    t.link(geo.outputs['Normal'], sep.inputs[0])
    up = t.ramp(sep.outputs['Z'], [(0.75, 0.0), (0.98, 1.0)])
    patch = t.ramp(t.noise(t.coords('Object'), scale, 6, 0.65), [(0.35, 0.15), (0.7, 1.0)])
    speck = t.ramp(t.noise(t.coords('Object'), 420, 2), [(0.45, 0.4), (0.65, 1.0)])
    mask = t.math('MULTIPLY', t.math('MULTIPLY', up, patch), speck)
    mask = t.math('MULTIPLY', mask, amount)
    return t.mix(mask, color, '#8d857a'), mask


@cached
def basic(name, color, rough=0.5, metal=0.0, spec=0.5, coat=0.0, emis=None,
          emis_strength=0.0, mottle=0.0, mottle_scale=30.0, bump=0.0, bump_scale=300.0,
          sss=0.0):
    t = NT(name)
    col = lin(color)
    if mottle:
        f = t.ramp(t.noise(t.coords('Object', jitter=True), mottle_scale, 5, 0.6),
                   [(0.35, 0.0), (0.68, 1.0)])
        dark = (col[0] * (1 - mottle), col[1] * (1 - mottle), col[2] * (1 - mottle), 1)
        t.set('Base Color', t.mix(f, dark, col))
    else:
        t.set('Base Color', col)
    t.set('Roughness', rough)
    t.set('Metallic', metal)
    t.set('Specular IOR Level', spec)
    if coat:
        t.set('Coat Weight', coat)
        t.set('Coat Roughness', 0.08)
    if emis:
        t.set('Emission Color', emis)
        t.set('Emission Strength', emis_strength)
    if bump:
        t.set('Normal', t.bump(t.noise(t.coords('Object'), bump_scale, 3), bump, 0.002))
    if sss:
        t.set('Subsurface Weight', sss)
        t.set('Subsurface Scale', 0.01)
    return t.mat


@cached
def wood(name, dark, mid, light, axis='X', rough=0.38, ring=1.0, dust=0.0, coat=0.15,
         wear=0.0, pore=1.0):
    t = NT(name)
    sc = {'X': (0.9, 11, 11), 'Y': (11, 0.9, 11), 'Z': (11, 11, 0.9)}[axis]
    base = t.coords('Object', scale=sc, jitter=True)
    grain = t.noise(base, 1.6 * ring, 5, 0.55, 1.4)
    bands = t.math('FRACT', t.math('MULTIPLY', grain, 7.0))
    col = t.ramp(bands, [(0.0, dark), (0.18, mid), (0.62, light), (0.9, mid), (1.0, dark)])
    broad = t.noise(t.coords('Object', scale=sc, jitter=True), 0.45, 3)
    col = t.mix(t.ramp(broad, [(0.38, 0.55), (0.66, 0.0)]), col, dark)
    psc = {'X': (6, 140, 140), 'Y': (140, 6, 140), 'Z': (140, 140, 6)}[axis]
    pores = t.noise(t.coords('Object', scale=psc), 2.4, 2, 0.5)
    pm = t.ramp(pores, [(0.56, 0.0), (0.66, 1.0)])
    col = t.mix(t.math('MULTIPLY', pm, 0.45 * pore), col, dark)
    r = t.math('ADD', rough - 0.1,
               t.math('MULTIPLY', t.noise(t.coords('Object'), 7, 4), 0.22))
    if wear:
        scr = t.ramp(t.noise(t.coords('Object', scale=(3, 40, 40), rot=(0, 0, 0.5)), 4, 3),
                     [(0.62, 0.0), (0.66, 1.0)])
        col = t.mix(t.math('MULTIPLY', scr, wear), col, light)
    if dust:
        col, mask = add_dust(t, col, amount=dust)
        r = t.math('ADD', r, t.math('MULTIPLY', mask, 0.4))
    t.set('Base Color', col)
    t.set('Roughness', r)
    t.set('Coat Weight', coat)
    t.set('Coat Roughness', 0.18)
    t.set('Normal', t.bump(t.math('ADD', t.math('MULTIPLY', pm, -0.6), grain), 0.25, 0.002))
    return t.mat


@cached
def paint(name, color, rough=0.62, chips=0.0, under='#7a5536', brush=1.0, axis='Z',
          grime=0.0):
    """Old paint: uneven colour, brush drag, lumps, and chips down to the wood."""
    t = NT(name)
    col = lin(color)
    dark = (col[0] * 0.78, col[1] * 0.78, col[2] * 0.78, 1)
    lite = (col[0] * 1.12, col[1] * 1.12, col[2] * 1.1, 1)
    big = t.noise(t.coords('Object', jitter=False), 1.7, 6, 0.62)
    c = t.ramp(big, [(0.32, dark), (0.5, col), (0.72, lite)])
    sc = {'Z': (55, 55, 3), 'X': (3, 55, 55)}[axis]
    drag = t.noise(t.coords('Object', scale=sc), 1.6, 3, 0.6)
    lumps = t.noise(t.coords('Object'), 55, 4, 0.55)
    height = t.math('ADD', t.math('MULTIPLY', drag, 0.55 * brush), t.math('MULTIPLY', lumps, 0.45))
    r = t.math('ADD', rough - 0.08, t.math('MULTIPLY', t.noise(t.coords('Object'), 4, 3), 0.16))
    if grime:
        sep = t.n('ShaderNodeSeparateXYZ')
        geo = t.n('ShaderNodeNewGeometry')
        t.link(geo.outputs['Position'], sep.inputs[0])
        low = t.ramp(sep.outputs['Z'], [(0.0, 1.0), (0.75, 0.0)])
        gm = t.math('MULTIPLY', low, t.ramp(t.noise(t.coords('Object'), 5, 6, 0.7),
                                            [(0.4, 0.0), (0.7, 1.0)]))
        c = t.mix(t.math('MULTIPLY', gm, grime), c, '#2a2118')
    if chips:
        n = t.noise(t.coords('Object', jitter=True), 9, 9, 0.68)
        mask = t.ramp(n, [(0.635 - chips * 0.04, 0.0), (0.64 - chips * 0.04 + 0.008, 1.0)])
        c = t.mix(mask, c, under)
        height = t.math('SUBTRACT', height, t.math('MULTIPLY', mask, 1.3))
    t.set('Base Color', c)
    t.set('Roughness', r)
    t.set('Normal', t.bump(height, 0.55, 0.0022))
    return t.mat


@cached
def fabric(name, color, color2=None, weave=260.0, rough=0.9, sheen=0.45, stripe=0.0,
           stripe_axis='X', bump=0.6, translucent=0.0, stripe_color2=None):
    t = NT(name)
    col = lin(color)
    dark = (col[0] * 0.72, col[1] * 0.72, col[2] * 0.72, 1)
    base = t.coords('Object')
    mott = t.ramp(t.noise(t.coords('Object', jitter=True), 18, 5, 0.65),
                  [(0.34, 0.0), (0.68, 1.0)])
    c = t.mix(mott, dark, col)
    if stripe:
        st = t.wave(t.coords('Object'), stripe, stripe_axis)
        s = t.ramp(st, [(0.66, 0.0), (0.7, 1.0)])
        c = t.mix(s, c, color2 or '#d8c9a8')
        if stripe_color2:
            st2 = t.wave(t.coords('Object', loc=(0.031, 0.031, 0)), stripe * 0.5, stripe_axis)
            s2 = t.ramp(st2, [(0.9, 0.0), (0.93, 1.0)])
            c = t.mix(s2, c, stripe_color2)
    wx = t.wave(base, weave / 6.283, 'X', 1.5, 2)
    wy = t.wave(base, weave / 6.283, 'Y', 1.5, 2)
    h = t.math('ADD', t.math('MULTIPLY', wx, wy), t.math('MULTIPLY', t.noise(base, 500, 2), 0.5))
    t.set('Base Color', c)
    t.set('Roughness', rough)
    t.set('Specular IOR Level', 0.2)
    t.set('Sheen Weight', sheen)
    t.set('Sheen Roughness', 0.45)
    t.set('Sheen Tint', (min(col[0] * 1.8 + 0.08, 1), min(col[1] * 1.8 + 0.08, 1),
                         min(col[2] * 1.8 + 0.08, 1), 1))
    t.set('Normal', t.bump(h, bump, 0.0016))
    if translucent:
        tr = t.n('ShaderNodeBsdfTranslucent')
        tr.inputs['Color'].default_value = col
        mx = t.n('ShaderNodeMixShader')
        mx.inputs[0].default_value = translucent
        t.link(t.bsdf.outputs[0], mx.inputs[1])
        t.link(tr.outputs[0], mx.inputs[2])
        t.link(mx.outputs[0], t.out.inputs['Surface'])
    return t.mat


@cached
def granny(name, nx=4, ny=8):
    """Crocheted granny squares, mapped on UVs so they fold with the blanket."""
    t = NT(name)
    uv = t.coords('UV', scale=(nx, ny, 1))
    sep = t.n('ShaderNodeSeparateXYZ')
    t.link(uv, sep.inputs[0])
    fx = t.math('ABSOLUTE', t.math('SUBTRACT', t.math('FRACT', sep.outputs['X']), 0.5))
    fy = t.math('ABSOLUTE', t.math('SUBTRACT', t.math('FRACT', sep.outputs['Y']), 0.5))
    d = t.math('MULTIPLY', t.math('MAXIMUM', fx, fy), 2.0)
    cell = t.n('ShaderNodeCombineXYZ')
    t.link(t.math('FLOOR', sep.outputs['X']), cell.inputs[0])
    t.link(t.math('FLOOR', sep.outputs['Y']), cell.inputs[1])
    wn = t.n('ShaderNodeTexWhiteNoise', noise_dimensions='3D')
    t.link(cell.outputs[0], wn.inputs['Vector'])
    middle = t.ramp(wn.outputs['Value'], [(0.0, '#a8402c'), (0.25, '#c08a2a'), (0.45, '#3f7a70'), (0.65, '#7b4a78'),
                                          (0.82, '#4a67a0')], 'CONSTANT')
    ring = t.ramp(d, [(0.0, 0.0), (0.34, 1.0), (0.52, 0.0)], 'CONSTANT')
    col = t.mix(ring, middle, '#d9c49a')
    outer = t.ramp(d, [(0.0, 0.0), (0.76, 1.0)], 'CONSTANT')
    col = t.mix(outer, col, '#3c5a46')
    seam = t.ramp(d, [(0.0, 0.0), (0.93, 1.0)], 'CONSTANT')
    col = t.mix(seam, col, '#d9c49a')
    stitch = t.voronoi(t.coords('UV', scale=(nx * 11, ny * 11, 1)), 1.0)
    holes = t.ramp(stitch, [(0.45, 0.0), (0.75, 1.0)])
    col = t.mix(t.math('MULTIPLY', holes, 0.55), col, '#1c140e')
    t.set('Base Color', col)
    t.set('Roughness', 1.0)
    t.set('Specular IOR Level', 0.1)
    t.set('Sheen Weight', 0.6)
    t.set('Normal', t.bump(stitch, 1.0, 0.006))
    return t.mat


@cached
def paper(name, color, age=0.0, rough=0.82, edge=0.0, translucent=0.0, grain=0.35):
    """Paper; age adds mottling, foxing spots and browned edges (edge uses UVs)."""
    t = NT(name)
    col = lin(color)
    c = t.mix(t.ramp(t.noise(t.coords('Object', jitter=True), 14, 5, 0.6), [(0.36, 0.0), (0.66, 1.0)]),
              (col[0] * (0.94 - 0.14 * age), col[1] * (0.93 - 0.17 * age),
               col[2] * (0.92 - 0.22 * age), 1), col)
    if age:
        fox = t.ramp(t.voronoi(t.coords('Object', jitter=True), 46), [(0.05, 1.0), (0.2, 0.0)])
        sel = t.ramp(t.noise(t.coords('Object', jitter=True), 9, 3), [(0.52, 0.0), (0.6, 1.0)])
        c = t.mix(t.math('MULTIPLY', t.math('MULTIPLY', fox, sel), 0.85 * age), c, '#7a4a1e')
    if edge:
        uv = t.coords('UV', loc=(-0.5, -0.5, 0))
        sep = t.n('ShaderNodeSeparateXYZ')
        t.link(uv, sep.inputs[0])
        ax = t.math('ABSOLUTE', sep.outputs['X'])
        ay = t.math('ABSOLUTE', sep.outputs['Y'])
        d = t.math('MAXIMUM', ax, ay)
        d = t.math('ADD', d, t.math('MULTIPLY', t.math('SUBTRACT', t.noise(t.coords('UV'), 14, 6, 0.7), 0.5), 0.12))
        e = t.ramp(d, [(0.4, 0.0), (0.52, 1.0)])
        c = t.mix(t.math('MULTIPLY', e, edge), c, '#8a5a28')
    t.set('Base Color', c)
    t.set('Roughness', rough)
    t.set('Specular IOR Level', 0.25)
    t.set('Normal', t.bump(t.noise(t.coords('Object'), 380, 3), grain, 0.001))
    return t.mat


@cached
def brass(name, color='#b98d46', rough=0.28, tarnish=0.55):
    t = NT(name)
    n = t.noise(t.coords('Object', jitter=True), 22, 6, 0.68)
    m = t.ramp(n, [(0.42, 0.0), (0.68, 1.0)])
    t.set('Base Color', t.mix(t.math('MULTIPLY', m, tarnish), color, '#4a3a1e'))
    t.set('Metallic', 1.0)
    t.set('Roughness', t.math('ADD', rough, t.math('MULTIPLY', m, 0.22)))
    t.set('Normal', t.bump(t.noise(t.coords('Object'), 180, 2), 0.08, 0.001))
    return t.mat


@cached
def glaze(name, color, rough=0.12, speckle=0.4, rim=None):
    t = NT(name)
    col = lin(color)
    sp = t.ramp(t.voronoi(t.coords('Object', jitter=True), 190), [(0.08, 1.0), (0.22, 0.0)])
    sel = t.ramp(t.noise(t.coords('Object'), 40, 2), [(0.52, 0.0), (0.6, 1.0)])
    c = t.mix(t.math('MULTIPLY', t.math('MULTIPLY', sp, sel), speckle), col, '#3b2a1c')
    t.set('Base Color', c)
    t.set('Roughness', rough)
    t.set('Coat Weight', 0.4)
    t.set('Normal', t.bump(t.noise(t.coords('Object'), 28, 3), 0.1, 0.002))
    return t.mat


@cached
def glass(name, tint='#ffffff', rough=0.015, ior=1.48, smudge=0.12):
    t = NT(name)
    t.set('Base Color', tint)
    t.set('Transmission Weight', 1.0)
    t.set('IOR', ior)
    s = t.ramp(t.noise(t.coords('Object', jitter=True), 16, 7, 0.7), [(0.48, 0.0), (0.72, 1.0)])
    t.set('Roughness', t.math('ADD', rough, t.math('MULTIPLY', s, smudge)))
    return t.mat


@cached
def pane(name, tint='#dfe9ea', gloss=0.07, grime=0.12, fres=0.35):
    """Window glass that lets light through cleanly: transparent + a faint mirror + grime."""
    t = NT(name)
    tr = t.n('ShaderNodeBsdfTransparent')
    tr.inputs['Color'].default_value = lin(tint)
    gl = t.n('ShaderNodeBsdfGlossy')
    gl.inputs['Roughness'].default_value = 0.03
    lw = t.n('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.25
    f = t.math('ADD', gloss, t.math('MULTIPLY', lw.outputs['Fresnel'], fres))
    m1 = t.n('ShaderNodeMixShader')
    t.link(f, m1.inputs[0])
    t.link(tr.outputs[0], m1.inputs[1])
    t.link(gl.outputs[0], m1.inputs[2])
    df = t.n('ShaderNodeBsdfDiffuse')
    df.inputs['Color'].default_value = lin('#b9b4a6')
    gmask = t.ramp(t.noise(t.coords('Object', jitter=True), 6, 8, 0.72), [(0.46, 0.0), (0.82, 1.0)])
    m2 = t.n('ShaderNodeMixShader')
    t.link(t.math('MULTIPLY', gmask, grime), m2.inputs[0])
    t.link(m1.outputs[0], m2.inputs[1])
    t.link(df.outputs[0], m2.inputs[2])
    t.link(m2.outputs[0], t.out.inputs['Surface'])
    return t.mat


@cached
def emit(name, color, strength=1.0, visible_only=False):
    t = NT(name)
    e = t.n('ShaderNodeEmission')
    e.inputs['Color'].default_value = lin(color)
    e.inputs['Strength'].default_value = strength
    t.link(e.outputs[0], t.out.inputs['Surface'])
    return t.mat


@cached
def wax(name, color, gaps=0.45, rough=0.55):
    """Crayon: waxy colour that skips over the tooth of the paper."""
    t = NT(name)
    t.set('Base Color', color)
    t.set('Roughness', rough)
    t.set('Specular IOR Level', 0.35)
    n = t.noise(t.coords('Object'), 520, 3, 0.6)
    t.set('Alpha', t.ramp(n, [(0.30 + gaps * 0.2, 0.0), (0.36 + gaps * 0.2, 1.0)]))
    return t.mat


@cached
def rug(name):
    t = NT(name)
    obj = t.coords('Object')
    sep = t.n('ShaderNodeSeparateXYZ')
    t.link(obj, sep.inputs[0])
    ax = t.math('ABSOLUTE', sep.outputs['X'])
    ay = t.math('ABSOLUTE', sep.outputs['Y'])
    # nested borders measured in from the edge
    d = t.math('MAXIMUM', t.math('SUBTRACT', ax, 0.95), t.math('SUBTRACT', ay, 0.62))
    border = t.ramp(d, [(0.0, '#5b1d1a'), (0.1, '#c2a066'), (0.14, '#1f2f3d'), (0.24, '#c2a066'),
                        (0.27, '#6d241d'), (0.34, '#2a1a14')], 'CONSTANT')
    # ramp positions are clamped to 0..1, so shift the distance
    br = border.node
    d2 = t.math('ADD', d, 0.3)
    t.link(d2, br.inputs['Fac'])
    for el, pos in zip(br.color_ramp.elements, (0.0, 0.1, 0.13, 0.22, 0.245, 0.29)):
        el.position = pos
    v = t.voronoi(t.coords('Object', scale=(1, 1.35, 1)), 9, randomness=0.0)
    motif = t.ramp(v, [(0.0, '#d1b274'), (0.22, '#1f2f3d'), (0.36, '#6d241d'), (0.5, '#6d241d'),
                       (0.62, '#3a1512')], 'CONSTANT')
    inner = t.ramp(d2, [(0.0, 1.0), (0.01, 0.0)], 'CONSTANT')
    col = t.mix(inner, border, motif)
    fade = t.ramp(t.noise(t.coords('Object'), 3.5, 7, 0.7), [(0.35, 0.0), (0.72, 1.0)])
    col = t.mix(t.math('MULTIPLY', fade, 0.45), col, '#9a8266')
    speck = t.noise(t.coords('Object'), 190, 2)
    col = t.mix(t.ramp(speck, [(0.45, 0.45), (0.6, 0.0)]), col, '#241612')
    t.set('Base Color', col)
    t.set('Roughness', 0.96)
    t.set('Sheen Weight', 0.3)
    t.set('Specular IOR Level', 0.1)
    t.set('Normal', t.bump(speck, 0.8, 0.004))
    return t.mat


@cached
def frost_ground(name):
    t = NT(name)
    n = t.noise(t.coords('Object'), 3.0, 8, 0.7)
    fine = t.noise(t.coords('Object'), 80, 3)
    c = t.ramp(n, [(0.3, '#232c2c'), (0.55, '#52625f'), (0.75, '#8c9b9d')])
    c = t.mix(t.ramp(fine, [(0.52, 0.0), (0.68, 0.6)]), c, '#b9c6cc')
    t.set('Base Color', c)
    t.set('Roughness', 0.75)
    t.set('Normal', t.bump(fine, 0.8, 0.02))
    return t.mat


@cached
def comet_tail(name, strength=1.0, color='#cfe4ff', streak=1.0, width=1.0):
    """Glow painted on a plane: UV x runs head->tip, UV y across."""
    t = NT(name)
    uv = t.coords('UV')
    sep = t.n('ShaderNodeSeparateXYZ')
    t.link(uv, sep.inputs[0])
    u = sep.outputs['X']
    v = t.math('SUBTRACT', sep.outputs['Y'], 0.5)
    half = t.math('ADD', 0.03 * width, t.math('MULTIPLY', t.math('POWER', t.math('MAXIMUM', u, 0.0), 0.8), 0.40 * width))
    q = t.math('DIVIDE', v, half)
    across = t.math('POWER', 2.718, t.math('MULTIPLY', t.math('MULTIPLY', q, q), -2.6))
    along = t.math('POWER', t.math('MAXIMUM', t.math('SUBTRACT', 1.0, u), 0.0), 1.7)
    head = t.ramp(u, [(0.0, 0.0), (0.035, 1.0)])
    st = t.noise(t.coords('UV', scale=(2.0, 26, 1)), 1.4, 4, 0.6, 0.6)
    st = t.ramp(st, [(0.3, 0.35), (0.72, 1.45)])
    a = t.math('MULTIPLY', t.math('MULTIPLY', across, along), head)
    a = t.math('MULTIPLY', a, t.math('ADD', 1.0 - streak, t.math('MULTIPLY', st, streak)))
    e = t.n('ShaderNodeEmission')
    e.inputs['Color'].default_value = lin(color)
    t.link(t.math('MULTIPLY', a, strength), e.inputs['Strength'])
    tr = t.n('ShaderNodeBsdfTransparent')
    add = t.n('ShaderNodeAddShader')
    t.link(tr.outputs[0], add.inputs[0])
    t.link(e.outputs[0], add.inputs[1])
    t.link(add.outputs[0], t.out.inputs['Surface'])
    return t.mat


@cached
def glow(name, color, strength=1.0, falloff=3.0):
    """Soft round halo on a plane (UV centred)."""
    t = NT(name)
    uv = t.coords('UV', loc=(-0.5, -0.5, 0))
    ln = t.n('ShaderNodeVectorMath', operation='LENGTH')
    t.link(uv, ln.inputs[0])
    a = t.math('MAXIMUM', t.math('SUBTRACT', 1.0, t.math('MULTIPLY', ln.outputs['Value'], 2.0)), 0.0)
    a = t.math('POWER', a, falloff)
    e = t.n('ShaderNodeEmission')
    e.inputs['Color'].default_value = lin(color)
    t.link(t.math('MULTIPLY', a, strength), e.inputs['Strength'])
    tr = t.n('ShaderNodeBsdfTransparent')
    add = t.n('ShaderNodeAddShader')
    t.link(tr.outputs[0], add.inputs[0])
    t.link(e.outputs[0], add.inputs[1])
    t.link(add.outputs[0], t.out.inputs['Surface'])
    return t.mat


@cached
def vapour(name, density=1.0):
    """Steam: a soft transparent ribbon."""
    t = NT(name)
    uv = t.coords('UV')
    sep = t.n('ShaderNodeSeparateXYZ')
    t.link(uv, sep.inputs[0])
    u, v = sep.outputs['X'], sep.outputs['Y']
    q = t.math('MULTIPLY', t.math('SUBTRACT', u, 0.5), 2.0)
    across = t.math('MAXIMUM', t.math('SUBTRACT', 1.0, t.math('MULTIPLY', q, q)), 0.0)
    across = t.math('POWER', across, 2.0)
    along = t.ramp(v, [(0.0, 0.0), (0.16, 1.0), (0.55, 0.55), (1.0, 0.0)])
    wisp = t.ramp(t.noise(t.coords('Object', jitter=True), 17, 2, 0.45, 0.6), [(0.34, 0.15), (0.7, 1.0)])
    a = t.math('MULTIPLY', t.math('MULTIPLY', t.math('MULTIPLY', across, along), wisp), density)
    e = t.n('ShaderNodeEmission')
    e.inputs['Color'].default_value = lin('#ffe9cf')
    t.link(t.math('MULTIPLY', a, 0.5), e.inputs['Strength'])
    tr = t.n('ShaderNodeBsdfTransparent')
    add = t.n('ShaderNodeAddShader')
    t.link(tr.outputs[0], add.inputs[0])
    t.link(e.outputs[0], add.inputs[1])
    t.link(add.outputs[0], t.out.inputs['Surface'])
    return t.mat
