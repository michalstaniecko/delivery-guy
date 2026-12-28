"""Zapisuje auta jako modele 3D dla gry: siatke (nazwa.glb), kolor blachy (nazwa.webp) i jej powierzchnie (nazwa-surface.webp).
Uzycie:  render.sh modele van pickup ...   (albo: python modele.py -- van, gdy bpy jest zainstalowane przez pip)
Kanaly nazwa-surface.webp: R ile nieba widzi blacha, G chropowatosc, B metalicznosc."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from baza import *
from mathutils.bvhtree import BVHTree
from styl import *
from bryly_aut import auto, AUTA_GRACZA
import glb

ASSETY = os.path.join(TU, '../../../public/assets')
BOK_TEKSTURY, BOK_WYPIEKU = 512, 1024
NAJDLUZSZA_KRAWEDZ = .55                # metry; dluzsze sa dzielone, zeby blacha miala sie gdzie zgiac
TROJKATOW_CIENIA = 2500                 # cien jest rozmyta plama, wiec wystarcza mu zgrubniejsza bryla
W_STRONE_KAMERY = [Vector((math.cos(k)*math.cos(ELEWACJA), math.sin(k)*math.cos(ELEWACJA), math.sin(ELEWACJA))) for k in np.linspace(0, 2*math.pi, 32, endpoint=False)]

def obiekt(nazwa, me):
    o = bpy.data.objects.new(nazwa, me); C.objects.link(o); return o
def uproszczony(o):
    """Zgrubna kopia do rysowania cienia."""
    m = o.modifiers.new('mniej', 'DECIMATE'); m.ratio = min(1, TROJKATOW_CIENIA/max(1, sum(len(p.vertices)-2 for p in o.data.polygons)))
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.remove(m); me.calc_loop_triangles()
    return np.array([v.co[:] for v in me.vertices], np.float32), np.array([t.vertices[:] for t in me.loop_triangles], np.uint32)
def zapamietaj_normalne(me):
    """Wlasne normalne siatki nie przezywaja usuwania i dzielenia scian, a zwykly atrybut tak."""
    nor = np.empty(len(me.loops)*3, np.float32); me.corner_normals.foreach_get('vector', nor); me.attributes.new('gladka', 'FLOAT_VECTOR', 'CORNER').data.foreach_set('vector', nor)
def przywroc_normalne(me):
    nor = np.empty(len(me.loops)*3, np.float32); me.attributes['gladka'].data.foreach_get('vector', nor); nor = nor.reshape(-1, 3); me.normals_split_custom_set(nor/np.maximum(np.linalg.norm(nor, axis=1, keepdims=True), 1e-6))
def bez_niewidocznych(me):
    """Usuwa sciany, ktorych kamera gry nie zobaczy z zadnej strony: spod auta i ze srodka."""
    me.calc_loop_triangles(); V = [v.co.copy() for v in me.vertices]; T = [t.vertices[:] for t in me.loop_triangles]
    drzewo = BVHTree.FromPolygons(V, T); widoczne = set()
    for t, trojkat in zip(T, me.loop_triangles):
        if trojkat.polygon_index in widoczne: continue
        a, b, c = (V[i] for i in t); n = trojkat.normal
        for wagi in ((1/3, 1/3, 1/3), (.9, .05, .05), (.05, .9, .05), (.05, .05, .9)):
            p = a*wagi[0]+b*wagi[1]+c*wagi[2]+n*.002
            if any(n.dot(k) > 0 and drzewo.ray_cast(p, k)[0] is None for k in W_STRONE_KAMERY): widoczne.add(trojkat.polygon_index); break
    bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.index not in widoczne], context='FACES'); bm.to_mesh(me); bm.free()
def podziel_dlugie(me):
    bm = bmesh.new(); bm.from_mesh(me)
    for _ in range(3):
        dlugie = [e for e in bm.edges if e.calc_length() > NAJDLUZSZA_KRAWEDZ]
        if not dlugie: break
        bmesh.ops.subdivide_edges(bm, edges=dlugie, cuts=1, use_grid_fill=True)
    bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
def rozwin(o):
    bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0, area_weight=0, scale_to_bounds=False)
    bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(rotate=True, margin_method='FRACTION', margin=2.5/BOK_TEKSTURY); bpy.ops.object.mode_set(mode='OBJECT')

def _wezly(m): return m.node_tree.nodes, m.node_tree.links
def wypiecz(o, wypal, probki, rodzaj='EMIT', **opcje_wypieku):
    """`wypal(wejscia BSDF, wezly, polaczenia)` zwraca gniazdo koloru, ktore ma trafic na teksture."""
    im = bpy.data.images.new('wypiek', BOK_WYPIEKU, BOK_WYPIEKU, float_buffer=True, is_data=True); sprzatanie = []
    for m in o.data.materials:
        N, L = _wezly(m); cel = N.new('ShaderNodeTexImage'); cel.image = im; N.active = cel; nowe = [cel]
        wyjscie = next(n for n in N if n.type == 'OUTPUT_MATERIAL'); przedtem = wyjscie.inputs[0].links[0].from_socket
        dodane = set(N); L.new(wypal(next(n for n in N if n.type == 'BSDF_PRINCIPLED').inputs, N, L), wyjscie.inputs[0]); nowe += [n for n in N if n not in dodane]
        sprzatanie.append((N, L, nowe, przedtem, wyjscie))
    S.cycles.samples = probki; S.cycles.use_denoising = False; S.render.bake.margin = 8; bpy.ops.object.bake(type=rodzaj, margin=8, **opcje_wypieku)
    px = np.empty(BOK_WYPIEKU**2*4, np.float32); im.pixels.foreach_get(px)
    for N, L, nowe, przedtem, wyjscie in sprzatanie:
        L.new(przedtem, wyjscie.inputs[0])
        for n in nowe: N.remove(n)
    bpy.data.images.remove(im); k = BOK_WYPIEKU//BOK_TEKSTURY
    return px.reshape(BOK_TEKSTURY, k, BOK_TEKSTURY, k, 4).mean((1, 3))[::-1, :, :3]   # wiersze obrazka ida z gory na dol
def _swiecacy(gniazda):
    """Material, ktory swieci podanymi wejsciami BSDF: jednym kolorem albo trzema liczbami."""
    def wypal(I, N, L):
        e = N.new('ShaderNodeEmission'); cel = e.inputs['Color']
        if len(gniazda) > 1: r = N.new('ShaderNodeCombineColor'); L.new(r.outputs[0], cel); cele = r.inputs
        else: cele = [cel]
        for nazwa, c in zip(gniazda, cele):
            if I[nazwa].links: L.new(I[nazwa].links[0].from_socket, c)
            else: c.default_value = I[nazwa].default_value
        return e.outputs[0]
    return wypal
def _biala_kreda(I, N, L):
    d = N.new('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value = (1, 1, 1, 1); return d.outputs[0]
def widoczne_niebo(o):
    """Ile swiatla dociera z rownomiernie jasnego nieba, w porownaniu z miejscem, ktorego nic nie zaslania."""
    slonca = [q for q in C.objects if q.type == 'LIGHT']; przedtem = S.world; S.world = bpy.data.worlds.new('rowne')
    if S.world.node_tree is None: S.world.use_nodes = True
    next(n for n in S.world.node_tree.nodes if n.type == 'BACKGROUND').inputs[0].default_value = (1, 1, 1, 1)
    for q in slonca: q.hide_render = True
    jasnosc = wypiecz(o, _biala_kreda, 96, 'DIFFUSE', pass_filter={'DIRECT'})[..., :1]
    for q in slonca: q.hide_render = False
    S.world = przedtem; return jasnosc
def srgb(x): x = np.clip(x, 0, 1); return np.where(x < .0031308, x*12.92, 1.055*x**(1/2.4)-.055)
def zapisz_obrazek(px, sciezka, jakosc):
    im = bpy.data.images.new('zapis', BOK_TEKSTURY, BOK_TEKSTURY, is_data=True); dane = np.ones((BOK_TEKSTURY, BOK_TEKSTURY, 4), np.float32); dane[..., :3] = np.clip(px, 0, 1)[::-1]
    im.pixels.foreach_set(dane.ravel()); im.file_format = 'WEBP'; im.filepath_raw = sciezka; im.save(quality=jakosc); bpy.data.images.remove(im)

def siatka(o):
    """Wierzcholki, z ktorych kazdy ma jedno polozenie, normalna i miejsce na teksturze."""
    me = o.data; me.calc_loop_triangles(); n = len(me.loops); v = np.empty(n, np.int32); me.loops.foreach_get('vertex_index', v)
    p = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get('co', p); nor = np.empty(n*3, np.float32); me.corner_normals.foreach_get('vector', nor)
    uv = np.empty(n*2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); t = np.empty(len(me.loop_triangles)*3, np.int32); me.loop_triangles.foreach_get('loops', t)
    rogi = np.hstack([p.reshape(-1, 3)[v]*SKALA_AUTA, np.round(nor.reshape(-1, 3)*127)/127, np.round(uv.reshape(-1, 2)*65535)/65535])
    rogi, ktory = np.unique(rogi.round(5), axis=0, return_inverse=True); return rogi[:, :3], rogi[:, 3:6], rogi[:, 6:], ktory.ravel()[t].reshape(-1, 3)
def zapisz_model(nazwa):
    folder = os.path.join(ASSETY, 'vehicles' if nazwa in AUTA_GRACZA else 'traffic'); sciezka = os.path.join(folder, nazwa)
    me = auto(nazwa); o = obiekt(nazwa, me); cien_p, cien_t = uproszczony(o); zapamietaj_normalne(me); bez_niewidocznych(me); podziel_dlugie(me); przywroc_normalne(me); rozwin(o); o.matrix_world = Matrix.Scale(SKALA_AUTA, 4)
    p, n, uv, t = siatka(o); glb.zapisz(sciezka+'.glb', nazwa, (p, n, uv, t), (cien_p*SKALA_AUTA, cien_t))
    if not opcje.tylko_siatki:
        kolor = srgb(wypiecz(o, _swiecacy(['Base Color']), 24)); powierzchnia = wypiecz(o, _swiecacy(['Metallic', 'Roughness', 'Metallic']), 24); powierzchnia[..., :1] = widoczne_niebo(o)
        zapisz_obrazek(kolor, sciezka+'.webp', 90); zapisz_obrazek(powierzchnia, sciezka+'-surface.webp', 85)
    print('GOTOWE', nazwa, len(t), 'trojkatow,', len(p), 'wierzcholkow', *(os.path.getsize(sciezka+k)//1024 for k in ('.glb', '.webp', '-surface.webp')), 'kB', flush=True)
    bpy.data.objects.remove(o)

ziemia(DROGA['kolor'])
for nazwa in opcje.co or list(AUTA): zapisz_model(nazwa)
