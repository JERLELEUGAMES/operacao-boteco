export const CARAMELO = {
  hp: 125,
  speed: 8, // tiles per second
  damage: 18,
  interval: 0.9,
  rest: 14,
};

export const POWERS = {
  cooldown: 20,
  stoneDamage: 100,
  heal: 120,
  boostDuration: 6,
  boostRate: 1.5,
};

export const TASK_BONUSES = {
  sinuca: {
    name: 'De tabela',
    description: 'A primeira Pedra contra uma fila também atinge o segundo adversário com metade do dano base.',
    action: 'pedra',
    fraction: 0.5,
  },
  futebol: {
    name: 'Camisa 1',
    description: 'O Caramelo defende os dois primeiros golpes sem perder vida.',
    action: 'caramelo',
    saves: 2,
  },
  chope: {
    name: 'Saideira',
    description: 'A primeira Rodada acelera as torres por 8 segundos em vez de 6.',
    action: 'rodada',
    duration: 8,
  },
} as const;
