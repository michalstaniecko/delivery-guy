"""Plansze trzech kierunkow stylu "resorak": dywanik (A), blacha (B), plastik (C).
Uzycie:  taskpolicy -b nice -n 19 blender -b -P artbook.py -- --styl A --plansza gra --out katalog [--skala .4] [--probki 64]
Plansze: gra, okladka, pojazdy, budynki, makieta, rekwizyty. Kamera gry jest taka sama jak w scena.py (30 stopni, izometria 2:1)."""
import sys, os, math, json, random, argparse, time
argi = sys.argv[sys.argv.index('--')+1:]
p = argparse.ArgumentParser()
p.add_argument('--styl', required=True); p.add_argument('--plansza', required=True)
p.add_argument('--out', default='.'); p.add_argument('--skala', type=float, default=1); p.add_argument('--probki', type=int, default=64)
opt = p.parse_args(argi)
TU = os.path.dirname(os.path.abspath(__file__)); BL = os.path.dirname(TU); REPO = os.path.dirname(os.path.dirname(BL))
sys.path[:0] = [TU, BL]
sys.argv = ['artbook', '--', '--auto', 'sedan']
import scena
from scena import bpy, bmesh, Vector, prof, cyl, mesh, finish, root, C, S
from style import STYLE
ST = STYLE[opt.styl]; K = ST['kolory']; X = ST.get('baza',opt.styl); WAR = opt.styl if 'baza' in ST else ''   # WAR: dopracowany wariant blachy
random.seed(7)
def box(n, x, y, z, m, bev=.03, seg=2):
    o = scena.box(n,x,y,z,m,bev)
    for q in o.modifiers: q.segments = seg
    return o
