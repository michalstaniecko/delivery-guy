"""Zapis siatki do pliku .glb (glTF 2.0) z liczbami calkowitymi zamiast ulamkow, przez co plik jest o polowe mniejszy."""
import json, struct
import numpy as np
SHORT, USHORT, BYTE = 5122, 5123, 5120

def zapisz(sciezka, nazwa, blacha, cien):
    """`blacha`: polozenia, normalne, uv i trojkaty; `cien`: polozenia i trojkaty zgrubnej bryly. Metry, x do przodu, y w lewo, z w gore."""
    p, n, uv, t = blacha; cp, ct = cien; zasieg = float(max(np.abs(p).max(), np.abs(cp).max())); dane, widoki, dostepy = b'', [], []
    def dodaj(tablica, typ, rodzaj, normalized=False, krok=None, granice=False):
        nonlocal dane
        dane += b'\0'*(-len(dane) % 4); b = tablica.tobytes()
        widoki.append(dict(buffer=0, byteOffset=len(dane), byteLength=len(b), **(dict(byteStride=krok, target=34962) if krok else dict(target=34963)))); dane += b
        d = dict(bufferView=len(widoki)-1, componentType=typ, count=tablica.size if rodzaj == 'SCALAR' else len(tablica), type=rodzaj)
        if normalized: d['normalized'] = True
        if granice: d.update(min=tablica[:, :3].min(0).tolist(), max=tablica[:, :3].max(0).tolist())
        dostepy.append(d); return len(dostepy)-1
    def do_czterech(x): return np.hstack([x, np.zeros((len(x), 1), x.dtype)])   # atrybuty musza zaczynac sie co 4 bajty
    def polozenia(x): return dodaj(do_czterech(np.round(x/zasieg*32767).astype('<i2')), SHORT, 'VEC3', True, 8, True)
    def trojkaty(x):
        if x.max() > 65535: raise SystemExit(f'{nazwa}: za duzo wierzcholkow')
        return dodaj(x.astype('<u2').ravel(), USHORT, 'SCALAR')
    siatki = [dict(name=nazwa, primitives=[dict(attributes=dict(POSITION=polozenia(p), NORMAL=dodaj(do_czterech(np.round(n*127).astype('i1')), BYTE, 'VEC3', True, 4), TEXCOORD_0=dodaj(np.round(uv*65535).astype('<u2'), USHORT, 'VEC2', True, 4)), indices=trojkaty(t))]),
              dict(name='shadow', primitives=[dict(attributes=dict(POSITION=polozenia(cp)), indices=trojkaty(ct))])]
    # glTF ma y w gorze; obrot w wezle pozwala trzymac liczby w ukladzie gry
    wezly = [dict(name=s['name'], mesh=i, scale=[zasieg]*3) for i, s in enumerate(siatki)]
    opis = dict(asset=dict(version='2.0', generator='tools/blender/blacha/modele.py'), extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization'], scene=0,
                scenes=[dict(nodes=[len(wezly)])], nodes=wezly+[dict(name='z-up', rotation=[-.70710678, 0, 0, .70710678], children=list(range(len(wezly))))], meshes=siatki, accessors=dostepy, bufferViews=widoki, buffers=[dict(byteLength=len(dane)+(-len(dane) % 4))])
    j = json.dumps(opis, separators=(',', ':')).encode(); j += b' '*(-len(j) % 4); dane += b'\0'*(-len(dane) % 4)
    with open(sciezka, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, 28+len(j)+len(dane))+struct.pack('<I4s', len(j), b'JSON')+j+struct.pack('<I4s', len(dane), b'BIN\0')+dane)
