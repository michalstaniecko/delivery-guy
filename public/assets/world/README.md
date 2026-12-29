# Elementy świata

Wszystko, z czego zbudowana jest plansza, leży w tym folderze. Dodanie elementu lub mapy nie wymaga zmian w kodzie gry.

Obrazki powstają ze skryptów Blendera. Zanim zmienisz wygląd, przeczytaj [`docs/grafika.md`](../../../docs/grafika.md): styl, paleta i przebudowa.

| Co                                                                       | Gdzie                  |
| ------------------------------------------------------------------------ | ---------------------- |
| Podłoże: trawa, droga, chodnik i woda w każdym układzie                  | `ground.webp`          |
| Obrazki obiektów i ich cieni, folder na grupę                            | `trees/`, `buildings/` |
| Katalog elementów: grupy, kolizje, zakotwiczenie, znaki używane w mapach | `elements.json`        |
| Elementy uliczne, które można zniszczyć: model, masa, zestawy, znaki     | `props.json`           |
| Mapy                                                                     | `maps/*.json`          |
| Lista map do wyboru w grze online                                        | `maps.json`            |
| Wygląd miast w innym klimacie: obrazki i ich wymiary                     | `climates/<klimat>/`   |

## Nowa mapa

Utwórz `maps/nazwa.json` i otwórz grę z `?map=nazwa` w adresie. Bez parametru gra otwiera misję, na której gracz skończył. Żeby mapa była miastem w kampanii, dopisz ją z misjami do `src/core/campaign/missions.json` i dodaj jej obrazek na ekran misji: `public/assets/cities/nazwa.webp` (960×400, wycinek zrzutu z gry). Żeby była do wyboru w grze online, dopisz ją do `maps.json` (`id` to nazwa pliku bez `.json`, `size` to `small` albo `large`). Nazwy miasta, adresów i misji w tych plikach są po polsku; przetłumacz je w `src/i18n/world/`, w każdym języku.

```json
{
  "spawn": { "col": 1, "row": 2, "direction": "+col" },
  "layout": ["......", ".::::.", ".####.", ".####.", ".:3T:.", "......"]
}
```

- `climate` (opcjonalnie): folder w `climates/` z wyglądem miasta, np. `pustynia` albo `zima`. Znaki i zasady jazdy są w każdym klimacie takie same.
- `layout`: jeden napis to jeden wiersz, jeden znak to jeden kafelek. Wszystkie wiersze muszą mieć tę samą długość, rozmiar mapy jest dowolny.
- `spawn.direction`: kierunek jazdy na starcie, `+col` (w prawo w dół ekranu), `-col`, `+row` (w lewo w dół) lub `-row`. Na mapie z magazynem auto startuje z pola `depot`, przodem do wyjazdu z placu, a w grze online pozostali gracze stają obok niego.
- `places` (opcjonalnie): magazyn (`depot`) i adresy (`deliveries`), każdy z polami `id`, `name`, `col`, `row`, `cols`, `rows`. To prostokąty kafelków, na których auto się zatrzymuje. Na mapie bez `places` można tylko jeździć. Razem z `places` podaj `shift`: czas zmiany (`durationSeconds`) i czas na trzecią gwiazdkę (`threeStarSeconds`), w sekundach. Przykład: `maps/zielona-dolina.json`.
- `street` (opcjonalnie): elementy uliczne, rysowane tak samo jak `layout` i w tym samym rozmiarze, spacja to brak elementu. Znaki są niżej.
- Droga o szerokości dwóch kafelków dostaje automatycznie linię środkową, a przed skrzyżowaniem przejście dla pieszych. Chodniki i trawniki same dostają krawężniki.
- `npm test` sprawdza każdą mapę z tego folderu: czy drogi się łączą, nie dochodzą do krawędzi, a auto startuje na drodze i ma miejsce.

## Znaki

| Znak      | Kafelek                              |
| --------- | ------------------------------------ |
| `.`       | trawnik                              |
| `#`       | droga                                |
| `:`       | chodnik                              |
| `~`       | woda                                 |
| `T`       | drzewo na trawniku                   |
| `1` – `4` | budynek o tylu piętrach, na chodniku |
| `a` – `f` | magazyn, na chodniku; patrz niżej    |

Magazyn to jedna hala z sześciu kawałków, bo obiekt zajmuje jeden kafelek. Ustaw je zawsze razem, w trzech wierszach: `ab`, `cd`, `ef`. Bramy wychodzą na prawo (`+col`), więc tam zrób plac z drogi (`#`) i na nim pole `depot`. Wjazd i plac o szerokości co najmniej trzech kafelków nie dostają pasów ruchu, więc inne auta tam nie wjeżdżają. Przykład: `maps/zielona-dolina.json`.

