"""Build the historic Chieftain's animated GLB with Blender and SourceIO."""
import argparse
from pathlib import Path
import sys

import bpy
from mathutils import Matrix

BODY = "models/monster/gnoll/gnoll_chieftain_giant.mdl"
HELMET = "models/monster/gnoll/gnoll_chieftain_helmet.mdl"
HAMMER = "models/weapon/_monster/hammer_gnoll.mdl"
CLIPS = {
    "gnoll_chieftain_common_motion": {"@idle": "idle", "@run": "chase", "@dying_from_front": "death"},
    "gnoll_chieftain_attack_motion": {"@gnoll_chieftain_hammer_vertical": "slam", "@gnoll_chieftain_hammer_horizontal": "sweep"},
}
HAND = "ValveBiped.Anim_Attachment_RH"
HEAD = "ValveBiped.Bip01_Head1"


def import_mesh(path, submodel):
    if not path.is_file():
        raise FileNotFoundError(path)
    before = set(bpy.data.objects)
    result = bpy.ops.sourceio.mdl(
        directory=str(path.parent), filepath=str(path), files=[{"name": path.name}],
        import_textures=True, import_physics=False,
    )
    objects = set(bpy.data.objects) - before
    mesh = next((o for o in objects if o.type == "MESH" and o.name == submodel), None)
    if result != {"FINISHED"} or mesh is None:
        raise RuntimeError(f"Missing {submodel} in {path}")
    return mesh


def bind_rigid(mesh, rig, bone_name):
    for modifier in list(mesh.modifiers):
        mesh.modifiers.remove(modifier)
    mesh.parent = rig
    mesh.matrix_parent_inverse = Matrix.Identity(4)
    mesh.matrix_basis = Matrix.Identity(4)
    mesh.vertex_groups.clear()
    group = mesh.vertex_groups.new(name=bone_name)
    group.add(list(range(len(mesh.data.vertices))), 1.0, "REPLACE")
    modifier = mesh.modifiers.new("Chieftain skeleton", "ARMATURE")
    modifier.object = rig


def import_clips(rig, folder):
    from SourceIO.blender_bindings.models.import_animations import import_animations_to_armature
    from SourceIO.library.models.mdl.load_animations import AnimationData
    from SourceIO.library.models.mdl.structs.local_animation import AnimDescFlags
    from SourceIO.library.models.mdl.v44 import MdlV44
    from SourceIO.library.utils import FileBuffer
    from SourceIO.library.utils.math_utilities import SOURCE1_HAMMER_UNIT_TO_METERS

    actions = {}
    for stem, names in CLIPS.items():
        buffer = FileBuffer(str(folder / f"{stem}.mdl"))
        model = MdlV44.from_buffer(buffer)
        # Corresponding rest-bone lengths in this skeleton and the giant
        # skeleton have a 1:2.5 ratio. Rotations are local to named bones.
        scale = SOURCE1_HAMMER_UNIT_TO_METERS * 2.5
        for desc in model.anim_descs:
            if desc.name not in names:
                continue
            samples = desc.read_animations(buffer, model.bones)
            frames = {name: data for name, data in samples.items() if name in rig.pose.bones}
            clip = AnimationData(names[desc.name], desc.fps, desc.frame_count, list(frames),
                                 frames, bool(desc.flags & AnimDescFlags.LOOPING), False)
            action, = import_animations_to_armature(rig, [clip], scale)
            for curve in action.fcurves:
                for key in curve.keyframe_points:
                    key.co.x = 1 + (key.co.x - 1) * 30 / desc.fps
                    key.interpolation = "LINEAR"
            actions[action.name] = action
    if len(actions) != sum(len(names) for names in CLIPS.values()):
        raise RuntimeError("A required Gnoll animation was not imported")
    bpy.context.scene.render.fps = 30
    rig.animation_data_create().action = actions["idle"]
    bpy.context.scene.frame_set(1)


