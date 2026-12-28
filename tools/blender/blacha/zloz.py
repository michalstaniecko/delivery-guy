"""Sklada obrazki z render.sh w pliki gry: podloze, budynki, drzewa i arkusze aut; wpisuje ich wymiary do elements.json.
Uzycie:  python zloz.py swiat podloze van pickup ... [--frames ../frames/blacha] [--tylko-wysokosci]
Wymaga:  pip install pillow numpy"""
import argparse, json, math, os
import numpy as np
from PIL import Image, ImageFilter
Image.MAX_IMAGE_PIXELS = None
TU = os.path.dirname(os.path.abspath(__file__)); ASSETY = os.path.join(TU, '../../../public/assets'); SWIAT = os.path.join(ASSETY, 'world')
p = argparse.ArgumentParser(); p.add_argument('co', nargs='+'); p.add_argument('--frames', default=os.path.join(TU, '../frames/blacha')); p.add_argument('--tylko-wysokosci', action='store_true'); a = p.parse_args()
KOLOR_CIENIA = (0x16, 0x22, 0x2E); GRACZ = ('van', 'pickup', 'sport'); MOC_CIENIA_AUTA = .45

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
    sciezka = os.path.join(SWIAT, 'elements.json'); k = json.load(open(sciezka)); zmiana(k)
    with open(sciezka, 'w') as f: json.dump(k, f, indent=2, ensure_ascii=False); f.write('\n')
    print('elements.json zmieniony; uruchom npx prettier --write public/assets/world/elements.json')

def zloz_swiat():
    o = opis('swiat'); g = o['gestosc']; (kw, kh), (px, py) = o['komorka'], o['punkt']
    calosc, cienie = zmniejsz(wczytaj('swiat'), o['nadprobkowanie']), zmniejsz(wczytaj('swiat_cienie'), g); elementy = {}
    for m in o['modele']:
        k, w = m['komorka']; kom = lambda im, s: im.crop((k*kw*s, w*kh*s, (k+1)*kw*s, (w+1)*kh*s))
        elementy.setdefault(m['element'], []).append((m, kom(calosc, g), kom(cienie, 1)))
    def wpisz(katalog):
        for nazwa, lista in elementy.items():
            grupa, id_ = nazwa.split('/'); wpis = katalog['objects'][grupa][id_]; r = wspolny_kadr([im for _, im, _ in lista])
            for m, im, _ in lista: zapisz(im.crop(r), os.path.join(SWIAT, grupa, m['nazwa']+'.webp'))
            c = Image.fromarray(np.max([np.asarray(q) for _, _, q in lista], axis=0)); c = cien(c); rc = wspolny_kadr([c]); plik = f'{id_}-shadow.webp'; zapisz(c.crop(rc), os.path.join(SWIAT, grupa, plik), 80)
            ma_footprint = wpis.get('footprint')
            wpis.clear(); wpis.update(images=[m['nazwa']+'.webp' for m, _, _ in lista], pixelRatio=g, solid=True, anchor=[px-r[0]/g, py-r[1]/g], outline=otoczka(q for m, _, _ in lista for q in m['punkty']), shadow=dict(image=plik, anchor=[px-rc[0], py-rc[1]]))
            if ma_footprint: wpis['footprint'] = ma_footprint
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
    zapisz(arkusz, os.path.join(SWIAT, 'ground.webp'))
    def wpisz(k):
        reszta = {q: v for q, v in k.items() if q != 'groundSheet'}; k.clear()
        k['groundSheet'] = dict(image='ground.webp', frameWidth=w, frameHeight=h, pixelRatio=g, surfaces=o['powierzchnie'], plainFrames=o['warianty']); k.update(reszta)
        for grupa in k['ground'].values():
            for wpis in grupa.values(): wpis.pop('images', None)
    zmien_katalog(wpisz)

def bez_uciecia(im, margines=12):   # dlugi cien wychodzi poza klatke, wiec gasnie przed krawedzia
    n = im.width; px = np.arange(n); waga = np.clip(np.minimum(px, n-1-px)/margines, 0, 1); waga = waga*waga*(3-2*waga)
    o = np.asarray(im).copy(); o[..., 3] = (o[..., 3]*np.minimum.outer(waga, waga)).round(); return Image.fromarray(o)
