"""Magazyn: hala na 2x3 kafelki, pocieta na kawalki po jednym kafelku, bo tak gra uklada obiekty wedlug glebokosci.
Kolumny mapy rosna wzdluz +x, wiersze wzdluz -y, a (0, 0) to rog hali z najmniejsza kolumna i wierszem."""
from baza import *
from styl import *
KOLUMNY, WIERSZE = 2, 3
SZER, DL, H = KOLUMNY*KAFEL, WIERSZE*KAFEL, 4.3
TYL, PRZOD, BOK, BOK_Z_DRZWIAMI = .3, SZER-.85, -.35, -(DL-.45)   # sciany; przed brama zostaje miejsce na daszek
ZAKLADKA = .04   # kawalki zachodza na siebie, zeby miedzy obrazkami nie bylo szpary
KARTON, KARTON_JASNY, KARTON_CIEMNY = 'D98E3C', 'EDB267', 'A9662A'
SRODKI_BRAM = [-(w+.5)*KAFEL for w in range(WIERSZE)]

# Jedno ziarno na cala hale, bo inaczej plamy urywalyby sie na granicy kawalkow.
def farba(kolor, **wiecej): return M(kolor, **LAKIER, zuzycie=ZUZYCIE_DOMU, ziarno=7, **wiecej)
def blacha(kolor=METAL): return M(kolor, .3, metal=1, zuzycie=ZUZYCIE_DOMU, ziarno=7)

def na_przodzie(y, z, szer, wys, m, gl, bev=.02): return box('przod', (PRZOD-.03, PRZOD+gl), (y-szer/2, y+szer/2), (z-wys/2, z+wys/2), m, bev)
def na_boku(x, z, szer, wys, m, gl, bev=.02): return box('bok', (x-szer/2, x+szer/2), (BOK_Z_DRZWIAMI-gl, BOK_Z_DRZWIAMI+.03), (z-wys/2, z+wys/2), m, bev)

def _karton(x, y, z, a, kat=0):
    for n, p, m in (('karton', (-a/2, a/2, -a/2, a/2, 0, a*.8), KARTON), ('tasma', (-a*.1, a*.1, -a/2-.02, a/2+.02, .1, a*.8+.02), KREM)):
        o = box(n, p[:2], p[2:4], p[4:], farba(m), .02); o.location = (x, y, z); o.rotation_euler.z = kat

def _brama(y, otwarta):
    na_przodzie(y, 1.75, 3.7, 3.5, farba(KREM), .16, .05)
    if otwarta:
        na_przodzie(y, 1.6, 3.0, 3.0, farba(KONTUR), .2); na_przodzie(y, 2.95, 3.0, .4, farba(ZOLTY), .27, .04)
        for dy, z, a in ((-.85, .15, 1.15), (.45, .15, 1.3), (-.7, 1.08, .85)): _karton(PRZOD+.15, y+dy, z, a)
    else:
        for i in range(5): na_przodzie(y, .42+i*.6, 3.0, .54, farba(ZOLTY), .25, .06)
        na_przodzie(y, .42, .7, .12, blacha(), .32)
    for dy in (-1.6, 1.6): na_przodzie(y+dy, .45, .34, .9, farba(KONTUR), .45, .06)   # odboje

def _sciany():
    box('sciany', (TYL, PRZOD), (BOK_Z_DRZWIAMI, BOK), (0, H), farba(GRANAT), .07, 3)
    na_przodzie(-DL/2, .2, DL-.9, .4, farba(KONTUR), .1); na_boku((TYL+PRZOD)/2, .2, PRZOD-TYL, .4, farba(KONTUR), .1)
    for i in range(int((DL-1)/.55)):   # tloczone zebra, przerwane na bramach
        y = BOK-.35-i*.55
        if min(abs(y-s) for s in SRODKI_BRAM) > 1.95: na_przodzie(y, H/2+.2, .26, H-.4, farba(GRANAT), .12, .05)
    for i in range(int((PRZOD-TYL-.4)/.55)):
        x = TYL+.45+i*.55
        if not 1.0 < x < 3.0: na_boku(x, H/2+.2, .26, H-.4 if x < 1 else 1.7, farba(GRANAT), .12, .05)
    for x in (TYL+.1, PRZOD-.1): box('pilaster', (x-.22, x+.22), (BOK_Z_DRZWIAMI-.14, BOK_Z_DRZWIAMI+.3), (0, H), farba(KREM), .05)
    box('pilaster', (PRZOD-.3, PRZOD+.14), (BOK-.3, BOK+.1), (0, H), farba(KREM), .05)

def _przod():
    for nr, y in enumerate(SRODKI_BRAM): _brama(y, otwarta=nr == 1)
    g = [(PRZOD-.02, 4.0), (PRZOD+.78, 3.72), (PRZOD+.78, 3.5), (PRZOD-.02, 3.64)]; pasow = 24; krok = (DL-1.1)/pasow
    for i in range(pasow): prof('daszek', g, -.55-(i+1)*krok, -.55-i*krok, farba(CZERWONY if i % 2 else KREM), 0)

def _bok():
    x = 2.0
    na_boku(x, 1.2, 1.6, 2.4, farba(KREM), .14, .05); na_boku(x, 1.15, 1.15, 2.1, farba(ZOLTY), .19); na_boku(x+.35, 1.1, .16, .16, blacha(), .27)
    for x in (4.6, 6.4, 8.2):
        na_boku(x, 3.0, 1.5, 1.2, farba(KREM), .16, .05); na_boku(x, 3.0, 1.2, .9, farba(SWIATLO_W_OKNIE if x == 6.4 else SZYBA), .2); na_boku(x, 3.0, .1, .9, farba(KREM), .24)

