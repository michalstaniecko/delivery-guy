import type { WorldTexts } from './worldTexts';

export const fr: WorldTexts = {
  depot: 'Entrepôt',
  climates: { dolina: 'Villes vertes', pustynia: 'Désert', zima: 'Hiver' },
  cities: {
    'zielona-dolina': {
      name: 'Vallée Verte',
      description: 'Une petite ville traversée par une rivière. Tout est proche.',
      places: {
        A: 'Boulangerie',
        B: 'École',
        C: 'Fleuriste',
        D: 'Pizzeria',
        E: 'Maison de Mme Rose',
        F: 'Garage',
      },
    },
    zakole: {
      name: 'Le Méandre',
      description:
        'Une grande ville au bord du fleuve. Les adresses sont loin les unes des autres.',
      places: {
        A: 'Mairie',
        B: 'Antiquaire',
        C: 'Chantier naval',
        D: 'Phare',
        E: 'Écurie',
        F: 'Moulin',
        G: 'Cinéma',
        H: 'Pharmacie',
      },
    },
    'rudy-kanion': {
      name: 'Canyon Rouge',
      description: "Une ville minière coupée par un canyon. Seuls les ponts traversent l'eau.",
      places: {
        A: 'Mine',
        B: 'Observatoire',
        C: 'Saloon',
        D: 'Motel',
        E: 'Puits',
        F: 'Forge',
        G: 'Ranch',
      },
    },
    'slona-oaza': {
      name: 'Oasis Salée',
      description: "Une ville autour d'un lac salé. Toutes les routes mènent au périphérique.",
      places: {
        A: 'Caravane',
        B: 'Bazar',
        C: 'Aéroport',
        D: 'Saline',
        E: 'Salon de thé',
        F: 'Élevage de chameaux',
        G: 'Palais',
        H: 'Potier',
      },
    },
    'sniezna-przelecz': {
      name: 'Col Enneigé',
      description:
        'Un village de montagne sur une route sinueuse. Le raccourci par la neige ralentit.',
      places: {
        A: 'Refuge',
        B: 'Téléski',
        C: 'Chapelle',
        D: 'Maison forestière',
        E: 'Scierie',
        F: 'Poste',
        G: 'Patinoire',
      },
    },
    'lodowa-zatoka': {
      name: 'Baie de Glace',
      description: "La plus grande ville, avec un port et une digue vers l'île.",
      places: {
        A: 'Phare',
        B: 'Mairie',
        C: 'Marché aux poissons',
        D: 'Musée',
        E: 'Palais de glace',
        F: 'Centrale électrique',
        G: 'Gare',
        H: 'Chantier naval',
        I: 'Hôpital',
      },
    },
  },
  missions: {
    'zielona-dolina-1': {
      name: 'Premier jour',
      brief: 'Trois colis pour bien commencer. Arrête-toi sur la zone rose pour remettre un colis.',
    },
    'zielona-dolina-2': {
      name: 'Les verres de Mme Rose',
      brief: "Mme Rose et la pizzeria attendent des verres. Conduis pour qu'ils arrivent entiers.",
    },
    'zielona-dolina-3': {
      name: 'Toute la ville',
      brief: 'Toutes les adresses à la fois. Prévois quoi emporter au premier trajet.',
    },
    'zielona-dolina-bonus': {
      name: 'Jour de marché',
      brief: 'Toute la région est venue au marché. Six colis, des rues bondées et moins de temps.',
    },
    'zakole-1': {
      name: 'Rive nord',
      brief: 'Quatre adresses au nord de la ville. De longues lignes droites, mais peu de ponts.',
    },
    'zakole-2': {
      name: 'Médicaments',
      brief: "Les ampoules n'aiment pas les secousses. Évite les autres voitures.",
    },
    'zakole-3': { name: 'La grande tournée', brief: 'Huit colis aux quatre coins de la ville.' },
    'zakole-bonus': {
      name: 'Heure de pointe',
      brief: 'Tout le monde rentre du travail, et toi, tu as huit colis fragiles.',
    },
    'rudy-kanion-1': {
      name: 'Rive ouest',
      brief: "Des colis pour la mine et ses voisins. Le sable ralentit autant que l'herbe.",
    },
    'rudy-kanion-2': {
      name: 'Dynamite',
      brief:
        "La mine a commandé de la dynamite et la forge de la poudre. Un seul accident, c'est déjà beaucoup.",
    },
    'rudy-kanion-3': {
      name: "Ruée vers l'or",
      brief: "Quelqu'un a trouvé de l'or et tout le monde veut une pelle. Sept adresses.",
    },
    'rudy-kanion-bonus': {
      name: 'La dernière diligence',
      brief: 'Sept colis avant le coucher du soleil. Ici, chaque seconde compte.',
    },
    'slona-oaza-1': {
      name: 'Autour du lac',
      brief: 'Quatre adresses près du lac. Le périphérique mène partout.',
    },
    'slona-oaza-2': {
      name: "Cruches d'argile",
      brief: 'Le potier envoie des cruches neuves aux abords de la ville. Fragiles et chères.',
    },
    'slona-oaza-3': {
      name: 'Le grand bazar',
      brief: "Le bazar ouvre aujourd'hui et les rues sont déjà pleines. Huit adresses.",
    },
    'slona-oaza-bonus': {
      name: 'Caravane',
      brief: 'Huit colis fragiles et la pire circulation du désert.',
    },
    'sniezna-przelecz-1': {
      name: 'Avant le blizzard',
      brief: 'Quatre colis avant que la neige ne recouvre la route.',
    },
    'sniezna-przelecz-2': {
      name: 'Boules de Noël',
      brief:
        'Des boules en verre pour le refuge et la chapelle. Les lacets donnent envie de foncer.',
    },
    'sniezna-przelecz-3': {
      name: 'Réveillon de Noël',
      brief: "Sept cadeaux, de la patinoire jusqu'au téléski.",
    },
    'sniezna-przelecz-bonus': {
      name: 'Long week-end',
      brief: 'Tout le monde part au ski. Sept colis dans les bouchons des lacets.',
    },
    'lodowa-zatoka-1': {
      name: 'Le port',
      brief: 'Cinq colis autour de la baie. Une digue mène au phare.',
    },
    'lodowa-zatoka-2': {
      name: 'Vaccins',
      brief:
        "L'hôpital, la gare et le palais de glace attendent des vaccins. Les boîtes supportent au plus deux accidents.",
    },
    'lodowa-zatoka-3': {
      name: 'La dernière tournée',
      brief: 'Neuf adresses dans la plus grande ville. Ensuite, tu connaîtras chaque rue.',
    },
    'lodowa-zatoka-bonus': {
      name: 'Maître livreur',
      brief: 'Neuf colis fragiles, des rues pleines, peu de temps. Réservé aux meilleurs.',
    },
  },
};
