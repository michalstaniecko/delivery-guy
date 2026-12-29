"""Sklada obrazki z render.sh w pliki gry: podloze, budynki, drzewa i karty aut w menu; wpisuje ich wymiary do elements.json.
Uzycie:  python zloz.py swiat podloze van pickup ... [--frames ../frames/blacha]
Wymaga:  pip install pillow numpy"""
import argparse, json, math, os
import numpy as np
from PIL import Image, ImageFilter
Image.MAX_IMAGE_PIXELS = None
TU = os.path.dirname(os.path.abspath(__file__)); ASSETY = os.path.join(TU, '../../../public/assets'); SWIAT = os.path.join(ASSETY, 'world')
p = argparse.ArgumentParser(); p.add_argument('co', nargs='+'); p.add_argument('--klimat', default='', help='sklada do public/assets/world/climates/<klimat>'); p.add_argument('--frames'); a = p.parse_args()
a.frames = a.frames or os.path.join(TU, '../frames', '-'.join(filter(None, ['blacha', a.klimat])))
CEL = os.path.join(SWIAT, 'climates', a.klimat) if a.klimat else SWIAT
KOLOR_CIENIA = (0x16, 0x22, 0x2E); MOC_CIENIA_AUTA = .45

def wczytaj(nazwa): return Image.open(os.path.join(a.frames, nazwa+'.png')).convert('RGBA')
def opis(nazwa): return json.load(open(os.path.join(a.frames, nazwa+'.json')))
def zmniejsz(im, razy):   # na premultiplied alpha, bez ciemnych obwodek
    return im if razy == 1 else im.convert('RGBa').resize((im.width//razy, im.height//razy), Image.BOX).convert('RGBA')
def cien(im, moc=1, rozmycie=1):
    alfa = im.getchannel('A').filter(ImageFilter.GaussianBlur(rozmycie)).point(lambda v: round(v*moc)); w = Image.new('RGBA', im.size, KOLOR_CIENIA+(0,)); w.putalpha(alfa); return w
def zapisz(im, sciezka, jakosc=90):
    os.makedirs(os.path.dirname(sciezka), exist_ok=True); im.save(sciezka, quality=jakosc, alpha_quality=100, method=6); print(os.path.relpath(sciezka, ASSETY), im.size, os.path.getsize(sciezka)//1024, 'kB')
def wspolny_kadr(obrazki, zapas=2):
    r = [im.getchannel('A').point(lambda v: 255 if v > 4 else 0).getbbox() for im in obrazki]
    parzyste = lambda v: v//2*2
    return parzyste(min(q[0] for q in r)-zapas), parzyste(min(q[1] for q in r)-zapas), parzyste(max(q[2] for q in r)+zapas+1), parzyste(max(q[3] for q in r)+zapas+1)
def otoczka(punkty):
    P = sorted(set(map(tuple, punkty)))
    def polowa(q):
        w = []
        for x in q:
            while len(w) > 1 and (w[-1][0]-w[-2][0])*(x[1]-w[-2][1])-(w[-1][1]-w[-2][1])*(x[0]-w[-2][0]) <= 0: w.pop()
            w.append(x)
        return w[:-1]
    return [list(q) for q in polowa(P)+polowa(P[::-1])]
def zmien_katalog(zmiana):
    sciezka = os.path.join(CEL, 'elements.json'); k = json.load(open(sciezka)) if os.path.exists(sciezka) else dict(groundSheet={}, objects={}); zmiana(k)
    with open(sciezka, 'w') as f: json.dump(k, f, indent=2, ensure_ascii=False); f.write('\n')
    print('uruchom npx prettier --write', os.path.relpath(sciezka, os.path.join(TU, '../../..')))

def zloz_swiat():
    o = opis('swiat'); g = o['gestosc']; (kw, kh), (px, py) = o['komorka'], o['punkt']
    calosc, cienie = zmniejsz(wczytaj('swiat'), o['nadprobkowanie']), zmniejsz(wczytaj('swiat_cienie'), g); elementy = {}
    for m in o['modele']:
        k, w = m['komorka']; kom = lambda im, s: im.crop((k*kw*s, w*kh*s, (k+1)*kw*s, (w+1)*kh*s))
        elementy.setdefault(m['element'], []).append((m, kom(calosc, g), kom(cienie, 1)))
    def wpisz(katalog):
        for nazwa, lista in elementy.items():
            grupa, id_ = nazwa.split('/'); wpis = katalog['objects'].setdefault(grupa, {}).setdefault(id_, {}); r = wspolny_kadr([im for _, im, _ in lista])
            for m, im, _ in lista: zapisz(im.crop(r), os.path.join(CEL, grupa, m['nazwa']+'.webp'))
            c = Image.fromarray(np.max([np.asarray(q) for _, _, q in lista], axis=0)); c = cien(c); rc = wspolny_kadr([c]); plik = f'{id_}-shadow.webp'; zapisz(c.crop(rc), os.path.join(CEL, grupa, plik), 80)
            ma_footprint = wpis.get('footprint')
            wpis.clear(); wpis.update(images=[m['nazwa']+'.webp' for m, _, _ in lista], pixelRatio=g, **({} if a.klimat else dict(solid=True)), anchor=[px-r[0]/g, py-r[1]/g], outline=otoczka(q for m, _, _ in lista for q in m['punkty']), shadow=dict(image=plik, anchor=[px-rc[0], py-rc[1]]))
            if ma_footprint and not a.klimat: wpis['footprint'] = ma_footprint
    zmien_katalog(wpisz)

def zloz_podloze():
    o = opis('podloze'); g, n, (kw, kh) = o['gestosc'], o['nadprobkowanie'], o['komorka']; w, h = round(132*g), round(68*g); kolumn = 10
    yy, xx = np.mgrid[0:h, 0:w]; romb = np.abs(xx+.5-w/2)/(64*g)+np.abs(yy+.5-h/2)/(32*g) <= 1+2/64   # troche szerszy od kafelka, zeby sasiednie obrazki zachodzily na siebie
    arkusz = Image.new('RGBA', (w*kolumn, h*-(-o['liczba']//kolumn))); czesci = [zmniejsz(wczytaj(f'podloze_{i}'), n) for i in range(o['czesci'])]
    for i in range(o['liczba']):
        k, wie = i % o['kolumn'], i//o['kolumn']; cz, wr = divmod(wie, o['wierszy_na_render']); sx, sy = (k+.5)*kw*g, (wr+.5)*kh*g
        im = np.asarray(czesci[cz].crop((round(sx-w/2), round(sy-h/2), round(sx+w/2), round(sy+h/2)))).copy()
        if im[..., 3][romb].min() < 250: raise SystemExit(f'Dziura w obrazku podloza {i}')
        im[..., 3] = romb*255; arkusz.paste(Image.fromarray(im), (i % kolumn*w, i//kolumn*h))
    zapisz(arkusz, os.path.join(CEL, 'ground.webp'))
    def wpisz(k):
        reszta = {q: v for q, v in k.items() if q != 'groundSheet'}; k.clear()
        k['groundSheet'] = dict(image='ground.webp', frameWidth=w, frameHeight=h, pixelRatio=g, surfaces=o['powierzchnie'], plainFrames=o['warianty']); k.update(reszta)
        for grupa in k.get('ground', {}).values():
            for wpis in grupa.values(): wpis.pop('images', None)
    zmien_katalog(wpisz)

def bez_uciecia(im, margines=12):   # dlugi cien wychodzi poza klatke, wiec gasnie przed krawedzia
    n = im.width; px = np.arange(n); waga = np.clip(np.minimum(px, n-1-px)/margines, 0, 1); waga = waga*waga*(3-2*waga)
    o = np.asarray(im).copy(); o[..., 3] = (o[..., 3]*np.minimum.outer(waga, waga)).round(); return Image.fromarray(o)
def zloz_karte(nazwa):
    k = bez_uciecia(cien(zmniejsz(wczytaj(f'karta_{nazwa}_cien'), 2), MOC_CIENIA_AUTA)); k.alpha_composite(zmniejsz(wczytaj(f'karta_{nazwa}'), 2)); nad_kluczykiem = round(k.height*.02)
    zapisz(k.crop((0, nad_kluczykiem, k.width, nad_kluczykiem+k.height*13//16)), os.path.join(ASSETY, 'vehicles', nazwa+'-card.webp'))
for co in a.co: {'swiat': zloz_swiat, 'podloze': zloz_podloze}.get(co, lambda: zloz_karte(co))()
