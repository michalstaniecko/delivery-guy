"""Pickup terenowy. Tu sa same bryly; lakier, kola, cien i modele gry robia blacha/bryly_aut.py i modele.py (docs/grafika.md)."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scena import *

W=.95; AX=(-1.3,1.33); R=.5
# --- nadwozie z wycietymi nadkolami i paka
body=prof('nadwozie',[(-2.15,.55),(-2.15,1.22),(.95,1.22),(1.98,1.12),(2.15,.98),(2.15,.55)],-W,W,PAINT,.06)
def cut(o):
    o.hide_render=o.hide_viewport=True; o.modifiers.clear()
    b=body.modifiers.new('cut','BOOLEAN'); b.operation='DIFFERENCE'; b.object=o; b.solver='EXACT'
bev=body.modifiers[0]
for i,x in enumerate(AX): cut(cyl(f'nadkole{i}',(x,0,R),.64,3,DARK))
cut(box('wneka',(-2.03,-.72),(-W+.13,W-.13),(.82,2),DARK,0))
bpy.context.view_layer.update(); body.modifiers.move(0,len(body.modifiers)-1)
box('dno_paki',(-2.05,-.7),(-.84,.84),(.76,.84),BED,0)
box('podwozie',(-2.0,2.0),(-.5,.5),(.36,.72),DARK)
for x in AX: box('oslona',(x-.62,x+.62),(-.62,.62),(.55,.98 if x>0 else .8),DARK,0)
prof('pas',[(-2.17,.64),(-2.17,.74),(2.17,.74),(2.17,.64)],-.5,.5,CREAM,.01)
for s in (-1,1):
    box('prog',(-.62,.66),tuple(sorted((s*.9,s*1.05))),(.42,.54),DARK)
    box('listwa',(-.6,.66),tuple(sorted((s*.94,s*.975))),(.8,.92),CREAM,.01)
    box('klamka',(-.4,-.18),tuple(sorted((s*.94,s*1.0))),(1.05,1.1),DARK,.01)
    for x in AX:   # poszerzenia nadkoli: luk
        n=14; pts=[]
        for r in (.75,.62): 
            rng=range(n+1) if r==.75 else range(n,-1,-1)
            pts+=[(x+r*math.cos(math.pi*t/n),R+.06+r*math.sin(math.pi*t/n)) for t in rng]
        k=len(pts); h=n+1; y0,y1=sorted((s*.9,s*1.07))
        v=[(px,y,pz) for y in (y0,y1) for px,pz in pts]; f=[]
        for i in range(n):
            q=(i,i+1,k-2-i,k-1-i); f+=[q,tuple(j+k for j in q)]
        f+=[(i,(i+1)%k,(i+1)%k+k,i+k) for i in range(k)]
        finish(mesh('blotnik',v,f),DARK,.02)

# --- kabina: sciety ostroslup, szyby jako wpuszczone scianki
bx=(-.68,.98); tx=(-.56,.42); by,ty=.89,.72; z0,z1=1.18,1.93
v=[(bx[0],-by,z0),(bx[1],-by,z0),(bx[1],by,z0),(bx[0],by,z0),(tx[0],-ty,z1),(tx[1],-ty,z1),(tx[1],ty,z1),(tx[0],ty,z1)]
cab=mesh('kabina',v,[(0,1,2,3),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
cab.data.materials.append(PAINT); cab.data.materials.append(GLASS)
bm=bmesh.new(); bm.from_mesh(cab.data); sides=[f for f in bm.faces if abs(f.normal.z)<.9]
bmesh.ops.inset_individual(bm,faces=sides,thickness=.085,depth=-.025)
for f in sides: f.material_index=1
bm.to_mesh(cab.data); bm.free(); finish(cab,PAINT,.03)
for s in (-1,1):   # slupek srodkowy, lusterka
    o=box('slupek',(-.06,.02),(-.02,.02),(0,.72),PAINT,.01); o.location=(0,s*.885,1.2); o.rotation_euler=(s*math.atan2(by-ty,z1-z0),0,0)
    box('lusterko',(.72,.84),tuple(sorted((s*.92,s*1.16))),(1.26,1.46),DARK)
box('dach',(-.6,.46),(-.74,.74),(1.91,1.99),CREAM,.03)
for s in (-1,1): box('reling',(-.5,.36),tuple(sorted((s*.56,s*.62))),(1.99,2.09),DARK,.01)
box('belka',(.26,.36),(-.62,.62),(2.05,2.12),DARK,.01)
for y in (-.45,-.15,.15,.45):
    cyl('halogen',(.36,y,2.18),.1,.1,DARK,'X',20,.01); cyl('szklo',(.42,y,2.18),.08,.03,LAMP,'X',20,0)
# --- przod / tyl
box('grill',(2.1,2.19),(-.5,.5),(.76,.97),DARK,.01)
for i in range(4): box('zeberko',(2.17,2.21),(-.36+i*.24-.03,-.36+i*.24+.03),(.78,.95),CREAM,0)
box('zderzak_p',(2.08,2.36),(-.92,.92),(.42,.64),DARK,.05); box('zderzak_t',(-2.32,-2.1),(-.92,.92),(.45,.62),DARK,.04)
for s in (-1,1):
    cyl('lampa_r',(2.15,s*.7,.87),.155,.12,CREAM,'X',28,.015); cyl('lampa',(2.21,s*.7,.87),.115,.05,LAMP,'X',28,.01)
    box('swiatlo_t',(-2.2,-2.12),tuple(sorted((s*.7,s*.9))),(.8,1.1),TAIL,.015)
    prof('przetl',[(1.15,1.185),(1.15,1.25),(1.75,1.18),(1.75,1.13)],s*.42-.09,s*.42+.09,DARK,.01)
box('tablica',(-2.18,-2.14),(-.24,.24),(.84,.98),CREAM,.01)
cyl('snorkel',(1.02,-.86,1.6),.05,.85,DARK,'Z',14,.01); cyl('snorkel_g',(1.02,-.86,2.05),.085,.14,DARK,'Z',14,.02)
# --- kola z klockami bieznika
for x in AX:
    for s in (-1,1):
        y=s*.88
        cyl('scianka',(x,s*.78,R),.67,.04,DARK,'Y',36,0)
        cyl('opona',(x,y,R),.46,.34,RUB,'Y',36,.05)
        for i in range(18):
            t=2*math.pi*i/18; o=box('klocek',(-.055,.055),(-.175,.175),(-.03,.03),RUB,.01)
            o.location=(x+.47*math.sin(t),y,R+.47*math.cos(t)); o.rotation_euler=(0,t,0)
        cyl('felga',(x,y+s*.15,R),.27,.08,RIM,'Y',28,.02); cyl('piasta',(x,y+s*.2,R),.09,.06,PAINT,'Y',16,.015)
        for i in range(5):
            t=2*math.pi*i/5; cyl('otwor',(x+.175*math.sin(t),y+s*.187,R+.175*math.cos(t)),.045,.02,DARK,'Y',12,0)
# --- ladunek (asymetryczny, zeby bylo widac kierunek)
crate(-1.42,.08,.84,.66); crate(-1.95,.25,.84,.46)
cyl('beczka',(-1.08,-.42,1.21),.29,.74,BLUE,'Z',28,.03)
for z in (1.0,1.38): cyl('obrecz',(-1.08,-.42,z),.305,.045,BLUE,'Z',28,.01)
cyl('zapas',(-1.68,-.38,1.0),.4,.24,RUB,'Z',32,.05); cyl('zapas_f',(-1.68,-.38,1.11),.22,.05,RIM,'Z',24,.01)

renderuj('pickup')
