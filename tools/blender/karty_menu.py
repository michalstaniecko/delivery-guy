"""Wycina z arkuszy aut obrazki do kart wyboru auta w menu: nazwa-card.webp.
Uzycie:  python karty_menu.py [--dir ../../public/assets/vehicles]
Wymaga:  pip install pillow numpy"""
from PIL import Image
import numpy as np
import argparse, glob, json, os
here = os.path.dirname(os.path.abspath(__file__))
p = argparse.ArgumentParser(); p.add_argument('--dir', default=os.path.join(here, '../../public/assets/vehicles')); a = p.parse_args()

FARBY = json.load(open(os.path.join(here, '../../src/core/car/paints.json')))
def pomaluj(obrazek, farba):
    """To samo, co robi gra w src/game/car/paintwork.ts: zamienia kolor kluczowy na farbe."""
    px = np.asarray(obrazek).astype(float); ile = np.maximum(0, px[..., 1]-np.maximum(px[..., 0], px[..., 2])); px[..., 1] -= ile
    for i in range(3): px[..., i] += ile*int(farba[1+2*i:3+2*i], 16)/255
    return Image.fromarray(px.clip(0, 255).round().astype('uint8'), 'RGBA')

PRZODEM_W_PRAWO_W_DOL = 120 / 128   # czesc pelnego obrotu
for meta in sorted(glob.glob(f'{a.dir}/*.meta.json')):
    m = json.load(open(meta)); size = m['frame_size']; sheet = meta.replace('.meta.json', '.webp')
    i = round(m['directions'] * PRZODEM_W_PRAWO_W_DOL); x, y = i % m['columns'] * size, i // m['columns'] * size
    top = round(size * .02)   # nad dachem jest jeszcze kluczyk
    karta = Image.open(sheet).convert('RGBA').crop((x, y + top, x + size, y + top + size * 13 // 16))
    pomaluj(karta, FARBY[os.path.basename(sheet)[:-5]][0]).save(meta.replace('.meta.json', '-card.webp'), quality=90, method=6)
