"""Drzewa: karbowana choinka i zebrowana kula na granatowo-zielonej podstawce."""
from baza import *
from styl import *

def _lejek(z, r, r2, h, m):
    def buduj(bm):
        n = 48; kat = lambda i: 2*math.pi*i/n; karb = lambda i: r*(1+.07*math.cos(12*kat(i)))
        dol = [bm.verts.new((karb(i)*math.cos(kat(i)), karb(i)*math.sin(kat(i)), z)) for i in range(n)]
        gora = [bm.verts.new((r2*math.cos(kat(i)), r2*math.sin(kat(i)), z+h)) for i in range(n)]
        for i in range(n): bm.faces.new((dol[i], dol[(i+1) % n], gora[(i+1) % n], gora[i]))
        bm.faces.new(gora); bm.faces.new(dol[::-1])
    bryla('lejek', buduj, (0, 0, 0), m)
def _kaktus(m, ciemniejszy):
    def slup(x, y, z, r, h):
        walec(x, y, z, r, h, m, .05, 24); kula((x, y, z+h), r, m, .9, 24)
        for i in range(8): walec(x+r*math.cos(i*math.pi/4), y+r*math.sin(i*math.pi/4), z, .07, h+.02, lakier_drzewa(ciemniejszy), .02, 8)
    slup(0, 0, .1, .62, 4.3); kula((0, 0, 5.05), .3, lakier_drzewa(ZOLTY), .6, 12)
    for strona, z, h in ((1, 1.9, 1.5), (-1, 1.3, 1.9)):   # ramiona w poprzek kadru
        x, y = strona*1.25*math.sqrt(.5), strona*1.25*math.sqrt(.5)
        cyl('ramie', (x/2, y/2, z), .36, 1.25, m, 'X', 20, .04).rotation_euler.z += math.pi/4; kula((x, y, z), .4, m, 1, 20); slup(x, y, z, .38, h)
def _palma(m, ciemniejszy):
    for i in range(8): walec(.05*i, -.05*i, .1+i*.5, .34-.015*i, .54, lakier_drzewa(BRAZ if i % 2 else '8A4F2E'), .05, 20)
    x, y, z = .4, -.4, 4.2
    for i in range(9):
        kat = i*2*math.pi/9; w, zielen = 0, m if i % 2 else lakier_drzewa(ciemniejszy)
        for j in range(5):   # lisc z zachodzacych na siebie blach, coraz bardziej opadajacych
            o = box('lisc', (-.12, .62), (-(.42-.07*j), .42-.07*j), (-.05, .05), zielen, .03)
            spadek = -.35+.32*j; o.rotation_euler = (0, spadek, kat); o.location = (x+w*math.cos(kat), y+w*math.sin(kat), z); z -= math.sin(spadek)*.5; w += math.cos(spadek)*.5
        z = 4.2
    for i in range(3): kula((x+.35*math.cos(i*2.1), y+.35*math.sin(i*2.1), 3.95), .24, lakier_drzewa(BRAZ), 1, 14)
def drzewo(rodzaj, kolor):
    walec(0, 0, 0, .95, .16, lakier_drzewa(ZIELEN), .05); m = lakier_drzewa(kolor)
    ciemniejszy = '%02X%02X%02X' % tuple(int(int(kolor[i:i+2], 16)*.72) for i in (0, 2, 4))
    if rodzaj == 'kaktus': _kaktus(m, ciemniejszy); return
    if rodzaj == 'palma': _palma(m, ciemniejszy); return
    walec(0, 0, .1, .24, 1.7, lakier_drzewa(BRAZ), .02); snieg = SNIEG and M(SNIEG, .45, .4)
    if rodzaj == 'choinka':
        for z, r, h in ((1.4, 1.8, 1.7), (2.55, 1.45, 1.6), (3.65, 1.05, 1.7)):
            _lejek(z, r, .25, h, m)
            if snieg: _lejek(z+h*.42, r*.68, .27, h*.62, snieg)   # czapa na gornej polowie galezi
        kula((0, 0, 5.4), .17, metal_domu()); return
    kula((0, 0, 3.3), 1.7, m, .98, 40); cyl('szew', (0, 0, 3.3), 1.78, .12, lakier_drzewa(ZOLTY), 'Z', 40, .03)
    if snieg: kula((0, 0, 4.0), 1.42, snieg, .82, 32)
    for i in range(6): cyl('rebro', (0, 0, 3.3), 1.72, .09, lakier_drzewa(ciemniejszy), 'Y', 40, .02).rotation_euler.z = i*math.pi/6
