"""Sklada klatki z frames/nazwa w arkusz gry nazwa.webp (auto z cieniem) i nazwa.meta.json.
Uzycie:  python zloz_arkusze.py --auto pickup|sport|van|... [--frames frames/nazwa] [--out ../../public/assets/vehicles] [--cols 16] [--size 256]
Wymaga:  pip install pillow numpy
Liczba kierunkow wynika z liczby klatek auto_*.png."""
from PIL import Image
import argparse, glob, json, math, os
import numpy as np
p = argparse.ArgumentParser()
here = os.path.dirname(os.path.abspath(__file__))
p.add_argument('--auto', default='pickup'); p.add_argument('--frames'); p.add_argument('--out', default=os.path.join(here, '../../public/assets/vehicles'))
p.add_argument('--cols', type=int, default=16); p.add_argument('--size', type=int, default=256)
p.add_argument('--ortho', type=float, default=6.0, help='kadr z renderu; dla ruchu ulicznego KADR z ruch_uliczny.py')
a = p.parse_args()
a.frames = a.frames or f'frames/{a.auto}'

N = len(glob.glob(f'{a.frames}/auto_*.png'))
if N == 0 or N % a.cols: raise SystemExit(f'{N} klatek nie wypelnia arkusza o {a.cols} kolumnach')

def small(im):   # skalowanie na premultiplied alpha, bez ciemnych obwodek
    return im.convert('RGBa').resize((a.size, a.size), Image.LANCZOS).convert('RGBA')
def frame(i):
    car = Image.open(f'{a.frames}/auto_{i:03d}.png').convert('RGBA')
    al = np.asarray(Image.open(f'{a.frames}/cien_{i:03d}.png').convert('RGBA'))[..., 3] / 255.
    al = np.clip((al - .17) / (1 - .17), 0, 1) * .8          # usun slabe tlo z shadow catchera
    o = np.zeros((*al.shape, 4), 'uint8'); o[..., 3] = (al * 255).round()
    out = Image.fromarray(o); out.alpha_composite(car); return out

def bez_uciecia(im, margines=12):   # dlugi cien wychodzi poza kadr, wiec gasnie przed krawedzia; auto tam nie siega
    px = np.arange(a.size); do_krawedzi = np.minimum(px, a.size - 1 - px)
    waga = np.clip(do_krawedzi / margines, 0, 1); waga = waga * waga * (3 - 2 * waga)
    o = np.asarray(im).copy(); o[..., 3] = (o[..., 3] * np.minimum.outer(waga, waga)).round()
    return Image.fromarray(o)

sheet = Image.new('RGBA', (a.size * a.cols, a.size * (N // a.cols))); edge = 0
for i in range(N):
    f = bez_uciecia(small(frame(i))); al = np.asarray(f)[..., 3]
    edge = max(edge, al[0].max(), al[-1].max(), al[:, 0].max(), al[:, -1].max())
    sheet.paste(f, (i % a.cols * a.size, i // a.cols * a.size))
print('kierunkow:', N, 'arkusz:', sheet.size, 'najwieksza alfa przy krawedzi klatki:', edge)
sheet.save(os.path.join(a.out, f'{a.auto}.webp'), quality=90, alpha_quality=100, method=6)

ay = .5 + .8 * math.cos(math.radians(30)) / a.ortho
json.dump({"directions": N, "columns": a.cols, "frame_size": a.size,
 "order": f"0 = przod w prawo ekranu, dalej przeciwnie do wskazowek zegara co {360 / N:g} stopnia (w plaszczyznie podloza)",
 "camera": {"type": "ortho", "elevation_deg": 30, "projection": "2:1"},
 "pivot_normalized": [.5, round(ay, 4)], "pivot_px": [a.size // 2, round(ay * a.size)]},
 open(os.path.join(a.out, f'{a.auto}.meta.json'), 'w'), indent=1, ensure_ascii=False)
