# Malt die Aufträge aus jobs.json über codex, höchstens drei gleichzeitig.
# Aufruf: python malen.py [name ...]   (ohne Namen: alle, die in roh/ noch fehlen)
import json, os, re, shutil, subprocess, sys, glob
from concurrent.futures import ThreadPoolExecutor

W = 'D:/Claude/entwuerfe/kisten'
BILDER = os.path.expanduser('~/.codex/generated_images')
jobs = json.load(open(f'{W}/auftraege/jobs.json', encoding='utf-8'))
nur = set(sys.argv[1:])

def malen(j):
    name = j['name']
    ziel = f'{W}/roh/{name}.png'
    if os.path.exists(ziel):
        return f'{name}: schon da'
    args = ['codex', 'exec', '--skip-git-repo-check', '--sandbox', 'read-only']
    for v in j['vorlagen']:
        args += ['--image', v]
    args += ['-']
    log = f'{W}/log/{name}.txt'
    with open(log, 'w', encoding='utf-8') as out:
        subprocess.run(' '.join(f'"{a}"' for a in args), input=j['prompt'], text=True, encoding='utf-8',
                       stdout=out, stderr=subprocess.STDOUT, shell=True, timeout=900)
    text = open(log, encoding='utf-8', errors='replace').read()
    m = re.search(r'session id: ([0-9a-f-]+)', text)
    if not m:
        return f'{name}: keine Sitzung (siehe log)'
    dateien = sorted(glob.glob(f'{BILDER}/{m.group(1)}/*'), key=os.path.getmtime)
    if not dateien:
        return f'{name}: kein Bild (siehe log)'
    shutil.copy(dateien[-1], ziel)
    return f'{name}: ok ({os.path.basename(dateien[-1])})'

auswahl = [j for j in jobs if not nur or j['name'] in nur]
with ThreadPoolExecutor(3) as pool:
    for zeile in pool.map(malen, auswahl):
        print(zeile, flush=True)
