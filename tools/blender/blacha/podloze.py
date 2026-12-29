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

def przybrudzenie(x, y, z, kolor, moc, ziarno):
    """Miekka plama z szumu na jednym polu. Gasnie przed jego brzegiem, wiec nie musi pasowac do sasiadow."""
    m = M(kolor, .8, ziarno=ziarno).copy(); N, L = m.node_tree.nodes, m.node_tree.links   # kopia, bo M oddaje wspolny material
    def wezel(typ, *wejscia, **pola):
        o = N.new(typ)
        for k, v in pola.items(): setattr(o, k, v)
        for i, v in enumerate(wejscia):
            if hasattr(v, 'links'): L.new(v, o.inputs[i])
            elif v is not None: o.inputs[i].default_value = v
        return o.outputs
    def licz(dzialanie, a, b): return wezel('ShaderNodeMath', a, b, operation=dzialanie)[0]
    xyz = wezel('ShaderNodeVectorMath', wezel('ShaderNodeTexCoord')['Object'], (-x, -y, 0), operation='ADD')[0]; os_ = wezel('ShaderNodeSeparateXYZ', xyz)
    od_srodka = licz('MAXIMUM', wezel('ShaderNodeMath', os_[0], operation='ABSOLUTE')[0], wezel('ShaderNodeMath', os_[1], operation='ABSOLUTE')[0])
    szum = wezel('ShaderNodeTexNoise', xyz, ziarno*3.1, .5, 4, .55, noise_dimensions='4D')[0]
    maska = licz('MULTIPLY', wezel('ShaderNodeMapRange', szum, .36, .74, interpolation_type='SMOOTHSTEP')[0], wezel('ShaderNodeMapRange', od_srodka, KAFEL*.49, KAFEL*.3, interpolation_type='SMOOTHSTEP')[0])
    L.new(licz('MULTIPLY', maska, moc), next(n for n in N if n.type == 'BSDF_PRINCIPLED').inputs['Alpha'])
    s = KAFEL*.49; box('brud', (x-s, x+s), (y-s, y+s), (z+.004, z+.008), m, 0)
