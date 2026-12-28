"""Bryly aut: istniejace modele (../van_sprites.py itd.) w lakierze i proporcjach zabawki. Modele dla gry zapisuje z nich modele.py."""
from baza import *
from styl import *
AUTA_GRACZA = {'van': 'van_sprites.py', 'pickup': 'pickup_sprites.py', 'sport': 'sport_sprites.py'}
KURZ_SIEGA = {'sport': .85, 'hatchback': 1.15, 'sedan': 1.1, 'estate': 1.1}                 # niskie auto z kurzem do 1,35 m byloby cale szare
KLUCZYK = {'van': (-.66, 2.42, .56), 'pickup': (-.07, 2.1, .82), 'sport': (-.3, 1.37, .82)}   # miejsce na dachu: wzdluz auta, wysokosc i wielkosc; na vanie mniejszy, bo wychodzi z klatki
CZESCI_KOL = ('opona', 'felga', 'piasta', 'klocek', 'otwor', 'scianka', 'snorkel', 'snorkel_g')
POWIEKSZENIE_KOL = {'pickup': 1, 'excavator': 1, 'loader': 1, 'sport': 1.06, 'offroader': 1.03, 'truck': 1.05, 'tipper': 1.05}

def zbuduj_model(nazwa):
    """Wykonuje skrypt modelu bez jego wlasnego renderu."""
    plik = os.path.join(BLENDER, AUTA_GRACZA.get(nazwa, 'ruch_uliczny.py'))
    kod = open(plik).read().split('\nglobals()[AUTO]()')[0].replace("renderuj('", "(lambda *a: 0)('")
    ns = {'__file__': plik, '__name__': 'model'}; exec(compile(kod, plik, 'exec'), ns)
    if nazwa not in AUTA_GRACZA: ns[nazwa]()
def material_zabawki(nazwa_materialu, kolory, ziarno, siega_kurzu):
    n = nazwa_materialu.split('.')[0]
    def lak(k): return M(k, **BLACHA_AUTA, zuzycie=dict(ZUZYCIE_AUTA, siega=siega_kurzu), ziarno=ziarno)
    def zakurzony(kolor, r, coat=0, metal=0): return M(kolor, r, coat, metal, zuzycie=ZUZYCIE_KOL, ziarno=ziarno)
    if n in ('lakier', 'lakier_van', 'lakier_sport', 'maszyna') or n.startswith('l_'): return lak(KOLOR_KLUCZOWY)
    if n in ('krem', 'pas_f', 'pasek'): return lak(kolory[0])
    if n == 'skrzynia_t': return lak(kolory[1] if len(kolory) > 1 else KREM)
    if n == 'szyba': return M('BFD3DE', .06, 1, zuzycie=ZUZYCIE_SZYB, ziarno=ziarno)
    if n in ('ciemny', 'paka'): return zakurzony('A9B0B7', .32, metal=1)   # podwozie i paka z golej blachy
    if n in ('chrom', 'stal'): return zakurzony('D9DDE2', .2, metal=1)
    if n == 'reflektor': return M('FFF3B0', .15, .6)
    if n in ('tylne', 'kierunkowskaz'): return M('E3202A', .2, .6)
    if n == 'piach': return M('8F7F68', .9)
    if n in ('drewno', 'karton'): return M(ZOLTY, .35, .6)
    if n == 'drewno2': return M(CZERWONY, .5)
    if n == 'beczka': return M('1E6FD9', .35, .4)
    return zakurzony('24262B', .6)
def kolo(x, y, z, r, szer, strona, ziarno):
    def zakurzony(kolor, r, metal=0): return M(kolor, r, metal=metal, zuzycie=ZUZYCIE_KOL, ziarno=ziarno)
    lico = y+strona*szer/2; blysk = zakurzony('D4D8DC', .16, 1)
    cyl('k', (x, y, z), r, szer, zakurzony('1B1D21', .62), 'Y', 40, .05); cyl('k', (x, lico-strona*.005, z), r*.8, .03, zakurzony('F2F3F0', .4), 'Y', 36, .01)
    cyl('k', (x, lico+strona*.01, z), r*.6, .06, blysk, 'Y', 32, .025); cyl('k', (x, lico+strona*.05, z), r*.3, .06, blysk, 'Y', 24, .03)
def kluczyk(x, z, s):
    """Nakrecany kluczyk, po ktorym poznaje sie auto gracza."""
    zloty = M(ZOLTY, .2, .3, .6); walec(x, 0, z, .09*s, .7*s, zloty, .01, 14)
    for strona in (-1, 1):
        ucho = cyl('ucho', (x, strona*.4*s, z+1.0*s), .44*s, .15*s, zloty, 'X', 36, .03); otwor = cyl('otwor', (x, strona*.42*s, z+1.0*s), .22*s, 1, zloty, 'X', 28, 0)
        otwor.hide_render = otwor.hide_viewport = True; otwor.modifiers.clear()
        b = ucho.modifiers.new('cut', 'BOOLEAN'); b.operation = 'DIFFERENCE'; b.object = otwor; b.solver = 'EXACT'; bpy.context.view_layer.update(); ucho.modifiers.move(0, len(ucho.modifiers)-1)
def auto(nazwa):
    zbuduj_model(nazwa); ziarno = 7.3*list(AUTA).index(nazwa); sx = .97 if nazwa in ('excavator', 'loader') else SKROCENIE_AUTA; kola = []; bpy.context.view_layer.update()
    for o in list(root.children):
        n = o.name.split('.')[0]
        if n == 'opona' and o.location.z < 1: kola.append((*o.location, o.dimensions.x/2, .36 if nazwa == 'pickup' else min(o.dimensions.z, o.dimensions.y)))
        if n in CZESCI_KOL: bpy.data.objects.remove(o); continue
        for i, m in enumerate(o.data.materials): o.data.materials[i] = material_zabawki(m.name, AUTA[nazwa], ziarno, KURZ_SIEGA.get(nazwa, ZUZYCIE_AUTA['siega']))
        for mod in o.modifiers:
            if mod.type == 'BEVEL' and mod.width >= .045: mod.width = min(.15, mod.width*1.5); mod.segments = 4
        o.location.x *= sx
        if not n.startswith('nadkole'): o.scale.x *= sx
    pk = POWIEKSZENIE_KOL.get(nazwa, 1.1)
    for x, y, z, r, szer in kola: kolo(x*sx, y+(.05 if y > 0 else -.05), z*pk, r*pk, szer*1.1, 1 if y > 0 else -1, ziarno)
    if nazwa == 'sport':
        for s in (-1, 1): cyl('numer', (-.08, s*.885, .62), .23, .02, M(KREM, .3, .6), 'Y', 32, 0); box('jeden', (-.12, -.03), sorted((s*.89, s*.9)), (.48, .76), M(KONTUR, .4), 0)
    if nazwa in KLUCZYK: kluczyk(*KLUCZYK[nazwa])
    return scal(nazwa)
