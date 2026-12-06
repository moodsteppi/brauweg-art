"""Nähte messen: Kantenabstand (Spalte 0 gegen letzte, Zeile 0 gegen letzte)
gegen den mittleren Abstand benachbarter Spalten/Zeilen im Inneren.
Faktor über 3 sieht man als Linie (CLAUDE.md)."""
import sys, numpy as np
from PIL import Image

def faktor(p):
    a = np.asarray(Image.open(p).convert('RGB')).astype(np.float32)
    innen_x = np.abs(np.diff(a, axis=1)).mean()
    innen_y = np.abs(np.diff(a, axis=0)).mean()
    kante_x = np.abs(a[:, 0] - a[:, -1]).mean()
    kante_y = np.abs(a[0] - a[-1]).mean()
    return kante_x / innen_x, kante_y / innen_y

for p in sys.argv[1:]:
    fx, fy = faktor(p)
    print(f'{p}: links/rechts {fx:.1f}  oben/unten {fy:.1f}')
