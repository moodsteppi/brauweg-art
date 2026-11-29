"""
Putzt den Alphakanal eines Konzeptbilds von codex.

  python putzen.py <roh.png> <sauber.png>

Zwei Macken, beide gemessen (docs/ASSETS-GOLF-NEU.md, Abschnitt 7):
  - Das Motiv hat teils Alpha 253 statt 255 -> ab 250 voll deckend.
  - Im leeren Hintergrund liegen einzelne Pixel mit Alpha 1. TripoSG und
    vorbereiten.py messen die Huelle aber an "Alpha > 0": Ein einziges solches
    Pixel in der Ecke, und das Motiv gilt als bildfuellend, wird also kleiner
    eingepasst und groeber rekonstruiert. Unter 24 gilt deshalb als leer;
    lose Flecken unter 0,05 % der Motivflaeche fliegen ganz raus.
"""
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

quelle, ziel = sys.argv[1], sys.argv[2]
bild = np.asarray(Image.open(quelle).convert("RGBA")).copy()
a = bild[..., 3].astype(np.float32)
a = np.where(a < 24, 0, np.clip(a * 255.0 / 250.0, 0, 255))
inseln, anzahl = ndimage.label(a > 0)
if anzahl > 1:
    flaechen = ndimage.sum(a > 0, inseln, index=np.arange(1, anzahl + 1))
    klein = np.where(flaechen < flaechen.max() * 0.0005)[0] + 1
    a[np.isin(inseln, klein)] = 0
bild[..., 3] = a.astype(np.uint8)
bild[a == 0, :3] = 0
Image.fromarray(bild).save(ziel)
z = np.where((a > 0).any(axis=1))[0]
s = np.where((a > 0).any(axis=0))[0]
print(f"[putzen] Motiv {s[-1] - s[0] + 1} x {z[-1] - z[0] + 1} px in {bild.shape[1]} x {bild.shape[0]}, "
      f"deckend {100 * (a == 255).mean():.0f} %, Inseln {anzahl}")
