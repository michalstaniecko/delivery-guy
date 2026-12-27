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
def drzewo(rodzaj, kolor):
    walec(0, 0, 0, .95, .16, lakier_drzewa(ZIELEN), .05); walec(0, 0, .1, .24, 1.7, lakier_drzewa(BRAZ), .02); m = lakier_drzewa(kolor)
    if rodzaj == 'choinka':
        for z, r, h in ((1.4, 1.8, 1.7), (2.55, 1.45, 1.6), (3.65, 1.05, 1.7)): _lejek(z, r, .25, h, m)
        kula((0, 0, 5.4), .17, metal_domu()); return
    kula((0, 0, 3.3), 1.7, m, .98, 40); cyl('szew', (0, 0, 3.3), 1.78, .12, lakier_drzewa(ZOLTY), 'Z', 40, .03)
    ciemniejszy = '%02X%02X%02X' % tuple(int(int(kolor[i:i+2], 16)*.72) for i in (0, 2, 4))
    for i in range(6): cyl('rebro', (0, 0, 3.3), 1.72, .09, lakier_drzewa(ciemniejszy), 'Y', 40, .02).rotation_euler.z = i*math.pi/6
