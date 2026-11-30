"""A1: Die Tuer schwingt um die linke Kante nach links auf, Licht und Funken fallen heraus.

    python tuer_film.py <tuer.png> <ausgabeordner>

Schreibt RGBA-Einzelbilder (1600x1000, 30 fps) nach <ausgabeordner>/f###.png.
Ausserhalb von Tuer und Lichtschein ist alles echt transparent.
"""
import math
import random
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

B, H = 1600, 1000
SS = 2  # Supersampling gegen Treppenkanten
FPS = 30
DAUER = 1.4
N = round(DAUER * FPS)  # 42 Bilder
OEFFNEN_BIS = 1.05  # s: so lange dreht die Tuer, danach klingt das Licht aus
WINKEL_END = 110.0
SCHARNIER_X = 22  # px: die aufgeschwungene Tuer bleibt als schmale Kante sichtbar
D = 4.2 * B  # Abstand der Kamera (Perspektive): weiter weg, damit man das Drehen sieht und nicht nur ein Zoomen
DICKE = 34  # px Tuerstaerke

random.seed(7)


def ease(t: float) -> float:
    """Erst ein kurzer Ruck (Riegel loest sich), dann schwungvoll auf und weich aus."""
    t = min(1.0, max(0.0, t))
    return 1 - (1 - t) ** 3 if t > 0 else 0.0


def winkel(zeit: float) -> float:
    t = zeit / OEFFNEN_BIS
    if t <= 0:
        return 0.0
    # 0–8 %: kleiner Ruck auf 4°, danach Schwung bis 110°
    if t < 0.08:
        return 4.0 * math.sin(t / 0.08 * math.pi / 2)
    u = min(1.0, (t - 0.08) / 0.92)
    # halb weich anlaufend (smoothstep), halb schwungvoll (ease-out): man sieht die Tuer schwingen
    e = 0.55 * (u * u * (3 - 2 * u)) + 0.45 * (1 - (1 - u) ** 2)
    return 4.0 + (WINKEL_END - 4.0) * e


def projiziere(x: float, y: float, z: float) -> tuple[float, float]:
    """z > 0 heisst: zur Kamera hin."""
    s = D / (D - z)
    cx, cy = B / 2, H / 2
    return cx + (x - cx) * s, cy + (y - cy) * s


def punkt_auf_tuer(u: float, v: float, w: float, theta: float, tiefe: float = 0.0):
    """u: Abstand vom Scharnier (0..Tuerbreite), v: Hoehe, tiefe: in die Tuer hinein (Rueckseite)."""
    c, s = math.cos(theta), math.sin(theta)
    # Drehung um die senkrechte Achse bei x=SCHARNIER_X, zur Kamera hin.
    x = SCHARNIER_X + u * c + tiefe * s
    z = u * s - tiefe * c
    return projiziere(x, v, z)


def homographie(quelle, ziel):
    """Koeffizienten fuer PIL PERSPECTIVE: bildet Zielpunkte auf Quellpunkte ab."""
    a = []
    bv = []
    for (xs, ys), (xd, yd) in zip(quelle, ziel):
        a.append([xd, yd, 1, 0, 0, 0, -xs * xd, -xs * yd])
        a.append([0, 0, 0, xd, yd, 1, -ys * xd, -ys * yd])
        bv += [xs, ys]
    return np.linalg.solve(np.array(a, float), np.array(bv, float)).tolist()


def flaeche(bild: Image.Image, ecken_ziel, groesse) -> Image.Image:
    w, h = bild.size
    quelle = [(0, 0), (w, 0), (w, h), (0, h)]
    k = homographie(quelle, ecken_ziel)
    return bild.transform(groesse, Image.Transform.PERSPECTIVE, k, Image.Resampling.BICUBIC)


def abdunkeln(bild: Image.Image, f: float, waerme=(1.0, 0.93, 0.85)) -> Image.Image:
    a = np.asarray(bild).astype(np.float32)
    a[..., 0] *= f * waerme[0]
    a[..., 1] *= f * waerme[1]
    a[..., 2] *= f * waerme[2]
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), bild.mode)


