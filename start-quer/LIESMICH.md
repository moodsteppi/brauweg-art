# Start am PC: die Stube in der Breite

Ausgeliefert als `packages/client/public/start/gruppe/buehne-regal(-weihnacht)-quer.webp` im Hauptrepo (09.12.2026).

- `erzeugt-*.png` — so kam es aus Codex (1672 × 941). Vorlage war das Hochformatbild `buehne-regal(-weihnacht).webp`, die Aufträge stehen in `auftrag-*.txt`.
- `buehne-regal(-weihnacht)-quer.png` — die Montage (2676 × 1544). Das erzeugte Bild ist so vergrößert, dass das Hochformatbild 1:1 hineinpasst. Das Original ist pixelgleich in die Mitte gesetzt (x 826, unten bündig, 90 px weiche Kante), und die Seiten sind abgedunkelt, weil dort Knöpfe liegen.
- `montage.mjs` — so entsteht die Montage. Aufruf aus `~/bildwerkzeug`, dort liegt sharp: `node montage.mjs <erzeugt.png> <original.png> <ziel.png>`. Danach auf 2676 Breite mittig zuschneiden und mit `wandeln.mjs … szene` wandeln.

**Wird das Hochformatbild geändert, muss die Montage neu laufen.** Sonst sitzt die Mitte nicht mehr pixelgleich, und am PC sieht man eine Naht.
