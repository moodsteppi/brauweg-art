"""Zwei Panoramastreifen aus je zwei codex-Bildern (links + Fortsetzung rechts).

- L und R werden über `UEBER` Pixel weich überblendet.
- Ausgeschnitten wird ein Band mit dem Horizont bei 45 % seiner Höhe; Endmaß
  3378 x 760. Die Bühne rechnet die Zylinderhöhe aus dem Seitenverhältnis
  (Umgebung.tsx), 760 statt 639 macht das Panorama nur etwas höher.
- Die Bühne spiegelt jeden Streifen (MirroredRepeat): Rechts trifft ein
  Streifen auf sich selbst, links trifft Streifen 2 auf Streifen 1. Deshalb
  wird der linke Rand von Streifen 2 in den von Streifen 1 übergeblendet.
Aufruf: python panorama.py <kurs> <horizont-y im 1024er Bild> <zielordner>"""
import sys, numpy as np
from PIL import Image

UEBER = 160
B, H = 3378, 760
kurs, horizont, ziel = sys.argv[1], int(sys.argv[2]), sys.argv[3]

def lade(n):
    return np.asarray(Image.open(f'roh/pan-{kurs}-{n}.png').convert('RGB').resize((1536, 1024), Image.LANCZOS)).astype(np.float32)

def streifen(nr):
    l, r = lade(f'{nr}-L'), lade(f'{nr}-R')
    w = 1536 * 2 - UEBER
    out = np.zeros((1024, w, 3), np.float32)
    out[:, :1536] = l
    t = np.linspace(0, 1, UEBER)[None, :, None]
    t = t * t * (3 - 2 * t)
    out[:, 1536 - UEBER:1536] = l[:, 1536 - UEBER:] * (1 - t) + r[:, :UEBER] * t
    out[:, 1536:] = r[:, UEBER:]
    hoch = round(w * H / B)
    y0 = max(0, min(1024 - hoch, round(horizont - 0.45 * hoch)))
    band = out[y0:y0 + hoch]
    return np.asarray(Image.fromarray(band.astype(np.uint8)).resize((B, H), Image.LANCZOS)).astype(np.float32)

s1, s2 = streifen(1), streifen(2)
# An der Naht sollen beide linken Ränder möglichst nur Himmel und Wolken
# zeigen; steht bei Streifen 1 links ein großes Motiv, wird er gespiegelt.
if len(sys.argv) > 4 and 'spiegeln1' in sys.argv[4:]:
    s1 = s1[:, ::-1].copy()
RAND = 90
t = np.linspace(0, 1, RAND)[None, :, None]
t = t * t * (3 - 2 * t)
s2[:, :RAND] = s1[:, :RAND] * (1 - t) + s2[:, :RAND] * t
for nr, s in [(1, s1), (2, s2)]:
    Image.fromarray(np.clip(s, 0, 255).astype(np.uint8)).save(f'{ziel}/panorama-{nr}.png')
print('fertig', ziel)
