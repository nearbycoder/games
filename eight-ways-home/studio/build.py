"""Build one editable, self-contained Blender 4.5 LTS scene for Eight Ways Home.

In a terminal run blender -b --python-exit-code 1 -P build.py -- opening
or use closing as the shot name. See README.md for render instructions.
"""

import argparse
import random
import sys
from math import cos, exp, pi, radians, sin, tau
from pathlib import Path

import bpy
from mathutils import Vector

here = Path(__file__).resolve().parent
if not bpy.app.background:
    raise RuntimeError("Use a separate background Blender process to build a shot.")
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("shot", choices=["opening", "closing"])
parser.add_argument("--out", type=Path, default=here / "build")
parser.add_argument(
    "--samples", type=int, choices=range(1, 4097), metavar="1-4096", default=7
)
args = parser.parse_args(
    sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
)
args.out.mkdir(exist_ok=True, parents=True)
shot = args.shot
destination = (args.out / f"eight-ways-home-{shot}.blend").resolve()
if destination.exists():
    raise FileExistsError(
        f"{destination} already exists. Choose a new output folder with --out."
    )
rng = random.Random(7022)
samples = args.samples
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = samples
scene.cycles.use_denoising = True
scene.cycles.denoiser = "OPENIMAGEDENOISE"
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = 0.068
scene.cycles.adaptive_min_samples = 3
scene.cycles.max_bounces = 4
scene.cycles.diffuse_bounces = 2
scene.cycles.glossy_bounces = 3
scene.cycles.transparent_max_bounces = 5
scene.cycles.sample_clamp_indirect = 5.0
scene.cycles.blur_glossy = 0.5
scene.cycles.caustics_reflective = False
scene.cycles.caustics_refractive = False
scene.render.resolution_x = 1280
scene.render.resolution_y = 720
scene.render.resolution_percentage = 100
scene.render.use_persistent_data = True
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGB"
scene.render.image_settings.compression = 12
scene.render.fps = 30
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.view_settings.exposure = -0.44
world = bpy.data.worlds.new("Sky")
world.use_nodes = True
scene.world = world
bg = world.node_tree.nodes.get("Background")
bg.inputs[0].default_value = (0.43, 0.57, 0.83, 1.0)
bg.inputs[1].default_value = 0.24


