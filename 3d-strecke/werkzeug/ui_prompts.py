"""Bildzeilen fuer die eigene Spieloberflaeche von Tafelrunde (28.11.2026).

Robin: Arena, Bank, Timer, Namen, Lebensanzeigen sehen "noch so KI-generiert
flau" aus, es braucht eigene Grafiken. Stilvorlage ist NICHT der Pinguin,
sondern die Holz-und-Messing-Teile der Startseite (stilprobe/ui/vorlage-ui.png),
damit Tafelrunde zur App passt.

    python ui_prompts.py <zielordner>
"""
import os
import sys

ziel = sys.argv[1]
os.makedirs(ziel, exist_ok=True)

EIN = ("Use your image generation tool to create exactly ONE image. Do not run shell commands and do not "
       "read files, just generate. The attached image shows UI pieces of our game (dark polished wood with "
       "brass and gold trim, rivets, soft highlights). Match exactly that material, colour palette, lighting "
       "and level of detail.")
STIL = ("Style: hand-painted stylized mobile game UI asset, crisp clean edges, readable at small size, warm "
        "light from the top left, subtle drop shadow inside the asset only. Original design for our own game. "
        "Real TRANSPARENT background with alpha channel — no checkerboard, no scene, no floor. No text, no "
        "letters, no numbers, no logo, no icons unless asked. One single asset, centered, filling the canvas "
        "with a small margin, viewed straight from the front (flat UI element, no perspective).")

TEILE = {
    "ui-spielerschild": "A WIDE player name plate for the top bar of a game, ratio about 2.6:1 (e.g. 1024x400). "
                        "Left: a round brass medallion socket (empty dark inner circle, for a portrait). Right "
                        "of it: a dark polished wooden plaque with a thin brass rim and small rivets, plain and "
                        "empty in the middle so a name and a small heart count can be written on it later. "
                        "Rounded ends. Calm, elegant, not busy.",
    "ui-timer": "A round countdown medallion, square canvas 1024x1024: a thick polished gold ring with fine "
                "engraved ticks around it like a clock dial, small hourglass ornament at the top, the inner "
                "disc is dark smooth enamel (deep blue-green) and completely EMPTY for a number.",
    "ui-bank": "A long horizontal wooden weapon rack / bench shelf seen straight from the front, very wide ratio "
               "about 7:1 (e.g. 1536x220): one thick dark polished wooden plank with brass corner caps and "
               "rivets, the top surface slightly visible, two small iron brackets underneath. No objects on it. "
               "Plain and continuous so it can be stretched in width.",
    "ui-balken": "A small horizontal life bar FRAME for a game unit, ratio about 6:1 (e.g. 768x128): a thin "
                 "brass/gold frame with tiny rounded caps at both ends and a thin dark inner groove; the INNER "
                 "area of the bar is fully TRANSPARENT (alpha 0) so a coloured fill can show through. Very "
                 "clean, readable at 40 pixels wide.",
    "ui-plakette": "A horizontal info plaque for a resource bar, ratio about 4:1 (e.g. 1024x256): dark polished "
                   "wood with a brass rim, slightly rounded corners, four tiny rivets, empty in the middle. "
                   "Smaller and simpler than a sign.",
    "ui-knopf-rund": "A round game button medallion, square 1024x1024: polished gold rim with a few engraved "
                     "notches, the inner disc is glossy dark green enamel, completely EMPTY (no symbol), soft "
                     "bevel, slight shine at the top.",
    "ui-wimpel": "A horizontal cloth banner ribbon with forked ends for a team name, ratio about 4:1 (e.g. "
                 "1024x256): rich deep red fabric with thin gold edge stitching and soft folds, hanging from a "
                 "small brass rod at the top, plain and EMPTY in the middle for a name.",
    "ui-wimpel-blau": "A horizontal cloth banner ribbon with forked ends for a team name, ratio about 4:1 (e.g. "
                      "1024x256): rich deep royal blue fabric with thin gold edge stitching and soft folds, "
                      "hanging from a small brass rod at the top, plain and EMPTY in the middle for a name.",
}

for name, teil in TEILE.items():
    text = f"{EIN}\n\nSubject: {teil}\n\n{STIL}\n"
    with open(os.path.join(ziel, f"{name}.prompt.txt"), "w", encoding="utf-8") as f:
        f.write(text)
    print(name)