def _plaski_wielokat(punkty, z, gr, m):
    n = len(punkty); v = [(x, y, z+dz) for dz in (0, gr) for x, y in punkty]
    return finish(mesh('znak', v, [tuple(range(n)), tuple(range(n, 2*n))]+[(i, (i+1) % n, (i+1) % n+n, i+n) for i in range(n)]), m, 0)
def _znak_paczki(x, y, z, r):
    """Karton widziany z rogu. Obrocony i wydluzony tak, zeby z kamery gry stal prosto."""
    def punkt(w_prawo, w_gore):
        a, b = w_prawo*r, w_gore*r*1.5
        return x+(a-b)*math.sqrt(.5), y+(a+b)*math.sqrt(.5)
    c = math.cos(math.pi/6); rys = lambda p, gr, kolor: _plaski_wielokat([punkt(*q) for q in p], z, gr, farba(kolor))
    rys([(0, 1.18), (1.18*c, .59), (1.18*c, -.59), (0, -1.18), (-1.18*c, -.59), (-1.18*c, .59)], .06, KONTUR)
    rys([(0, 1), (c, .5), (0, 0), (-c, .5)], .1, KARTON_JASNY); rys([(-c, .5), (0, 0), (0, -1), (-c, -.5)], .1, KARTON); rys([(c, .5), (c, -.5), (0, -1), (0, 0)], .1, KARTON_CIEMNY)
    t = .16; rys([(-c*(.5+t), .25+t/2+.5-.5), (-c*(.5-t), .25-t/2), (c*(.5-t), .75-t/2), (c*(.5-t)-2*c*t, .75+t/2)], .14, KREM)
    rys([(-c*(.5+t), .25+t/2), (-c*(.5-t), .25-t/2), (-c*(.5-t), -.15-t/2), (-c*(.5+t), -.15+t/2)], .14, KREM)

def _dach():
    x0, x1, y0, y1 = TYL-.18, PRZOD+.22, BOK_Z_DRZWIAMI-.22, BOK+.2; md = farba(KREM)
    box('strop', (x0, x1), (y0, y1), (H-.05, H+.16), farba(GRANAT), .05)
    for a, b in (((x0, x1), (y0, y0+.28)), ((x0, x1), (y1-.28, y1)), ((x0, x0+.28), (y0, y1)), ((x1-.28, x1), (y0, y1))): box('attyka', a, b, (H, H+.55), md, .07, 3)
    n = 17; krok = (y1-y0-.7)/n
    for i in range(n): box('fala', (x0+.28, x1-.28), (y0+.35+(i+.2)*krok, y0+.35+(i+.8)*krok), (H+.1, H+.28), blacha('B9C2C8'), .08, 3)
    sx, sy = (x0+x1)/2, -DL/2; p = 3.7
    box('rama', (sx-p, sx+p), (sy-p, sy+p), (H+.1, H+.4), farba(CZERWONY), .06); box('pole', (sx-p+.3, sx+p-.3), (sy-p+.3, sy+p-.3), (H+.2, H+.46), farba(KREM), .02)
    _znak_paczki(sx, sy, H+.46, 2.35)
    for y in (-1.9, -DL+1.95):   # swietliki i wentylator
        for x in (2.2, 4.9): box('rama', (x-1, x+1), (y-.62, y+.62), (H+.1, H+.5), farba(KREM), .05); box('szyba', (x-.8, x+.8), (y-.42, y+.42), (H+.3, H+.56), farba(SZYBA), .04)
        walec(7.6, y, H+.1, .62, .7, blacha(), .06); walec(7.6, y, H+.8, .48, .12, farba(KONTUR), .03)

def _przegrody():
    """Zamykaja przekroje, ktore widac, gdy sasiedni kawalek robi sie przezroczysty."""
    for x in (KAFEL-.1, KAFEL+.1): box('przegroda', (x-.03, x+.03), (BOK_Z_DRZWIAMI+.1, BOK-.1), (0, H), farba(GRANAT), 0)
    for w in range(1, WIERSZE):
        for y in (-w*KAFEL-.1, -w*KAFEL+.1): box('przegroda', (TYL+.1, PRZOD-.1), (y-.03, y+.03), (0, H), farba(GRANAT), 0)

def _wytnij(calosc, kolumna, wiersz):
    me = calosc.copy(); bm = bmesh.new(); bm.from_mesh(me)
    ciecia = [(kolumna > 0, 0, kolumna*KAFEL-ZAKLADKA, -1), (kolumna < KOLUMNY-1, 0, (kolumna+1)*KAFEL+ZAKLADKA, 1),
              (wiersz > 0, 1, -wiersz*KAFEL+ZAKLADKA, 1), (wiersz < WIERSZE-1, 1, -(wiersz+1)*KAFEL-ZAKLADKA, -1)]
    for potrzebne, os_, gdzie, strona in ciecia:
        if not potrzebne: continue
        punkt = [0, 0, 0]; punkt[os_] = gdzie; normalna = [0, 0, 0]; normalna[os_] = strona
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], dist=1e-5, plane_co=punkt, plane_no=normalna, clear_outer=True)
    bm.to_mesh(me); bm.free(); return me

def kawalki_magazynu():
    """[(kolumna, wiersz, siatka, przesuniecie srodka kafelka do (0, 0))]"""
    _sciany(); _przod(); _bok(); _dach(); _przegrody(); calosc = scal('magazyn')
    return [(k, w, _wytnij(calosc, k, w), Matrix.Translation((-(k+.5)*KAFEL, (w+.5)*KAFEL, 0))) for w in range(WIERSZE) for k in range(KOLUMNY)]
