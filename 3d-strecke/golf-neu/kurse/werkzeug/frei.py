"""Kurssymbole freistellen (ohne OpenCV, nur PIL + numpy): vom Rand aus per
Flutfüllung alles nahe am Hellgrau weg, weiche Kante, Grauschleier im Saum
herausrechnen, dann in 256² mit derselben Motivgröße wie die alten Symbole."""
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter

def frei(quelle, ziel, tol, kante):
    im = np.asarray(Image.open(quelle).convert('RGB')).astype(np.float32)
    h, w, _ = im.shape
    rand = np.concatenate([im[0], im[-1], im[:, 0], im[:, -1]])
    bg = np.median(rand, axis=0)
    dist = np.sqrt(((im - bg) ** 2).sum(-1))
    maske = Image.fromarray(np.where(dist < tol, 255, 0).astype(np.uint8)).copy()  # sonst schreibgeschützt (teilt den numpy-Speicher)
    for x, y in [(x, 0) for x in range(0, w, 8)] + [(x, h - 1) for x in range(0, w, 8)] + [(0, y) for y in range(0, h, 8)] + [(w - 1, y) for y in range(0, h, 8)]:
        if maske.getpixel((x, y)) == 255:
            ImageDraw.floodfill(maske, (x, y), 128)
    hinter = np.asarray(maske) == 128
    figur = Image.fromarray(np.where(hinter, 0, 255).astype(np.uint8))
    # Löcher und Krümel: schließen, dann öffnen
    figur = figur.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5))
    figur = figur.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))
    alpha = np.asarray(figur.filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) / 255
    a3 = np.maximum(alpha[..., None], 0.05)
    rein = np.clip((im - (1 - a3) * bg) / a3, 0, 255)
    rgb = np.where(alpha[..., None] < 0.99, rein, im)
    out = np.dstack([rgb, alpha * 255]).astype(np.uint8)
    ys, xs = np.where(alpha > 0.1)
    bild = Image.fromarray(out, 'RGBA').crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    f = kante / max(bild.size)
    bild = bild.resize((round(bild.size[0] * f), round(bild.size[1] * f)), Image.LANCZOS)
    leer = Image.new('RGBA', (256, 256), (0, 0, 0, 0))
    leer.paste(bild, ((256 - bild.size[0]) // 2, (256 - bild.size[1]) // 2))
    leer.save(ziel)

frei(sys.argv[1], sys.argv[2], float(sys.argv[3]), int(sys.argv[4]))
