"""
Faerbt eine (schon verkleinerte) TripoSG-Form fuer die 3D-Teile von Golf neu.
Abkoemmling von packages/client/src/figuren3d/lokal/texturieren.py - dieselben
zwei Quellen (vorn das Konzeptbild, der Rest das Farbfeld von TripoSR), aber:

  python faerben.py <konzept.png> <triposr-eingang.png> <form.obj> <ausgabe-ordner>
         [--azimut frei|vorn] [--rueckseite spiegeln|triposr] [--ohne-angleich]
         [--ansicht <bild.png>:<azimut>:<hoehenwinkel>]...   (Winkel relativ zur Vorderansicht)

WAS ANDERS IST UND WARUM:

1. Die Kamera wird GESUCHT. texturieren.py nimmt an, dass das Konzept streng
   von vorn gemalt ist (Tafelrunde-Figuren). Die Golf-Teile sind in
   Dreiviertelansicht leicht von oben gemalt, weil ein Haus von vorn fuer die
   Formschaetzung keine Tiefe hat. Wuerde man das Bild trotzdem waagerecht
   aufprojizieren, saessen Tuer und Zinnen um bis zu 10 % der Hoehe daneben.
   Gesucht wird die Blickrichtung (Azimut, Hoehenwinkel), bei der der Umriss
   der Form den Alphakanal des Konzepts am besten deckt.
2. Die Form bleibt, wie TripoSG sie liefert. texturieren.py zieht sie auf die
   Huelle von TripoSR; hier wird nur der ORT der Farbabfrage in den Raum von
   TripoSR umgerechnet (ueber beide gesuchten Kameras).
3. Die TripoSR-Farbe wird an das Konzept angeglichen (Mittel und Streuung je
   Kanal, gemessen dort, wo beide Quellen etwas sagen). Sonst ist die
   Rueckseite sichtbar dunkler und grauer als die Vorderseite.
4. Die Rueckseite bekommt wahlweise das GESPIEGELTE Konzeptbild (Schalter
   --rueckseite spiegeln, die Vorgabe): Ein Turm, ein Baum, ein Fass sehen von
   hinten aus wie von vorn, und das gemalte Mauerwerk ist dort viel besser als
   die verwaschene Farbe von TripoSR (erster Turm: hinten ein grauer Fleck).
   Fuer Figuren gilt --rueckseite triposr, sonst haetten sie hinten ein Gesicht.
   TripoSR fuellt in beiden Faellen, was keine der Ansichten sieht.
5. Weitere gemalte Ansichten (--ansicht, beliebig oft) fuer Teile, die von
   allen Seiten gesehen werden (Turm). Beim drehsymmetrischen Turm ist es
   dasselbe Bild ohne Tuer und Fenster (von codex aus dem Konzept umgemalt,
   Umriss deckt zu 98 %), dreimal im Viertelkreis weitergedreht. Fuer
   unsymmetrische Teile malt ton.py eine graue Ansicht der echten Form aus
   bekannter Richtung, die codex ausmalt.
   Rangfolge je Texel: Konzept von vorn, dann die Ansichten in der Reihenfolge
   des Aufrufs, dann die gespiegelte Rueckseite, zuletzt TripoSR.
6. Leere Texel bekommen die Farbe des naechsten belegten. Die Textur wird
   spaeter auf 1024/512 verkleinert, und ohne das zieht jede Insel einen
   schwarzen Saum.

Koordinaten wie texturieren.py: Ausgabe mit Z oben, Vorderseite nach +X
(TripoSG liefert Y oben, Vorderseite +Z).
"""
import argparse
import json
import os
import sys
import time
from types import SimpleNamespace

import moderngl
import numpy as np
import torch
import trimesh
import xatlas
from PIL import Image
from scipy import ndimage

WERK = os.environ.get("WERK_WIN", "D:/Claude/tools/3d-lokal")
sys.path.insert(0, os.path.join(WERK, "TripoSR"))
from tsr.system import TSR  # noqa: E402
from tsr.bake_texture import make_atlas, rasterize_position_atlas, positions_to_colors  # noqa: E402

