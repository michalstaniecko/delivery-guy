"""Domy i sklepy z tloczonej blachy. Z kamery gry widac dwie sciany: 'x' (+x) i 'y' (-y)."""
from baza import *
from styl import *
PIETRO, BOK = 1.9, 2.15

def plytka(sciana, u, z, szer, wys, m, gl=.04, bev=.02):
    """Prostokat naklejony na sciane: u w poziomie, z w pionie, gl wystaje."""
    a, b = u-szer/2, u+szer/2; g = (BOK-.03, BOK+gl)
    if sciana == 'x': return box('plytka', g, (a, b), (z-wys/2, z+wys/2), m, bev)
    return box('plytka', (a, b), (-g[1], -g[0]), (z-wys/2, z+wys/2), m, bev)

def znak(nazwa, z, s):
    """Nadruk sklepu lezacy na dachu: gruby kontur i kilka plaskich ksztaltow."""
    def tarcza(r, k, g, x=0, y=0, splaszcz=1): walec(x*s, y*s, z, r*s, g, lakier_domu(k), .02, 40).scale.y = splaszcz
    if nazwa == 'piekarnia':
        tarcza(.95, KONTUR, .1, splaszcz=.72); tarcza(.85, 'D98E3C', .15, splaszcz=.7)
        for i in (-1, 0, 1):
            o = box('n', (-.07*s, .07*s), (-.36*s, .36*s), (0, .03), lakier_domu('F6E3B8'), 0); o.location = (i*.4*s, 0, z+.15); o.rotation_euler.z = -.45
    elif nazwa == 'pizzeria':
        tarcza(.95, KONTUR, .1); tarcza(.88, 'D98E3C', .13); tarcza(.74, ZOLTY, .16)
        for i in range(5): tarcza(.16, CZERWONY, .2, .45*math.cos(i*1.257), .45*math.sin(i*1.257))
    elif nazwa == 'kwiaciarnia':
        platki = [(.55*math.cos(i*math.pi/3), .55*math.sin(i*math.pi/3)) for i in range(6)]
        for x, y in platki: tarcza(.42, KONTUR, .1, x, y); tarcza(.35, ROZOWY, .14, x, y)
        tarcza(.32, ZOLTY, .2)
    elif nazwa == 'warsztat':
        tarcza(.95, KONTUR, .1); tarcza(.85, KREM, .14)
        for i in range(6): o = box('zab', (-.15*s, .15*s), (.35*s, .72*s), (0, .05), lakier_domu(GRANAT), .01); o.location.z = z+.14; o.rotation_euler.z = i*math.pi/3
        tarcza(.52, GRANAT, .19); tarcza(.22, KREM, .22)
    else: raise ValueError(f'Brak znaku sklepu {nazwa}')

def markiza(sciana, z, szer, kolor, wypust=.85, pasow=6):
    for i in range(pasow):
        a = -szer/2+i*szer/pasow
        o = prof('markiza', [(BOK-.02, z+.45), (BOK+wypust, z+.05), (BOK+wypust, z-.12), (BOK-.02, z-.02)], a, a+szer/pasow, lakier_domu(kolor if i % 2 else KREM), 0)
        if sciana == 'y': o.rotation_euler.z = -math.pi/2

def _parter(s, dach, swieci):
    plytka(s, -1.0, .86, 1.15, 1.6, lakier_domu(KREM), .13, .05); plytka(s, -1.0, .8, .84, 1.36, lakier_domu(dach), .17)
    plytka(s, -.72, .8, .14, .14, metal_domu(), .24)
    plytka(s, .72, .98, 1.95, 1.22, lakier_domu(KREM), .13, .05); plytka(s, .72, .98, 1.62, .92, lakier_domu(SWIATLO_W_OKNIE if swieci else SZYBA), .16)
    plytka(s, .72, .98, .1, .92, lakier_domu(KREM), .2)
def _okno(s, u, z, swieci):
    ram = lakier_domu(KREM); plytka(s, u, z, 1.24, 1.34, ram, .13, .05); plytka(s, u, z, .92, 1.04, lakier_domu(SWIATLO_W_OKNIE if swieci else SZYBA), .16)
    plytka(s, u, z, .09, 1.04, ram, .2, .01); plytka(s, u, z+.12, .92, .09, ram, .2, .01); plytka(s, u, z-.72, 1.45, .16, ram, .3, .04)
