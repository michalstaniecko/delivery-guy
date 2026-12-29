"""Styl gry "Blacha": jedyne miejsce z kolorami, swiatlem i wymiarami grafik. Zasady opisuje docs/grafika.md."""

CZERWONY, GRANAT, ZOLTY, MORSKI, ZIELEN = 'C8372D', '1D4E7A', 'F2B705', '2E8C8A', '1F6B3F'
KREM, CHLODNA_BIEL, KONTUR = 'F6F4EE', 'DDE6E4', '16222E'
SZYBA, SWIATLO_W_OKNIE, ROZOWY, METAL, BRAZ = '2A5E86', 'FFD34A', 'D9276B', 'D5D9DD', '6B3A22'
KRAWEZNIK, BLOTO_PRZY_KRAWEZNIKU, BLOTO_PRZY_KRAWEZNIKU_2 = 'E3DFD3', '35403F', '3E4038'

# (sciana, dach, fuga) kolejnych wariantow domu; bez fugi sciana jest gladka
DOMY = [
    (CZERWONY, GRANAT, 'E88F7C'),
    (CHLODNA_BIEL, CZERWONY, None),
    (MORSKI, ZOLTY, '7FBDB9'),
    (ZOLTY, ZIELEN, None),
    (CHLODNA_BIEL, GRANAT, 'A9BDBD'),
]
# sklep: (pietra, sciana, dach, fuga, pasy markizy); znak sklepu lezy na dachu
SKLEPY = {
    'piekarnia': (2, CZERWONY, GRANAT, 'E88F7C', CZERWONY),
    'kwiaciarnia': (2, CHLODNA_BIEL, ZIELEN, None, ZIELEN),
    'pizzeria': (3, ZOLTY, CZERWONY, None, CZERWONY),
    'warsztat': (3, MORSKI, GRANAT, '7FBDB9', GRANAT),
}
DRZEWA = [('choinka', '2F8F46'), ('kula', '2F8F46'), ('choinka', ZIELEN), ('kula', '7DBB3C'), ('kula', ZIELEN)]

# drugi kolor auta (i skrzynia ciezarowki); kolory nadwozia sa w src/core/car/paints.json
AUTA = {
    'van': (ZOLTY,), 'pickup': (KREM,), 'sport': (ZOLTY,),
    'hatchback': ('20242B',), 'sedan': (KREM,), 'estate': (KREM,), 'suv': (CZERWONY,),
    'offroader': (KREM,), 'courier': (CZERWONY,), 'truck': (GRANAT, KREM),
    'tipper': (KREM,), 'excavator': ('20242B',), 'loader': ('20242B',),
}

LAKIER = dict(r=.24, coat=.7)
BLACHA_AUTA = dict(r=.25, coat=1, relief=('szum', .55, .5, .22))

# Slady uzywania: zabawka, ktora ktos sie bawil. Liczby 0..1, wysokosci w metrach.
# odpryski: jak latwo farba schodzi do blachy (najpierw na krawedziach); kurz: ile go przy ziemi i do jakiej wysokosci siega;
# zacieki: pionowe smugi po deszczu; rdza: obwodka odpryskow.
KURZ, RDZA, SADZA, GOLA_BLACHA = '8C7A62', '9A4F2A', '39352F', 'A3AAAE'
ZUZYCIE_AUTA = dict(odpryski=.8, kurz=.95, siega=1.35, zacieki=.3, rdza=.8)
ZUZYCIE_KOL = dict(odpryski=0, kurz=.8, siega=1.7, zacieki=0, rdza=0)
ZUZYCIE_SZYB = dict(odpryski=0, kurz=.4, siega=1.9, zacieki=0, rdza=0)
ZUZYCIE_DOMU = dict(odpryski=.44, kurz=.7, siega=1.6, zacieki=.65, rdza=.8)
ZUZYCIE_DRZEWA = dict(odpryski=.42, kurz=.45, siega=.9, zacieki=.2, rdza=.8)
# W tym kolorze jest lakier nadwozia na teksturze, a gra podmienia go na farbe z src/core/car/paints.json.
KOLOR_KLUCZOWY = '00FF00'