a = argparse.ArgumentParser()
a.add_argument("konzept")
a.add_argument("eingang")
a.add_argument("form")
a.add_argument("ziel")
a.add_argument("--azimut", default="frei", choices=["frei", "vorn"],
               help="vorn: nur +-20 Grad um die Bildansicht suchen (Figuren)")
a.add_argument("--rueckseite", default="spiegeln", choices=["spiegeln", "triposr"])
a.add_argument("--ansicht", action="append", default=[], help="bild.png:azimut:hoehenwinkel")
a.add_argument("--ohne-angleich", action="store_true", help="TripoSR-Farbe nicht ans Konzept angleichen")
args = a.parse_args()

AUFLOESUNG = 2048
os.makedirs(args.ziel, exist_ok=True)
t0 = time.time()

# --- Form laden, in den Rahmen von TripoSR drehen --------------------------
form = trimesh.load(args.form, process=False, force="mesh")
v = form.vertices
form = trimesh.Trimesh(np.stack([v[:, 2], v[:, 0], v[:, 1]], axis=1), form.faces, process=True)

modell = TSR.from_pretrained("stabilityai/TripoSR", config_name="config.yaml", weight_name="model.ckpt")
modell.renderer.set_chunk_size(8192)
modell.to("cuda")
eingang = Image.open(args.eingang).convert("RGB")
with torch.no_grad():
    code = modell([eingang], device="cuda")
sr = modell.extract_mesh(code, True, resolution=256)[0]

# --- Atlas, Ort und Richtung je Texel --------------------------------------
polster = round(max(2, AUFLOESUNG / 256))
atlas = make_atlas(form, AUFLOESUNG, polster)
orte = rasterize_position_atlas(form, atlas["vmapping"], atlas["indices"], atlas["uvs"], AUFLOESUNG, polster)
normalen_netz = SimpleNamespace(vertices=np.asarray(form.vertex_normals))
richtungen = rasterize_position_atlas(normalen_netz, atlas["vmapping"], atlas["indices"], atlas["uvs"], AUFLOESUNG, polster)
belegt = orte[..., 3] > 0

# --- Konzeptbild ------------------------------------------------------------
def lade_bild(pfad):
    """Ein gemaltes Bild mit Alpha: Farbe, eingezogenes Alpha, Huelle des Motivs."""
    roh = np.asarray(Image.open(pfad).convert("RGBA")).astype(np.float32) / 255.0
    # codex liefert das Motiv teils mit Alpha 253: ab 250 gilt es als voll deckend
    alpha = np.clip(roh[..., 3] * 255.0 / 250.0, 0, 1)
    maske = alpha > 0.5
    zeilen = np.where(maske.any(axis=1))[0]
    spalten = np.where(maske.any(axis=0))[0]
    return SimpleNamespace(
        farbe=roh[..., :3], maske=maske, H=alpha.shape[0], B=alpha.shape[1],
        v0=zeilen[0], v1=zeilen[-1], u0=spalten[0], u1=spalten[-1],
        # Am Rand des Motivs mischt sich die Hintergrundfarbe ein (gelbe
        # Fransen im ersten Turm). Dort lieber die naechste Quelle: Alpha um
        # 4 Pixel einziehen.
        innen=ndimage.minimum_filter(alpha, size=9))


konzept = lade_bild(args.konzept)
maske = konzept.maske


def kamera(az, el):
    """Bildachsen einer Parallelkamera: rechts, oben, zur Kamera hin."""
    p, e = np.radians(az), np.radians(el)
    zur = np.array([np.cos(e) * np.cos(p), np.cos(e) * np.sin(p), np.sin(e)])
    rechts = np.array([-np.sin(p), np.cos(p), 0.0])
    return rechts, np.cross(zur, rechts), zur