def snieg_na_dachu(): return M(SNIEG, .45, .4)
def _dach_spadowy(H, kolor):
    g, t, wys = BOK+.24, .8, 1.35; md = lakier_domu(kolor); H += .18
    rog = lambda r, z: [(-r, -r, z), (r, -r, z), (r, r, z), (-r, r, z)]
    finish(mesh('dach', rog(g, H)+rog(t, H+wys), [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]), md, .07)
    for strona in range(4):
        for u in (-1.5, -.75, 0, .75, 1.5):   # wytloczone zebra
            dl = 1-max(0, (abs(u)-t)/(g-t)); dol = Vector((u, -g+.04, H+.06)); gora = Vector((u, -g+(g-t)*dl, H+.02+(wys-.02)*dl)); d = gora-dol
            cyl('zebro', (0, 0, 0), .1, d.length, md, 'Z', 14, 0).matrix_local = Matrix.Rotation(strona*math.pi/2, 4, 'Z') @ Matrix.Translation((dol+gora)/2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    if SNIEG:   # zakrywa gore dachu, spod niej widac kolor i zebra
        a, b, od = 1.72, .86, .52; finish(mesh('snieg', rog(a, H+od)+rog(b, H+wys+.16), [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]), snieg_na_dachu(), .1); md = snieg_na_dachu()
    box('czapa', (-.86, .86), (-.86, .86), (H+1.3, H+1.44), md, .05)
    box('komin', (1.0, 1.5), (.95, 1.45), (H+.3, H+1.7), lakier_domu(CZERWONY if kolor != CZERWONY else GRANAT), .05); box('daszek', (.93, 1.57), (.88, 1.52), (H+1.64, H+1.8), metal_domu(), .04)
def _dach_plaski(H, kolor, wieza):
    g = BOK+.28; md = lakier_domu(kolor)
    for a, b in (((-g, g), (-g, -g+.24)), ((-g, g), (g-.24, g)), ((-g, -g+.24), (-g, g)), ((g-.24, g), (-g, g))): box('attyka', a, b, (H+.1, H+.62), md, .07, 3)
    for i in range(-2, 3): box('fala', (-g+.3, g-.3), (i*.85-.24, i*.85+.24), (H+.1, H+.3), M('B9C2C8', .3, metal=1, zuzycie=ZUZYCIE_DOMU), .09, 3)
    if SNIEG: box('snieg', (-g+.26, g-.26), (-g+.26, g-.26), (H+.12, H+.46), snieg_na_dachu(), .12, 3)
    if not wieza: return
    for a in (-.45, .45):
        for b in (-.45, .45): walec(-.5+a, .5+b, H+.2, .07, .9, metal_domu(), 0, 10)
    walec(-.5, .5, H+1.0, .85, 1.1, lakier_domu(ZOLTY), .06); walec(-.5, .5, H+1.3, .89, .14, metal_domu(), .03); stozek((-.5, .5, H+2.1), .95, .07, .55, lakier_domu(CZERWONY), 32, .04)
def _dach_ze_znakiem(H, kolor, sklep):
    g = BOK+.28
    box('dach', (-g, g), (-g, g), (H+.18, H+.46), lakier_domu(kolor), .07, 3); box('pole', (-g+.36, g-.36), (-g+.36, g-.36), (H+.4, H+.5), lakier_domu(KREM), .02)
    if SNIEG:
        for x, y, r in ((-g+.5, -g+.5, .55), (g-.45, g-.5, .7), (-g+.45, g-.6, .5)): kula((x, y, H+.42), r, snieg_na_dachu(), .35, 20)
    znak(sklep, H+.48, 1.8)

def budynek(pietra, nr=0, sklep=None):
    if sklep: _, sciana, dach, fuga, pasy = SKLEPY[sklep]
    else: sciana, dach, fuga = DOMY[nr]
    H = pietra*PIETRO; cegla = dict(relief=('cegla', 1.15, .6, .08), wzor=('cegla', 1.15, .5, .3), kolor2=fuga) if fuga else {}
    box('sciany', (-BOK, BOK), (-BOK, BOK), (0, H), lakier_domu(sciana, **cegla), .07, 3)
    for a in (-1, 1):   # narozne pilastry
        for b in (-1, 1): box('pilaster', sorted((a*(BOK-.32), a*(BOK+.1))), sorted((b*(BOK-.32), b*(BOK+.1))), (0, H), lakier_domu(KREM), .05)
    for s in 'xy':
        plytka(s, 0, .2, 4.5, .4, lakier_domu(KONTUR), .16, .04)
        _parter(s, dach, (nr+(s == 'x')) % 2)
        for f in range(1, pietra):
            plytka(s, 0, f*PIETRO+.02, 4.55, .2, lakier_domu(dach), .17, .05)
            for u in (-1.0, 1.0): _okno(s, u, (f+.55)*PIETRO, (f*2+nr+(u > 0)+(s == 'x')) % 3 == 0)
        if sklep: markiza(s, PIETRO-.32, 4.0, pasy)
    g = BOK+.28; box('okap', (-g, g), (-g, g), (H-.04, H+.2), lakier_domu(dach), .07, 3)
    if sklep: _dach_ze_znakiem(H, dach, sklep)
    elif pietra <= 2 and not TYLKO_PLASKIE_DACHY: _dach_spadowy(H, dach)
    elif pietra <= 2: _dach_plaski(H, dach, False)
    else: _dach_plaski(H, dach, nr % 2 == 0)
