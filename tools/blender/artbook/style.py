"""Trzy kierunki stylu: kolory, materialy i swiatlo. Kolory to te same wartosci, ktore pokazuja probniki w artbookach."""
STYLE = {
'A': dict(   # dywanik drogowy i drewniane klocki
    czcionka='Arial Rounded Bold.ttf', zaokraglenie=1.7, kolo='', luk_brzegu=1.6,
    kolory=dict(sciany=['E63B2E','F7F9FB','FFC61A','2C7BE5','19A974'], dachy=['2456B8','E63B2E','19A974','FFC61A','E63B2E'], okno='25406E', akcent='FFC61A',
        drzewa=['1F9E4B','43B649','0E7F4F'], podstawka='2456B8', lawka='E63B2E', kosz='19A974', barierka='E63B2E', adres='F0417A', adres_strefa='F0417A', magazyn='2456B8',
        ladunek='43B649', tasma='F7F9FB', obszycie='E63B2E', tlo='BFD9F2', tlo_aut='2C7BE5', tlo_domow='BFE3CF', tlo_rekw='FFC61A', pien='', szew=''),
    auta=dict(van=('E63B2E','F7F9FB'),pickup=('FF7A1A','F7F9FB'),sport=('FFC61A','20242B'),hatchback=('19A974','F7F9FB'),sedan=('FFD21F','20242B'),estate=('5BB7F0','F7F9FB'),suv=('F7F9FB','E63B2E'),offroader=('0E7F4F','F7F9FB'),courier=('2456B8','FFC61A'),truck=('E63B2E','FFC61A','F7F9FB'),tipper=('2C7BE5','F7F9FB'),excavator=('FFC61A','20242B'),loader=('FF7A1A','20242B')),
    lakier=dict(r=.3,coat=1,relief=('szum',.55,.5,.22)), szyba=dict(kolor='7DB6DF',r=.1,coat=1), podwozie=dict(kolor='2C313A',r=.5),
    klocek=dict(r=.42,coat=.25), drewno=dict(kolor='D99A5B',r=.6,wzor=('prazki',.9,.5,.5),kolor2='C98646'), paczka=dict(kolor='C98646',r=.7),
    trawa=dict(kolor='2FA84F',r=.95,relief=('peczki',6.5,1,.18),wzor=('fale',.11,.62,.03),kolor2='43B95C'),
    droga=dict(kolor='4C566B',r=.95,relief=('peczki',6.5,1,.12)), chodnik=dict(kolor='A9C6EA',r=.95,relief=('peczki',6.5,1,.14),wzor=('plyty',.19,.5,.2),kolor2='7FA3D1'),
    woda=dict(kolor='1E86E0',r=.95,relief=('peczki',6.5,1,.14),wzor=('fale',.13,.965,.012),kolor2='BFE0FF'), pasy=dict(kolor='F7F9FB',r=.95,relief=('peczki',6.5,.8,.1)),
    warstwy=dict(chodnik=.16,trawa=.42,faza=.14),
    swiatlo=dict(klucz=(-.7,-.35,1.25),moc=2.2,kat=5,wyp=.3,softbox=(-.35,.25,1),jasnosc=2.6,otoczenie=.55,ekspozycja=-.6)),
'B': dict(   # litografowana blacha
    czcionka='Futura.ttc', zaokraglenie=1.9, kolo='', luk_brzegu=.6,
    kolory=dict(sciany=['C8372D','F2EFE6','2E8C8A','F2B705','E9EEF1'], dachy=['1D4E7A','C8372D','F2B705','1F6B3F','C8372D'], fuga=['E88F7C','D6CFC0','7FBDB9','F9DA7A','B9C6CF'], okno='2A5E86', akcent='F2B705', zaslony=['C8372D','F2B705','F6F4EE'],
        drzewa=['2F8F46','7DBB3C','1F6B3F'], podstawka='16222E', lawka='1F6B3F', kosz='1D4E7A', barierka='C8372D', adres='D9276B', adres_strefa='D9276B', magazyn='1D4E7A',
        ladunek='9AA3AB', tasma='C8372D', obszycie='C8372D', tlo='1D4E7A', tlo_aut='A9BCC8', tlo_domow='F2B705', tlo_rekw='2E8C8A', pien='', szew=''),
    auta=dict(van=('1D4E7A','F2B705'),pickup=('C8372D','F6F4EE'),sport=('2F8F46','F2B705'),hatchback=('F2B705','20242B'),sedan=('2E8C8A','F6F4EE'),estate=('8E1F2F','F6F4EE'),suv=('F6F4EE','C8372D'),offroader=('5C7A3A','F6F4EE'),courier=('F2B705','C8372D'),truck=('C8372D','1D4E7A','F6F4EE'),tipper=('F28A1C','F6F4EE'),excavator=('F2B705','20242B'),loader=('F2B705','20242B')),
    lakier=dict(r=.25,coat=1,wytarcie=.13,relief=('szum',.55,.5,.22)), szyba=dict(kolor='BFD3DE',r=.06,coat=1), podwozie=dict(kolor='A9B0B7',r=.32,metal=1),
    paczka=dict(kolor='C99455',r=.35,coat=.6),
    trawa=dict(kolor='4E9F3D',r=.3,coat=.5,wzor=('kropki',1.15,.3,.03),kolor2='3A8534'),
    droga=dict(kolor='33434F',r=.32,coat=.5), chodnik=dict(kolor='A9C4C6',r=.3,coat=.5,wzor=('plyty',.28,.5,.3),kolor2='6F9296'),
    woda=dict(kolor='2F9FCF',r=.18,coat=1,metal=.35,relief=('fale',.28,1,.35)), pasy=dict(kolor='F6F4EE',r=.3,coat=.5),
    warstwy=dict(chodnik=.2,trawa=.34,faza=.06,nity=True),
    swiatlo=dict(klucz=(-.85,-.2,1.0),moc=2.3,kat=2,wyp=.25,softbox=(-.3,.35,1),jasnosc=3.5,otoczenie=.5,ekspozycja=-.45)),
'C': dict(   # plastikowy zestaw z lat 90.
    czcionka='Arial Black.ttf', zaokraglenie=1.25, kolo='FF5A1F', luk_brzegu=1.8,
    kolory=dict(sciany=['F4F7FA','FFD400','00A7B5','F4F7FA','FF5A1F'], dachy=['FF5A1F','1F5BE0','FFD400','00A7B5','2B3A8C'], okno='', akcent='FFD400', dach_plyta='8E9BAB',
        drzewa=['3CC13B','00A35C','8ED81F'], podstawka='2B3A8C', lawka='00A7B5', kosz='E5226B', barierka='FF5A1F', adres='E5226B', adres_strefa='E5226B', magazyn='1F5BE0',
        ladunek='B8E01A', tasma='E5226B', obszycie='2B3A8C', tlo='FFD400', tlo_aut='7CCBF2', tlo_domow='B8E01A', tlo_rekw='1F5BE0', pien='8A5A33', szew='15181E'),
    auta=dict(van=('00A7B5','FFD400'),pickup=('FF5A1F','20242B'),sport=('B8E01A','E5226B'),hatchback=('E5226B','FFD400'),sedan=('1F5BE0','FF5A1F'),estate=('0FA05A','FFD400'),suv=('F4F7FA','E5226B'),offroader=('D9A400','20242B'),courier=('FFD400','E5226B'),truck=('1F5BE0','FF5A1F','F4F7FA'),tipper=('FF5A1F','20242B'),excavator=('FFD400','20242B'),loader=('FFD400','20242B')),
    lakier=dict(r=.3,coat=1,metal=.2,brokat=True,relief=('szum',.55,.5,.22)), szyba=dict(kolor='17324A',r=.05,coat=1), podwozie=dict(kolor='24272E',r=.35),
    odlew=dict(r=.28,coat=.35), szyba_domu=dict(kolor='1C6FB0',r=.06,coat=1), paczka=dict(kolor='D59A52',r=.5),
    trawa=dict(kolor='55C52F',r=.42,relief=('szum',5,.6,.12)), droga=dict(kolor='3A404C',r=.42), chodnik=dict(kolor='B4C2D1',r=.4,relief=('plyty',.28,1,.08),wzor=('plyty',.28,.5,.3),kolor2='8494A6'),
    kraweznik=dict(kolor='FF5A1F',r=.28,coat=.35), woda=dict(kolor='18B7E8',r=.06,coat=1,relief=('fale',.2,.9,.4)), pasy=dict(kolor='FFFFFF',r=.4),
    warstwy=dict(chodnik=.24,trawa=.5,faza=.12), lacza=True,
    swiatlo=dict(klucz=(-.45,-.55,1.35),moc=2.4,kat=3,wyp=.3,softbox=(-.25,.3,1),jasnosc=3.2,otoczenie=.6,ekspozycja=-.65)),
}

