# Delivery Guy

Izometryczna gra 2D w przeglądarce (Phaser 4 + TypeScript + Vite).

```bash
npm install
npm run dev      # http://localhost:5173
```

Wybierz mapę i auto, a potem rozwieź wszystkie paczki przed końcem zmiany: zatrzymaj się na polu adresu, żeby oddać paczkę, a po kolejne paczki wróć do magazynu, także zanim auto będzie puste.

| Auto      | Prędkość | Paczki | Trawa         |
| --------- | -------- | ------ | ------------- |
| Sportowe  | 125 km/h | 2      | mocno zwalnia |
| Terenowe  | 91 km/h  | 3      | nie zwalnia   |
| Dostawcze | 74 km/h  | 6      | zwalnia       |

Parametry aut są w `src/core/car/carSpec.ts`, a ładowność w `src/core/car/vehicles.ts`. Auta i mapy są strojone razem: po zmianie jednego sprawdź czasy pozostałych.

Sterowanie: **↑** gaz, **↓** hamulec / wsteczny, **← →** skręt, **spacja** hamulec ręczny (zarzuca tyłem w zakręcie), **R** od nowa, **Esc** pauza i menu. Zasady są też w grze, na ekranie „Jak grać”.

Panel dewelopera (**T** albo „Opcje”) zmienia tempo gry, kamerę i parametry aut w trakcie jazdy. Zmiany zostają w tej przeglądarce do przywrócenia domyślnych i nie liczą się do rekordu, a „Kopiuj zmiany” daje listę wartości do wpisania na stałe. Suwaki są w `src/core/tuning/tuning.ts`.

Opcje i rekord zapisują się w przeglądarce (`localStorage`).

Budowanie map i dodawanie elementów świata: [public/assets/world/README.md](public/assets/world/README.md).

Zasady pracy i komendy weryfikacji: [CLAUDE.md](CLAUDE.md).
