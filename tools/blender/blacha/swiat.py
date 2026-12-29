"""Renderuje budynki i drzewa: jeden obrazek z siatka modeli i drugi z ich cieniami.
Uzycie:  render.sh swiat [magazyn tree ...]   (albo: blender -b -P swiat.py -- [--out katalog]); z nazwami tylko modele, ktore sie tak zaczynaja"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from baza import *
from budynki import budynek
from drzewa import drzewo
from magazyn import kawalki_magazynu
from styl import *
GESTOSC, NADPROBKOWANIE = 2, 2   # zloz.py zmniejsza obrazek o NADPROBKOWANIE

def zbuduj(buduj, nazwa): buduj(); return scal(nazwa), Matrix()
def wybrany(nazwa): return not opcje.co or any(nazwa.startswith(q) for q in opcje.co)
modele = [('trees/tree', f'tree-{i+1}', (lambda d=d: drzewo(*d)), .32) for i, d in enumerate(DRZEWA)]
for pietra in (1, 2, 3, 4):
    modele += [(f'buildings/building-{pietra}', f'building-{pietra}-{nr+1}', (lambda p=pietra, n=nr: budynek(p, n)), .2) for nr in range(len(DOMY))]
    modele += [(f'buildings/building-{pietra}', f'building-{pietra}-{s}', (lambda p=pietra, s=s: budynek(p, 1, s)), .2) for s, opis in SKLEPY.items() if opis[0] == pietra]
# (element, nazwa, funkcja zwracajaca siatke i jej przesuniecie na srodek kafelka, wysokosc podloza)
modele = [(e, n, (lambda b=b, n=n: zbuduj(b, n)), h) for e, n, b, h in modele if wybrany(n)]
if wybrany('magazyn'): modele += [(f'buildings/warehouse-{w+1}-{k+1}', f'warehouse-{w+1}-{k+1}', (lambda m=me, t=t: (m, t)), .2) for k, w, me, t in kawalki_magazynu()]

KOMORKA = (288, 224); KOLUMN = 6; PUNKT = (112, 176)   # komorka siatki w pikselach swiata i punkt stania w niej
siatka, cienie, opis = [], [], []
for i, (element, nazwa, buduj, wysokosc) in enumerate(modele):
    me, na_srodek = buduj(); k, w = i % KOLUMN, i//KOLUMN
    x, y = k*KOMORKA[0]+PUNKT[0], w*KOMORKA[1]+PUNKT[1]
    miejsce = Matrix.Translation((x/PIKSELE_NA_METR, -y/PIKSELE_NA_METR/math.sin(ELEWACJA), 0)); stoi = obrot(-math.pi/4) @ na_srodek
    siatka.append(postaw(me, miejsce @ Matrix.Translation((0, 0, wysokosc)) @ stoi)); cienie.append(postaw(me, miejsce @ Matrix.Translation((0, 0, .01)) @ NA_ZIEMIE @ stoi))
    punkty = [na_ekran(*(stoi @ v.co + Vector((0, 0, wysokosc)))) for v in me.vertices]
    opis.append(dict(element=element, nazwa=nazwa, komorka=[k, w], punkty=[[round(a, 1), round(b, 1)] for a, b in {(round(a), round(b)) for a, b in punkty}]))
wymiar = (KOLUMN*KOMORKA[0], -(-len(modele)//KOLUMN)*KOMORKA[1]); srodek = (wymiar[0]/2, wymiar[1]/2)
zapisz_opis('swiat', dict(komorka=KOMORKA, punkt=PUNKT, gestosc=GESTOSC, nadprobkowanie=NADPROBKOWANIE, modele=opis))
z = ziemia(CHODNIK['kolor'])
for o in cienie: o.hide_render = True
renderuj('swiat', srodek, wymiar, GESTOSC*NADPROBKOWANIE)
z.hide_render = True
for a, b in zip(siatka, cienie): a.hide_render, b.hide_render = True, False
renderuj('swiat_cienie', srodek, wymiar, GESTOSC, 8)
