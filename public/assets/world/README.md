# Elementy świata

Wszystko, z czego zbudowana jest plansza, leży w tym folderze. Dodanie elementu lub mapy nie wymaga zmian w kodzie gry.

| Co                                                                       | Gdzie                                                              |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| Obrazki elementów, folder na grupę                                       | `grass/`, `roads/`, `sidewalks/`, `water/`, `trees/`, `buildings/` |
| Katalog elementów: grupy, kolizje, zakotwiczenie, znaki używane w mapach | `elements.json`                                                    |
| Elementy uliczne, które można zniszczyć: model, masa, zestawy, znaki     | `props.json`                                                       |
| Mapy                                                                     | `maps/*.json`                                                      |
| Lista map do wyboru w menu                                               | `maps.json`                                                        |

## Nowa mapa

Utwórz `maps/nazwa.json` i otwórz grę z `?map=nazwa` w adresie. Bez parametru ładuje się `zielona-dolina`. Żeby mapa pojawiła się w menu, dopisz ją do `maps.json` (`id` to nazwa pliku bez `.json`).

```json
{
  "spawn": { "col": 1, "row": 2, "direction": "+col" },
  "layout": ["......", ".::::.", ".####.", ".####.", ".:3T:.", "......"]
}
```

- `layout`: jeden napis to jeden wiersz, jeden znak to jeden kafelek. Wszystkie wiersze muszą mieć tę samą długość, rozmiar mapy jest dowolny.
- `spawn.direction`: kierunek jazdy na starcie, `+col` (w prawo w dół ekranu), `-col`, `+row` (w lewo w dół) lub `-row`.
- `places` (opcjonalnie): magazyn (`depot`) i adresy (`deliveries`), każdy z polami `id`, `name`, `col`, `row`, `cols`, `rows`. To prostokąty kafelków, na których auto się zatrzymuje. Na mapie bez `places` można tylko jeździć. Razem z `places` podaj `shift`: czas zmiany (`durationSeconds`) i czas na trzecią gwiazdkę (`threeStarSeconds`), w sekundach. Przykład: `maps/zielona-dolina.json`.
- `street` (opcjonalnie): elementy uliczne, rysowane tak samo jak `layout` i w tym samym rozmiarze, spacja to brak elementu. Znaki są niżej.
- Droga o szerokości dwóch kafelków dostaje linię środkową automatycznie.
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

1. Wrzuć obrazek SVG, PNG lub WebP do folderu grupy. Nowa grupa to nowy folder.
2. Dodaj wpis w `elements.json`, pod `ground` (podłoże) albo `objects` (to, co stoi na podłożu).
3. Przypisz mu znak w `symbols`: podłoże i opcjonalnie obiekt na nim.

Pola wpisu:

- `images`: warianty wyglądu. Gra wybiera jeden dla każdego kafelka, zawsze ten sam.
- `solid`: czy auto się od niego odbija.
- `speedLimitKmh` (tylko podłoże, opcjonalnie): najwyższa prędkość auta na tym podłożu.
- `anchor` (tylko obiekty): piksel obrazka, licząc od lewego górnego rogu, który stoi na środku kafelka.
- `outline` (tylko obiekty): punkty obrysu względem `anchor`. Na ich podstawie obiekt robi się przezroczysty, gdy zasłania auto.
- `footprint` (tylko obiekty z `solid: true`, opcjonalnie): punkty obszaru, który obiekt zajmuje na ziemi, w pikselach obrazka względem `anchor`. Auto odbija się tylko od niego, więc pod szerszą górą, np. koroną drzewa, da się przejechać. Podaj co najmniej 3 punkty (gra bierze ich wypukły obrys) i nie wychodź poza kafelek. Pień o szerokości 10 px to `[[-5, 0], [0, -2.5], [5, 0], [0, 2.5]]`. Bez `footprint` obiekt zajmuje cały kafelek. Tak zostaw budynki i murki, które stoją obok siebie, bo pełne kafelki łączą się w gładką ścianę.

Kafelek to romb 128×64 px. Obrazek podłoża ma 132×68 px, żeby sąsiednie kafelki zachodziły na siebie bez szpar. Obiekt zajmuje jeden kafelek. Grupa `roads` oznacza drogi, więc nowe nawierzchnie dróg dodawaj do niej.
