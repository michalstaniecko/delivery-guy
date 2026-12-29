import type { WorldTexts } from './worldTexts';

export const nl: WorldTexts = {
  depot: 'Magazijn',
  climates: { dolina: 'Groene steden', pustynia: 'Woestijn', zima: 'Winter' },
  cities: {
    'zielona-dolina': {
      name: 'Groendal',
      description: 'Een stadje met een rivier in het midden. Alles is dichtbij.',
      places: {
        A: 'Bakkerij',
        B: 'School',
        C: 'Bloemist',
        D: 'Pizzeria',
        E: 'Huis van mevrouw Roos',
        F: 'Werkplaats',
      },
    },
    zakole: {
      name: 'Rivierbocht',
      description: 'Een grote stad aan de rivier. De adressen liggen ver uit elkaar.',
      places: {
        A: 'Stadhuis',
        B: 'Antiekwinkel',
        C: 'Scheepswerf',
        D: 'Vuurtoren',
        E: 'Manege',
        F: 'Molen',
        G: 'Bioscoop',
        H: 'Apotheek',
      },
    },
    'rudy-kanion': {
      name: 'Rode Kloof',
      description: 'Een mijnstadje, doorsneden door een kloof. Alleen bruggen gaan over het water.',
      places: {
        A: 'Mijn',
        B: 'Sterrenwacht',
        C: 'Saloon',
        D: 'Motel',
        E: 'Waterput',
        F: 'Smederij',
        G: 'Ranch',
      },
    },
    'slona-oaza': {
      name: 'Zoutoase',
      description: 'Een stad rond een zoutmeer. Alle wegen leiden naar de ringweg.',
      places: {
        A: 'Karavaan',
        B: 'Bazaar',
        C: 'Vliegveld',
        D: 'Zoutpan',
        E: 'Theehuis',
        F: 'Kamelenboerderij',
        G: 'Paleis',
        H: 'Pottenbakker',
      },
    },
    'sniezna-przelecz': {
      name: 'Sneeuwpas',
      description: 'Een bergdorp aan een kronkelweg. De kortere weg door de sneeuw remt af.',
      places: {
        A: 'Berghut',
        B: 'Skilift',
        C: 'Kapel',
        D: 'Boswachtershuis',
        E: 'Zagerij',
        F: 'Postkantoor',
        G: 'IJsbaan',
      },
    },
    'lodowa-zatoka': {
      name: 'IJsbaai',
      description: 'De grootste stad, met een haven en een dam naar het eiland.',
      places: {
        A: 'Vuurtoren',
        B: 'Stadhuis',
        C: 'Vismarkt',
        D: 'Museum',
        E: 'IJshal',
        F: 'Energiecentrale',
        G: 'Station',
        H: 'Scheepswerf',
        I: 'Ziekenhuis',
      },
    },
  },
  missions: {
    'zielona-dolina-1': {
      name: 'De eerste dag',
      brief: 'Drie pakketten om goed te beginnen. Stop op het roze vak om een pakket af te geven.',
    },
    'zielona-dolina-2': {
      name: 'De glazen van mevrouw Roos',
      brief: 'Mevrouw Roos en de pizzeria wachten op glazen. Rijd zo dat ze heel aankomen.',
    },
    'zielona-dolina-3': {
      name: 'Het hele stadje',
      brief: 'Alle adressen tegelijk. Bedenk wat je op de eerste rit meeneemt.',
    },
    'zielona-dolina-bonus': {
      name: 'Marktdag',
      brief:
        'De hele streek is naar de markt gekomen. Zes pakketten, volle straten en minder tijd.',
    },
    'zakole-1': {
      name: 'Noordoever',
      brief: 'Vier adressen in het noorden van de stad. Lange rechte wegen, maar weinig bruggen.',
    },
    'zakole-2': {
      name: 'Medicijnen voor de apotheek',
      brief: 'Ampullen houden niet van schokken. Ontwijk de andere auto’s.',
    },
    'zakole-3': {
      name: 'De grote dienst',
      brief: 'Acht pakketten naar alle uithoeken van de stad.',
    },
    'zakole-bonus': {
      name: 'Spitsuur',
      brief: 'Iedereen rijdt van het werk naar huis, en jij hebt acht breekbare pakketten.',
    },
    'rudy-kanion-1': {
      name: 'Westoever',
      brief: 'Pakketten voor de mijn en de buren. Zand remt net zo af als gras.',
    },
    'rudy-kanion-2': {
      name: 'Dynamiet',
      brief: 'De mijn bestelde dynamiet en de smederij buskruit. Eén botsing is al veel.',
    },
    'rudy-kanion-3': {
      name: 'Goudkoorts',
      brief: 'Iemand heeft goud gevonden en iedereen wil nu een schep. Zeven adressen.',
    },
    'rudy-kanion-bonus': {
      name: 'De laatste postkoets',
      brief: 'Zeven pakketten voordat de zon ondergaat. Hier telt elke seconde.',
    },
    'slona-oaza-1': {
      name: 'Rond het meer',
      brief: 'Vier adressen dicht bij het meer. Via de ringweg kom je overal.',
    },
    'slona-oaza-2': {
      name: 'Kruiken van klei',
      brief: 'De pottenbakker stuurt nieuwe kruiken naar de randen van de stad. Breekbaar en duur.',
    },
    'slona-oaza-3': {
      name: 'De grote bazaar',
      brief: 'De bazaar gaat vandaag open en de straten zijn al vol. Acht adressen.',
    },
    'slona-oaza-bonus': {
      name: 'Karavaan',
      brief: 'Acht breekbare pakketten en het ergste verkeer van de woestijn.',
    },
    'sniezna-przelecz-1': {
      name: 'Voor de sneeuwstorm',
      brief: 'Vier pakketten voordat de weg dichtsneeuwt.',
    },
    'sniezna-przelecz-2': {
      name: 'Kerstballen',
      brief: 'Glazen ballen voor de hut en de kapel. De haarspeldbochten verleiden je tot haast.',
    },
    'sniezna-przelecz-3': {
      name: 'Kerstavond',
      brief: 'Zeven cadeaus, van de ijsbaan helemaal tot de skilift.',
    },
    'sniezna-przelecz-bonus': {
      name: 'Lang weekend',
      brief: 'Iedereen gaat skiën. Zeven pakketten in de file op de haarspeldbochten.',
    },
    'lodowa-zatoka-1': {
      name: 'De haven',
      brief: 'Vijf pakketten rond de baai. Een dam leidt naar de vuurtoren.',
    },
    'lodowa-zatoka-2': {
      name: 'Vaccins',
      brief:
        'Het ziekenhuis, het station en de ijshal wachten op vaccins. De dozen overleven hooguit twee botsingen.',
    },
    'lodowa-zatoka-3': {
      name: 'De laatste dienst',
      brief: 'Negen adressen in de grootste stad. Na deze dienst ken je elke straat.',
    },
    'lodowa-zatoka-bonus': {
      name: 'Meesterkoerier',
      brief: 'Negen breekbare pakketten, volle straten, weinig tijd. Alleen voor de besten.',
    },
  },
};
