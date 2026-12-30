# Rattletown

Izometryczna gra 2D w przeglądarce (Phaser 4 + TypeScript + Vite).

```bash
npm install
npm run dev      # http://localhost:5173
```

Gra prowadzi przez kampanię: sześć miast w trzech klimatach, po trzy misje i jednej dodatkowej w każdym. Misja jest zaliczona od pierwszej gwiazdki i otwiera następną, a zaliczone miasto otwiera kolejne. Misje dodatkowe wymagają pełnej wersji i nigdy nie są potrzebne, żeby przejść dalej. Treść i kolejność misji są w `src/core/campaign/missions.json`, zasady odblokowywania w `src/core/campaign/progress.ts`. Z `?map=nazwa` w adresie gra otwiera dowolną mapę poza kampanią, ze wszystkimi adresami.

Wybierz misję i auto, a potem rozwieź paczki przed końcem zmiany: zatrzymaj się na polu adresu, żeby oddać paczkę, a po kolejne paczki wróć do magazynu, także zanim auto będzie puste.

| Auto      | Prędkość | Paczki | Trawa         |
| --------- | -------- | ------ | ------------- |
| Sportowe  | 125 km/h | 2      | mocno zwalnia |
| Terenowe  | 91 km/h  | 3      | nie zwalnia   |
| Dostawcze | 74 km/h  | 6      | zwalnia       |

Parametry aut są w `src/core/car/carSpec.ts`, a ładowność w `src/core/car/vehicles.ts`. Auta i mapy są strojone razem: po zmianie jednego sprawdź czasy pozostałych.

Punkty są za dostawy (100 za paczkę), za czas (5 za sekundę zapasu po komplecie) i za jazdę ulicą zgodnie z kierunkiem pasa (1 za 10 m). Kary: 20 za każde 2 s jazdy pod prąd, 10 za każde 2 s jazdy po chodniku, 25 za wjechanie w inny pojazd. Stawki są w `src/core/delivery/score.ts`, a zasady ruchu w `src/core/roadRules/`. Dozwolone kierunki pochodzą z sieci pasów (`src/core/traffic/laneNetwork.ts`), więc drogi jednokierunkowe i wielopasmowe wymagają zmiany tylko tam.

Po mieście jeździ też ruch uliczny: dziesięć rodzajów pojazdów, od małych osobowych po wywrotkę i koparkę. Trzymają się prawej strony, przepuszczają się na skrzyżowaniach i hamują przed przeszkodą. Uderzone odlatują tym dalej, im są lżejsze (od 0,95 do 18 t), a gdy się zatrzymają, wracają na swój pas. Ich wymiary, masy i prędkości są w `src/core/traffic/trafficKinds.ts`, a modele w `tools/blender/ruch_uliczny.py` (lakier i proporcje w `tools/blender/blacha/`).

Na chodnikach stoją elementy, które można zniszczyć: hydranty, latarnie, sygnalizacja, znaki, ławki, kosze, skrzynki pocztowe, donice i ogródki restauracyjne. Liczy się masa i prędkość tego, co uderza, więc działają tak samo pod autem gracza, pod potrąconym pojazdem z ruchu i pod innym odrzuconym elementem. To, co jest zakotwione w ziemi, zatrzymuje powolne auto, a szybkiemu zabiera część pędu i odrywa się. Fizyka jest w `src/core/props/`, a wygląd, masy i wytrzymałość w `public/assets/world/props.json`. „Od nowa” stawia wszystko z powrotem.

Sterowanie: **↑** gaz, **↓** hamulec / wsteczny, **← →** skręt, **spacja** hamulec ręczny (zarzuca tyłem w zakręcie), **R** od nowa, **Esc** pauza i menu. Zasady są też w grze, na ekranie „Jak grać”.

Na telefonie i tablecie: strzałki skrętu pod lewym kciukiem, **Gaz**, **Hamulec** i **Ręczny** pod prawym. W opcjach strzałki można zamienić na gałkę, która skręca auto tam, gdzie ją wychylisz. Przyciski są w `src/ui/TouchControls.ts`, a ich logika w `src/core/touch/`.

