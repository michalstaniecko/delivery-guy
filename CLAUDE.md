# Rattletown

Izometryczna gra 2D w przeglądarce: Phaser 4, TypeScript, Vite.

## Flow pracy

0. **Odtworzenie (tylko przy zgłoszeniu błędu)** – zanim zaczniesz poprawkę, odtwórz błąd: test, który go pokazuje (unit lub e2e), albo zrzut ekranu z Playwright. Bez odtworzenia nie ruszasz kodu. Potem zwykły flow od punktu 1, a test odtwarzający zostaje jako test regresji.
1. **Implementacja** – kod samodokumentujący się: opisowe nazwy, małe funkcje, typy zamiast komentarzy. Komentarz tylko gdy wyjaśnia _dlaczego_.
2. **Testy** – logika w `src/core` ma testy Vitest obok kodu (`*.test.ts`); zachowanie w grze ma testy Playwright w `e2e/`.
3. **Weryfikacja** – `npm run verify` musi być zielone; zmiany wizualne sprawdź zrzutem ekranu z Playwright.
4. **PR** – wszystko trafia do `main` wyłącznie przez PR (szablon w `.github/pull_request_template.md`), z etykietą ryzyka i `Closes #N`.
5. **Code review** – przegląd diffu (np. `/code-review`) przed merge; uwagi poprawiamy w tym samym PR.
6. **Merge (opcjonalnie)** – `risk:low` Claude merguje sam po zielonym CI i review. `risk:high` czeka na review człowieka.

**Faza inicjacji:** dopóki ten punkt jest w pliku, Claude merguje wszystkie PR od razu, bez względu na ryzyko.

### Ryzyko PR

- `risk:high`: CI/build/zależności, zmiana zasad w tym pliku, usuwanie lub przepisywanie istniejących funkcji, zapis stanu gracza, duże refaktory (>400 linii lub wiele modułów), cokolwiek czego testy nie pokrywają.
- `risk:low`: nowe, odizolowane funkcje z testami, poprawki błędów z testem, treść (mapy, assety, teksty), dokumentacja.
- W razie wątpliwości: `risk:high`.

## Komendy

```bash
npm run dev        # serwer deweloperski
npm run dev:server # serwer gry online (port 2567) z własną bazą i panelem /admin (admin@example.com, kod w logu)
npm test           # testy jednostkowe (Vitest)
npm run test:e2e   # testy w przeglądarce (Playwright, buduje i serwuje grę)
npm run mobile:sync # wersja gry do projektów iOS i Android (potem `mobile:ios` lub `mobile:android`)
npm run verify     # format + lint + typecheck + unit + build + e2e, bez Dockera i bez własnej bazy
```

CI sprawdza ponadto dwie rzeczy, które potrzebują Dockera. Po zmianie bazy, obrazów lub `docker-compose.yml` uruchom je też lokalnie (gdy Docker nie działa, spróbuj `dockerd &`):

```bash
docker compose up --build --wait   # cała gra z PostgreSQL: http://localhost:8080 i http://localhost:2567/admin
docker run -d --name dg-test-db -p 5433:5432 -e POSTGRES_PASSWORD=local postgres:18-alpine
TEST_DATABASE_URL=postgres://postgres:local@localhost:5433/postgres npx vitest run src/server
TEST_DATABASE_URL=postgres://postgres:local@localhost:5433/postgres npx playwright test admin
```

## Architektura

