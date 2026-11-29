"""Kontaktbogen: mehrere Bilder nebeneinander auf rotem Grund (Alpha-Pruefung).
  python bogen.py <ausgabe.png> <kante> <spalten> <bild>..."""
import sys
from PIL import Image
ziel, kante, spalten = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
bilder = sys.argv[4:]
zeilen = -(-len(bilder) // spalten)
bogen = Image.new("RGB", (spalten * kante, zeilen * kante), (200, 30, 30))
for i, pfad in enumerate(bilder):
    b = Image.open(pfad).convert("RGBA")
    b.thumbnail((kante, kante), Image.LANCZOS)
    bogen.paste(b, ((i % spalten) * kante + (kante - b.width) // 2, (i // spalten) * kante + (kante - b.height) // 2), b)
    a = Image.open(pfad).convert("RGBA").getchannel("A")
    ecken = [a.getpixel(p) for p in ((0, 0), (a.width - 1, 0), (0, a.height - 1), (a.width - 1, a.height - 1))]
    print(pfad.split("/")[-1], Image.open(pfad).size, "Ecken-Alpha", ecken, "max", a.getextrema()[1])
bogen.save(ziel)