def wariant(baza, kolory=None, **zmiany):
    s = {**STYLE[baza], **zmiany}; s['kolory'] = {**STYLE[baza]['kolory'], **(kolory or {})}; s['baza'] = baza; return s
STYLE['B1'] = wariant('B',   # duzy druk: grube kontury, malo elementow, matowa ulica
    kolory=dict(sciany=['C8372D','F2EFE6','2E8C8A','F2B705','F2EFE6'], dachy=['1D4E7A','C8372D','F2B705','1F6B3F','2E8C8A']),
    droga=dict(kolor='33434F',r=.6), chodnik=dict(kolor='A9C4C6',r=.45,coat=.2,wzor=('szachownica',.0944,.5,.1),kolor2='BDD3D3'), kraweznik=dict(kolor='16222E',r=.4), rant_kraw=.2,
    trawa=dict(kolor='4E9F3D',r=.4,coat=.3,wzor=('kropki',.55,.3,.02),kolor2='5FAE48'), woda=dict(kolor='2A8FBE',r=.35,coat=.4,wzor=('fale',.12,.955,.012),kolor2='A8D8E8'))
STYLE['B2'] = wariant('B',   # tloczona: relief i goly metal niosa detal
    kolory=dict(sciany=['C8372D','DDE6E4','2E8C8A','F2B705','DDE6E4'], fuga=['E88F7C','A9BDBD','7FBDB9','F9DA7A','A9BDBD'], dachy=['1D4E7A','C8372D','F2B705','1F6B3F','C8372D']),
    droga=dict(kolor='33434F',r=.5,coat=.2), chodnik=dict(kolor='A9C4C6',r=.35,coat=.4,relief=('plyty',.189,1,.12),wzor=('plyty',.189,.5,.3),kolor2='7FA0A3'), kraweznik=dict(kolor='F2EFE6',r=.3,coat=.6), rant_kraw=.42,
    trawa=dict(kolor='4E9F3D',r=.35,coat=.5,relief=('kropki',.75,.9,.35),wzor=('kropki',.75,.3,.06),kolor2='62AE49'), woda=dict(kolor='2F9FCF',r=.2,coat=1,metal=.35,relief=('fale',.13,1,.8)),
    warstwy=dict(chodnik=.3,trawa=.5,faza=.12,nity=True))