def zloz_wysokosci(nazwa):
    """Arkusz jak auta, dwa razy rzadszy: szarosc to wysokosc blachy nad ziemia. Gra liczy z niej, ktore miejsce auta pokazuje piksel."""
    o = opis(nazwa); N, wr, bok = o['kierunkow'], o['w_rzedzie'], o['klatka']//2; kolumn = 16; arkusz = np.zeros((bok*(N//kolumn), bok*kolumn), np.uint8)
    czesci = [np.asarray(wczytaj(f'{nazwa}_wys_{cz}')) for cz in range(4)]; rzedow = N//wr//4; k = czesci[0].shape[1]//(wr*2*bok)
    for i in range(N):
        cz, w = divmod(i//wr, rzedow); x, y = round((i % wr+.5)*2*bok)-bok//2, round((w+.5)*1.5*bok)-bok//2
        kl = czesci[cz][y*k+k//2:(y+bok)*k:k, x*k+k//2:(x+bok)*k:k]; h = np.where(kl[..., 3] > 127, kl[..., 0], 0)
        for _ in range(2):   # brzeg auta o dwa piksele szerszy, zeby wygladzanie nie mieszalo go z ziemia
            p = np.pad(h, 1); h = np.where(h > 0, h, np.max([p[1+dy:1+dy+bok, 1+dx:1+dx+bok] for dy in (-1, 0, 1) for dx in (-1, 0, 1)], axis=0))
        arkusz[i//kolumn*bok:(i//kolumn+1)*bok, i % kolumn*bok:(i % kolumn+1)*bok] = h
    sciezka = os.path.join(ASSETY, 'vehicles' if nazwa in GRACZ else 'traffic', nazwa+'-heights.webp')
    Image.fromarray(arkusz).convert('RGB').save(sciezka, lossless=True, quality=100, method=6); print(os.path.relpath(sciezka, ASSETY), arkusz.shape, os.path.getsize(sciezka)//1024, 'kB')
def zloz_auto(nazwa):
    zloz_wysokosci(nazwa)
    if a.tylko_wysokosci: return
    o = opis(nazwa); N, wr, n, bok = o['kierunkow'], o['w_rzedzie'], o['nadprobkowanie'], o['klatka']; kolumn = 16; arkusz = Image.new('RGBA', (bok*kolumn, bok*(N//kolumn)))
    auta, cienie = ([zmniejsz(wczytaj(f'{nazwa}{q}_{cz}'), n) for cz in range(4)] for q in ('', '_cien')); rzedow = N//wr//4
    for i in range(N):
        cz, w = divmod(i//wr, rzedow); x, y = round((i % wr+.5)*2*bok), round((w+.5)*1.5*bok)
        ramka = (x-bok//2, y-bok//2, x-bok//2+bok, y-bok//2+bok); auto = auta[cz].crop(ramka); al = np.asarray(auto)[..., 3]
        if max(al[0].max(), al[-1].max(), al[:, 0].max(), al[:, -1].max()) > 0: print(f'{nazwa}: auto dotyka brzegu klatki {i}')
        k = bez_uciecia(cien(cienie[cz].crop(ramka), MOC_CIENIA_AUTA)); k.alpha_composite(auto); arkusz.paste(k, (i % kolumn*bok, i//kolumn*bok))
    folder = os.path.join(ASSETY, 'vehicles' if nazwa in GRACZ else 'traffic'); zapisz(arkusz, os.path.join(folder, nazwa+'.webp'))
    ay = .5+.8*math.cos(math.radians(30))/o['kadr']
    with open(os.path.join(folder, nazwa+'.meta.json'), 'w') as f: json.dump({"directions": N, "columns": kolumn, "frame_size": bok,
        "order": f"0 = przod w prawo ekranu, dalej przeciwnie do wskazowek zegara co {360/N:g} stopnia (w plaszczyznie podloza)",
        "camera": {"type": "ortho", "elevation_deg": 30, "projection": "2:1"}, "pivot_normalized": [.5, round(ay, 4)], "pivot_px": [bok//2, round(ay*bok)]}, f, indent=1, ensure_ascii=False)
for co in a.co: {'swiat': zloz_swiat, 'podloze': zloz_podloze}.get(co, lambda: zloz_auto(co))()