def portable_materials(meshes):
    handled = set()
    for mesh in meshes:
        for slot in mesh.material_slots:
            material = slot.material
            if not material or material in handled:
                continue
            handled.add(material)
            name = material.name.split(".")[0]
            base = "mon_gnoll_chieftain_1" if name in {"mon_gnoll_chieftain_2", "mon_gnoll_chieftain_lod"} else name
            image = bpy.data.images.get(base)
            material.use_nodes = True
            nodes = material.node_tree.nodes
            link = material.node_tree.links.new
            nodes.clear()
            shader = nodes.new("ShaderNodeBsdfPrincipled")
            output = nodes.new("ShaderNodeOutputMaterial")
            link(shader.outputs["BSDF"], output.inputs["Surface"])
            shader.inputs["Metallic"].default_value = .4 if "metal" in name or "hammer" in name else 0
            shader.inputs["Roughness"].default_value = .68
            if image:
                texture = nodes.new("ShaderNodeTexImage")
                texture.image = image
                link(texture.outputs["Color"], shader.inputs["Base Color"])
                if "fur" in name or name == "mon_gnoll_chieftain_2":
                    link(texture.outputs["Alpha"], shader.inputs["Alpha"])
                    material.surface_render_method = "DITHERED"
                material.use_backface_culling = False
            else:
                print(f"Missing base colour map for {name}, using neutral metal")
                shader.inputs["Base Color"].default_value = (.235, .20, .165, 1)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-root", required=True, type=Path, help="Source game folder containing models/ and materials/")
    parser.add_argument("--sourceio", required=True, type=Path, help="SourceIO Python package directory (contains __init__.py)")
    parser.add_argument("--output", required=True, type=Path, help="Destination GLB file")
    options = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    root = options.source_root.resolve()
    output = options.output.resolve()
    if output.suffix.lower() != ".glb":
        parser.error("--output must end in .glb")
    # The SourceIO package uses absolute imports under the name SourceIO.
    sys.path.insert(0, str(options.sourceio.resolve().parent))
    from SourceIO.blender_bindings.bindings import register
    register()
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()
    body = import_mesh(root / BODY, "mon_gnoll_mon_gnoll_chieftain_broken.smd")
    rig = body.parent
    rig.name = "Gnoll Chieftain"
    helmet = import_mesh(root / HELMET, "default_mon_gnoll_chieftain_helmet.smd")
    # The worn, non-seasonal helmet submodel already uses the body rest space.
    bind_rigid(helmet, rig, HEAD)
    helmet.name = "Breakable chieftain helmet"
    hammer = import_mesh(root / HAMMER, "studio_hammer_gnoll.smd")
    hammer.data.transform(rig.data.bones[HAND].matrix_local @ hammer.parent.data.bones[HAND].matrix_local.inverted())
    bind_rigid(hammer, rig, HAND)
    hammer.name = "Chieftain hammer"
    # SourceIO also instantiates optional lifted/seasonal bodygroups and rigs.
    # Removing unused imports prevents the exporter from baking their animations.
    keep = {body, rig, helmet, hammer}
    for obj in list(bpy.context.scene.objects):
        if obj not in keep:
            bpy.data.objects.remove(obj, do_unlink=True)
    portable_materials([body, helmet, hammer])
    import_clips(rig, (root / BODY).parent / "_anim")
    bpy.ops.object.select_all(action="DESELECT")
    for obj in keep:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = rig
    output.parent.mkdir(parents=True, exist_ok=True)
    result = bpy.ops.export_scene.gltf(
        filepath=str(output), export_format="GLB", use_selection=True, export_animations=True,
        export_animation_mode="ACTIONS", export_anim_single_armature=True, export_frame_step=2,
        export_skins=True, export_extras=False, export_yup=True,
    )
    if result != {"FINISHED"}:
        raise RuntimeError("glTF export did not finish")


if __name__ == "__main__":
    main()
