"""Materialy, bryly, swiatlo i render wspolne dla podloza, swiata i aut. Kolory i liczby sa w styl.py."""
import sys, os, math, argparse, json, time
TU = os.path.dirname(os.path.abspath(__file__)); BLENDER = os.path.dirname(TU)
argumenty = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
p = argparse.ArgumentParser()
p.add_argument('co', nargs='*'); p.add_argument('--out', default=os.path.join(BLENDER, 'frames', 'blacha'))
p.add_argument('--probki', type=int, default=64)
p.add_argument('--kierunkow', type=int, default=128, help='auta: mniej kierunkow do szybkiego podgladu, wielokrotnosc 16')
p.add_argument('--tylko-cienie', action='store_true', help='zostawia gotowe obrazki modeli, renderuje same cienie')
p.add_argument('--tylko-wysokosci', action='store_true', help='auta: tylko obrazki wysokosci, z ktorych gra liczy wgniecenia')
opcje = p.parse_args(argumenty)
sys.path[:0] = [TU, BLENDER]
sys.argv = ['blacha', '--', '--auto', 'sedan']   # scena.py i ruch_uliczny.py czytaja wlasne opcje
import scena
from scena import bpy, bmesh, Vector, prof, cyl, mesh, finish, root, C, S
from mathutils import Matrix
import styl

PIKSELE_NA_METR = 256*.4/6                      # skala swiata gry, ta sama co sprite'ow aut
KAFEL = 128*math.sqrt(.5)/PIKSELE_NA_METR       # bok kafelka w metrach
ELEWACJA = math.radians(30)

def box(n, x, y, z, m, bev=.03, seg=2):
    o = scena.box(n, x, y, z, m, bev)
    for q in o.modifiers: q.segments = seg
    return o
def walec(x, y, z, r, h, m, bev=.03, seg=28): return cyl('walec', (x, y, z+h/2), r, h, m, 'Z', seg, bev)
def bryla(nazwa, buduj, polozenie, m, bev=0, seg=2):
    me = bpy.data.meshes.new(nazwa); bm = bmesh.new(); buduj(bm); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(nazwa, me); o.location = polozenie; return finish(o, m, bev, seg)
def kula(c, r, m, sz=1, seg=24):
    def buduj(bm):
        bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg//2, radius=r); bmesh.ops.scale(bm, vec=(1, 1, sz), verts=bm.verts)
    return bryla('kula', buduj, c, m)
def stozek(c, r1, r2, h, m, seg=32, bev=.06):
    return bryla('stozek', lambda bm: bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r1, radius2=r2, depth=h), (c[0], c[1], c[2]+h/2), m, bev, 3)

