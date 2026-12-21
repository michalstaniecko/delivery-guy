"""Model pickupa + render sprite'ow w N kierunkach.
Uzycie:  python pickup_sprites.py [--dirs 128] [--size 512] [--samples 48] [--gpu] [--only 0,2,5] [--out frames]
Wymaga:  pip install bpy   (albo: blender -b -P pickup_sprites.py -- --dirs 128 --gpu)
Kierunek 00 = przod w prawo ekranu, kolejne przeciwnie do ruchu wskazowek zegara."""
import bpy, bmesh, math, sys, os, argparse
from mathutils import Vector
av = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else sys.argv[1:]
p = argparse.ArgumentParser()
p.add_argument('--dirs', type=int, default=128); p.add_argument('--size', type=int, default=512)
p.add_argument('--samples', type=int, default=48); p.add_argument('--only', default='')
p.add_argument('--out', default='frames'); p.add_argument('--elev', type=float, default=30)
p.add_argument('--ortho', type=float, default=6.0)
p.add_argument('--gpu', action='store_true', help='render na GPU (Metal/OptiX/CUDA/HIP/oneAPI)')
a = p.parse_args(av)

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; C = S.collection
root = bpy.data.objects.new('ROOT', None); C.objects.link(root)

def mat(n, hexc, rough=.55, metal=0, emit=0):
    c = [((int(hexc[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4)] + [1]
    m = bpy.data.materials.new(n)
    if m.node_tree is None: m.use_nodes = True
    b = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = c; b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = c; b.inputs['Emission Strength'].default_value = emit
    m.diffuse_color = c; return m
PAINT=mat('lakier','E8702A',.4); CREAM=mat('krem','F1E4C8',.5); DARK=mat('ciemny','34383F',.7)
GLASS=mat('szyba','24435A',.12); RUB=mat('guma','24262B',.85); RIM=mat('felga','D9D6CC',.4,.2)
LAMP=mat('reflektor','FFF1B8',.3,0,1.3); TAIL=mat('tylne','E0282E',.3,0,.7)
WOOD=mat('drewno','B9804A',.8); WOOD2=mat('drewno2','8A5930',.8); BLUE=mat('beczka','2F86A6',.45); BED=mat('paka','4A4640',.8)

def finish(o, m, bev=.03, seg=2):
    if o.name not in C.objects: C.objects.link(o)
    o.parent = root
    if not o.data.materials: o.data.materials.append(m)
    if bev:
        b = o.modifiers.new('bevel','BEVEL'); b.width=bev; b.segments=seg; b.limit_method='ANGLE'; b.angle_limit=math.radians(35)
    return o
def mesh(n, v, f):
    me = bpy.data.meshes.new(n); me.from_pydata(v,[],f)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    return bpy.data.objects.new(n, me)
def box(n, x, y, z, m, bev=.03):
    v=[(i,j,k) for i in x for j in y for k in z]
    return finish(mesh(n,v,[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]),m,bev)
def prof(n, pts, y0, y1, m, bev=.05):
    k=len(pts); v=[(x,y0,z) for x,z in pts]+[(x,y1,z) for x,z in pts]
    return finish(mesh(n,v,[tuple(range(k)),tuple(range(k,2*k))]+[(i,(i+1)%k,(i+1)%k+k,i+k) for i in range(k)]),m,bev)
def cyl(n, c, r, d, m, axis='Y', seg=32, bev=.03):
    me=bpy.data.meshes.new(n); bm=bmesh.new()
    bmesh.ops.create_cone(bm,cap_ends=True,segments=seg,radius1=r,radius2=r,depth=d)
    for f in bm.faces: f.smooth = len(f.verts)==4
    bm.to_mesh(me); bm.free(); o=bpy.data.objects.new(n,me); o.location=c
    o.rotation_euler={'Y':(math.pi/2,0,0),'X':(0,math.pi/2,0),'Z':(0,0,0)}[axis]
    return finish(o,m,bev)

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
def crate(x,y,z,s):
    box('skrzynia',(x+.03,x+s-.03),(y+.03,y+s-.03),(z,z+s-.02),WOOD,0)
    for i in (0,1):
        for j in (0,1):
            box('rog',(x+i*(s-.09),x+i*(s-.09)+.09),(y+j*(s-.09),y+j*(s-.09)+.09),(z,z+s),WOOD2,0)
    for q in (0,s-.09):
        for i in (0,1):
            e=i*(s-.09)
            box('l',(x+.09,x+s-.09),(y+e,y+e+.09),(z+q,z+q+.09),WOOD2,0); box('l',(x+e,x+e+.09),(y+.09,y+s-.09),(z+q,z+q+.09),WOOD2,0)
crate(-1.42,.08,.84,.66); crate(-1.95,.25,.84,.46)
cyl('beczka',(-1.08,-.42,1.21),.29,.74,BLUE,'Z',28,.03)
for z in (1.0,1.38): cyl('obrecz',(-1.08,-.42,z),.305,.045,BLUE,'Z',28,.01)
cyl('zapas',(-1.68,-.38,1.0),.4,.24,RUB,'Z',32,.05); cyl('zapas_f',(-1.68,-.38,1.11),.22,.05,RIM,'Z',24,.01)

# --- stala kamera i swiatlo (obraca sie tylko ROOT)
cam=bpy.data.objects.new('Kamera',bpy.data.cameras.new('Kamera')); C.objects.link(cam); S.camera=cam
cam.data.type='ORTHO'; cam.data.ortho_scale=a.ortho; e=math.radians(a.elev); T=Vector((0,0,.8))
cam.location=T+20*Vector((0,-math.cos(e),math.sin(e))); cam.rotation_euler=(math.pi/2-e,0,0)
def sun(n,frm,st,ang,col):
    l=bpy.data.lights.new(n,'SUN'); l.energy=st; l.angle=math.radians(ang); l.color=col
    o=bpy.data.objects.new(n,l); C.objects.link(o); o.rotation_euler=Vector(frm).to_track_quat('Z','Y').to_euler()
sun('klucz',(-.5,-.42,1.4),2.7,6,(1,.95,.86)); sun('wypelnienie',(.9,-.8,.5),.9,40,(.75,.86,1))
w=bpy.data.worlds.new('w'); S.world=w
if w.node_tree is None: w.use_nodes=True
bg=next(n for n in w.node_tree.nodes if n.type=='BACKGROUND'); bg.inputs[0].default_value=(.72,.82,1,1); bg.inputs[1].default_value=.5
ground=box('PODLOZE',(-8,8),(-8,8),(-.02,0),DARK,0); ground.parent=None; ground.is_shadow_catcher=True

if not hasattr(bpy.types,'CYCLES'):
    import addon_utils; addon_utils.enable('cycles')
S.render.engine='CYCLES'; S.cycles.device='CPU'; 
if a.gpu:
    pr=bpy.context.preferences.addons['cycles'].preferences; found=[]
    for t in ('METAL','OPTIX','CUDA','HIP','ONEAPI'):
        try: pr.compute_device_type=t
        except TypeError: continue
        pr.refresh_devices()
        found=[d for d in pr.devices if d.type==t]
        if found: break
    if found:
        for d in pr.devices: d.use = d.type==t
        S.cycles.device='GPU'; print('RENDER NA GPU:',t,[d.name for d in found])
    else: print('BRAK GPU - renderuje na CPU')
S.cycles.samples=a.samples; S.cycles.max_bounces=4
try: S.cycles.use_denoising=True; S.cycles.denoiser='OPENIMAGEDENOISE'; S.cycles.denoising_use_gpu=a.gpu
except Exception as x: print('bez odszumiania',x)
S.render.film_transparent=True; S.render.resolution_x=S.render.resolution_y=a.size; S.render.use_persistent_data=True
S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'; S.view_settings.view_transform='Standard'
os.makedirs(a.out,exist_ok=True); out=os.path.abspath(a.out)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.path.dirname(out),'pickup.blend'))
parts=[o for o in root.children]
for i in ([int(x) for x in a.only.split(',')] if a.only else range(a.dirs)):
    root.rotation_euler=(0,0,2*math.pi*i/a.dirs)
    for kind in ('auto','cien'):
        ground.hide_render = kind=='auto'
        for o in parts: o.visible_camera = kind=='auto'
        S.render.filepath=f'{out}/{kind}_{i:03d}.png'; bpy.ops.render.render(write_still=True)