## Elementy uliczne

Znaki w warstwie `street`. Element może stać na każdym kafelku, który nie jest drogą, polem adresu ani czymś litym.

| Znak | Element               | Znak | Element                                        |
| ---- | --------------------- | ---- | ---------------------------------------------- |
| `H`  | hydrant               | `P`  | skrzynka pocztowa                              |
| `L`  | latarnia              | `O`  | słupek                                         |
| `S`  | sygnalizacja świetlna | `D`  | donica                                         |
| `Z`  | znak drogowy          | `G`  | ogródek: stolik z parasolem, krzesła, żywopłot |
| `B`  | ławka                 | `M`  | stolik z krzesłami, tablica z menu i donica    |
| `K`  | kosz                  | `R`  | ławka z koszem i donicą                        |
| `C`  | paleta z paczkami     |      |                                                |

Pojedynczy element obok drogi sam staje przy krawężniku, przodem do jezdni. Zestaw stoi na środku kafelka.

Nowy element to wpis w `props.json`, bez zmian w kodzie:

- `mass`: masa w kilogramach. W zderzeniu gra liczy ją czterokrotnie (`FELT_MASS` w `src/core/props/propCatalogue.ts`), żeby przy mocnych silnikach w grze było czuć uderzenie.
- `base`: długość i szerokość podstawy w metrach.
- `round` (opcjonalnie): przewraca się w dowolną stronę, a nie tylko przez jeden z czterech boków.
- `breakaway` (opcjonalnie): impuls w kg·m/s, który odrywa element od ziemi. Auto 2000 kg przy 30 km/h ma około 16 700. Bez tego pola element stoi luzem.
- `leak: "water"` (opcjonalnie): po oderwaniu tryska woda.
- `parts`: bryły w metrach: `box` (długość, szerokość, wysokość) albo `cylinder` (promień dołu, promień góry, wysokość) z liczbą boków `sides`. `at` to środek spodu bryły: do przodu, w lewo, w górę. `color`, a dla migającej lampy też `blinkColor`.

`sets` łączy elementy w zestaw na jednym kafelku (`at` w ułamkach kafelka od środka, `facing` jak `spawn.direction`), a `symbols` przypisuje znak elementowi albo zestawowi.

## Nowy element

Obiekt, czyli coś, co stoi na podłożu:

1. Dodaj model w `tools/blender/blacha/` i wyrenderuj go według [`docs/grafika.md`](../../../docs/grafika.md) albo wrzuć obrazek WebP, PNG lub SVG do folderu grupy. Nowa grupa to nowy folder.
2. Dodaj wpis w `elements.json` pod `objects`.
3. Przypisz mu znak w `symbols`: podłoże i opcjonalnie obiekt na nim.

Pola wpisu (wszystkie pozycje w pikselach świata, nie obrazka):

- `images`: warianty wyglądu. Gra wybiera jeden dla każdego kafelka, zawsze ten sam.
- `pixelRatio` (domyślnie 1): ile pikseli obrazka przypada na piksel świata. Obrazki z Blendera mają 2, żeby były ostre z bliska.
- `solid`: czy auto się od niego odbija.
- `anchor`: punkt obrazka, licząc od lewego górnego rogu, który stoi na środku kafelka.
- `shadow` (opcjonalnie): obrazek cienia na ziemi (`image`, zawsze 1 piksel na piksel świata) i jego `anchor`. Cień maluj pełnym kolorem, gra sama robi go przezroczystym.
- `outline`: punkty obrysu względem `anchor`. Na ich podstawie obiekt robi się przezroczysty, gdy zasłania auto.
- `footprint` (tylko z `solid: true`, opcjonalnie): punkty obszaru, który obiekt zajmuje na ziemi, względem `anchor`. Auto odbija się tylko od niego, więc pod szerszą górą, np. koroną drzewa, da się przejechać. Podaj co najmniej 3 punkty (gra bierze ich wypukły obrys) i nie wychodź poza kafelek. Pień o szerokości 10 px to `[[-5, 0], [0, -2.5], [5, 0], [0, 2.5]]`. Bez `footprint` obiekt zajmuje cały kafelek. Tak zostaw budynki i murki, które stoją obok siebie, bo pełne kafelki łączą się w gładką ścianę.

Kafelek to romb 128×64 px. Obiekt zajmuje jeden kafelek.

Podłoże ma w `elements.json` tylko zachowanie: `solid` i `speedLimitKmh` (opcjonalnie, najwyższa prędkość auta). Wygląd jest w `ground.webp`, opisanym w `groundSheet`: jedna klatka pokazuje róg między czterema kafelkami, więc nową powierzchnię trzeba wyrenderować razem z pozostałymi. Grupa `roads` oznacza drogi, a `sidewalks` chodniki.
