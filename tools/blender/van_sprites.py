"""Pojemne auto dostawcze. Tu sa same bryly; lakier, kola, cien i modele gry robia blacha/bryly_aut.py i modele.py (docs/grafika.md)."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scena import *

LAKIER=mat('lakier_van','2F9E8F',.45); KARTON=mat('karton','D9A05B',.8)
W=1.0; AX=(-1.45,1.52); R=.42
# --- wysokie pudlo z krotka maska
body=prof('nadwozie',[(-2.35,.42),(-2.35,2.28),(-2.25,2.36),(.85,2.36),(1.05,2.3),(1.72,1.32),(2.28,1.12),(2.4,.98),(2.4,.42)],-W,W,LAKIER,.07)
def cut(o):
    o.hide_render=o.hide_viewport=True; o.modifiers.clear()
    b=body.modifiers.new('cut','BOOLEAN'); b.operation='DIFFERENCE'; b.object=o; b.solver='EXACT'
for i,x in enumerate(AX): cut(cyl(f'nadkole{i}',(x,0,R),.53,3,DARK))
bpy.context.view_layer.update(); body.modifiers.move(0,len(body.modifiers)-1)
box('podwozie',(-2.2,2.2),(-.55,.55),(.28,.6),DARK)
for x in AX: box('oslona',(x-.52,x+.52),(-.68,.68),(.4,.8),DARK,0)
box('dach',(-2.27,.87),(-.93,.93),(2.33,2.41),CREAM,.03)

# --- szyby i drzwi
def szyba(n,pts,s): prof(n,pts,*sorted((s*.97,s*1.012)),GLASS,.005)
for s in (-1,1):
    szyba('szyba_boczna',[(.42,1.36),(.42,2.08),(1.0,2.08),(1.5,1.36)],s)
    box('klamka',(.42,.62),tuple(sorted((s*.98,s*1.05))),(1.16,1.22),DARK,.01)
    box('listwa_dol',(-.86,.94),tuple(sorted((s*.98,s*1.04))),(.44,.6),DARK,.02)
    box('pas',(-2.3,.24),tuple(sorted((s*.98,s*1.015))),(1.02,1.2),CREAM,.005)
    box('szyna',(-2.2,.2),tuple(sorted((s*.98,s*1.03))),(1.3,1.35),DARK,.005)
    # znak firmowy: paczka z tasma
    box('znak',(-1.5,-.72),tuple(sorted((s*.98,s*1.02))),(1.46,2.14),KARTON,.01)
    box('tasma',(-1.2,-1.02),tuple(sorted((s*.98,s*1.03))),(1.46,2.14),CREAM,0)
    box('lusterko',(1.38,1.5),tuple(sorted((s*1.02,s*1.24))),(1.42,1.74),DARK)
nx,nz=.98,.67; q=lambda t,o:(1.05+.67*t+nx/1.19*o,2.3-.98*t+nz/1.19*o)
prof('szyba_przod',[q(.1,-.02),q(.1,.03),q(.93,.03),q(.93,-.02)],-.82,.82,GLASS,.005)

# --- przod / tyl
box('grill',(2.36,2.44),(-.5,.5),(.72,.92),DARK,.01); box('zderzak_p',(2.3,2.54),(-.98,.98),(.36,.6),DARK,.05)
box('zderzak_t',(-2.52,-2.3),(-.98,.98),(.36,.54),DARK,.04)
box('szczelina',(-2.37,-2.34),(-.015,.015),(.56,2.2),DARK,0); box('klamka_t',(-2.41,-2.34),(.06,.12),(1.1,1.36),DARK,.01)
for s in (-1,1):
    box('szyba_t',(-2.375,-2.33),tuple(sorted((s*.14,s*.8))),(1.5,2.06),GLASS,.005)
    box('lampa',(2.3,2.44),tuple(sorted((s*.64,s*.92))),(.74,.96),LAMP,.03)
    box('swiatlo_t',(-2.4,-2.32),tuple(sorted((s*.84,s*.97))),(.7,1.3),TAIL,.015)
box('tablica',(-2.4,-2.34),(-.5,-.1),(.66,.8),CREAM,.01)

# --- kola
for x in AX:
    for s in (-1,1):
        y=s*.86
        cyl('opona',(x,y,R),R,.3,RUB,'Y',36,.04)
        cyl('felga',(x,y+s*.13,R),.25,.06,RIM,'Y',28,.015); cyl('piasta',(x,y+s*.17,R),.09,.05,DARK,'Y',16,.01)

renderuj('van')
