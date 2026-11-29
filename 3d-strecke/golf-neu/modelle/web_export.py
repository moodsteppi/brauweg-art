"""
Bereitet ein eingefaerbtes Teil fuer die 3D-Buehne von Golf neu auf und
schreibt es als .glb. Laeuft in Blender ohne Fenster:

  blender -b -P web_export.py -- --eingang textur/mesh.obj --ausgang teil.glb
      [--normiere hoehe|breite] [--mass 1.0] [--ausrichten] [--drehen 0] [--max-kb 350]

Erwartet neben mesh.obj die texture.png (so legen es texturieren.py und
faerben.py ab): Z oben, Vorderseite nach +X.

KONVENTION DER AUSGABE (steht auch in docs/ASSETS-GOLF-NEU.md):
  - glTF, Y oben, Vorderseite (die Seite aus dem Konzeptbild) nach +Z
  - Fuss auf y = 0, in X und Z mittig auf dem Ursprung
  - Hoehe 1,0 (bei --normiere breite: Breite in X = 1,0; --mass setzt ein anderes Zielmass)
  - EIN Netz, EIN Material, EINE Textur als JPEG im glb
Das Netz wird hier NICHT mehr verkleinert (siehe verkleinern.py).
"""
import argparse
import math
import os
import sys

import bpy
import bmesh
import numpy as np
from mathutils import Matrix

a = argparse.ArgumentParser()
a.add_argument("--eingang", required=True)
a.add_argument("--ausgang", required=True)
a.add_argument("--normiere", default="hoehe", choices=["hoehe", "breite"])
a.add_argument("--ausrichten", action="store_true",
               help="Kastenfoermiges (Haus, Stand, Mauer) an den Achsen ausrichten")
a.add_argument("--drehen", type=float, default=0.0, help="zusaetzliche Drehung um die Hochachse in Grad")
a.add_argument("--mass", type=float, default=1.0, help="Zielmass der normierten Achse (Bahnmauer: Breite 2.0)")
a.add_argument("--max-kb", type=float, default=350.0)
args = a.parse_args(sys.argv[sys.argv.index("--") + 1:])

bpy.ops.wm.read_factory_settings(use_empty=True)
# Achsen roh uebernehmen (wie riggen.py): die OBJ hat schon Z oben.
bpy.ops.wm.obj_import(filepath=args.eingang, forward_axis="Y", up_axis="Z")
teil = next(o for o in bpy.context.scene.objects if o.type == "MESH")
bpy.context.view_layer.objects.active = teil
teil.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
teil.name = os.path.splitext(os.path.basename(args.ausgang))[0]
teil.data.name = teil.name

# Vorderseite +X -> -Y (der glTF-Export macht daraus +Z)
teil.data.transform(Matrix.Rotation(math.radians(-90 + args.drehen), 4, "Z"))

if args.ausrichten:
    # Das Konzept zeigt das Teil um rund 25 Grad gedreht. Gesucht ist die
    # Drehung innerhalb von +-45 Grad, bei der die Grundflaeche am kleinsten
    # ist: Dann stehen die Waende an den Achsen, und die Seite, die im Bild
    # vorn war, bleibt vorn.
    xy = np.array([(v.co.x, v.co.y) for v in teil.data.vertices])
    bester = (None, 0.0)
    for grad in np.arange(-45, 45.01, 0.5):
        w = math.radians(grad)
        x = xy[:, 0] * math.cos(w) - xy[:, 1] * math.sin(w)
        y = xy[:, 0] * math.sin(w) + xy[:, 1] * math.cos(w)
        flaeche = (x.max() - x.min()) * (y.max() - y.min())
        if bester[0] is None or flaeche < bester[0]:
            bester = (flaeche, grad)
    teil.data.transform(Matrix.Rotation(math.radians(bester[1]), 4, "Z"))
    print(f"[web_export] ausgerichtet um {bester[1]:.1f} Grad")

# xatlas verdoppelt jede Ecke auf einer UV-Naht; zusammennaehen, damit die
# glatte Schattierung nicht an jeder Naht eine Kante zeigt. Die UVs haengen an
# den Schleifen und ueberleben das.
bm = bmesh.new()
bm.from_mesh(teil.data)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
bm.to_mesh(teil.data)
bm.free()
for p in teil.data.polygons:
    p.use_smooth = True

co = np.array([v.co[:] for v in teil.data.vertices])
lo, hi = co.min(axis=0), co.max(axis=0)
mass = (hi[2] - lo[2]) if args.normiere == "hoehe" else (hi[0] - lo[0])
teil.data.transform(Matrix.Scale(args.mass / mass, 4) @ Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2])))
teil.data.update()

textur = os.path.join(os.path.dirname(args.eingang), "texture.png")
mat = bpy.data.materials.new(teil.name)
mat.use_nodes = True
bsdf = mat.node_tree.nodes["Principled BSDF"]
knoten = mat.node_tree.nodes.new("ShaderNodeTexImage")
mat.node_tree.links.new(knoten.outputs["Color"], bsdf.inputs["Base Color"])
# Das Licht steckt schon in der Farbe (gemaltes Konzept): matt, kein Metall.
bsdf.inputs["Roughness"].default_value = 0.85
bsdf.inputs["Metallic"].default_value = 0.0
teil.data.materials.clear()
teil.data.materials.append(mat)

dreiecke = sum(len(p.vertices) - 2 for p in teil.data.polygons)
# Von gross nach klein, bis die Datei unter die Grenze passt.
STUFEN = [(1024, 88), (1024, 78), (768, 85), (768, 75), (512, 88), (512, 78), (512, 65)]
for kante, guete in STUFEN:
    bild = bpy.data.images.load(textur, check_existing=False)
    bild.scale(kante, kante)
    knoten.image = bild
    bpy.ops.export_scene.gltf(
        filepath=args.ausgang,
        export_format="GLB",
        use_selection=False,
        export_yup=True,
        export_apply=True,
        export_animations=False,
        export_cameras=False,
        export_lights=False,
        export_tangents=False,
        export_image_format="JPEG",
        export_jpeg_quality=guete,
    )
    kb = os.path.getsize(args.ausgang) / 1000
    bpy.data.images.remove(bild)
    if kb <= args.max_kb:
        break
print(f"[web_export] {os.path.basename(args.ausgang)}: {dreiecke} Dreiecke, Textur {kante} px JPEG q{guete}, {kb:.0f} kB")