# ---------------------------------------------------------------- materialy
def liniowy(h): return [((int(h[i:i+2], 16)/255+.055)/1.055)**2.4 for i in (0, 2, 4)] + [1]
_materialy = {}
def M(kolor, r=.4, coat=0, metal=0, wzor=None, kolor2=None, relief=None, zuzycie=None, ziarno=None):
    """wzor: (rodzaj, skala, prog, miekkosc) miesza z kolor2; relief: (rodzaj, skala, sila, glebokosc) tloczy blache.
    Rodzaje: cegla, szum (na metr) oraz plyty, kropki, fale (powtorzenia na kafelek).
    zuzycie: slowniki ZUZYCIE_* ze styl.py; ziarno: uklad plam, bez niego kazdy obiekt ma inny."""
    klucz = repr((kolor, r, coat, metal, wzor, kolor2, relief, zuzycie, ziarno))
    if klucz in _materialy: return _materialy[klucz]
    m = bpy.data.materials.new('m%d' % len(_materialy)); _materialy[klucz] = m
    if m.node_tree is None: m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    I = next(x for x in N if x.type == 'BSDF_PRINCIPLED').inputs
    for nazwa, w in (('Base Color', liniowy(kolor)), ('Roughness', r), ('Metallic', metal), ('Coat Weight', coat), ('Coat Roughness', .04)): I[nazwa].default_value = w
    def wezel(typ, wejscia={}, **pola):
        o = N.new(typ)
        for k, v in pola.items(): setattr(o, k, v)
        for k, v in wejscia.items():
            if hasattr(v, 'links'): L.new(v, o.inputs[k])
            else: o.inputs[k].default_value = v
        return o
    def licz(dzialanie, a, b=0): return wezel('ShaderNodeMath', {0: a, 1: b}, operation=dzialanie).outputs[0]
    def wzorzec(rodzaj, skala):
        """Wyjscie 0..1."""
        xyz = wezel('ShaderNodeTexCoord').outputs['Object']
        if rodzaj == 'kropki':
            obrot = wezel('ShaderNodeMapping', {'Vector': xyz, 'Rotation': (0, 0, math.pi/4)}).outputs[0]
            return wezel('ShaderNodeTexVoronoi', {'Vector': obrot, 'Scale': skala*math.sqrt(2)/KAFEL, 'Randomness': 0}, voronoi_dimensions='2D').outputs['Distance']
        if rodzaj == 'plyty':
            t = wezel('ShaderNodeTexBrick', {'Vector': xyz, 'Scale': skala/KAFEL, 'Mortar Size': .035, 'Mortar Smooth': .2, 'Color1': (0, 0, 0, 1), 'Color2': (0, 0, 0, 1), 'Mortar': (1, 1, 1, 1), 'Brick Width': .5, 'Row Height': .5})
            t.offset = 0; return t.outputs['Fac']
        if rodzaj == 'szum': return wezel('ShaderNodeTexNoise', {'Vector': xyz, 'Scale': skala, 'Detail': 3}).outputs[0]
        s = wezel('ShaderNodeSeparateXYZ', {0: xyz}).outputs
        if rodzaj == 'cegla':
            sciana = wezel('ShaderNodeCombineXYZ', {0: licz('ADD', s[0], s[1]), 1: s[2]}).outputs[0]
            return wezel('ShaderNodeTexBrick', {'Vector': sciana, 'Scale': skala, 'Mortar Size': .05, 'Mortar Smooth': .2, 'Color1': (0, 0, 0, 1), 'Color2': (0, 0, 0, 1), 'Mortar': (1, 1, 1, 1)}).outputs['Fac']
        # fale: suma sinusow o okresie kafelka, bo wbudowana fala ze znieksztalceniem nie laczy sie na brzegach
        u, v = (licz('MULTIPLY', s[i], 2*math.pi*skala/KAFEL) for i in (0, 1))
        def sinus(a, b, faza): return licz('SINE', licz('ADD', licz('ADD', licz('MULTIPLY', u, a), licz('MULTIPLY', v, b)), faza))
        zgiecie = licz('MULTIPLY', licz('ADD', sinus(1, -1, 0), sinus(0, 2, 1.3)), .8)
        fala = licz('ADD', sinus(1, 4, zgiecie), licz('MULTIPLY', sinus(1, 4, 2), .2))
        return licz('ADD', licz('MULTIPLY', fala, .35), .5)
    if wzor:
        rodzaj, skala, prog, miekkosc = wzor
        maska = wezel('ShaderNodeMapRange', {0: wzorzec(rodzaj, skala), 1: prog-miekkosc, 2: prog+miekkosc}, interpolation_type='SMOOTHSTEP').outputs[0]
        L.new(wezel('ShaderNodeMix', {0: maska, 6: liniowy(kolor), 7: liniowy(kolor2)}, data_type='RGBA').outputs[2], I['Base Color'])
    if relief:
        rodzaj, skala, sila, glebokosc = relief
        L.new(wezel('ShaderNodeBump', {'Height': wzorzec(rodzaj, skala), 'Strength': sila, 'Distance': glebokosc}).outputs[0], I['Normal'])
    if not zuzycie: return m
    def razy(*x):
        w = x[0]
        for y in x[1:]: w = licz('MULTIPLY', w, y)
        return w
    def prog(v, a, b): return wezel('ShaderNodeMapRange', {0: v, 1: a, 2: b}, interpolation_type='SMOOTHSTEP').outputs[0]
    def mieszaj(ile, a, b, typ='RGBA'):
        i = (6, 7, 2) if typ == 'RGBA' else (2, 3, 0); return wezel('ShaderNodeMix', {0: ile, i[0]: a, i[1]: b}, data_type=typ).outputs[i[2]]
    def obecny(nazwa): return I[nazwa].links[0].from_socket if I[nazwa].links else (list(I[nazwa].default_value) if nazwa == 'Base Color' else I[nazwa].default_value)
    xyz = wezel('ShaderNodeTexCoord').outputs['Object']; z = wezel('ShaderNodeSeparateXYZ', {0: xyz}).outputs[2]
    w = ziarno if ziarno is not None else licz('MULTIPLY', wezel('ShaderNodeObjectInfo').outputs['Random'], 90)
    def plamy(skala, rozciagnij=(1, 1, 1), detal=3):
        v = wezel('ShaderNodeMapping', {'Vector': xyz, 'Scale': rozciagnij}).outputs[0]
        return wezel('ShaderNodeTexNoise', {'Vector': v, 'W': w, 'Scale': skala, 'Detail': detal, 'Roughness': .6}, noise_dimensions='4D').outputs[0]
    duze, male = plamy(1.1), plamy(3.3, detal=4); geo = wezel('ShaderNodeNewGeometry').outputs; kolor_, chropowatosc, metalicznosc = obecny('Base Color'), obecny('Roughness'), obecny('Metallic'); lakieru = 1
    if zuzycie['zacieki']:
        smugi = razy(prog(plamy(1.6, (1, 1, .12)), .5, .72), prog(duze, .35, .6), zuzycie['zacieki'])
        kolor_ = mieszaj(smugi, kolor_, liniowy(styl.SADZA)); chropowatosc = mieszaj(smugi, chropowatosc, .7, 'FLOAT')
    przy_ziemi = prog(licz('ADD', z, razy(licz('SUBTRACT', duze, .5), 1.4)), zuzycie['siega'], 0); w_gore = prog(wezel('ShaderNodeSeparateXYZ', {0: geo['Normal']}).outputs[2], .6, .95)
    kurz = razy(licz('MAXIMUM', razy(przy_ziemi, licz('ADD', razy(male, .8), .55)), razy(w_gore, prog(duze, .42, .7), .4)), zuzycie['kurz']); kurz = licz('MINIMUM', kurz, .9)
    kolor_ = mieszaj(kurz, kolor_, liniowy(styl.KURZ)); chropowatosc = mieszaj(kurz, chropowatosc, .85, 'FLOAT'); lakieru = licz('SUBTRACT', 1, kurz)
    if zuzycie['odpryski']:
        szlif = wezel('ShaderNodeBevel', {'Radius': .09}, samples=4).outputs[0]
        krawedz = prog(licz('SUBTRACT', 1, wezel('ShaderNodeVectorMath', {0: szlif, 1: geo['True Normal']}, operation='DOT_PRODUCT').outputs['Value']), .01, .12)
        farba = licz('ADD', licz('ADD', male, razy(krawedz, .15)), razy(licz('SUBTRACT', prog(duze, .5, .68), .75), .09)); od = .8-.24*zuzycie['odpryski']
        ruda = razy(prog(farba, od-.035, od-.01), zuzycie['rdza']); goly = prog(farba, od, od+.02)
        kolor_ = mieszaj(goly, mieszaj(ruda, kolor_, liniowy(styl.RDZA)), liniowy(styl.GOLA_BLACHA))
        metalicznosc = mieszaj(goly, metalicznosc, .7, 'FLOAT'); chropowatosc = mieszaj(goly, chropowatosc, .4, 'FLOAT'); lakieru = razy(lakieru, licz('SUBTRACT', 1, licz('MAXIMUM', ruda, goly)))
    for nazwa, v in (('Base Color', kolor_), ('Roughness', chropowatosc), ('Metallic', metalicznosc), ('Coat Weight', licz('MULTIPLY', lakieru, coat))):
        if hasattr(v, 'links'): L.new(v, I[nazwa])
    return m