BRUD = {'grass': (BRUD_TRAWY, .3, WYSOKOSC_TRAWY+.045), 'road': ('1D262D', .3, 0), 'sidewalk': (BRUD_CHODNIKA, .34, WYSOKOSC_CHODNIKA)}   # kolor, moc, wysokosc; trawa jest tloczona, wiec wyzej
def ozdoba(rodzaj, kol, wie, powierzchnia, ziarno):
    x0, y0 = (kol+.5)*KAFEL, -(wie+.5)*KAFEL
    if powierzchnia in BRUD: kolor, moc, z = BRUD[powierzchnia]; przybrudzenie(x0, y0, z, kolor, moc, ziarno)
    if rodzaj == 'kwiaty':
        for dx, dy, k in ((-.9, .5, KREM), (-.2, 1.1, KREM), (.6, -.7, ZOLTY), (1.2, .1, KREM)): kula((x0+dx, y0+dy, WYSOKOSC_TRAWY), .2, lakier(k), .5, 12); kula((x0+dx, y0+dy, WYSOKOSC_TRAWY+.08), .09, lakier(ZOLTY if k == KREM else KREM), .6, 10)
    elif rodzaj == 'kepki':
        for dx, dy, r in ((-.5, .4, .34), (.1, .1, .26), (.75, .7, .3)): kula((x0+dx, y0+dy, WYSOKOSC_TRAWY-.03), r, lakier(KEPKA), .8, 16)
    elif rodzaj == 'studzienka':
        x, y = x0+KAFEL*.24, y0+KAFEL*.24; walec(x, y, 0, .5, .02, M('22303A', .5), 0, 28); walec(x, y, 0, .4, .035, M('6E7B84', .35, metal=1), .01, 28)
        for i in (-1, 0, 1): box('rowek', (x-.24, x+.24), (y+i*.15-.03, y+i*.15+.03), (.03, .04), M('22303A', .6), 0)
    elif rodzaj == 'fala':
        for dx, dy, s in ((-.6, .3, .9), (.4, -.5, .6)): box('grzbiet', (x0+dx-s, x0+dx+s), (y0+dy-.05, y0+dy+.05), (POZIOM_WODY, POZIOM_WODY+.03), lakier('CFEAF5'), .01)
    elif rodzaj == 'olej':
        for dx, dy, r in ((0, 0, .52), (.42, .3, .3), (-.45, .2, .22), (.2, -.55, .16), (.95, .5, .1)): plama(x0+dx, y0+dy, 0, r, M('1C252C', .12, 1))
    elif rodzaj == 'lata':
        box('szew', (x0-1.15, x0+.95), (y0-.8, y0+.75), (0, .012), M('1F2A33', .7), 0); box('lata', (x0-1.08, x0+.88), (y0-.73, y0+.68), (0, .02), M('3E4D58', .7), 0)
    elif rodzaj in ('pekniecie', 'pekniecie_plyt'):
        z, m = (0, M('1A232B', .9)) if rodzaj == 'pekniecie' else (WYSOKOSC_CHODNIKA, M('56707A', .9))
        rysa(x0, y0, z, ((-1.5, .3), (-.95, .05), (-.6, .35), (-.05, .1), (.3, -.3), (.9, -.15), (1.4, -.5)), .055, m); rysa(x0, y0, z, ((-.05, .1), (.15, .6), (.5, .85), (.55, 1.2)), .04, m); rysa(x0, y0, z, ((-.6, .35), (-.75, .8)), .035, m)
    elif rodzaj in ('hamowanie_kol', 'hamowanie_wie'):
        for w_bok in (-.42, .42):   # dwa slady, ktore na koncu blakna
            for i in range(7):
                a, b = -1.75+i*.5, -1.75+(i+1)*.5; m = M(['2F3E49', '2A3742', '25313B', '222D36', '222D36', '27343E', '2E3C47'][i], .8); s = .14
                if rodzaj == 'hamowanie_kol': box('slad', (x0+a, x0+b), (y0+w_bok-s/2, y0+w_bok+s/2), (0, .012), m, 0)
                else: box('slad', (x0+w_bok-s/2, x0+w_bok+s/2), (y0+a, y0+b), (0, .012), m, 0)
    elif rodzaj == 'plama':
        for dx, dy, r in ((0, 0, .5), (.5, -.25, .34), (-.35, .45, .26), (.1, .75, .14)): plama(x0+dx, y0+dy, WYSOKOSC_CHODNIKA, r, M('8FA9AB', .6))
    elif rodzaj == 'liscie':
        for i, (dx, dy) in enumerate(((-1.1, .4), (-.7, -.5), (-.2, .8), (.1, -.1), (.5, .5), (.8, -.7), (1.2, .2), (-.4, .2))):
            o = box('lisc', (-.13, .13), (-.07, .07), (0, .025), lakier(('B5652B', 'D99A2B', '8C5A2E')[i % 3]), .01); o.location = (x0+dx, y0+dy, WYSOKOSC_CHODNIKA); o.rotation_euler.z = i*1.9
    elif rodzaj == 'chwasty':
        for dx, dy, r in ((-.9, .02, .13), (-.6, -.05, .09), (.05, .7, .12), (.02, .35, .08), (.8, .04, .1)): kula((x0+dx, y0+dy, WYSOKOSC_CHODNIKA-.02), r, lakier('4C7F36'), .9, 10)
    elif rodzaj == 'kamienie':
        for dx, dy, r, k in ((-.6, .3, .3, 'A9B0AE'), (-.2, .05, .2, '8C969A'), (.8, -.4, .24, 'A9B0AE'), (.5, .8, .13, '8C969A')): kula((x0+dx, y0+dy, WYSOKOSC_TRAWY-.02), r, M(k, .5, .3), .75, 8)
    elif rodzaj == 'nawiane':   # piasek albo snieg z pobocza
        for dx, dy, r in ((-.7, .5, .55), (-.1, .75, .4), (.55, .3, .3), (.8, -.6, .22)): kula((x0+dx, y0+dy, WYSOKOSC_CHODNIKA-.05), r, M(TRAWA['kolor'], .6), .28, 20)
    elif rodzaj == 'gola_ziemia':
        for dx, dy, r in ((0, 0, .62), (.6, .25, .42), (-.55, -.2, .38), (.2, -.55, .26)): plama(x0+dx, y0+dy, WYSOKOSC_TRAWY-.0, r, M(ZIEMIA_POD_TRAWA, .9), .09)
        for dx, dy, r in ((.1, .1, .1), (.5, .3, .07), (-.4, -.25, .08)): kula((x0+dx, y0+dy, WYSOKOSC_TRAWY+.08), r, M('A9B0AE', .7), .6, 10)
