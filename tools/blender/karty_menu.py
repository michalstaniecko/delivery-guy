"""Wycina z arkuszy aut obrazki do kart wyboru auta w menu: nazwa-card.webp.
Uzycie:  python karty_menu.py [--dir ../../public/assets/vehicles]
Wymaga:  pip install pillow"""
from PIL import Image
import argparse, glob, json, os
here = os.path.dirname(os.path.abspath(__file__))
p = argparse.ArgumentParser(); p.add_argument('--dir', default=os.path.join(here, '../../public/assets/vehicles')); a = p.parse_args()

PRZODEM_W_PRAWO_W_DOL = 120 / 128   # czesc pelnego obrotu
for meta in sorted(glob.glob(f'{a.dir}/*.meta.json')):
    m = json.load(open(meta)); size = m['frame_size']; sheet = meta.replace('.meta.json', '.webp')
    i = round(m['directions'] * PRZODEM_W_PRAWO_W_DOL); x, y = i % m['columns'] * size, i // m['columns'] * size
    top = round(size * .02)   # nad dachem jest jeszcze kluczyk
    Image.open(sheet).convert('RGBA').crop((x, y + top, x + size, y + top + size * 13 // 16)).save(meta.replace('.meta.json', '-card.webp'), quality=90, method=6)
