"""Render the six exported GLBs into docs/model-sheet.jpg.

From the project root run node tools/export-models.cjs, then
blender -b -t 4 --python-exit-code 1 --python tools/model-preview.py.
Requires Pillow and either Noto Sans CJK or a compatible installed font.
"""

import math
import subprocess
import tempfile
from pathlib import Path

import bpy
from mathutils import Vector
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
MODELS = ROOT / "assets/models"
WIDTH, HEIGHT = 2160, 1350
PAPER = (221, 215, 197)
ACCENT = (207, 162, 105)
HAIRLINE = (81, 91, 89)
GRAY = (168, 180, 175)


def load_font(size, bold=False, family="Noto Sans CJK TC"):
    name = family + (":style=Bold" if bold else "")
    path = subprocess.check_output(["fc-match", "-f", "%{file}", name], text=True)
    return ImageFont.truetype(path, size)


def write(layer, xy, value, size, color=PAPER, bold=False, family="Noto Sans CJK TC"):
    ImageDraw.Draw(layer).text(xy, value, font=load_font(size, bold, family), fill=color,
                               anchor="lt")


def horizontal(draw, x, y, end):
    draw.line((x, y, end, y), fill=HAIRLINE, width=1)


def load_model(stem):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(MODELS / (stem + ".glb")))
    meshes = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
    if not meshes:
        raise ValueError(f"Missing mesh in {stem}")
    points = [obj.matrix_world @ vertex.co for obj in meshes for vertex in obj.data.vertices]
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 16
    scene.cycles.use_denoising = False
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "AgX"
    scene.world = bpy.data.worlds.new("Soft ambient")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (.71, .77, .85, 1)
    scene.world.node_tree.nodes["Background"].inputs[1].default_value = .53

    # Uniform ambient and three sun sources keep illumination constant across item sizes.
    for direction, energy, color in [
        ((-3, -5, 7), 2.75, (1, .86, .68)),
        ((4, -2, 3), 1.3, (.68, .79, 1)),
        ((1, 4, 5), 2.35, (1, .88, .69)),
    ]:
        light = bpy.data.lights.new("Studio light", "SUN")
        light.energy, light.color, light.angle = energy, color, .35
        obj = bpy.data.objects.new(light.name, light)
        scene.collection.objects.link(obj)
        obj.rotation_euler = (-Vector(direction)).to_track_quat("-Z", "Y").to_euler()
    data = bpy.data.cameras.new("Orthographic")
    data.type = "ORTHO"
    camera = bpy.data.objects.new("Orthographic", data)
    scene.collection.objects.link(camera)
    scene.camera = camera
    return scene, camera, points


def view(model, azimuth, elevation, workdir):
    scene, camera, points = model
    az, el = map(math.radians, [azimuth, elevation])
    direction = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
    rotation = (-direction).to_track_quat("-Z", "Y")
    cam_points = [rotation.inverted() @ point for point in points]
    lo = Vector([min(p[axis] for p in cam_points) for axis in range(3)])
    hi = Vector([max(p[axis] for p in cam_points) for axis in range(3)])
    span = max(hi.x - lo.x, hi.y - lo.y) * 1.06
    camera.location = rotation @ ((hi + lo) * .5) + direction * ((hi.z - lo.z) + span * 2)
    camera.rotation_euler = rotation.to_euler()
    camera.data.ortho_scale = span
    camera.data.clip_start, camera.data.clip_end = .001, max(50, span * 30)
    scene.render.resolution_x = scene.render.resolution_y = 650
    scene.render.resolution_percentage = 100
    scene.render.filepath = str(workdir / "view.png")
    bpy.ops.render.render(write_still=True)
    with Image.open(scene.render.filepath) as source:
        image = source.convert("RGBA")
    return image.crop(image.getchannel("A").getbbox())


def compose_model(card, image, bounds, grounded=False):
    left, top, right, bottom = bounds
    image.thumbnail((right - left, bottom - top), Image.Resampling.LANCZOS)
    x = (left + right - image.width) // 2
    y = bottom - image.height if grounded else (top + bottom - image.height) // 2
    if grounded:
        shadow = Image.new("RGBA", (image.width, 42))
        feet = image.getchannel("A").crop((0, int(image.height*.93), image.width, image.height)).getbbox()
        left_foot, right_foot = feet[0], feet[2]
        ImageDraw.Draw(shadow).ellipse(
            (max(1, left_foot-10), 11, min(image.width-1, right_foot+10), 32),
            fill=(0, 0, 0, 125))
        card.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(7)), (x, y + image.height - 23))
    card.alpha_composite(image, (x, y))


def sheet(workdir):
    card = Image.new("RGBA", (WIDTH, HEIGHT))
    d = ImageDraw.Draw(card)
    for y in range(HEIGHT):
        ratio = min(y / 880, 1)
        d.line((0, y, WIDTH, y), fill=(int(27+14*ratio), int(36+14*ratio), int(39+11*ratio)))
    d.rectangle((0, 869, WIDTH, HEIGHT), fill=(24, 31, 33))
    write(card, (76, 40), "北方廢墟 · 決戰", 56, bold=True)
    write(card, (76, 119), "PERILOUS RUINS  /  DECISIVE BATTLE", 23, ACCENT, family="DejaVu Sans Mono")
    write(card, (1718, 91), "離線重建 · 模型圖鑑", 31, GRAY)
    horizontal(d, 76, 172, WIDTH - 76)

    for column, (stem, zh, en) in enumerate([
        ("fiona", "菲歐娜", "FIONA"), ("gnoll-chieftain", "赤怒酋長", "GNOLL CHIEFTAIN")
    ]):
        x0 = 76 if column == 0 else 1120
        write(card, (x0, 218), zh, 40, bold=True)
        write(card, (x0, 276), en, 21, ACCENT, family="DejaVu Sans Mono")
        model = load_model(stem)
        for azimuth, left, width, height, title in [
            (42, 0, 522, 482, "前側"), (0, 534, 227, 296, "正面"), (158, 767, 222, 296, "背面"),
        ]:
            image = view(model, azimuth, 7, workdir)
            compose_model(card, image, (x0+left, 782-height, x0+left+width, 782), grounded=True)
            write(card, (x0+left+(width-48)//2, 807), title, 20, GRAY)

    d.line((1082, 202, 1082, 824), fill=HAIRLINE, width=1)
    for i, (stem, zh, en, azimuth, elevation) in enumerate([
        ("crimson-blade-longsword", "傭兵長劍", "CRIMSON BLADE LONGSWORD", -68, 32),
        ("wooden-shield", "木盾", "WOODEN SHIELD", 0, 8),
        ("crimson-blade-tunic", "卡布蘭傭兵束腰服", "CRIMSON BLADE TUNIC", -22, 7),
        ("chieftain-hammer", "酋長鐵錘", "GNOLL CHIEFTAIN HAMMER", -65, 24),
    ]):
        x0 = 76 + 517 * i
        write(card, (x0, 919), zh, 32, bold=True)
        write(card, (x0, 968), en, 17, ACCENT, family="DejaVu Sans Mono")
        image = view(load_model(stem), azimuth, elevation, workdir)
        compose_model(card, image, (x0+17, 1028, x0+452, 1278))
        if i:
            d.line((x0-28, 914, x0-28, 1292), fill=HAIRLINE, width=1)
    out = ROOT / "docs/model-sheet.jpg"
    out.parent.mkdir(exist_ok=True)
    card.convert("RGB").save(out, quality=92, optimize=True, subsampling=0)
    print(f"Wrote {out}")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as temp:
        sheet(Path(temp))