# --- Zeichner: Umriss und Tiefe aus beliebiger Richtung --------------------
ctx = moderngl.create_context(standalone=True)
prog = ctx.program(
    vertex_shader="""
        #version 330
        uniform vec3 u_r; uniform vec3 u_u; uniform vec3 u_c;
        uniform vec2 u_mitte; uniform vec2 u_skala; uniform vec2 u_tiefe;
        in vec3 in_pos; out float v_t;
        void main() {
            v_t = dot(in_pos, u_c);
            float z = 1.0 - 2.0 * (v_t - u_tiefe.x) / (u_tiefe.y - u_tiefe.x);
            gl_Position = vec4((dot(in_pos, u_r) - u_mitte.x) * u_skala.x,
                               (dot(in_pos, u_u) - u_mitte.y) * u_skala.y, z * 0.99, 1.0);
        }
    """,
    fragment_shader="""
        #version 330
        in float v_t; out vec4 o; void main() { o = vec4(v_t, 0.0, 0.0, 1.0); }
    """,
)
ctx.enable(moderngl.DEPTH_TEST)
_fbo = {}


def zeichne(netz_vao, ecken, az, el, breite, hoehe, mitte, skala):
    """Tiefe (Abstand zur Kamera hin) des vordersten Punkts je Bildpunkt, -inf wo leer."""
    if (breite, hoehe) not in _fbo:
        _fbo[(breite, hoehe)] = ctx.framebuffer(
            color_attachments=[ctx.texture((breite, hoehe), 4, dtype="f4")],
            depth_attachment=ctx.depth_texture((breite, hoehe)))
    fbo = _fbo[(breite, hoehe)]
    r, u, c = kamera(az, el)
    t = ecken @ c
    prog["u_r"].value, prog["u_u"].value, prog["u_c"].value = tuple(r), tuple(u), tuple(c)
    prog["u_mitte"].value, prog["u_skala"].value = tuple(mitte), tuple(skala)
    prog["u_tiefe"].value = (float(t.min()) - 0.01, float(t.max()) + 0.01)
    fbo.use()
    fbo.clear(0, 0, 0, 0, depth=1.0)
    netz_vao.render()
    bild = np.frombuffer(fbo.color_attachments[0].read(), dtype="f4").reshape(hoehe, breite, 4)[::-1]
    return np.where(bild[..., 3] > 0, bild[..., 0], -np.inf)


def vao_fuer(netz):
    vbo = ctx.buffer(np.asarray(netz.vertices)[netz.faces].reshape(-1, 3).astype("f4"))
    return ctx.vertex_array(prog, [(vbo, "3f", "in_pos")])


N = 160  # Kante der Umrissbilder fuer die Suche
RAND = 1.04


