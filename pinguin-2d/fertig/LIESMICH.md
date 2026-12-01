# Startbühne 2D – Lieferung für Tom (01.12.2026)

Nach `docs/` Bestellung „Startbühne in 2D statt 3D“. Alle Dateien 1200 × 1500 PNG mit echtem Alpha, Ecken leer.

| Ordner | Inhalt |
| --- | --- |
| `basis/` | stand, winken, jubeln, lachen, daumen, tanzen, verbeugen, schneeball (nackt) |
| `teile/` | kappe, brille, muenze – je eine Ebene, passt auf alle Basis-Posen außer verbeugen |
| `eisvogel/ robin/ mia/ tom/ lea/ jonas/` | stand, winken, jubeln (feste Ausstattung) |

Regeln eingehalten:
- Füße: Unterkante bei y = 1410 in **allen** Dateien (±0 px nach Einpassung).
- Basis-Posen: Kopf per Bildabgleich auf `basis/stand` ausgerichtet, Kopfoberkante y ≈ 160, Bauchmitte x = 600 (stand).
- Skins: Fußmitte bei x = 600. Hohe Kopfbedeckungen (eisvogel Zylinder, lea Bommel, jonas Feder) passen nur mit leicht kleinerer Figur aufs Blatt; je Skin sind alle Posen gleich groß gehalten.
- WebP-Probe (900 px Höhe, q88): 43–104 kB je Pose, alle ≤ 120 kB.

Hinweis: `schneeball` hält den Ball vom Betrachter aus links. Abnahmebilder: `../abnahme-ueberlagerung.png`, `../abnahme-teile.png`, `../bogen-skins.png`.
Entstehung: Codex Imagegen (`../erzeugen.mjs`), Einpassen `../einpassen.mjs`, Säubern `../saeubern.mjs`, Prüfung `../abnahme.mjs`. Rohbilder in `../roh/`.