def lichtschein(zeit: float) -> Image.Image:
    """Warmes Gold in der Oeffnung: stark, solange die Tuer aufgeht, am Ende nur ein Schimmer am Rand."""
    yy, xx = np.mgrid[0:H, 0:B].astype(np.float32)
    nx, ny = (xx - B / 2) / (B / 2), (yy - H / 2) / (H / 2)
    r = np.sqrt(nx**2 * 0.8 + ny**2)
    t = zeit / DAUER
    # Kern: hell in der Mitte, waehrend die Tuer schwingt; klingt danach aus.
    kern_staerke = 0.92 * max(0.0, 1 - max(0.0, (zeit - 0.55)) / 0.8) ** 1.6
    # Die ganze Oeffnung leuchtet erst golden (Licht faellt durch den Spalt), zur Mitte heller.
    kern = np.clip(1.3 - 0.55 * r, 0, 1) ** 1.2 * kern_staerke
    # Strahlen aus der Mitte
    phi = np.arctan2(ny, nx)
    strahlen = (0.5 + 0.5 * np.cos(phi * 9 + 0.6)) ** 6 * np.clip(1 - r * 0.7, 0, 1) * 0.35 * kern_staerke
    # Goldschimmer am Rand der Oeffnung (bleibt bis zum Schluss, leicht)
    rand_abst = np.minimum.reduce([xx, B - 1 - xx, yy, H - 1 - yy])
    rand = np.clip(1 - rand_abst / 46, 0, 1) ** 2 * (0.42 if t > 0.1 else 0.0)
    alpha = np.clip(kern + strahlen + rand, 0, 1)
    farbe = np.zeros((H, B, 4), np.float32)
    # innen fast weiss-gold, aussen tiefes Gold
    mix = np.clip(kern / 0.9, 0, 1)[..., None]
    gold = np.array([255, 178, 70], np.float32)
    hell = np.array([255, 238, 190], np.float32)
    farbe[..., :3] = gold * (1 - mix) + hell * mix
    farbe[..., 3] = alpha * 255
    return Image.fromarray(farbe.astype(np.uint8), 'RGBA')


def kante_x(zeit: float) -> float:
    """Wo die freie Tuerkante gerade im Bild steht (Mitte der Hoehe)."""
    th = math.radians(winkel(zeit))
    x, _ = punkt_auf_tuer(B - SCHARNIER_X, H / 2, 0, th)
    return x


class Teilchen:
    def __init__(self, art: str):
        self.art = art
        self.start = random.uniform(0.12, 0.75)
        self.leben = random.uniform(0.5, 0.85) if art == 'funke' else random.uniform(0.6, 1.0)
        w = random.uniform(0, 2 * math.pi)
        tempo = random.uniform(380, 900) if art == 'funke' else random.uniform(150, 380)
        # Die Funken kommen aus der Oeffnung: erst, wenn der Spalt da ist, und dort, wo er ist.
        self.start = random.uniform(0.3, 0.8)
        kante = kante_x(self.start)
        self.x0 = random.uniform(max(kante + 30, B * 0.3), B - 120)
        self.y0 = H / 2 + random.uniform(-220, 220)
        # Im letzten Bild ist die Oeffnung leer: jedes Teilchen ist bis 1,33 s verglueht.
        self.leben = min(self.leben, 1.33 - self.start)
        # eher nach vorn-rechts aus dem Spalt, spaeter rundum
        if kante > B * 0.5:
            w = random.uniform(-math.pi / 2, math.pi / 2)
        self.vx = math.cos(w) * tempo
        self.vy = math.sin(w) * tempo * 0.75 - (60 if art == 'funke' else 0)
        self.g = 260 if art == 'funke' else 40
        self.r0 = random.uniform(3.0, 6.0) if art == 'funke' else random.uniform(3, 7)
        self.wuchs = random.uniform(1.6, 3.2)  # fliegt nach vorn: wird groesser
        self.drall = random.uniform(-3, 3)

    def male(self, zeichner: ImageDraw.ImageDraw, zeit: float, s: int):
        t = (zeit - self.start) / self.leben
        if t <= 0 or t >= 1:
            return
        dt = zeit - self.start
        x = self.x0 + self.vx * dt + math.sin(dt * self.drall) * (20 if self.art == 'schnee' else 0)
        y = self.y0 + self.vy * dt + 0.5 * self.g * dt * dt
        r = self.r0 * (1 + (self.wuchs - 1) * t)
        a = math.sin(t * math.pi) ** 0.7
        if self.art == 'funke':
            farbe = (255, 226, 140, int(255 * a))
        else:
            farbe = (255, 255, 255, int(235 * a))
        zeichner.ellipse([(x - r) * s, (y - r) * s, (x + r) * s, (y + r) * s], fill=farbe)