- `src/core/` – czysta logika gry bez importów z Phasera (fizyka, projekcja izometryczna, mapa, ruch uliczny, elementy uliczne). Deterministyczna, testowana jednostkowo.
- `src/core/campaign/` – kampania: `missions.json` (klimaty, miasta, misje i ich kolejność) i zasady odblokowywania. `id` misji jest kluczem zapisanego postępu, więc go nie zmieniaj.
- `src/i18n/` – języki gry: `texts/` (wszystko, co gra mówi; wzorem jest `pl.ts`) i `world/` (nazwy miast, adresów i misji; po polsku są w plikach map i `missions.json`). Kod bierze napisy z `texts()`, nigdy nie wpisuje ich na stałe. Nowy napis, mapa lub misja wymaga tłumaczenia we wszystkich językach; pilnują tego typy i `world.test.ts`. Napisy ekranu ładowania są w `index.html`.
- `src/game/` – warstwa Phasera: sceny, renderowanie, wejście. Cienka, deleguje do `src/core`.
- `src/server/` – serwer gry online (Node, Colyseus): pokoje i mecze na zasadach z `src/core/match`. Bez Phasera. Baza PostgreSQL (`database.ts`) trzyma tylko dziennik meczów i administratorów; mecze nigdy na nią nie czekają, a lokalnie i w testach baza działa w procesie (PGlite, `tools/localDatabase.ts`).
- `src/server/admin/` – panel administratora pod `/admin`: strony HTML składane na serwerze, bez skryptów w przeglądarce.
- `src/net/` – stan pokoju i wiadomości wspólne dla gry i serwera. Zmiana, której starsza gra nie zrozumie, wymaga podniesienia `PROTOCOL_VERSION`.
- `src/game/car/` – auta jako modele 3D w mieście 2D: `VehicleStudio` robi modelowi zdjęcie pod dokładnym kątem jazdy, a `VehicleSprite` pokazuje je w scenie.
- `src/lan/` – gra przez hotspot w aplikacji: `LanHost` liczy miasto na telefonie gospodarza, `LanGuest` łączy się z nim. Zasady pokoju wspólne z serwerem są w `src/net/MatchRoom.ts`. W testach Playwright telefony zastępuje `e2e/support/lanPlugin.ts`.
- `src/store/`, `src/ads/` – zakup pełnej wersji i reklamy w aplikacji (w przeglądarce nie ma ani jednego, ani drugiego). W testach Playwright sklep i reklamy zastępują `e2e/support/storePlugin.ts` i `e2e/support/adPlugin.ts`.
- `ios/`, `android/` – aplikacja na telefon (Capacitor). Połączenia przyjmuje kod natywny `LanPlugin` w obu projektach; zmieniaj oba naraz, zgodnie z `src/lan/lanPlugin.ts`.
- `src/online/` – strona gracza: połączenie z pokojem i `OnlineCity`, czyli przewidywanie własnego auta i wszystkich pozostałych na tę samą chwilę (zasady w `src/core/netplay`).
- `docker/` – obrazy `web` (nginx) i `game` (serwer gry), `docker-compose.yml` uruchamia całość lokalnie.
- `src/ui/` – menu w HTML nad płótnem gry (start, pauza, wynik, pomoc, opcje). Stan menu i ustawienia są w `src/core`.
- `window.__DG__` – hak testowy (stan auta, ruch uliczny, mapa) używany przez Playwright; nie używać w kodzie gry. Tryb online ma osobny: `window.__DG_ONLINE__`.
- `public/assets/world/` – elementy świata (obrazki w grupach, katalog `elements.json`), niszczalne elementy uliczne (`props.json`), mapy (`maps/*.json`) i wygląd klimatów (`climates/`), poza kodem gry. Instrukcja dodawania: `public/assets/world/README.md`.
- Assety w `public/assets/`; źródła Blendera obrazków i modeli aut w `tools/blender/`.
- **Grafika:** styl („Blacha”) jest ustalony. Przed zmianą tekstur, kolorów lub modeli przeczytaj `docs/grafika.md` i zmieniaj skrypty w `tools/blender/blacha/`, a nie gotowe obrazki.

## Phaser 4

Przed pisaniem kodu Phasera przeczytaj `node_modules/phaser/skills/phaser4-core/SKILL.md` i skill dla danego tematu (wersja zgodna z zainstalowanym Phaserem). Nie używaj API z Phasera 3.
