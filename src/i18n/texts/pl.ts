import { counted } from '../counted';

/** The first language of the game; all the others have to say the same things. */
export const pl = {
  parcels: counted('pl', { one: 'paczka', few: 'paczki', other: 'paczek' }),
  /** After "at most", so in the accusative. */
  collisions: counted('pl', { one: 'stłuczkę', few: 'stłuczki', other: 'stłuczek' }),

  common: {
    back: 'Wróć',
    menu: 'Menu',
    options: 'Opcje',
    howToPlay: 'Jak grać',
    missions: 'Misje',
    playOnline: 'Graj online',
    playNearby: 'Graj przez hotspot',
    fullVersion: 'Pełna wersja',
    backToDriving: 'Wróć do jazdy',
    again: 'Jeszcze raz',
    leaveRoom: 'Wyjdź z pokoju',
    points: 'Punkty',
    parcels: 'Paczki',
    best: 'Rekord',
    car: 'Auto',
    copied: 'Skopiowane',
    /** Name of a player who has not given any, followed by a number. */
    courier: 'Kurier',
    /** Marks what belongs to the player on a small label. */
    you: 'Ty',
    stars: (earned: number) => `Gwiazdki: ${earned} z 3`,
    partOf: (part: number, total: number) => `${part} z ${total}`,
    loadingCity: (percent: number) => `Ładowanie miasta… ${percent}%`,
    mapFailed: (map: string) => `Nie udało się wczytać mapy „${map}”.`,
  },

  start: {
    play: 'Graj',
    startShift: 'Zacznij zmianę',
    drive: 'Jedź',
    pitch: 'Rozwieź paczki pod wszystkie adresy i zdąż przed końcem zmiany.',
    freeDrivePitch:
      'Na tej mapie nie ma paczek ani zegara. Pojeździj po miasteczku, jak długo chcesz.',
    yourMission: 'Twoja misja',
    bonusMission: 'misja dodatkowa',
    missionOf: (number: number, total: number) => `misja ${number} z ${total}`,
    fragile: (collisions: string) => `Kruche paczki: znoszą najwyżej ${collisions}.`,
    toDeliver: 'Do rozwiezienia',
    shiftTime: 'Czas zmiany',
    bestWithCar: 'Rekord tym autem',
    noBest: 'brak',
  },

  pause: {
    title: 'Pauza',
    restart: 'Zacznij od nowa',
    startScreen: 'Ekran startowy',
  },

  result: {
    broken: 'Paczki się potłukły',
    complete: 'Wszystko dowiezione!',
    timeOver: 'Koniec czasu',
    cityFinished: (nextCity: string) => `Miasto zaliczone! Czeka na Ciebie ${nextCity}.`,
    campaignFinished: 'To było ostatnie miasto. Cała kampania zaliczona, gratulacje!',
    time: 'Czas',
    newBest: 'Nowy!',
    testDrive: 'Jazda ze zmienionymi ustawieniami nie liczy się do rekordów ani misji.',
    nextMission: 'Następna misja',
    changeCar: 'Zmień auto',
    breakdown: 'Skąd te punkty',
    deliveries: 'Dostawy',
    timeLeft: 'Zapas czasu',
    laneDriving: 'Jazda swoim pasem',
    fragileLimit: (collisions: string) => `Te paczki znoszą najwyżej ${collisions}.`,
    bestGrade: 'Najlepsza ocena!',
    thirdStar: (clock: string) => `Trzecia gwiazdka: dowieź komplet w ${clock}.`,
    secondStar: 'Druga gwiazdka: dowieź wszystkie paczki.',
    firstStar: (parcels: string) => `Pierwsza gwiazdka: dowieź ${parcels}.`,
  },

  missions: {
    finishFirst: (city: string) => `Najpierw zalicz: ${city}.`,
    finished: 'Zaliczone',
    inApp: 'W aplikacji',
    locked: 'Zablokowana',
  },

  vehicles: {
    sport: {
      name: 'Sportowe',
      character: 'Najszybsze, ale zarzuca tyłem w zakrętach, a trawa mocno je zwalnia.',
    },
    pickup: {
      name: 'Terenowe',
      character: 'Nie zwalnia na trawie, więc skraca drogę przez parki i łąki.',
    },
    van: {
      name: 'Dostawcze',
      character: 'Wolne i ciężkie, za to mieści najwięcej paczek i pewnie trzyma się drogi.',
    },
  },

  offences: {
    wrongWay: { name: 'Jazda pod prąd', warning: 'Jedziesz pod prąd' },
    onSidewalk: { name: 'Jazda po chodniku', warning: 'Jedziesz po chodniku' },
    collision: { name: 'Stłuczka', warning: 'Stłuczka' },
  },

  options: {
    language: 'Język (Language)',
    guidedTargets: 'Wskazywane adresy',
    guide: { all: 'Wszystkie', nearest: 'Najbliższy', off: 'Wyłączone' },
    sound: 'Dźwięk',
    soundLevel: { off: 'Bez dźwięku', quiet: 'Cicho', normal: 'Głośno' },
    distances: 'Odległość do adresu',
    steering: 'Skręcanie',
    touchSteering: { buttons: 'Przyciski', stick: 'Gałka' },
    controlsHint: 'Podpowiedź sterowania',
    fullscreen: 'Pełny ekran',
    adConsent: 'Zgoda na reklamy',
  },

  controls: {
    /** Drawn over the city while the player drives. */
    hint: '↑ gaz   ↓ hamulec / wsteczny   ← → skręt   Spacja ręczny',
    steerLeft: 'Skręt w lewo',
    steerRight: 'Skręt w prawo',
    handbrake: 'Hamulec ręczny',
    brakeAndReverse: 'Hamulec i wsteczny',
    accelerator: 'Gaz',
    stick: 'Gałka',
    /** Printed on the buttons under the right thumb, which are 76 px wide. */
    faces: { handbrake: 'Ręczny', brake: 'Hamulec', accelerator: 'Gaz' },
  },

  help: {
    yourShift: 'Twoja zmiana',
    mapAndFields: 'Mapa i pola',
    controls: 'Sterowanie',
    pointsAndStars: 'Punkty i gwiazdki',
    tips: 'Rady na trasę',
    steps: {
      start: (parcels: string) =>
        `Ruszasz z magazynu. Na wybrane auto wchodzi najwyżej ${parcels}.`,
      anyAddress: 'Jedź pod dowolny adres. Każda paczka pasuje do każdego adresu.',
      stop: 'Zatrzymaj się na różowym polu i poczekaj, aż pasek nad autem się zapełni.',
      reload:
        'Po kolejne paczki wróć na niebieskie pole magazynu. Nie musisz czekać, aż auto będzie puste.',
      clock: (duration: string) => `Zmiana trwa ${duration}. Zegar rusza dopiero razem z autem.`,
    },
    keys: {
      space: 'Spacja',
      accelerate: 'gaz',
      brake: 'hamulec, a po zatrzymaniu wsteczny',
      steer: 'skręt',
      handbrake: 'hamulec ręczny',
      pause: 'pauza i menu',
      restart: 'zmiana od nowa',
      stick: 'do wyboru w opcjach zamiast strzałek: auto skręca tam, gdzie ją wychylisz',
    },
    legend: {
      address: 'adres, który czeka na paczkę',
      depot: 'magazyn, w którym dobierasz paczki',
      served: 'adres już obsłużony',
      sampleAddress: 'Szkoła',
      distance: 'odległość do adresu w linii prostej',
      nameAndDistance: 'nazwa adresu i odległość w linii prostej',
      nearest: 'najbliższy adres, a przy pustym aucie magazyn',
      edgeMark:
        'pasek na krawędzi ekranu: w tę stronę jest adres, a im dłuższy pasek, tym bliżej. W grze online przy pasku jest też nazwa',
      map: 'Mapa',
      minimap:
        'ulice wokół Twojego auta, w rogu ekranu. Różowe kropki to adresy, największa to najbliższy, a niebieski domek to magazyn. Dalsze cele są na brzegu',
    },
    scoring: {
      perParcel: 'punktów za każdą paczkę',
      perSecondLeft: 'punktów za każdą sekundę zapasu, jeśli dowieziesz komplet',
      inLane: (metres: number) => `punkt za każde ${metres} m jazdy ulicą swoim pasem`,
      wrongWay: (seconds: number) => `za każde ${seconds} sekundy jazdy pod prąd`,
      onSidewalk: (seconds: number) => `za każde ${seconds} sekundy jazdy po chodniku`,
      collision: 'za wjechanie w inny pojazd',
      allParcels: 'wszystkie paczki',
      allParcelsIn: (clock: string) => `wszystkie paczki w ${clock}`,
    },
    advice: [
      'Trzymaj się prawej strony. Na wyprzedzanie masz chwilę bez kary.',
      'Trawą wolno jechać na skróty, ale nie zwalnia na niej tylko auto terenowe.',
      'Zaplanuj kursy tak, żeby każdy obejmował adresy po jednej stronie miasta.',
      'Zwolnij przed zakrętem. Przy dużej prędkości auto wpada w poślizg.',
      'Omijaj ściany i inne auta. Pogięta blacha trze o koła: auto jedzie wolniej i ściąga na bok.',
      'W ciasnym zakręcie skręć i pociągnij ręczny, a auto zarzuci tyłem.',
      'Zacznij hamować przed polem. Przejazd bez zatrzymania się nie liczy.',
    ],
  },

  purchase: {
    owned: 'Masz pełną wersję: bez reklam i z dodatkowymi misjami w każdym mieście.',
    buy: 'Kup',
    buyFor: (price: string) => `Kup za ${price}`,
    restore: 'Przywróć zakup',
    connecting: 'Łączymy się ze sklepem…',
    noAds: 'Bez reklam',
    moreMissions: 'Dodatkowe misje w każdym mieście',
    terms: 'Płacisz raz. Zakup działa na wszystkich urządzeniach z tym samym kontem sklepu.',
    outcomes: {
      cancelled: 'Zakup anulowany. Nic nie zapłacisz.',
      pending: 'Zakup czeka na potwierdzenie płatności. Pełna wersja włączy się sama.',
      nothingToRestore: 'Na tym koncie nie ma zakupu do przywrócenia.',
      failed: 'Nie udało się połączyć ze sklepem. Sprawdź internet i spróbuj ponownie.',
    },
  },

  hud: {
    deliveries: (delivered: number, total: number) => `Dostawy: ${delivered} z ${total}`,
    points: (points: number) => `Punkty: ${points}`,
    collisions: (count: number, limit: number) => `Stłuczki: ${count} (limit ${limit})`,
    pressToStart: (control: string) =>
      `Naciśnij ${control}, żeby ruszyć. Zegar ruszy razem z autem`,
    loading: 'Ładowanie paczek…',
    handingOver: 'Oddajesz paczkę…',
    empty: 'Auto puste. Wróć do magazynu po paczki',
    stop: 'Zatrzymaj się na różowym polu',
    stopToDeliver: 'Zatrzymaj się na różowym polu, żeby oddać paczkę',
    deliverOrLoad: 'Oddaj paczkę albo dobierz w magazynie',
    deliverOrLoadAtDepot: 'Oddaj paczkę na różowym polu albo dobierz paczki w magazynie',
  },

  match: {
    aboutToStart: 'Zaraz ruszacie',
    stopOnField: 'Zatrzymaj się na polu',
    deliverToOrder: 'Dowieź paczkę pod adres, na którym czeka zlecenie',
    friends: 'Koledzy',
    orders: 'Zlecenia',
    team: 'Razem',
    parcelsInCar: (onBoard: number, capacity: number) => `Paczki w aucie: ${onBoard} z ${capacity}`,
    friendsParcels: (name: string, onBoard: number) => `${name}, paczki w aucie: ${onBoard}`,
    delivered: 'Dostawa',
    deliveredCleanly: 'Dostawa z premią za czystą jazdę',
    missed: 'Zlecenie przepadło',
    menuNote: 'Gra toczy się dalej, bo jeżdżą w niej też inni.',
    reconnecting: 'Połączenie przerwane. Łączymy ponownie…',
  },

  modes: {
    title: 'Tryb',
    coop: {
      name: 'Wspólna zmiana',
      rules:
        'Zlecenia spływają na bieżąco, a wy zbieracie punkty razem. Wybierz zlecenie u góry ekranu, a inni zobaczą, że tam jedziesz.',
    },
    race: {
      name: 'Wyścig kurierów',
      rules: 'Te same zlecenia dla wszystkich. Punkty dostaje ten, kto dowiezie paczkę pierwszy.',
    },
  },

  entry: {
    join: 'Dołącz',
    joinGame: (name: string) => `Dołącz: ${name}`,
    roomCode: 'Kod pokoju',
    haveCode: 'Masz kod od znajomych?',
    inviteThem: 'Albo zaproś ich do siebie',
    connecting: 'Łączenie…',
    yourName: 'Twoje imię lub ksywka',
    createRoom: 'Utwórz pokój',
    map: 'Mapa',
    mapSizes: { small: 'mała', large: 'duża' },
    hotspotIntro:
      'Internet nie jest potrzebny. Jedna osoba włącza hotspot w ustawieniach telefonu, a pozostałe łączą się z nim jak ze zwykłym Wi-Fi.',
    gamesNearby: 'Gry w pobliżu',
    beHost: 'Albo zostań gospodarzem',
    searching: 'Szukamy gier w tej sieci…',
    hostAddress: 'Nie widać gry? Adres z telefonu gospodarza',
    wrongAddress: 'Adres to cztery liczby z kropkami, np. 172.20.10.1.',
    wrongCode: 'Kod pokoju ma sześć cyfr.',
    mapFailed: 'Nie udało się wczytać mapy. Spróbuj ponownie.',
  },

  lobby: {
    title: 'Poczekalnia',
    couriers: (present: number, most: number, map: string) =>
      `Kurierzy (${present} z ${most}), mapa ${map}`,
    start: 'Zacznij',
    waitingFor: (host: string) => `Czekamy, aż ${host} zacznie`,
    waitingForHost: 'Czekamy na gospodarza',
    hostIs: (host: string) => `Gospodarzem jest ${host}. Zostańcie w tej samej sieci Wi-Fi.`,
    /** `button` is the label that the friends look for on their phones. */
    inviteNearby: (host: string, button: string) =>
      `Na drugim telefonie otwórz „${button}” i wybierz grę „${host}”. Gdyby jej tam nie było, wpisz adres:`,
    copyLink: 'Kopiuj link',
    copyFailed: 'Nie udało się, podaj kod',
    qrCode: 'Kod QR z linkiem do pokoju',
    me: 'ty',
    host: 'gospodarz',
    returning: 'wraca…',
  },

  matchResult: {
    changeSetup: 'Zmień auta lub tryb',
    shiftOver: 'Koniec zmiany',
    yourPoints: 'Wasze punkty',
    delivered: 'Dowiezione',
    missed: 'Przepadło',
    couriers: 'Kurierzy',
    tie: 'Remis!',
    youWin: 'Wygrywasz!',
    wins: (name: string) => `Wygrywa ${name}`,
    points: (points: number) => `${points} pkt`,
  },

  onlineProblems: {
    unavailable: 'Gra online jest teraz niedostępna.',
    unreachable: 'Nie udało się połączyć z serwerem gry. Sprawdź internet i spróbuj ponownie.',
    misconfigured: 'Ta strona ma ustawiony zły adres serwera gry (GAME_SERVER_URL).',
    noSuchRoom: 'Nie ma pokoju z takim kodem. Sprawdź cyfry albo poproś o nowy kod.',
    seatGone: 'Twoje miejsce w pokoju przepadło, ale możesz dołączyć jeszcze raz.',
    full: 'W tym pokoju nie ma już miejsca.',
    outdated: 'Jest nowsza wersja gry. Odśwież stronę i spróbuj ponownie.',
    outdatedApp:
      'Ta wersja aplikacji nie pasuje do serwera gry. Zaktualizuj ją i spróbuj ponownie.',
    serverFull: 'Serwer ma teraz komplet pokoi. Spróbuj za kilka minut.',
    tooManyAttempts: 'Za dużo prób. Odczekaj minutę i spróbuj ponownie.',
    hostUnreachable:
      'Nie udało się połączyć z telefonem gospodarza. Sprawdź, czy oba telefony są w tej samej sieci.',
    cannotHost: 'Ten telefon nie może teraz zostać gospodarzem. Spróbuj ponownie za chwilę.',
    lost: 'Połączenie z pokojem zostało zerwane.',
  },

  tuning: {
    title: 'Panel dewelopera',
    close: 'Zamknij',
    wholeGame: 'Cała gra',
    driven: 'jedziesz',
    changedValues: 'Zmienione wartości',
    copy: 'Kopiuj zmiany',
    copyByHand: 'Zaznaczone, naciśnij Ctrl/⌘ + C',
    reset: 'Przywróć domyślne',
    resetOne: (label: string) => `${label}: przywróć domyślne`,
    defaultIs: (value: string) => `Domyślnie ${value}`,
    slider: (label: string) => `${label}, suwak`,
    noRecord: 'Przejazd ze zmienionymi wartościami nie liczy się do rekordu.',
    unchanged: 'Wszystkie wartości są domyślne.',
    was: (value: string) => `było ${value}`,
    pieces: 'szt.',
    knobs: {
      pace: 'Tempo jazdy',
      cameraHeight: 'Wysokość kamery',
      leadSeconds: 'Kamera wyprzedza auto o',
      speedZoomOut: 'Oddalenie przy prędkości',
      serviceSeconds: 'Postój przy paczce',
      trafficDensity: 'Gęstość ruchu ulicznego',
      maxForwardSpeed: 'Prędkość maksymalna',
      acceleration: 'Przyspieszenie',
      brakeDeceleration: 'Hamowanie',
      handbrakeDeceleration: 'Hamowanie ręcznym',
      steeringRate: 'Szybkość skrętu',
      frontGrip: 'Przyczepność przodu',
      rearGrip: 'Przyczepność tyłu',
      rearGripWithHandbrake: 'Przyczepność tyłu na ręcznym',
      slowGroundSpeedFactor: 'Prędkość na trawie (× limit)',
      collisionBounce: 'Odbicie od przeszkód',
      parcelCapacity: 'Ładowność (od nowej zmiany)',
    },
  },
};

export type Texts = typeof pl;
