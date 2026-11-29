"""
Verkleinert die TripoSG-Form VOR dem Faerben auf die Zielzahl an Dreiecken.

  python verkleinern.py <form.obj> <form-klein.obj> <dreiecke>

WARUM VORHER: riggen.py warnt davor, ein fertig texturiertes Netz zu
verkleinern - ueber die UV-Naehte hinweg zerreisst es die Textur (weisse
Splitter). Also erst verkleinern, dann den Atlas legen und einfaerben.
Nebenbei fliegen lose Kruemel raus, die TripoSG manchmal neben die Form setzt.
"""
import sys

import pymeshlab

quelle, ziel, anzahl = sys.argv[1], sys.argv[2], int(sys.argv[3])
ms = pymeshlab.MeshSet()
ms.load_new_mesh(quelle)
ms.meshing_merge_close_vertices()
vorher = ms.current_mesh().face_number()
prozent = getattr(pymeshlab, "PercentageValue", None) or getattr(pymeshlab, "Percentage")
ms.meshing_remove_connected_component_by_diameter(mincomponentdiag=prozent(6))
ohne_kruemel = ms.current_mesh().face_number()
ms.meshing_decimation_quadric_edge_collapse(
    targetfacenum=anzahl, preservenormal=True, preservetopology=True, qualitythr=0.5, planarquadric=True)
ms.meshing_remove_unreferenced_vertices()
ms.save_current_mesh(ziel, save_vertex_normal=False)
print(f"[verkleinern] {vorher} -> {ohne_kruemel} (ohne Kruemel) -> {ms.current_mesh().face_number()} Flaechen")
