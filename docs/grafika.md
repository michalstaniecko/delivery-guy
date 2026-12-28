# Grafika gry: styl „Blacha”

Ten plik czytasz, zanim zmienisz jakąkolwiek teksturę, kolor albo model. Styl jest wybrany i zatwierdzony: **poprawiaj go, nie wymyślaj nowego**. Wszystkie obrazki powstają ze skryptów w `tools/blender/blacha/`, więc zmianę robi się w skrypcie i renderuje od nowa, a nie maluje w pliku `.webp`.

## Styl

Miasto wygląda jak zabawka z tłoczonej, lakierowanej blachy (resoraki, nakręcane auta, blaszane makiety), a nie jak klocki i nie jak prawdziwe miasto. Wzorem jest wariant **B2 „Tłoczona”** z artbooka, a z **B1 „Duży druk”** pochodzą duże znaki sklepów leżące na dachach. Plansze obu wariantów renderuje `tools/blender/artbook/`.

Zasady:

1. **Blacha, nie materiał.** Wszystko jest gładkie i lekko błyszczące. Detal robi tłoczenie (żebra, cegły, płyty, kropki), goły metal i ślady używania (zasada 9).
2. **Mało kolorów, każdy nasycony.** Kolory bierz z palety niżej. Bez beżu, piasku, sepii, brązowych teł, pasteli, fioletowych gradientów i poświat.
3. **Kształt czytelny z góry.** Kamera patrzy pod kątem 30° i pokazuje 17 pikseli na metr. Cokolwiek mniejszego niż 10 cm zniknie, więc przerysowuj: grube ramy, duże koła, wyraźne gzymsy.
4. **Zabawkowe proporcje.** Auta są krótsze i grubsze od prawdziwych, z za dużymi kołami. Rzeczy uliczne stoją na granatowych podstawkach.
5. **Kremowe obramowania** (krawężnik, ramy okien, pasy na jezdni) rozdzielają kolory. Czerni nie ma, najciemniejszy jest granat konturu.
6. **Auto gracza ma kluczyk do nakręcania.** Żadne inne auto go nie ma, bo po nim gracz znajduje siebie.
7. **Znaki sklepów** to gruby kontur i 2–4 płaskie kształty na kremowym dachu, bez napisów.
8. **Światło jest jedno**: z lewej, z góry, trochę od strony kamery. Cień pada w prawo. Obowiązuje w renderach i w rzeczach rysowanych w kodzie.
9. **Zabawka używana, nie prosto z pudełka.** Farba odpryskuje na krawędziach, przy ziemi zbiera się kurz, po ścianach ciekną zacieki, na jezdni jest olej, łaty i ślady hamowania. Ślady mają powód i miejsce: brud idzie od dołu, odpryski od krawędzi. Kolor zabawki musi dalej wygrywać z brudem, a gładkie pola mają przeważać nad plamami. Odpryski rozsiane równo po całej blasze wyglądają jak łaty u krowy.

### Paleta

| Kolor                | Hex                 | Gdzie                                       |
| -------------------- | ------------------- | ------------------------------------------- |
| Czerwony             | `C8372D`            | ściany, dachy, rant tacki, płotki, hydranty |
| Granat               | `1D4E7A`            | dachy, magazyn, donice, kosze               |
| Żółty                | `F2B705`            | ściany, dachy, kluczyk, klosze              |
| Morski               | `2E8C8A`            | ściany                                      |
| Zieleń               | `1F6B3F`            | dachy, ławki, podstawki drzew               |
| Liście               | `2F8F46`, `7DBB3C`  | drzewa, krzewy                              |
| Krem                 | `F6F4EE`, `F2EFE6`  | ramy, krawężniki, pasy, tekst na ciemnym    |
| Chłodna biel         | `DDE6E4`            | ściany                                      |
| Granat konturu       | `16222E`            | cokoły, podstawki, cienie, tło, tekst       |
| Goły metal           | `D5D9DD`            | słupki, nity, daszki kominów                |
| Szyba / światło okna | `2A5E86` / `FFD34A` | okna                                        |
| Różowy               | `D9276B`            | tylko adres dostawy i kwiaty                |
| Trawa                | `4E9F3D`            | podłoże                                     |
| Jezdnia              | `33434F`            | podłoże                                     |
| Chodnik              | `A9C4C6`            | podłoże                                     |
| Woda                 | `2F9FCF`            | podłoże                                     |