def lakier(kolor): return M(kolor, **styl.LAKIER)
def metal(): return M(styl.METAL, .2, metal=1)
def metal_domu(): return M(styl.METAL, .3, metal=1, zuzycie=styl.ZUZYCIE_DOMU)
def lakier_drzewa(kolor): return M(kolor, **styl.LAKIER, zuzycie=styl.ZUZYCIE_DRZEWA)
def lakier_domu(kolor, **wiecej): return M(kolor, **styl.LAKIER, zuzycie=styl.ZUZYCIE_DOMU, **wiecej)

# ---------------------------------------------------------------- modele i ich rozstawianie
def scal(nazwa):
    """Laczy wszystko, co stoi pod `root`, w jedna siatke."""
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); bm = bmesh.new(); mats = []
    for o in list(root.children):
        if o.hide_render: continue
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world); mapa = []
        for m in me.materials:
            m = m.original
            if m not in mats: mats.append(m)
            mapa.append(mats.index(m))
        for f in me.polygons: f.material_index = mapa[min(f.material_index, len(mapa)-1)] if mapa else 0
        bm.from_mesh(me); bpy.data.meshes.remove(me)
    for o in list(root.children): bpy.data.objects.remove(o)
    for f in bm.faces: f.smooth = True
    me = bpy.data.meshes.new(nazwa); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    me.set_sharp_from_angle(angle=math.radians(42))
    o = bpy.data.objects.new(nazwa, me); C.objects.link(o); w = o.modifiers.new('n', 'WEIGHTED_NORMAL'); w.keep_sharp = True
    bpy.context.view_layer.update(); wynik = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o); return wynik
