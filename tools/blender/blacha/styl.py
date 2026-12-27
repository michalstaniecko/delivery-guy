"""Styl gry "Blacha": jedyne miejsce z kolorami, swiatlem i wymiarami grafik. Zasady opisuje docs/grafika.md."""

CZERWONY, GRANAT, ZOLTY, MORSKI, ZIELEN = 'C8372D', '1D4E7A', 'F2B705', '2E8C8A', '1F6B3F'
KREM, CHLODNA_BIEL, KONTUR = 'F6F4EE', 'DDE6E4', '16222E'
SZYBA, SWIATLO_W_OKNIE, ROZOWY, METAL, BRAZ = '2A5E86', 'FFD34A', 'D9276B', 'D5D9DD', '6B3A22'
KRAWEZNIK = 'F2EFE6'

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

# (nadwozie, drugi kolor, skrzynia)
AUTA = {
    'van': (GRANAT, ZOLTY), 'pickup': (CZERWONY, KREM), 'sport': ('2F8F46', ZOLTY),
    'hatchback': (ZOLTY, '20242B'), 'sedan': (MORSKI, KREM), 'estate': ('8E1F2F', KREM), 'suv': (KREM, CZERWONY),
    'offroader': ('5C7A3A', KREM), 'courier': (ZOLTY, CZERWONY), 'truck': (CZERWONY, GRANAT, KREM),
    'tipper': ('F28A1C', KREM), 'excavator': (ZOLTY, '20242B'), 'loader': (ZOLTY, '20242B'),
}

LAKIER = dict(r=.24, coat=.7)
BLACHA_AUTA = dict(r=.25, coat=1, relief=('szum', .55, .5, .22))

# Skala wzorow podloza liczy sie w powtorzeniach na kafelek, zeby kafelki laczyly sie bez szwu.
DROGA = dict(kolor='33434F', r=.5, coat=.2)
CHODNIK = dict(kolor='A9C4C6', r=.35, coat=.4, relief=('plyty', 1, 1, .12), wzor=('plyty', 1, .5, .3), kolor2='7FA0A3')
TRAWA = dict(kolor='4E9F3D', r=.35, coat=.5, relief=('kropki', 3, .9, .35), wzor=('kropki', 3, .3, .06), kolor2='62AE49')
WODA = dict(kolor='2F9FCF', r=.2, coat=1, metal=.35, relief=('fale', 1, .8, .5))
WYSOKOSC_CHODNIKA, WYSOKOSC_TRAWY, POZIOM_WODY = .2, .32, -.4
SZEROKOSC_KRAWEZNIKA, PROMIEN_ROGU = .42, 1.5

# Swiatlo: skad swieci (x w prawo ekranu, -y do kamery, z w gore). Ten sam kierunek ma cien w src/core/props/propPose.ts.
KLUCZ = (-.6, -.25, 1.3)
MOC_KLUCZA, KAT_KLUCZA, WYPELNIENIE, OTOCZENIE, EKSPOZYCJA = 2.3, 2, .25, .5, -.55

# Auta: krotsze i grubsze od prawdziwych, z wiekszymi kolami.
SKROCENIE_AUTA, SKALA_AUTA = .9, 1.1