KAFEL = 128*math.sqrt(.5)/(256*.4/6)      # bok kafelka w metrach przy skali sprite'ow z gry
def lin(h): return [((int(h[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4)] + [1]

# ---------------------------------------------------------------- materialy
MAT = {}
def M(kolor, r=.4, coat=0, metal=0, wzor=None, kolor2=None, relief=None, wytarcie=None, brokat=False, przezr=0, emit=0):
    """wzor: (rodzaj, skala, prog); relief: (rodzaj, skala, sila)."""
    klucz = repr((kolor,r,coat,metal,wzor,kolor2,relief,wytarcie,brokat,przezr,emit))
    if klucz in MAT: return MAT[klucz]
    m = bpy.data.materials.new('m%d'%len(MAT)); MAT[klucz] = m
    t = m.node_tree or (setattr(m,'use_nodes',True) or m.node_tree); N, L = t.nodes, t.links
    b = next(x for x in N if x.type=='BSDF_PRINCIPLED'); wy = next(x for x in N if x.type=='OUTPUT_MATERIAL')
    I = b.inputs; I['Base Color'].default_value = lin(kolor); I['Roughness'].default_value = r; I['Metallic'].default_value = metal
    I['Coat Weight'].default_value = coat; I['Coat Roughness'].default_value = .04
    I['Transmission Weight'].default_value = przezr
    if emit: I['Emission Color'].default_value = lin(kolor); I['Emission Strength'].default_value = emit
    m.diffuse_color = lin(kolor)
    def n(typ, **kw):
        o = N.new(typ)
        for k,v in kw.items(): setattr(o,k,v)
        return o
    def wspol(plan):
        geo = n('ShaderNodeTexCoord').outputs['Object']
        if plan != 'sciana': return geo
        s = n('ShaderNodeSeparateXYZ'); L.new(geo,s.inputs[0]); a = n('ShaderNodeMath',operation='ADD'); L.new(s.outputs[0],a.inputs[0]); L.new(s.outputs[1],a.inputs[1])
        c = n('ShaderNodeCombineXYZ'); L.new(a.outputs[0],c.inputs[0]); L.new(s.outputs[2],c.inputs[1]); return c.outputs[0]
    def tekstura(rodzaj, skala):
        """Zwraca wyjscie 0..1."""
        if rodzaj in ('kropki','kropki_s'):
            v = n('ShaderNodeTexVoronoi', voronoi_dimensions='2D'); v.inputs['Scale'].default_value = skala; v.inputs['Randomness'].default_value = 0
            mp = n('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (0,0,math.pi/4); L.new(wspol('sciana' if rodzaj=='kropki_s' else ''),mp.inputs[0]); L.new(mp.outputs[0],v.inputs['Vector']); return v.outputs['Distance']
        if rodzaj == 'peczki':
            v = n('ShaderNodeTexVoronoi', voronoi_dimensions='3D'); v.inputs['Scale'].default_value = skala; L.new(wspol(''),v.inputs['Vector']); return v.outputs['Distance']
        if rodzaj == 'fale':
            v = n('ShaderNodeTexWave', wave_profile='SIN'); v.inputs['Scale'].default_value = skala; v.inputs['Distortion'].default_value = 5; v.inputs['Detail'].default_value = 0; v.inputs['Detail Scale'].default_value = .6
            L.new(wspol(''),v.inputs['Vector']); return v.outputs['Fac']
        if rodzaj in ('prazki','prazki_y'):
            v = n('ShaderNodeTexWave', wave_profile='SIN', bands_direction='X' if rodzaj=='prazki' else 'Y'); v.inputs['Scale'].default_value = skala; v.inputs['Distortion'].default_value = 0
            L.new(wspol(''),v.inputs['Vector']); return v.outputs['Fac']
        if rodzaj == 'szachownica':
            v = n('ShaderNodeTexChecker'); v.inputs['Scale'].default_value = skala*2; mp = n('ShaderNodeMapping'); mp.inputs['Location'].default_value = (KAFEL/2,KAFEL/2,.31); L.new(wspol(''),mp.inputs[0]); L.new(mp.outputs[0],v.inputs['Vector']); return v.outputs['Fac']
        if rodzaj in ('plyty','cegla'):
            v = n('ShaderNodeTexBrick'); v.inputs['Scale'].default_value = skala; v.inputs['Mortar Size'].default_value = .035 if rodzaj=='plyty' else .05
            v.inputs['Mortar Smooth'].default_value = .2
            v.inputs['Color1'].default_value = v.inputs['Color2'].default_value = (0,0,0,1); v.inputs['Mortar'].default_value = (1,1,1,1)
            if rodzaj=='plyty': v.offset = 0; v.inputs['Brick Width'].default_value = v.inputs['Row Height'].default_value = .5
            L.new(wspol('' if rodzaj=='plyty' else 'sciana'),v.inputs['Vector']); return v.outputs['Fac']
        v = n('ShaderNodeTexNoise'); v.inputs['Scale'].default_value = skala; v.inputs['Detail'].default_value = 3; L.new(wspol(''),v.inputs['Vector']); return v.outputs[0]
    kol = None
    def mieszaj(fac, a, c2):
        x = n('ShaderNodeMix', data_type='RGBA'); L.new(fac,x.inputs[0])
        if hasattr(a,'links'): L.new(a,x.inputs[6])
        else: x.inputs[6].default_value = a
        x.inputs[7].default_value = c2; return x.outputs[2]
    if wzor:
        f = tekstura(wzor[0],wzor[1]); s = n('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP'); L.new(f,s.inputs[0])
        s.inputs[1].default_value = wzor[2]-wzor[3]; s.inputs[2].default_value = wzor[2]+wzor[3]
        kol = mieszaj(s.outputs[0], lin(kolor), lin(kolor2))
    if relief:
        f = tekstura(relief[0],relief[1]); u = n('ShaderNodeBump'); u.inputs['Strength'].default_value = relief[2]; u.inputs['Distance'].default_value = relief[3]
        L.new(f,u.inputs['Height']); L.new(u.outputs[0],I['Normal'])
        if relief[0] == 'peczki':   # cien miedzy peczkami runa
            s = n('ShaderNodeMapRange'); L.new(f,s.inputs[0]); s.inputs[1].default_value=.25; s.inputs[2].default_value=.75; s.inputs[3].default_value=0; s.inputs[4].default_value=.42
            baza = kol or lin(kolor); kol = mieszaj(s.outputs[0], baza, [c*.35 for c in lin(kolor)[:3]]+[1]); u.invert = True
    if brokat:   # drobne platki metalu w lakierze
        v = n('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = 30; L.new(wspol(''),v.inputs['Vector'])
        mx = n('ShaderNodeMix', data_type='VECTOR'); mx.inputs[0].default_value = .07
        g = n('ShaderNodeNewGeometry'); L.new(u.outputs[0] if relief else g.outputs['Normal'],mx.inputs[4]); s = n('ShaderNodeVectorMath',operation='MULTIPLY_ADD'); s.inputs[1].default_value=(2,2,2); s.inputs[2].default_value=(-1,-1,-1)
        L.new(v.outputs['Color'],s.inputs[0]); L.new(s.outputs[0],mx.inputs[5]); L.new(mx.outputs[1],I['Normal'])
    if wytarcie and opt.plansza not in ('gra','daleko'):   # w skali gry niewidoczne, a wydluza render; goly metal na krawedziach odlewu
        z = n('ShaderNodeBevel', samples=4); z.inputs[0].default_value = wytarcie; g = n('ShaderNodeNewGeometry'); d = n('ShaderNodeVectorMath',operation='DOT_PRODUCT')
        L.new(z.outputs[0],d.inputs[0]); L.new(g.outputs['Normal'],d.inputs[1]); sz = n('ShaderNodeTexNoise'); sz.inputs['Scale'].default_value = 5; L.new(wspol(''),sz.inputs['Vector'])
        a = n('ShaderNodeMath',operation='SUBTRACT'); a.inputs[0].default_value = 1; L.new(d.outputs['Value'],a.inputs[1])
        q = n('ShaderNodeMath',operation='MULTIPLY'); L.new(a.outputs[0],q.inputs[0]); L.new(sz.outputs[0],q.inputs[1])
        s = n('ShaderNodeMapRange'); L.new(q.outputs[0],s.inputs[0]); s.inputs[1].default_value=.02; s.inputs[2].default_value=.028
        kol = mieszaj(s.outputs[0], kol or lin(kolor), lin('C9CDD2')); L.new(s.outputs[0],I['Metallic'])
        c = n('ShaderNodeMath',operation='SUBTRACT'); c.inputs[0].default_value = 1; L.new(s.outputs[0],c.inputs[1]); L.new(c.outputs[0],I['Coat Weight'])
    if kol: L.new(kol,I['Base Color'])
    return m
def Mk(opis): return M(**opis)

# ---------------------------------------------------------------- scalanie czesci w jedna siatke
def scal(nazwa):
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); bm = bmesh.new(); mats = []
    for o in list(root.children):
        if o.hide_render: continue
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world); mapa = []
        for m in me.materials:
            m = m.original
            if m not in mats: mats.append(m)
            mapa.append(mats.index(m))
        for f in me.polygons: f.material_index = mapa[min(f.material_index,len(mapa)-1)] if mapa else 0
        bm.from_mesh(me); bpy.data.meshes.remove(me)
    for o in list(root.children): bpy.data.objects.remove(o)
    for f in bm.faces: f.smooth = True
    me = bpy.data.meshes.new(nazwa); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    me.set_sharp_from_angle(angle=math.radians(42))
    o = bpy.data.objects.new(nazwa,me); C.objects.link(o); w = o.modifiers.new('n','WEIGHTED_NORMAL'); w.keep_sharp = True
    bpy.context.view_layer.update(); wynik = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o); return wynik
swiat = bpy.data.objects.new('SWIAT',None); C.objects.link(swiat)
def postaw(me, x, y, z=0, kat=0, s=1, rodzic=None):
    o = bpy.data.objects.new(me.name,me); C.objects.link(o); o.parent = rodzic or swiat; o.location = (x,y,z); o.rotation_euler = (0,0,kat)
    o.scale = s if isinstance(s,tuple) else (s,s,s); return o
PROTO = {}
def proto(nazwa, fn, *a):
    k = (nazwa,)+a
    if k not in PROTO: fn(*a); PROTO[k] = scal(nazwa)
    return PROTO[k]
def kula(c, r, m, sz=1, seg=24):
    me = bpy.data.meshes.new('kula'); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=seg,v_segments=seg//2,radius=r); bmesh.ops.scale(bm,vec=(1,1,sz),verts=bm.verts); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('kula',me); o.location = c; return finish(o,m,0)
def stozek(c, r1, r2, h, m, seg=32, bev=.06):
    me = bpy.data.meshes.new('stozek'); bm = bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=seg,radius1=r1,radius2=r2,depth=h); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('stozek',me); o.location = (c[0],c[1],c[2]+h/2); return finish(o,m,bev,3)
def walec(x, y, z, r, h, m, bev=.03, seg=28): return cyl('walec',(x,y,z+h/2),r,h,m,'Z',seg,bev)
def napis(tekst, wys, m, loc, rot, gl=.02, wyr='CENTER'):
    cu = bpy.data.curves.new('napis','FONT'); cu.body = tekst; cu.size = wys; cu.extrude = gl; cu.align_x = wyr; cu.align_y = 'CENTER'
    f = '/System/Library/Fonts/Supplemental/'+ST['czcionka']
    if os.path.exists(f): cu.font = bpy.data.fonts.load(f, check_existing=True)
    o = bpy.data.objects.new('napis',cu); C.objects.link(o); o.parent = root; cu.materials.append(m); o.location = loc; o.rotation_euler = rot; return o

# ---------------------------------------------------------------- pojazdy: istniejace modele, zabawkowe proporcje i kola
KOLA = ('opona','felga','piasta','klocek','otwor','scianka')
def zrodlo(plik):
    ns = {'__file__':os.path.join(BL,plik),'__name__':'model'}
    kod = open(os.path.join(BL,plik)).read().split('\nglobals()[AUTO]()')[0].replace("renderuj('","(lambda *a:0)('")
    return kod, ns
def kolo(x, y, z, r, w, s):
    k = ST['kolo']
    cyl('k',(x,y,z),r,w,M('1B1D21',.62 if X!='C' else .45),'Y',40,.05)
    lico = y+s*w/2
    if X == 'A':
        cyl('k',(x,lico,z),r*.62,.05,M('F4F6F8',.28,.6),'Y',32,.02); cyl('k',(x,lico+s*.03,z),r*.22,.05,M('E0322B',.3,.6),'Y',20,.015)
    elif X == 'B':
        cyl('k',(x,lico-s*.005,z),r*.8,.03,M('F2F3F0',.4),'Y',36,.01); cyl('k',(x,lico+s*.01,z),r*.6,.06,M('D4D8DC',.18,0,1),'Y',32,.025); cyl('k',(x,lico+s*.05,z),r*.3,.06,M('D4D8DC',.15,0,1),'Y',24,.03)
    else:
        cyl('k',(x,lico-s*.005,z),r*.78,.03,M(k,.3,.5),'Y',36,.01); cyl('k',(x,lico+s*.0,z),r*.68,.04,M('24262B',.5),'Y',32,.01)
        for i in range(5):
            t = 2*math.pi*i/5+.3; o = box('k',(-.045,.045),(-.03,.03),(0,r*.68),M('E9ECF0',.12,0,1),.015); o.location = (x,lico+s*.03,z); o.rotation_euler = (0,t,0)
        cyl('k',(x,lico+s*.05,z),r*.2,.05,M('E9ECF0',.12,0,1),'Y',18,.015)
def pojazd(nazwa):
    plik = {'pickup':'pickup_sprites.py','sport':'sport_sprites.py','van':'van_sprites.py'}.get(nazwa,'ruch_uliczny.py')
    kod, ns = zrodlo(plik); exec(compile(kod,plik,'exec'),ns)
    if plik == 'ruch_uliczny.py': ns[nazwa]()
    lakier = ST['auta'][nazwa]; sx = .82
    def zamien(m):
        n = m.name.split('.')[0]
        if n in ('lakier','lakier_van','lakier_sport','maszyna') or n.startswith('l_'): return Mk({'kolor':lakier[0],**ST['lakier']})
        if n in ('krem','pas_f','pasek'): return Mk({'kolor':lakier[1],**ST['lakier']})
        if n == 'skrzynia_t': return Mk({'kolor':lakier[2] if len(lakier)>2 else 'F5F7F9',**ST['lakier']})
        if n == 'szyba': return Mk(ST['szyba'])
        if n in ('ciemny','paka'): return Mk(ST['podwozie'])
        if n in ('chrom','stal'): return M('D9DDE2',.2,0,1)
        if n == 'reflektor': return M('FFF3B0',.15,.6)
        if n in ('tylne','kierunkowskaz'): return M('E3202A',.2,.6)
        if n == 'piach': return M(K['ladunek'],.6)
        if n in ('drewno','karton'): return Mk(ST['paczka'])
        if n == 'drewno2': return M(K['tasma'],.5)
        if n == 'beczka': return M('1E6FD9',.35,.4)
        return M('24262B',.6)
    kola = []; bpy.context.view_layer.update()
    for o in list(root.children):
        n = o.name.split('.')[0]
        if n == 'opona' and o.location.z < 1: kola.append((o.location.x,o.location.y,o.location.z,o.dimensions.x/2,min(o.dimensions.z,o.dimensions.y) if nazwa!='pickup' else .36))
        if n in KOLA or n == 'snorkel' or n == 'snorkel_g': bpy.data.objects.remove(o); continue
        for i,m in enumerate(o.data.materials): o.data.materials[i] = zamien(m)
        for mod in o.modifiers:
            if mod.type == 'BEVEL' and mod.width >= .045: mod.width = min(.15,mod.width*ST['zaokraglenie']); mod.segments = 4
    if nazwa in ('excavator','loader'): sx = .95
    for o in root.children:
        o.location.x *= sx; o.scale.x *= sx
        if o.name.startswith('nadkole'): o.scale.x *= 1/sx
    sk = {'pickup':1,'excavator':1,'loader':1,'sport':1.06,'offroader':1.03,'truck':1.05,'tipper':1.05}.get(nazwa,1.1)
    for x,y,z,r,w in kola: kolo(x*sx,y+(.05 if y>0 else -.05),z*sk,r*sk,w*1.1,1 if y>0 else -1)
    ozdoby(nazwa, sx, lakier)
def ozdoby(nazwa, sx, lakier):
    bialy = M('F7F8FA',.3,.6); nr = {'A':'3','B':'12','C':'7'}[X]
    if nazwa == 'sport':
        for s in (-1,1): cyl('d',(-.08*sx,s*.885,.62),.23,.02,bialy,'Y',32,0); napis(nr,.36,M('14161A',.4),(-.08*sx,s*.897,.61),(math.pi/2,0,0 if s<0 else math.pi),.004)
    if nazwa == 'courier' and X == 'C':
        for s in (-1,1): prof('blysk',[(-2.2,1.35),(-1.2,2.3),(-1.35,1.75),(-.3,2.25),(-1.45,1.2),(-1.3,1.65)],*sorted((s*1.0,s*1.03)),M(lakier[1],.3,.5),0)
    if nazwa in ('sedan','hatchback') and X == 'C':
        for s in (-1,1): prof('strzala',[(-1.5*sx,.62),(1.3*sx,.62),(1.55*sx,.7),(-1.5*sx,.74)],*sorted((s*.86,s*(.885 if nazwa=='sedan' else .845))),M(lakier[1],.3,.5),0)
    if nazwa == 'sedan' and X == 'A':   # taksowka z klocka
        box('tax',(-.45*sx,-.15*sx),(-.28,.28),(1.42,1.62),M('FFD21F',.35,.6),.04)
AUTA = ['van','pickup','sport','hatchback','sedan','estate','suv','offroader','courier','truck','tipper','excavator','loader']
def auto(n): return proto(n,lambda n=n: pojazd(n)) if (n,) in PROTO else PROTO.setdefault((n,),(pojazd(n),scal(n))[1])

# ---------------------------------------------------------------- budynki
PIETRO = 1.9; BOK = 2.15
def okna(n, h0, rysuj):
    """Dwie sciany widoczne z kamery gry: +x i -y."""
    for f in range(n):
        for i in (-1,0,1): rysuj('x',i*1.32,h0+f*PIETRO+PIETRO*.52,f,i); rysuj('y',i*1.32,h0+f*PIETRO+PIETRO*.52,f,i)
def plytka(sc, u, z, szer, wys, m, gl=.04, bev=.02, wys0=0, bok=BOK):
    a,b = u-szer/2,u+szer/2; g = (bok-.03,bok+wys0+gl)
    if sc == 'x': return box('okno',g,(a,b),(z-wys/2,z+wys/2),m,bev)
    return box('okno',(a,b),(-g[1],-g[0]),(z-wys/2,z+wys/2),m,bev)
SZYLDY = {'Piekarnia':0,'Warsztat':1,'Kwiaciarnia':2,'Pizzeria':3}
def budynek(n, w, szyld=''):
    scianka = K['sciany'][w%len(K['sciany'])]; dach = K['dachy'][w%len(K['dachy'])]; H = n*PIETRO
    {'A':budynek_a,'B':{'':budynek_b,'B1':budynek_b1,'B2':budynek_b2}[WAR],'C':budynek_c}[X](n,w,H,scianka,dach,szyld)
def budynek_a(n, w, H, sc, da, szyld):
    dr = random.Random(n*10+w)
    for f in range(n):   # kazde pietro to osobny klocek, ulozony reka dziecka
        o = box('klocek',(-BOK,BOK),(-BOK,BOK),(0,PIETRO-.02),Mk({'kolor':sc if (f%2==0 or n<3) else K['sciany'][(w+2)%len(K['sciany'])],**ST['klocek']}),.17,4)
        o.location = (0,0,f*PIETRO); 
    bi, ci = M('F7F9FB',.45), M(K['okno'],.4)
    def r(s,u,z,f,i):
        if f == 0 and i == 0: plytka(s,u,.72,.86,1.4,M(da,.45),.012,.005); plytka(s,u+.24,.72,.1,.1,bi,.02,0); return
        plytka(s,u,z,.86,1.0,bi,.012,.005); plytka(s,u,z,.66,.8,ci,.018,.003); plytka(s,u,z,.07,.8,bi,.022,0); plytka(s,u,z,.66,.07,bi,.022,0)
    okna(n,0,r); md = Mk({'kolor':da,**ST['klocek']}); buk = Mk(ST['drewno'])
    if n <= 2 or w%5 == 3:
        prof('dach',[(-BOK-.12,H),(BOK+.12,H),(0,H+1.75)],-BOK,BOK,md,.15)
        walec(1.05,.9,H+.5,.3,1.35,buk,.05)
    elif w%2: 
        prof('luk',[(BOK*math.cos(math.pi*i/28),H-.02+1.25*math.sin(math.pi*i/28)) for i in range(29)],-BOK,BOK,md,.1)   # polwalec
    else:
        box('dach',(-BOK-.12,BOK+.12),(-BOK-.12,BOK+.12),(H,H+.42),md,.13); box('nadb',(-1.2,.4),(-.6,1.2),(H+.42,H+1.3),buk,.12); stozek((1.2,-1.1,H+.42),.5,.5,.8,M(K['akcent'],.4,.3))
def budynek_b(n, w, H, sc, da, szyld):
    cegla = {'kolor':sc,'r':.22,'coat':.8,'wytarcie':.09}
    if w%2 == 0: cegla.update(wzor=('cegla',1.9,.5,.3),kolor2=K['fuga'][w%len(K['fuga'])])
    box('blacha',(-BOK,BOK),(-BOK,BOK),(0,H),Mk(cegla),.07,3)
    kontur, bi, sz, zo = M('16222E',.25,.7), M('F6F4EE',.25,.7), M(K['okno'],.18,.8), M('FFD34A',.25,.7)
    def r(s,u,z,f,i):
        if f == 0:
            if i == 0: plytka(s,u,.78,.98,1.5,kontur,.012,0); plytka(s,u,.76,.84,1.4,M(da,.22,.8),.018,0); plytka(s,u,1.05,.5,.5,zo,.024,0); return
            plytka(s,u,.95,1.08,.98,kontur,.012,0); plytka(s,u,.95,.96,.86,zo if i>0 else sz,.018,0); return
        plytka(s,u,z,.9,1.22,kontur,.012,0); plytka(s,u,z,.8,1.12,bi,.018,0); plytka(s,u,z-.02,.62,.92,sz,.024,0)
        plytka(s,u-.21,z+.08,.2,.72,M(K['zaslony'][(f+i+w)%3],.3,.6),.03,0); plytka(s,u+.21,z+.08,.2,.72,M(K['zaslony'][(f+i+w)%3],.3,.6),.03,0); plytka(s,u,z,.05,1.0,bi,.034,0)
        plytka(s,u,z-.68,1.05,.14,bi,.06,.01)
    okna(n,0,r)
    for s in 'xy': plytka(s,0,PIETRO*.99,4.34,.3,M(da,.2,.8,wytarcie=.05),.09,.03); plytka(s,0,.12,4.3,.24,M('16222E',.3,.5),.02,0)
    if szyld:
        for s in 'xy': plytka(s,0,PIETRO*.99,3.9,.62,bi,.16,.03)
        t = M(da,.3,.5); napis(szyld,.56,t,(0,-BOK-.175,PIETRO*.99),(math.pi/2,0,0),.01); napis(szyld,.56,t,(BOK+.175,0,PIETRO*.99),(math.pi/2,0,math.pi/2),.01)
    md = M(da,.2,.8,wytarcie=.07); g = BOK+.2
    box('okap',(-g,g),(-g,g),(H-.02,H+.13),md,.05)
    if n <= 2:   # tloczony dach czterospadowy z zebrami
        t = .5; v = [(-g,-g,H+.12),(g,-g,H+.12),(g,g,H+.12),(-g,g,H+.12),(-t,-t,H+1.35),(t,-t,H+1.35),(t,t,H+1.35),(-t,t,H+1.35)]
        finish(mesh('dach',v,[(0,1,2,3),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]),md,.06)
        for q in range(4):
            for i in range(-3,4):
                u = i*.6; kon = g-(g-t)*0; dl = 1-max(0,(abs(u)-t)/(g-t)); 
                if dl <= .05: continue
                a0 = Vector((u,-g,H+.14)); a1 = Vector((u,-g+(g-t)*dl,H+.14+1.22*dl)); d = a1-a0
                o = cyl('zebro',(0,0,0),.045,d.length,md,'Z',10,0); o.matrix_local = __import__('mathutils').Matrix.Rotation(q*math.pi/2,4,'Z') @ __import__('mathutils').Matrix.Translation((a0+a1)/2) @ d.to_track_quat('Z','Y').to_matrix().to_4x4()
        box('komin',(.5,1.0),(.6,1.1),(H+.6,H+1.9),M('C8372D',.25,.7,wytarcie=.06),.03)
    else:
        for a,b in (((-g,g),(-g,-g+.16)),((-g,g),(g-.16,g)),((-g,-g+.16),(-g,g)),((g-.16,g),(-g,g))): box('attyka',a,b,(H+.1,H+.5),md,.04)
        for i in range(-3,4): box('fala',(-g+.3,g-.3),(i*.58-.12,i*.58+.12),(H+.1,H+.2),M('C3CAD0',.25,0,1),.05)
        if w%3 == 0:
            for a in (-.4,.4):
                for b in (-.4,.4): walec(-.6+a,.5+b,H+.1,.05,.9,M('9AA3AB',.3,0,1),0,10)
            walec(-.6,.5,H+.95,.72,1.0,M(K['akcent'],.2,.8,wytarcie=.06),.05); stozek((-.6,.5,H+1.95),.78,.05,.45,M('F6F4EE',.2,.8),32,.03)
NAVY = '16222E'
def lit(k, wyt=0): return M(k,.24,.7,wytarcie=wyt or None)
def ikona(nazwa, z, s=1.0, gr=.16):
    """Znak sklepu lezacy na dachu albo stojacy jako szyld; plaszczyzna x-y, grubosc w z."""
    def tarcza(r,k,g,x=0,y=0,sk=(1,1)): o = walec(x*s,y*s,z,r*s,g,lit(k),.02,40); o.scale = (sk[0],sk[1],1); return o
    if nazwa == 'Piekarnia':
        tarcza(.95,NAVY,gr,0,0,(1,.72)); tarcza(.85,'D98E3C',gr+.05,0,0,(1,.7))
        for i in (-1,0,1): o = box('n',(-.07*s,.07*s),(-.36*s,.36*s),(0,.03),lit('F6E3B8'),0); o.location = (i*.4*s,0,z+gr+.05); o.rotation_euler = (0,0,-.45)
    elif nazwa == 'Pizzeria':
        tarcza(.95,NAVY,gr); tarcza(.88,'D98E3C',gr+.03); tarcza(.74,'F2B705',gr+.06)
        for a in range(5): tarcza(.15,'C8372D',gr+.1,.45*math.cos(a*1.257),.45*math.sin(a*1.257))
    elif nazwa == 'Kwiaciarnia':
        for a in range(6): tarcza(.42,NAVY,gr,.55*math.cos(a*1.047),.55*math.sin(a*1.047)); tarcza(.35,'D9276B',gr+.04,.55*math.cos(a*1.047),.55*math.sin(a*1.047))
        tarcza(.32,'F2B705',gr+.1)
    else:
        tarcza(.95,NAVY,gr); tarcza(.85,'F6F4EE',gr+.04)
        for a in range(6): o = box('z',(-.13*s,.13*s),(.35*s,.7*s),(0,.05),lit('1D4E7A'),.01); o.location = (0,0,z+gr+.04); o.rotation_euler = (0,0,a*math.pi/3)
        tarcza(.5,'1D4E7A',gr+.09); tarcza(.22,'F6F4EE',gr+.12)
def dach_czterospadowy(H, g, t, wys, m):
    v = [(-g,-g,H),(g,-g,H),(g,g,H),(-g,g,H),(-t,-t,H+wys),(t,-t,H+wys),(t,t,H+wys),(-t,t,H+wys)]
    return finish(mesh('dach',v,[(0,1,2,3),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]),m,.07)
def markiza(s, u, z, szer, k1, k2, wypust, pasow=6):
    """Pasiasty daszek nad witryna."""
    for i in range(pasow):
        a = u-szer/2+i*szer/pasow; o = prof('m',[(BOK-.02,z+.45),(BOK+wypust,z+.05),(BOK+wypust,z-.12),(BOK-.02,z-.02)],a,a+szer/pasow,lit(k1 if i%2 else k2),0)
        if s == 'y': o.rotation_euler = (0,0,-math.pi/2)
def budynek_b1(n, w, H, sc, da, szyld):
    ko, bi = lit(NAVY), lit('F6F4EE'); jasna = sc == 'F2EFE6'
    box('blacha',(-BOK,BOK),(-BOK,BOK),(0,H),lit(sc,.09),.08,3); zas = da if jasna else 'F6F4EE'
    for s in 'xy':
        plytka(s,0,.16,4.3,.34,ko,.02,0)
        for f in range(n):
            z = f*PIETRO+PIETRO*.54
            if f == 0:
                plytka(s,-.95,.8,1.3,1.62,ko,.014,0); plytka(s,-.95,.78,1.02,1.42,lit(da),.022,0); plytka(s,-.95,1.06,.56,.5,lit('FFD34A'),.03,0)
                plytka(s,.75,.98,1.95,1.2,ko,.014,0); plytka(s,.75,.98,1.67,.92,lit('FFD34A' if (w+(s=='x'))%2 else K['okno']),.022,0)
                continue
            for u in (-.98,.98):
                plytka(s,u,z,1.42,1.5,ko,.014,0); plytka(s,u,z,1.16,1.24,lit(K['okno']),.022,0)
                if (f+w+int(u>0))%2: plytka(s,u,z+.33,1.16,.58,lit(zas if jasna else 'F2B705'),.03,0)
                else: plytka(s,u-.4,z,.36,1.24,lit(zas),.03,0); plytka(s,u+.4,z,.36,1.24,lit(zas),.03,0)
        if n > 1: plytka(s,0,PIETRO,4.36,.26,lit(da),.05,.02)
        if szyld: markiza(s,0,PIETRO-.3,4.1,da,'F6F4EE',.62)
    g = BOK+.24; md = lit(da,.07); box('okap',(-g,g),(-g,g),(H-.02,H+.2),ko,.05)
    if n <= 2 and not szyld:
        dach_czterospadowy(H+.18,g,.75,1.15,md)
        for q in range(4):   # szerokie nadrukowane pasy zamiast drobnych zeber
            for a in (-.52,.52):
                o = finish(mesh('pas',[(a-.13,-g+.1,H+.27),(a+.13,-g+.1,H+.27),(a+.13,-.79,H+1.33),(a-.13,-.79,H+1.33)],[(0,1,2,3)]),bi,0); o.rotation_euler = (0,0,q*math.pi/2)
        box('komin',(.95,1.5),(.9,1.45),(H+.5,H+1.75),lit('C8372D' if da!='C8372D' else NAVY),.05)
    else:
        box('dach',(-g,g),(-g,g),(H+.18,H+.42),md,.07); box('pole',(-g+.38,g-.38),(-g+.38,g-.38),(H+.4,H+.45),bi,.0)
        if szyld: ikona(szyld,H+.44,1.75)
        else: box('pole2',(-g+.62,g-.62),(-g+.62,g-.62),(H+.4,H+.47),md,0); walec(-.4,.4,H+.45,.75,.85,lit(K['akcent'] if da!=K['akcent'] else 'C8372D'),.06); stozek((-.4,.4,H+1.3),.85,.06,.42,bi,32,.03)
def budynek_b2(n, w, H, sc, da, szyld):
    ko, bi, md = lit(NAVY), lit('F6F4EE',.05), lit(da,.08); met = M('D5D9DD',.2,0,1); cegla = dict(kolor=sc,r=.24,coat=.7,wytarcie=.1)
    if w%2 == 0: cegla.update(wzor=('cegla',1.15,.5,.3),kolor2=K['fuga'][w%len(K['fuga'])],relief=('cegla',1.15,.6,.08))
    box('blacha',(-BOK,BOK),(-BOK,BOK),(0,H),Mk(cegla),.07,3); rama = bi; gzyms = md   # kremowe ramy, gzymsy w kolorze dachu
    for a in (-1,1):   # narozne pilastry
        for b in (-1,1): box('pil',tuple(sorted((a*(BOK-.32),a*(BOK+.1)))),tuple(sorted((b*(BOK-.32),b*(BOK+.1)))),(0,H),rama,.05)
    for s in 'xy':
        plytka(s,0,.2,4.5,.4,ko,.16,.04)
        for i in (-1.5,-.5,.5,1.5): plytka(s,i,.06,.3,.12,met,.24,.01)   # zagiete zakladki laczace blache z taca
        for f in range(n):
            z = f*PIETRO+PIETRO*.55
            if f: plytka(s,0,f*PIETRO+.02,4.55,.2,gzyms,.17,.05)
            if f == 0:
                plytka(s,-1.0,.86,1.15,1.6,rama,.13,.05); plytka(s,-1.0,.8,.84,1.36,md,.17,.02); cyl('kl',(BOK+.2,-.72,.8) if s=='x' else (-.72,-BOK-.2,.8),.07,.08,met,'X' if s=='x' else 'Y',12,.01)
                plytka(s,.72,.98,1.95,1.22,rama,.13,.05); plytka(s,.72,.98,1.62,.92,lit('FFD34A' if (w+(s=='x'))%2 else K['okno']),.16,.02); plytka(s,.72,.98,.1,.92,rama,.2,.02)
                continue
            for u in (-1.0,1.0):
                plytka(s,u,z,1.24,1.34,rama,.13,.05); plytka(s,u,z,.92,1.04,lit(K['okno'] if (f+w+int(u>0))%3 else 'FFD34A'),.16,.02); plytka(s,u,z,.09,1.04,rama,.2,.01); plytka(s,u,z+.12,.92,.09,rama,.2,.01)
                plytka(s,u,z-.72,1.45,.16,rama,.3,.04)
        if szyld: markiza(s,0,PIETRO-.32,4.0,'C8372D' if da!='C8372D' else '1D4E7A','F6F4EE',.85)
    g = BOK+.28; box('okap',(-g,g),(-g,g),(H-.04,H+.2),gzyms,.07,3)
    if n <= 2:
        dach_czterospadowy(H+.18,g-.04,.8,1.35,md)
        for q in range(4):
            for u in (-1.5,-.75,0,.75,1.5):   # grube wytloczone zebra
                gg = g-.04; dl = 1-max(0,(abs(u)-.8)/(gg-.8)); a0 = Vector((u,-gg+.04,H+.24)); a1 = Vector((u,-gg+(gg-.8)*dl,H+.2+1.33*dl)); d = a1-a0
                from mathutils import Matrix
                o = cyl('zebro',(0,0,0),.1,d.length,md,'Z',14,0); o.matrix_local = Matrix.Rotation(q*math.pi/2,4,'Z') @ Matrix.Translation((a0+a1)/2) @ d.to_track_quat('Z','Y').to_matrix().to_4x4()
        box('czapa',(-.86,.86),(-.86,.86),(H+1.48,H+1.62),gzyms,.05); box('komin',(1.0,1.5),(.95,1.45),(H+.5,H+1.9),lit('C8372D',.06),.05); box('kom2',(.93,1.57),(.88,1.52),(H+1.82,H+1.98),met,.04)
        zs = H+1.6
    else:
        for a,b in (((-g,g),(-g,-g+.24)),((-g,g),(g-.24,g)),((-g,-g+.24),(-g,g)),((g-.24,g),(-g,g))): box('attyka',a,b,(H+.1,H+.62),md,.07,3)
        for i in range(-2,3): box('fala',(-g+.3,g-.3),(i*.85-.24,i*.85+.24),(H+.1,H+.3),M('B9C2C8',.3,0,1),.09,3)
        zs = H+.3
        if not szyld and w%2 == 0:
            for a in (-.45,.45):
                for b in (-.45,.45): walec(-.5+a,.5+b,H+.2,.07,.9,met,0,10)
            walec(-.5,.5,H+1.0,.85,1.1,lit(K['akcent'],.07),.06); walec(-.5,.5,H+1.3,.89,.14,met,.03); stozek((-.5,.5,H+2.1),.95,.07,.55,lit('C8372D',.05),32,.04)
    if szyld:   # szyld stoi na dachu i patrzy w strone kamery
        przed = set(root.children); ikona(szyld,0,1.35,.2); nowe = [o for o in root.children if o not in przed]; from mathutils import Matrix
        T = Matrix.Translation((0,0,zs+1.45)) @ Matrix.Rotation(math.pi/4,4,'Z') @ Matrix.Rotation(math.radians(68),4,'X'); bpy.context.view_layer.update()
        for o in nowe: o.matrix_basis = T @ o.matrix_basis
        for a in (-.35,.35): walec(a*.7,a*.7,zs-.1,.07,1.0,met,0,10)
def budynek_c(n, w, H, sc, da, szyld):
    box('odlew',(-BOK,BOK),(-BOK,BOK),(0,H),Mk({'kolor':sc,**ST['odlew']}),.5,6)
    ak = Mk({'kolor':da,**ST['odlew']}); sz = Mk(ST['szyba_domu']); bi = M('F4F7FA',.3,.3)
    box('cokol',(-BOK-.12,BOK+.12),(-BOK-.12,BOK+.12),(0,.34),ak,.14,4)
    def r(s,u,z,f,i):
        if w%3 == 1 and f>0:
            if i == 0: plytka(s,0,z,3.1,.92,ak,.09,.09); plytka(s,0,z,2.84,.66,sz,.13,.05); [plytka(s,q,z,.12,.7,ak,.15,.02) for q in (-.5,.5)]
            return
        if f == 0 and i == 0: plytka(s,0,.92,1.25,1.5,ak,.14,.12); plytka(s,0,.86,.95,1.25,sz,.18,.05); return
        u *= .92; plytka(s,u,z,.92,1.12,ak if w%3==0 else bi,.09,.1); plytka(s,u,z,.66,.86,sz,.13,.07)
    okna(n,0,r)
    box('dach',(-BOK+.02,BOK-.02),(-BOK+.02,BOK-.02),(H-.12,H+.38),ak,.3,5)
    box('wkleslosc',(-BOK+.42,BOK-.42),(-BOK+.42,BOK-.42),(H+.3,H+.42),Mk({'kolor':K['dach_plyta'],**ST['odlew']}),.05)
    if n >= 4: walec(0,0,H+.38,1.35,.1,M(K['akcent'],.3,.4),.03,40); walec(0,0,H+.42,1.05,.1,Mk({'kolor':K['dach_plyta'],**ST['odlew']}),.03,40); napis('H',1.5,bi,(0,0,H+.54),(0,0,math.pi/4),.02)
    elif w%2: 
        box('klima',(-1.1,.3),(-.2,1.1),(H+.4,H+1.05),bi,.16,4); walec(-.4,.45,H+1.0,.42,.12,M('2A2E36',.4),.03)
        walec(1.05,-.9,H+.4,.3,.75,Mk({'kolor':K['akcent'],**ST['odlew']}),.1)
    else:
        box('swietlik',(-1.15,1.15),(-.75,.75),(H+.4,H+.9),sz,.22,5)
    if szyld:
        for s in 'xy': plytka(s,0,PIETRO*1.02,3.4,.72,M(K['akcent'],.3,.5),.3,.12)
        napis(szyld,.55,M('14161A',.4),(0,-BOK-.31,PIETRO*1.02),(math.pi/2,0,0),.01); napis(szyld,.55,M('14161A',.4),(BOK+.31,0,PIETRO*1.02),(math.pi/2,0,math.pi/2),.01)

# ---------------------------------------------------------------- drzewa i mala architektura
def drzewo(w):
    z1, z2 = K['drzewa'][w%len(K['drzewa'])], K['drzewa'][(w+1)%len(K['drzewa'])]
    if X == 'A':
        buk = Mk(ST['drewno']); m = Mk({'kolor':z1,**ST['klocek']}); walec(0,0,0,.95,.22,buk,.07); walec(0,0,.2,.24,1.7,buk,.03)
        if w%3 == 0: stozek((0,0,1.5),1.6,.95,1.5,m,40,.14); stozek((0,0,3.0),1.25,.12,2.0,Mk({'kolor':z2,**ST['klocek']}),40,.12)
        elif w%3 == 1: kula((0,0,3.2),1.6,m,1.05,40)
        else: kula((0,0,3.4),1.25,m,1.55,40)
    elif WAR == 'B1':
        walec(0,0,0,.95,.14,lit('1F6B3F',.06),.04)
        for q in (0,1):   # dwie blachy na krzyz, gruby kontur i duze kropki
            okr = w%2; kont = [(1.75*math.cos(a*math.pi/14),3.35+1.95*math.sin(a*math.pi/14)) for a in range(28)] if okr else [(-1.85,1.35),(1.85,1.35),(1.05,2.75),(1.5,2.75),(0,5.6),(-1.5,2.75),(-1.05,2.75)]
            sr = 3.35 if okr else 2.75; mn = [(x*.84,sr+(z-sr)*.86+(0 if okr else .0)) for x,z in kont]
            A = [box('pien',(-.26,.26),(-.07,.07),(.05,1.7),lit('6B3A22'),0),prof('kontur',kont,-.06,.06,lit('123A24'),.01),prof('druk',mn,-.075,.075,M(z1,.24,.7,wzor=('kropki_s',1.0,.3,.02),kolor2='A9D86A' if z1!='7DBB3C' else '2F8F46'),0)]
            for o in A: o.rotation_euler = (0,0,q*math.pi/2)
    elif WAR == 'B2':
        met = M('D5D9DD',.2,0,1); walec(0,0,0,.95,.16,lit('1F6B3F',.06),.05); walec(0,0,.1,.24,1.7,lit('6B3A22',.05),.02)
        def lejek(z, r, r2, h, k):   # tloczony, karbowany stozek
            me = bpy.data.meshes.new('l'); bm = bmesh.new(); N = 48; d = [bm.verts.new(((r*(1+.07*math.cos(12*2*math.pi*i/N)))*math.cos(2*math.pi*i/N),(r*(1+.07*math.cos(12*2*math.pi*i/N)))*math.sin(2*math.pi*i/N),z)) for i in range(N)]
            u = [bm.verts.new((r2*math.cos(2*math.pi*i/N),r2*math.sin(2*math.pi*i/N),z+h)) for i in range(N)]
            for i in range(N): bm.faces.new((d[i],d[(i+1)%N],u[(i+1)%N],u[i]))
            bm.faces.new(u); bm.faces.new(d[::-1]); bm.to_mesh(me); bm.free(); return finish(bpy.data.objects.new('l',me),lit(k,.06),0)
        if w%2 == 0: [lejek(a,b,.25,c,k) for a,b,c,k in ((1.4,1.8,1.7,z1),(2.55,1.45,1.6,z1),(3.65,1.05,1.7,z1))]; kula((0,0,5.4),.17,met)
        else:
            kula((0,0,3.3),1.7,lit(z1,.05),.98,40); o = cyl('szew',(0,0,3.3),1.78,.12,lit('F2B705',.05),'Z',40,.03)
            for i in range(6): t = i*math.pi/3; cz = cyl('rebro',(0,0,3.3),1.72,.09,lit(z2),'Y',40,.02); cz.rotation_euler = (math.pi/2,0,t)
    elif X == 'B':
        walec(0,0,0,.9,.1,M('2A6B3C',.25,.8,wytarcie=.06),.03)
        def sylwetka(sk):
            pts=[]; warst = [(1.55,1.3),(.72,2.35),(1.25,2.5),(.5,3.6),(.92,3.75),(0,5.5)] if w%2==0 else [(1.05,1.5),(1.55,2.1),(1.7,2.9),(1.45,3.7),(1.55,4.2),(1.0,4.9),(.4,5.2)]
            pts=[(a*sk,1.3+(b-1.3)*sk+(1-sk)*1.4) for a,b in warst]; return pts+[(-a,b) for a,b in reversed(pts) if a>0]
        for q in (0,1):
            A=[prof('pien',[(-.2,.05),(.2,.05),(.16,1.6),(-.16,1.6)],-.05,.05,M('6B3A22',.25,.8),0),prof('kontur',sylwetka(1),-.045,.045,M('BFE58A',.22,.8),.01),prof('druk',sylwetka(.88),-.055,.055,M(z1,.22,.8,wzor=('kropki_s',1.7,.3,.03),kolor2=z2),0)]
            for o in A: o.rotation_euler=(0,0,q*math.pi/2)
    else:
        b = Mk({'kolor':K['pien'],**ST['odlew']}); m = Mk({'kolor':z1,**ST['odlew']}); walec(0,0,0,.8,.25,b,.1); stozek((0,0,.2),.34,.24,1.6,b)
        if w%2 == 0:
            for z,r in ((2.1,1.6),(3.25,1.32),(4.25,.98),(5.05,.58)): kula((0,0,z),r,m,.52,40)
        else:
            kula((0,0,3.3),1.35,m,.95,40)
            for i in range(5): t=i*2*math.pi/5+.4; kula((.95*math.cos(t),.95*math.sin(t),2.85),.85,m,.9,32)
            for i in range(3): t=i*2*math.pi/3; kula((.55*math.cos(t),.55*math.sin(t),4.15),.75,m,.9,32)
def slupek_m(): return Mk(ST['drewno']) if X=='A' else M('D5D9DD',.2,0,1) if X=='B' else Mk({'kolor':'F4F7FA',**ST['odlew']})
G = {'A':.13,'B':.055,'C':.12}[X]     # grubosc slupkow: kolek, drut, wtrysk
def lak(h): return Mk({'kolor':h,**({'r':.4,'coat':.3} if X=='A' else {'r':.2,'coat':.8,'wytarcie':.03} if X=='B' else ST['odlew'])})
def podstawka(r=.42): walec(0,0,0,r,.12,lak(K['podstawka']),.03)
def latarnia():
    podstawka(); walec(0,0,.1,G,4.0,slupek_m(),0,16)
    if X=='A': kula((0,0,4.35),.42,lak('FFE14D'))
    elif X=='B': o=cyl('w',(.5,0,4.1),G,1.0,slupek_m(),'X',12,0); stozek((.95,0,3.75),.42,.12,.32,lak(K['akcent'])); kula((.95,0,3.75),.2,M('FFF0A0',.2,.5))
    else: box('g',(-.15,1.15),(-.2,.2),(4.0,4.28),lak(K['akcent']),.1,4); box('g2',(.35,1.05),(-.15,.15),(3.92,4.02),M('FFF6C2',.2,.5),.03)
def sygnalizator():
    podstawka(); walec(0,0,.1,G,2.0,slupek_m(),0,16); box('s',(-.28,.28),(-.24,.24),(1.9,3.5),lak('20242B' if X!='A' else '2C313A'),.1,3)
    for i,k in enumerate(('2FC25B','FFC81F','F0302C')):
        for s in 'xy':
            c=(.25,0,2.2+i*.5) if s=='x' else (0,-.21,2.2+i*.5); cyl('sw',c,.17,.1,M(k,.2,.6),'X' if s=='x' else 'Y',20,.02)
def znak_stop(rodzaj):
    podstawka(.36); walec(0,0,.1,G*.8,2.3,slupek_m(),0,14); d=.07
    for (r,k,gg) in {'stop':((.52,'F7F8FA',.05),(.46,'E0232B',.08)),'zakaz':((.52,'E0232B',.05),(.37,'F7F8FA',.08)),'parking':((.52,'F7F8FA',.05),(.46,'1657C8',.08))}[rodzaj]:
        o=cyl('t',(0,-.1,2.6),r,gg,lak(k),'Y',8 if rodzaj=='stop' else 36,.01)
        if rodzaj=='stop': o.rotation_euler=(math.pi/2,math.pi/8,0)
    if rodzaj!='zakaz': napis('STOP' if rodzaj=='stop' else 'P',.36 if rodzaj=='stop' else .75,M('F7F8FA',.4),(0,-.145,2.6),(math.pi/2,0,0),.008)
def lawka():
    m=lak(K['lawka'])
    for x in (-.75,.75): box('n',(x-.09,x+.09),(-.3,.3),(0,.45),lak(K['podstawka']),.03)
    if X=='B':
        for i in range(3): box('d',(-1.05,1.05),(-.34+i*.24,-.16+i*.24),(.45,.52),m,.01)
        for i in range(2): box('d',(-1.05,1.05),(.36,.42),(.66+i*.24,.84+i*.24),m,.01)
    else: box('s',(-1.05,1.05),(-.34,.34),(.42,.6),m,.07,3); box('o',(-1.05,1.05),(.3,.46),(.6,1.15),m,.07,3)
def hydrant():
    m=lak('E3262C' if X!='C' else 'FFD21A'); walec(0,0,0,.34,.12,m); walec(0,0,.1,.23,.75,m); kula((0,0,.86),.25,m,.8); cyl('w',(0,0,.58),.12,.72,lak('F7F8FA'),'X',16,.02); cyl('w',(0,-.12,.58),.13,.36,lak('F7F8FA'),'Y',16,.02)
def kosz(): stozek((0,0,0),.3,.38,.85,lak(K['kosz'])); walec(0,0,.85,.42,.12,lak('F7F8FA'),.04)
def pacholek():
    m=lak('FF6A1A'); box('p',(-.32,.32),(-.32,.32),(0,.09),m,.03); stozek((0,0,.09),.24,.17,.3,m,24,.01); stozek((0,0,.38),.175,.12,.2,lak('F7F8FA'),24,.01); stozek((0,0,.57),.125,.05,.28,m,24,.01)
def skrzynka(): walec(0,0,0,.16 if X!='B' else .08,.7,slupek_m(),0,14); prof('s',[(-.35,.65),(.35,.65),(.35,1.3),(.2,1.5),(-.2,1.5),(-.35,1.3)],-.28,.28,lak('E3262C'),.08); box('sz',(-.2,.2),(-.3,-.27),(1.22,1.28),M('20242B'),0)
def paczka(s=1.0):
    box('p',(-.5*s,.5*s),(-.42*s,.42*s),(0,.72*s),Mk(ST['paczka']),.05,3); t=lak(K['tasma'])
    box('t',(-.515*s,.515*s),(-.09*s,.09*s),(-.0,.735*s),t,.01); box('e',(.1*s,.4*s),(-.43*s,-.41*s),(.38*s,.6*s),M('F7F8FA',.5),0)
def przystanek():
    for x in (-1.2,1.2): walec(x,.4,0,G,2.3,slupek_m(),0,14)
    box('d',(-1.55,1.55),(-.65,.75),(2.25,2.45),lak(K['akcent']),.09,3); box('s',(-1.2,1.2),(.42,.5),(.7,2.0),Mk(ST['szyba']),.02); box('l',(-1.0,1.0),(-.05,.35),(.45,.58),lak(K['lawka']),.04)
def pinezka():
    k=lak(K['adres']); stozek((0,0,3.0),.05,.62,1.0,k,32,.02); kula((0,0,4.2),.78,k,1,32); walec(0,0,4.72,.4,.3,lak('F7F8FA'),.05)
def barierka(dl):
    m=lak(K['barierka']); 
    for x in (-dl/2+.3,0,dl/2-.3): box('s',(x-.1,x+.1),(-.1,.1),(0,.95),lak('F7F8FA'),.03)
    for z in ((.42,.6),(.78,.98)): box('b',(-dl/2,dl/2),(-.07,.07),z,m,.03)
def donica():
    stozek((0,0,0),.62,.8,.75,lit('C8372D' if WAR=='B1' else '1D4E7A',.05),32,.05); walec(0,0,.72,.86,.14,lit('F6F4EE'),.04); kula((0,0,1.55),.95,lit('2F8F46'),.95,28)
    for i in range(7): t = i*.9; kula((.86*math.cos(t),.86*math.sin(t)*1,1.45+.35*math.sin(i*2.1)),.17,lit(('F2B705','D9276B')[i%2]),1,12)
def stragan():
    m = slupek_m()
    for a in (-1.3,1.3):
        for b in (-.9,.9): walec(a,b,0,.07,2.2,m,0,10)
    box('lada',(-1.35,1.35),(-.95,.95),(.0,.95),lit('1D4E7A',.05),.06)
    for i in range(7):
        k = lit('C8372D' if i%2 else 'F6F4EE'); a = -1.6+i*3.2/7; prof_y = finish(mesh('d',[(a,-1.35,2.1),(a+3.2/7,-1.35,2.1),(a+3.2/7,0,2.8),(a,0,2.8),(a,1.35,2.1),(a+3.2/7,1.35,2.1),(a,-1.35,1.85),(a+3.2/7,-1.35,1.85)],[(0,1,2,3),(3,2,5,4),(6,7,1,0)]),k,0)
    for i in range(5): kula((-1.0+i*.5,-.6,1.02),.2,lit(('F2B705','C8372D','2F8F46')[i%3]),1,12)
def kluczyk():
    met = M('F2B705',.2,.3,.6); walec(0,0,0,.09,.7,met,.01,14)
    for a in (-1,1):   # skrzydelka z prawdziwymi otworami
        o = cyl('ucho',(a*.4,0,1.0),.44,.15,met,'Y',36,.03); w = cyl('otw',(a*.42,0,1.0),.22,1,met,'Y',28,0); w.hide_render = w.hide_viewport = True; w.modifiers.clear()
        b = o.modifiers.new('cut','BOOLEAN'); b.operation = 'DIFFERENCE'; b.object = w; b.solver = 'EXACT'; bpy.context.view_layer.update(); o.modifiers.move(0,len(o.modifiers)-1)
def kaczka():
    m=lak('FFD21F'); kula((0,0,.35),.8,m,.6); kula((.55,0,1.0),.45,m); stozek((.95,0,.93),.17,.03,.35,lak('FF7A1A'),16,.02).rotation_euler=(0,math.pi/2,0)
    prof('ogon',[(-.95,.75),(-.55,.35),(-.4,.7)],-.25,.25,m,.06)

# ---------------------------------------------------------------- podloze: obrys pol z zaokraglonymi rogami
def obrys(pola, odsun, promien):
    kr = {}
    for c,r in pola:   # krawedzie skierowane, wnetrze po lewej (uklad x=col, y=row)
        for sasiad,a,b in (((c,r-1),(c,r),(c+1,r)),((c+1,r),(c+1,r),(c+1,r+1)),((c,r+1),(c+1,r+1),(c,r+1)),((c-1,r),(c,r+1),(c,r))):
            if sasiad not in pola: kr.setdefault(a,[]).append(b)
    petle = []
    while kr:
        start = next(iter(kr)); a = start; petla = []; kier = None
        while True:
            wyb = kr[a]
            if len(wyb) > 1 and kier: b = next((q for q in wyb if (kier[0]*(q[1]-a[1])-kier[1]*(q[0]-a[0])) > 0), wyb[0])
            else: b = wyb[0]
            wyb.remove(b)
            if not wyb: del kr[a]
            nk = (b[0]-a[0],b[1]-a[1])
            if nk != kier: petla.append(a)
            kier = nk; a = b
            if a == start: break
        k = len(petla)   # pierwszy punkt moze lezec w srodku prostej
        q0,q1,q2 = petla[-1],petla[0],petla[1]
        if (q1[0]-q0[0])*(q2[1]-q1[1])==(q1[1]-q0[1])*(q2[0]-q1[0]): petla.pop(0)
        petle.append(petla)
    wynik = []
    for pt in petle:
        k = len(pt); P2 = []
        for i in range(k):
            a,b,c = pt[i-1],pt[i],pt[(i+1)%k]; sg = lambda v:(v>0)-(v<0)
            d1 = (sg(b[0]-a[0]),sg(b[1]-a[1])); d2 = (sg(c[0]-b[0]),sg(c[1]-b[1])); n1 = (d1[1],-d1[0]); n2 = (d2[1],-d2[0])
            P2.append((b[0]*KAFEL+(n1[0]+n2[0])*odsun, b[1]*KAFEL+(n1[1]+n2[1])*odsun, d1, d2))
        luk = []
        for i,(x,y,d1,d2) in enumerate(P2):
            dl = min(math.dist(P2[i-1][:2],(x,y)),math.dist(P2[(i+1)%k][:2],(x,y)))/2; q = min(promien,dl*.98)
            if q <= .01: luk.append((x,y)); continue
            sx,sy = x-d1[0]*q+d2[0]*q, y-d1[1]*q+d2[1]*q
            for j in range(9):
                t = j/8*math.pi/2; luk.append((sx-d2[0]*q*math.cos(t)+d1[0]*q*math.sin(t), sy-d2[1]*q*math.cos(t)+d1[1]*q*math.sin(t)))
        wynik.append(luk)
    return wynik
def plyta(nazwa, pola, z0, z1, m, odsun=0, promien=1.3, bev=.05):
    if not pola: return
    cu = bpy.data.curves.new(nazwa,'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; bev = min(bev,(z1-z0)/2.2)
    for pt in obrys(pola,odsun-bev,promien):
        s = cu.splines.new('POLY'); s.points.add(len(pt)-1); s.use_cyclic_u = True
        for q,(x,y) in zip(s.points,pt): q.co = (x-.5*KAFEL,-(y-.5*KAFEL),0,1)
    cu.extrude = (z1-z0)/2-bev; cu.bevel_depth = bev; cu.bevel_resolution = 2; cu.materials.append(m)
    o = bpy.data.objects.new(nazwa,cu); C.objects.link(o); o.parent = swiat; o.location = (0,0,(z0+z1)/2); return o
def xy(c, r): return c*KAFEL, -r*KAFEL
def zbuduj_miasto(uklad, okno=None, strefy=(), szyldy=True, brzeg=False):
    W, H = len(uklad[0]), len(uklad)
    cale = {(c,r):uklad[r][c] for r in range(H) for c in range(W)}
    ma = lambda c,r,zn: cale.get((c,r),'') in tuple(zn) and cale.get((c,r),'') != ''
    pola = {k:v for k,v in cale.items() if okno is None or okno(*k)}
    zb = lambda zn: {k for k,v in pola.items() if v in zn}
    W_ = ST['warstwy']; droga = lambda c,r: ma(c,r,'#')
    lad = zb('.T#:1234'); chod = zb('.T:1234'); traw = zb('.T')
    plyta('woda',set(pola),-1.1,-.55,Mk(ST['woda']),-.02,1.0); plyta('ziemia',lad,-1.3,0,Mk(ST['droga']),0,ST['luk_brzegu'])
    if ST.get('kraweznik'): plyta('kraweznik',chod,-.2,W_['chodnik']-.05,Mk(ST['kraweznik']),0,1.5,.06); od=-ST.get('rant_kraw',.34)
    else: od=0
    plyta('chodnik',chod,-.2,W_['chodnik'],Mk(ST['chodnik']),od,1.5-abs(od)); plyta('trawa',traw,-.2,W_['trawa'],Mk(ST['trawa']),od-.12,1.5,W_.get('faza',.05))
    zd = .012; bialy = Mk(ST['pasy']); los = random.Random(3)
    def prosta(c,r): 
        po = droga(c,r) and droga(c,r+1) and not droga(c,r-1) and not droga(c,r+2) and ma(c,r-1,'.T:1234~') ; pi = droga(c,r) and droga(c+1,r) and not droga(c-1,r) and not droga(c+2,r)
        return 'po' if po else 'pi' if pi else ''
    for (c,r) in pola:   # linie srodkowe i przejscia
        t = prosta(c,r)
        for a,(dx,dy) in (('po',(1,0)),('pi',(0,1))):
            if t != a: continue
            x,y = xy(c+(a=='pi')*.5,r+(a=='po')*.5); skrz = [k for k in (-1,1) if not prosta(c+dx*k,r+dy*k)==a and droga(c+dx*k,r+dy*k)]
            if skrz:
                for i in range(-5,5):
                    u = (i+.5)*KAFEL/5.4; q = skrz[0]*KAFEL*.16
                    X0 = (x+q-1.0,x+q+1.0),(y+u-.28,y+u+.28); Y0 = (x+u-.28,x+u+.28),(y-q-1.0,y-q+1.0)
                    box('zebra',*(X0 if a=='po' else Y0),(-.02,zd),bialy,0)
            else:
                for q in (-.25,.25):
                    X0 = (x+q*KAFEL-.75,x+q*KAFEL+.75),(y-.11,y+.11); Y0 = (x-.11,x+.11),(y+q*KAFEL-.75,y+q*KAFEL+.75)
                    box('linia',*(X0 if a=='po' else Y0),(-.02,zd),bialy,0)
    for (c0,r0,kolor,rodz) in strefy:
        x,y = xy(c0+.5,r0+.5); s = KAFEL-.25
        box('strefa',(x-s,x+s),(y-s,y+s),(-.02,zd+.01),M('F7F9FB',.4,.3),0); box('strefa2',(x-s+.4,x+s-.4),(y-s+.4,y+s-.4),(-.02,zd+.02),lak_plaski(kolor),0)
        b = M('F7F9FB',.4,.3); box('p',(x-1.7,x+1.7),(y-1.5,y+1.5),(0,zd+.03),b,0); box('p',(x-1.35,x+1.35),(y-1.15,y+1.15),(0,zd+.04),lak_plaski(kolor),0); box('p',(x-.3,x+.3),(y-1.5,y+1.5),(0,zd+.05),b,0)
    przejscie = lambda c,r,t: any(droga(c+d*(t=='po'),r+d*(t=='pi')) and prosta(c+d*(t=='po'),r+d*(t=='pi'))!=t for d in (-1,0,1))
    if ST.get('lacza'):   # szwy i zatrzaski miedzy wypraskami
        for (c,r) in pola:
            t = prosta(c,r); x,y = xy(c,r)
            if t and przejscie(c,r,t): continue
            if t == 'po' and c%3 == 0: box('szew',(x-.05,x+.05),(y-KAFEL*1.5,y+KAFEL*.5),(-.02,zd+.004),M(K['szew'],.6),0); [walec(x+s*.7,y-KAFEL*.5+q*KAFEL*.86,-.05,.3,.09,Mk(ST['droga']),.03) for q in (-1,1) for s in (-1,1)]
            if t == 'pi' and r%3 == 0: box('szew',(x-KAFEL*.5,x+KAFEL*1.5),(y-.05,y+.05),(-.02,zd+.004),M(K['szew'],.6),0); [walec(x+KAFEL*.5+q*KAFEL*.86,y+s*.7,-.05,.3,.09,Mk(ST['droga']),.03) for q in (-1,1) for s in (-1,1)]
    postaw(scal('oznakowanie'),0,0)
    if W_.get('nity'):
        nit = proto('nit',lambda: kula((0,0,0),.16,M('D5D9DD',.2,0,1),.6,12))
        for (c,r) in chod:
            if cale[(c,r)]==':' and c%3==0 and r%3==0: postaw(nit,*[q+1.9 for q in xy(c,r)],W_['chodnik'])
    for (c,r),z in pola.items():
        x,y = xy(c,r); h = (c*7+r*13+c*r)%17; zg = W_['chodnik']
        if z in '1234':
            sz = ['Piekarnia','Warsztat','Kwiaciarnia','Pizzeria'][h%4] if szyldy and h%5==0 and z in '23' else ''
            postaw(proto('budynek',budynek,int(z),h%15,sz),x,y,zg)
        elif z == 'T': postaw(proto('drzewo',drzewo,h%6),x+los.uniform(-.5,.5),y+los.uniform(-.5,.5),W_['trawa'],los.uniform(0,.6),los.uniform(.88,1.05))
        elif z == ':':
            for dx,dy,kat in ((0,1,-math.pi/2),(0,-1,math.pi/2),(1,0,0),(-1,0,math.pi)):
                if droga(c+dx,r+dy):
                    px,py = x+dx*2.0,y-dy*2.0
                    if (c*dy*dy+r*dx*dx)%5 == 2: postaw(proto('latarnia',latarnia),px,py,zg,kat)
                    elif h%9 == 1: postaw(proto('hydrant',hydrant),px,py,zg)
                    elif h%9 == 4: postaw(proto('kosz',kosz),px,py,zg)
                    elif h%9 == 6: postaw(proto('skrzynka',skrzynka),px,py,zg)
                    break
            else:
                if WAR and h%8 in (3,5): postaw(proto('donica',donica),x,y,zg)
                elif WAR and (c*5+r*11)%23 == 4: postaw(proto('stragan',stragan),x,y,zg,-math.pi/2*(h%2))
                if h%8 == 0: postaw(proto('lawka',lawka),x,y,zg,-math.pi/2*(h%2))
        if z in '#:':
            for dx,dy,kat in ((0,1,0),(0,-1,0),(1,0,math.pi/2),(-1,0,math.pi/2)):
                if ma(c+dx,r+dy,'~') : postaw(proto('barierka',barierka,round(KAFEL-.1,2)),x+dx*KAFEL*.45,y-dy*KAFEL*.45,zg if z==':' else 0,kat)
def lak_plaski(h): return M(h,.4,.3) if X!='A' else M(h,.8)

# ---------------------------------------------------------------- swiatlo, kamera, render
def scena_swiatla():
    def slonce(frm,e,kat,kol=(1,1,1)):
        l = bpy.data.lights.new('s','SUN'); l.energy = e; l.angle = math.radians(kat); l.color = kol; o = bpy.data.objects.new('s',l); C.objects.link(o); o.rotation_euler = Vector(frm).to_track_quat('Z','Y').to_euler()
    sw = ST['swiatlo']; slonce(sw['klucz'],sw['moc'],sw['kat']); slonce((.9,-.8,.6),sw['wyp'],40,(.9,.95,1))
    w = bpy.data.worlds.new('w'); S.world = w
    if w.node_tree is None: w.use_nodes = True
    N,L = w.node_tree.nodes, w.node_tree.links; bg = next(n for n in N if n.type=='BACKGROUND')
    g = N.new('ShaderNodeTexCoord'); ost = None
    for kier,a,b in ((sw['softbox'],.9,.93),((.75,-.35,.6),.95,.97)):   # softboksy odbijane w lakierze
        d = N.new('ShaderNodeVectorMath'); d.operation='DOT_PRODUCT'; d.inputs[1].default_value = Vector(kier).normalized(); L.new(g.outputs['Generated'],d.inputs[0])
        s = N.new('ShaderNodeMapRange'); s.inputs[1].default_value=a; s.inputs[2].default_value=b; L.new(d.outputs['Value'],s.inputs[0])
        if ost: m = N.new('ShaderNodeMath'); m.operation='MAXIMUM'; L.new(ost,m.inputs[0]); L.new(s.outputs[0],m.inputs[1]); ost = m.outputs[0]
        else: ost = s.outputs[0]
    mx = N.new('ShaderNodeMix'); mx.data_type='RGBA'; L.new(ost,mx.inputs[0]); t = sw['otoczenie']; sep = N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Generated'],sep.inputs[0]); hr = N.new('ShaderNodeMapRange'); hr.inputs[1].default_value=-.05; hr.inputs[2].default_value=.75; hr.inputs[3].default_value=t*.28; hr.inputs[4].default_value=t*1.5; L.new(sep.outputs[2],hr.inputs[0]); L.new(hr.outputs[0],mx.inputs[6]); mx.inputs[7].default_value = (sw['jasnosc'],)*3+(1,); L.new(mx.outputs[2],bg.inputs[0])
def kamera_gry(px, py, szer, wys_m=0):
    """Srodek kadru w pikselach swiata gry -> metry; szer w metrach."""
    cam = bpy.data.objects.new('K',bpy.data.cameras.new('K')); C.objects.link(cam); S.camera = cam; e = math.radians(30)
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = szer; cam.data.clip_end = 2000; T = Vector((px,py,wys_m)); cam.location = T+400*Vector((0,-math.cos(e),math.sin(e))); cam.rotation_euler = (math.pi/2-e,0,0)
def kamera_foto(skad, dokad, mm, przyslona):
    cam = bpy.data.objects.new('K',bpy.data.cameras.new('K')); C.objects.link(cam); S.camera = cam; d = cam.data; d.lens = mm; d.clip_end = 2000
    cam.location = skad; v = Vector(dokad)-Vector(skad); cam.rotation_euler = v.to_track_quat('-Z','Y').to_euler()
    d.dof.use_dof = True; d.dof.focus_distance = v.length; d.dof.aperture_fstop = przyslona
def tlo(kolor, z=0, wymiar=600): 
    o = box('TLO',(-wymiar,wymiar),(-wymiar,wymiar),(z-.1,z),M(kolor,.55),0); o.parent = None
def renderuj(w, h):
    if not hasattr(bpy.types,'CYCLES'): import addon_utils; addon_utils.enable('cycles')
    S.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.refresh_devices()
    for d in pr.devices: d.use = d.type == 'METAL'
    S.cycles.device = 'GPU'; S.cycles.samples = opt.probki; S.cycles.max_bounces = 5; S.cycles.use_denoising = True; S.cycles.denoiser = 'OPENIMAGEDENOISE'; S.cycles.denoising_use_gpu = True
    S.cycles.sample_clamp_indirect = 4; S.render.threads_mode = 'FIXED'; S.render.threads = 2
    S.render.resolution_x = int(w*opt.skala); S.render.resolution_y = int(h*opt.skala); S.view_settings.view_transform = 'Standard'; S.view_settings.exposure = ST['swiatlo']['ekspozycja']; S.render.image_settings.file_format = 'PNG'
    os.makedirs(opt.out,exist_ok=True); S.render.filepath = os.path.abspath(f'{opt.out}/{opt.styl}_{opt.plansza}.png'); bpy.ops.render.render(write_still=True)

swiat.rotation_euler = (0,0,-math.pi/4)
MAKIETA = ["T..:##:.T.",".T.:##:.~~","...:##:.~~",":::::::::::"[:0] or "::::##::::","##########","##########","::::##::::",".21:##:.T.","T.3:##:4.T",".T.:##:..T"]
MAKIETA[3] = ":::"+":##:"+":::"
DACH = {'van':(-.6,2.42),'pickup':(-.06,2.1),'sport':(-.27,1.37)}
def znak_gracza(n, x, y, kat, s, rodzic=None):
    if n not in DACH or not WAR: return
    dx,dz = DACH[n]
    if WAR == 'B2': postaw(proto('kluczyk',kluczyk),x+(dx-.0)*math.cos(kat)*s,y+dx*math.sin(kat)*s,dz*s,kat+math.pi/2,s*1.05,rodzic)
    else: postaw(proto('numer',numer),x+dx*math.cos(kat)*s,y+dx*math.sin(kat)*s,dz*s+.01,kat-math.pi/2,s*(1 if n=='van' else .72),rodzic)
def numer(): walec(0,0,0,.72,.03,lit(NAVY),0,36); walec(0,0,0,.62,.05,lit('F6F4EE'),0,36); k = lit('C8372D'); box('j',(-.02,.2),(-.42,.42),(.04,.075),k,0); box('j',(-.2,.38),(-.42,-.26),(.04,.075),k,0); prof('j',[(-.26,.04),(-.26,.075),(.0,.075),(.0,.04)],.14,.34,k,0)
def ruch(lista, gracz='pickup'):
    for n,c,r,kat in lista:
        x,y = xy(c,r); postaw(auto(n),x,y,.02,kat,1.12)
        if n == gracz: znak_gracza(n,x,y,kat,1.12)
P = math.pi/2
def daleko(): gra(1/.75)   # najdalsze ustawienie kamery w grze
def gra(dal=1):
    mapa = json.load(open(os.path.join(REPO,'public/assets/world/maps/zielona-dolina.json')))
    c0,r0 = 22.5,17
    zbuduj_miasto(mapa['layout'],lambda c,r: abs((c-r)-(c0-r0))<=14.5*dal and -16*dal<=(c+r)-(c0+r0)<=19*dal,[(20,16,K['magazyn'],'')])
    ruch([('pickup',22.75,17.05,0),('hatchback',23.4,15.95,2*P),('courier',26.3,16.0,2*P),('estate',29.6,17.0,0),('truck',14.0,16.95-5,-P),('suv',17.6,16,2*P),('sedan',18.05,12.4,P),('sport',24.6,17,0),('van',16.9,13.5,-P),('excavator',12.4,17,0),('tipper',32.4,16,2*P)])
    s = 128/(256*.4/6)/2; kamera_gry((c0-r0)*s,-(c0+r0)*s,1536*dal/(256*.4/6)); renderuj(*((2400,1350) if dal==1 else (1536,864)))
def makieta():
    n = len(MAKIETA); w = len(MAKIETA[0]); zbuduj_miasto(MAKIETA,strefy=[(4,8,K['adres_strefa'],'')] if n>9 else (),szyldy=True)
    wsz = {(c,r) for c in range(w) for r in range(n)}; podstawa(wsz)
    ruch([('van',4,3.2,-P),('sport',7.4,5,0),('sedan',1.2,4,2*P),('hatchback',5,1.0,P)],'van')
    x,y = xy(4.5,8.5); postaw(proto('pinezka',pinezka),x,y,0); postaw(proto('stop',znak_stop,'stop'),*xy(3.1,6.1),.2,0); postaw(proto('syg',sygnalizator),*xy(5.95,3.1),.2,0); postaw(proto('kaczka',kaczka),*xy(8.6,1.6),-.5,.4)
    s = KAFEL*math.sqrt(.5); tlo(K['tlo'],-3.2); kamera_gry((w-1-(n-1))/2*s,-((w-1)+(n-1))/2*s,16*KAFEL*1.02,-.2); renderuj(2400,1350)
def podstawa(wsz):
    m = M(K['obszycie'],.9,relief=('prazki_y',1.6,1,.3)) if X=='A' else Mk({'kolor':K['obszycie'],**(ST['lakier'] if X=='B' else ST['odlew'])})
    zew, gora, prom, faza = {'A':(.75,-.02,1.2,.35),'B':(.95,.35,1.6,.12),'C':(1.0,-.02,2.2,.3)}[X]
    plyta('spod',wsz,-3.2,-1.35,M('2B2F38',.9) if X=='A' else m,.35 if X=='A' else zew,prom,.12)
    cu = bpy.data.curves.new('rant','CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'   # pierscien wokol planszy, woda zostaje odkryta
    for pt in (obrys(wsz,zew-faza,prom)[0],obrys(wsz,faza+(.1 if X=='B' else -.08),1.0)[0]):
        s = cu.splines.new('POLY'); s.points.add(len(pt)-1); s.use_cyclic_u = True
        for q,(x,y) in zip(s.points,pt): q.co = (x-.5*KAFEL,-(y-.5*KAFEL),0,1)
    cu.extrude = (gora+1.8)/2-faza; cu.bevel_depth = faza; cu.bevel_resolution = 3; cu.materials.append(m)
    r = bpy.data.objects.new('rant',cu); C.objects.link(r); r.parent = swiat; r.location = (0,0,(gora-1.8)/2)
def rzedy(rzad, odst_y, skala_w, z=0, tlo_k=None):
    """Ustawia siatki w rzedach rownolegle do dolu kadru."""
    for j,lista in enumerate(rzad):
        szer = sum(q[1] for q in lista); x = -szer/2
        for me,w,kat in lista: postaw(me,x+w/2,-(odst_y[j] if isinstance(odst_y,list) else j*odst_y),0,kat,1,ekran); x += w
ekran = bpy.data.objects.new('EKRAN',None); C.objects.link(ekran)
def pojazdy():
    k = -math.radians(38); r = [[('van',6),('pickup',6),('sport',6)],[('hatchback',4.6),('sedan',5.2),('estate',5.2),('suv',5.2),('offroader',4.8)],[('courier',6.6),('truck',7.8),('tipper',7.8)],[('excavator',7.5),('loader',7.5)]]
    r = [[('van',5.3),('pickup',5.3),('sport',5.3),('offroader',5.3)],[('hatchback',5.0),('sedan',5.3),('estate',5.3),('suv',5.3)],[('courier',5.8),('truck',7.2),('tipper',7.2)],]
    rzedy([[(auto(n),w,k) for n,w in q] for q in r],[0,8,17.6],1); 
    if WAR: [znak_gracza(n,x,0,k,1,ekran) for n,x in (('van',-7.95),('pickup',-2.65),('sport',2.65))]
    for n,x,y in (('excavator',14.6,-2.4),('loader',14.6,-14.0)): postaw(auto(n),x,y,0,k,1,ekran)
    tlo(K['tlo_aut']); kamera_gry(3.6,-8.9,34.5,.9); renderuj(2400,1350)
def budynki():
    k = -math.pi/4
    zest = [[(1,0,''),(2,1,'Piekarnia'),(3,2,''),(4,3,''),(4,4,'')],[(1,3,''),(2,2,'Kwiaciarnia'),(2,4,''),(3,1,'Warsztat'),(1,6,'')]]
    rzedy([[(proto('budynek',budynek,*b),7.6,k) for b in q] for q in zest],15.5,1); tlo(K['tlo_domow']); kamera_gry(0,-7.6,43,3.4); renderuj(2400,1350)
def rekwizyty():
    k = -math.pi/5
    g = [(proto('drzewo',drzewo,i),4.2,.3) for i in range(6)]
    d = [(proto('latarnia',latarnia),2.4,k),(proto('syg',sygnalizator),2.0,k),(proto('stop',znak_stop,'stop'),2.0,-.35),(proto('zak',znak_stop,'zakaz'),2.0,-.35),(proto('par',znak_stop,'parking'),2.0,-.35),(proto('przystanek',przystanek),4.4,k),(proto('skrzynka',skrzynka),2.0,k),(proto('pin',pinezka),2.6,0)]
    f = [(proto('lawka',lawka),3.2,k),(proto('hydrant',hydrant),1.8,k),(proto('kosz',kosz),1.8,0),(proto('pacholek',pacholek),1.6,k),(proto('paczka',paczka,1.5),2.4,k),(proto('paczka',paczka,1.0),1.8,-k*.6),(proto('barierka',barierka,4.0),4.6,-.3),(proto('kaczka',kaczka),2.8,-.6)]
    if WAR: f = f[:6]+[(proto('donica',donica),2.6,0),(proto('stragan',stragan),4.6,-.4),(proto('barierka',barierka,4.0),4.6,-.3)]
    rzedy([g,d,f],7.2,1); tlo(K['tlo_rekw']); kamera_gry(0,-6.4,27.5,1.6); renderuj(2400,1350)
def okladka():
    mapa = json.load(open(os.path.join(REPO,'public/assets/world/maps/zielona-dolina.json')))['layout']
    zbuduj_miasto(mapa,lambda c,r: 10<=c<=33 and 3<=r<=20); ruch([('van',20.2,17.0,0),('hatchback',16.9,15.98,2*P),('sport',15.7,17,0),('truck',11.9,15.95,2*P),('sedan',19.0,12.5,P),('courier',18,8.5,-P)],'van')
    m = swiat.matrix_world; bpy.context.view_layer.update(); m = swiat.matrix_world
    x,y = xy(20.2,17.0); cel = m@Vector((x-.6,y+.4,1.5)); skad = m@Vector((x+15.5,y-7.0,6.2)); tlo(K['tlo'],-3.2)
    for o in list(swiat.children):   # latarnie, ktore zaslanialyby glowne auto
        if o.name.startswith('latarnia') and (m@o.location-skad).length < 17: bpy.data.objects.remove(o)
    kamera_foto(skad,cel,52,.11); renderuj(1920,1350)
scena_swiatla(); t0 = time.time(); globals()[opt.plansza](); print('GOTOWE',opt.styl,opt.plansza,round(time.time()-t0),'s')
