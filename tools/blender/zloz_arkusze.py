"""Sklada klatki z frames/ w arkusze 4x4 (512 i 256), GIF podgladu i JSON z metadanymi."""
from PIL import Image
import numpy as np, json, math, os
N=16; SRC=512; COLS=4; os.makedirs('wynik',exist_ok=True)
def small(im,s):   # skalowanie na premultiplied alpha, bez ciemnych obwodek
    return im if s==im.width else im.convert('RGBa').resize((s,s),Image.LANCZOS).convert('RGBA')
A=[];C=[]
for i in range(N):
    A.append(Image.open(f'frames/auto_{i:02d}.png').convert('RGBA'))
    al=np.asarray(Image.open(f'frames/cien_{i:02d}.png').convert('RGBA'))[...,3]/255.
    al=np.clip((al-.17)/(1-.17),0,1)*.8          # usun slabe tlo z shadow catchera
    o=np.zeros((SRC,SRC,4),'uint8'); o[...,3]=(al*255).round(); C.append(Image.fromarray(o))
def comb(i): r=C[i].copy(); r.alpha_composite(A[i]); return r
F=[comb(i) for i in range(N)]
edge=lambda im:max(np.asarray(im)[...,3][k].max() for k in (0,-1,(slice(None),0),(slice(None),-1)))
print('alfa przy krawedzi auto/cien:',[edge(x) for x in A],[edge(x) for x in C])
for s in (512,256):
    for n,L in(('auto',A),('cien',C),('auto_z_cieniem',F)):
        sh=Image.new('RGBA',(s*COLS,s*(N//COLS)))
        for i,im in enumerate(L): sh.paste(small(im,s),(i%COLS*s,i//COLS*s))
        sh.save(f'wynik/pickup_{n}_{s}.png')
ay=.5+.8*math.cos(math.radians(30))/6.0
json.dump({"directions":N,"columns":COLS,"order":"0 = przod w prawo ekranu, dalej przeciwnie do wskazowek zegara co 22.5 stopnia (w plaszczyznie podloza)",
 "camera":{"type":"ortho","elevation_deg":30,"projection":"2:1"},"pivot_normalized":[.5,round(ay,4)],
 "pivot_px":{"512":[256,round(ay*512)],"256":[128,round(ay*256)]},"frames":[{"index":i,"angle_deg":i*22.5,"col":i%COLS,"row":i//COLS} for i in range(N)]},
 open('wynik/pickup.json','w'),indent=1,ensure_ascii=False)
g=[]
for f in F:
    b=Image.new('RGBA',(512,512),(126,150,104,255)); b.alpha_composite(f); g.append(b.convert('RGB').quantize(200,dither=0))
g[0].save('wynik/podglad_obrot.gif',save_all=True,append_images=g[1:],duration=130,loop=0)
b=Image.new('RGBA',(2048,2048),(126,150,104,255)); b.alpha_composite(Image.open('wynik/pickup_auto_z_cieniem_512.png')); b.convert('RGB').resize((1400,1400)).save('p.png')
