"""
Tonmodell-Ansicht einer TripoSG-Form aus einer beliebigen Richtung, als
Malvorlage fuer weitere Ansichten desselben Teils.

  python ton.py <form.obj> <azimut> <hoehenwinkel> <aus.png>

WOZU: Teile, die mitten in der Bahn stehen (Turm), brauchen rundherum scharfe
Farbe. Ein frei erfundenes "dasselbe von hinten" von codex passt nie genau
auf die Form - Zinnen und Dachkante sitzen woanders, und die Projektion malt
dann Dach auf Stein. Bekommt codex dagegen diese graue Ansicht der ECHTEN
Form und soll sie nur ausmalen, sitzen Umriss und Zinnen, und die Kamera ist
bekannt (faerben.py --ansicht bild.png:azimut:hoehenwinkel).

Azimut und Hoehenwinkel im Rahmen von faerben.py: Z oben, 0 = die Ansicht
des Konzeptbilds waere +X; Azimut zaehlt um Z.
"""
import sys

import moderngl
import numpy as np
import trimesh
from PIL import Image

quelle, az, el, ziel = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), sys.argv[4]
KANTE = 1024

form = trimesh.load(quelle, process=False, force="mesh")
v = np.asarray(form.vertices)
ecken = np.stack([v[:, 2], v[:, 0], v[:, 1]], axis=1)  # TripoSG (Y oben, vorn +Z) -> Z oben, vorn +X

p, e = np.radians(az), np.radians(el)
zur = np.array([np.cos(e) * np.cos(p), np.cos(e) * np.sin(p), np.sin(e)])
rechts = np.array([-np.sin(p), np.cos(p), 0.0])
oben = np.cross(zur, rechts)
x, y, t = ecken @ rechts, ecken @ oben, ecken @ zur
halb = max(x.max() - x.min(), y.max() - y.min()) / 2 * 1.16

ctx = moderngl.create_context(standalone=True)
prog = ctx.program(
    vertex_shader="""
        #version 330
        uniform vec3 u_r; uniform vec3 u_u; uniform vec3 u_c;
        uniform vec2 u_mitte; uniform float u_skala; uniform vec2 u_tiefe;
        in vec3 in_pos; out vec3 v_pos;
        void main() {
            v_pos = in_pos;
            float z = 1.0 - 2.0 * (dot(in_pos, u_c) - u_tiefe.x) / (u_tiefe.y - u_tiefe.x);
            gl_Position = vec4((dot(in_pos, u_r) - u_mitte.x) * u_skala,
                               (dot(in_pos, u_u) - u_mitte.y) * u_skala, z * 0.99, 1.0);
        }
    """,
    fragment_shader="""
        #version 330
        uniform vec3 u_c; uniform vec3 u_licht;
        in vec3 v_pos; out vec4 o;
        void main() {
            vec3 n = normalize(cross(dFdx(v_pos), dFdy(v_pos)));
            if (dot(n, u_c) < 0.0) n = -n;
            float hell = 0.50 + 0.38 * max(dot(n, u_licht), 0.0) + 0.12 * dot(n, u_c);
            o = vec4(vec3(0.86, 0.85, 0.83) * hell, 1.0);
        }
    """,
)
licht = zur + 0.9 * oben - 0.5 * rechts
prog["u_r"].value, prog["u_u"].value, prog["u_c"].value = tuple(rechts), tuple(oben), tuple(zur)
prog["u_licht"].value = tuple(licht / np.linalg.norm(licht))
prog["u_mitte"].value = ((x.min() + x.max()) / 2, (y.min() + y.max()) / 2)
prog["u_skala"].value = 1 / halb
prog["u_tiefe"].value = (float(t.min()) - 0.01, float(t.max()) + 0.01)
vbo = ctx.buffer(ecken[form.faces].reshape(-1, 3).astype("f4"))
vao = ctx.vertex_array(prog, [(vbo, "3f", "in_pos")])
# Vierfach gross zeichnen und verkleinern: glatte Kanten ohne Multisampling
gross = KANTE * 2
fbo = ctx.framebuffer(color_attachments=[ctx.texture((gross, gross), 4)], depth_attachment=ctx.depth_texture((gross, gross)))
fbo.use()
fbo.clear(0, 0, 0, 0, depth=1.0)
ctx.enable(moderngl.DEPTH_TEST)
vao.render()
bild = np.frombuffer(fbo.color_attachments[0].read(), dtype=np.uint8).reshape(gross, gross, 4)[::-1]
Image.fromarray(bild).resize((KANTE, KANTE), Image.LANCZOS).save(ziel)
print(f"[ton] {ziel}: Azimut {az:.0f}, Hoehenwinkel {el:.0f}")
