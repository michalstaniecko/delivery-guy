import type { WorldTexts } from './worldTexts';

export const it: WorldTexts = {
  depot: 'Magazzino',
  climates: { dolina: 'Città verdi', pustynia: 'Deserto', zima: 'Inverno' },
  cities: {
    'zielona-dolina': {
      name: 'Valle Verde',
      description: 'Una cittadina con un fiume nel mezzo. È tutto vicino.',
      places: {
        A: 'Panificio',
        B: 'Scuola',
        C: 'Fioraio',
        D: 'Pizzeria',
        E: 'Casa della signora Rosa',
        F: 'Officina',
      },
    },
    zakole: {
      name: 'Ansa del Fiume',
      description: 'Una grande città sul fiume. Gli indirizzi sono lontani tra loro.',
      places: {
        A: 'Municipio',
        B: 'Antiquario',
        C: 'Cantiere navale',
        D: 'Faro',
        E: 'Scuderia',
        F: 'Mulino',
        G: 'Cinema',
        H: 'Farmacia',
      },
    },
    'rudy-kanion': {
      name: 'Canyon Rosso',
      description:
        "Una cittadina di minatori divisa da un canyon. Solo i ponti attraversano l'acqua.",
      places: {
        A: 'Miniera',
        B: 'Osservatorio',
        C: 'Saloon',
        D: 'Motel',
        E: 'Pozzo',
        F: 'Fucina',
        G: 'Ranch',
      },
    },
    'slona-oaza': {
      name: 'Oasi Salata',
      description:
        'Una città intorno a un lago salato. Tutte le strade portano alla circonvallazione.',
      places: {
        A: 'Carovana',
        B: 'Bazar',
        C: 'Aeroporto',
        D: 'Salina',
        E: 'Sala da tè',
        F: 'Allevamento di cammelli',
        G: 'Palazzo',
        H: 'Vasaio',
      },
    },
    'sniezna-przelecz': {
      name: 'Passo Nevoso',
      description:
        'Un villaggio di montagna su una strada tortuosa. La scorciatoia nella neve rallenta.',
      places: {
        A: 'Rifugio',
        B: 'Skilift',
        C: 'Cappella',
        D: 'Casa forestale',
        E: 'Segheria',
        F: 'Posta',
        G: 'Pista di ghiaccio',
      },
    },
    'lodowa-zatoka': {
      name: 'Baia di Ghiaccio',
      description: "La città più grande, con un porto e una diga fino all'isola.",
      places: {
        A: 'Faro',
        B: 'Municipio',
        C: 'Mercato del pesce',
        D: 'Museo',
        E: 'Palaghiaccio',
        F: 'Centrale elettrica',
        G: 'Stazione',
        H: 'Cantiere navale',
        I: 'Ospedale',
      },
    },
  },
  missions: {
    'zielona-dolina-1': {
      name: 'Il primo giorno',
      brief: 'Tre pacchi per iniziare bene. Fermati sulla zona rosa per consegnare un pacco.',
    },
    'zielona-dolina-2': {
      name: 'I bicchieri della signora Rosa',
      brief:
        'La signora Rosa e la pizzeria aspettano dei bicchieri. Guida in modo che arrivino interi.',
    },
    'zielona-dolina-3': {
      name: 'Tutta la cittadina',
      brief: 'Tutti gli indirizzi insieme. Pianifica cosa portare nel primo giro.',
    },
    'zielona-dolina-bonus': {
      name: 'Giorno di mercato',
      brief: 'Tutti i dintorni sono venuti al mercato. Sei pacchi, strade affollate e meno tempo.',
    },
    'zakole-1': {
      name: 'Riva nord',
      brief: 'Quattro indirizzi a nord della città. Lunghi rettilinei, ma pochi ponti.',
    },
    'zakole-2': {
      name: 'Medicine per la farmacia',
      brief: 'Le fiale non amano gli scossoni. Evita le altre auto.',
    },
    'zakole-3': { name: 'Il grande turno', brief: 'Otto pacchi in ogni angolo della città.' },
    'zakole-bonus': {
      name: 'Ora di punta',
      brief: 'Tutti tornano dal lavoro e tu hai otto pacchi fragili.',
    },
    'rudy-kanion-1': {
      name: 'Riva ovest',
      brief: "Pacchi per la miniera e dintorni. La sabbia rallenta proprio come l'erba.",
    },
    'rudy-kanion-2': {
      name: 'Dinamite',
      brief:
        'La miniera ha ordinato dinamite e la fucina polvere da sparo. Anche un solo incidente è tanto.',
    },
    'rudy-kanion-3': {
      name: "Febbre dell'oro",
      brief: "Qualcuno ha trovato l'oro e tutti vogliono subito una pala. Sette indirizzi.",
    },
    'rudy-kanion-bonus': {
      name: "L'ultima diligenza",
      brief: 'Sette pacchi prima del tramonto. Qui conta ogni secondo.',
    },
    'slona-oaza-1': {
      name: 'Intorno al lago',
      brief: 'Quattro indirizzi vicino al lago. La circonvallazione porta ovunque.',
    },
    'slona-oaza-2': {
      name: "Brocche d'argilla",
      brief: 'Il vasaio spedisce brocche nuove ai margini della città. Fragili e costose.',
    },
    'slona-oaza-3': {
      name: 'Il grande bazar',
      brief: 'Il bazar apre oggi e le strade sono già piene. Otto indirizzi.',
    },
    'slona-oaza-bonus': {
      name: 'Carovana',
      brief: 'Otto pacchi fragili e il peggior traffico del deserto.',
    },
    'sniezna-przelecz-1': {
      name: 'Prima della bufera',
      brief: 'Quattro pacchi prima che la neve copra la strada.',
    },
    'sniezna-przelecz-2': {
      name: 'Palline di Natale',
      brief: 'Palline di vetro per il rifugio e la cappella. I tornanti invitano a correre.',
    },
    'sniezna-przelecz-3': {
      name: 'Vigilia di Natale',
      brief: 'Sette regali, dalla pista di ghiaccio fino allo skilift.',
    },
    'sniezna-przelecz-bonus': {
      name: 'Ponte festivo',
      brief: 'Tutti vanno a sciare. Sette pacchi in coda sui tornanti.',
    },
    'lodowa-zatoka-1': {
      name: 'Il porto',
      brief: 'Cinque pacchi intorno alla baia. Una diga porta al faro.',
    },
    'lodowa-zatoka-2': {
      name: 'Vaccini',
      brief:
        "L'ospedale, la stazione e il palaghiaccio aspettano i vaccini. Le scatole resistono al massimo a due incidenti.",
    },
    'lodowa-zatoka-3': {
      name: "L'ultimo turno",
      brief: 'Nove indirizzi nella città più grande. Dopo questo turno conoscerai ogni strada.',
    },
    'lodowa-zatoka-bonus': {
      name: 'Maestro dei corrieri',
      brief: 'Nove pacchi fragili, strade piene, poco tempo. Solo per i migliori.',
    },
  },
};
