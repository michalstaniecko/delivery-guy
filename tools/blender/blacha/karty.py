"""Renderuje auta gracza do kart wyboru auta w menu, w ich zwyklym kolorze. Karty sklada z tego zloz.py.
Uzycie:  render.sh karty van pickup ...   (bez nazw wszystkie)"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from baza import *
from styl import *
import bryly_aut
KADR, WYSOKOSC_CELU, PIKSELI, NADPROBKOWANIE = 6, .8, 256, 2   # metry kadru i wysokosc, na ktora patrzy jego srodek, jak w grze
PRZODEM_W_PRAWO_W_DOL = 2*math.pi*120/128
farby = json.load(open(os.path.join(TU, '../../../src/core/car/paints.json')))

ziemia_ = ziemia(DROGA['kolor']); bok = KADR*PIKSELE_NA_METR
for nazwa in opcje.co or list(bryly_aut.AUTA_GRACZA):
    bryly_aut.KOLOR_KLUCZOWY = farby[nazwa][0][1:]; me = bryly_aut.auto(nazwa); obrocone = obrot(PRZODEM_W_PRAWO_W_DOL) @ Matrix.Scale(SKALA_AUTA, 4)
    auto = postaw(me, obrocone); cien = postaw(me, Matrix.Translation((0, 0, .01)) @ NA_ZIEMIE @ obrocone)
    for ktore, widoczny, ukryty in (('', auto, cien), ('_cien', cien, auto)):
        widoczny.hide_render, ukryty.hide_render, ziemia_.hide_render = False, True, ktore == '_cien'
        renderuj(f'karta_{nazwa}{ktore}', (0, -WYSOKOSC_CELU*math.cos(ELEWACJA)*PIKSELE_NA_METR), (bok, bok), PIKSELI*NADPROBKOWANIE/bok, 8 if ktore else None)
    for o in (auto, cien): bpy.data.objects.remove(o)
