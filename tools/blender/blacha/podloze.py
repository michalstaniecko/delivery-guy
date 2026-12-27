"""Renderuje podloze: po jednym obrazku na kazdy uklad czterech kafelkow wokol wspolnego rogu.
Obrazek pokazuje cwiartki tych kafelkow, wiec krawezniki, zaokraglone rogi i brzegi wody wychodza same.
Numer obrazka: gorny*64 + prawy*16 + dolny*4 + lewy, z numerami z POWIERZCHNIE; dalej ida URZEKAWIENIA jednolitych pol.
Uzycie:  render.sh podloze   (albo: blender -b -P podloze.py -- [--out katalog])"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from baza import *
from styl import *
POWIERZCHNIE = ['grass', 'road', 'sidewalk', 'water']; TRAWA_, DROGA_, CHODNIK_, WODA_ = range(4)
KOLUMN, WIERSZY_NA_RENDER, GESTOSC, NADPROBKOWANIE = 16, 5, 1.5, 2
ROGI = ((0, 0), (1, 0), (1, 1), (0, 1))   # gorny, prawy, dolny, lewy kafelek wokol rogu, jako (kolumna, wiersz)

def obrys(pola, odsun, promien):
    """Zaokraglone petle wokol pol; odsun < 0 zweza ksztalt. Uklad: x = kolumna, y = wiersz."""
    dalej = {}
    for c, r in pola:   # krawedzie skierowane, wnetrze po tej samej stronie
        for sasiad, a, b in (((c, r-1), (c, r), (c+1, r)), ((c+1, r), (c+1, r), (c+1, r+1)), ((c, r+1), (c+1, r+1), (c, r+1)), ((c-1, r), (c, r+1), (c, r))):
            if sasiad not in pola: dalej.setdefault(a, []).append(b)
    znak = lambda v: (v > 0)-(v < 0); petle = []
    while dalej:
        a = start = next(iter(dalej)); petla = []; kierunek = None
        while True:
            wyjscia = dalej[a]
            b = next((q for q in wyjscia if kierunek and len(wyjscia) > 1 and kierunek[0]*(q[1]-a[1])-kierunek[1]*(q[0]-a[0]) > 0), wyjscia[0])
            wyjscia.remove(b)
            if not wyjscia: del dalej[a]
            nowy = (b[0]-a[0], b[1]-a[1])
            if nowy != kierunek: petla.append(a)
            kierunek = nowy; a = b
            if a == start: break
        k = len(petla)
        narozne = [q for i, q in enumerate(petla) if (q[0]-petla[i-1][0])*(petla[(i+1) % k][1]-q[1]) != (q[1]-petla[i-1][1])*(petla[(i+1) % k][0]-q[0])]
        luki = []
        for i, b in enumerate(narozne):
            a, c = narozne[i-1], narozne[(i+1) % len(narozne)]
            d1 = (znak(b[0]-a[0]), znak(b[1]-a[1])); d2 = (znak(c[0]-b[0]), znak(c[1]-b[1]))
            wypukly = d1[0]*d2[1]-d1[1]*d2[0] > 0; q = promien+(odsun if wypukly else -odsun)   # wspolny srodek luku, wiec krawedz ma wszedzie te sama szerokosc
            x = b[0]*KAFEL+(d1[1]+d2[1])*odsun; y = b[1]*KAFEL-(d1[0]+d2[0])*odsun; sx = x-d1[0]*q+d2[0]*q; sy = y-d1[1]*q+d2[1]*q
            for j in range(13):
                t = j/12*math.pi/2; luki.append((sx-d2[0]*q*math.cos(t)+d1[0]*q*math.sin(t), sy-d2[1]*q*math.cos(t)+d1[1]*q*math.sin(t)))
        petle.append(luki)
    return petle
def plyta(pola, z0, z1, m, odsun=0, faza=.05):
    if not pola: return
    cu = bpy.data.curves.new('plyta', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    for punkty in obrys(pola, odsun-faza, PROMIEN_ROGU):
        s = cu.splines.new('POLY'); s.points.add(len(punkty)-1); s.use_cyclic_u = True
        for q, (x, y) in zip(s.points, punkty): q.co = (x-.5*KAFEL, -(y-.5*KAFEL), 0, 1)
    cu.extrude = (z1-z0)/2-faza; cu.bevel_depth = faza; cu.bevel_resolution = 2; cu.materials.append(m)
    o = bpy.data.objects.new('plyta', cu); C.objects.link(o); o.parent = plansza; o.location.z = (z0+z1)/2
plansza = bpy.data.objects.new('PLANSZA', None); C.objects.link(plansza); plansza.rotation_euler.z = -math.pi/4

def barierka(kol, wie, uklad):
    """Plotek na chodniku przy wodzie, wzdluz krawedzi wychodzacych z rogu; przy zakrecie konczy sie przed lukiem."""
    ramiona = ((0, -1, 0, 1), (1, 0, 1, 2), (0, 1, 2, 3), (-1, 0, 3, 0))   # kierunek ramienia i dwa kafelki po jego bokach
    nad_woda = [{uklad[a], uklad[b]} == {CHODNIK_, WODA_} for _, _, a, b in ramiona]
    x0, y0 = (kol+.5)*KAFEL, -(wie+.5)*KAFEL; z = WYSOKOSC_CHODNIKA; czerwony, bialy = lakier(CZERWONY), lakier(KREM)
    for i, (dx, dy, a, b) in enumerate(ramiona):
        if not nad_woda[i]: continue
        chodnik = ROGI[a if uklad[a] == CHODNIK_ else b]; w_bok = ((chodnik[0]-.5)*2*abs(dy)*.22, (chodnik[1]-.5)*2*abs(dx)*.22)
        poczatek = 0 if nad_woda[(i+2) % 4] and uklad[ramiona[(i+2) % 4][2]] == uklad[b] else PROMIEN_ROGU
        def odcinek(od, do, szer, dol, gora, m):
            x = sorted((x0+dx*od+w_bok[0]-abs(dy)*szer, x0+dx*do+w_bok[0]+abs(dy)*szer)); y = sorted((y0-dy*od-w_bok[1]-abs(dx)*szer, y0-dy*do-w_bok[1]+abs(dx)*szer))
            box('plot', x, y, (z+dol, z+gora), m, .02)
        odcinek(poczatek, KAFEL*.75, .05, .3, .4, czerwony); odcinek(poczatek, KAFEL*.75, .05, .52, .64, czerwony)
        for t in (0, 1/3, 2/3):
            od = t*KAFEL if poczatek == 0 else poczatek+(t > 0)*(KAFEL*t-poczatek)
            if od <= KAFEL*.7: odcinek(od-.08, od+.08, .08, 0, .7, bialy)

def ozdoba(rodzaj, kol, wie):
    x0, y0 = (kol+.5)*KAFEL, -(wie+.5)*KAFEL
    if rodzaj == 'kwiaty':
        for dx, dy, k in ((-.9, .5, KREM), (-.2, 1.1, KREM), (.6, -.7, ZOLTY), (1.2, .1, KREM)): kula((x0+dx, y0+dy, WYSOKOSC_TRAWY), .2, lakier(k), .5, 12); kula((x0+dx, y0+dy, WYSOKOSC_TRAWY+.08), .09, lakier(ZOLTY if k == KREM else KREM), .6, 10)
    elif rodzaj == 'kepki':
        for dx, dy, r in ((-.5, .4, .34), (.1, .1, .26), (.75, .7, .3)): kula((x0+dx, y0+dy, WYSOKOSC_TRAWY-.03), r, lakier('2F8F46'), .8, 16)
    elif rodzaj == 'studzienka':
        x, y = x0+KAFEL*.24, y0+KAFEL*.24; walec(x, y, 0, .5, .02, M('22303A', .5), 0, 28); walec(x, y, 0, .4, .035, M('6E7B84', .35, metal=1), .01, 28)
        for i in (-1, 0, 1): box('rowek', (x-.24, x+.24), (y+i*.15-.03, y+i*.15+.03), (.03, .04), M('22303A', .6), 0)
    elif rodzaj == 'fala':
        for dx, dy, s in ((-.6, .3, .9), (.4, -.5, .6)): box('grzbiet', (x0+dx-s, x0+dx+s), (y0+dy-.05, y0+dy+.05), (POZIOM_WODY, POZIOM_WODY+.03), lakier('CFEAF5'), .01)
OZDOBY = {'grass': [None, None, 'kwiaty', 'kepki'], 'road': [None, None, None, None, 'studzienka'], 'sidewalk': [None], 'water': [None, None, 'fala']}   # None: pole bez ozdoby, zeby zdarzala sie rzadziej

uklady = [([n//64, n//16 % 4, n//4 % 4, n % 4], None) for n in range(256)]; warianty = {}
for i, nazwa in enumerate(POWIERZCHNIE):
    klatki = []
    for o in OZDOBY[nazwa]:
        if o: klatki.append(len(uklady)); uklady.append(([i]*4, o))
        else: klatki.append(i*85)
    warianty[nazwa] = klatki
pola = {}
for i, (uklad, rodzaj) in enumerate(uklady):   # szachownica placow 2x2, ktore stykaja sie tylko rogami
    k, w = i % KOLUMN, i//KOLUMN; kol, wie = 2*(k+w), 2*(w-k)
    for (dc, dr), powierzchnia in zip(ROGI, uklad): pola[kol+dc, wie+dr] = powierzchnia
    barierka(kol, wie, uklad)
    if rodzaj: ozdoba(rodzaj, kol, wie)
postaw(scal('dodatki'), obrot(-math.pi/4))
z = lambda *p: {k for k, v in pola.items() if v in p}
plyta(set(pola), -1.0, POZIOM_WODY, M(**WODA), .3, .02)
plyta(z(TRAWA_, DROGA_, CHODNIK_), -1.2, 0, M(**DROGA), 0, .03)
plyta(z(TRAWA_, CHODNIK_), -.2, WYSOKOSC_CHODNIKA-.03, M(KRAWEZNIK, .3, .6), 0, .05)
plyta(z(TRAWA_, CHODNIK_), -.2, WYSOKOSC_CHODNIKA, M(**CHODNIK), -SZEROKOSC_KRAWEZNIKA, .03)
plyta(z(TRAWA_), -.2, WYSOKOSC_TRAWY, M(**TRAWA), -SZEROKOSC_KRAWEZNIKA-.12, .1)

KOMORKA = (256, 128); wierszy = -(-len(uklady)//KOLUMN); czesci = -(-wierszy//WIERSZY_NA_RENDER)
zapisz_opis('podloze', dict(powierzchnie=POWIERZCHNIE, warianty=warianty, liczba=len(uklady), kolumn=KOLUMN, wierszy_na_render=WIERSZY_NA_RENDER, czesci=czesci, komorka=KOMORKA, gestosc=GESTOSC, nadprobkowanie=NADPROBKOWANIE))
for cz in range(czesci):   # rog placu (k, w) lezy na ekranie w (k*256, w*128 + 32)
    renderuj(f'podloze_{cz}', ((KOLUMN-1)/2*256, 32+((cz+.5)*WIERSZY_NA_RENDER-.5)*128), (KOLUMN*256, WIERSZY_NA_RENDER*128), GESTOSC*NADPROBKOWANIE)
