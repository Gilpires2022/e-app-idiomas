// Conteúdo do curso. Para acrescentar uma lição, copia um bloco e altera os dados.
//
// Tipos de exercício:
//   choice  - escolher a tradução/resposta certa entre opções
//   listen  - ouvir uma frase e escolher o texto certo
//   order   - ordenar palavras para formar a frase
//   match   - ligar palavras aos seus pares
//   speak   - dizer uma frase em voz alta

const COURSES = {
  en: {
    name: 'Inglês',
    flag: '🇬🇧',
    lang: 'en',
    partner: { name: 'Emma', skin: '#f1c7a5', hair: '#6b4226' },
    units: [
      {
        id: 'en-u1',
        title: 'Unidade 1 · Cumprimentos',
        lessons: [
          {
            id: 'en-u1-l1',
            title: 'Olá!',
            exercises: [
              {
                type: 'choice',
                prompt: 'Como se diz "Olá" em inglês?',
                options: ['Hello', 'Goodbye', 'Thanks', 'Sorry'],
                answer: 'Hello',
              },
              {
                type: 'choice',
                prompt: 'Como se diz "Adeus" em inglês?',
                options: ['Please', 'Goodbye', 'Good night', 'Yes'],
                answer: 'Goodbye',
              },
              {
                type: 'listen',
                prompt: 'Ouve e escolhe a frase que ouviste.',
                say: 'Good morning!',
                options: ['Good night', 'Good morning', 'Good evening'],
                answer: 'Good morning',
              },
              {
                type: 'order',
                prompt: 'Ordena as palavras para dizer "Bom dia".',
                words: ['morning', 'Good'],
                answer: 'Good morning',
              },
              {
                type: 'match',
                prompt: 'Liga cada palavra à sua tradução.',
                pairs: [
                  ['Hello', 'Olá'],
                  ['Goodbye', 'Adeus'],
                  ['Thank you', 'Obrigado'],
                  ['Please', 'Por favor'],
                ],
              },
              {
                type: 'order',
                prompt: 'Ordena as palavras para dizer "Estou bem".',
                words: ['fine', 'am', 'I'],
                answer: 'I am fine',
              },
              {
                type: 'choice',
                prompt: 'Alguém pergunta "How are you?" e estás bem. O que respondes?',
                options: ['Good night', 'I am fine, thank you', 'Goodbye'],
                answer: 'I am fine, thank you',
              },
              {
                type: 'speak',
                prompt: 'Diz em voz alta a frase abaixo.',
                say: 'Good morning',
              },
            ],
          },
        ],
      },
    ],
  },
};

// Conversas com o avatar. Cada passo tem uma fala do avatar e palavras que dão a resposta como certa.
const SCENARIOS = {
  en: [
    {
      id: 'en-hotel',
      title: 'No hotel',
      steps: [
        {
          say: 'Good evening! Welcome to the Sunrise Hotel. Do you have a reservation?',
          hints: ['yes', 'no', 'reservation', 'booked'],
          example: 'Yes, I have a reservation.',
          retry: 'Sorry, I did not understand. Do you have a reservation?',
        },
        {
          say: 'Great. What is your name?',
          hints: ['my name is', 'i am', 'i m', 'name is'],
          example: 'My name is Gilberto.',
          retry: 'Sorry? What is your name?',
        },
        {
          say: 'How many nights will you stay?',
          hints: ['night', 'nights', 'one', 'two', 'three', 'days'],
          example: 'Two nights, please.',
          retry: 'Sorry, how many nights will you stay?',
        },
      ],
      closing: 'Perfect, thank you! Here is your key. Room 204 is on the second floor. Have a nice stay!',
    },
  ],
};