TEILCHEN = [Teilchen('funke') for _ in range(70)] + [Teilchen('schnee') for _ in range(26)]


def teilchen_ebene(zeit: float) -> Image.Image:
    s = 1
    ebene = Image.new('RGBA', (B, H), (0, 0, 0, 0))
    zeichner = ImageDraw.Draw(ebene)
    for t in TEILCHEN:
        t.male(zeichner, zeit, s)
    # Glimmen: weichgezeichnete Kopie darunter
    glimmen = ebene.filter(ImageFilter.GaussianBlur(9))
    ga = np.asarray(glimmen).astype(np.float32)
    ga[..., 3] = np.clip(ga[..., 3] * 1.8, 0, 255)
    glimmen = Image.fromarray(ga.astype(np.uint8), 'RGBA')
    return Image.alpha_composite(glimmen, ebene)


def tuer_ebene(vorn: Image.Image, hinten: Image.Image, kante: Image.Image, theta_grad: float) -> Image.Image:
    groesse = (B * SS, H * SS)
    th = math.radians(theta_grad)
    breite = B - SCHARNIER_X
    ebene = Image.new('RGBA', groesse, (0, 0, 0, 0))

    def ecken(tiefe):
        p = [punkt_auf_tuer(0, 0, 0, th, tiefe), punkt_auf_tuer(breite, 0, 0, th, tiefe),
             punkt_auf_tuer(breite, H, 0, th, tiefe), punkt_auf_tuer(0, H, 0, th, tiefe)]
        return [(x * SS, y * SS) for x, y in p]

    if theta_grad < 90:
        # freie Kante (Stirnseite rechts) zuerst, dann die Vorderseite drueber
        if theta_grad > 1:
            k = [punkt_auf_tuer(breite, 0, 0, th, 0), punkt_auf_tuer(breite, 0, 0, th, DICKE),
                 punkt_auf_tuer(breite, H, 0, th, DICKE), punkt_auf_tuer(breite, H, 0, th, 0)]
            ebene = Image.alpha_composite(ebene, flaeche(kante, [(x * SS, y * SS) for x, y in k], groesse))
        licht = 1.0 - 0.45 * math.sin(th) ** 1.3  # dreht sich vom Licht weg
        ebene = Image.alpha_composite(ebene, flaeche(abdunkeln(vorn, licht) if licht < 0.999 else vorn, ecken(0), groesse))
    else:
        # Rueckseite: dunkel, liegt fast ganz links ausserhalb des Bildes
        ebene = Image.alpha_composite(ebene, flaeche(hinten, ecken(DICKE), groesse))
    return ebene.resize((B, H), Image.Resampling.LANCZOS)


def main():
    quelle = Image.open(sys.argv[1]).convert('RGBA').resize((B, H), Image.Resampling.LANCZOS)
    aus = Path(sys.argv[2])
    aus.mkdir(parents=True, exist_ok=True)
    vorn = quelle.crop((SCHARNIER_X, 0, B, H))
    hinten = abdunkeln(vorn.transpose(Image.Transpose.FLIP_LEFT_RIGHT), 0.42)
    # Stirnseite: ein Streifen vom linken Tuerrand, dunkler
    kante = abdunkeln(quelle.crop((0, 0, 40, H)), 0.55)
    # Scharnierleiste: die schmale Kante links, die immer stehen bleibt
    leiste = abdunkeln(quelle.crop((0, 0, SCHARNIER_X, H)), 0.7)
    for i in range(N):
        zeit = i / FPS
        bild = Image.new('RGBA', (B, H), (0, 0, 0, 0))
        if i > 0:
            bild = Image.alpha_composite(bild, lichtschein(zeit))
        bild = Image.alpha_composite(bild, tuer_ebene(vorn, hinten, kante, winkel(zeit)))
        stueck = Image.new('RGBA', (B, H), (0, 0, 0, 0))
        stueck.paste(leiste, (0, 0))
        bild = Image.alpha_composite(bild, stueck)
        if i > 0:
            bild = Image.alpha_composite(bild, teilchen_ebene(zeit))
        bild.save(aus / f'f{i:03d}.png')
        print(i, round(winkel(zeit), 1), flush=True)


if __name__ == '__main__':
    main()