_podstawa = bpy.data.objects.new('podstawa', None); C.objects.link(_podstawa)
def postaw(me, macierz):
    # matrix_world rozklada macierz na obrot i skale, wiec gubi sciecie z NA_ZIEMIE; macierz rodzica je zachowuje
    o = bpy.data.objects.new(me.name, me); C.objects.link(o); o.parent = _podstawa; o.matrix_parent_inverse = macierz; return o
def obrot(kat): return Matrix.Rotation(kat, 4, 'Z')
def na_ekran(x, y, z=0):
    """Metry sceny -> piksele swiata gry, y w dol."""
    return x*PIKSELE_NA_METR, -(y*math.sin(ELEWACJA)+z*math.cos(ELEWACJA))*PIKSELE_NA_METR
NA_ZIEMIE = Matrix(((1, 0, -styl.KLUCZ[0]/styl.KLUCZ[2], 0), (0, 1, -styl.KLUCZ[1]/styl.KLUCZ[2], 0), (0, 0, .0005, 0), (0, 0, 0, 1)))   # rzut wzdluz swiatla: ksztalt cienia

# ---------------------------------------------------------------- swiatlo, kamera, render
def _oswietl():
    def slonce(skad, moc, kat, kolor=(1, 1, 1)):
        l = bpy.data.lights.new('s', 'SUN'); l.energy = moc; l.angle = math.radians(kat); l.color = kolor
        o = bpy.data.objects.new('s', l); C.objects.link(o); o.rotation_euler = Vector(skad).to_track_quat('Z', 'Y').to_euler()
    slonce(styl.KLUCZ, styl.MOC_KLUCZA, styl.KAT_KLUCZA); slonce((.9, -.8, .6), styl.WYPELNIENIE, 40, (.9, .95, 1))
    w = bpy.data.worlds.new('w'); S.world = w
    if w.node_tree is None: w.use_nodes = True
    N, L = w.node_tree.nodes, w.node_tree.links; tlo = next(n for n in N if n.type == 'BACKGROUND')
    kierunek = N.new('ShaderNodeTexCoord').outputs['Generated']; softboksy = None
    for skad, a, b in (((-.3, .35, 1), .9, .93), ((.75, -.35, .6), .95, .97)):   # odbijaja sie w lakierze
        d = N.new('ShaderNodeVectorMath'); d.operation = 'DOT_PRODUCT'; d.inputs[1].default_value = Vector(skad).normalized(); L.new(kierunek, d.inputs[0])
        s = N.new('ShaderNodeMapRange'); s.inputs[1].default_value = a; s.inputs[2].default_value = b; L.new(d.outputs['Value'], s.inputs[0])
        if softboksy: m = N.new('ShaderNodeMath'); m.operation = 'MAXIMUM'; L.new(softboksy, m.inputs[0]); L.new(s.outputs[0], m.inputs[1]); softboksy = m.outputs[0]
        else: softboksy = s.outputs[0]
    xyz = N.new('ShaderNodeSeparateXYZ'); L.new(kierunek, xyz.inputs[0]); niebo = N.new('ShaderNodeMapRange'); L.new(xyz.outputs[2], niebo.inputs[0])
    for i, v in ((1, -.05), (2, .75), (3, styl.OTOCZENIE*.28), (4, styl.OTOCZENIE*1.5)): niebo.inputs[i].default_value = v
    mix = N.new('ShaderNodeMix'); mix.data_type = 'FLOAT'; L.new(softboksy, mix.inputs[0]); L.new(niebo.outputs[0], mix.inputs[2]); mix.inputs[3].default_value = 3.5
    L.new(mix.outputs[0], tlo.inputs['Strength']); tlo.inputs['Color'].default_value = (1, 1, 1, 1)
def ziemia(kolor):
    """Odbija swiatlo na model, ale nie widac jej na obrazku."""
    o = box('ZIEMIA', (-300, 300), (-300, 300), (-.1, 0), M(kolor, .55), 0); o.parent = None; o.visible_camera = False; return o
