# Malaufträge für die Kisten-Bildbestellung (docs/ASSETS-KISTEN.md, Niklas, 07.12.2026).
# Ohne die vier vorhandenen Kistenarten; "schliesst" entfällt (Leuchten per Code).
import json, os

V = 'D:/Claude/entwuerfe/kisten/vorlagen/'
ALPHA = ('Freigestellt mit echtem transparentem Hintergrund (Alphakanal): kein Schachbrettmuster, '
         'kein Boden, kein Schatten nach außen, kein Rahmen um das Bild. Kein Text, keine Buchstaben, '
         'keine Zahlen. Quadratisch.')
STIL = ('Stil exakt wie die Vorlage: polierter, stilisierter 3D-Look mit warmem, gemaltem Anstrich, '
        'kräftige, leicht runde Formen, satte Farben, Licht von oben links, weiche Schatten im Objekt. '
        'Handyspiel, kein Fotorealismus.')
VORSPANN = 'Erzeuge mit deinem Bildwerkzeug genau EIN Bild. Antworte danach nur mit "fertig". '

jobs = []
def job(name, vorlagen, text, gross='quadratisch 1024 x 1024'):
    jobs.append({'name': name, 'vorlagen': [V + v for v in vorlagen],
                 'prompt': f'{VORSPANN}Format: {gross}. {text} {STIL}'})

# 1. Tageskiste
TAG = ('Tageskiste: grünes Holz mit Goldkanten, eine rote Schleife über dem Deckel, an der ein kleines '
       'Pergament mit rotem Siegel hängt (ohne Schrift). Sie soll „Belohnung für heute“ sagen. '
       'Gleiche Grundform, Blickwinkel, Licht und Größe im Bild wie die Vorlage-Holztruhe.')
job('kiste-tag', ['truhe-holz.png'],
    f'Male eine geschlossene Schatzkiste für ein Handyspiel. {TAG} Schloss zu, kein Inhalt sichtbar. '
    f'Die Kiste füllt etwa 70 % der Bildbreite, mittig, unten 8 % Luft. {ALPHA}')
job('kiste-tag-offen', ['truhe-holz.png'],
    f'Male dieselbe Kiste wie beschrieben, aber geöffnet. {TAG} Derselbe Blickwinkel, der Korpus an exakt '
    f'derselben Stelle, der Deckel nach hinten offen, die Kiste innen LEER, ein warmer goldener Lichtschein '
    f'steigt aus dem Inneren. Die Kiste füllt etwa 70 % der Bildbreite, mittig, unten 8 % Luft. {ALPHA}')

# 2. Leerer Kistenplatz
job('kistenplatz-leer', ['truhe-holz.png'],
    'Male eine leere, flache Mulde in einem Holzregal, von vorn leicht oben gesehen: dunkler Holzrahmen '
    'mit Messingecken, innen dunkler Filzboden. Darin ein gestrichelter, nur angedeuteter Umriss einer '
    'Kiste, wie eingeritzt. Sie steht an der Stelle einer Kiste und darf nicht größer wirken als die '
    'Vorlage-Truhe (etwa 70 % der Bildbreite). ' + ALPHA)

# 3./5. Teile und Joker
PUZZLE = 'ein Puzzleteil mit einer Nase oben und rechts und einer Einbuchtung links und unten'
for stufe, farbe, zusatz in [('selten', 'Blau', 'schlicht, ohne Verzierung'),
                             ('episch', 'Lila', 'mit goldener Ziernaht und einem kleinen aufgestickten Stern'),
                             ('legendaer', 'Gold-Orange', 'mit goldener Ziernaht, drei aufgestickten Sternen und leichtem Glitzern am Rand')]:
    job(f'teil-{stufe}', ['truhe-gold.png'],
        f'Male einen Stoff-Flicken in der Form {PUZZLE}, Farbe {farbe}, {zusatz}, mit sichtbarer Ziernaht am '
        f'Rand. Er steht für „ein Stück von einem Skin“. Mittig, etwa 75 % der Fläche, von vorn, leicht '
        f'plastisch. Muss auch bei 24 Pixeln noch klar erkennbar sein. {ALPHA}')
for stufe, farbe in [('selten', 'Blau-Silber'), ('episch', 'Lila-Metall'), ('legendaer', 'Gold')]:
    job(f'joker-{stufe}', ['truhe-gold.png'],
        f'Male dasselbe Puzzleteil ({PUZZLE}), aber aus glänzendem Metall in {farbe} statt Stoff, mit einem '
        f'Regenbogen-Schimmer an den Kanten und einem eingeprägten Stern in der Mitte. Es soll wie die '
        f'wertvollere Version eines Stoff-Puzzleteils wirken. Kein Buchstabe J. Mittig, etwa 75 % der Fläche. {ALPHA}')

