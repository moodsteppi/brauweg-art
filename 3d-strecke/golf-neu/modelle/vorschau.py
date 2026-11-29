"""
Vorschaubild einer fertigen .glb: links von schraeg vorn, rechts von schraeg
hinten, je 512 px. Gelesen wird die AUSGELIEFERTE Datei, nicht die
Zwischenstufe - das Bild zeigt also auch, was Verkleinern und JPEG angerichtet
haben.

  blender -b -P vorschau.py -- <teil.glb> <vorschau.png> [breite]

"breite" stellt den Ausschnitt auf Teile ein, die breiter sind als hoch.
"""
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
quelle, ziel = argv[0], argv[1]

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=quelle)
netze = [o for o in bpy.context.scene.objects if o.type == "MESH"]
ecken = np.array([(o.matrix_world @ v.co)[:] for o in netze for v in o.data.vertices])
lo, hi = ecken.min(axis=0), ecken.max(axis=0)
mitte = Vector(((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2))
groesse = float(np.linalg.norm(hi - lo))

szene = bpy.context.scene
szene.render.engine = "BLENDER_WORKBENCH"
# FLAT zeigt die Textur so hell, wie sie ist (STUDIO dunkelt ab, und dann
# sieht jede Textur zu dunkel aus); die Form liest man an der Kantenbetonung.
szene.display.shading.light = "FLAT"
szene.display.shading.color_type = "TEXTURE"
szene.display.shading.show_cavity = True
szene.display.shading.cavity_type = "BOTH"
szene.display.shading.show_shadows = False
szene.render.resolution_x = szene.render.resolution_y = 512
szene.render.film_transparent = False
szene.view_settings.view_transform = "Standard"
welt = bpy.data.worlds.new("grund")
welt.color = (0.22, 0.24, 0.27)
szene.world = welt

kam_daten = bpy.data.cameras.new("kamera")
kam_daten.type = "ORTHO"
kam_daten.ortho_scale = groesse * 0.95
kam = bpy.data.objects.new("kamera", kam_daten)
szene.collection.objects.link(kam)
szene.camera = kam


def bild(azimut, hoehenwinkel, pfad):
    """Azimut 0 = von vorn (in Blender liegt vorn nach dem glTF-Import bei -Y)."""
    p, e = math.radians(azimut), math.radians(hoehenwinkel)
    richtung = Vector((math.sin(p) * math.cos(e), -math.cos(p) * math.cos(e), math.sin(e)))
    kam.location = mitte + richtung * 10
    kam.rotation_euler = (-richtung).to_track_quat("-Z", "Y").to_euler()
    szene.render.filepath = pfad
    bpy.ops.render.render(write_still=True)
    b = bpy.data.images.load(pfad)
    px = np.empty(512 * 512 * 4, dtype=np.float32)
    b.pixels.foreach_get(px)
    bpy.data.images.remove(b)
    os.remove(pfad)
    return px.reshape(512, 512, 4)


vorn = bild(28, 28, ziel + ".a.png")
hinten = bild(208, 28, ziel + ".b.png")
beide = np.concatenate([vorn, hinten], axis=1)
aus = bpy.data.images.new("vorschau", 1024, 512, alpha=False)
aus.pixels.foreach_set(beide.ravel())
aus.filepath_raw = ziel
aus.file_format = "PNG"
aus.save()
print(f"[vorschau] {ziel}: Huelle {np.round(hi - lo, 3)}, unten {lo[2]:.3f}")
