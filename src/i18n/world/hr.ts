import type { WorldTexts } from './worldTexts';

export const hr: WorldTexts = {
  depot: 'Skladište',
  climates: { dolina: 'Zeleni gradovi', pustynia: 'Pustinja', zima: 'Zima' },
  cities: {
    'zielona-dolina': {
      name: 'Zelena Dolina',
      description: 'Mali gradić s rijekom u sredini. Sve je blizu.',
      places: {
        A: 'Pekara',
        B: 'Škola',
        C: 'Cvjećarnica',
        D: 'Pizzeria',
        E: 'Kuća gospođe Ruže',
        F: 'Radionica',
      },
    },
    zakole: {
      name: 'Riječni Zavoj',
      description: 'Velik grad uz rijeku. Adrese su daleko jedna od druge.',
      places: {
        A: 'Vijećnica',
        B: 'Antikvarijat',
        C: 'Brodogradilište',
        D: 'Svjetionik',
        E: 'Konjušnica',
        F: 'Mlin',
        G: 'Kino',
        H: 'Ljekarna',
      },
    },
    'rudy-kanion': {
      name: 'Crveni Kanjon',
      description: 'Rudarski gradić presječen kanjonom. Preko vode vode samo mostovi.',
      places: {
        A: 'Rudnik',
        B: 'Zvjezdarnica',
        C: 'Saloon',
        D: 'Motel',
        E: 'Zdenac',
        F: 'Kovačnica',
        G: 'Ranč',
      },
    },
    'slona-oaza': {
      name: 'Slana Oaza',
      description: 'Grad oko slanog jezera. Sve ceste vode na obilaznicu.',
      places: {
        A: 'Karavana',
        B: 'Bazar',
        C: 'Zračna luka',
        D: 'Solana',
        E: 'Čajana',
        F: 'Farma deva',
        G: 'Palača',
        H: 'Lončar',
      },
    },
    'sniezna-przelecz': {
      name: 'Snježni Prijevoj',
      description: 'Planinsko selo uz krivudavu cestu. Prečac kroz snijeg usporava.',
      places: {
        A: 'Planinarski dom',
        B: 'Žičara',
        C: 'Kapelica',
        D: 'Lugarnica',
        E: 'Pilana',
        F: 'Pošta',
        G: 'Klizalište',
      },
    },
    'lodowa-zatoka': {
      name: 'Ledeni Zaljev',
      description: 'Najveći grad, s lukom i nasipom do otoka.',
      places: {
        A: 'Svjetionik',
        B: 'Vijećnica',
        C: 'Ribarnica',
        D: 'Muzej',
        E: 'Ledena dvorana',
        F: 'Elektrana',
        G: 'Kolodvor',
        H: 'Brodogradilište',
        I: 'Bolnica',
      },
    },
  },
  missions: {
    'zielona-dolina-1': {
      name: 'Prvi dan',
      brief: 'Tri paketa za dobar početak. Zaustavi se na ružičastom polju i predaj paket.',
    },
    'zielona-dolina-2': {
      name: 'Čaše gospođe Ruže',
      brief: 'Gospođa Ruža i pizzeria čekaju čaše. Vozi tako da stignu čitave.',
    },
    'zielona-dolina-3': {
      name: 'Cijeli gradić',
      brief: 'Sve adrese odjednom. Isplaniraj što ćeš ponijeti u prvoj turi.',
    },
    'zielona-dolina-bonus': {
      name: 'Sajmeni dan',
      brief: 'Cijeli je kraj došao na sajam. Šest paketa, pune ulice i manje vremena.',
    },
    'zakole-1': {
      name: 'Sjeverna obala',
      brief: 'Četiri adrese na sjeveru grada. Dugi ravni dijelovi, ali malo mostova.',
    },
    'zakole-2': {
      name: 'Lijekovi za ljekarnu',
      brief: 'Ampule ne vole udarce. Izbjegavaj druge aute.',
    },
    'zakole-3': { name: 'Velika smjena', brief: 'Osam paketa na sve krajeve grada.' },
    'zakole-bonus': {
      name: 'Prometna gužva',
      brief: 'Svi se vraćaju s posla, a ti imaš osam lomljivih paketa.',
    },
    'rudy-kanion-1': {
      name: 'Zapadna obala',
      brief: 'Paketi za rudnik i okolicu. Pijesak usporava jednako kao trava.',
    },
    'rudy-kanion-2': {
      name: 'Dinamit',
      brief: 'Rudnik je naručio dinamit, a kovačnica barut. I jedan sudar već je mnogo.',
    },
    'rudy-kanion-3': {
      name: 'Zlatna groznica',
      brief: 'Netko je našao zlato i svi odjednom trebaju lopate. Sedam adresa.',
    },
    'rudy-kanion-bonus': {
      name: 'Posljednja kočija',
      brief: 'Sedam paketa prije zalaska sunca. Ovdje se broji svaka sekunda.',
    },
    'slona-oaza-1': {
      name: 'Oko jezera',
      brief: 'Četiri adrese blizu jezera. Obilaznicom stižeš svuda.',
    },
    'slona-oaza-2': {
      name: 'Glineni vrčevi',
      brief: 'Lončar šalje nove vrčeve na rubove grada. Lomljivi i skupi.',
    },
    'slona-oaza-3': {
      name: 'Veliki bazar',
      brief: 'Bazar se danas otvara, a ulice su već pune. Osam adresa.',
    },
    'slona-oaza-bonus': {
      name: 'Karavana',
      brief: 'Osam lomljivih paketa i najgori promet u pustinji.',
    },
    'sniezna-przelecz-1': {
      name: 'Prije mećave',
      brief: 'Četiri paketa prije nego što snijeg zatrpa cestu.',
    },
    'sniezna-przelecz-2': {
      name: 'Kuglice za bor',
      brief: 'Staklene kuglice za dom i kapelicu. Serpentine mame na žurbu.',
    },
    'sniezna-przelecz-3': { name: 'Badnjak', brief: 'Sedam darova, od klizališta sve do žičare.' },
    'sniezna-przelecz-bonus': {
      name: 'Produženi vikend',
      brief: 'Svi idu na skijanje. Sedam paketa u koloni na serpentinama.',
    },
    'lodowa-zatoka-1': {
      name: 'Luka',
      brief: 'Pet paketa oko zaljeva. Do svjetionika vodi nasip.',
    },
    'lodowa-zatoka-2': {
      name: 'Cjepiva',
      brief: 'Bolnica, kolodvor i dvorana čekaju cjepiva. Kutije podnose najviše dva sudara.',
    },
    'lodowa-zatoka-3': {
      name: 'Posljednja smjena',
      brief: 'Devet adresa u najvećem gradu. Nakon ove smjene znat ćeš svaku ulicu.',
    },
    'lodowa-zatoka-bonus': {
      name: 'Majstor dostavljač',
      brief: 'Devet lomljivih paketa, pune ulice, malo vremena. Samo za najbolje.',
    },
  },
};
