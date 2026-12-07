# Prüft die Rohbilder (Alpha-Ecken, Größe) und baut ein Übersichtsblatt auf Rot und Weiß.
import glob, os
from PIL import Image, ImageDraw

W = 'D:/Claude/entwuerfe/kisten'
dateien = sorted(glob.glob(f'{W}/roh/*.png'))
kachel = 220
spalten = 6
zeilen = (len(dateien) + spalten - 1) // spalten
blatt = Image.new('RGB', (spalten * kachel * 2, zeilen * (kachel + 22)), (30, 30, 30))
d = ImageDraw.Draw(blatt)
for i, f in enumerate(dateien):
    name = os.path.basename(f)[:-4]
    im = Image.open(f).convert('RGBA')
    w, h = im.size
    ecken = [im.getpixel(p)[3] for p in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]]
    deckend = name.startswith('buehne')
    ok = deckend or max(ecken) == 0
    print(f'{name:28s} {w}x{h} Ecken-Alpha {ecken} {"OK" if ok else "PRUEFEN"}')
    x, y = (i % spalten) * kachel * 2, (i // spalten) * (kachel + 22)
    for k, farbe in enumerate([(200, 30, 30, 255), (255, 255, 255, 255)]):
        bg = Image.new('RGBA', (w, h), farbe)
        bg.alpha_composite(im)
        bg.thumbnail((kachel, kachel))
        blatt.paste(bg.convert('RGB'), (x + k * kachel, y))
    d.text((x + 4, y + kachel + 4), name + ('' if ok else '  !ALPHA'), fill=(255, 230, 150))
blatt.save(f'{W}/log/uebersicht.jpg', quality=85)
print('Blatt:', f'{W}/log/uebersicht.jpg')
