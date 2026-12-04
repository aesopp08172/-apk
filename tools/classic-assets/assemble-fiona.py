"""Assemble a portable SourceIO Fiona rig, fitted equipment and front portrait.

Run with Blender 4.3 and Pillow available in Blender's Python environment::

    blender -b -t 4 --python-exit-code 1 --python tools/classic-assets/assemble-fiona.py -- SOURCES DEST

SOURCES must contain these previously imported Blender scenes with packed textures:

* fiona-dyed.blend or fiona-portable.blend: the helmetless Shining Will character
  and its original ValveBiped rig, with one active hair mesh. Prefer the dyed
  version if both are present.
* shield_eagleheart.blend and longsword_saver.blend: one SourceIO equipment mesh
  named with the .smd suffix in each scene.

Optional companion textures shield_eagleheart-dye.png and longsword_saver-dye.png
replace the equipment base colors. DEST receives Fiona-Shining-Will.glb with
skinning and embedded textures, and Fiona-Shining-Will.png.
"""
import argparse
import math
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector, Quaternion, Euler

parser = argparse.ArgumentParser(description="Assemble the equipped Fiona GLB and portrait.")
parser.add_argument("sources", type=Path, help="Directory containing the portable Blender inputs")
parser.add_argument("destination", type=Path, help="Output directory for the GLB and PNG")
args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
source = args.sources.resolve()
out = args.destination.resolve()
body = source / "fiona-dyed.blend"
if not body.is_file():
    body = source / "fiona-portable.blend"
for item in [body, source / "longsword_saver.blend", source / "shield_eagleheart.blend"]:
    if not item.is_file():
        parser.error(f"Missing required Blender scene: {item}")
out.mkdir(exist_ok=True, parents=True)

bpy.ops.wm.open_mainfile(filepath=str(body))
scene = bpy.context.scene
rig = next(o for o in scene.objects if o.type == "ARMATURE")
bones = rig.pose.bones
for obj in list(scene.objects):
    if obj.type not in ("MESH","ARMATURE"):
        bpy.data.objects.remove(obj,do_unlink=True)
for b in bones:
    b.matrix_basis = Matrix.Identity(4)
rig.animation_data_clear()
update = bpy.context.view_layer.update
update()

def bone(name):
    return bones["ValveBiped.Bip01_"+name]

def turn(name, rotation):
    joint = bone(name)
    mat = joint.matrix.copy()
    joint.matrix = Matrix.Translation(mat.translation) @ rotation.to_matrix().to_4x4() @ Matrix.Translation(-mat.translation) @ mat
    update()

def aim(name, child, direction):
    old = (bone(child).head-bone(name).head).normalized()
    new = Vector(direction).normalized()
    turn(name,old.rotation_difference(new))

turn("Head1",Euler((math.radians(2), math.radians(7),math.radians(1))).to_quaternion())
# The source ValveBiped bones' tail axes do not point at the child. Aim
# each limb using the actual child joint location, parent before child.
aim("R_UpperArm","R_Forearm",(-.16,-.016,-.135))
aim("R_Forearm","R_Hand",(.095,-.135,-.075))
aim("R_Hand","R_Finger2",(.026,-.038,-.068))
aim("L_UpperArm","L_Forearm",(.123,.022,-.157))
aim("L_Forearm","L_Hand",(.022,-.19,.012))
aim("L_Hand","L_Finger2",(-.022,-.035,-.062))
for side, sign in (("R",1),("L",-1)):
    for digit in range(1,5):
        root=side+"_Finger"+str(digit)
        aim(root,root+"1",(.035*sign,-.021,-.037))
        aim(root+"1",root+"2",(.027*sign,.025,-.018))
        turn(root+"2",Quaternion((0,1,0),-.54*sign))

def place(stem, arm, pivot, rotation, offset):
    with bpy.data.libraries.load(str(source/(stem+".blend")),link=False) as (src,dst):
        dst.objects=[n for n in src.objects if n.endswith(".smd")]
    prop=dst.objects[0]
    if prop.name not in scene.objects: scene.collection.objects.link(prop)
    for mod in list(prop.modifiers):prop.modifiers.remove(mod)
    prop.animation_data_clear()
    prop.parent=None
    hand=bone(arm+"_Hand")
    middle=bone(arm+"_Finger2")
    grip=middle.head + Vector(offset)
    world=Matrix.Translation(grip) @ rotation.to_matrix().to_4x4() @ Matrix.Translation(-Vector(pivot))
    prop.parent=rig
    prop.parent_type="BONE"
    prop.parent_bone=hand.name
    update()
    prop.matrix_world=world
    update()
    prop.name="Savior Longsword" if arm=="R" else "Eagle Heart Shield"
    mat=prop.data.materials[0]
    bsdf=next(n for n in mat.node_tree.nodes if n.type=="BSDF_PRINCIPLED")
    bsdf.inputs["Metallic"].default_value=.32 if arm=="R" else .22
    bsdf.inputs["Roughness"].default_value=.39
    bsdf.inputs["Alpha"].default_value=1
    for link in list(bsdf.inputs["Alpha"].links):
        mat.node_tree.links.remove(link)
    dye=source/(stem+"-dye.png")
    if dye.is_file():
        imnode=bsdf.inputs["Base Color"].links[0].from_node
        imnode.image=bpy.data.images.load(str(dye),check_existing=True)
        imnode.image.pack()
        if arm=="R":
            # Alpha-tested perforations are present on the Source Sword Saver basket.
            mask=mat.node_tree.nodes.new("ShaderNodeMath")
            mask.operation="GREATER_THAN"
            mask.inputs[1].default_value=.5
            mat.node_tree.links.new(imnode.outputs["Alpha"],mask.inputs[0])
            mat.node_tree.links.new(mask.outputs[0],bsdf.inputs["Alpha"])
    return prop