Kolory śladów (kurz `8C7A62`, rdza `9A4F2A`, sadza `39352F`, goła blacha `A3AAAE`) też są w `styl.py` i nie służą do malowania rzeczy.

Różowy zostaw adresom: ma się odcinać od wszystkiego na mapie.

## Gdzie co zmienić

| Chcę zmienić                                         | Plik                                                                                                                     |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Kolory, światło, materiały, wysokości                | `tools/blender/blacha/styl.py`                                                                                           |
| Domy, sklepy, znaki na dachach                       | `tools/blender/blacha/budynki.py` (listy `DOMY` i `SKLEPY` w `styl.py`)                                                  |
| Drzewa                                               | `tools/blender/blacha/drzewa.py` (lista `DRZEWA`)                                                                        |
| Trawa, jezdnia, chodnik, woda, krawężniki, płotki    | `tools/blender/blacha/podloze.py`                                                                                        |
| Auta: lakier, koła, kluczyk, proporcje               | `tools/blender/blacha/auta.py`; bryły aut w `van_sprites.py`, `pickup_sprites.py`, `sport_sprites.py`, `ruch_uliczny.py` |
| Kolory, w których jeżdżą auta                        | `src/core/car/paints.json` (bez Blendera)                                                                                |
| Wygląd wgnieceń i zdartej farby po zderzeniu         | `src/game/car/bodyworkShader.ts` (bez Blendera); jak mocno gnie się auto: `src/core/car/damage.ts`                       |
| Siła zabrudzeń i odprysków                           | słowniki `ZUZYCIE_*` w `styl.py`, na ziemi `BRUD` w `podloze.py`                                                         |
| Olej, łaty, pęknięcia, liście, chwasty               | `ozdoba` i `OZDOBY` w `tools/blender/blacha/podloze.py`                                                                  |
| Starta farba na jezdni, rdza na latarniach           | `STRIPE_WEAR` w `groundOverlay.ts`, `CHIPS` i `DUST` w `src/game/props/propTextures.ts`                                  |
| Wzory tłoczenia (`kropki`, `plyty`, `cegla`, `fale`) | funkcja `M` w `tools/blender/blacha/baza.py`                                                                             |
| Pasy, przejścia dla pieszych, rant tacki             | `src/game/world/groundOverlay.ts`, `palette.ts`, `src/core/map/roadMarkings.ts` (bez Blendera)                           |
| Latarnie, hydranty, ławki, parasole, znaki           | `public/assets/world/props.json` (bez Blendera, gra rysuje je z brył, bo muszą się przewracać)                           |
| Pola dostaw, wskazówki, minimapa                     | `src/game/delivery/deliveryStyle.ts`, `minimapGround.ts`, `minimapMarks.ts`                                              |
| Menu i panele                                        | zmienne na początku `src/ui/menu.css`                                                                                    |

## Jak przebudować

Potrzebne: Blender 5 (polecenie `blender` albo zmienna `BLENDER` ze ścieżką) i Python z `pip install pillow numpy`.

```bash
# 1. Render, jeden naraz. Klatki trafiają do tools/blender/frames/blacha (poza gitem).
tools/blender/blacha/render.sh swiat            # budynki i drzewa, ok. 1,5 min na M3
tools/blender/blacha/render.sh podloze          # podłoże, ok. 6 min
tools/blender/blacha/render.sh auta van sedan   # wybrane auta; bez nazw wszystkie

# 2. Złożenie plików gry i wpisanie wymiarów do elements.json.
python tools/blender/blacha/zloz.py swiat podloze van sedan
npx prettier --write public/assets/world/elements.json

# 3. Po zmianie auta gracza: obrazki do wyboru auta w menu.
python tools/blender/karty_menu.py
```

