"""Pojazdy ruchu ulicznego, kazdy to jedna funkcja nizej. Opcje renderu: scena.py.
Tu sa same bryly. Lakier, kola, cien i arkusze gry robi blacha/auta.py (docs/grafika.md).
Uzycie:  blender -b -P ruch_uliczny.py -- --auto sedan --size 256 --gpu
Liczba kierunkow to KIERUNKI, zawsze zgodna z TRAFFIC_DIRECTIONS w src/game/traffic/trafficSheets.ts.
Kadr (--ortho) bierze sie z KADR i musi zgadzac sie z FRAME_METRES w src/game/traffic/trafficSheets.ts."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
KADR = {'hatchback':6,'sedan':6,'estate':6,'suv':6,'offroader':6,'courier':7.5,'truck':9,'tipper':9,'excavator':9,'loader':9}
KIERUNKI = 128
AUTO = sys.argv[sys.argv.index('--auto')+1]
sys.argv += ['--ortho', str(KADR[AUTO]), '--dirs', str(KIERUNKI)]
from scena import *

ZOLTY=mat('maszyna','F0B323',.45); STAL=mat('stal','8D949B',.45,.3); PIACH=mat('piach','C9A66B',.95); CHROM=mat('chrom','D5DADF',.25,.5)
KIERUNEK=mat('kierunkowskaz','F08A24',.35,0,.5)

def bok(s, a, b): return tuple(sorted((s*a, s*b)))
def oba(n, x, a, b, z, m, bev=.02):
    for s in (-1,1): box(n, x, bok(s,a,b), z, m, bev)

def wytnij(body, nadkola):
    for x,r,R in nadkola:
        o=cyl('nadkole',(x,0,R),r,4,DARK); o.hide_render=o.hide_viewport=True; o.modifiers.clear()
        b=body.modifiers.new('cut','BOOLEAN'); b.operation='DIFFERENCE'; b.object=o; b.solver='EXACT'
    bpy.context.view_layer.update(); body.modifiers.move(0,len(body.modifiers)-1)

def kola(osie, W, R, szer=.26, felga=RIM, blizniaki=()):
    for x in osie:
        for s in (-1,1):
            w = szer*1.8 if x in blizniaki else szer
            y=s*(W-w/2+.02)
            cyl('opona',(x,y,R),R,w,RUB,'Y',36,.04)
            cyl('felga',(x,y+s*(w/2-.01),R),R*.62,.05,felga,'Y',28,.015); cyl('piasta',(x,y+s*(w/2+.02),R),R*.2,.05,DARK,'Y',16,.01)

def kabina(lakier, dol, gora, by, ty, z0, z1, ramka=.075, slupki=()):
    """Szklana kabina o scietych bokach; dol i gora to zakresy x."""
    v=[(dol[0],-by,z0),(dol[1],-by,z0),(dol[1],by,z0),(dol[0],by,z0),(gora[0],-ty,z1),(gora[1],-ty,z1),(gora[1],ty,z1),(gora[0],ty,z1)]
    cab=mesh('kabina',v,[(0,1,2,3),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
    cab.data.materials.append(lakier); cab.data.materials.append(GLASS)
    bm=bmesh.new(); bm.from_mesh(cab.data); sides=[f for f in bm.faces if abs(f.normal.z)<.93]
    bmesh.ops.inset_individual(bm,faces=sides,thickness=ramka,depth=-.02)
    for f in sides: f.material_index=1
    bm.to_mesh(cab.data); bm.free(); finish(cab,lakier,.03)
    for x in slupki:
        for s in (-1,1):
            h=math.hypot(by-ty,z1-z0); o=box('slupek',(-.04,.04),(-.02,.02),(.02,h-.02),lakier,.005)
            o.location=(x,s*(by-.005),z0); o.rotation_euler=(s*math.atan2(by-ty,z1-z0),0,0)

def osobowe(lakier, profil, osie, W, R, przod, tyl, zderzak=DARK, felga=RIM, luz=.24, lampy=(.62,.76)):
    """Nadwozie z nadkolami, kolami, zderzakami i swiatlami; przod i tyl to polozenie zderzakow."""
    body=prof('nadwozie',profil,-W,W,lakier,.06); wytnij(body,[(x,R+.06,R) for x in osie])
    box('podwozie',(tyl+.2,przod-.2),(-W+.36,W-.36),(luz,.55),DARK)
    for x in osie: box('oslona',(x-R-.08,x+R+.08),(-W+.3,W-.3),(luz+.04,R*2-.02),DARK,0)
    kola(osie,W,R,.24,felga)
    box('zderzak_p',(przod-.14,przod+.08),(-W+.03,W-.03),(luz+.08,luz+.28),zderzak,.04)
    box('zderzak_t',(tyl-.08,tyl+.14),(-W+.03,W-.03),(luz+.08,luz+.28),zderzak,.04)
    oba('lampa',(przod-.12,przod+.03),W-.36,W-.07,lampy,LAMP); oba('swiatlo_t',(tyl-.03,tyl+.1),W-.3,W-.06,(lampy[0]+.02,lampy[1]+.06),TAIL)
    box('grill',(przod-.1,przod+.02),(-W+.42,W-.42),(lampy[0],lampy[1]-.02),DARK,.01)
    box('tablica_t',(tyl-.04,tyl+.05),(-.24,.24),(lampy[0]-.02,lampy[0]+.1),CREAM,.01); box('tablica_p',(przod+.05,przod+.1),(-.24,.24),(luz+.12,luz+.23),CREAM,.01)
    oba('prog',(osie[0]+R+.1,osie[1]-R-.1),W-.05,W+.03,(luz+.02,luz+.14),DARK)

def lusterka(x, y, z, h=.14): oba('lusterko',(x,x+.12),y,y+.2,(z,z+h),DARK)
def klamki(xs, W, z):
    for x in xs: oba('klamka',(x,x+.2),W-.02,W+.03,(z,z+.045),DARK,.01)
def kogut(x, y, z): cyl('kogut_p',(x,y,z+.03),.1,.06,DARK,'Z',20,.01); cyl('kogut',(x,y,z+.13),.08,.16,KIERUNEK,'Z',20,.03)

def hatchback():
    L=mat('l_hatch','D8433B',.35); W=.83
    osobowe(L,[(-1.8,.3),(-1.84,.9),(.72,.93),(1.6,.8),(1.82,.62),(1.82,.3)],(-1.16,1.16),W,.31,1.82,-1.84,lampy=(.6,.74))
    kabina(L,(-1.74,.86),(-1.42,.2),.77,.62,.9,1.46,slupki=(-.36,))
    lusterka(.5,.78,.95); klamki((-.3,-1.15),W,.8); box('spojler',(-1.6,-1.36),(-.58,.58),(1.44,1.49),L,.02)

def sedan():
    L=mat('l_sedan','3E6FB0',.35); W=.87
    osobowe(L,[(-2.2,.3),(-2.24,.86),(-1.4,.93),(.8,.93),(1.95,.82),(2.2,.66),(2.2,.3)],(-1.36,1.38),W,.32,2.2,-2.22,zderzak=CHROM)
    kabina(L,(-1.45,.92),(-.86,.26),.8,.62,.9,1.42,slupki=(-.3,))
    lusterka(.56,.82,.95); klamki((-.24,-1.1),W,.8); oba('listwa',(-1.0,1.0),W-.02,W+.02,(.58,.63),CHROM,.005)

def estate():
    L=mat('l_kombi','3F7D54',.38); W=.88
    osobowe(L,[(-2.25,.3),(-2.28,.92),(.85,.93),(2.0,.82),(2.25,.66),(2.25,.3)],(-1.38,1.42),W,.32,2.25,-2.28)
    kabina(L,(-2.2,.96),(-1.98,.3),.81,.64,.9,1.46,slupki=(-.28,-1.24))
    lusterka(.6,.82,.95); klamki((-.2,-1.15),W,.8); oba('reling',(-1.85,.12),.5,.56,(1.46,1.54),DARK,.01)
    box('boks',(-1.6,-.1),(-.36,.36),(1.52,1.76),DARK,.09)

def suv():
    L=mat('l_suv','E9ECEB',.32); W=.95
    osobowe(L,[(-2.2,.42),(-2.24,1.1),(.8,1.13),(1.95,1.04),(2.2,.86),(2.2,.42)],(-1.35,1.4),W,.39,2.2,-2.24,luz=.32,lampy=(.8,.98))
    kabina(L,(-2.14,.98),(-1.84,.3),.88,.71,1.1,1.74,slupki=(-.26,-1.2))
    for x in (-1.35,1.4): oba('blotnik',(x-.5,x+.5),W-.04,W+.05,(.78,.88),DARK,.03)
    lusterka(.62,.9,1.16,.18); klamki((-.18,-1.12),W,.98); oba('reling',(-1.7,.12),.58,.64,(1.74,1.82),DARK,.01)
    box('szyberdach',(-.7,.0),(-.4,.4),(1.735,1.755),GLASS,.005)

def offroader():
    L=mat('l_teren','7A7F4B',.6); W=.88; R=.43
    osobowe(L,[(-1.85,.5),(-1.85,1.16),(.62,1.16),(1.72,1.14),(1.78,.96),(1.78,.5)],(-1.12,1.2),W,R,1.8,-1.86,luz=.42,lampy=(.84,1.04))
    kabina(L,(-1.82,.66),(-1.78,.46),.85,.78,1.13,1.86,ramka=.09,slupki=(-.2,-1.0))
    box('dach',(-1.84,.52),(-.82,.82),(1.84,1.93),CREAM,.03); cyl('zapas',(-2.0,.12,1.1),.4,.22,RUB,'X',32,.05); cyl('zapas_f',(-2.12,.12,1.1),.22,.04,RIM,'X',24,.01)
    for x in (-1.12,1.2): oba('blotnik',(x-.54,x+.54),W-.04,W+.12,(.9,1.0),DARK,.03)
    lusterka(.5,.86,1.2,.22); klamki((-.12,-.92),W,1.02)
    for y in (-.6,.6): box('bagaznik',(-1.6,.3),(y-.03,y+.03),(1.98,2.03),DARK,.01)
    for x in (-1.5,-.9,-.3,.25): box('bagaznik',(x-.03,x+.03),(-.66,.66),(2.01,2.06),DARK,.01)
    box('kanister',(-1.45,-1.1),(-.5,.1),(2.05,2.4),mat('kanister','B5452C',.6),.04)

def courier():
    L=mat('l_furgon','F2C84B',.4); W=1.0; R=.38
    body=prof('nadwozie',[(-2.7,.4),(-2.7,2.5),(-2.6,2.58),(1.1,2.58),(1.35,2.48),(2.05,1.35),(2.62,1.12),(2.74,.96),(2.74,.4)],-W,W,L,.07); wytnij(body,[(x,R+.09,R) for x in (-1.6,1.8)])
    box('podwozie',(-2.5,2.5),(-.55,.55),(.26,.6),DARK); kola((-1.6,1.8),W,R)
    for x in (-1.6,1.8): box('oslona',(x-.48,x+.48),(-.68,.68),(.36,.75),DARK,0)
    for s in (-1,1):
        prof('szyba_b',[(.66,1.4),(.66,2.2),(1.26,2.2),(1.8,1.4)],*bok(s,.97,1.012),GLASS,.005)
        prof('pas',[(-2.6,.9),(-2.6,1.2),(.1,1.9),(.1,1.6)],*bok(s,.98,1.015),mat('pas_f','C5362E',.45),.005)
    nx,nz=1.13,.7; k=math.hypot(nx,nz); q=lambda t,o:(1.35+.7*t+nx/k*o,2.48-1.13*t+nz/k*o)
    prof('szyba_p',[q(.1,-.02),q(.1,.03),q(.93,.03),q(.93,-.02)],-.82,.82,GLASS,.005)
    oba('listwa',(-1.0,1.2),.98,1.04,(.42,.58),DARK); klamki((.62,),W,1.2); lusterka(1.7,1.02,1.45,.32)
    box('grill',(2.7,2.78),(-.5,.5),(.7,.9),DARK,.01); box('zderzak_p',(2.64,2.86),(-.98,.98),(.34,.58),DARK,.05); box('zderzak_t',(-2.84,-2.66),(-.98,.98),(.34,.52),DARK,.04)
    oba('lampa',(2.62,2.77),.64,.92,(.72,.94),LAMP,.03); oba('swiatlo_t',(-2.74,-2.66),.84,.97,(.7,1.4),TAIL,.015)
    box('szczelina',(-2.72,-2.69),(-.015,.015),(.56,2.4),DARK,0); box('tablica',(-2.75,-2.69),(-.6,-.2),(.66,.8),CREAM,.01)

def szoferka(L, x0, x1, W, z0, z1):
    """Kabina ciezarowki stojaca nad przednia osia."""
    s=(z1-z0)*.45+z0
    prof('szoferka',[(x0,z0),(x0,z1-.08),(x0+.08,z1),(x1-.36,z1),(x1-.06,s),(x1,s-.1),(x1,z0)],-W,W,L,.06)
    dx,dz=.3,z1-s; k=math.hypot(dx,dz); q=lambda t,o:(x1-.36+dx*t+dz/k*o,z1-dz*t+dx/k*o)
    prof('szyba_p',[q(.12,-.02),q(.12,.03),q(.92,.03),q(.92,-.02)],-W+.12,W-.12,GLASS,.005)
    for d in (-1,1): prof('szyba_b',[(x0+.42,s+.04),(x0+.42,z1-.16),(x1-.42,z1-.16),(x1-.2,s+.04)],*bok(d,W-.03,W+.012),GLASS,.005)
    klamki((x0+.45,),W,s-.16); oba('lusterko',(x1-.16,x1-.04),W+.02,W+.24,(s+.05,s+.55),DARK)
    box('grill',(x1-.05,x1+.04),(-W+.35,W-.35),(z0+.28,s-.16),DARK,.01); box('zderzak_p',(x1-.2,x1+.12),(-W,W),(z0-.12,z0+.18),DARK,.04)
    oba('lampa',(x1+.0,x1+.14),W-.34,W-.08,(z0-.04,z0+.12),LAMP); oba('stopien',(x0+.3,x0+.9),W-.06,W+.05,(z0-.1,z0+.02),DARK)

def truck():
    L=mat('l_truck','2F6FA8',.4); BOKS=mat('skrzynia_t','EDEFF0',.5); W=1.1; R=.46
    box('rama',(-3.3,3.2),(-.5,.5),(.5,.8),DARK); szoferka(L,1.75,3.42,W,.62,2.4)
    box('skrzynia',(-3.4,1.6),(-W-.04,W+.04),(.92,2.95),BOKS,.04)
    for s in (-1,1):
        box('pas',(-3.2,1.4),bok(s,W+.03,W+.055),(1.35,1.62),L,.005); box('pas2',(-3.2,1.4),bok(s,W+.03,W+.055),(1.7,1.76),PAINT,.005)
        box('oslona_b',(-1.4,1.4),bok(s,W-.1,W-.04),(.5,.82),STAL,.01)
    for y in (-1,0,1): box('zawias',(-3.44,-3.38),(y-.02,y+.02),(1.0,2.88),STAL,0)
    prof('owiewka',[(1.8,2.38),(1.8,2.86),(2.1,2.8),(2.9,2.42)],-.8,.8,L,.05)
    kola((-1.95,2.45),W,R,.3,blizniaki=(-1.95,)); oba('blotnik',(-2.5,-1.4),W-.5,W,(.93,.99),DARK)
    box('zderzak_t',(-3.46,-3.3),(-W,W),(.45,.62),DARK); oba('swiatlo_t',(-3.5,-3.42),W-.36,W-.04,(.66,.84),TAIL); box('tablica',(-3.48,-3.42),(-.26,.26),(.66,.8),CREAM,.01)

def tipper():
    L=mat('l_wywrotka','E06A1F',.42); W=1.14; R=.5
    box('rama',(-3.2,3.2),(-.5,.5),(.55,.88),DARK); szoferka(L,1.75,3.4,W,.7,2.5)
    prof('kipa',[(-3.5,1.45),(-3.3,2.15),(1.5,2.15),(1.5,1.02),(-2.9,1.02)],-W-.04,W+.04,STAL,.03)
    box('burta',(-3.38,1.56),(-W-.08,W+.08),(2.1,2.2),STAL,.02); prof('daszek',[(1.44,2.15),(1.44,2.66),(2.5,2.74),(2.5,2.64),(1.6,2.56),(1.56,2.15)],-W,W,STAL,.02)
    for i in range(6): oba('zebro',(-2.7+i*.8,-2.6+i*.8),W+.02,W+.1,(1.06,2.12),STAL,.01)
    box('piach_d',(-3.2,1.4),(-W+.05,W-.05),(2.1,2.22),PIACH,.02)
    for x,r,h in ((-2.0,.95,.42),(-.7,1.0,.55),(.5,.85,.4)):
        me=bpy.data.meshes.new('kopiec'); bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=14,radius1=r,radius2=.12,depth=h); bm.to_mesh(me); bm.free()
        o=bpy.data.objects.new('kopiec',me); o.location=(x,0,2.2+h/2); finish(o,PIACH,.05)
    kola((-2.35,-1.2,2.4),W,R,.3,blizniaki=(-2.35,-1.2)); oba('blotnik',(-2.95,-.6),W-.55,W,(1.0,1.05),DARK)
    oba('swiatlo_t',(-3.26,-3.16),W-.5,W-.15,(.7,.88),TAIL); box('belka',(-3.2,-3.1),(-W+.1,W-.1),(.62,.96),DARK); kogut(2.2,.5,2.72); kogut(2.2,-.5,2.72)

def ramie(n, a, b, w, g, m):
    """Belka wysiegnika miedzy punktami a i b w plaszczyznie x-z."""
    dx,dz=b[0]-a[0],b[1]-a[1]; k=math.hypot(dx,dz); ux,uz=-dz/k*g/2,dx/k*g/2
    prof(n,[(a[0]+ux,a[1]+uz),(b[0]+ux,b[1]+uz),(b[0]-ux,b[1]-uz),(a[0]-ux,a[1]-uz)],w-.14,w+.14,m,.03)
    for p in (a,b): cyl('sworzen',(p[0],w,p[1]),g*.42,.36,DARK,'Y',18,.01)

def excavator():
    W=1.18; R=.5
    box('rama',(-2.0,2.0),(-.62,.62),(.55,1.0),DARK,.05); kola((-1.45,1.45),W,R,.46,ZOLTY); oba('blotnik',(-2.05,-.85),.62,1.12,(1.04,1.1),ZOLTY); oba('blotnik',(.85,2.05),.62,1.12,(1.04,1.1),ZOLTY)
    oba('stopien',(-.7,.7),.6,1.05,(.6,.95),DARK); prof('lemiesz',[(2.15,.25),(2.3,.25),(2.24,.55),(2.32,.86),(2.18,.86)],-1.15,1.15,DARK,.02); box('uchwyt',(1.9,2.24),(-.4,.4),(.5,.7),DARK)
    cyl('obrotnica',(-.1,0,1.1),.68,.22,DARK,'Z',32,.02)
    box('platforma',(-1.9,1.0),(-1.12,1.12),(1.2,1.42),DARK,.04)
    prof('silnik',[(-1.98,1.4),(-2.05,1.7),(-1.9,2.12),(-.6,2.12),(-.6,1.4)],-1.12,1.12,ZOLTY,.07); box('zbiornik',(-.55,.75),(-1.1,-.36),(1.4,1.95),ZOLTY,.05)
    for i in range(4): oba('wlot',(-1.7+i*.24,-1.58+i*.24),1.1,1.135,(1.6,1.98),DARK,0)
    box('kabina_d',(-.52,.98),(.26,1.12),(1.4,1.9),ZOLTY,.03)
    v0=len(root.children); kabina(ZOLTY,(-.52,1.0),(-.48,.84),.43,.4,1.88,2.78,ramka=.07)
    for o in list(root.children)[v0:]: o.location.y+=.69
    box('dach',(-.54,.9),(.24,1.14),(2.76,2.84),ZOLTY,.03); kogut(-.3,.7,2.82); cyl('wydech',(-1.3,-.7,2.3),.07,.42,DARK,'Z',16,.01)
    ramie('wysiegnik1',(.85,1.55),(2.0,3.05),0,.42,ZOLTY); ramie('wysiegnik2',(2.0,3.05),(3.35,2.75),0,.36,ZOLTY); ramie('ramie',(3.35,2.75),(2.75,1.5),0,.3,ZOLTY)
    cyl('silownik',(1.7,.24,2.1),.07,1.2,STAL,'Z',14,0).rotation_euler=(0,math.radians(42),0); cyl('silownik2',(2.75,0,3.22),.07,1.1,STAL,'X',14,0)
    prof('lyzka',[(2.95,1.6),(2.5,1.62),(2.12,1.3),(2.16,.95),(2.55,.8),(2.62,.95),(2.42,1.1),(2.9,1.35)],-.42,.42,STAL,.02)
    for y in (-.32,-.1,.12,.34): box('zab',(2.52,2.74),(y-.05,y+.05),(.76,.86),DARK,.01)
    oba('swiatlo_t',(-2.08,-1.98),.8,1.05,(1.5,1.64),TAIL); oba('lampa',(1.98,2.06),.66,.88,(.86,1.0),LAMP)

def loader():
    W=1.2; R=.64
    kola((-1.35,1.15),W,R,.48,ZOLTY); box('rama_p',(.2,1.9),(-.55,.55),(.6,1.3),ZOLTY,.05); cyl('przegub',(-.05,0,.95),.3,.7,DARK,'Z',20,.02); box('rama_t',(-2.4,-.2),(-.6,.6),(.55,1.15),DARK,.05)
    prof('silnik',[(-2.6,.85),(-2.66,1.3),(-2.45,1.95),(-1.05,2.05),(-1.05,.95)],-.82,.82,ZOLTY,.08)
    for i in range(4): oba('wlot',(-2.3+i*.24,-2.18+i*.24),.8,.835,(1.4,1.8),DARK,0)
    oba('blotnik',(-2.05,-.7),.66,1.2,(1.34,1.4),ZOLTY); oba('blotnik',(.5,1.55),.6,1.18,(1.36,1.42),ZOLTY)
    box('kabina_d',(-1.05,.2),(-.72,.72),(1.15,1.8),ZOLTY,.04); kabina(ZOLTY,(-1.05,.24),(-.98,.08),.7,.64,1.78,2.75,ramka=.08); box('dach',(-1.12,.16),(-.72,.72),(2.72,2.82),ZOLTY,.04); kogut(-.8,.4,2.8)
    cyl('wydech',(-1.7,-.45,2.25),.07,.5,DARK,'Z',16,.01); cyl('sprezyna',(-2.0,.4,2.1),.13,.24,DARK,'Z',18,.02)
    for y in (-.5,.5): ramie('ramie_l',(.55,1.65),(2.35,.78),y,.3,ZOLTY)
    ramie('dzwignia',(1.3,1.65),(2.3,1.2),0,.18,DARK)
    prof('lycha',[(2.3,.2),(3.3,.16),(3.32,.24),(2.55,.32),(2.42,.6),(2.5,1.0),(2.95,1.28),(2.88,1.36),(2.36,1.16),(2.22,.6)],-1.34,1.34,STAL,.015)
    oba('lycha_b',(2.4,2.95),1.3,1.36,(.24,1.1),STAL,.02)
    for i in range(7): box('zab',(3.26,3.44),(-1.2+i*.4-.06,-1.2+i*.4+.06),(.15,.22),DARK,.01)
    oba('swiatlo_t',(-2.7,-2.6),.5,.74,(1.2,1.36),TAIL); oba('lampa',(1.5,1.62),.62,.86,(1.42,1.6),LAMP); box('przeciwwaga',(-2.85,-2.45),(-.8,.8),(.55,1.0),DARK,.06)

globals()[AUTO](); renderuj(AUTO)
