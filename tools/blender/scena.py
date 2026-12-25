"""Wspolna scena sprite'ow aut: materialy, bryly, kamera, swiatlo i render w N kierunkach.
Modele aut (pickup_sprites.py, sport_sprites.py, van_sprites.py, ruch_uliczny.py) buduja nadwozie i wolaja renderuj(nazwa).
Opcje:  [--dirs 128] [--size 512] [--samples 48] [--gpu] [--only 0,2,5] [--obciazenie .4] [--out frames/nazwa]
Wymaga:  pip install bpy   (albo: blender -b -P pickup_sprites.py -- --dirs 128 --gpu)
Kierunek 00 = przod w prawo ekranu, kolejne przeciwnie do ruchu wskazowek zegara."""
import bpy, bmesh, math, sys, os, argparse, time
from mathutils import Vector
av = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else sys.argv[1:]
p = argparse.ArgumentParser()
p.add_argument('--dirs', type=int, default=128); p.add_argument('--size', type=int, default=512)
p.add_argument('--samples', type=int, default=48); p.add_argument('--only', default='')
p.add_argument('--out', default=''); p.add_argument('--elev', type=float, default=30)
p.add_argument('--ortho', type=float, default=6.0, help='szerokosc kadru w metrach'); p.add_argument('--auto', default='')
p.add_argument('--obciazenie', type=float, default=1, help='czesc czasu, w ktorej render zajmuje komputer; .4 zostawia miejsce na inna prace')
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
def crate(x,y,z,s):
    box('skrzynia',(x+.03,x+s-.03),(y+.03,y+s-.03),(z,z+s-.02),WOOD,0)
    for i in (0,1):
        for j in (0,1):
            box('rog',(x+i*(s-.09),x+i*(s-.09)+.09),(y+j*(s-.09),y+j*(s-.09)+.09),(z,z+s),WOOD2,0)
    for q in (0,s-.09):
        for i in (0,1):
            e=i*(s-.09)
            box('l',(x+.09,x+s-.09),(y+e,y+e+.09),(z+q,z+q+.09),WOOD2,0); box('l',(x+e,x+e+.09),(y+.09,y+s-.09),(z+q,z+q+.09),WOOD2,0)

def renderuj(nazwa):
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
    out=os.path.abspath(a.out or os.path.join('frames',nazwa)); os.makedirs(out,exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.path.dirname(out),nazwa+'.blend'))
    parts=[o for o in root.children]
    if a.obciazenie < 1: S.render.threads_mode='FIXED'; S.render.threads=2
    for i in ([int(x) for x in a.only.split(',')] if a.only else range(a.dirs)):
        root.rotation_euler=(0,0,2*math.pi*i/a.dirs)
        for kind in ('auto','cien'):
            ground.hide_render = kind=='auto'
            for o in parts: o.visible_camera = kind=='auto'
            S.render.filepath=f'{out}/{kind}_{i:03d}.png'; start=time.time(); bpy.ops.render.render(write_still=True)
            if a.obciazenie < 1: time.sleep((time.time()-start)*(1/a.obciazenie-1))
