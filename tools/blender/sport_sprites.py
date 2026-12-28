"""Male sportowe auto na ekspresowe przesylki. Tu sa same bryly; lakier, kola, cien i modele gry robia blacha/bryly_aut.py i modele.py (docs/grafika.md)."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scena import *

LAKIER=mat('lakier_sport','F2C230',.3); PASEK=mat('pasek','2B2F36',.5)
W=.88; AX=(-1.2,1.24); R=.34
# --- niskie nadwozie klinowe z nadkolami
body=prof('nadwozie',[(-1.95,.34),(-2.0,.82),(-1.75,.95),(.75,.92),(1.75,.72),(2.0,.52),(2.0,.34)],-W,W,LAKIER,.07)
def cut(o):
    o.hide_render=o.hide_viewport=True; o.modifiers.clear()
    b=body.modifiers.new('cut','BOOLEAN'); b.operation='DIFFERENCE'; b.object=o; b.solver='EXACT'
for i,x in enumerate(AX): cut(cyl(f'nadkole{i}',(x,0,R),.39,3,DARK))
bpy.context.view_layer.update(); body.modifiers.move(0,len(body.modifiers)-1)
box('podwozie',(-1.8,1.8),(-.5,.5),(.24,.5),DARK)
for x in AX: box('oslona',(x-.44,x+.44),(-.58,.58),(.3,.62),DARK,0)
for s in (-1,1):
    box('prog',(-.7,.74),tuple(sorted((s*.84,s*.95))),(.24,.36),DARK)
    box('klamka',(-.42,-.22),tuple(sorted((s*.86,s*.91))),(.76,.8),DARK,.01)

# --- kabina: plynna linia dachu, szyby wpuszczone
bx=(-1.45,.72); tx=(-.72,.08); by,ty=.76,.58; z0,z1=.88,1.36
v=[(bx[0],-by,z0),(bx[1],-by,z0),(bx[1],by,z0),(bx[0],by,z0),(tx[0],-ty,z1),(tx[1],-ty,z1),(tx[1],ty,z1),(tx[0],ty,z1)]
cab=mesh('kabina',v,[(0,1,2,3),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
cab.data.materials.append(LAKIER); cab.data.materials.append(GLASS)
bm=bmesh.new(); bm.from_mesh(cab.data); sides=[f for f in bm.faces if abs(f.normal.z)<.93]
bmesh.ops.inset_individual(bm,faces=sides,thickness=.06,depth=-.02)
for f in sides: f.material_index=1
bm.to_mesh(cab.data); bm.free(); finish(cab,LAKIER,.03)
for s in (-1,1): box('lusterko',(.42,.54),tuple(sorted((s*.8,s*1.0))),(.92,1.05),DARK)

# --- podwojny pas przez maske i dach
for s in (-1,1):
    y0,y1=sorted((s*.08,s*.26))
    prof('pas_maska',[(.78,.9),(.78,.939),(1.74,.747),(1.74,.71)],y0,y1,PASEK,0)
    box('pas_dach',(-.7,.06),(y0,y1),(1.35,1.375),PASEK,0)
# --- spojler, zderzaki, swiatla
for s in (-1,1): box('wspornik',(-1.86,-1.74),tuple(sorted((s*.52,s*.58))),(.9,1.18),DARK,.01)
prof('spojler',[(-2.05,1.2),(-2.05,1.25),(-1.62,1.19),(-1.62,1.14)],-.84,.84,PASEK,.015)
box('splitter',(1.7,2.1),(-.84,.84),(.24,.33),DARK,.02); box('wlot',(1.97,2.03),(-.46,.46),(.36,.48),DARK,.01)
box('dyfuzor',(-2.06,-1.8),(-.7,.7),(.27,.42),DARK,.02)
for s in (-1,1):
    box('lampa',(1.72,1.97),tuple(sorted((s*.52,s*.8))),(.56,.66),LAMP,.03)
    box('swiatlo_t',(-2.03,-1.95),tuple(sorted((s*.42,s*.82))),(.66,.76),TAIL,.015)
    cyl('wydech',(-2.05,s*.3,.33),.07,.16,RIM,'X',18,.01)
box('tablica',(-2.03,-1.97),(-.22,.22),(.5,.62),CREAM,.01)

# --- kola niskoprofilowe
for x in AX:
    for s in (-1,1):
        y=s*.78
        cyl('opona',(x,y,R),R,.26,RUB,'Y',36,.03)
        cyl('felga',(x,y+s*.11,R),.27,.06,RIM,'Y',28,.015); cyl('piasta',(x,y+s*.15,R),.06,.04,LAKIER,'Y',16,.01)
        for i in range(5):
            t=2*math.pi*i/5; cyl('otwor',(x+.165*math.sin(t),y+s*.139,R+.165*math.cos(t)),.055,.02,DARK,'Y',12,0)

renderuj('sport')
