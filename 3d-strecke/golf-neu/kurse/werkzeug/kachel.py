"""Kachelbar machen: erst den Ausschnitt suchen, dessen Gegenkanten am besten
zusammenpassen (bei Mustern wie Basaltsechsecken trifft das die Periode), dann
nur falls nötig ein schmaler Überblendrand mit der halb verschobenen Kopie.
Aufruf: python kachel.py quelle.png ziel.png [rand=0.06]"""
import sys, numpy as np
from PIL import Image

def bester_schnitt(a, achse):
    # a: H x W x 3; achse 1 = Spalten vergleichen
    b = a if achse == 1 else a.transpose(1, 0, 2)
    n = b.shape[1]
    innen = np.abs(np.diff(b, axis=1)).mean()
    spalten = b.transpose(1, 0, 2).reshape(n, -1)
    best = (1e9, 0, n)
    for s in range(int(n * 0.72), n - 1, 2):
        for x0 in range(0, n - s, 3):
            d = np.abs(spalten[x0] - spalten[x0 + s]).mean() / innen
            if d < best[0]:
                best = (d, x0, s)
    return best

def faktor(a):
    ix = np.abs(np.diff(a, axis=1)).mean(); iy = np.abs(np.diff(a, axis=0)).mean()
    return np.abs(a[:, 0] - a[:, -1]).mean() / ix, np.abs(a[0] - a[-1]).mean() / iy

quelle, ziel = sys.argv[1], sys.argv[2]
rand = float(sys.argv[3]) if len(sys.argv) > 3 else 0.06
a = np.asarray(Image.open(quelle).convert('RGB')).astype(np.float32)
dx, x0, sx = bester_schnitt(a, 1)
dy, y0, sy = bester_schnitt(a, 0)
bild = Image.fromarray(a.astype(np.uint8)).crop((x0, y0, x0 + sx, y0 + sy)).resize((1024, 1024), Image.LANCZOS)
b = np.asarray(bild).astype(np.float32)
vorher = faktor(b)
if max(vorher) > 2.0 and rand > 0:
    n = 1024
    t = np.linspace(0, 1, n)
    rampe = np.clip(np.minimum(t, 1 - t) / rand, 0, 1)
    rampe = rampe * rampe * (3 - 2 * rampe)
    m = np.minimum.outer(rampe, rampe)[..., None]
    b = m * b + (1 - m) * np.roll(b, (n // 2, n // 2), axis=(0, 1))
nachher = faktor(b)
Image.fromarray(np.clip(b, 0, 255).astype(np.uint8)).save(ziel)
print(f'{quelle}: Schnitt x{x0}+{sx} y{y0}+{sy} (Kante {dx:.1f}/{dy:.1f}) -> Faktor {vorher[0]:.1f}/{vorher[1]:.1f} -> {nachher[0]:.1f}/{nachher[1]:.1f}')