def col(h):
    c = [int(h[i : i + 2], 16) / 255 for i in range(0, 6, 2)]
    return tuple(
        (((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92) for x in c
    ) + (1.0,)


def mat(label, tone, metal=0.0, rough=0.46, coat=0.0, bump=0.0, pitch=140, source=None):
    m = bpy.data.materials.new(label)
    m.diffuse_color = col(tone)
    m.use_nodes = True
    n = m.node_tree.nodes
    link = m.node_tree.links.new
    p = n.get("Principled BSDF")
    p.inputs["Base Color"].default_value = col(tone)
    p.inputs["Metallic"].default_value = metal
    p.inputs["Roughness"].default_value = rough
    p.inputs["Coat Weight"].default_value = coat
    p.inputs["Coat Roughness"].default_value = 0.18
    if source:
        tex = n.new("ShaderNodeTexImage")
        tex.image = bpy.data.images.load(
            str((here / source).resolve()), check_existing=True
        )
        tex.extension = "EXTEND"
        tex.interpolation = "Linear"
        link(tex.outputs[0], p.inputs["Base Color"])
    if bump:
        tex = n.new("ShaderNodeTexNoise")
        tex.inputs["Scale"].default_value = pitch
        tex.inputs["Roughness"].default_value = 0.76
        tex.inputs["Detail"].default_value = 3.0
        t = n.new("ShaderNodeTexCoord")
        link(t.outputs["Object"], tex.inputs["Vector"])
        bn = n.new("ShaderNodeBump")
        bn.inputs["Strength"].default_value = 0.29
        bn.inputs["Distance"].default_value = bump
        link(tex.outputs["Fac"], bn.inputs["Height"])
        link(bn.outputs[0], p.inputs["Normal"])
    return m


def walnut():
    m = mat("Oiled black walnut", "502612", rough=0.45, coat=0.18, bump=0.014, pitch=30)
    n = m.node_tree.nodes
    link = m.node_tree.links.new
    p = n.get("Principled BSDF")
    t = n.new("ShaderNodeTexCoord")
    v = n.new("ShaderNodeVectorMath")
    v.operation = "MULTIPLY"
    v.inputs[1].default_value = (0.43, 8.4, 1.6)
    link(t.outputs["Object"], v.inputs[0])
    tex = n.new("ShaderNodeTexNoise")
    tex.inputs["Scale"].default_value = 1.42
    tex.inputs["Detail"].default_value = 4.0
    tex.inputs["Distortion"].default_value = 0.49
    link(v.outputs[0], tex.inputs[0])
    palette = n.new("ShaderNodeValToRGB")
    a, b = palette.color_ramp.elements
    a.position = 0.25
    b.position = 0.72
    a.color = col("241916")
    b.color = col("91542f")
    palette.color_ramp.elements.new(0.49).color = col("4d2417")
    link(tex.outputs[0], palette.inputs[0])
    link(palette.outputs[0], p.inputs[0])
    return m


brass = mat("Aged brass", "d1964d", 0.88, 0.295, 0.14, 0.0032, 168)
polish = mat("Edge polish", "f3ce79", 0.89, 0.19, 0.23, 0.0014, 128)
bronze = mat("Burnt brass", "775030", 0.8, 0.33, 0.12, 0.002, 60)
blue = mat("Blued steel", "103143", 0.58, 0.255, 0.3)
garnet = mat("Garnet varnish", "bb1c12", 0.21, 0.23, 0.43)
signal = mat("Signal red", "fc4b28", 0.15, 0.28, 0.3)
leather = mat("Dark calfskin", "492619", 0, 0.59, 0.06, 0.032, 125)
leather2 = mat("Teal calfskin", "14363e", 0, 0.64, 0.09, 0.03, 80)
wal = walnut()
bone = mat("Stationery", "f4ddb6", rough=0.72, bump=0.008)
redSilk = mat("Scarlet silk", "cb230e", 0.06, 0.59, 0.02, 0.002, 114)
face = mat("Engraved face", "f6d7a9", 0.09, 0.48, 0.16, 0.0015, 137, "art/dial.png")
mapM = mat(
    "Hand painted sea chart", "ffdea6", 0, 0.73, 0.025, 0.0042, 178, "art/chart.png"
)
cardM = mat("Postcard", "f6edd7", 0, 0.74, 0, 0.004, 174, "art/paper.png")
nightM = mat("Night edition", "ffebb6", 0, 0.65, 0.0, 0.0035, 160, "art/poster.png")
jade = mat("Malachite", "21726b", 0.15, 0.29, 0.5, 0.007, 52)
lead = mat("Graphite", "2a2020", 0.49, 0.35)


def mesh(name, verts, faces, ma, parent=None, uv=None, bevel=0, smooth=False):
    m = bpy.data.meshes.new(name)
    m.from_pydata(verts, [], faces)
    m.update()
    if uv:
        tex = m.uv_layers.new(name="UVMap")
        for loop in m.loops:
            tex.data[loop.index].uv = uv[loop.vertex_index]
    obj = bpy.data.objects.new(name, m)
    scene.collection.objects.link(obj)
    if parent:
        obj.parent = parent
    return finish(obj, ma, bevel, smooth)


def finish(obj, ma, bevel=0, smooth=True):
    if ma:
        obj.data.materials.append(ma)
    if bevel:
        b = obj.modifiers.new("Eased edges", "BEVEL")
        b.width = bevel
        b.segments = 3
        b.limit_method = "ANGLE"
    if smooth:
        for p in obj.data.polygons:
            if len(p.vertices) < 5:
                p.use_smooth = True
        if bevel:
            b.harden_normals = True
            obj.modifiers.new("Normals", "WEIGHTED_NORMAL")
    return obj


def pivot(name, x=0, y=0, z=0, angle=0, parent=None):
    ob = bpy.data.objects.new(name, None)
    scene.collection.objects.link(ob)
    ob.location = (x, y, z)
    ob.rotation_euler.z = radians(angle)
    if parent:
        ob.parent = parent
    return ob


def cylinder(r, h, xyz, m, bevel=0, parent=None, n=96, axis=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=n, radius=r, depth=h, location=xyz)
    ob = bpy.context.object
    if parent:
        ob.parent = parent
    if axis:
        ob.rotation_euler = axis
    return finish(ob, m, bevel)


def cone(a, b, h, xyz, m, bevel=0, parent=None, n=48, axis=None):
    bpy.ops.mesh.primitive_cone_add(
        vertices=n, radius1=a, radius2=b, depth=h, location=xyz
    )
    ob = bpy.context.object
    if parent:
        ob.parent = parent
    if axis:
        ob.rotation_euler = axis
    return finish(ob, m, bevel)


def ball(x, y, z, r, m, parent=None, sc=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(
        segments=28, ring_count=16, radius=r, location=(x, y, z)
    )
    ob = bpy.context.object
    if parent:
        ob.parent = parent
    ob.scale = sc
    return finish(ob, m)


def box(x, y, z, a, b, c, m, bevel=0.012, parent=None, rot=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z))
    ob = bpy.context.object
    ob.dimensions = (a, b, c)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    ob.rotation_euler.z = rot
    if parent:
        ob.parent = parent
    return finish(ob, m, bevel)


def ring(x, y, z, r, width, m, parent=None, n=108, n2=12):
    bpy.ops.mesh.primitive_torus_add(
        major_segments=n,
        minor_segments=n2,
        major_radius=r,
        minor_radius=width,
        location=(x, y, z),
    )
    ob = bpy.context.object
    if parent:
        ob.parent = parent
    return finish(ob, m)


def thread(coords, radius, m, parent=None, kind="BEZIER", radii=None):
    data = bpy.data.curves.new("Silk", type="CURVE")
    data.dimensions = "3D"
    data.resolution_u = 12
    data.bevel_depth = radius
    data.bevel_resolution = 3
    path = data.splines.new(kind)
    if kind == "BEZIER":
        path.bezier_points.add(len(coords) - 1)
        for i, pt in enumerate(path.bezier_points):
            pt.co = coords[i]
            pt.handle_left_type = "AUTO"
            pt.handle_right_type = "AUTO"
            if radii:
                pt.radius = radii[i]
    else:
        path.points.add(len(coords) - 1)
        for i, pt in enumerate(path.points):
            pt.co = (*coords[i], 1)
    obj = bpy.data.objects.new("Silk", data)
    scene.collection.objects.link(obj)
    if parent:
        obj.parent = parent
    return finish(obj, m, smooth=False)


def propsheet(w, h, tex, x, y, z, angle=0, bends=0.01, creases=False, parent=None):
    nx = 172 if creases else 48
    ny = 70 if creases else 30
    verts = []
    faces = []
    uv = []
    for j in range(ny + 1):
        v = j / ny
        for i in range(nx + 1):
            u = i / nx
            lift = bends * (
                1.1
                + 0.45 * sin(6 * u + 4 * v)
                + 0.46 * cos(7 * u - 8 * v)
                + 0.32 * sin(13 * v + 8 * u)
            )
            lift += (
                bends
                * 4
                * (max(0, 1 - 7 * u) ** 2 + max(0, 7 * u - 6) ** 2)
                * (1 + 0.32 * sin(13 * v))
            )
            if creases:
                ridge = lambda t: (
                    0.034 * abs(2 * (t % 1) - 1)
                    + 0.011 * exp(-min(t % 1, 1 - t % 1) * 33)
                )
                lift += ridge(u * 4) + 0.45 * ridge(v * 2)
            verts.append(((u - 0.5) * w, (v - 0.5) * h, lift))
            uv.append((u, v))
            idx = j * (nx + 1) + i
            if i and j:
                faces.append((idx - nx - 2, idx - nx - 1, idx, idx - 1))
    obj = mesh("Leaf", verts, faces, tex, parent, uv=uv, smooth=True)
    obj.location = (x, y, z)
    obj.rotation_euler.z = radians(angle)
    sol = obj.modifiers.new("Paper stock", "SOLIDIFY")
    sol.thickness = 0.012
    sol.material_offset = 1
    obj.data.materials.append(bone)
    return obj


def dial(parent, z):
    vs = [(0, 0, z)]
    fs = []
    uv = [(0.5, 0.5)]
    for i in range(144):
        a = tau * i / 144
        vs.append((cos(a) * 1.13, sin(a) * 1.13, z))
        uv.append((0.5 + 0.5 * cos(a), 0.5 + 0.5 * sin(a)))
        fs.append((0, i + 1, (i + 1) % 144 + 1))
    mesh("Printed dial", vs, fs, face, parent, uv)


def compass(x, y, z, angle=0):
    base = pivot("Brass compass", x, y, z, angle)
    cylinder(1.245, 0.26, (0, 0, 0.13), bronze, 0.061, base, n=144)
    for zz, rr, th, ma in [
        (0.036, 1.18, 0.027, polish),
        (0.095, 1.237, 0.021, brass),
        (0.147, 1.237, 0.023, polish),
        (0.21, 1.236, 0.018, brass),
        (0.246, 1.195, 0.067, brass),
        (0.287, 1.212, 0.019, polish),
        (0.274, 1.118, 0.025, polish),
        (0.249, 1.094, 0.013, bronze),
    ]:
        ring(0, 0, zz, rr, th, ma, base, n=144)
    dial(base, 0.265)
    for i in range(60):
        a = tau * i / 60
        if i % 5 == 0:
            px = 1.17 * sin(a)
            py = 1.17 * cos(a)
            cylinder(0.035, 0.013, (px, py, 0.314), polish, 0.004, base, n=24)
            box(px, py, 0.321, 0.048, 0.008, 0.002, bronze, 0, base, a * 0.7)
        else:
            ball(
                1.17 * sin(a),
                1.17 * cos(a),
                0.310,
                0.011,
                bronze,
                base,
                sc=(1, 1, 0.35),
            )
    axis = (pi / 2, 0, 0)
    cylinder(0.099, 0.26, (0, 1.31, 0.150), brass, 0.028, base, axis=axis)
    cylinder(0.142, 0.135, (0, 1.39, 0.15), polish, 0.029, base, axis=axis)
    for i in range(4):
        cylinder(
            0.144,
            0.012,
            (0, 1.346 + i * 0.029, 0.15),
            bronze,
            0.002,
            base,
            n=36,
            axis=axis,
        )
    ring(0, 1.66, 0.151, 0.238, 0.047, polish, base, n=72)
    ring(0, 1.66, 0.151, 0.237, 0.039, brass, base, n=72)
    cylinder(0.124, 0.061, (0, 0, 0.264), brass, 0.01, base)
    needle = pivot("Needle", 0, 0, 0.305, -40, base)
    for side, m1, m2 in [(1, signal, garnet), (-1, blue, polish)]:
        drawn = [(-0.094, 0, 0), (0, 1.016 * side, 0), (0.094, 0, 0), (0, 0, 0.042)]
        obj = mesh(
            "Needle tip",
            drawn,
            [(0, 3, 1), (1, 3, 2), (0, 1, 2), (0, 2, 3)],
            m1,
            needle,
            bevel=0.005,
        )
        obj.data.materials.append(m2)
        obj.data.polygons[1].material_index = 1
    cylinder(0.111, 0.075, (0, 0, 0.348), polish, 0.018, base, n=72)
    ring(0, 0, 0.384, 0.07, 0.012, brass, base, n=60)
    ball(0, 0, 0.393, 0.052, garnet, base, sc=(1, 1, 0.63))
    return base, needle


def pin(x, y, angle, m, z=0.06):
    obj = pivot("Map tack", x, y, z, angle)
    obj.rotation_euler.y = 0.17
    cylinder(0.018, 0.35, (0, 0, 0.172), polish, 0.002, obj, n=20)
    cylinder(0.038, 0.037, (0, 0, 0.293), brass, 0.009, obj, n=36)
    ball(0, 0, 0.373, 0.084, m, obj)
    return obj


def pencil(x, y, z, rot, scale=0.96):
    obj = pivot("Survey pencil", x, y, z, rot)
    obj.scale = (scale,) * 3
    axis = (-pi / 2, 0, 0)
    cylinder(0.1, 3.24, (0, 2.09, 0), garnet, 0.01, obj, 6, axis)
    cone(0.017, 0.102, 0.408, (0, 0.272, 0), bone, 0.003, obj, n=12, axis=axis)
    cone(0.003, 0.021, 0.093, (0, 0.046, 0), lead, 0.001, obj, n=16, axis=axis)
    cylinder(0.104, 0.25, (0, 3.7, 0), brass, 0.012, obj, n=32, axis=axis)
    for y0 in [3.624, 3.682, 3.741, 3.798]:
        cylinder(0.108, 0.018, (0, y0, 0), polish, 0.004, obj, n=32, axis=axis)
    cylinder(0.096, 0.21, (0, 3.922, 0), garnet, 0.028, obj, n=32, axis=axis)
    for yy in [0.52, 0.55, 3.482, 3.512]:
        cylinder(0.101, 0.015, (0, yy, 0), polish, 0.002, obj, n=6, axis=axis)
    return obj


def lamp(name, xyz, aim, col, energy, w, h):
    d = bpy.data.lights.new(name, "AREA")
    d.energy = energy
    d.shape = "RECTANGLE"
    d.size = w
    d.size_y = h
    d.color = col
    ob = bpy.data.objects.new(name, d)
    scene.collection.objects.link(ob)
    ob.location = xyz
    ob.rotation_euler = (Vector(aim) - Vector(xyz)).to_track_quat("-Z", "Y").to_euler()
    return ob


def setup():
    global cam
    cam = bpy.data.cameras.new("Survey lens")
    scene.camera = bpy.data.objects.new("Camera", cam)
    scene.collection.objects.link(scene.camera)
    cam.sensor_width = 36
    cam.clip_start = 0.02
    cam.clip_end = 200
    cam.dof.use_dof = True
    cam.dof.aperture_blades = 9
    cam.dof.aperture_rotation = 0.18


def look(eye, at, focus, lens, aperture, roll=0):
    c = scene.camera
    c.location = eye
    c.rotation_euler = (Vector(at) - Vector(eye)).to_track_quat("-Z", "Y").to_euler()
    c.rotation_euler.rotate_axis("Z", radians(roll))
    cam.lens = lens
    cam.dof.focus_distance = (Vector(eye) - Vector(focus)).length
    cam.dof.aperture_fstop = aperture


def smooth(x):
    x = min(max(0, x), 1)
    return x * x * (3 - 2 * x)


def blend(a, b, u):
    return a * (1 - u) + b * u


def lerp(a, b, u):
    return Vector(a).lerp(Vector(b), u)


def desk():
    for j in range(-3, 4):
        box(0, 2.02 * j, -0.11, 25, 2.014, 0.21, wal, 0.02, rot=0.0)


def lighting(point, contrast=1.0):
    x, y, z = point
    lamp(
        "Warm clerestory",
        (x - 5, y + 3.1, 8),
        (x, y, 0),
        (1, 0.77, 0.52),
        1170 * contrast,
        2.8,
        1.75,
    )
    lamp("Cold skylight", (x + 3.2, y - 1.4, 6), (x, y, 0), (0.6, 0.82, 1), 165, 1.8, 4)
    lamp(
        "Amber stripe",
        (x + 3, y + 4, 1.26),
        (x, y, 0.2),
        (1, 0.63, 0.3),
        190,
        2.32,
        0.54,
    )
    lamp("Glint", (x - 2.2, y - 4, 2.1), (x, y, 0.24), (1, 0.84, 0.64), 100, 2.8, 0.5)


def opening():
    desk()
    lighting((-2, 0.75, 0.15), 1.05)
    propsheet(12, 12 * 941 / 1672, mapM, 0, 0, 0.041, 0, 0.007, True)
    compassBody, needle = compass(-4.15, 0.152, 0.094, -23)
    pencil(-3.23, -1.36, 0.188, 112)
    pencil(-3.09, -1.58, 0.2, 109)
    pins = [
        (-1.03, 1.78, garnet),
        (0.93, 0.85, jade),
        (-0.83, -0.47, polish),
        (2.55, -0.45, garnet),
        (3.05, 2.09, polish),
    ]
    for idx, (x, y, m) in enumerate(pins):
        pin(x, y, 65 * idx - 25, m)
    for i, (a, b) in enumerate(zip(pins, pins[1:])):
        x, y = a[:2]
        u, v = b[:2]
        thread(
            [(x, y, 0.289), (0.5 * (x + u), 0.5 * (y + v), 0.207), (u, v, 0.296)],
            0.014,
            redSilk,
        )
    thread(
        [
            (-3.45, 1.82, 0.16),
            (-4.04, 2.32, 0.111),
            (-5.5, 1.68, 0.10),
            (-5.84, 2.17, 0.116),
            (-6.6, 3, 0.05),
        ],
        0.033,
        leather,
    )

    def animate(t):
        # Swing the needle with the damped response of a liquid compass.
        needle.rotation_euler.z = radians(
            15
            + 93 * exp(-2.0 * t) * cos(t * 9.1)
            + 5 * sin(2.7 * t)
            - 49 * smooth((t - 1.1) / 0.52)
            + 18 * exp(-max(0, t - 1.63) * 3) * sin(max(0, t - 1.63) * 12)
        )
        a = smooth((t + 0.68) / 5.5)
        b = smooth((t - 2.34) / 3.88)
        c = smooth((t - 4.89) / 1.26)
        eye = lerp((-5.34, -2.45, 3.54), (-3.06, -3.05, 6.76), a)
        eye = lerp(eye, (-1.4, 0.35, 4.06), b)
        eye = lerp(eye, (-1.015, 1.05, 2.35), c)
        at = lerp((-4.22, 0.12, 0.26), (-3.63, 0.39, 0.24), a)
        at = lerp(at, (-1.31, 1.57, 0.12), b)
        at = lerp(at, (-1.17, 1.965, 0.185), c)
        focus = lerp((-4.15, 0.152, 0.38), (-1.03, 1.78, 0.32), smooth((t - 1.9) / 2.6))
        look(eye, at, focus, 53 + 4 * c, 1.65 + 1.1 * a, 6 - 11 * b + 3 * c)

    return animate


def closing():
    desk()
    lighting((0, 0.1, 0.12), 0.9)
    propsheet(11.7, 6.58, mapM, -3.25, 0.75, 0.063, 13, 0.019, True)
    box(-0.25, 0.089, 0.19, 9.5, 5.86, 0.245, leather2, 0.095, rot=radians(-7.5))
    book = pivot("Atlas binding", -0.25, 0.089, 0.30, -7.5)
    for i in range(4):
        box(
            0,
            0,
            0.02 + 0.042 * i,
            9.19,
            5.61,
            0.058,
            bone,
            0.022,
            book,
            rot=0.0022 * cos(i * 2.2),
        )
    box(0, 0, 0.197, 9.57, 5.87, 0.112, leather2, 0.066, book)
    box(-4.665, 0, -0.012, 0.42, 5.91, 0.47, leather2, 0.147, book)
    for i in [-1, 1]:
        for j in [1, 2, 3]:
            box(
                -4.67,
                i * (1.7 + j * 0.23),
                -0.02,
                0.438,
                0.083,
                0.508,
                polish if j == 2 else leather,
                0.04,
                book,
            )
    thread(
        [
            (-4.28, -2.72, 0.26),
            (4.52, -2.72, 0.26),
            (4.52, 2.72, 0.26),
            (-4.28, 2.72, 0.26),
            (-4.28, -2.72, 0.26),
        ],
        0.0105,
        brass,
        book,
        "POLY",
    )
    pencil(-1.7, -2.86, 0.681, 84)
    pencil(1.4, -2.735, 0.68, -96, 1.19)
    compass(-5.8, 1.85, 0.126, 35)
    # A two-sided, edge-bound piece of letterpress board.
    card = pivot("Card", 0.04, -0.01, 0.60, -4)
    propsheet(8, 4.5, cardM, 0, 0, 0.012, 0, 0.0001, False, card)
    box(0, 0, 0, 7.997, 4.497, 0.023, bone, 0.009, card)
    art = propsheet(8, 4.5, nightM, 0, 0, -0.013, 0, 0.0001, False, card)
    art.rotation_euler.y = pi
    # Small postmark appears at impact. This reproduces a heavy clerk's stamp.
    impression = mat("Oxide ink", "9d3023", 0.04, 0.8)
    seal = pivot("Arcade postmark", 3.17, 1.52, 0.018, 14, card)
    for radius, thickness in [(0.609, 0.018), (0.556, 0.0065), (0.475, 0.009)]:
        ring(0, 0, 0.002, radius, thickness, impression, seal, n=96, n2=5)
    for i in range(32):
        a = tau * i / 32
        box(
            0.517 * cos(a),
            0.517 * sin(a),
            0.0005,
            0.019,
            0.041,
            0.001,
            impression,
            0,
            seal,
            rot=a,
        )
    for j in range(3):
        pts = [
            (
                -0.38 - 0.082 * k,
                0.133 * (j - 1) + 0.043 * sin(k * 0.71 + j * 0.14),
                0.002,
            )
            for k in range(21)
        ]
        thread(pts, 0.011, impression, seal)
    stamp = pivot("Postmark tool", 3.17, 1.52, 0, 14, card)
    cylinder(0.642, 0.078, (0, 0, 0.042), garnet, 0.023, stamp)
    cylinder(0.732, 0.22, (0, 0, 0.18), wal, 0.04, stamp)
    ring(0, 0, 0.222, 0.724, 0.026, polish, stamp)
    cylinder(0.583, 0.122, (0, 0, 0.33), wal, 0.026, stamp)
    ring(0, 0, 0.381, 0.503, 0.032, brass, stamp)
    cone(0.444, 0.209, 0.32, (0, 0, 0.528), wal, 0.046, stamp, n=80)
    ring(0, 0, 0.668, 0.213, 0.025, brass, stamp)
    cone(0.206, 0.38, 0.70, (0, 0, 0.97), wal, 0.06, stamp)
    ball(0, 0, 1.42, 0.491, wal, stamp, sc=(1, 1, 0.8))
    ring(0, 0, 1.313, 0.468, 0.021, polish, stamp)
    cylinder(0.225, 0.052, (0, 0, 1.779), brass, 0.02, stamp, n=60)
    ring(0, 0, 1.801, 0.145, 0.011, polish, stamp)

    # Move from an oblique view of the paper to a square-on view of the cover.
    # Art faces the lens at full bleed. A 50 mm lens at this distance sees 8 units.
    def animate(t):
        a = smooth((t + 0.66) / 5.08)
        turn = smooth((t - 4.63) / 1.74)
        lift = smooth((t - 4.42) / 0.932)
        lift2 = smooth((t - 5.43) / 1.12)
        card.location = (
            0.04 * (1 - turn),
            -0.01 * (1 - turn),
            0.60 + 4.48 * lift - 1.44 * lift2,
        )
        card.rotation_euler.z = radians(-4 + 4 * turn + 3.2 * sin(turn * pi))
        card.rotation_euler.y = -pi * turn
        card.rotation_euler.x = radians(-5.3 * sin(turn * pi))
        # The ink stays flat on its paper. Hide geometry when it would be occluded.
        stamp.scale = (1, 1, 1) if (t > 3.96 and t < 4.61) else (0, 0, 0)
        if t < 4.25:
            travel = max(0, 4.25 - t)
            stamp.location = (
                3.17 + 0.84 * (travel / 0.22) ** 2,
                1.52 + 0.75 * (travel / 0.22) ** 2,
                0.009 + 7 * (travel / 0.22) ** 1.8,
            )
        else:
            travel = max(0, t - 4.32)
            stamp.location = (
                3.17 + 0.9 * (travel / 0.24) ** 2,
                1.52 + 0.965 * (travel / 0.24) ** 2,
                0.009 + 7 * (travel / 0.24) ** 1.4,
            )
        seal.scale = (1, 1, 0.1) if t >= 4.25 else (0, 0, 0)
        focus = lerp((-2.38, -0.04, 0.62), (0.45, 0.04, 0.62), a)
        eye = lerp((-1.72, -3.52, 6.86), (0.64, -1.9, 11.61), a)
        b = smooth((t - 4.24) / 1.35)
        c = smooth((t - 5.39) / 1.2)
        target = lerp(focus, (0, 0, 3.64), b)
        eye = lerp(eye, (0, -0.06, 18.18), b)
        eye = lerp(eye, (0, 0, 3.64 + (8.0 * 50 / 36) - 0.009), c)
        look(eye, target, target, 50, 2.25 + 3 * b, 2 * (1 - b))

    return animate


def arrange_shaders():
    # Keep the procedural shader graphs readable in the Shader Editor.
    for material in bpy.data.materials:
        if not material.use_nodes:
            continue
        tree = material.node_tree
        placed = {}
        rows = {}

        def place(node, column):
            if node in placed:
                return
            placed[node] = column
            row = rows.get(column, 0)
            node.location = (390 - 340 * column, 180 - 550 * row)
            rows[column] = row + 1
            for socket in node.inputs:
                for link in socket.links:
                    place(link.from_node, column + 1)

        for node in tree.nodes:
            if node.type == "OUTPUT_MATERIAL":
                place(node, 0)


def bake():
    # Retain the original rig hierarchy. Only moving parts receive animation.
    setup()
    scene.name = "Eight Ways Home • " + shot.title()
    scene.frame_start = 0
    scene.render.filepath = "//frames/" + shot + "-"
    if shot == "opening":
        animate = opening()
        scene.frame_end = 179
        channels = {"Needle": ("rotation_euler",)}
        markers = [
            (0, "North"),
            (49, "Needle settles"),
            (105, "Follow the thread"),
            (162, "Route one"),
        ]
    else:
        animate = closing()
        scene.frame_end = 201
        channels = {
            "Card": ("location", "rotation_euler"),
            "Postmark tool": ("location", "scale"),
            "Arcade postmark": ("scale",),
        }
        markers = [
            (0, "Invitation"),
            (119, "Stamp arrives"),
            (128, "Ink lands"),
            (139, "Card turns"),
            (191, "Night edition"),
        ]
    channels["Camera"] = ("location", "rotation_euler")
    for frame, label in markers:
        scene.timeline_markers.new(label, frame=frame)
    for frame in range(scene.frame_end + 1):
        animate(frame / scene.render.fps)
        for name, paths in channels.items():
            obj = scene.objects[name]
            for path in paths:
                obj.keyframe_insert(data_path=path, frame=frame, group=name)
        for path in ("lens", "dof.focus_distance", "dof.aperture_fstop"):
            cam.keyframe_insert(data_path=path, frame=frame, group="Optics")
    scene.frame_set(0)
    arrange_shaders()
    # Opening the file should reveal the same framing as the rendered film.
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == "VIEW_3D":
                space = area.spaces.active
                space.region_3d.view_perspective = "CAMERA"
                space.overlay.show_overlays = False
                space.shading.color_type = "MATERIAL"
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = None
    bpy.ops.file.pack_all()
    for im in bpy.data.images:
        if im.source == "FILE" and im.filepath:
            if not im.packed_file:
                raise RuntimeError(f"Missing texture {im.name}")
            im.filepath_raw = "//art/" + Path(im.filepath).name
    bpy.ops.wm.save_as_mainfile(
        filepath=str(destination), compress=True, relative_remap=False
    )
    print(
        f"Packed {shot} with {len(scene.objects)} objects and {scene.frame_end + 1} frames in {destination.name}"
    )


bake()
