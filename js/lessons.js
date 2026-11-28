// Conteúdo do curso. Para acrescentar uma lição, copia um bloco e altera os dados.
//
// Tipos de exercício:
//   choice  - escolher a tradução/resposta certa entre opções
//   listen  - ouvir uma frase e escolher o texto certo
//   order   - ordenar palavras para formar a frase
//   match   - ligar palavras aos seus pares
//   write   - escrever a frase; é aceite se corresponder a uma das variantes em "accept"
//   speak   - dizer uma frase em voz alta
//
// Cada exercício tem também:
//   competency - área que avalia (ver COMPETENCIES)
//   difficulty - 1 (simples), 2 (médio) ou 3 (mais exigente); o diagnóstico começa pelos mais simples
//
// Estado do conteúdo:
//   Inglês: revisto pelo assistente. Antes de usar com a família, convém uma leitura de um falante nativo.
//   Francês e espanhol: primeiras lições escritas pelo assistente e ainda por validar por um falante nativo.

// Idiomas da app. "available: false" = ainda sem exercícios (aparece, mas não se pode escolher).
const LANGUAGES = [
  { code: 'en', name: 'Inglês', flag: 'EN', available: true },
  { code: 'es', name: 'Espanhol', flag: 'ES', available: true },
  { code: 'fr', name: 'Francês', flag: 'FR', available: true },
];

// Áreas avaliadas. "selfLabel" é o texto da autoavaliação, "note" aparece junto ao resultado quando é preciso.
const COMPETENCIES = [
  { id: 'listening', label: 'Compreensão oral', selfLabel: 'Compreender o que ouço' },
  { id: 'reading', label: 'Compreensão escrita', selfLabel: 'Compreender textos' },
  { id: 'vocabulary', label: 'Vocabulário', selfLabel: 'Memorizar e usar vocabulário' },
  { id: 'grammar', label: 'Gramática e construção de frases', selfLabel: 'Gramática e construção de frases' },
  { id: 'writing', label: 'Expressão escrita', selfLabel: 'Escrever' },
  {
    id: 'speaking',
    label: 'Expressão oral',
    selfLabel: 'Falar',
    note: 'Avalia-se se a frase foi dita corretamente. A pronúncia não recebe nota automática: o aluno grava a voz e compara com o modelo.',
  },
];

// Nível de referência do conteúdo atual (QECR/CEFR). Sobe quando houver lições de níveis superiores.
const CONTENT_LEVEL = 'A1';

// Estados de revisão do conteúdo. Só uma revisão humana efetivamente feita pode mudar um curso para "revisto".
// Ver docs/lista-revisao-conteudo.md.
const REVIEW_STATES = {
  rascunho: 'Rascunho',
  'por-validar': 'Por validar',
  revisto: 'Revisto por uma pessoa qualificada',
  validado: 'Validado por uma pessoa qualificada',
  'necessita-de-correcao': 'Necessita de correção',
};

// Lições e diagnóstico só ficam ativos depois de o conteúdo do idioma ser validado por uma pessoa qualificada.
// Enquanto o estado não for 'validado', as lições e o diagnóstico ficam desativados.
function courseValidated(lang) {
  const c = COURSES[lang];
  return !!c && c.review.status === 'validado';
}