def plama(x, y, z, r, m, grubosc=.012): walec(x, y, z, r, grubosc, m, 0, 26).scale.y = .8
def rysa(x0, y0, z, punkty, szer, m):
    for (ax, ay), (bx, by) in zip(punkty, punkty[1:]):
        d = math.hypot(bx-ax, by-ay); o = box('rysa', (-d/2-szer/3, d/2+szer/3), (-szer/2, szer/2), (0, .012), m, 0); o.location = (x0+(ax+bx)/2, y0+(ay+by)/2, z); o.rotation_euler.z = math.atan2(by-ay, bx-ax)
OZDOBY = {   # None: czyste pole, brud: samo przybrudzenie, za kazdym razem inne
    'grass': [None]*2+['brud']*3+OZDOBY_TRAWY,
    'road': [None]*3+['brud']*6+['studzienka', 'olej', 'lata', 'pekniecie', 'hamowanie_kol', 'hamowanie_wie'],
    'sidewalk': [None]*3+['brud']*5+OZDOBY_CHODNIKA,
    'water': [None, None, 'fala'],
}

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
    if rodzaj: ozdoba(rodzaj, kol, wie, POWIERZCHNIE[uklad[0]], i)
postaw(scal('dodatki'), obrot(-math.pi/4))
z = lambda *p: {k for k, v in pola.items() if v in p}
plyta(set(pola), -1.0, POZIOM_WODY, M(**WODA), .3, .02)
plyta(z(TRAWA_, DROGA_, CHODNIK_), -1.2, 0, M(**DROGA), 0, .03)
plyta(z(TRAWA_, CHODNIK_), -.2, .012, M(BLOTO_PRZY_KRAWEZNIKU, .85), .3, .004); plyta(z(TRAWA_, CHODNIK_), -.2, .02, M(BLOTO_PRZY_KRAWEZNIKU_2, .85), .13, .004)
plyta(z(TRAWA_, CHODNIK_), -.2, WYSOKOSC_CHODNIKA-.03, M(KRAWEZNIK, .3, .6), 0, .05)
plyta(z(TRAWA_, CHODNIK_), -.2, WYSOKOSC_CHODNIKA, M(**CHODNIK), -SZEROKOSC_KRAWEZNIKA, .03)
plyta(z(TRAWA_), -.2, WYSOKOSC_CHODNIKA+.03, M(ZIEMIA_POD_TRAWA, .9), -SZEROKOSC_KRAWEZNIKA-.01, .02)
plyta(z(TRAWA_), -.2, WYSOKOSC_TRAWY, M(**TRAWA), -SZEROKOSC_KRAWEZNIKA-.12, .1)

KOMORKA = (256, 128); wierszy = -(-len(uklady)//KOLUMN); czesci = -(-wierszy//WIERSZY_NA_RENDER)
zapisz_opis('podloze', dict(powierzchnie=POWIERZCHNIE, warianty=warianty, liczba=len(uklady), kolumn=KOLUMN, wierszy_na_render=WIERSZY_NA_RENDER, czesci=czesci, komorka=KOMORKA, gestosc=GESTOSC, nadprobkowanie=NADPROBKOWANIE))
for cz in range(czesci):   # rog placu (k, w) lezy na ekranie w (k*256, w*128 + 32)
    renderuj(f'podloze_{cz}', ((KOLUMN-1)/2*256, 32+((cz+.5)*WIERSZY_NA_RENDER-.5)*128), (KOLUMN*256, WIERSZY_NA_RENDER*128), GESTOSC*NADPROBKOWANIE)