`render.sh` celowo używa dwóch wątków i najniższego priorytetu, żeby dało się pracować na komputerze. Nie uruchamiaj kilku renderów naraz. Do szybkiego podglądu dodaj `--probki 8 --out /inny/katalog`. Po zmianie samych cieni wystarczy `--tylko-cienie` (działa z `swiat` i `auta`).

Po każdej zmianie: `npm run verify`, a potem zrzut ekranu z gry (Playwright, `window.__DG__.placeCar`) z domami, wodą, skrzyżowaniem i autem gracza. Oceniaj w skali gry, nie na powiększonym renderze.

## Jak to działa

**Skala i kamera.** Kafelek to romb 128×64 px, czyli kwadrat o boku 5,3 m. 1 m to 17,07 px świata. Kamera jest równoległa, 30° nad ziemią. Obrazki obiektów mają 2 piksele na piksel świata, podłoże 1,5, bo kamera w grze przybliża (`pixelRatio` w `elements.json`).

**Podłoże** (`public/assets/world/ground.webp`). Obrazek nie pokazuje kafelka, tylko **róg między czterema kafelkami**. Dla 4 powierzchni jest 4⁴ = 256 układów, dlatego każda mapa dostaje gładkie krawężniki i zaokrąglone rogi bez dodatkowej pracy. Numer klatki to górny·64 + prawy·16 + dolny·4 + lewy (kolejność powierzchni w `groundSheet.surfaces`). Dalsze klatki to ozdoby jednolitych pól (przybrudzenia, kwiatki, studzienki, pęknięcia, fale) z listy `plainFrames`; powtórzony numer oznacza, że ta klatka trafia się częściej. Kod: `src/core/world/groundCorners.ts`.

- Wzór podłoża musi powtarzać się co kafelek, inaczej widać szwy. Skala wzorów `kropki`, `plyty` i `fale` jest dlatego liczona w powtórzeniach na kafelek i musi być całkowita.
- Nic, co zależy od sąsiada, nie może sięgać dalej niż pół kafelka od rogu. Dotyczy to promienia rogu, szerokości krawężnika i wysokości trawy.
- Nowa powierzchnia: dopisz ją do `POWIERZCHNIE` w `podloze.py` i w `elements.json` pod `ground`. Przy pięciu powierzchniach klatek jest 625, więc popraw też podstawę liczenia numerów w `podloze.py`.

**Budynki i drzewa.** Każdy wariant to osobny plik, a wszystkie warianty jednego elementu mają ten sam kadr. `zloz.py` sam wpisuje do `elements.json` listę plików, `anchor`, `outline` i `shadow`. Nie poprawiaj ich ręcznie. Gra losuje wariant dla kafelka.

**Cienie budynków** (`*-shadow.webp`) są osobno i leżą na podłożu. Gra zbiera je razem i dopiero całość robi przezroczystą, żeby dwa cienie nie dawały ciemniejszej plamy (`GroundView.ts`).

**Auta.** Arkusz ma 128 kierunków po 16 w rzędzie, klatka 0 patrzy w prawo ekranu, następne obracają się przeciwnie do ruchu wskazówek zegara. Klatka auta gracza ma 256 px, w ruchu ulicznym 128, 160 albo 192 px. Cień jest w klatce. Długość auta musi zostać zgodna z fizyką (`carSpec.ts`, `trafficKinds.ts`): `SKROCENIE_AUTA` razy `SKALA_AUTA` ma dawać około 1.

**Kolory aut.** Arkusz pokazuje lakier w kolorze kluczowym, czystej zieleni `00FF00`, a gra podmienia go na farbę podczas rysowania (`src/game/car/paintwork.ts`). Dzięki temu jeden plik daje dowolnie wiele kolorów, a kurz, rdza, szyby i odbicia zostają. Skutki:

- Nic innego na aucie nie może być zielone, bo też zmieni kolor. Dotyczy to też żółtej zieleni.
- Kolor auta w ruchu wynika z numeru pojazdu (`trafficPaint`), więc w grze online każdy widzi ten sam. Gracze z takim samym autem dostają kolejne kolory z listy (`crewPaints`).
- Pierwszy kolor auta gracza jest jego zwykłym kolorem i trafia na kartę w menu. Po jego zmianie uruchom `karty_menu.py`.