const COURSES = {
  en: {
    name: 'Inglês',
    flag: 'EN',
    lang: 'en',
    review: { status: 'por-validar', note: 'Escrito pelo assistente; ainda não revisto por uma pessoa qualificada.' },
    partner: { name: 'Emma', skin: '#f1c7a5', hair: '#6b4226' },
    units: [
      {
        id: 'en-u1',
        title: 'Unidade 1 · Cumprimentos e apresentações',
        level: 'A1',
        lessons: [
          {
            id: 'en-u1-l1',
            title: 'Olá!',
            exercises: [
              { type: 'choice', competency: 'vocabulary', difficulty: 1, prompt: 'Como se diz "Olá" em inglês?', options: ['Hello', 'Goodbye', 'Thanks', 'Sorry'], answer: 'Hello' },
              { type: 'choice', competency: 'vocabulary', difficulty: 1, prompt: 'Como se diz "Adeus" em inglês?', options: ['Please', 'Goodbye', 'Good night', 'Yes'], answer: 'Goodbye' },
              { type: 'listen', competency: 'listening', difficulty: 1, prompt: 'Ouve e escolhe a frase que ouviste.', say: 'Good morning!', options: ['Good night', 'Good morning', 'Good evening'], answer: 'Good morning' },
              { type: 'order', competency: 'grammar', difficulty: 2, prompt: 'Ordena as palavras para dizer "Bom dia".', words: ['morning', 'Good'], answer: 'Good morning' },
              {
                type: 'match', competency: 'vocabulary', difficulty: 2, prompt: 'Liga cada palavra à sua tradução.',
                pairs: [['Hello', 'Olá'], ['Goodbye', 'Adeus'], ['Thank you', 'Obrigado'], ['Please', 'Por favor']],
              },
              { type: 'order', competency: 'grammar', difficulty: 2, prompt: 'Ordena as palavras para dizer "Estou bem".', words: ['fine', 'am', 'I'], answer: 'I am fine' },
              { type: 'choice', competency: 'reading', difficulty: 2, prompt: 'Alguém pergunta "How are you?" e estás bem. O que respondes?', options: ['Good night', 'I am fine, thank you', 'Goodbye'], answer: 'I am fine, thank you' },
              { type: 'speak', competency: 'speaking', difficulty: 3, prompt: 'Diz em voz alta a frase abaixo.', say: 'Good morning' },
            ],
          },
          {
            id: 'en-u1-l2',
            title: 'Como te chamas?',
            exercises: [
              { type: 'choice', competency: 'vocabulary', difficulty: 1, prompt: 'Como se pergunta o nome em inglês?', options: ['What is your name?', 'How old are you?', 'Where are you from?'], answer: 'What is your name?' },
              { type: 'listen', competency: 'listening', difficulty: 1, prompt: 'Ouve e escolhe a frase que ouviste.', say: 'My name is Ana.', options: ['My name is Rita', 'My name is Ana', 'My name is Lia'], answer: 'My name is Ana' },
              { type: 'order', competency: 'grammar', difficulty: 2, prompt: 'Ordena as palavras para dizer "O meu nome é Ana".', words: ['Ana', 'is', 'name', 'My'], answer: 'My name is Ana' },
              { type: 'choice', competency: 'reading', difficulty: 2, prompt: 'Ouves "I am from Portugal." O que quer dizer?', options: ['Eu sou de Portugal', 'Eu tenho vinte anos', 'Eu sou professora'], answer: 'Eu sou de Portugal' },
              { type: 'write', competency: 'writing', difficulty: 2, prompt: 'Escreve em inglês: "Olá, o meu nome é Ana."', accept: ['hello my name is ana', 'hi my name is ana'], answer: 'Hello, my name is Ana.' },
              { type: 'match', competency: 'vocabulary', difficulty: 1, prompt: 'Liga cada palavra à sua tradução.', pairs: [['Yes', 'Sim'], ['No', 'Não'], ['Sorry', 'Desculpa'], ['Name', 'Nome']] },
              { type: 'speak', competency: 'speaking', difficulty: 3, prompt: 'Diz em voz alta a frase abaixo.', say: 'My name is Ana' },
            ],
          },
          {
            id: 'en-u1-l3',
            title: 'Quantos anos tens?',
            exercises: [
              { type: 'match', competency: 'vocabulary', difficulty: 1, prompt: 'Liga cada número à sua tradução.', pairs: [['One', 'Um'], ['Two', 'Dois'], ['Three', 'Três'], ['Four', 'Quatro']] },
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve e escolhe a frase que ouviste.', say: 'I am twenty years old.', options: ['I am twelve years old.', 'I am twenty years old.', 'I am forty years old.'], answer: 'I am twenty years old.' },
              { type: 'choice', competency: 'reading', difficulty: 2, prompt: 'Alguém pergunta "How old are you?". Qual é a resposta certa?', options: ['I am thirty years old.', 'My name is Ana.', 'I am from Portugal.'], answer: 'I am thirty years old.' },
              { type: 'order', competency: 'grammar', difficulty: 2, prompt: 'Ordena as palavras para dizer "Tenho trinta anos".', words: ['years', 'old', 'am', 'I', 'thirty'], answer: 'I am thirty years old' },
              { type: 'write', competency: 'writing', difficulty: 3, prompt: 'Escreve em inglês: "Tenho vinte anos."', accept: ['i am twenty years old', 'i am 20 years old'], answer: 'I am twenty years old.' },
              { type: 'speak', competency: 'speaking', difficulty: 3, prompt: 'Diz em voz alta a frase abaixo.', say: 'I am twenty years old' },
            ],
          },
        ],
      },
    ],
  },

  // Primeira unidade de francês. Escrita pelo assistente: falta validação de um falante nativo.
  fr: {
    name: 'Francês',
    flag: 'FR',
    lang: 'fr',
    review: { status: 'por-validar', note: 'Primeira lição escrita pelo assistente; precisa de revisão por um falante nativo.' },
    partner: { name: 'Camille', skin: '#f3cfb0', hair: '#3a2a1f' },
    units: [
      {
        id: 'fr-u1',
        title: 'Unidade 1 · Bonjour',
        level: 'A1',
        lessons: [
          {
            id: 'fr-u1-l1',
            title: 'Bonjour !',
            exercises: [
              { type: 'choice', competency: 'vocabulary', difficulty: 1, prompt: 'Como se diz "Olá" em francês?', options: ['Bonjour', 'Au revoir', 'Merci', 'Pardon'], answer: 'Bonjour' },
              { type: 'choice', competency: 'vocabulary', difficulty: 1, prompt: 'Como se diz "Adeus" em francês?', options: ['Bonsoir', 'Au revoir', "S'il vous plaît", 'Oui'], answer: 'Au revoir' },
              { type: 'listen', competency: 'listening', difficulty: 1, prompt: 'Ouve e escolhe a palavra que ouviste.', say: 'Bonjour', options: ['Bonsoir', 'Bonjour', 'Bonne nuit'], answer: 'Bonjour' },
              { type: 'match', competency: 'vocabulary', difficulty: 2, prompt: 'Liga cada palavra à sua tradução.', pairs: [['Merci', 'Obrigado'], ['Oui', 'Sim'], ['Non', 'Não'], ["S'il vous plaît", 'Por favor']] },
              { type: 'order', competency: 'grammar', difficulty: 2, prompt: 'Ordena as palavras para dizer "Como estás?".', words: ['va', 'ça', 'Comment'], answer: 'Comment ça va' },
              { type: 'choice', competency: 'reading', difficulty: 2, prompt: 'Alguém pergunta "Comment ça va ?" e estás bem. O que respondes?', options: ['Au revoir', 'Ça va bien, merci', 'Non merci'], answer: 'Ça va bien, merci' },
              { type: 'speak', competency: 'speaking', difficulty: 3, prompt: 'Diz em voz alta a palavra abaixo.', say: 'Bonjour' },
            ],
          },
        ],
      },
    ],
  },

  // Primeira unidade de espanhol. Escrita pelo assistente: falta validação de um falante nativo.
  es: {
    name: 'Espanhol',
    flag: 'ES',
    lang: 'es',
    review: { status: 'por-validar', note: 'Primeira lição escrita pelo assistente; precisa de revisão por um falante nativo.' },
    partner: { name: 'Lucía', skin: '#f5d0b0', hair: '#2b1d14' },
    units: [
      {
        id: 'es-u1',
        title: 'Unidad 1 · ¡Hola!',
        level: 'A1',
        lessons: [
          {
            id: 'es-u1-l1',
            title: '¡Hola!',
            exercises: [
              { type: 'choice', competency: 'vocabulary', difficulty: 1, prompt: 'Como se diz "Olá" em espanhol?', options: ['Hola', 'Adiós', 'Gracias', 'Perdón'], answer: 'Hola' },
              { type: 'choice', competency: 'vocabulary', difficulty: 1, prompt: 'Como se diz "Adeus" em espanhol?', options: ['Buenas noches', 'Adiós', 'Por favor', 'Sí'], answer: 'Adiós' },
              { type: 'listen', competency: 'listening', difficulty: 1, prompt: 'Ouve e escolhe a frase que ouviste.', say: 'Buenos días', options: ['Buenas noches', 'Buenos días', 'Buenas tardes'], answer: 'Buenos días' },
              { type: 'match', competency: 'vocabulary', difficulty: 2, prompt: 'Liga cada palavra à sua tradução.', pairs: [['Gracias', 'Obrigado'], ['Sí', 'Sim'], ['No', 'Não'], ['Perdón', 'Desculpa']] },
              { type: 'order', competency: 'grammar', difficulty: 2, prompt: 'Ordena as palavras para dizer "Estou bem".', words: ['bien', 'Estoy'], answer: 'Estoy bien' },
              { type: 'choice', competency: 'reading', difficulty: 2, prompt: 'Alguém pergunta "¿Cómo estás?" e estás bem. O que respondes?', options: ['Adiós', 'Estoy bien, gracias', 'Buenas noches'], answer: 'Estoy bien, gracias' },
              { type: 'speak', competency: 'speaking', difficulty: 3, prompt: 'Diz em voz alta a frase abaixo.', say: 'Buenos días' },
            ],
          },
        ],
      },
    ],
  },
};

// Conversas com o avatar (só existem para inglês por agora).
// Cada passo tem uma fala do avatar e palavras que dão a resposta como certa.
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
