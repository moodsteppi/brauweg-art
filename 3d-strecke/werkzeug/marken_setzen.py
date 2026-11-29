"""Setzt Zahlenanteil und Effekt einer Marke je Stufe in synergien.ts (Abstimmungshilfe).
   python marken_setzen.py <synergien.ts> <marke> <bonus2>|<bonus3>|<bonus5> <effekt2>|<effekt3>|<effekt5>
   Bonus und Effekt als TS-Literal-Inhalt, z. B. "ruestung: 8" und "art: 'kampfgeist', angriffProzent: 25"."""
import re, sys
p, marke, boni, effekte = sys.argv[1:5]
s = open(p, encoding='utf-8').read()
a = s.index(f"marke: '{marke}'"); b = s.index("\n  },\n", a)
blk = s[a:b]
for (bon, eff), schwelle in zip(zip(boni.split('|'), effekte.split('|')), ['2', '3', '5']):
    m = re.search(r"schwelle: " + schwelle + r",\n\s*bonus: bonus\(\{[^}]*\}\),\n\s*effekt: \{[^}]*\},", blk)
    assert m, (marke, schwelle)
    neu = f"schwelle: {schwelle},\n        bonus: bonus({{ {bon} }}),\n        effekt: {{ {eff} }},"
    blk = blk[:m.start()] + neu + blk[m.end():]
s = s[:a] + blk + s[b:]
open(p, 'w', encoding='utf-8').write(s)