Dźwięki (silnik osobny dla każdego auta, poślizg, zderzenia, klaksony, ładowanie, dostawa, kary i koniec czasu) mają trzy poziomy w opcjach: bez dźwięku, cicho i głośno. Przy prędkości maksymalnej silnik wrzuca dłuższy bieg, cichnie i lekko faluje, żeby nie męczył jednym tonem. O tym, co i kiedy słychać, decyduje `src/core/sound/`, a głośność poszczególnych dźwięków jest w `src/game/sound/GameSounds.ts`. Pliki w `public/assets/sounds/` powstają z przepisów w `tools/sounds/recipes.ts` (`npx tsx tools/sounds/generate.ts`), więc nie mają cudzych licencji. Żeby użyć nagrania, podmień plik WAV o tej samej nazwie; pętle (`engine-*`, `skid`) muszą się kończyć tak, jak się zaczynają.

Grafika ma jeden styl, zabawkę z tłoczonej blachy, i powstaje ze skryptów Blendera. Zasady, paleta i przebudowa: [`docs/grafika.md`](docs/grafika.md).

Panel dewelopera (**T** albo „Opcje”) zmienia tempo gry, kamerę (w tym jej wysokość i oddalanie przy prędkości, które można wyłączyć), gęstość ruchu ulicznego i parametry aut w trakcie jazdy. Zmiany zostają w tej przeglądarce do przywrócenia domyślnych i nie liczą się do rekordu, a „Kopiuj zmiany” daje listę wartości do wpisania na stałe. Suwaki są w `src/core/tuning/tuning.ts`.

Gra mówi po polsku, angielsku, niemiecku, czesku, hiszpańsku, włosku, grecku, portugalsku, francusku, holendersku i chorwacku. Wybiera pierwszy z języków ustawionych na urządzeniu, który zna, a gdy nie zna żadnego, mówi po angielsku. Język można zmienić w opcjach otwartych z ekranu startowego. Żeby dodać następny, dopisz go w `src/i18n/languages.ts`; kompilator i testy wskażą resztę. Osobno dopisz go w `ios/App/App/Info.plist` i `InfoPlist.xcstrings`. Panel administratora jest tylko po polsku.

Opcje, język, rekordy i postęp w kampanii zapisują się w przeglądarce (`localStorage`).

## Gra online

„Graj online” na ekranie startowym otwiera pokój dla 2–3 osób (limit każdej mapy to `maxPlayers` w `maps.json`). Znajomi dołączają sześciocyfrowym kodem, linkiem albo kodem QR, bez rejestracji. Są dwa tryby: **Wspólna zmiana** (punkty razem) i **Wyścig kurierów** (punkty osobno). W obu zlecenia spływają na bieżąco, każde z własnym czasem, a jazda bez wykroczeń daje premię.

Każdy gracz ma własny kolor. We wspólnej zmianie kliknięcie lub dotknięcie zlecenia (na klawiaturze klawisze 1–9) mówi pozostałym „jadę tam”; ponowne je odwołuje. Zlecenia to nie blokuje: paczkę nadal może oddać każdy.

