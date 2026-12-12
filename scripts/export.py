"""Export the active Aureole master, excluding the Cycles studio and particle preview."""
from pathlib import Path
import bpy
s=bpy.context.scene
s.frame_set(1)
cloth=s.objects['C01 Spiral membrane'].data
assert len(cloth.materials)==1 and cloth.uv_layers.active and len(cloth.shape_keys.key_blocks)==14
for ob in s.objects:
    ob.select_set(ob.type=='MESH' and ob.name not in {'C01 Gold dust','C01 Stage','C01 Dawn'})
dst=Path(__file__).resolve().parents[1]/'public/models/aureole.glb'
bpy.ops.export_scene.gltf(filepath=str(dst),use_selection=True,export_animations=False,
    export_texcoords=True,export_morph=True,export_morph_normal=True,export_materials='PLACEHOLDER')
