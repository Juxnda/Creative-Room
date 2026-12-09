
import bpy, os, time, json
RAW = r"C:\\Users\\jalzate\\Documents\\Creative-Room\\blender\\bake_raw"
os.makedirs(RAW, exist_ok=True)
EXP = bpy.data.collections["EXPORT"]
SHELL_KEEP = {"room_shell__bake", "obj_ventana__bake"}

def area(ob):
    s = ob.matrix_world.to_scale()
    return sum(p.area for p in ob.data.polygons) * abs(s.x * s.y)

def size_for(ob):
    if ob.name in ("room_shell__bake", "obj_cama__bake"): return 2048
    a = area(ob)
    if a > 1.2: return 1024
    if a > 0.2: return 512
    return 256

def has_emission(ob):
    for m in ob.data.materials:
        if not m or not m.use_nodes: continue
        for n in m.node_tree.nodes:
            if n.type == 'EMISSION': return True
            if n.type == 'BSDF_PRINCIPLED' and n.inputs["Emission Strength"].default_value > 0 and any(c > 0 for c in n.inputs["Emission Color"].default_value[:3]): return True
    return False

def target(ob, img):
    for m in ob.data.materials:
        if not m or not m.use_nodes: continue
        nt = m.node_tree; n = nt.nodes.get("BAKE_TARGET")
        if not n:
            n = nt.nodes.new("ShaderNodeTexImage"); n.name = "BAKE_TARGET"; n.location = (-700, -400)
        n.image = img; nt.nodes.active = n

def run(ob, kind, mode=None):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.use_denoising = False
    sc.cycles.max_bounces = 6; sc.cycles.diffuse_bounces = 4
    b = sc.render.bake
    full = size_for(ob)
    unit = ob.name.replace("__bake", "")
    if kind == "albedo":
        size, samples, btype = full, 1, 'DIFFUSE'; b.use_pass_direct = False; b.use_pass_indirect = False; b.use_pass_color = True
        name = unit + "_albedo"
    elif kind == "emit":
        size, samples, btype = full, 1, 'EMIT'; name = unit + "_emit_" + mode
    else:
        size, samples, btype = max(128, full // 2), 64, 'DIFFUSE'; b.use_pass_direct = True; b.use_pass_indirect = True; b.use_pass_color = False
        name = unit + "_light_" + mode
    sc.cycles.samples = samples
    img = bpy.data.images.get(name)
    if img: bpy.data.images.remove(img)
    img = bpy.data.images.new(name, size, size, alpha=False, float_buffer=True)
    target(ob, img)
    # visibilidad: el cascarón se hornea sin muebles (para el modo editor)
    shell = ob.name == "room_shell__bake"
    for o in EXP.objects:
        o.hide_render = shell and kind == "light" and o.name not in SHELL_KEEP
    for o in bpy.context.view_layer.objects: o.select_set(False)
    ob.hide_render = False; ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.bake(type=btype, margin=4 if kind == "light" else 6, use_clear=True)
    for o in EXP.objects: o.hide_render = False
    sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '16'; sc.render.image_settings.exr_codec = 'ZIP'
    path = os.path.join(RAW, name + ".exr")
    img.filepath_raw = path; img.file_format = 'OPEN_EXR'; img.save()
    bpy.data.images.remove(img)
    return name

def queue_init():
    objs = sorted([o.name for o in EXP.objects], key=lambda n: n)
    q = []
    for n in objs: q.append([n, "albedo", None])
    for mode in ("night", "day"):
        for n in objs:
            q.append([n, "light", mode])
            if has_emission(bpy.data.objects[n]): q.append([n, "emit", mode])
    t = bpy.data.texts.get("cr_bake_queue") or bpy.data.texts.new("cr_bake_queue")
    t.clear(); t.write(json.dumps(q))
    return len(q)

def queue_step(budget=140):
    t = bpy.data.texts["cr_bake_queue"]; q = json.loads(t.as_string())
    ns = {}; exec(bpy.data.texts["cr_lighting.py"].as_string(), ns)
    t0 = time.time(); done = []; cur_mode = None
    while q and time.time() - t0 < budget:
        n, kind, mode = q[0]
        if mode and mode != cur_mode:
            ns["set_mode"](mode); cur_mode = mode
        done.append(run(bpy.data.objects[n], kind, mode))
        q.pop(0)
        t.clear(); t.write(json.dumps(q))
    return done, len(q)