# Source sword attachment point and face tangent are measured in its MDL's
# native space. Carry the blade vertically, with the knuckle bow facing out.
place("longsword_saver","R",(-.341,.125,.714),
      Euler((math.radians(88),0,math.radians(-43))),
      (.008,-.024,-.008))
# Forward on the shield is -Y. The thumb and fingers wrap behind its board.
place("shield_eagleheart","L",(-.025,.001,-.012),
      Euler((math.radians(-7),math.radians(-16),math.radians(48))),
      (.008,-.022,-.008))
# The original VMTs use binary alpha-test on these pieces. Express it in
# exportable nodes, preserving flat geometry draw order in mobile glTF viewers.
cutout = {"fiona_skin_body01", "pc_fiona_hair_shaggy_short", "pc_fiona_inner_glasgavelen",
          "pc_fiona_inner_glasgavelen_trans", *["pc_female_shiningwill_"+part
          for part in ("foot1","hand1","hand2","lower2","upper2")]}
for material in bpy.data.materials:
    if material.name not in cutout or not material.use_nodes:
        continue
    shader=next((n for n in material.node_tree.nodes if n.type=="BSDF_PRINCIPLED"),None)
    if not shader or not shader.inputs["Alpha"].is_linked:
        continue
    alpha_link=shader.inputs["Alpha"].links[0].from_socket
    mask=material.node_tree.nodes.new("ShaderNodeMath")
    mask.operation="GREATER_THAN"
    mask.inputs[1].default_value=.35
    material.node_tree.links.new(alpha_link,mask.inputs[0])
    material.node_tree.links.new(mask.outputs[0],shader.inputs["Alpha"])

bpy.ops.object.select_all(action="DESELECT")
for o in scene.objects:
    if o.type in ("MESH","ARMATURE"):
        o.hide_set(False)
        o.hide_render=False
        o.select_set(True)
bpy.context.view_layer.objects.active=rig
targets = [o for o in scene.objects if o.type=="MESH"]
assert len(targets)>=7
bpy.ops.export_scene.gltf(filepath=str(out/'Fiona-Shining-Will.glb'),export_format="GLB",
    use_selection=True,export_skins=True,export_animations=False,export_morph=False,
    export_rest_position_armature=False,export_current_frame=True,
    export_yup=True,export_texture_dir="",export_cameras=False,export_lights=False)

# The neutral product shot is rendered from the same rigged scene.
scene.world=bpy.data.worlds.new("Soft gray background")
scene.world.use_nodes=True
bg=scene.world.node_tree.nodes.get("Background")
bg.inputs[0].default_value=(.89,.89,.89,1)
bg.inputs[1].default_value=.65
for direction,power,size in [((-2,-2.8,3.1),180,2.6),((2.1,-2.0,1.0),90,2.8),((1.4,1.1,2),160,1.4)]:
    l=bpy.data.lights.new("Softbox","AREA"); l.energy=power;l.shape="DISK";l.size=size
    o=bpy.data.objects.new("Softbox",l);scene.collection.objects.link(o);o.location=Vector(direction)
    o.rotation_euler=(Vector((0,0,.94))-o.location).to_track_quat("-Z","Y").to_euler()
cam=bpy.data.cameras.new("Portrait");cam.type="ORTHO";cam.ortho_scale=1.18
camera=bpy.data.objects.new("Portrait",cam);scene.collection.objects.link(camera)
camera.location=(.027,-4.4,.88)
camera.rotation_euler=(Vector((.027,0,.845))-camera.location).to_track_quat("-Z","Y").to_euler()
scene.camera=camera
scene.render.engine="CYCLES";scene.cycles.samples=54;scene.cycles.use_denoising=False
scene.view_settings.view_transform="AgX"
scene.render.resolution_x=584;scene.render.resolution_y=928;scene.render.resolution_percentage=100
scene.render.film_transparent=True
scene.render.image_settings.file_format="PNG"
scene.render.filepath=str(out/"Fiona-Shining-Will.png")
bpy.ops.render.render(write_still=True)
# Composite on neutral warm gray for the same clear silhouette on any viewer.
from PIL import Image
with Image.open(scene.render.filepath) as rendered:
    image = rendered.convert("RGBA")
background = Image.new("RGBA", image.size, (235,235,233,255))
background.alpha_composite(image)
background.convert("RGB").save(scene.render.filepath,optimize=True)
