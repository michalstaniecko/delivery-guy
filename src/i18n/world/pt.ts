import type { WorldTexts } from './worldTexts';

export const pt: WorldTexts = {
  depot: 'Armazém',
  climates: { dolina: 'Cidades verdes', pustynia: 'Deserto', zima: 'Inverno' },
  cities: {
    'zielona-dolina': {
      name: 'Vale Verde',
      description: 'Uma vila pequena com um rio no meio. Tudo fica perto.',
      places: {
        A: 'Padaria',
        B: 'Escola',
        C: 'Florista',
        D: 'Pizzaria',
        E: 'Casa da dona Rosa',
        F: 'Oficina',
      },
    },
    zakole: {
      name: 'Curva do Rio',
      description: 'Uma cidade grande à beira do rio. As moradas ficam longe umas das outras.',
      places: {
        A: 'Câmara municipal',
        B: 'Antiquário',
        C: 'Estaleiro',
        D: 'Farol',
        E: 'Cavalariça',
        F: 'Moinho',
        G: 'Cinema',
        H: 'Farmácia',
      },
    },
    'rudy-kanion': {
      name: 'Desfiladeiro Vermelho',
      description: 'Uma vila mineira cortada por um desfiladeiro. Só as pontes atravessam a água.',
      places: {
        A: 'Mina',
        B: 'Observatório',
        C: 'Saloon',
        D: 'Motel',
        E: 'Poço',
        F: 'Ferraria',
        G: 'Rancho',
      },
    },
    'slona-oaza': {
      name: 'Oásis Salgado',
      description: 'Uma cidade à volta de um lago salgado. Todos os caminhos vão dar à circular.',
      places: {
        A: 'Caravana',
        B: 'Bazar',
        C: 'Aeroporto',
        D: 'Salina',
        E: 'Casa de chá',
        F: 'Quinta de camelos',
        G: 'Palácio',
        H: 'Oleiro',
      },
    },
    'sniezna-przelecz': {
      name: 'Passo Nevado',
      description: 'Uma aldeia de montanha numa estrada sinuosa. O atalho pela neve abranda.',
      places: {
        A: 'Abrigo',
        B: 'Teleférico',
        C: 'Capela',
        D: 'Casa florestal',
        E: 'Serração',
        F: 'Correios',
        G: 'Ringue de gelo',
      },
    },
    'lodowa-zatoka': {
      name: 'Baía Gelada',
      description: 'A maior cidade, com um porto e um dique até à ilha.',
      places: {
        A: 'Farol',
        B: 'Câmara municipal',
        C: 'Mercado do peixe',
        D: 'Museu',
        E: 'Pavilhão de gelo',
        F: 'Central elétrica',
        G: 'Estação',
        H: 'Estaleiro',
        I: 'Hospital',
      },
    },
  },
  missions: {
    'zielona-dolina-1': {
      name: 'Primeiro dia',
      brief: 'Três encomendas para começar bem. Para na zona cor-de-rosa para entregar uma.',
    },
    'zielona-dolina-2': {
      name: 'Os copos da dona Rosa',
      brief:
        'A dona Rosa e a pizzaria estão à espera de copos. Conduz de forma a chegarem inteiros.',
    },
    'zielona-dolina-3': {
      name: 'A vila toda',
      brief: 'Todas as moradas de uma vez. Planeia o que levar na primeira viagem.',
    },
    'zielona-dolina-bonus': {
      name: 'Dia de mercado',
      brief: 'Toda a região veio ao mercado. Seis encomendas, ruas cheias e menos tempo.',
    },
    'zakole-1': {
      name: 'Margem norte',
      brief: 'Quatro moradas no norte da cidade. Retas longas, mas poucas pontes.',
    },
    'zakole-2': {
      name: 'Remédios para a farmácia',
      brief: 'As ampolas não gostam de solavancos. Desvia-te dos outros carros.',
    },
    'zakole-3': {
      name: 'O grande turno',
      brief: 'Oito encomendas para todos os cantos da cidade.',
    },
    'zakole-bonus': {
      name: 'Hora de ponta',
      brief: 'Toda a gente volta do trabalho e tu levas oito encomendas frágeis.',
    },
    'rudy-kanion-1': {
      name: 'Margem oeste',
      brief: 'Encomendas para a mina e os vizinhos. A areia abranda tanto como a relva.',
    },
    'rudy-kanion-2': {
      name: 'Dinamite',
      brief: 'A mina encomendou dinamite e a ferraria pólvora. Um só acidente já é muito.',
    },
    'rudy-kanion-3': {
      name: 'Corrida ao ouro',
      brief: 'Alguém encontrou ouro e todos precisam de pás ao mesmo tempo. Sete moradas.',
    },
    'rudy-kanion-bonus': {
      name: 'A última diligência',
      brief: 'Sete encomendas antes do pôr do sol. Aqui conta cada segundo.',
    },
    'slona-oaza-1': {
      name: 'À volta do lago',
      brief: 'Quatro moradas perto do lago. Pela circular chegas a todo o lado.',
    },
    'slona-oaza-2': {
      name: 'Jarros de barro',
      brief: 'O oleiro envia jarros novos para os extremos da cidade. Frágeis e caros.',
    },
    'slona-oaza-3': {
      name: 'O grande bazar',
      brief: 'O bazar abre hoje e as ruas já estão cheias. Oito moradas.',
    },
    'slona-oaza-bonus': {
      name: 'Caravana',
      brief: 'Oito encomendas frágeis e o pior trânsito do deserto.',
    },
    'sniezna-przelecz-1': {
      name: 'Antes do nevão',
      brief: 'Quatro encomendas antes que a neve tape a estrada.',
    },
    'sniezna-przelecz-2': {
      name: 'Bolas de Natal',
      brief: 'Bolas de vidro para o abrigo e a capela. As curvas convidam à pressa.',
    },
    'sniezna-przelecz-3': {
      name: 'Véspera de Natal',
      brief: 'Sete presentes, do ringue de gelo até ao teleférico.',
    },
    'sniezna-przelecz-bonus': {
      name: 'Fim de semana prolongado',
      brief: 'Toda a gente vai esquiar. Sete encomendas num engarrafamento nas curvas.',
    },
    'lodowa-zatoka-1': {
      name: 'O porto',
      brief: 'Cinco encomendas à volta da baía. Um dique leva até ao farol.',
    },
    'lodowa-zatoka-2': {
      name: 'Vacinas',
      brief:
        'O hospital, a estação e o pavilhão esperam vacinas. As caixas aguentam no máximo dois acidentes.',
    },
    'lodowa-zatoka-3': {
      name: 'O último turno',
      brief: 'Nove moradas na maior cidade. Depois deste turno conhecerás todas as ruas.',
    },
    'lodowa-zatoka-bonus': {
      name: 'Mestre dos estafetas',
      brief: 'Nove encomendas frágeis, ruas cheias, pouco tempo. Só para os melhores.',
    },
  },
};