# Skala wzorow podloza liczy sie w powtorzeniach na kafelek, zeby kafelki laczyly sie bez szwu.
DROGA = dict(kolor='33434F', r=.5, coat=.2)
CHODNIK = dict(kolor='A9C4C6', r=.35, coat=.4, relief=('plyty', 1, 1, .12), wzor=('plyty', 1, .5, .3), kolor2='7FA0A3')
TRAWA = dict(kolor='4E9F3D', r=.35, coat=.5, relief=('kropki', 3, .9, .35), wzor=('kropki', 3, .3, .06), kolor2='62AE49')
WODA = dict(kolor='2F9FCF', r=.2, coat=1, metal=.35, relief=('fale', 1, .8, .5))
WYSOKOSC_CHODNIKA, WYSOKOSC_TRAWY, POZIOM_WODY = .2, .32, -.4
SZEROKOSC_KRAWEZNIKA, PROMIEN_ROGU = .42, 1.5

# Swiatlo: skad swieci (x w prawo ekranu, -y do kamery, z w gore). Ten sam kierunek ma cien w src/core/props/propPose.ts i auta w src/game/car/vehicleShaders.ts.
KLUCZ = (-.6, -.25, 1.3)
MOC_KLUCZA, KAT_KLUCZA, WYPELNIENIE, OTOCZENIE, EKSPOZYCJA = 2.3, 2, .25, .5, -.55

# Auta: krotsze i grubsze od prawdziwych, z wiekszymi kolami.
SKROCENIE_AUTA, SKALA_AUTA = .9, 1.1

# Slad pod trawa przy krawezniku i ksztalt dachow; zmieniaja sie z klimatem.
ZIEMIA_POD_TRAWA, KEPKA = '7A6244', '2F8F46'
SNIEG = None              # kolor sniegu na dachach i drzewach albo None
TYLKO_PLASKIE_DACHY = False
OZDOBY_TRAWY = ['kwiaty', 'kepki', 'kepki', 'gola_ziemia']
OZDOBY_CHODNIKA = ['pekniecie_plyt', 'plama', 'liscie', 'chwasty']
BRUD_TRAWY, BRUD_CHODNIKA = '8A7B45', '66786F'

# Klimat miasta podmienia tylko to, co wypisane; reszta stylu jest wspolna. Pliki trafiaja do public/assets/world/climates.
KLIMATY = {
    'pustynia': dict(
        TRAWA=dict(kolor='E39A2D', r=.5, coat=.3, relief=('fale', 1, .7, .45), wzor=('fale', 1, .62, .3), kolor2='EDB04A'),
        WODA=dict(kolor='22AFA8', r=.2, coat=1, metal=.35, relief=('fale', 1, .8, .5)),
        ZIEMIA_POD_TRAWA='A85A24', KEPKA='6C9A3A', KURZ='D08A3C', BRUD_TRAWY='B8641F', BRUD_CHODNIKA='B98A55',
        OZDOBY_TRAWY=['kepki', 'kamienie', 'kamienie', 'gola_ziemia'], OZDOBY_CHODNIKA=['pekniecie_plyt', 'plama', 'nawiane', 'nawiane'],
        TYLKO_PLASKIE_DACHY=True,
        DOMY=[('D9602F', KREM, None), (KREM, MORSKI, None), (ZOLTY, CZERWONY, None), (MORSKI, ZOLTY, None), (CZERWONY, KREM, 'E88F7C')],
        DRZEWA=[('kaktus', '2F8F46'), ('palma', '2F8F46'), ('kaktus', ZIELEN), ('palma', '7DBB3C'), ('kaktus', '7DBB3C')],
    ),
    'zima': dict(
        TRAWA=dict(kolor='E3EDF3', r=.45, coat=.4, relief=('kropki', 3, .8, .3), wzor=('kropki', 3, .3, .08), kolor2='F4F9FB'),
        CHODNIK=dict(kolor='86A9BD', r=.35, coat=.4, relief=('plyty', 1, 1, .12), wzor=('plyty', 1, .5, .3), kolor2='64879C'),
        WODA=dict(kolor='3F8FC4', r=.12, coat=1, metal=.35, relief=('fale', 1, .5, .3)),
        SNIEG='F1F7FA', ZIEMIA_POD_TRAWA='A9C0CF', KEPKA='F4F9FB', KURZ='E6EFF4', BRUD_TRAWY='B4CBDA', BRUD_CHODNIKA='D5E3EB',
        OZDOBY_TRAWY=['kepki', 'kepki', 'kamienie'], OZDOBY_CHODNIKA=['pekniecie_plyt', 'nawiane', 'nawiane', 'nawiane'],
        DRZEWA=[('choinka', '2F8F46'), ('kula', '2F8F46'), ('choinka', ZIELEN), ('choinka', '2E8C8A'), ('kula', ZIELEN)],
    ),
}
def zastosuj(klimat):
    """Wolana przez baza.py, zanim inne skrypty wezma stad kolory."""
    if klimat: globals().update(KLIMATY[klimat])
