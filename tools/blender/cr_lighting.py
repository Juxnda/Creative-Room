
import bpy, math
from mathutils import Vector

def hexc(h):
    h = h.lstrip('#'); c = [int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(((x+0.055)/1.055)**2.4 if x>0.04045 else x/12.92 for x in c)

HALF, FLOOR = 2.5, 0.025

def coll(name):
    c = bpy.data.collections.get(name)
    if not c:
        c = bpy.data.collections.new(name); bpy.data.collections["Lighting"].children.link(c)
    return c

def light(coll_name, name, kind, loc, energy, color, size=0.1, rot=None, spot=None, size_y=None, radius=None):
    o = bpy.data.objects.get(name)
    if o: bpy.data.objects.remove(o, do_unlink=True)
    d = bpy.data.lights.get(name)
    if d: bpy.data.lights.remove(d)
    d = bpy.data.lights.new(name, kind); d.energy = energy; d.color = color
    if kind == 'AREA':
        d.size = size
        if size_y: d.shape = 'RECTANGLE'; d.size_y = size_y
    if kind in ('POINT', 'SPOT'): d.shadow_soft_size = radius if radius is not None else size
    if kind == 'SPOT' and spot: d.spot_size = math.radians(spot[0]); d.spot_blend = spot[1]
    if kind == 'SUN': d.angle = math.radians(size)
    o = bpy.data.objects.new(name, d); coll(coll_name).objects.link(o); o.location = loc
    if rot: o.rotation_euler = rot
    return o

def aim(o, target):
    o.rotation_euler = (Vector(target) - o.location).to_track_quat('-Z', 'Y').to_euler()

EMISSIVE = {  # material: (noche, día)
    "Lamp_Shade_Glow": (6.0, 0.4),
    "Glass_Warm_Glow": (5.0, 0.3),
    "Bulb_Glow": (10.0, 0.5),
    "LED_Warm": (8.0, 0.0),
    "Outside_View": (0.9, 2.5),
}
OUTSIDE = {"night": "2c3d7a", "day": "9fd3a8"}

def set_mode(mode):
    night = mode == "night"
    for c, on in (("Lights_Night", night), ("Lights_Day", not night)):
        col = bpy.data.collections.get(c)
        if col:
            col.hide_render = not on; col.hide_viewport = not on
    for n in ("Key_Area", "Fill_Purple", "Window_Light"):
        o = bpy.data.objects.get(n)
        if o: o.hide_render = True; o.hide_viewport = True
    for m, (vn, vd) in EMISSIVE.items():
        mt = bpy.data.materials.get(m)
        if mt:
            b = mt.node_tree.nodes.get("Principled BSDF")
            if b: b.inputs["Emission Strength"].default_value = vn if night else vd
    out = bpy.data.materials.get("Outside_View")
    if out:
        b = out.node_tree.nodes["Principled BSDF"]
        b.inputs["Emission Color"].default_value = (*hexc(OUTSIDE[mode]), 1)
        b.inputs["Base Color"].default_value = (*hexc(OUTSIDE[mode]), 1)
    scr = bpy.data.materials.get("Screen_Wallpaper")
    if scr:
        for n in scr.node_tree.nodes:
            if n.type == 'EMISSION': n.inputs["Strength"].default_value = 2.4 if night else 1.2
    w = bpy.context.scene.world.node_tree.nodes["Background"]
    w.inputs[0].default_value = (*hexc("2b2458" if night else "c9c4ef"), 1)
    w.inputs[1].default_value = 0.45 if night else 1.0