Miasto liczy serwer (`src/server/`, Node i [Colyseus](https://docs.colyseus.io)), a przeglądarka od razu przewiduje własne auto, więc sterowanie nie czeka na sieć.

```bash
npm run dev:server           # serwer gry na porcie 2567 z własną bazą, obok `npm run dev`
docker compose up --build    # całość w Dockerze: http://localhost:8080
npx tsx tools/load-test.ts ws://localhost:2567 20   # 20 pokoi po 3 graczy (serwer z JOINS_PER_MINUTE=1000)
```

| Kontener | Zmienna            | Znaczenie                                                                                                                      |
| -------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `web`    | `GAME_SERVER_URL`  | Adres serwera gry dla przeglądarek, np. `wss://gra-ws.example.com` (nie adres strony). Puste: ten sam host, 2567.              |
| `game`   | `MAX_ROOMS`        | Najwięcej pokoi naraz, domyślnie 20.                                                                                           |
| `game`   | `JOINS_PER_MINUTE` | Ile razy na minutę jeden adres IP może wejść do pokoju, domyślnie 60.                                                          |
| `game`   | `ADMIN_EMAIL`      | E-mail pierwszego administratora panelu.                                                                                       |
| `game`   | `SMTP_HOST`        | Adres serwera poczty do wysyłania kodów, np. `smtp.example.com`. Puste: kody trafiają do logów serwera.                        |
| `game`   | `SMTP_PORT`        | Port serwera poczty, domyślnie 587 (STARTTLS). Port 465 szyfruje od początku połączenia.                                       |
| `game`   | `SMTP_USER`        | Login do serwera poczty.                                                                                                       |
| `game`   | `SMTP_PASSWORD`    | Hasło do serwera poczty, wpisane bez zmian.                                                                                    |
| `game`   | `MAIL_FROM`        | Nadawca kodów, np. `Rattletown <gra@example.com>`. Wymagany razem z `SMTP_HOST`.                                               |
| `game`   | `DATABASE_URL`     | Adres bazy PostgreSQL, np. `postgres://uzytkownik:haslo@host:5432/baza`. Puste: gra działa, ale bez dziennika meczów i panelu. |

Przed zamknięciem serwer czeka, aż skończą się trwające mecze (do ok. 5 minut), więc przy wdrożeniu daj mu na to czas.

### Panel administratora

Panel jest na serwerze gry pod adresem `/admin` (lokalnie http://localhost:2567/admin). Pokazuje mecze online, które trwają i które się odbyły: mapę, tryb, liczbę graczy, początek i przebieg. Imion i adresów graczy nie zapisujemy, a jazda solo nie trafia na serwer.

Administrator loguje się kodem z e-maila. Pierwszego dodaje `ADMIN_EMAIL` przy starcie serwera, a kolejnych dodaje się i usuwa w panelu. Ten sam adres z `ADMIN_EMAIL` jest dodawany tylko raz, więc usunięty administrator nie wraca po restarcie.

Mecze i administratorzy są w bazie PostgreSQL z `DATABASE_URL`. Tabele serwer tworzy sam. Gdy baza nie odpowiada, mecze toczą się dalej, tylko nie trafiają do dziennika.

### Wdrożenie

Coolify wdraża obie aplikacje po każdym scaleniu do `main`. Żeby zmiana testów lub dokumentacji niczego nie budowała, a zmiana samego wyglądu nie restartowała serwera gry, wpisz w **Watch Paths** (kolejność ma znaczenie):

```text
# web
src/**
public/**
index.html
package.json
package-lock.json
tsconfig.json
vite.config.ts
.dockerignore
docker/web.Dockerfile
docker/nginx.conf.template
!src/server/**
!**/*.test.ts
!**/*.md

# game
src/core/**
src/net/**
src/server/**
public/assets/world/**
package.json
package-lock.json
tsconfig.json
vite.server.config.ts
.dockerignore
docker/game.Dockerfile
!**/*.test.ts
!**/*.md
```

## Aplikacja na telefon

Gra jest też aplikacją na iOS i Androida (`ios/`, `android/`), opakowaną przez [Capacitor](https://capacitorjs.com). Wszystkie pliki są w środku, więc jazda solo działa bez internetu.

„Graj przez hotspot” łączy 2–3 telefony bez internetu, także iPhone'a z Androidem: jedna osoba włącza hotspot, pozostałe łączą się z nim jak z Wi-Fi, a gospodarz tworzy pokój. Miasto liczy wtedy telefon gospodarza, na tych samych zasadach co serwer (`src/net/MatchRoom.ts`). Gra gospodarza pojawia się na liście u znajomych, a gdyby jej tam nie było, wpisują adres z jego ekranu. Gdy gospodarz wyjdzie, mecz się kończy.

„Graj online” działa w aplikacji tak samo jak w przeglądarce, na tym samym serwerze, więc w jednym pokoju mogą być gracze z obu. Link i kod QR z poczekalni otwierają grę w przeglądarce, a w aplikacji wpisuje się kod pokoju. Adresy aplikacja dostaje przy budowaniu: skopiuj `mobile.env.example` do `mobile.env` (plik zostaje na Twoim komputerze) i wpisz `GAME_SERVER_URL` oraz `GAME_PAGE_URL`, bez nich `npm run mobile:sync` się zatrzyma. Zmiana `PROTOCOL_VERSION` wymaga nowej wersji aplikacji, bo starsza nie wejdzie już na serwer.

```bash
npm run mobile:ios       # buduje grę i otwiera projekt w Xcode
npm run mobile:android   # buduje grę i otwiera projekt w Android Studio
npm run mobile:sync      # sama gra do obu projektów, po każdej zmianie w kodzie
npx tsx tools/mobile/icons.ts   # ikony z logo zapisanego w index.html
```

Potrzebne są Node 24, Xcode 26 lub nowszy i Android Studio z SDK 37. Na własnym iPhonie Xcode wymaga wybrania swojego konta w „Signing & Capabilities”. Identyfikator `com.rattletown.app` można zmienić tylko przed pierwszą publikacją w sklepach.

Przed każdym wydaniem zwiększ numer builda, ten sam na obu platformach: `CURRENT_PROJECT_VERSION` w projekcie iOS (dwa miejsca) i `versionCode` w `android/app/build.gradle`. Numer nie może się powtórzyć w sklepach. Potem zbuduj wszystko naraz:

```bash
npm run mobile:build
```

Pliki trafiają do `builds/` w głównym folderze repozytorium, także przy budowaniu z worktree. Git ten katalog pomija, a nazwy mówią, co jest w środku:

- `rattletown-1.0.0-build5.aab`: do wgrania w Google Play Console,
- `rattletown-1.0.0-build5.apk`: do instalacji bezpośrednio na telefonie z Androidem,
- `rattletown-1.0.0-build5.xcarchive`: do TestFlight, przez konto dodane w Xcode:

```bash
xcodebuild -exportArchive -archivePath builds/rattletown-1.0.0-build5.xcarchive -exportOptionsPlist ios/TestFlight.plist -exportPath builds/export -allowProvisioningUpdates
```

Pliki na Androida podpisuje klucz do przesyłania, który leży poza repozytorium. W `~/.gradle/gradle.properties` wpisz `RATTLETOWN_UPLOAD_STORE_FILE` (pełna ścieżka), `RATTLETOWN_UPLOAD_STORE_PASSWORD`, `RATTLETOWN_UPLOAD_KEY_ALIAS` i `RATTLETOWN_UPLOAD_KEY_PASSWORD`. Google Play podpisuje grę własnym kluczem, więc wersji ze sklepu i z pliku APK nie da się zainstalować jednej na drugiej: najpierw trzeba odinstalować poprzednią.

Przeglądarka w aplikacji nie umie przyjmować połączeń, więc robi to kod natywny: `LanPlugin.swift` i `LanPlugin.java`, oba według `src/lan/lanPlugin.ts` (TCP, port 25670, wyszukiwanie przez Bonjour). Emulator Androida dołączy do gry w symulatorze iOS pod adresem `10.0.2.2`.

### Pełna wersja i reklamy

Aplikacja jest darmowa i ma reklamy: pełnoekranową po co trzeciej skończonej zmianie, nigdy w trakcie jazdy ani w grze ze znajomymi. Jednorazowy zakup „Pełna wersja” wyłącza reklamy i odblokowuje dodatkowe misje. W przeglądarce nie ma ani reklam, ani zakupu.

Zakup jest w `src/store/`, reklamy w `src/ads/`, a ich zasady w `src/core/store` i `src/core/ads`. Gra pamięta zakup bez internetu, a przy każdym starcie pyta o niego sklep, więc zwrot pieniędzy go cofa. Wtyczki to `@capgo/native-purchases` (StoreKit 2 i Google Play Billing) i `@capgo/capacitor-admob` (Google AdMob ze zgodą na reklamy). Aplikacja nie prosi o śledzenie na iOS.

W kodzie są testowe identyfikatory reklam Google, które nic nie zarabiają. Przed publikacją w sklepach:

1. App Store Connect i Google Play Console: dodaj produkt jednorazowy (na iOS „Non-Consumable”) o identyfikatorze `com.rattletown.app.full_version` i ustaw cenę. Gra pokazuje cenę ze sklepu.
2. AdMob: dodaj obie aplikacje, w każdej jednostkę pełnoekranową, a w „Prywatność i wiadomości” wiadomość dla Europy.
3. Identyfikatory jednostek wpisz w `src/ads/adPlugin.ts`, a aplikacji w `ios/App/App/Info.plist` (`GADApplicationIdentifier`) i `android/app/src/main/res/values/strings.xml` (`admob_app_id`).
4. W obu sklepach zaznacz w ankietach prywatności, że aplikacja ma reklamy, i podaj adres polityki prywatności.

Budowanie map i dodawanie elementów świata: [public/assets/world/README.md](public/assets/world/README.md).

Zasady pracy i komendy weryfikacji: [CLAUDE.md](CLAUDE.md).