**Uszkodzenia aut** rysuje shader (`src/game/car/bodyworkShader.ts`), a nie osobne obrazki, bo każde z sześciu miejsc auta gnie się osobno i stopniowo. Obok każdego arkusza leży drugi, dwa razy rzadszy: `*-heights.webp`. Jego szarość to wysokość blachy nad ziemią (biel to 4 m). Z wysokości, numeru klatki i kąta kamery shader wie, które miejsce auta pokazuje piksel, więc wgniecenie trzyma się blachy przy skręcaniu. Skutki:

- Po każdej zmianie bryły auta trzeba złożyć także arkusz wysokości. `render.sh auta` i `zloz.py` robią to same. Sam arkusz wysokości powstaje w kilkanaście sekund z opcją `--tylko-wysokosci` w obu poleceniach.
- Zgnieciona blacha to płaskie fałdy z ostrymi załamaniami, a farba schodzi najpierw na załamaniach. Szare łaty na gładkim polu wyglądają jak na krowie.
- Zgniecione auto może się tylko zmniejszyć, bo shader pokazuje blachę leżącą dalej od środka.

**Ślady używania** dodaje funkcja `M` z `baza.py`, gdy dostanie `zuzycie`: kurz zależy od wysokości nad ziemią, odpryski od odległości od krawędzi (węzeł Bevel), zacieki to szum rozciągnięty w pionie. `ziarno` ustala układ plam. Auto ma jedno ziarno na wszystkie kierunki, inaczej plamy skakałyby przy skręcaniu.

**Cień w renderze** to model spłaszczony na ziemię macierzą `NA_ZIEMIE`. Ustawiaj modele tylko funkcją `postaw`: przypisanie do `matrix_world` w Blenderze gubi ścięcie i cień wychodzi w złą stronę.

**Kierunek światła** jest zapisany w dwóch miejscach i musi być ten sam: `KLUCZ` w `styl.py` oraz `TO_LIGHT` i `SHADOW_SLANT` w `src/core/props/propPose.ts`.

## Częste zadania

- **Nowy kolor domu:** dopisz trójkę do `DOMY`, potem `render.sh swiat` i `zloz.py swiat`.
- **Nowy sklep:** dopisz go do `SKLEPY` i narysuj znak w funkcji `znak` w `budynki.py` (kontur, potem 2–4 kształty).
- **Nowy rodzaj drzewa:** nowa gałąź w `drzewo` i wpis w `DRZEWA`. Trzymaj pień na środku, bo auto odbija się od niego (`footprint`).
- **Inny lub nowy kolor auta:** `src/core/car/paints.json`, bez renderu. Drugi kolor (paski, dach) jest w `AUTA` w `styl.py` i wymaga renderu.
- **Mocniejsze lub słabsze zabrudzenie:** `ZUZYCIE_*` w `styl.py`. Najpierw podgląd: `render.sh auta sedan --kierunkow 16 --probki 32 --out /inny/katalog`.
- **Nowa plama na ziemi:** gałąź w `ozdoba` i wpis w `OZDOBY`. Musi zmieścić się w kafelku, a zwykłych pól (`None`) ma być więcej niż ozdobionych.
- **Nowy element uliczny:** wpis w `props.json` według `public/assets/world/README.md`, w kolorach z palety i na podstawce `#16222e`.

## Czego nie robić

- Nie generuj tekstur modelem do obrazów i nie wklejaj zdjęć ani gotowych paczek: rozjadą się ze światłem, skalą i paletą.
- Nie dodawaj obrysów komiksowych, winiet, ziarna na obrazie ani filtrów na cały ekran.
- Nie zmieniaj kątów kamery, liczby kierunków ani rozmiaru klatek bez zmiany kodu, który je czyta (`vehicleSheets.ts`, `VehicleSprite.ts`, `trafficSheets.ts`).
- Nie zmieniaj samych plików `.webp`. Następny render je nadpisze.