def einpassen(m):
    """Maske auf ihr Motiv zuschneiden und mit gleichem Massstab mittig in N x N setzen."""
    z = np.where(m.any(axis=1))[0]
    s = np.where(m.any(axis=0))[0]
    aus = Image.fromarray((m[z[0]:z[-1] + 1, s[0]:s[-1] + 1] * 255).astype(np.uint8))
    k = N / RAND / max(aus.size)
    aus = aus.resize((max(1, round(aus.width * k)), max(1, round(aus.height * k))), Image.BILINEAR)
    feld = Image.new("L", (N, N), 0)
    feld.paste(aus, ((N - aus.width) // 2, (N - aus.height) // 2))
    return np.asarray(feld) > 127


ziel_umriss = einpassen(maske)


def deckung(netz_vao, ecken, az, el):
    r, u, _ = kamera(az, el)
    x, y = ecken @ r, ecken @ u
    halb = max(x.max() - x.min(), y.max() - y.min()) / 2 * RAND
    m = zeichne(netz_vao, ecken, az, el, N, N, ((x.min() + x.max()) / 2, (y.min() + y.max()) / 2),
                (1 / halb, 1 / halb)) > -np.inf
    return (m & ziel_umriss).sum() / max(1, (m | ziel_umriss).sum())


def suche(netz, name, bereich):
    """Beste Blickrichtung. Runde Dinge (Turm, Baum) sehen aus jedem Azimut
    gleich aus; dort gewinnt die Bildansicht (Azimut 0), solange eine andere
    Richtung nicht deutlich besser deckt - sonst saesse die Tuer irgendwo."""
    netz_vao = vao_fuer(netz)
    ecken = np.asarray(netz.vertices)
    if bereich == "fest":
        # TripoSR baut im Rahmen der Bildkamera: Von +X waagerecht gesehen
        # ergibt sich das Eingangsbild, ein von oben gemaltes Teil liegt also
        # gekippt im Raum. Die freie Suche fand beim Turm die Rueckansicht
        # (Deckung 0,92 gegen 0,88) und faerbte ihn spiegelverkehrt.
        fein = [(deckung(netz_vao, ecken, az, el), az, el) for az in range(-8, 9, 2) for el in range(-8, 9, 2)]
        vorn = frei = max(fein)
    else:
        weit = range(-20, 21, 10) if bereich == "vorn" else range(-180, 180, 10)
        grob = [(deckung(netz_vao, ecken, az, el), az, el) for az in weit for el in (0, 10, 20, 30, 40)]
        frei = max(grob)
        vorn = max(g for g in grob if abs(g[1]) <= 10)
        start = frei if frei[0] > vorn[0] + 0.04 else vorn
        fein = [(deckung(netz_vao, ecken, az, el), az, el)
                for az in np.arange(start[1] - 8, start[1] + 8.1, 2)
                for el in np.arange(max(-4, start[2] - 8), start[2] + 8.1, 2)]
    d, az, el = max(fein)
    print(f"[faerben] Kamera {name}: Azimut {az:.0f}, Hoehenwinkel {el:.0f}, Deckung {d:.3f} "
          f"(grob vorn {vorn[0]:.3f} bei {vorn[1]}/{vorn[2]}, frei {frei[0]:.3f} bei {frei[1]}/{frei[2]})")
    return float(az), float(el), float(d), netz_vao


az_f, el_f, deck_f, vao_form = suche(form, "Form", args.azimut)
az_s, el_s, deck_s, _ = suche(sr, "TripoSR", "fest")


def kasten(ecken, az, el):
    """Huelle im Kamerarahmen: (rechts, oben, zur Kamera) je Minimum und Maximum."""
    k = np.stack([ecken @ achse for achse in kamera(az, el)], axis=1)
    return k.min(axis=0), k.max(axis=0)


lo_f, hi_f = kasten(np.asarray(form.vertices), az_f, el_f)
lo_s, hi_s = kasten(np.asarray(sr.vertices), az_s, el_s)
r_f, u_f, c_f = kamera(az_f, el_f)
r_s, u_s, c_s = kamera(az_s, el_s)

p = orte[..., :3].astype(np.float64)
im_bild = np.stack([p @ r_f, p @ u_f, p @ c_f], axis=-1)  # Kamerarahmen der Form

# --- Farbe 1: TripoSR, abgefragt am entsprechenden Ort seiner eigenen Form --
anteil = (im_bild - lo_f) / (hi_f - lo_f)
im_sr = lo_s + anteil * (hi_s - lo_s)
ort_sr = im_sr[..., 0:1] * r_s + im_sr[..., 1:2] * u_s + im_sr[..., 2:3] * c_s
orte_sr = np.concatenate([ort_sr, orte[..., 3:4]], axis=-1).astype(np.float32)
farbe_sr = positions_to_colors(modell, code[0], orte_sr, AUFLOESUNG)[..., :3]

# --- Farbe 2: das Konzeptbild aus der gefundenen Richtung -------------------
ecken_form = np.asarray(form.vertices)
laenge = np.maximum(np.linalg.norm(richtungen[..., :3], axis=-1), 1e-6)


def projektion(bild, az, el, gespiegelt):
    """Gewicht und Farbe je Texel, wenn das Bild aus (az, el) auf die Form
    faellt. gespiegelt: das Bild seitenverkehrt (Ansicht von hinten)."""
    r, o, c = kamera(az, el)
    lo, hi = kasten(ecken_form, az, el)
    x, y, t = p @ r, p @ o, p @ c
    ku = (bild.u1 - bild.u0) / (hi[0] - lo[0])
    kv = (bild.v1 - bild.v0) / (hi[1] - lo[1])
    u = bild.u0 + (x - lo[0]) * ku
    w = bild.v0 + (hi[1] - y) * kv
    # Dieselbe Abbildung fuer das Tiefenbild: Welcher Punkt ist an jeder
    # Bildstelle der vorderste? Ohne das bekaeme die Wand hinter dem Fass die
    # Farbe des Fasses.
    mitte = (lo[0] + (bild.B / 2 - bild.u0) / ku, hi[1] + bild.v0 / kv - bild.H / (2 * kv))
    vorne = zeichne(vao_form, ecken_form, az, el, bild.B, bild.H, mitte, (2 * ku / bild.B, 2 * kv / bild.H))
    ui = np.clip(np.round(u).astype(int), 0, bild.B - 1)
    wi = np.clip(np.round(w).astype(int), 0, bild.H - 1)
    sichtbar = t >= vorne[wi, ui] - 0.015 * (hi[2] - lo[2])
    if gespiegelt:
        ui = np.clip(np.round(bild.u0 + bild.u1 - u).astype(int), 0, bild.B - 1)
    zur_kamera = (richtungen[..., :3] @ c) / laenge
    # Rampe 0,10..0,30: Waagerechte Flaechen (Dach, Wehrgang) zeigen bei 20
    # Grad Blick von oben mit 0,34 zur Kamera und sollen ganz aus dem Bild
    # kommen, nicht halb aus der Rueckansicht.
    g = np.clip((zur_kamera - 0.10) / 0.20, 0, 1) * sichtbar * bild.innen[wi, ui] * belegt
    return g, bild.farbe[wi, ui]


ansichten = [("vorn", konzept, az_f, el_f, False)]
for angabe in args.ansicht:
    # Beide Winkel zaehlen RELATIV zur gefundenen Vorderansicht: "bild.png:90:0"
    # ist dieselbe Hoehe, ein Viertel weiter um das Teil herum.
    pfad, az, el = angabe.rsplit(":", 2)
    ansichten.append((f"{os.path.basename(pfad)}@{az}", lade_bild(pfad), az_f + float(az), el_f + float(el), False))
if args.rueckseite == "spiegeln":
    ansichten.append(("gespiegelt", konzept, az_f + 180, el_f, True))

rest = belegt.astype(np.float64)
farbe = np.zeros(belegt.shape + (3,))
anteile = {}
for nr, (name, bild, az, el, gespiegelt) in enumerate(ansichten):
    g, f = projektion(bild, az, el, gespiegelt)
    if nr == 0 and not args.ohne_angleich:
        # TripoSR an das Konzept angleichen, gemessen wo beide etwas sagen
        beide = g > 0.6
        if beide.sum() > 1000:
            for k in range(3):
                m_b, s_b = f[..., k][beide].mean(), f[..., k][beide].std()
                m_s, s_s = farbe_sr[..., k][beide].mean(), farbe_sr[..., k][beide].std()
                verst = float(np.clip(s_b / max(s_s, 1e-3), 0.7, 1.6))
                farbe_sr[..., k] = np.clip((farbe_sr[..., k] - m_s) * verst + m_b, 0, 1)
    g = g * rest
    farbe += f * g[..., None]
    rest = rest - g
    anteile[name] = round(float(g[belegt].mean()), 3)
farbe += farbe_sr * rest[..., None]
anteile["triposr"] = round(float(rest[belegt].mean()), 3)
print("[faerben] Anteile der Texel: " + ", ".join(f"{k} {v * 100:.0f} %" for k, v in anteile.items()))

# --- Leere Texel fuellen ----------------------------------------------------
naechster = ndimage.distance_transform_edt(~belegt, return_distances=False, return_indices=True)
farbe = farbe[naechster[0], naechster[1]]

xatlas.export(
    os.path.join(args.ziel, "mesh.obj"),
    form.vertices[atlas["vmapping"]],
    atlas["indices"],
    atlas["uvs"],
    form.vertex_normals[atlas["vmapping"]],
)
Image.fromarray((np.clip(farbe, 0, 1) * 255).astype(np.uint8)).transpose(Image.FLIP_TOP_BOTTOM).save(
    os.path.join(args.ziel, "texture.png")
)
json.dump({
    "kamera_form": {"azimut": az_f, "hoehenwinkel": el_f, "deckung": round(deck_f, 3)},
    "kamera_triposr": {"azimut": az_s, "hoehenwinkel": el_s, "deckung": round(deck_s, 3)},
    "anteile": anteile,
    "flaechen": int(len(form.faces)),
}, open(os.path.join(args.ziel, "info.json"), "w", encoding="utf-8"), indent=1)
print(f"[faerben] fertig in {time.time() - t0:.0f} s")
