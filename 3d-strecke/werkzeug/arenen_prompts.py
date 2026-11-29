"""Bildzeilen fuer die Arenen von Tafelrunde, zweite Fassung (28.11.2026).

Die erste Fassung (grafik_prompts.py, SZENE) verlangte eine ruhige, fast leere
Mitte, damit die Waben lesbar bleiben. Ergebnis: vier Hintergruende, die im
Spiel wie "keine Arena" aussehen (Robin: "Was ist aus unseren Arenen
geworden?"). Diese Fassung bestellt echte Arenen: Rand rundum, Boden mit
Struktur, sichtbare Mittellinie zwischen den beiden Haelften. Die Waben legt
weiter der Code darueber, deshalb bleibt der Boden mittelhell und ohne
Muster, das wie ein Raster aussieht.

    python arenen_prompts.py <zielordner>
"""
import os
import sys

ziel = sys.argv[1]
os.makedirs(ziel, exist_ok=True)

EIN = ("Use your image generation tool to create exactly ONE image. Do not run shell commands and do not "
       "read files, just generate. The attached image is the style reference for rendering (materials, light, "
       "colours, friendliness).")
STIL = ("Style: match the attached Brauweg knight penguin reference in rendering — stylized 3D-rendered "
        "mobile game art, rich detail, soft gradients, warm light from the top left, not flat vector, not "
        "photorealistic. Original design for our own game. No characters, no people, no animals, no text, no "
        "letters, no numbers, no logo, no UI, no hexagons, no grid lines. FULL-BLEED opaque image, NO "
        "transparency.")

ARENA = ("Subject: a spectacular BATTLE ARENA for a cosy fantasy auto-battler mobile game, PORTRAIT 1024x1536, "
         "seen from above at a steep angle (about 65 degrees, nearly top-down, slight perspective). It must "
         "clearly read as an ARENA: a strong decorated border runs around ALL FOUR sides (walls, barriers or "
         "natural boundary, see theme), with corner towers or pillars and lights. Inside the border is one large "
         "fighting floor that fills about 70 % of the width and 75 % of the height. The floor has a real, "
         "detailed material texture of MEDIUM brightness and MEDIUM contrast (game pieces must still stand out "
         "on it), with subtle wear, cracks or scattered small details, but no tile pattern, no squares and no "
         "hexagons. A clearly visible but subtle CENTRE LINE crosses the floor horizontally exactly in the "
         "middle, and a soft round emblem marking sits on that line in the centre. The upper half and the "
         "lower half are the two opposing sides and are mirror images of each other, each with a gate or "
         "entrance in the middle of its short edge. Theme: {thema}")

THEMEN = {
    "arena-burghof": "a snowy castle tournament yard: grey cobblestone floor dusted with snow, crenellated stone "
                     "castle walls on all sides, blue-and-gold tournament banners, wooden jousting barriers, "
                     "burning torches and braziers, light snowfall glitter.",
    "arena-dorfplatz": "a sunny village fair arena: packed sand-and-grass floor, a ring of hay bales and a "
                       "low wooden fence, colourful pennant garlands strung across the corners, small market "
                       "stalls with striped awnings outside the fence, flower pots and barrels.",
    "arena-herbstwald": "an enchanted autumn forest arena: mossy earth floor with fallen orange-red leaves, a "
                        "ring of huge gnarled tree roots and standing stones as the border, glowing lanterns "
                        "hanging from branches, mushrooms and ferns, warm golden light beams.",
    "arena-vulkan": "a volcanic colosseum: dark basalt stone floor with faint warm glowing cracks, an obsidian "
                    "arena wall with glowing orange runes, a narrow lava moat outside the wall, fire braziers "
                    "on black pillars in the corners, warm orange glow, still friendly and cosy.",
    "arena-hafen": "a harbour pier arena: a big floor of warm wooden planks, rope railings and wooden posts "
                   "as the border, calm turquoise sea water visible outside, barrels, crates, fishing nets, "
                   "lanterns, a small lighthouse in one corner, sunny day.",
    "arena-kristall": "a crystal cave arena: smooth pale blue-violet stone floor with faint frost sparkles, a "
                      "border of big glowing blue and violet crystal clusters and icy rock walls, soft magical "
                      "light from the crystals, a few floating light motes.",
}

for name, thema in THEMEN.items():
    text = f"{EIN}\n\n{ARENA.format(thema=thema)}\n\n{STIL}\n"
    with open(os.path.join(ziel, f"{name}.prompt.txt"), "w", encoding="utf-8") as f:
        f.write(text)
    print(name)
