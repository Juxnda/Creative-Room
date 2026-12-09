
import bpy, bmesh, math, random
from mathutils import Vector, Matrix, Euler

def hexc(h):
    h = h.lstrip('#'); c = [int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(((x+0.055)/1.055)**2.4 if x>0.04045 else x/12.92 for x in c)

def mat(name, color, rough=0.6, metal=0.0, emit=None, es=0.0, trans=0.0, sheen=0.0):
    m = bpy.data.materials.get(name)
    if m is None:
        m = bpy.data.materials.new(name)
    m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1); b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit: b.inputs["Emission Color"].default_value = (*emit,1); b.inputs["Emission Strength"].default_value = es
    if trans: b.inputs["Transmission Weight"].default_value = trans
    if sheen: b.inputs["Sheen Weight"].default_value = sheen
    return m

def col(name):
    return bpy.data.collections[name]

def _finish(ob, material, collection, bevel, segs, subsurf, smooth):
    collection.objects.link(ob)
    if material:
        ob.data.materials.append(material)
    if bevel > 0:
        md = ob.modifiers.new("Bevel", 'BEVEL'); md.width = bevel; md.segments = segs; md.limit_method = 'ANGLE'
    if subsurf:
        md = ob.modifiers.new("Subsurf", 'SUBSURF'); md.levels = subsurf; md.render_levels = subsurf
    if smooth or subsurf:
        for p in ob.data.polygons: p.use_smooth = True
    return ob

def box(name, size, loc, material=None, collection="Furniture", bevel=0.0, segs=3, rot=(0,0,0), subsurf=0, smooth=False, parent=None):
    me = bpy.data.meshes.new(name); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); ob.location = loc; ob.rotation_euler = rot
    _finish(ob, material, col(collection), bevel, segs, subsurf, smooth)
    if parent: set_parent(ob, parent)
    return ob

def cyl(name, r, depth, loc, material=None, collection="Furniture", verts=32, rot=(0,0,0), bevel=0.0, segs=2, parent=None, r2=None):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=verts, radius1=r, radius2=(r if r2 is None else r2), depth=depth)
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); ob.location = loc; ob.rotation_euler = rot
    _finish(ob, material, col(collection), bevel, segs, 0, True)
    for p in ob.data.polygons:
        if abs(p.normal.z) > 0.9: p.use_smooth = False
    if parent: set_parent(ob, parent)
    return ob

def sphere(name, r, loc, material=None, collection="Furniture", scale=(1,1,1), segs=24, parent=None):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=segs//2, radius=r)
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); ob.location = loc; ob.scale = scale
    _finish(ob, material, col(collection), 0, 0, 0, True)
    if parent: set_parent(ob, parent)
    return ob

def profile_extrude(name, pts, length, loc, material=None, collection="Furniture", subsurf=0, axis='Y', parent=None, bevel=0.0):
    """pts: lista (u, z) de un perfil cerrado; se extruye a lo largo de axis."""
    bm = bmesh.new()
    a = [bm.verts.new((u, -length/2, z)) for u, z in pts]
    b = [bm.verts.new((u, length/2, z)) for u, z in pts]
    n = len(pts)
    for i in range(n):
        j = (i+1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(list(reversed(a))); bm.faces.new(b)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); ob.location = loc
    if axis == 'X': ob.rotation_euler = (0, 0, math.radians(90))
    _finish(ob, material, col(collection), bevel, 2, subsurf, True)
    if parent: set_parent(ob, parent)
    return ob

def empty(name, loc, collection="Furniture"):
    e = bpy.data.objects.new(name, None); e.location = loc; e.empty_display_size = 0.2
    col(collection).objects.link(e); return e

def set_parent(ob, parent):
    bpy.context.view_layer.update()
    mw = ob.matrix_world.copy()
    ob.parent = parent
    ob.matrix_parent_inverse = parent.matrix_world.inverted()

def remove_tree(name):
    o = bpy.data.objects.get(name)
    if not o: return
    for c in list(o.children_recursive): bpy.data.objects.remove(c, do_unlink=True)
    bpy.data.objects.remove(o, do_unlink=True)

def render(name):
    sc = bpy.context.scene
    sc.render.filepath = r"C:\\Users\\jalzate\\Documents\\Creative-Room\\blender\\renders\\" + name + ".png"
    bpy.ops.wm.save_mainfile()
    bpy.ops.render.render(write_still=True)

ROOM, H, HALF, FLOOR = 5.0, 2.7, 2.5, 0.025