# 4. Emote-Teil
job('teil-emote', ['emote-prusten.png'],
    f'Male einen runden Stoff-Flicken in Puzzle-Form (rund mit einer Nase oben und rechts), Farbe Türkis, '
    f'mit Ziernaht am Rand und einem aufgestickten, lachenden Pinguingesicht in der Mitte (Pinguin wie in der '
    f'Vorlage, aber gestickt). Mittig, etwa 75 % der Fläche. {ALPHA}')

# 6. Boost-Karten
KARTE = ('Male eine Spielkarte im Hochformat 2:3 für ein Handyspiel. Kartenrahmen: dunkles Nachtblau, schmaler '
         'goldener Rand, abgerundete Ecken, oben eine leere goldene Zierleiste (OHNE Schrift, dort setzt die App '
         'den Namen). Mittig ein großes Symbol, darunter etwa 25 % der Kartenhöhe ruhig und leer (dort steht '
         'später Text). Die Karte füllt das Bild bis auf einen schmalen transparenten Rand. Außerhalb der Karte '
         'transparenter Hintergrund (Alphakanal), kein Schachbrettmuster. Keine Zahlen, kein „x2“, keine Buchstaben. '
         'Symbol: ')
for name, symbol in [('boost-xp', 'ein grün leuchtender Stern mit zwei Pfeilen nach oben'),
                     ('boost-muenzen', 'zwei übereinanderliegende Goldmünzen, eine mit Pik-Prägung, ohne Zahlwert'),
                     ('boost-manufaktur-schub', 'ein Zahnrad mit einem gelben Blitz davor'),
                     ('boost-manufaktur-ertrag', 'eine Sanduhr, aus der kleine Spielkarten statt Sand fallen'),
                     ('boost-siedler-eile', 'ein Holzhammer mit Bewegungslinien vor einem kleinen Fachwerkhaus'),
                     ('boost-startschild', 'ein runder Ritterschild mit blauem Schimmer'),
                     ('boost-zweites-leben', 'eine weiße Feder mit einem kleinen roten Herz')]:
    job(name, ['truhe-gold.png'], KARTE + symbol + '.', gross='Hochformat 1024 x 1536')

# 7. Bühnen-Hintergrund (Oberteil setzen wir danach selbst exakt auf)
BUEHNE = ('Verlängere dieses Bild nach unten auf das Hochformat 1024 x 1536. Der obere Teil bleibt exakt wie die '
          'Vorlage (gleicher Raum, gleiches Licht, gleiche runde Bühne an derselben Stelle und in derselben Größe). '
          'Unten geht die Vorderkante der runden Holzbühne in einen ruhigen, warmen Holzdielenboden über. Darauf steht '
          'über die ganze Breite ein langes, schlichtes Holzregalbrett mit geschnitzten Pik-Konsolen wie in der zweiten '
          'Vorlage. Auf dem Brett und 200 Pixel darüber bleibt alles leer: keine Gegenstände, keine Deko, keine Geschenke. '
          'Der Boden läuft am unteren Rand weich ins Dunkle aus. Gleicher Malstil, deckend (kein transparenter '
          'Hintergrund), kein Text.')
job('buehne-regal', ['buehne.png', 'regal-brett.png'], BUEHNE, gross='Hochformat 1024 x 1536')
job('buehne-regal-weihnacht', ['buehne-weihnacht.png', 'regal-brett.png'], BUEHNE, gross='Hochformat 1024 x 1536')

# 8. Emotes
for name, rahmen, ausdruck in [
        ('emote-jubel', 'Gold', 'reißt beide Flügel hoch, Konfetti um den Kopf'),
        ('emote-staunen', 'Gold', 'große Augen, Schnabel offen, kleine Sterne um den Kopf'),
        ('emote-cool', 'Gold', 'trägt eine Sonnenbrille, grinst lässig, Flügel als Daumen hoch'),
        ('emote-krone', 'Lila-Gold', 'trägt eine Krone statt des Helms, majestätischer Blick'),
        ('emote-feuer', 'Lila-Gold', 'Augen glühen, um den Kopf züngeln stilisierte Flammen')]:
    job(name, ['emote-prusten.png'],
        f'Male ein Emote-Medaillon exakt im Format der Vorlage: runder {rahmen}-Rahmen, darin der Ritter-Pinguin '
        f'aus der Vorlage als Brustbild. Ausdruck: {ausdruck}. Gleiche Größe und Lage des Rahmens wie in der '
        f'Vorlage, gleicher Pinguin. Keine Sprechblase. {ALPHA}')

# 9. Strahlenkranz (Kann)
job('kiste-strahlen', ['truhe-gold.png'],
    'Male einen goldenen Strahlenkranz mit weichem Leuchten, der später hinter einer aufgehenden Kiste steht. '
    'Die inneren 40 % des Bildes bleiben leer und transparent. Strahlen gleichmäßig rundherum. ' + ALPHA)

os.makedirs('D:/Claude/entwuerfe/kisten/auftraege', exist_ok=True)
json.dump(jobs, open('D:/Claude/entwuerfe/kisten/auftraege/jobs.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(len(jobs), 'Aufträge')
