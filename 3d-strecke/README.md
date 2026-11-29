# 3d-strecke — lokale Grafikstrecke für die 3D-Umbauten

Hier liegen die **Skripte**, mit denen Tafelrunde neu und Golf neu ihre
Modelle bekommen haben: Konzeptbild per Codex (ChatGPT-Bildmodell), Form mit
TripoSG, Farbe aus Konzept und TripoSR, Export mit Blender. Alles läuft auf
dem eigenen PC, je Modell 0 € und rund 4–5 Minuten Grafikkarte.

Die Skripte liegen hier, weil sie sonst nur auf einem einzigen PC lagen: Der
Arbeitsordner `packages/client/art/` im Hauptrepo ist gitignored, und die
Werkzeuge stehen außerhalb jedes Repos unter `D:\Claude\tools\3d-lokal`.
Gewichte, venvs, Zwischenstände und fertige Modelle gehören **nicht** hierher.

Ausführlich: im Hauptrepo `docs/ASSETS-TAFELRUNDE-NEU.md` (Abschnitt 1 und
„Nachtest“: Einrichtung, Lizenzen) und `docs/ASSETS-GOLF-NEU.md` (Abschnitt 8:
der Weg je Teil, Konvention der Modelle).

---

## Was hier liegt

| Ordner | Inhalt | gehört auf dem PC nach |
| --- | --- | --- |
| `werkzeug/` | TripoSG-Lauf, Färben, Riggen (Pinguin-Skelett), Vorschau, Prompts von Tafelrunde | `D:\Claude\tools\3d-lokal\werkzeug` |
| `constraints-sg.txt` | feste Versionen für das venv von TripoSG (Torch 2.5.1+cu124, numpy<2) | `D:\Claude\tools\3d-lokal\` |
| `patches/` | zwei kleine Windows-Korrekturen an TripoSR (PyMCubes statt torchmcubes) und eine an TripoSG, dazu der Commit, auf dem sie sitzen | auf die geklonten Repos anwenden |
| `golf-neu/modelle/` | die Strecke je Teil: `konzept.sh`, `teil.sh`, `alle.sh`, `putzen.py`, `verkleinern.py`, `faerben.py`, `web_export.py`, `vorschau.py`, `pruefen.mjs`, `pinguin.sh`, Bildzeilen in `prompts/` | `brauweg/packages/client/art/golf-neu/modelle/` |
| `golf-neu/kurse/` | dieselbe Strecke für mehrere Kurse (`modelle.sh`), Kacheln, Panoramen, Titelbilder (`werkzeug/`), Teilelisten und Bildzeilen je Kurs | `brauweg/packages/client/art/golf-neu/kurse/` |

Für ein neues Spiel kopierst du `golf-neu/` nach
`packages/client/art/<spiel>-neu/` und tauschst Teileliste und Bildzeilen aus.
Die Pfade in den Skripten gehen von `D:\Claude\tools\3d-lokal` und
`D:\Claude\Repos\moodsteppi\brauweg` aus. Liegt es bei dir woanders, setzt
`WERK=<pfad>` den Werkzeugordner.

## Einrichtung in Kürze

1. NVIDIA-Grafikkarte mit mindestens 8 GB, Python 3.11, Git Bash, Node.js.
2. `D:\Claude\tools\3d-lokal` anlegen, Blender 4.5 LTS als Zip dorthin entpacken.
3. TripoSR und TripoSG von GitHub dorthin klonen, auf den Commit aus
   `patches/*-stand.txt` stellen und die Patches anwenden:
   `git apply ../patches/triposr-windows.patch`.
4. Zwei **getrennte** venvs: `venv` für TripoSR, `venv-sg` für TripoSG mit
   `pip install -c constraints-sg.txt …`. Ein gemeinsames venv hat pip schon
   einmal auf eine CPU-Torch gesetzt.
5. `HF_HOME` auf `3d-lokal\hf-cache` setzen; die Gewichte (rund 9 GB) kommen
   beim ersten Lauf von selbst.
6. `codex login` mit dem ChatGPT-Konto, für die Konzeptbilder.
7. Probelauf: `bash teil.sh fass` und die Vorschau unter `vorschau/` ansehen.

**Lizenzen:** TripoSG und TripoSR sind MIT. Den Hintergrund-Entferner RMBG-1.4
aus TripoSG nicht benutzen (nur nicht-kommerziell). TRELLIS und Hunyuan3D
sind aus Lizenzgründen raus.

**Grafikkarte teilen:** `golf-neu/kurse/modelle.sh` legt vor jedem Teil
`3d-lokal/GPU.lock` an, damit sich zwei Sitzungen abwechseln. Nicht zocken,
während Modelle laufen.
