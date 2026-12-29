import type { WorldTexts } from './worldTexts';

export const en: WorldTexts = {
  depot: 'Warehouse',
  climates: { dolina: 'Green towns', pustynia: 'Desert', zima: 'Winter' },
  cities: {
    'zielona-dolina': {
      name: 'Green Valley',
      description: 'A small town with a river in the middle. Everything is close.',
      places: {
        A: 'Bakery',
        B: 'School',
        C: 'Flower shop',
        D: 'Pizzeria',
        E: "Mrs Rose's house",
        F: 'Workshop',
      },
    },
    zakole: {
      name: 'Riverbend',
      description: 'A big city on a river. The addresses are far apart.',
      places: {
        A: 'Town hall',
        B: 'Antique shop',
        C: 'Shipyard',
        D: 'Lighthouse',
        E: 'Stables',
        F: 'Mill',
        G: 'Cinema',
        H: 'Pharmacy',
      },
    },
    'rudy-kanion': {
      name: 'Red Canyon',
      description: 'A mining town cut by a canyon. Only the bridges lead across the water.',
      places: {
        A: 'Mine',
        B: 'Observatory',
        C: 'Saloon',
        D: 'Motel',
        E: 'Well',
        F: 'Smithy',
        G: 'Ranch',
      },
    },
    'slona-oaza': {
      name: 'Salt Oasis',
      description: 'A city around a salt lake. All roads lead to the ring road.',
      places: {
        A: 'Caravan',
        B: 'Bazaar',
        C: 'Airport',
        D: 'Salt works',
        E: 'Tea house',
        F: 'Camel farm',
        G: 'Palace',
        H: 'Potter',
      },
    },
    'sniezna-przelecz': {
      name: 'Snowy Pass',
      description: 'A mountain village on a winding road. The shortcut through the snow is slow.',
      places: {
        A: 'Mountain hut',
        B: 'Ski lift',
        C: 'Chapel',
        D: "Ranger's lodge",
        E: 'Sawmill',
        F: 'Post office',
        G: 'Ice rink',
      },
    },
    'lodowa-zatoka': {
      name: 'Ice Bay',
      description: 'The biggest city, with a port and a causeway to an island.',
      places: {
        A: 'Lighthouse',
        B: 'Town hall',
        C: 'Fish market',
        D: 'Museum',
        E: 'Ice arena',
        F: 'Power station',
        G: 'Station',
        H: 'Shipyard',
        I: 'Hospital',
      },
    },
  },
  missions: {
    'zielona-dolina-1': {
      name: 'First day',
      brief: 'Three parcels to get you going. Stop on the pink field to hand over a parcel.',
    },
    'zielona-dolina-2': {
      name: "Mrs Rose's glasses",
      brief:
        'Mrs Rose and the pizzeria are waiting for glasses. Drive so that they arrive in one piece.',
    },
    'zielona-dolina-3': {
      name: 'The whole town',
      brief: 'All the addresses at once. Plan what to take on the first run.',
    },
    'zielona-dolina-bonus': {
      name: 'Market day',
      brief: 'Everyone around has come to the market. Six parcels, crowded streets and less time.',
    },
    'zakole-1': {
      name: 'North bank',
      brief: 'Four addresses in the north of the city. Long straights, but few bridges.',
    },
    'zakole-2': {
      name: 'Medicine for the pharmacy',
      brief: 'Ampoules do not like bumps. Keep away from other cars.',
    },
    'zakole-3': { name: 'The big shift', brief: 'Eight parcels to all ends of the city.' },
    'zakole-bonus': {
      name: 'Rush hour',
      brief: 'Everyone is driving home from work, and you have eight fragile parcels.',
    },
    'rudy-kanion-1': {
      name: 'West bank',
      brief: 'Parcels for the mine and its neighbours. Sand slows you down just like grass.',
    },
    'rudy-kanion-2': {
      name: 'Dynamite',
      brief: 'The mine ordered dynamite, and the smithy gunpowder. Even one crash is a lot.',
    },
    'rudy-kanion-3': {
      name: 'Gold rush',
      brief: 'Someone found gold, and now everybody needs a shovel. Seven addresses.',
    },
    'rudy-kanion-bonus': {
      name: 'The last stagecoach',
      brief: 'Seven parcels before the sun goes down. Every second counts here.',
    },
    'slona-oaza-1': {
      name: 'Around the lake',
      brief: 'Four addresses close to the lake. The ring road takes you everywhere.',
    },
    'slona-oaza-2': {
      name: 'Clay jugs',
      brief: 'The potter is sending fresh jugs to the edges of the city. Fragile and expensive.',
    },
    'slona-oaza-3': {
      name: 'The great bazaar',
      brief: 'The bazaar opens today, and the streets are already full. Eight addresses.',
    },
    'slona-oaza-bonus': {
      name: 'Caravan',
      brief: 'Eight fragile parcels and the worst traffic in the desert.',
    },
    'sniezna-przelecz-1': {
      name: 'Before the blizzard',
      brief: 'Four parcels before the road is snowed under.',
    },
    'sniezna-przelecz-2': {
      name: 'Christmas baubles',
      brief: 'Glass baubles for the hut and the chapel. The hairpins tempt you to hurry.',
    },
    'sniezna-przelecz-3': {
      name: 'Christmas Eve',
      brief: 'Seven presents, from the ice rink all the way to the ski lift.',
    },
    'sniezna-przelecz-bonus': {
      name: 'Long weekend',
      brief: 'Everyone is going skiing. Seven parcels in a traffic jam on the hairpins.',
    },
    'lodowa-zatoka-1': {
      name: 'Port',
      brief: 'Five parcels around the bay. A causeway leads to the lighthouse.',
    },
    'lodowa-zatoka-2': {
      name: 'Vaccines',
      brief:
        'The hospital, the station and the arena are waiting for vaccines. The boxes survive two crashes at most.',
    },
    'lodowa-zatoka-3': {
      name: 'The last shift',
      brief: 'Nine addresses in the biggest city. After this shift you will know every street.',
    },
    'lodowa-zatoka-bonus': {
      name: 'Master courier',
      brief: 'Nine fragile parcels, full streets, little time. Only for the best.',
    },
  },
};
