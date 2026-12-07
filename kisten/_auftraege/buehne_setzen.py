# Setzt den Originalteil der Bühne (1024 x 1110) exakt oben auf die von codex verlängerte Fassung
# und blendet die Naht weich über. So bleiben Raum und Bühne pixelgenau, wo der Code die Pinguine setzt.
import sys
from PIL import Image

W = 'D:/Claude/entwuerfe/kisten'
UEBERGANG = 90  # px weiche Naht oberhalb von 1110
for name, vorlage in [('buehne-regal', 'buehne.png'), ('buehne-regal-weihnacht', 'buehne-weihnacht.png')]:
    import os, shutil
    roh_codex = f'{W}/log/{name}-codex.png'
    if not os.path.exists(roh_codex):
        shutil.copy(f'{W}/roh/{name}.png', roh_codex)
    neu = Image.open(roh_codex).convert('RGB')
    neu = neu.resize((1024, round(neu.height * 1024 / neu.width)), Image.LANCZOS)
    if neu.height < 1400:
        print(name, 'zu kurz:', neu.size); continue
    neu = neu.crop((0, 0, 1024, min(neu.height, 1536)))
    alt = Image.open(f'{W}/vorlagen/{vorlage}').convert('RGB')
    maske = Image.new('L', alt.size, 255)
    for y in range(alt.height - UEBERGANG, alt.height):
        a = round(255 * (alt.height - y) / UEBERGANG)
        maske.paste(a, (0, y, alt.width, y + 1))
    neu.paste(alt, (0, 0), maske)
    neu.save(f'{W}/roh/{name}.png')
    print(name, 'gesetzt', neu.size)
