import type { WorldTexts } from './worldTexts';

export const es: WorldTexts = {
  depot: 'Almacén',
  climates: { dolina: 'Ciudades verdes', pustynia: 'Desierto', zima: 'Invierno' },
  cities: {
    'zielona-dolina': {
      name: 'Valle Verde',
      description: 'Un pueblo pequeño con un río en medio. Todo queda cerca.',
      places: {
        A: 'Panadería',
        B: 'Escuela',
        C: 'Floristería',
        D: 'Pizzería',
        E: 'Casa de doña Rosa',
        F: 'Taller',
      },
    },
    zakole: {
      name: 'El Meandro',
      description: 'Una gran ciudad junto al río. Las direcciones están lejos unas de otras.',
      places: {
        A: 'Ayuntamiento',
        B: 'Anticuario',
        C: 'Astillero',
        D: 'Faro',
        E: 'Cuadras',
        F: 'Molino',
        G: 'Cine',
        H: 'Farmacia',
      },
    },
    'rudy-kanion': {
      name: 'Cañón Rojo',
      description: 'Un pueblo minero partido por un cañón. Solo los puentes cruzan el agua.',
      places: {
        A: 'Mina',
        B: 'Observatorio',
        C: 'Saloon',
        D: 'Motel',
        E: 'Pozo',
        F: 'Herrería',
        G: 'Rancho',
      },
    },
    'slona-oaza': {
      name: 'Oasis Salado',
      description: 'Una ciudad alrededor de un lago salado. Todos los caminos llevan a la ronda.',
      places: {
        A: 'Caravana',
        B: 'Bazar',
        C: 'Aeropuerto',
        D: 'Salinas',
        E: 'Salón de té',
        F: 'Granja de camellos',
        G: 'Palacio',
        H: 'Alfarero',
      },
    },
    'sniezna-przelecz': {
      name: 'Puerto Nevado',
      description: 'Un pueblo de montaña en una carretera con curvas. El atajo por la nieve frena.',
      places: {
        A: 'Refugio',
        B: 'Telesilla',
        C: 'Capilla',
        D: 'Casa forestal',
        E: 'Aserradero',
        F: 'Correos',
        G: 'Pista de hielo',
      },
    },
    'lodowa-zatoka': {
      name: 'Bahía Helada',
      description: 'La ciudad más grande, con puerto y un dique hasta la isla.',
      places: {
        A: 'Faro',
        B: 'Ayuntamiento',
        C: 'Lonja',
        D: 'Museo',
        E: 'Palacio de hielo',
        F: 'Central eléctrica',
        G: 'Estación',
        H: 'Astillero',
        I: 'Hospital',
      },
    },
  },
  missions: {
    'zielona-dolina-1': {
      name: 'Primer día',
      brief: 'Tres paquetes para empezar bien. Párate en la zona rosa para entregar un paquete.',
    },
    'zielona-dolina-2': {
      name: 'Las copas de doña Rosa',
      brief: 'Doña Rosa y la pizzería esperan unas copas. Conduce para que lleguen enteras.',
    },
    'zielona-dolina-3': {
      name: 'Todo el pueblo',
      brief: 'Todas las direcciones a la vez. Planifica qué llevar en el primer viaje.',
    },
    'zielona-dolina-bonus': {
      name: 'Día de mercado',
      brief: 'Toda la comarca ha venido al mercado. Seis paquetes, calles llenas y menos tiempo.',
    },
    'zakole-1': {
      name: 'Orilla norte',
      brief: 'Cuatro direcciones al norte de la ciudad. Rectas largas, pero pocos puentes.',
    },
    'zakole-2': {
      name: 'Medicinas para la farmacia',
      brief: 'A las ampollas no les gustan los golpes. Esquiva a los demás coches.',
    },
    'zakole-3': {
      name: 'El gran turno',
      brief: 'Ocho paquetes por todos los rincones de la ciudad.',
    },
    'zakole-bonus': {
      name: 'Hora punta',
      brief: 'Todos vuelven del trabajo y tú llevas ocho paquetes frágiles.',
    },
    'rudy-kanion-1': {
      name: 'Orilla oeste',
      brief: 'Paquetes para la mina y sus vecinos. La arena frena igual que la hierba.',
    },
    'rudy-kanion-2': {
      name: 'Dinamita',
      brief: 'La mina ha pedido dinamita y la herrería, pólvora. Un solo choque ya es mucho.',
    },
    'rudy-kanion-3': {
      name: 'Fiebre del oro',
      brief: 'Alguien ha encontrado oro y todos necesitan palas a la vez. Siete direcciones.',
    },
    'rudy-kanion-bonus': {
      name: 'La última diligencia',
      brief: 'Siete paquetes antes de que se ponga el sol. Aquí cuenta cada segundo.',
    },
    'slona-oaza-1': {
      name: 'Alrededor del lago',
      brief: 'Cuatro direcciones cerca del lago. Por la ronda llegas a todas partes.',
    },
    'slona-oaza-2': {
      name: 'Jarras de barro',
      brief: 'El alfarero envía jarras nuevas a las afueras. Frágiles y caras.',
    },
    'slona-oaza-3': {
      name: 'El gran bazar',
      brief: 'El bazar abre hoy y las calles ya están llenas. Ocho direcciones.',
    },
    'slona-oaza-bonus': {
      name: 'Caravana',
      brief: 'Ocho paquetes frágiles y el peor tráfico del desierto.',
    },
    'sniezna-przelecz-1': {
      name: 'Antes de la ventisca',
      brief: 'Cuatro paquetes antes de que la nieve cubra la carretera.',
    },
    'sniezna-przelecz-2': {
      name: 'Bolas de Navidad',
      brief: 'Bolas de cristal para el refugio y la capilla. Las curvas invitan a correr.',
    },
    'sniezna-przelecz-3': {
      name: 'Nochebuena',
      brief: 'Siete regalos, desde la pista de hielo hasta el telesilla.',
    },
    'sniezna-przelecz-bonus': {
      name: 'Puente festivo',
      brief: 'Todos van a esquiar. Siete paquetes en un atasco entre curvas.',
    },
    'lodowa-zatoka-1': {
      name: 'El puerto',
      brief: 'Cinco paquetes alrededor de la bahía. Un dique lleva hasta el faro.',
    },
    'lodowa-zatoka-2': {
      name: 'Vacunas',
      brief:
        'El hospital, la estación y el palacio de hielo esperan vacunas. Las cajas aguantan como mucho dos choques.',
    },
    'lodowa-zatoka-3': {
      name: 'El último turno',
      brief: 'Nueve direcciones en la ciudad más grande. Después conocerás todas las calles.',
    },
    'lodowa-zatoka-bonus': {
      name: 'Maestro mensajero',
      brief: 'Nueve paquetes frágiles, calles llenas y poco tiempo. Solo para los mejores.',
    },
  },
};
