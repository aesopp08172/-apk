# Rebuild the classic Gnoll Chieftain

This builder combines the red-maned historic Gnoll body, its breakable helmet, and a two-handed hammer from locally supplied Source game files. It exports one glTF binary with a 44-bone rig and the five clips `idle`, `chase`, `slam`, `sweep`, and `death`. Rest transforms attach the hammer to the right palm; the recorded idle pose puts the left hand around the haft.

## Inputs

The tested environment uses Blender 4.3.2 and [SourceIO commit 25b3978](https://github.com/REDxEYE/SourceIO/tree/25b3978e366aeed1b4bdcf078394751b2d376c7a). Make the add-on and its dependencies available to Blender's Python, and use a checkout directory named `SourceIO`.

Arrange the following inside one Source content directory. Preserve each model's corresponding VVD and DX90 VTX files, and place the VMT/VTF materials under `materials/` using the paths named by the game files.

| Model | Source path relative to the content directory |
| --- | --- |
| Chieftain body | `models/monster/gnoll/gnoll_chieftain_giant.mdl` |
| Helmet bodygroups | `models/monster/gnoll/gnoll_chieftain_helmet.mdl` |
| Movement and reactions | `models/monster/gnoll/_anim/gnoll_chieftain_common_motion.mdl` |
| Hammer swings | `models/monster/gnoll/_anim/gnoll_chieftain_attack_motion.mdl` |
| Hammer | `models/weapon/_monster/hammer_gnoll.mdl` |

The body, helmet and animation inputs were verified in [Vindictus Gnolls](https://steamcommunity.com/sharedfiles/filedetails/?id=203186967). The weapon path comes from the client weapon table for subtype 13. The recovered client tables also name a later `gnoll_new` character model. This builder selects the older giant mesh on purpose. The source hammer base-colour map was missing in the tested collection, so the preview uses a neutral metal material on the original weapon geometry. The body, mane and armour have embedded source colour maps.

## Build

Run the following in the project root. Use a new output path to keep earlier exports.

```sh
blender --background --python-exit-code 1 \
  --python tools/classic-assets/build-gnoll.py -- \
  --sourceio /path/to/SourceIO \
  --source-root /path/to/source-content \
  --output /path/to/gnoll-classic.glb
```

Open the GLB in a glTF animation viewer and select `idle`. The feet should sit on the ground with the hammer held across the body. Select `sweep` and `slam` to inspect the different swing paths. Clip durations retain the source timing. The game can retime playback to its own attack windows.
