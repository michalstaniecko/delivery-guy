import type { WorldTexts } from './worldTexts';

export const cs: WorldTexts = {
  depot: 'Sklad',
  climates: { dolina: 'Zelená města', pustynia: 'Poušť', zima: 'Zima' },
  cities: {
    'zielona-dolina': {
      name: 'Zelené Údolí',
      description: 'Malé městečko s řekou uprostřed. Všude je blízko.',
      places: {
        A: 'Pekárna',
        B: 'Škola',
        C: 'Květinářství',
        D: 'Pizzerie',
        E: 'Dům paní Růženy',
        F: 'Dílna',
      },
    },
    zakole: {
      name: 'Říční Ohyb',
      description: 'Velké město u řeky. Adresy jsou daleko od sebe.',
      places: {
        A: 'Radnice',
        B: 'Antikvariát',
        C: 'Loděnice',
        D: 'Maják',
        E: 'Stáje',
        F: 'Mlýn',
        G: 'Kino',
        H: 'Lékárna',
      },
    },
    'rudy-kanion': {
      name: 'Rudý Kaňon',
      description: 'Hornické městečko rozdělené kaňonem. Přes vodu vedou jen mosty.',
      places: {
        A: 'Důl',
        B: 'Observatoř',
        C: 'Saloon',
        D: 'Motel',
        E: 'Studna',
        F: 'Kovárna',
        G: 'Ranč',
      },
    },
    'slona-oaza': {
      name: 'Solná Oáza',
      description: 'Město kolem slaného jezera. Všechny cesty vedou na okružní.',
      places: {
        A: 'Karavana',
        B: 'Bazar',
        C: 'Letiště',
        D: 'Solnice',
        E: 'Čajovna',
        F: 'Velbloudí farma',
        G: 'Palác',
        H: 'Hrnčíř',
      },
    },
    'sniezna-przelecz': {
      name: 'Sněžný Průsmyk',
      description: 'Horská vesnice u klikaté silnice. Zkratka přes sníh zpomaluje.',
      places: {
        A: 'Horská chata',
        B: 'Vlek',
        C: 'Kaple',
        D: 'Hájovna',
        E: 'Pila',
        F: 'Pošta',
        G: 'Kluziště',
      },
    },
    'lodowa-zatoka': {
      name: 'Ledová Zátoka',
      description: 'Největší město, s přístavem a hrází na ostrov.',
      places: {
        A: 'Maják',
        B: 'Radnice',
        C: 'Rybí trh',
        D: 'Muzeum',
        E: 'Zimní stadion',
        F: 'Elektrárna',
        G: 'Nádraží',
        H: 'Loděnice',
        I: 'Nemocnice',
      },
    },
  },
  missions: {
    'zielona-dolina-1': {
      name: 'První den',
      brief: 'Tři balíky pro dobrý začátek. Zastav na růžovém poli a předej balík.',
    },
    'zielona-dolina-2': {
      name: 'Sklo paní Růženy',
      brief: 'Paní Růžena a pizzerie čekají na skleničky. Jeď tak, aby dojely celé.',
    },
    'zielona-dolina-3': {
      name: 'Celé městečko',
      brief: 'Všechny adresy najednou. Naplánuj si, co vzít na první jízdu.',
    },
    'zielona-dolina-bonus': {
      name: 'Trhový den',
      brief: 'Celé okolí se sjelo na trh. Šest balíků, přeplněné ulice a méně času.',
    },
    'zakole-1': {
      name: 'Severní břeh',
      brief: 'Čtyři adresy na severu města. Dlouhé rovinky, ale málo mostů.',
    },
    'zakole-2': {
      name: 'Léky do lékárny',
      brief: 'Ampulky nemají rády otřesy. Vyhýbej se ostatním autům.',
    },
    'zakole-3': { name: 'Velká směna', brief: 'Osm balíků na všechny konce města.' },
    'zakole-bonus': {
      name: 'Dopravní špička',
      brief: 'Všichni jedou z práce domů a ty máš osm křehkých balíků.',
    },
    'rudy-kanion-1': {
      name: 'Západní břeh',
      brief: 'Balíky pro důl a okolí. Písek zpomaluje stejně jako tráva.',
    },
    'rudy-kanion-2': {
      name: 'Dynamit',
      brief: 'Důl si objednal dynamit a kovárna střelný prach. I jedna nehoda je hodně.',
    },
    'rudy-kanion-3': {
      name: 'Zlatá horečka',
      brief: 'Někdo našel zlato a všichni najednou potřebují lopaty. Sedm adres.',
    },
    'rudy-kanion-bonus': {
      name: 'Poslední dostavník',
      brief: 'Sedm balíků, než zapadne slunce. Tady se počítá každá vteřina.',
    },
    'slona-oaza-1': {
      name: 'Kolem jezera',
      brief: 'Čtyři adresy blízko jezera. Po okružní dojedeš všude.',
    },
    'slona-oaza-2': {
      name: 'Hliněné džbány',
      brief: 'Hrnčíř posílá nové džbány na okraj města. Křehké a drahé.',
    },
    'slona-oaza-3': {
      name: 'Velký bazar',
      brief: 'Bazar dnes otevírá a ulice už jsou plné. Osm adres.',
    },
    'slona-oaza-bonus': {
      name: 'Karavana',
      brief: 'Osm křehkých balíků a nejhorší provoz v poušti.',
    },
    'sniezna-przelecz-1': { name: 'Před vánicí', brief: 'Čtyři balíky, než cestu zasype sníh.' },
    'sniezna-przelecz-2': {
      name: 'Vánoční ozdoby',
      brief: 'Skleněné ozdoby pro chatu a kapli. Serpentiny svádějí ke spěchu.',
    },
    'sniezna-przelecz-3': { name: 'Štědrý den', brief: 'Sedm dárků, od kluziště až k vleku.' },
    'sniezna-przelecz-bonus': {
      name: 'Prodloužený víkend',
      brief: 'Všichni jedou na lyže. Sedm balíků v koloně na serpentinách.',
    },
    'lodowa-zatoka-1': { name: 'Přístav', brief: 'Pět balíků kolem zátoky. K majáku vede hráz.' },
    'lodowa-zatoka-2': {
      name: 'Vakcíny',
      brief: 'Nemocnice, nádraží a stadion čekají na vakcíny. Krabice vydrží nejvýš dvě nehody.',
    },
    'lodowa-zatoka-3': {
      name: 'Poslední směna',
      brief: 'Devět adres v největším městě. Po této směně budeš znát každou ulici.',
    },
    'lodowa-zatoka-bonus': {
      name: 'Mistr kurýrů',
      brief: 'Devět křehkých balíků, plné ulice, málo času. Jen pro nejlepší.',
    },
  },
};