def _kamera(srodek_x, srodek_y, szerokosc_px):
    """Srodek kadru w pikselach swiata gry (y w dol), dla punktow na ziemi."""
    cam = S.camera or bpy.data.objects.new('K', bpy.data.cameras.new('K'))
    if not S.camera: C.objects.link(cam); S.camera = cam
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = szerokosc_px/PIKSELE_NA_METR; cam.data.clip_end = 2000
    cel = Vector((srodek_x/PIKSELE_NA_METR, -srodek_y/PIKSELE_NA_METR/math.sin(ELEWACJA), 0))
    cam.location = cel+400*Vector((0, -math.cos(ELEWACJA), math.sin(ELEWACJA))); cam.rotation_euler = (math.pi/2-ELEWACJA, 0, 0)
def _ustaw_cycles():
    if not hasattr(bpy.types, 'CYCLES'): import addon_utils; addon_utils.enable('cycles')
    S.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences
    for typ in ('METAL', 'OPTIX', 'CUDA', 'HIP', 'ONEAPI'):
        try: pr.compute_device_type = typ
        except TypeError: continue
        pr.refresh_devices()
        if any(d.type == typ for d in pr.devices):
            for d in pr.devices: d.use = d.type == typ
            S.cycles.device = 'GPU'; break
    S.cycles.max_bounces = 5; S.cycles.denoiser = 'OPENIMAGEDENOISE'; S.cycles.denoising_use_gpu = True; S.cycles.sample_clamp_indirect = 4
    S.render.threads_mode = 'FIXED'; S.render.threads = 2; S.render.film_transparent = True; S.render.use_persistent_data = True
    S.view_settings.view_transform = 'Standard'; S.view_settings.exposure = styl.EKSPOZYCJA
    S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGBA'
def renderuj(nazwa, srodek, wymiar, gestosc, probki=None):
    """Obrazek `wymiar` pikseli swiata wokol punktu `srodek`, `gestosc` pikseli obrazka na piksel swiata."""
    if opcje.tylko_cienie and '_cien' not in nazwa: return
    _kamera(*srodek, max(wymiar)); w, h = (round(q*gestosc) for q in wymiar)
    S.render.resolution_x, S.render.resolution_y = w, h; S.cycles.samples = probki or opcje.probki; S.cycles.use_denoising = probki is None
    S.render.filepath = os.path.join(os.path.abspath(opcje.out), nazwa+'.png'); start = time.time()
    bpy.ops.render.render(write_still=True); print('GOTOWE', nazwa, w, h, round(time.time()-start), 's', flush=True)
def renderuj_wysokosc(nazwa, srodek, wymiar, gestosc):
    """Zamiast koloru wysokosc nad ziemia: czern to 0, biel to styl.NAJWYZSZE_AUTO metrow."""
    m = bpy.data.materials.get('wysokosc')
    if not m:
        m = bpy.data.materials.new('wysokosc')
        if m.node_tree is None: m.use_nodes = True
        N, L = m.node_tree.nodes, m.node_tree.links; N.clear()
        z = N.new('ShaderNodeSeparateXYZ'); L.new(N.new('ShaderNodeNewGeometry').outputs['Position'], z.inputs[0])
        e = N.new('ShaderNodeEmission'); e.inputs['Strength'].default_value = 1/styl.NAJWYZSZE_AUTO
        L.new(z.outputs[2], e.inputs['Color']); L.new(e.outputs[0], N.new('ShaderNodeOutputMaterial').inputs['Surface'])
    widok, wyglad = S.view_settings, bpy.context.view_layer; przedtem = widok.view_transform, widok.exposure, S.cycles.pixel_filter_type, S.cycles.filter_width
    widok.view_transform, widok.exposure, S.cycles.pixel_filter_type = 'Raw', 0, 'BOX'; S.cycles.filter_width = .01; wyglad.material_override = m
    renderuj(nazwa, srodek, wymiar, gestosc, 1)
    widok.view_transform, widok.exposure, S.cycles.pixel_filter_type, S.cycles.filter_width = przedtem; wyglad.material_override = None
def zapisz_opis(nazwa, opis):
    os.makedirs(opcje.out, exist_ok=True)
    with open(os.path.join(opcje.out, nazwa+'.json'), 'w') as f: json.dump(opis, f, indent=1)
_oswietl(); _ustaw_cycles()
