import type { WorldTexts } from './worldTexts';

export const de: WorldTexts = {
  depot: 'Lager',
  climates: { dolina: 'Grüne Städte', pustynia: 'Wüste', zima: 'Winter' },
  cities: {
    'zielona-dolina': {
      name: 'Grüntal',
      description: 'Ein Städtchen mit einem Fluss in der Mitte. Alles liegt nah beieinander.',
      places: {
        A: 'Bäckerei',
        B: 'Schule',
        C: 'Blumenladen',
        D: 'Pizzeria',
        E: 'Haus von Frau Rosa',
        F: 'Werkstatt',
      },
    },
    zakole: {
      name: 'Flussbogen',
      description: 'Eine große Stadt am Fluss. Die Adressen liegen weit auseinander.',
      places: {
        A: 'Rathaus',
        B: 'Antiquariat',
        C: 'Werft',
        D: 'Leuchtturm',
        E: 'Reitstall',
        F: 'Mühle',
        G: 'Kino',
        H: 'Apotheke',
      },
    },
    'rudy-kanion': {
      name: 'Roter Canyon',
      description:
        'Ein Bergbaustädtchen, geteilt durch einen Canyon. Übers Wasser führen nur Brücken.',
      places: {
        A: 'Mine',
        B: 'Sternwarte',
        C: 'Saloon',
        D: 'Motel',
        E: 'Brunnen',
        F: 'Schmiede',
        G: 'Ranch',
      },
    },
    'slona-oaza': {
      name: 'Salzoase',
      description: 'Eine Stadt um einen Salzsee. Alle Wege führen zur Ringstraße.',
      places: {
        A: 'Karawane',
        B: 'Basar',
        C: 'Flughafen',
        D: 'Saline',
        E: 'Teehaus',
        F: 'Kamelfarm',
        G: 'Palast',
        H: 'Töpferei',
      },
    },
    'sniezna-przelecz': {
      name: 'Schneepass',
      description: 'Ein Bergdorf an einer kurvigen Straße. Die Abkürzung durch den Schnee bremst.',
      places: {
        A: 'Berghütte',
        B: 'Skilift',
        C: 'Kapelle',
        D: 'Forsthaus',
        E: 'Sägewerk',
        F: 'Post',
        G: 'Eisbahn',
      },
    },
    'lodowa-zatoka': {
      name: 'Eisbucht',
      description: 'Die größte Stadt, mit einem Hafen und einem Damm zur Insel.',
      places: {
        A: 'Leuchtturm',
        B: 'Rathaus',
        C: 'Fischmarkt',
        D: 'Museum',
        E: 'Eishalle',
        F: 'Kraftwerk',
        G: 'Bahnhof',
        H: 'Werft',
        I: 'Krankenhaus',
      },
    },
  },
  missions: {
    'zielona-dolina-1': {
      name: 'Der erste Tag',
      brief: 'Drei Pakete für den Anfang. Halte auf dem rosa Feld, um ein Paket zu übergeben.',
    },
    'zielona-dolina-2': {
      name: 'Gläser für Frau Rosa',
      brief: 'Frau Rosa und die Pizzeria warten auf Gläser. Fahr so, dass sie heil ankommen.',
    },
    'zielona-dolina-3': {
      name: 'Das ganze Städtchen',
      brief: 'Alle Adressen auf einmal. Überleg dir, was du auf die erste Tour mitnimmst.',
    },
    'zielona-dolina-bonus': {
      name: 'Markttag',
      brief:
        'Die ganze Gegend ist zum Markt gekommen. Sechs Pakete, volle Straßen und weniger Zeit.',
    },
    'zakole-1': {
      name: 'Nordufer',
      brief: 'Vier Adressen im Norden der Stadt. Lange Geraden, aber wenige Brücken.',
    },
    'zakole-2': {
      name: 'Medizin für die Apotheke',
      brief: 'Ampullen mögen keine Stöße. Weich den anderen Autos aus.',
    },
    'zakole-3': { name: 'Die große Schicht', brief: 'Acht Pakete an alle Enden der Stadt.' },
    'zakole-bonus': {
      name: 'Stoßzeit',
      brief: 'Alle fahren von der Arbeit nach Hause, und du hast acht zerbrechliche Pakete.',
    },
    'rudy-kanion-1': {
      name: 'Westufer',
      brief: 'Pakete für die Mine und ihre Nachbarn. Sand bremst genauso wie Gras.',
    },
    'rudy-kanion-2': {
      name: 'Dynamit',
      brief: 'Die Mine hat Dynamit bestellt, die Schmiede Schießpulver. Schon ein Unfall ist viel.',
    },
    'rudy-kanion-3': {
      name: 'Goldrausch',
      brief: 'Jemand hat Gold gefunden, und alle brauchen sofort Schaufeln. Sieben Adressen.',
    },
    'rudy-kanion-bonus': {
      name: 'Die letzte Postkutsche',
      brief: 'Sieben Pakete vor Sonnenuntergang. Hier zählt jede Sekunde.',
    },
    'slona-oaza-1': {
      name: 'Rund um den See',
      brief: 'Vier Adressen nah am See. Die Ringstraße bringt dich überallhin.',
    },
    'slona-oaza-2': {
      name: 'Tonkrüge',
      brief: 'Die Töpferei schickt frische Krüge an den Stadtrand. Zerbrechlich und teuer.',
    },
    'slona-oaza-3': {
      name: 'Der große Basar',
      brief: 'Der Basar öffnet heute, und die Straßen sind schon voll. Acht Adressen.',
    },
    'slona-oaza-bonus': {
      name: 'Karawane',
      brief: 'Acht zerbrechliche Pakete und der schlimmste Verkehr der Wüste.',
    },
    'sniezna-przelecz-1': {
      name: 'Vor dem Schneesturm',
      brief: 'Vier Pakete, bevor die Straße zuschneit.',
    },
    'sniezna-przelecz-2': {
      name: 'Christbaumkugeln',
      brief: 'Glaskugeln für die Hütte und die Kapelle. Die Serpentinen verleiten zur Eile.',
    },
    'sniezna-przelecz-3': {
      name: 'Heiligabend',
      brief: 'Sieben Geschenke, von der Eisbahn bis hinauf zum Skilift.',
    },
    'sniezna-przelecz-bonus': {
      name: 'Langes Wochenende',
      brief: 'Alle fahren zum Skifahren. Sieben Pakete im Stau auf den Serpentinen.',
    },
    'lodowa-zatoka-1': {
      name: 'Hafen',
      brief: 'Fünf Pakete rund um die Bucht. Zum Leuchtturm führt ein Damm.',
    },
    'lodowa-zatoka-2': {
      name: 'Impfstoffe',
      brief:
        'Krankenhaus, Bahnhof und Eishalle warten auf Impfstoffe. Die Kisten überstehen höchstens zwei Unfälle.',
    },
    'lodowa-zatoka-3': {
      name: 'Die letzte Schicht',
      brief: 'Neun Adressen in der größten Stadt. Nach dieser Schicht kennst du jede Straße.',
    },
    'lodowa-zatoka-bonus': {
      name: 'Meisterkurier',
      brief: 'Neun zerbrechliche Pakete, volle Straßen, wenig Zeit. Nur für die Besten.',
    },
  },
};
