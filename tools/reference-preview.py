"""Render the equipped Fiona GLB to docs/fiona-reference.jpg.

Run with blender -b -t 4 --python-exit-code 1 --python tools/reference-preview.py
after regenerating assets/models/fiona-reference.glb. All lighting and cameras are in
this script. The character, its pose and every material come from the GLB.
"""
import math
import tempfile
from pathlib import Path

import bpy
from mathutils import Vector
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
MODEL = ROOT / "assets/models/fiona-reference.glb"
OUTPUT = ROOT / "docs/fiona-reference.jpg"
HERO = (972, 1136)
FULL = (612, 1136)


def studio():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(MODEL))
    scene = bpy.context.scene
    points = [obj.matrix_world @ vertex.co for obj in scene.objects if obj.type == "MESH"
              for vertex in obj.data.vertices]
    if not points:
        raise ValueError(f"Could not read geometry from {MODEL}")
    floor = min(v.z for v in points)
    height = max(v.z for v in points) - floor
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 32
    scene.cycles.use_denoising = False
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"

    scene.world = bpy.data.worlds.new("Daylight fill")
    scene.world.use_nodes = True
    ambient = scene.world.node_tree.nodes["Background"]
    ambient.inputs["Color"].default_value = (.90, .93, 1, 1)
    ambient.inputs["Strength"].default_value = .30

    # Distances and area sizes stay proportional if the exported unit scale changes.
    subject = Vector((0, 0, floor + height * .68))
    for title, direction, power, size, color in [
        ("Front softbox", (-1.7, -2.0, 1.45), 78, 1.75, (1.0, .91, .80)),
        ("Shield fill", (1.35, -1.05, .55), 38, 1.65, (.81, .90, 1.0)),
        ("Hair light", (.60, 1.65, 1.8), 90, 1.45, (1.0, .97, .85)),
    ]:
        data = bpy.data.lights.new(title, "AREA")
        data.energy = power * height**2 * 1.6
        data.shape, data.size, data.color = "DISK", size * height, color
        light = bpy.data.objects.new(title, data)
        scene.collection.objects.link(light)
        light.location = subject + Vector(direction) * height
        light.rotation_euler = (subject-light.location).to_track_quat("-Z", "Y").to_euler()

    data = bpy.data.cameras.new("Portrait")
    data.type = "ORTHO"
    camera = bpy.data.objects.new("Portrait", data)
    scene.collection.objects.link(camera)
    scene.camera = camera
    return scene, camera, points, floor, height


def view(studio_data, size, azimuth, elevation, full_length, path):
    scene, camera, points, floor, height = studio_data
    az, el = map(math.radians, (azimuth, elevation))
    direction = Vector((math.sin(az)*math.cos(el), -math.cos(az)*math.cos(el), math.sin(el)))
    facing = (-direction).to_track_quat("-Z", "Y")
    # A portrait crop still includes all upper-body equipment laterally.
    visible = points if full_length else [p for p in points if p.z >= floor+height*.29]
    projected = [facing.inverted() @ p for p in visible]
    x0, x1 = min(p.x for p in projected), max(p.x for p in projected)
    y0, y1 = min(p.y for p in projected), max(p.y for p in projected)
    if full_length:
        span = max((y1-y0)/.88, (x1-x0)*size[1]/size[0]/.93)
        center_y = (y1+y0)*.5
    else:
        span = max((y1-y0)/.96, (x1-x0)*size[1]/size[0]/.96)
        center_y = y1 - span*.45
    camera.data.ortho_scale = span
    camera.rotation_euler = facing.to_euler()
    camera.location = facing @ Vector(((x0+x1)*.5, center_y, 0)) + direction*(height*4)
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.resolution_percentage = 100
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    with Image.open(path) as png:
        return png.convert("RGBA")


def paper(size, top, bottom):
    gradient = Image.new("RGB",(1,size[1]))
    for y in range(size[1]):
        t = y / (size[1]-1)
        gradient.putpixel((0,y),tuple(round(a+(b-a)*t) for a,b in zip(top,bottom)))
    return gradient.resize(size).convert("RGBA")


def ground(picture, model):
    alpha = model.getchannel("A")
    full_bounds = alpha.getbbox()
    if not full_bounds:
        raise ValueError("Empty full-length render")
    base = full_bounds[3]
    feet = alpha.crop((0,max(0,base-16),model.width,base)).getbbox()
    if not feet:
        return
    shadow = Image.new("RGBA",picture.size)
    left,right = feet[0]-8, feet[2]+8
    ImageDraw.Draw(shadow).ellipse((left,base-8,right,base+8), fill=(69,63,55,89))
    picture.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(8)))


def main():
    subject = studio()
    with tempfile.TemporaryDirectory() as temp:
        hero = view(subject, HERO, 7, 1.0, False, Path(temp)/"portrait.png")
        front = view(subject, (731,1216), 0, 1.0, False, Path(temp)/"front.png")
        full = view(subject, FULL, 27, 3.2, True, Path(temp)/"full.png")
    left = paper(HERO, (248,247,244), (223,221,215))
    right = paper(FULL, (234,233,228), (217,214,207))
    match = paper(front.size, (248,247,244), (238,236,232))
    match.alpha_composite(front)
    match.convert("RGB").save(OUTPUT.with_name("fiona-front.jpg"),quality=94)
    left.alpha_composite(hero)
    ground(right,full)
    right.alpha_composite(full)
    combined = Image.new("RGB", (HERO[0]+FULL[0],HERO[1]))
    combined.paste(left,(0,0))
    combined.paste(right,(HERO[0],0))
    OUTPUT.parent.mkdir(exist_ok=True)
    combined.save(OUTPUT,quality=94,subsampling=0,optimize=True)
    print("Wrote",OUTPUT)


if __name__ == "__main__":
    main()
