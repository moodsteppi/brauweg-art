"""
Tauscht die eingebetteten Texturen einer .glb gegen kleinere JPEGs.

  python glb_textur.py <ein.glb> <aus.glb> [--kante 1024] [--max-kb 900]

WARUM: riggen.py (Tafelrunde) bettet die 2048er-PNG ein, das Modell wiegt
dann 4-7 MB. Fuer die Bildfolgen der Tafelrunde ist das egal, die .glb wird
dort nie ausgeliefert. Der Golf-Pinguin steht dagegen live in der Buehne.
Statt das Modell noch einmal durch Blender zu schicken (und Skelett und
Bewegungen dabei neu abzutasten), wird nur der Bildblock in der Datei
ersetzt - alles andere bleibt Byte fuer Byte gleich.
"""
import argparse
import io
import json
import struct

from PIL import Image

a = argparse.ArgumentParser()
a.add_argument("ein")
a.add_argument("aus")
a.add_argument("--kante", type=int, default=1024)
a.add_argument("--max-kb", type=float, default=900)
args = a.parse_args()

roh = open(args.ein, "rb").read()
assert roh[:4] == b"glTF", "kein glb"
json_laenge = struct.unpack_from("<I", roh, 12)[0]
gltf = json.loads(roh[20:20 + json_laenge])
bin_anfang = 20 + json_laenge + 8
daten = roh[bin_anfang:bin_anfang + struct.unpack_from("<I", roh, 20 + json_laenge)[0]]
bild_sichten = {b["bufferView"]: b for b in gltf.get("images", [])}


def bauen(kante, guete):
    block = bytearray()
    sichten = []
    for nr, sicht in enumerate(gltf["bufferViews"]):
        anfang = sicht.get("byteOffset", 0)
        stueck = daten[anfang:anfang + sicht["byteLength"]]
        if nr in bild_sichten:
            bild = Image.open(io.BytesIO(stueck)).convert("RGB")
            if max(bild.size) > kante:
                bild = bild.resize((kante, kante), Image.LANCZOS)
            puffer = io.BytesIO()
            bild.save(puffer, "JPEG", quality=guete, optimize=True, subsampling=0 if guete >= 88 else 2)
            stueck = puffer.getvalue()
        while len(block) % 4:
            block.append(0)
        sichten.append({**sicht, "byteOffset": len(block), "byteLength": len(stueck)})
        block += stueck
    while len(block) % 4:
        block.append(0)
    neu = json.loads(json.dumps(gltf))
    neu["bufferViews"] = sichten
    neu["buffers"][0]["byteLength"] = len(block)
    for b in neu.get("images", []):
        b["mimeType"] = "image/jpeg"
    kopf = json.dumps(neu, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    kopf += b" " * (-len(kopf) % 4)
    gesamt = 12 + 8 + len(kopf) + 8 + len(block)
    return (b"glTF" + struct.pack("<II", 2, gesamt) + struct.pack("<I", len(kopf)) + b"JSON" + kopf
            + struct.pack("<I", len(block)) + b"BIN\x00" + bytes(block))


for kante, guete in [(args.kante, 90), (args.kante, 82), (args.kante, 72), (args.kante * 3 // 4, 85), (args.kante // 2, 88)]:
    aus = bauen(kante, guete)
    if len(aus) / 1000 <= args.max_kb:
        break
open(args.aus, "wb").write(aus)
print(f"[glb_textur] {len(roh) / 1000:.0f} kB -> {len(aus) / 1000:.0f} kB, Textur {kante} px JPEG q{guete}")
