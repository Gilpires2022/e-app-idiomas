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
//   Unidades "No café, nas compras e na rua" (A1) e "Restaurante e caminhos" (A2), nos três idiomas:
//   exercícios originais inspirados nos temas do curso de principiantes da EU Academy (Online Language Support).
//   As lições desse curso exigem conta e não têm licença de reutilização confirmada, por isso nada foi copiado.

// Idiomas da app. "available: false" = ainda sem exercícios (aparece, mas não se pode escolher).
const LANGUAGES = [
  { code: 'en', name: 'Inglês', flag: 'EN', available: true },
  { code: 'es', name: 'Espanhol', flag: 'ES', available: true },
  { code: 'fr', name: 'Francês', flag: 'FR', available: true },
];

// Textos de leitura: aparecem por cima de cada pergunta que depende deles (campo "passage").
const TEXT_SARAH = 'Hello! My name is Sarah and I am twenty-five years old. I am from London, but I live in Madrid now. I am an English teacher. Every day, I wake up at seven o\'clock, drink a cup of black coffee, and walk to my school. I love my job because my students are very friendly.';
const TEXT_CAMILLE = 'Bonjour ! Je m\'appelle Camille et j\'ai vingt-quatre ans. Je suis française, j\'habite à Lyon. Je suis infirmière dans un grand hôpital. Le matin, je prends un café avec un croissant. Le week-end, j\'aime lire et faire du sport.';
const TEXT_CARLOS = '¡Hola! Me llamo Carlos y tengo veintiocho años. Soy de Valencia, España, pero ahora vivo en Oporto. Soy arquitecto. Todos los días me levanto a las siete y media y voy al trabajo en metro.';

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

// Os níveis do teste de nível vêm das perguntas publicadas no banco (ver js/nivel.js).

// Ordem dos níveis do QECR usada pelas unidades e pelo teste de nível.
const LEVEL_ORDER = ['A1', 'A2', 'B1', 'B2', 'C1'];

// Código do nível de uma estimativa guardada: 'A2', 'A1-' (A1 em consolidação), 'Pré-A1'...
// Estimativas antigas só têm o texto (ex.: "A1 (em consolidação)"); nesse caso tira-se o código do início.
function placementLevelCode(placement) {
  if (!placement) return null;
  if (placement.code) return placement.code;
  const m = String(placement.level || '').match(/^(Pré-A1|A1|A2|B1|B2|C1)/);
  return m ? m[1] : null;
}

// Nível da unidade de uma lição ('A1', 'A2'... ou, numa unidade mista, por exemplo 'A1–C1').
function lessonLevel(lang, lessonId) {
  const course = COURSES[lang];
  if (!course) return null;
  const unit = course.units.find((u) => u.lessons.some((l) => l.id === lessonId));
  return unit ? unit.level : null;
}

// Próxima lição sugerida para um nível estimado ("isDone" diz se uma lição já foi feita):
//  - a primeira por fazer numa unidade desse nível;
//  - se as desse nível já estão todas feitas, a primeira por fazer nos níveis acima;
//  - se o curso não tem lições desse nível, começa no nível abaixo mais próximo.
// Sem nível, Pré-A1 ou A1 em consolidação: começa em A1. Unidades mistas (ex.: "A1–C1") só entram no fim.
function suggestedLesson(lang, levelCode, isDone) {
  const course = COURSES[lang];
  if (!course) return null;
  const playable = (l) => l.exercises && l.exercises.length;
  const at = (level) => course.units.filter((u) => u.level === level).flatMap((u) => u.lessons).filter(playable);
  let start = Math.max(0, LEVEL_ORDER.indexOf(levelCode));
  while (start > 0 && !at(LEVEL_ORDER[start]).length) start--;
  for (let k = start; k < LEVEL_ORDER.length; k++) {
    const lesson = at(LEVEL_ORDER[k]).find((l) => !isDone(l.id));
    if (lesson) return lesson;
  }
  // Tudo feito desse nível para cima: qualquer lição por fazer, pela ordem do curso.
  return course.units.flatMap((u) => u.lessons).filter(playable).find((l) => !isDone(l.id)) || null;
}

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
    review: { status: 'validado', publicNote: 'Conteúdo revisto pelo autor do projeto. Ainda sem revisão de um falante nativo.', note: 'Validado pelo utilizador (Gilberto Pires, responsável do projeto) em 2026-11-28, para uso familiar. Conteúdo escrito pelo assistente.' },
    partner: { name: 'Nina' },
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
              { type: 'write', competency: 'writing', difficulty: 2, prompt: 'Escreve em inglês: "Olá, o meu nome é Ana."', mistakes: [['\\bmy name (are|am)\\b', '«My name» é uma coisa só, por isso «is»: «My name is Ana».']], accept: ['Hello, my name is Ana.', 'hello my name is ana', 'hi my name is ana', 'Hello, I\'m Ana.', 'Hi, I\'m Ana.', 'Hello, my name\'s Ana.'], answer: 'Hello, my name is Ana.' },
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
              { type: 'write', competency: 'writing', difficulty: 3, prompt: 'Escreve em inglês: "Tenho vinte anos."', mistakes: [['\\bi have (twenty|20) years\\b', 'Em inglês, a idade diz-se com «be»: «I am twenty years old», e não com «have» como em português.']], accept: ['I am twenty years old.', 'i am twenty years old', 'i am 20 years old'], answer: 'I am twenty years old.' },
              { type: 'speak', competency: 'speaking', difficulty: 3, prompt: 'Diz em voz alta a frase abaixo.', say: 'I am twenty years old' },
            ],
          },
          {
            id: 'en-u1-l4',
            title: 'Quem sou eu e a minha rotina',
            exercises: [
              { type: 'write', competency: 'reading', difficulty: 2, passage: TEXT_SARAH, prompt: 'Lê o texto da Sarah e responde: How old is Sarah?', answer: 'She is twenty-five years old.', accept: ['She is twenty-five years old.', 'twenty-five years old', '25 years old', 'she is twenty-five years old', 'she is 25 years old', 'twenty five years old', 'she is twenty five years old', 'She is 25.', 'She is twenty-five.', '25', 'twenty-five', 'Sarah is twenty-five years old.'] },
              { type: 'write', competency: 'reading', difficulty: 2, passage: TEXT_SARAH, prompt: 'Lê o texto da Sarah e responde: Where does Sarah live now?', answer: 'She lives in Madrid.', accept: ['She lives in Madrid.', 'in Madrid', 'madrid', 'she lives in madrid', 'she lives in Madrid now', 'Madrid now', 'Now she lives in Madrid.', 'Sarah lives in Madrid.', 'She lives in Madrid now.'] },
              { type: 'write', competency: 'reading', difficulty: 2, passage: TEXT_SARAH, prompt: 'Lê o texto da Sarah e responde: What is her profession?', answer: 'She is an English teacher.', accept: ['She is an English teacher.', 'english teacher', 'an english teacher', 'she is an english teacher', 'she is a english teacher', 'teacher', 'She is a teacher.', 'She teaches English.', 'She\'s an English teacher.', 'Sarah is an English teacher.', 'She is a teacher of English.'] },
              { type: 'write', competency: 'reading', difficulty: 2, passage: TEXT_SARAH, prompt: 'Lê o texto da Sarah e responde: How does she go to school?', answer: 'She walks.', accept: ['She walks.', 'walks', 'she walks', 'she walks to school', 'walk', 'she walk to school', 'on foot', 'She goes on foot.', 'She goes to school on foot.', 'She walks to her school.', 'She goes walking.'] },
              { type: 'write', competency: 'reading', difficulty: 3, passage: TEXT_SARAH, prompt: 'Lê o texto da Sarah e responde: Why does she like her job?', answer: 'Because her students are very friendly.', accept: ['Because her students are very friendly.', 'her students are very friendly', 'her students are friendly', 'students are very friendly', 'because her students are friendly', 'Because the students are very friendly.', 'The students are very friendly.', 'Because her students are friendly.', 'Because they are very friendly.'] },
              { type: 'choice', competency: 'grammar', difficulty: 1, prompt: 'They ___ from Brazil; they speak Portuguese.', options: ['am', 'is', 'are'], answer: 'are' },
              { type: 'choice', competency: 'grammar', difficulty: 1, prompt: 'She ___ two brothers and one sister.', options: ['have', 'has', 'is'], answer: 'has' },
              { type: 'choice', competency: 'grammar', difficulty: 2, prompt: '___ you like drinking tea in the morning?', options: ['Do', 'Does', 'Are'], answer: 'Do' },
              { type: 'choice', competency: 'grammar', difficulty: 2, prompt: 'My father ___ in a hospital.', options: ['work', 'works', 'working'], answer: 'works' },
              { type: 'choice', competency: 'grammar', difficulty: 2, prompt: 'What time ___ the class start?', options: ['do', 'is', 'does'], answer: 'does' },
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve o Tom. Pergunta: What day of the week is Tom talking about?', say: 'Hi, I\'m Tom. On Saturdays, I don\'t work. I usually play tennis with my brother at 10:00 AM. In the afternoon, we eat pizza at our favorite restaurant.', options: ['Saturday', 'Sunday', 'Monday'], answer: 'Saturday' },
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve o Tom. Pergunta: Does Tom work on this day?', say: 'Hi, I\'m Tom. On Saturdays, I don\'t work. I usually play tennis with my brother at 10:00 AM. In the afternoon, we eat pizza at our favorite restaurant.', options: ['Yes', 'No'], answer: 'No' },
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve o Tom. Pergunta: What sport does he play?', say: 'Hi, I\'m Tom. On Saturdays, I don\'t work. I usually play tennis with my brother at 10:00 AM. In the afternoon, we eat pizza at our favorite restaurant.', options: ['Football', 'Tennis', 'Swimming'], answer: 'Tennis' },
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve o Tom. Pergunta: Who does he play with?', say: 'Hi, I\'m Tom. On Saturdays, I don\'t work. I usually play tennis with my brother at 10:00 AM. In the afternoon, we eat pizza at our favorite restaurant.', options: ['His brother', 'His friend', 'His father'], answer: 'His brother' },
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve o Tom. Pergunta: What do they eat in the afternoon?', say: 'Hi, I\'m Tom. On Saturdays, I don\'t work. I usually play tennis with my brother at 10:00 AM. In the afternoon, we eat pizza at our favorite restaurant.', options: ['Pizza', 'Pasta', 'Salad'], answer: 'Pizza' },
              { type: 'speak', competency: 'speaking', difficulty: 2, prompt: 'Diz em voz alta a frase abaixo.', say: 'Are you a student?' },
              { type: 'speak', competency: 'speaking', difficulty: 2, prompt: 'Diz em voz alta a frase abaixo.', say: 'What is your full name and where are you from?' },
              { type: 'order', competency: 'writing', difficulty: 2, prompt: 'Ordena as palavras: always / coffee / morning / I / drink / the / in', words: ['always', 'coffee', 'morning', 'I', 'drink', 'the', 'in'], answer: 'I always drink coffee in the morning', accept: ['In the morning I always drink coffee'] },
              { type: 'write', competency: 'writing', difficulty: 2, prompt: 'Corrige a frase: "She don\'t likes apples."', answer: 'She doesn\'t like apples.', mistakes: [['\\bdoes not likes\\b', 'Depois de «doesn\'t», o verbo fica na forma base, sem -s: «like».'], ['\\bdo not like\\b', 'Com «she» usa-se «does»: «She doesn\'t like…».']], accept: ['She doesn\'t like apples.', 'she doesn\'t like apples', 'she does not like apples'] },
              { type: 'write', competency: 'writing', difficulty: 2, prompt: 'Passa para a forma negativa: "We live in a big house."', answer: 'We don\'t live in a big house.', mistakes: [['\\bwe (not live|live not)\\b', 'Em inglês, a negativa no presente faz-se com «don\'t»: «We don\'t live…».']], accept: ['We don\'t live in a big house.', 'we don\'t live in a big house', 'we do not live in a big house'] },
              { type: 'write', competency: 'writing', difficulty: 2, prompt: 'Escreve a pergunta para esta resposta: "I am 30 years old."', answer: 'How old are you?', mistakes: [['\\bhow many years\\b', 'A idade pergunta-se com «How old are you?», e não «How many years…» como em português.']], accept: ['How old are you?', 'how old are you'] },
            ],
          },
        ],
      },
      {
        id: 'en-u2',
        title: 'Unidade 2 · Família, casa e rotina (contexto: conversa pessoal)',
        level: 'A1',
        lessons: [
          { id: 'en-u2-l1', title: 'Apresentar-me', bank: ['en-a1-reading-idade-002', 'en-a1-grammar-verbo-005', 'en-a1-writing-apresentacao-006'] },
          { id: 'en-u2-l2', title: 'A minha família', bank: ['en-a1-vocab-familia-004', 'en-a1-reading-adapt-02', 'en-a1-listen-adapt-01', 'en-a1-write-adapt-01'] },
          { id: 'en-u2-l3', title: 'Cores e rotina', bank: ['en-a1-vocab-cores-003', 'en-a1-reading-adapt-01'] },
          { id: 'en-u2-l4', title: 'Café e horários', bank: ['en-a1-reading-cafe-001', 'en-a1-listen-adapt-02', 'en-a1-write-adapt-02'] },
        ],
      },
      {
        id: 'en-u3',
        title: 'Unidade 3 · Rotina, transportes e planos (contexto: dia a dia e viagens)',
        level: 'A2',
        lessons: [
          { id: 'en-u3-l1', title: 'Rotina diária', bank: ['en-a2-reading-rotina-001'] },
          { id: 'en-u3-l2', title: 'Transportes e indicações', bank: ['en-a2-grammar-transporte-002', 'en-a2-listen-adapt-02'] },
          { id: 'en-u3-l3', title: 'O que fiz e o que vou fazer', bank: ['en-a2-reading-adapt-01', 'en-a2-listen-adapt-01', 'en-a2-write-adapt-01'] },
          { id: 'en-u3-l4', title: 'Experiências e comparações', bank: ['en-a2-reading-adapt-02', 'en-a2-write-adapt-02'] },
        ],
      },
      {
        id: 'en-u4',
        title: 'Unidade 4 · Trabalho e opiniões (contexto: trabalho e notícias)',
        level: 'B1',
        lessons: [
          { id: 'en-u4-l1', title: 'Trabalho à distância e notícias', bank: ['en-b1-reading-adapt-01', 'en-b1-reading-adapt-02'] },
          { id: 'en-u4-l2', title: 'Se tivesses mais tempo', bank: ['en-b1-listen-adapt-01', 'en-b1-write-adapt-01'] },
          { id: 'en-u4-l3', title: 'Experiências de vida', bank: ['en-b1-listen-adapt-02', 'en-b1-write-adapt-02'] },
        ],
      },
      {
        id: 'en-u5',
        title: 'Unidade 5 · Negócios e decisões (contexto: empresa e trabalho)',
        level: 'B2',
        lessons: [
          { id: 'en-u5-l1', title: 'Resultados e comunicação', bank: ['en-b2-reading-adapt-01', 'en-b2-listen-adapt-01', 'en-b2-listen-adapt-02'] },
          { id: 'en-u5-l2', title: 'Engenharia e condicionais', bank: ['en-b2-reading-adapt-02', 'en-b2-write-adapt-01', 'en-b2-write-adapt-02'] },
        ],
      },
      {
        id: 'en-u6',
        title: 'Unidade 6 · Argumentação e história (contexto: textos formais)',
        level: 'C1',
        lessons: [
          { id: 'en-u6-l1', title: 'Textos argumentativos', bank: ['en-c1-reading-adapt-01', 'en-c1-reading-adapt-02', 'en-c1-listen-adapt-02', 'en-c1-write-adapt-02'] },
          { id: 'en-u6-l2', title: 'Inversões', bank: ['en-c1-listen-adapt-01', 'en-c1-write-adapt-01'] },
        ],
      },
      {
        id: 'en-u7',
        title: 'Unidade 7 · Gramática por nível (contexto: revisão do teste de nivelamento)',
        level: 'A1–C1',
        lessons: [
          { id: 'en-u7-l1', title: 'Gramática A1', bank: ['en-a1-gramatica-nivelamento-001', 'en-a1-gramatica-nivelamento-002', 'en-a1-gramatica-nivelamento-003', 'en-a1-gramatica-nivelamento-004', 'en-a1-gramatica-nivelamento-005'] },
          { id: 'en-u7-l2', title: 'Gramática A2', bank: ['en-a2-gramatica-nivelamento-006', 'en-a2-gramatica-nivelamento-007', 'en-a2-gramatica-nivelamento-008', 'en-a2-gramatica-nivelamento-009', 'en-a2-gramatica-nivelamento-010'] },
          { id: 'en-u7-l3', title: 'Gramática B1', bank: ['en-b1-gramatica-nivelamento-011', 'en-b1-gramatica-nivelamento-012', 'en-b1-gramatica-nivelamento-013', 'en-b1-gramatica-nivelamento-014', 'en-b1-gramatica-nivelamento-015'] },
          { id: 'en-u7-l4', title: 'Gramática B2', bank: ['en-b2-gramatica-nivelamento-016', 'en-b2-gramatica-nivelamento-017', 'en-b2-gramatica-nivelamento-018', 'en-b2-gramatica-nivelamento-019', 'en-b2-gramatica-nivelamento-020'] },
          { id: 'en-u7-l5', title: 'Gramática C1', bank: ['en-c1-gramatica-nivelamento-021', 'en-c1-gramatica-nivelamento-022', 'en-c1-gramatica-nivelamento-023', 'en-c1-gramatica-nivelamento-024', 'en-c1-gramatica-nivelamento-025'] },
        ],
      },
      // Unidades 8 e 9: exercícios originais, inspirados nos temas do curso de principiantes
      // "Online Language Support" da EU Academy (café, compras, gostos, caminhos). Nenhum texto foi copiado.
      // Escritos pelo assistente em 2026-12-01: ainda por rever pelo responsável do projeto.
      {
        id: 'en-u8',
        title: 'Unidade 8 · No café, nas compras e na rua (contexto: dia a dia e viagens)',
        level: 'A1',
        lessons: [
          {
            id: 'en-u8-l1',
            title: 'No café',
            exercises: [
              { type: 'choice', competency: 'vocabulary', difficulty: 1, prompt: 'Como se diz "água" em inglês?', options: ['Water', 'Milk', 'Bread', 'Juice'], answer: 'Water' },
              { type: 'match', competency: 'vocabulary', difficulty: 1, prompt: 'Liga cada palavra à sua tradução.', pairs: [['Coffee', 'Café'], ['Tea', 'Chá'], ['Orange juice', 'Sumo de laranja'], ['Cake', 'Bolo']] },
              { type: 'listen', competency: 'listening', difficulty: 1, prompt: 'Ouve e escolhe a frase que ouviste.', say: 'A coffee, please.', options: ['A coffee, please.', 'A tea, please.', 'A cake, please.'], answer: 'A coffee, please.' },
              { type: 'order', competency: 'grammar', difficulty: 2, prompt: 'Ordena as palavras para dizer "Queria um chá, por favor".', words: ['please', 'tea', 'a', 'like', 'would', 'I'], answer: 'I would like a tea please', accept: ['Please I would like a tea'] },
              { type: 'choice', competency: 'reading', difficulty: 2, prompt: 'O empregado pergunta "Anything else?". O que quer dizer?', options: ['Mais alguma coisa?', 'Quanto custa?', 'Pode sentar-se.'], answer: 'Mais alguma coisa?' },
              { type: 'choice', competency: 'grammar', difficulty: 2, prompt: 'Can I ___ the bill, please?', options: ['have', 'has', 'having'], answer: 'have' },
              { type: 'write', competency: 'writing', difficulty: 2, prompt: 'Escreve em inglês: "Uma garrafa de água, por favor."', answer: 'A bottle of water, please.', accept: ['A bottle of water, please.', 'one bottle of water please', 'a bottle of water', 'Can I have a bottle of water, please?', 'Could I have a bottle of water, please?', 'A bottle of water.'] },
              { type: 'speak', competency: 'speaking', difficulty: 3, prompt: 'Diz em voz alta a frase abaixo.', say: 'Can I have the bill, please?' },
            ],
          },
          {
            id: 'en-u8-l2',
            title: 'Às compras',
            exercises: [
              { type: 'match', competency: 'vocabulary', difficulty: 1, prompt: 'Liga cada palavra à sua tradução.', pairs: [['Apples', 'Maçãs'], ['Bread', 'Pão'], ['Cheese', 'Queijo'], ['Eggs', 'Ovos']] },
              { type: 'choice', competency: 'vocabulary', difficulty: 1, prompt: 'Como se diz "Quanto custa?" em inglês?', options: ['How much is it?', 'How old is it?', 'Where is it?'], answer: 'How much is it?' },
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve o preço e escolhe o valor certo.', say: 'That is three euros fifty.', options: ['€3.50', '€13.50', '€3.15'], answer: '€3.50' },
              { type: 'choice', competency: 'grammar', difficulty: 2, prompt: 'How ___ apples do you want?', options: ['many', 'much', 'more'], answer: 'many' },
              { type: 'choice', competency: 'grammar', difficulty: 2, prompt: 'How ___ is the cheese?', options: ['much', 'many', 'more'], answer: 'much' },
              { type: 'choice', competency: 'reading', difficulty: 2, prompt: 'Lê a lista: "Shopping list: milk, bread, two kilos of potatoes, six eggs." Quantos ovos são precisos?', options: ['Dois', 'Seis', 'Dez'], answer: 'Seis' },
              { type: 'order', competency: 'grammar', difficulty: 2, prompt: 'Ordena as palavras para dizer "Queria um quilo de tomates".', words: ['tomatoes', 'of', 'kilo', 'a', 'like', 'would', 'I'], answer: 'I would like a kilo of tomatoes' },
              { type: 'write', competency: 'writing', difficulty: 2, prompt: 'Escreve em inglês: "Quanto custa o pão?"', answer: 'How much is the bread?', mistakes: [['^how much (costs|cost)\\b', 'Nas perguntas em inglês usa-se o auxiliar «does»: «How much does the bread cost?», ou simplesmente «How much is the bread?».']], accept: ['How much is the bread?', 'how much does the bread cost'] },
              { type: 'speak', competency: 'speaking', difficulty: 3, prompt: 'Diz em voz alta a frase abaixo.', say: 'How much is it?' },
            ],
          },
          {
            id: 'en-u8-l3',
            title: 'Gosto e não gosto',
            exercises: [
              { type: 'choice', competency: 'vocabulary', difficulty: 1, prompt: 'Como se diz "Eu gosto de chocolate" em inglês?', options: ['I like chocolate', 'I am chocolate', 'I have chocolate'], answer: 'I like chocolate' },
              { type: 'match', competency: 'vocabulary', difficulty: 1, prompt: 'Liga cada expressão à sua tradução.', pairs: [['I like', 'Eu gosto'], ['I love', 'Eu adoro'], ["I don't like", 'Eu não gosto'], ['I hate', 'Eu detesto']] },
              { type: 'choice', competency: 'grammar', difficulty: 2, prompt: 'She ___ football.', options: ['likes', 'like', 'liking'], answer: 'likes' },
              { type: 'choice', competency: 'grammar', difficulty: 3, prompt: "I don't like ___ in the rain.", options: ['walking', 'walks', 'walked'], answer: 'walking' },
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve. De que é que esta pessoa não gosta?', say: "I love music, but I don't like dancing.", options: ['Dançar', 'Ouvir música', 'Cantar'], answer: 'Dançar' },
              { type: 'order', competency: 'grammar', difficulty: 2, prompt: 'Ordena as palavras para dizer "Ele não gosta de peixe".', words: ['fish', 'like', "doesn't", 'He'], answer: "He doesn't like fish" },
              { type: 'write', competency: 'writing', difficulty: 3, prompt: 'Escreve em inglês: "Eu gosto de ler."', answer: 'I like reading.', mistakes: [['\\blike of\\b', 'Em inglês, «gostar de» diz-se «like», sem «of»: «I like reading».']], accept: ['I like reading.', 'i like to read', 'i love reading', 'I enjoy reading.'] },
              { type: 'speak', competency: 'speaking', difficulty: 3, prompt: 'Diz em voz alta a frase abaixo.', say: 'I like music and books.' },
            ],
          },
          {
            id: 'en-u8-l4',
            title: 'Onde fica...?',
            exercises: [
              { type: 'match', competency: 'vocabulary', difficulty: 1, prompt: 'Liga cada palavra à sua tradução.', pairs: [['Left', 'Esquerda'], ['Right', 'Direita'], ['Straight on', 'Em frente'], ['Street', 'Rua']] },
              { type: 'choice', competency: 'vocabulary', difficulty: 1, prompt: 'Como se pergunta "Onde fica a estação?" em inglês?', options: ['Where is the station?', 'What is the station?', 'When is the station?'], answer: 'Where is the station?' },
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve e escolhe a frase que ouviste.', say: 'Turn left at the bank.', options: ['Turn left at the bank.', 'Turn right at the bank.', 'Turn left at the park.'], answer: 'Turn left at the bank.' },
              { type: 'choice', competency: 'reading', difficulty: 2, prompt: 'Lê: "Go straight on. The museum is next to the pharmacy." Onde fica o museu?', options: ['Ao lado da farmácia', 'Em frente à farmácia', 'Atrás da farmácia'], answer: 'Ao lado da farmácia' },
              { type: 'choice', competency: 'grammar', difficulty: 2, prompt: 'The bank ___ in the main square.', options: ['is', 'are', 'am'], answer: 'is' },
              { type: 'order', competency: 'grammar', difficulty: 2, prompt: 'Ordena as palavras para dizer "Vire à direita na segunda rua".', words: ['street', 'second', 'the', 'at', 'right', 'Turn'], answer: 'Turn right at the second street' },
              { type: 'write', competency: 'writing', difficulty: 3, prompt: 'Escreve em inglês: "Onde fica a farmácia?"', answer: 'Where is the pharmacy?', mistakes: [['\\b(stays|stay|fica)\\b', '«Ficar» (onde é) diz-se com «be»: «Where is the pharmacy?».']], accept: ['Where is the pharmacy?', "where's the pharmacy", 'where is the chemist', 'Where is the drugstore?', 'Where is the chemist\'s?'] },
              { type: 'speak', competency: 'speaking', difficulty: 3, prompt: 'Diz em voz alta a frase abaixo.', say: 'Excuse me, where is the station?' },
            ],
          },
        ],
      },
      {
        id: 'en-u9',
        title: 'Unidade 9 · Restaurante e caminhos (contexto: viagens)',
        level: 'A2',
        lessons: [
          {
            id: 'en-u9-l1',
            title: 'Reservar e pedir no restaurante',
            exercises: [
              { type: 'choice', competency: 'vocabulary', difficulty: 1, prompt: '"Starter", "main course" e "dessert" são...', options: ['Partes de uma refeição', 'Tipos de bebida', 'Formas de pagar'], answer: 'Partes de uma refeição' },
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve. Para quantas pessoas é a reserva?', say: "I'd like to book a table for four people at eight o'clock.", options: ['Two', 'Four', 'Eight'], answer: 'Four' },
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve outra vez. A que horas é a reserva?', say: "I'd like to book a table for four people at eight o'clock.", options: ['At four', 'At eight', 'At six'], answer: 'At eight' },
              { type: 'choice', competency: 'grammar', difficulty: 2, prompt: 'Could I ___ the menu, please?', options: ['see', 'to see', 'seeing'], answer: 'see' },
              { type: 'choice', competency: 'grammar', difficulty: 2, prompt: 'We ___ a table for two. Our name is Silva.', options: ['have booked', 'has booked', 'booking'], answer: 'have booked' },
              { type: 'choice', competency: 'reading', difficulty: 2, prompt: 'Lê: "I\'m sorry, but this soup is cold. Could you heat it up, please?" O que pede o cliente?', options: ['Que aqueçam a sopa', 'Outra sopa diferente', 'A conta'], answer: 'Que aqueçam a sopa' },
              { type: 'order', competency: 'grammar', difficulty: 3, prompt: 'Ordena as palavras para pedir a conta.', words: ['bill', 'the', 'have', 'we', 'Could', 'please'], answer: 'Could we have the bill please' },
              { type: 'write', competency: 'writing', difficulty: 3, prompt: 'Escreve em inglês: "Sou alérgico a frutos secos."', answer: "I'm allergic to nuts.", mistakes: [['\\ballergic (of|at|from)\\b', 'Em inglês diz-se «allergic to».']], accept: ["I'm allergic to nuts.", 'i am allergic to nuts'] },
              { type: 'speak', competency: 'speaking', difficulty: 3, prompt: 'Diz em voz alta a frase abaixo.', say: "I'd like the fish of the day, please." },
            ],
          },
          {
            id: 'en-u9-l2',
            title: 'Explicar o caminho',
            exercises: [
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve. Que rua deves apanhar?', say: 'Go along this street and take the second turning on the left. The post office is opposite the church.', options: ['The first on the left', 'The second on the left', 'The second on the right'], answer: 'The second on the left' },
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve outra vez. Onde fica o correio?', say: 'Go along this street and take the second turning on the left. The post office is opposite the church.', options: ['Opposite the church', 'Next to the church', 'Behind the church'], answer: 'Opposite the church' },
              { type: 'choice', competency: 'vocabulary', difficulty: 2, prompt: 'O que quer dizer "crossroads"?', options: ['Cruzamento', 'Ponte', 'Rotunda'], answer: 'Cruzamento' },
              { type: 'choice', competency: 'grammar', difficulty: 3, prompt: 'Excuse me, could you tell me where the museum ___?', options: ['is', 'is it', 'does'], answer: 'is' },
              { type: 'choice', competency: 'reading', difficulty: 2, prompt: 'Lê: "It\'s about ten minutes on foot, or you can take the number 12 bus." O que é verdade?', options: ['Fica a cerca de 10 minutos a pé', 'Fica a 12 minutos a pé', 'Só se chega de autocarro'], answer: 'Fica a cerca de 10 minutos a pé' },
              { type: 'order', competency: 'grammar', difficulty: 2, prompt: 'Ordena as palavras para perguntar "A que distância fica daqui?".', words: ['here', 'from', 'it', 'is', 'far', 'How'], answer: 'How far is it from here' },
              { type: 'write', competency: 'writing', difficulty: 3, prompt: 'Escreve em inglês: "Pode dizer-me onde fica a estação?"', answer: 'Could you tell me where the station is?', mistakes: [['\\bwhere is the station\\b', 'Numa pergunta indireta («Pode dizer-me onde…»), a ordem volta a ser a normal: «where the station is», com o verbo no fim.']], accept: ['Could you tell me where the station is?', 'can you tell me where the station is', 'could you tell me where the station is please', 'can you tell me where the station is please'] },
              { type: 'speak', competency: 'speaking', difficulty: 3, prompt: 'Diz em voz alta a frase abaixo.', say: 'Is it far from here?' },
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
    review: { status: 'validado', publicNote: 'Conteúdo revisto pelo autor do projeto. Ainda sem revisão de um falante nativo.', note: 'Validado pelo utilizador (Gilberto Pires, responsável do projeto) em 2026-11-28, para uso familiar. Primeira lição escrita pelo assistente; sem revisão de falante nativo.' },
    partner: { name: 'Nina' },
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
          {
            id: 'fr-u1-l2',
            title: 'Quem sou eu e a minha rotina',
            exercises: [
              { type: 'write', competency: 'reading', difficulty: 2, passage: TEXT_CAMILLE, prompt: 'Lê o texto da Camille e responde: Quel âge a Camille ?', answer: 'Elle a vingt-quatre ans.', accept: ['Elle a vingt-quatre ans.', 'vingt-quatre ans', 'elle a vingt-quatre ans', '24 ans', 'elle a 24 ans', '24', 'vingt-quatre', 'Camille a vingt-quatre ans.'] },
              { type: 'write', competency: 'reading', difficulty: 2, passage: TEXT_CAMILLE, prompt: 'Lê o texto da Camille e responde: Quelle est sa nationalité ?', answer: 'Elle est française.', accept: ['Elle est française.', 'française', 'elle est française', 'Elle est de nationalité française.', 'Camille est française.', 'Elle est française.'] },
              { type: 'write', competency: 'reading', difficulty: 2, passage: TEXT_CAMILLE, prompt: 'Lê o texto da Camille e responde: Où travaille-t-elle ?', answer: 'Dans un grand hôpital.', accept: ['Dans un grand hôpital.', 'dans un grand hôpital', 'un grand hôpital', 'elle travaille dans un grand hôpital', 'dans un hôpital', 'Elle travaille dans un hôpital.', 'à l\'hôpital', 'Elle travaille à l\'hôpital.', 'Elle est infirmière dans un grand hôpital.'] },
              { type: 'write', competency: 'reading', difficulty: 3, passage: TEXT_CAMILLE, prompt: 'Lê o texto da Camille e responde: Qu\'est-ce qu\'elle prend au petit-déjeuner ?', answer: 'Un café avec un croissant.', accept: ['Un café avec un croissant.', 'un café avec un croissant', 'un café et un croissant', 'Elle prend un café avec un croissant.', 'Elle prend un café et un croissant.', 'un croissant et un café'] },
              { type: 'write', competency: 'reading', difficulty: 3, passage: TEXT_CAMILLE, prompt: 'Lê o texto da Camille e responde: Que fait-elle le week-end ?', answer: 'Elle aime lire et faire du sport.', accept: ['Elle aime lire et faire du sport.', 'lire et faire du sport', 'elle aime lire et faire du sport', 'Elle lit et fait du sport.', 'Elle lit et elle fait du sport.', 'lire et faire du sport'] },
              { type: 'choice', competency: 'grammar', difficulty: 1, prompt: 'Vous ___ français ou portugais ?', options: ['êtes', 'avez', 'sommes'], answer: 'êtes' },
              { type: 'choice', competency: 'grammar', difficulty: 1, prompt: 'Elle ___ deux chats et un chien.', options: ['est', 'a', 'ont'], answer: 'a' },
              { type: 'choice', competency: 'grammar', difficulty: 2, prompt: 'Nous ___ au cinéma ce soir.', options: ['allons', 'allez', 'vont'], answer: 'allons' },
              { type: 'choice', competency: 'grammar', difficulty: 2, prompt: 'Je n\'aime pas ___ lait.', options: ['du', 'le', 'de'], answer: 'le' },
              { type: 'choice', competency: 'grammar', difficulty: 2, prompt: '___ heure est-il ?', options: ['Quel', 'Quelle', 'Quels'], answer: 'Quelle' },
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve o Nicolas. Pergunta: Quel jour Nicolas ne travaille-t-il pas ?', say: 'Salut, c\'est Nicolas. Le mercredi après-midi, je ne travaille pas. Je vais à la bibliothèque pour étudier et ensuite je retrouve mes amis dans un café près de la gare.', options: ['Le mercredi', 'Le lundi', 'Le samedi'], answer: 'Le mercredi' },
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve o Nicolas. Pergunta: À quel moment de la journée est-il libre ?', say: 'Salut, c\'est Nicolas. Le mercredi après-midi, je ne travaille pas. Je vais à la bibliothèque pour étudier et ensuite je retrouve mes amis dans un café près de la gare.', options: ['L\'après-midi', 'Le matin', 'Le soir'], answer: 'L\'après-midi' },
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve o Nicolas. Pergunta: Où va-t-il pour étudier ?', say: 'Salut, c\'est Nicolas. Le mercredi après-midi, je ne travaille pas. Je vais à la bibliothèque pour étudier et ensuite je retrouve mes amis dans un café près de la gare.', options: ['À la bibliothèque', 'Au café', 'À la gare'], answer: 'À la bibliothèque' },
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve o Nicolas. Pergunta: Qui retrouve-t-il ensuite ?', say: 'Salut, c\'est Nicolas. Le mercredi après-midi, je ne travaille pas. Je vais à la bibliothèque pour étudier et ensuite je retrouve mes amis dans un café près de la gare.', options: ['Ses amis', 'Ses parents', 'Son frère'], answer: 'Ses amis' },
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve o Nicolas. Pergunta: Où se trouve le café ?', say: 'Salut, c\'est Nicolas. Le mercredi après-midi, je ne travaille pas. Je vais à la bibliothèque pour étudier et ensuite je retrouve mes amis dans un café près de la gare.', options: ['Près de la gare', 'Près de l\'école', 'Au centre-ville'], answer: 'Près de la gare' },
              { type: 'speak', competency: 'speaking', difficulty: 2, prompt: 'Diz em voz alta a frase abaixo.', say: 'Bonjour, je m\'appelle Camille.' },
              { type: 'speak', competency: 'speaking', difficulty: 3, prompt: 'Diz em voz alta a frase abaixo.', say: 'Je suis infirmière dans un grand hôpital.' },
              { type: 'order', competency: 'writing', difficulty: 2, prompt: 'Ordena as palavras: Paris / habite / à / Pierre / ans / depuis / deux', words: ['Paris', 'habite', 'à', 'Pierre', 'ans', 'depuis', 'deux'], answer: 'Pierre habite à Paris depuis deux ans', accept: ['Depuis deux ans Pierre habite à Paris'] },
              { type: 'write', competency: 'writing', difficulty: 2, prompt: 'Corrige a frase: "Je suis vingt ans."', answer: 'J\'ai vingt ans.', mistakes: [['\\bsuis\\b', 'Em francês, a idade diz-se com «avoir»: «J\'ai vingt ans».']], accept: ['J\'ai vingt ans.', 'j\'ai vingt ans', 'jai vingt ans', 'j ai vingt ans'] },
              { type: 'write', competency: 'writing', difficulty: 2, prompt: 'Passa para a forma negativa: "Il parle anglais."', answer: 'Il ne parle pas anglais.', mistakes: [['^il (parle pas|pas parle)\\b', 'A negação em francês tem duas partes, à volta do verbo: «ne … pas»: «Il ne parle pas».']], accept: ['Il ne parle pas anglais.', 'il ne parle pas anglais'] },
              { type: 'write', competency: 'writing', difficulty: 2, prompt: 'Escreve a pergunta para esta resposta: "J\'habite à Coimbra."', answer: 'Où habites-tu ?', accept: ['Où habites-tu ?', 'où habites-tu', 'où habites tu', 'ou habites tu', 'Tu habites où ?', 'Où est-ce que tu habites ?', 'Où habitez-vous ?', 'Vous habitez où ?'] },
            ],
          },
        ],
      },
      // Unidades 2 e 3: exercícios originais, inspirados nos temas do curso de principiantes
      // "Online Language Support" da EU Academy (café, compras, gostos, caminhos). Nenhum texto foi copiado.
      // Escritos pelo assistente em 2026-12-01: ainda por rever pelo responsável do projeto.
      {
        id: 'fr-u2',
        title: 'Unidade 2 · No café, nas compras e na rua (contexto: dia a dia e viagens)',
        level: 'A1',
        lessons: [
          {
            id: 'fr-u2-l1',
            title: 'No café',
            exercises: [
              { type: 'choice', competency: 'vocabulary', difficulty: 1, prompt: 'Como se diz "água" em francês?', options: ['Eau', 'Lait', 'Pain', 'Jus'], answer: 'Eau' },
              { type: 'match', competency: 'vocabulary', difficulty: 1, prompt: 'Liga cada palavra à sua tradução.', pairs: [['Lait', 'Leite'], ['Thé', 'Chá'], ["Jus d'orange", 'Sumo de laranja'], ['Gâteau', 'Bolo']] },
              { type: 'listen', competency: 'listening', difficulty: 1, prompt: 'Ouve e escolhe a frase que ouviste.', say: "Un café, s'il vous plaît.", options: ["Un café, s'il vous plaît.", "Un thé, s'il vous plaît.", "Un gâteau, s'il vous plaît."], answer: "Un café, s'il vous plaît." },
              { type: 'order', competency: 'grammar', difficulty: 2, prompt: 'Ordena as palavras para dizer "Queria um chá".', words: ['thé', 'un', 'voudrais', 'Je'], answer: 'Je voudrais un thé' },
              { type: 'choice', competency: 'reading', difficulty: 2, prompt: 'O empregado pergunta "Vous désirez autre chose ?". O que quer dizer?', options: ['Deseja mais alguma coisa?', 'Quanto custa?', 'Pode sentar-se.'], answer: 'Deseja mais alguma coisa?' },
              { type: 'choice', competency: 'grammar', difficulty: 2, prompt: "___ addition, s'il vous plaît.", options: ["L'", 'La', 'Le'], answer: "L'" },
              { type: 'write', competency: 'writing', difficulty: 2, prompt: 'Escreve em francês: "Uma garrafa de água, por favor."', answer: "Une bouteille d'eau, s'il vous plaît.", accept: ["Une bouteille d'eau, s'il vous plaît.", "une bouteille d'eau s'il vous plait", "une bouteille d'eau s'il te plaît", "une bouteille d'eau"] },
              { type: 'speak', competency: 'speaking', difficulty: 3, prompt: 'Diz em voz alta a frase abaixo.', say: "L'addition, s'il vous plaît." },
            ],
          },
          {
            id: 'fr-u2-l2',
            title: 'Às compras',
            exercises: [
              { type: 'match', competency: 'vocabulary', difficulty: 1, prompt: 'Liga cada palavra à sua tradução.', pairs: [['Pommes', 'Maçãs'], ['Pain', 'Pão'], ['Fromage', 'Queijo'], ['Œufs', 'Ovos']] },
              { type: 'choice', competency: 'vocabulary', difficulty: 1, prompt: 'Como se diz "Quanto custa?" em francês?', options: ["C'est combien ?", 'Quel âge as-tu ?', "Où est-ce ?"], answer: "C'est combien ?" },
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve o preço e escolhe o valor certo.', say: 'Ça fait trois euros cinquante.', options: ['3,50 €', '13,50 €', '3,15 €'], answer: '3,50 €' },
              { type: 'choice', competency: 'grammar', difficulty: 2, prompt: "Je voudrais ___ pain, s'il vous plaît.", options: ['du', 'de la', 'des'], answer: 'du' },
              { type: 'choice', competency: 'grammar', difficulty: 2, prompt: 'Un kilo ___ tomates, s\'il vous plaît.', options: ['de', 'des', 'du'], answer: 'de' },
              { type: 'choice', competency: 'reading', difficulty: 2, prompt: 'Lê a lista: "Liste de courses : du lait, du pain, deux kilos de pommes de terre, six œufs." Quantos ovos são precisos?', options: ['Dois', 'Seis', 'Dez'], answer: 'Seis' },
              { type: 'order', competency: 'grammar', difficulty: 2, prompt: 'Ordena as palavras para dizer "Queria um quilo de tomates".', words: ['tomates', 'de', 'kilo', 'un', 'voudrais', 'Je'], answer: 'Je voudrais un kilo de tomates' },
              { type: 'write', competency: 'writing', difficulty: 2, prompt: 'Escreve em francês: "Quanto custa o pão?"', answer: 'Combien coûte le pain ?', mistakes: [['\\bcombien (custe|coute|coûte) (o|la) pain\\b', '«pain» é masculino em francês: «le pain».']], accept: ['Combien coûte le pain ?', 'combien coute le pain', 'le pain coûte combien', 'le pain coute combien', "c'est combien le pain"] },
              { type: 'speak', competency: 'speaking', difficulty: 3, prompt: 'Diz em voz alta a frase abaixo.', say: "C'est combien ?" },
            ],
          },
          {
            id: 'fr-u2-l3',
            title: 'Gosto e não gosto',
            exercises: [
              { type: 'choice', competency: 'vocabulary', difficulty: 1, prompt: 'Como se diz "Eu gosto de chocolate" em francês?', options: ["J'aime le chocolat", 'Je suis chocolat', "J'ai du chocolat"], answer: "J'aime le chocolat" },
              { type: 'match', competency: 'vocabulary', difficulty: 1, prompt: 'Liga cada expressão à sua tradução.', pairs: [["J'aime", 'Eu gosto'], ["J'adore", 'Eu adoro'], ["Je n'aime pas", 'Eu não gosto'], ['Je déteste', 'Eu detesto']] },
              { type: 'choice', competency: 'grammar', difficulty: 2, prompt: 'Elle ___ le football.', options: ['aime', 'aimes', 'aiment'], answer: 'aime' },
              { type: 'choice', competency: 'grammar', difficulty: 3, prompt: 'Nous ___ danser.', options: ['adorons', 'adorez', 'adorent'], answer: 'adorons' },
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve. De que é que esta pessoa não gosta?', say: "J'adore la musique, mais je n'aime pas danser.", options: ['Dançar', 'Ouvir música', 'Cantar'], answer: 'Dançar' },
              { type: 'order', competency: 'grammar', difficulty: 2, prompt: 'Ordena as palavras para dizer "Ele não gosta de peixe".', words: ['poisson', 'le', 'pas', "n'aime", 'Il'], answer: "Il n'aime pas le poisson" },
              { type: 'write', competency: 'writing', difficulty: 3, prompt: 'Escreve em francês: "Eu gosto de ler."', answer: "J'aime lire.", mistakes: [['\\baime de\\b', 'Em francês, «aimer» liga-se diretamente ao verbo: «J\'aime lire», sem «de».'], ['^je aime\\b', 'Antes de vogal, «je» passa a «j\'»: «J\'aime».']], accept: ["J'aime lire.", 'j aime lire', "j'adore lire", 'J\'aime la lecture.', 'Moi, j\'aime lire.'] },
              { type: 'speak', competency: 'speaking', difficulty: 3, prompt: 'Diz em voz alta a frase abaixo.', say: "J'aime beaucoup lire." },
            ],
          },
          {
            id: 'fr-u2-l4',
            title: 'Onde fica...?',
            exercises: [
              { type: 'match', competency: 'vocabulary', difficulty: 1, prompt: 'Liga cada palavra à sua tradução.', pairs: [['Gauche', 'Esquerda'], ['Droite', 'Direita'], ['Tout droit', 'Em frente'], ['Rue', 'Rua']] },
              { type: 'choice', competency: 'vocabulary', difficulty: 1, prompt: 'Como se pergunta "Onde fica a estação?" em francês?', options: ['Où est la gare ?', "Qu'est-ce que la gare ?", 'Quand est la gare ?'], answer: 'Où est la gare ?' },
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve e escolhe a frase que ouviste.', say: 'Tournez à gauche à la banque.', options: ['Tournez à gauche à la banque.', 'Tournez à droite à la banque.', 'Tournez à gauche au parc.'], answer: 'Tournez à gauche à la banque.' },
              { type: 'choice', competency: 'reading', difficulty: 2, prompt: 'Lê: "Allez tout droit. Le musée est à côté de la pharmacie." Onde fica o museu?', options: ['Ao lado da farmácia', 'Em frente à farmácia', 'Atrás da farmácia'], answer: 'Ao lado da farmácia' },
              { type: 'choice', competency: 'grammar', difficulty: 2, prompt: 'La gare est ___ côté du parc.', options: ['à', 'au', 'en'], answer: 'à' },
              { type: 'order', competency: 'grammar', difficulty: 2, prompt: 'Ordena as palavras para dizer "Apanhe a segunda rua à direita".', words: ['droite', 'à', 'rue', 'deuxième', 'la', 'Prenez'], answer: 'Prenez la deuxième rue à droite' },
              { type: 'write', competency: 'writing', difficulty: 3, prompt: 'Escreve em francês: "Onde fica a farmácia?"', answer: 'Où est la pharmacie ?', mistakes: [['\\bfique\\b|\\breste\\b', 'Para perguntar onde fica algo, usa-se «être»: «Où est la pharmacie ?».']], accept: ['Où est la pharmacie ?', 'ou est la pharmacie', 'où se trouve la pharmacie', 'ou se trouve la pharmacie'] },
              { type: 'speak', competency: 'speaking', difficulty: 3, prompt: 'Diz em voz alta a frase abaixo.', say: 'Excusez-moi, où est la gare ?' },
            ],
          },
        ],
      },
      {
        id: 'fr-u3',
        title: 'Unidade 3 · Restaurante e caminhos (contexto: viagens)',
        level: 'A2',
        lessons: [
          {
            id: 'fr-u3-l1',
            title: 'Reservar e pedir no restaurante',
            exercises: [
              { type: 'choice', competency: 'vocabulary', difficulty: 1, prompt: '"Entrée", "plat principal" e "dessert" são...', options: ['Partes de uma refeição', 'Tipos de bebida', 'Formas de pagar'], answer: 'Partes de uma refeição' },
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve. Para quantas pessoas é a reserva?', say: 'Je voudrais réserver une table pour quatre personnes à vingt heures.', options: ['Deux', 'Quatre', 'Vingt'], answer: 'Quatre' },
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve outra vez. A que horas é a reserva?', say: 'Je voudrais réserver une table pour quatre personnes à vingt heures.', options: ['À quatre heures', 'À vingt heures', 'À dix-huit heures'], answer: 'À vingt heures' },
              { type: 'choice', competency: 'grammar', difficulty: 2, prompt: 'Hier soir, nous ___ au restaurant.', options: ['avons dîné', 'dînons', 'dînerons'], answer: 'avons dîné' },
              { type: 'choice', competency: 'grammar', difficulty: 2, prompt: "J'___ réservé une table pour deux.", options: ['ai', 'suis', 'as'], answer: 'ai' },
              { type: 'choice', competency: 'reading', difficulty: 2, prompt: 'Lê: "Excusez-moi, mais la soupe est froide. Vous pouvez la réchauffer, s\'il vous plaît ?" O que pede o cliente?', options: ['Que aqueçam a sopa', 'Outra sopa diferente', 'A conta'], answer: 'Que aqueçam a sopa' },
              { type: 'order', competency: 'grammar', difficulty: 3, prompt: 'Ordena as palavras para pedir a conta.', words: ["l'addition", 'avoir', 'peux', 'Je'], answer: "Je peux avoir l'addition" },
              { type: 'write', competency: 'writing', difficulty: 3, prompt: 'Escreve em francês: "Sou alérgico a frutos secos."', answer: 'Je suis allergique aux fruits à coque.', accept: ['Je suis allergique aux fruits à coque.', 'je suis allergique aux fruits a coque', 'je suis allergique aux noix', 'Je suis allergique aux fruits secs.'] },
              { type: 'speak', competency: 'speaking', difficulty: 3, prompt: 'Diz em voz alta a frase abaixo.', say: "Pour moi, le poisson du jour, s'il vous plaît." },
            ],
          },
          {
            id: 'fr-u3-l2',
            title: 'Explicar o caminho',
            exercises: [
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve. Que rua deves apanhar?', say: "Suivez cette rue et prenez la deuxième à gauche. La poste est en face de l'église.", options: ['La première à gauche', 'La deuxième à gauche', 'La deuxième à droite'], answer: 'La deuxième à gauche' },
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve outra vez. Onde fica o correio?', say: "Suivez cette rue et prenez la deuxième à gauche. La poste est en face de l'église.", options: ["En face de l'église", "À côté de l'église", "Derrière l'église"], answer: "En face de l'église" },
              { type: 'choice', competency: 'vocabulary', difficulty: 2, prompt: 'O que quer dizer "carrefour"?', options: ['Cruzamento', 'Ponte', 'Rotunda'], answer: 'Cruzamento' },
              { type: 'choice', competency: 'grammar', difficulty: 3, prompt: 'Pouvez-vous me dire où ___ le musée ?', options: ['se trouve', 'se trouve-t-il', 'trouve'], answer: 'se trouve' },
              { type: 'choice', competency: 'reading', difficulty: 2, prompt: 'Lê: "C\'est à dix minutes à pied, ou vous pouvez prendre le bus numéro 12." O que é verdade?', options: ['Fica a 10 minutos a pé', 'Fica a 12 minutos a pé', 'Só se chega de autocarro'], answer: 'Fica a 10 minutos a pé' },
              { type: 'order', competency: 'grammar', difficulty: 2, prompt: 'Ordena as palavras para perguntar "Fica longe daqui?".', words: ["d'ici", 'loin', "C'est"], answer: "C'est loin d'ici" },
              { type: 'write', competency: 'writing', difficulty: 3, prompt: 'Escreve em francês: "Pode dizer-me onde fica a estação?"', answer: 'Pouvez-vous me dire où est la gare ?', accept: ['Pouvez-vous me dire où est la gare ?', 'pouvez vous me dire où est la gare', 'pouvez-vous me dire où se trouve la gare', 'vous pouvez me dire où est la gare', 'pouvez-vous me dire ou est la gare', 'Pourriez-vous me dire où est la gare ?', 'Pourriez-vous me dire où se trouve la gare ?', 'Tu peux me dire où est la gare ?'] },
              { type: 'speak', competency: 'speaking', difficulty: 3, prompt: 'Diz em voz alta a frase abaixo.', say: "C'est loin d'ici ?" },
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
    review: { status: 'validado', publicNote: 'Conteúdo revisto pelo autor do projeto. Ainda sem revisão de um falante nativo.', note: 'Validado pelo utilizador (Gilberto Pires, responsável do projeto) em 2026-11-28, para uso familiar. Primeira lição escrita pelo assistente; sem revisão de falante nativo.' },
    partner: { name: 'Nina' },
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
          {
            id: 'es-u1-l2',
            title: 'Quem sou eu e a minha rotina',
            exercises: [
              { type: 'write', competency: 'reading', difficulty: 2, passage: TEXT_CARLOS, prompt: 'Lê o texto do Carlos e responde: ¿Cuántos años tiene Carlos?', answer: 'Tiene veintiocho años.', accept: ['Tiene veintiocho años.', 'veintiocho años', 'tiene veintiocho años', '28 años', 'tiene 28 años', '28', 'veintiocho', 'Carlos tiene veintiocho años.'] },
              { type: 'write', competency: 'reading', difficulty: 2, passage: TEXT_CARLOS, prompt: 'Lê o texto do Carlos e responde: ¿De dónde es originalmente?', answer: 'Es de Valencia, España.', accept: ['Es de Valencia, España.', 'de valencia', 'es de valencia', 'valencia', 'es de valencia españa', 'de valencia españa', 'de España', 'Es de España.', 'España', 'Carlos es de Valencia.'] },
              { type: 'write', competency: 'reading', difficulty: 2, passage: TEXT_CARLOS, prompt: 'Lê o texto do Carlos e responde: ¿Dónde vive actualmente?', answer: 'Vive en Oporto.', accept: ['Vive en Oporto.', 'en oporto', 'vive en oporto', 'oporto', 'Ahora vive en Oporto.', 'Vive en Oporto, en Portugal.', 'Carlos vive en Oporto.'] },
              { type: 'write', competency: 'reading', difficulty: 2, passage: TEXT_CARLOS, prompt: 'Lê o texto do Carlos e responde: ¿Cuál es su profesión?', answer: 'Es arquitecto.', accept: ['Es arquitecto.', 'arquitecto', 'es arquitecto', 'Él es arquitecto.', 'Carlos es arquitecto.', 'Trabaja como arquitecto.', 'Trabaja de arquitecto.'] },
              { type: 'write', competency: 'reading', difficulty: 3, passage: TEXT_CARLOS, prompt: 'Lê o texto do Carlos e responde: ¿Qué transporte utiliza para ir al trabajo?', answer: 'Va en metro.', accept: ['Va en metro.', 'en metro', 'va en metro', 'metro', 'utiliza el metro', 'usa el metro', 'Va al trabajo en metro.', 'el metro', 'Coge el metro.', 'Toma el metro.', 'Va en el metro.'] },
              { type: 'choice', competency: 'grammar', difficulty: 1, prompt: 'Nosotros ___ estudiantes de español.', options: ['somos', 'estamos', 'son'], answer: 'somos' },
              { type: 'choice', competency: 'grammar', difficulty: 2, prompt: 'A mí me ___ mucho la música clásica.', options: ['gustan', 'gusta', 'gusto'], answer: 'gusta' },
              { type: 'choice', competency: 'grammar', difficulty: 2, prompt: '¿Dónde ___ las llaves del coche?', options: ['son', 'hay', 'están'], answer: 'están' },
              { type: 'choice', competency: 'grammar', difficulty: 2, prompt: 'Todos los días yo me ___ a las ocho.', options: ['ducho', 'ducha', 'duchas'], answer: 'ducho' },
              { type: 'choice', competency: 'grammar', difficulty: 2, prompt: 'Ellos ___ en una casa muy bonita.', options: ['viven', 'vivimos', 'vive'], answer: 'viven' },
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve a Lucía. Pergunta: ¿Qué día de la semana visita Lucía a sus abuelos?', say: 'Hola, soy Lucía. Los domingos por la mañana siempre visito a mis abuelos. Comemos paella todos juntos y por la tarde paseamos por el parque con nuestro perro.', options: ['Los domingos', 'Los sábados', 'Los lunes'], answer: 'Los domingos' },
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve a Lucía. Pergunta: ¿En qué momento del día los visita?', say: 'Hola, soy Lucía. Los domingos por la mañana siempre visito a mis abuelos. Comemos paella todos juntos y por la tarde paseamos por el parque con nuestro perro.', options: ['Por la mañana', 'Por la noche', 'Al mediodía'], answer: 'Por la mañana' },
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve a Lucía. Pergunta: ¿Qué comen todos juntos?', say: 'Hola, soy Lucía. Los domingos por la mañana siempre visito a mis abuelos. Comemos paella todos juntos y por la tarde paseamos por el parque con nuestro perro.', options: ['Paella', 'Tortilla', 'Gazpacho'], answer: 'Paella' },
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve a Lucía. Pergunta: ¿Qué hacen por la tarde?', say: 'Hola, soy Lucía. Los domingos por la mañana siempre visito a mis abuelos. Comemos paella todos juntos y por la tarde paseamos por el parque con nuestro perro.', options: ['Pasean por el parque', 'Van al cine', 'Juegan al fútbol'], answer: 'Pasean por el parque' },
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve a Lucía. Pergunta: ¿Qué animal los acompaña?', say: 'Hola, soy Lucía. Los domingos por la mañana siempre visito a mis abuelos. Comemos paella todos juntos y por la tarde paseamos por el parque con nuestro perro.', options: ['Un perro', 'Un gato', 'Un pájaro'], answer: 'Un perro' },
              { type: 'speak', competency: 'speaking', difficulty: 2, prompt: 'Diz em voz alta a frase abaixo.', say: 'Hola, me llamo Carlos.' },
              { type: 'speak', competency: 'speaking', difficulty: 3, prompt: 'Diz em voz alta a frase abaixo.', say: 'Todos los días me levanto a las siete y media.' },
              { type: 'order', competency: 'writing', difficulty: 2, prompt: 'Ordena as palavras: español / estudia / María / en / escuela / una', words: ['español', 'estudia', 'María', 'en', 'escuela', 'una'], answer: 'María estudia español en una escuela', accept: ['En una escuela María estudia español', 'María estudia en una escuela español'] },
              { type: 'write', competency: 'writing', difficulty: 2, prompt: 'Corrige a frase: "Yo es muy contento hoy."', answer: 'Yo estoy muy contento hoy.', mistakes: [['\\b(soy|es)\\b', '«Contento» é um estado de hoje, por isso usa-se «estar»: «estoy».']], accept: ['Yo estoy muy contento hoy.', 'yo estoy muy contento hoy', 'estoy muy contento hoy', 'Hoy estoy muy contento.', 'Yo hoy estoy muy contento.'] },
              { type: 'write', competency: 'writing', difficulty: 2, prompt: 'Passa para o plural: "El libro está encima de la mesa."', answer: 'Los libros están encima de las mesas.', accept: ['Los libros están encima de las mesas.', 'los libros están encima de las mesas', 'los libros estan encima de las mesas'] },
              { type: 'write', competency: 'writing', difficulty: 2, prompt: 'Escreve a pergunta para esta resposta: "Vivo en Lisboa."', answer: '¿Dónde vives?', accept: ['dónde vives', 'donde vives', '¿dónde vives?', '¿Dónde vives tú?', '¿Dónde vive usted?', '¿En qué ciudad vives?'] },
            ],
          },
          { id: 'es-u1-l3', title: 'Despedidas', bank: ['es-a1-vocab-despedida-001'] },
        ],
      },
      // Unidades 2 e 3: exercícios originais, inspirados nos temas do curso de principiantes
      // "Online Language Support" da EU Academy (café, compras, gostos, caminhos). Nenhum texto foi copiado.
      // Escritos pelo assistente em 2026-12-01: ainda por rever pelo responsável do projeto.
      {
        id: 'es-u2',
        title: 'Unidade 2 · No café, nas compras e na rua (contexto: dia a dia e viagens)',
        level: 'A1',
        lessons: [
          {
            id: 'es-u2-l1',
            title: 'No café',
            exercises: [
              { type: 'choice', competency: 'vocabulary', difficulty: 1, prompt: 'Como se diz "água" em espanhol?', options: ['Agua', 'Leche', 'Pan', 'Zumo'], answer: 'Agua' },
              { type: 'match', competency: 'vocabulary', difficulty: 1, prompt: 'Liga cada palavra à sua tradução.', pairs: [['Leche', 'Leite'], ['Té', 'Chá'], ['Zumo de naranja', 'Sumo de laranja'], ['Bocadillo', 'Sanduíche']] },
              { type: 'listen', competency: 'listening', difficulty: 1, prompt: 'Ouve e escolhe a frase que ouviste.', say: 'Un café con leche, por favor.', options: ['Un café con leche, por favor.', 'Un té con leche, por favor.', 'Un café solo, por favor.'], answer: 'Un café con leche, por favor.' },
              { type: 'order', competency: 'grammar', difficulty: 2, prompt: 'Ordena as palavras para dizer "Queria um chá, por favor".', words: ['favor', 'por', 'té', 'un', 'Quería'], answer: 'Quería un té por favor', accept: ['Por favor quería un té'] },
              { type: 'choice', competency: 'reading', difficulty: 2, prompt: 'O empregado pergunta "¿Algo más?". O que quer dizer?', options: ['Mais alguma coisa?', 'Quanto custa?', 'Pode sentar-se.'], answer: 'Mais alguma coisa?' },
              { type: 'choice', competency: 'grammar', difficulty: 2, prompt: 'Para pedir a conta ao empregado: "¿Me ___ la cuenta, por favor?"', options: ['trae', 'traigo', 'traemos'], answer: 'trae' },
              { type: 'write', competency: 'writing', difficulty: 2, prompt: 'Escreve em espanhol: "Uma garrafa de água, por favor."', answer: 'Una botella de agua, por favor.', accept: ['Una botella de agua, por favor.', 'una botella de agua'] },
              { type: 'speak', competency: 'speaking', difficulty: 3, prompt: 'Diz em voz alta a frase abaixo.', say: 'La cuenta, por favor.' },
            ],
          },
          {
            id: 'es-u2-l2',
            title: 'Às compras',
            exercises: [
              { type: 'match', competency: 'vocabulary', difficulty: 1, prompt: 'Liga cada palavra à sua tradução.', pairs: [['Manzanas', 'Maçãs'], ['Pan', 'Pão'], ['Queso', 'Queijo'], ['Huevos', 'Ovos']] },
              { type: 'choice', competency: 'vocabulary', difficulty: 1, prompt: 'Como se diz "Quanto custa?" em espanhol?', options: ['¿Cuánto cuesta?', '¿Cuántos años tiene?', '¿Dónde está?'], answer: '¿Cuánto cuesta?' },
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve o preço e escolhe o valor certo.', say: 'Son tres euros con cincuenta.', options: ['3,50 €', '13,50 €', '3,15 €'], answer: '3,50 €' },
              { type: 'choice', competency: 'grammar', difficulty: 2, prompt: '¿___ manzanas quiere?', options: ['Cuántas', 'Cuántos', 'Cuánto'], answer: 'Cuántas' },
              { type: 'choice', competency: 'grammar', difficulty: 2, prompt: '¿Cuánto ___ los tomates?', options: ['cuestan', 'cuesta', 'cuesto'], answer: 'cuestan' },
              { type: 'choice', competency: 'reading', difficulty: 2, prompt: 'Lê a lista: "Lista de la compra: leche, pan, dos kilos de patatas, seis huevos." Quantos ovos são precisos?', options: ['Dois', 'Seis', 'Dez'], answer: 'Seis' },
              { type: 'order', competency: 'grammar', difficulty: 2, prompt: 'Ordena as palavras para dizer "Queria um quilo de tomates".', words: ['tomates', 'de', 'kilo', 'un', 'Quería'], answer: 'Quería un kilo de tomates' },
              { type: 'write', competency: 'writing', difficulty: 2, prompt: 'Escreve em espanhol: "Quanto custa o pão?"', answer: '¿Cuánto cuesta el pan?', mistakes: [['\\bcuanto (custa|costa)\\b', 'Em espanhol, «custar» é «costar», e com o «o» passa a «ue»: «cuesta».']], accept: ['¿Cuánto cuesta el pan?', 'cuanto cuesta el pan'] },
              { type: 'speak', competency: 'speaking', difficulty: 3, prompt: 'Diz em voz alta a frase abaixo.', say: '¿Cuánto cuesta?' },
            ],
          },
          {
            id: 'es-u2-l3',
            title: 'Gosto e não gosto',
            exercises: [
              { type: 'choice', competency: 'vocabulary', difficulty: 1, prompt: 'Como se diz "Eu gosto de chocolate" em espanhol?', options: ['Me gusta el chocolate', 'Soy chocolate', 'Tengo chocolate'], answer: 'Me gusta el chocolate' },
              { type: 'match', competency: 'vocabulary', difficulty: 1, prompt: 'Liga cada expressão à sua tradução.', pairs: [['Me gusta', 'Eu gosto'], ['Me encanta', 'Eu adoro'], ['No me gusta', 'Eu não gosto'], ['Odio', 'Eu detesto']] },
              { type: 'choice', competency: 'grammar', difficulty: 2, prompt: 'A mi hermana le ___ los perros.', options: ['gustan', 'gusta', 'gusto'], answer: 'gustan' },
              { type: 'choice', competency: 'grammar', difficulty: 3, prompt: 'A nosotros nos ___ bailar.', options: ['gusta', 'gustan', 'gustamos'], answer: 'gusta' },
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve. De que é que esta pessoa não gosta?', say: 'Me encanta la música, pero no me gusta bailar.', options: ['Dançar', 'Ouvir música', 'Cantar'], answer: 'Dançar' },
              { type: 'order', competency: 'grammar', difficulty: 2, prompt: 'Ordena as palavras para dizer "Ele não gosta de peixe".', words: ['pescado', 'el', 'gusta', 'le', 'No'], answer: 'No le gusta el pescado' },
              { type: 'write', competency: 'writing', difficulty: 3, prompt: 'Escreve em espanhol: "Eu gosto de ler."', answer: 'Me gusta leer.', mistakes: [['\\b(gusto|gusta) de\\b', 'Em espanhol, «gostar de» diz-se «me gusta», sem «de»: «Me gusta leer».'], ['^yo gusto\\b', 'Em espanhol, «eu gosto» diz-se «me gusta»: quem «gosta» é a coisa de que gostas.']], accept: ['Me gusta leer.', 'a mí me gusta leer', 'a mi me gusta leer', 'Me encanta leer.'] },
              { type: 'speak', competency: 'speaking', difficulty: 3, prompt: 'Diz em voz alta a frase abaixo.', say: 'Me gusta mucho leer.' },
            ],
          },
          {
            id: 'es-u2-l4',
            title: 'Onde fica...?',
            exercises: [
              { type: 'match', competency: 'vocabulary', difficulty: 1, prompt: 'Liga cada palavra à sua tradução.', pairs: [['Izquierda', 'Esquerda'], ['Derecha', 'Direita'], ['Todo recto', 'Em frente'], ['Calle', 'Rua']] },
              { type: 'choice', competency: 'vocabulary', difficulty: 1, prompt: 'Como se pergunta "Onde fica a estação?" em espanhol?', options: ['¿Dónde está la estación?', '¿Qué es la estación?', '¿Cuándo es la estación?'], answer: '¿Dónde está la estación?' },
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve e escolhe a frase que ouviste.', say: 'Gire a la izquierda en el banco.', options: ['Gire a la izquierda en el banco.', 'Gire a la derecha en el banco.', 'Gire a la izquierda en el parque.'], answer: 'Gire a la izquierda en el banco.' },
              { type: 'choice', competency: 'reading', difficulty: 2, prompt: 'Lê: "Siga todo recto. El museo está al lado de la farmacia." Onde fica o museu?', options: ['Ao lado da farmácia', 'Em frente à farmácia', 'Atrás da farmácia'], answer: 'Ao lado da farmácia' },
              { type: 'choice', competency: 'grammar', difficulty: 2, prompt: 'El banco ___ en la plaza mayor.', options: ['está', 'es', 'hay'], answer: 'está' },
              { type: 'order', competency: 'grammar', difficulty: 2, prompt: 'Ordena as palavras para dizer "Apanhe a segunda rua à direita".', words: ['derecha', 'la', 'a', 'calle', 'segunda', 'la', 'Tome'], answer: 'Tome la segunda calle a la derecha' },
              { type: 'write', competency: 'writing', difficulty: 3, prompt: 'Escreve em espanhol: "Onde fica a farmácia?"', answer: '¿Dónde está la farmacia?', mistakes: [['\\bdonde es la farmacia\\b|\\bdónde es la farmacia\\b', 'Para dizer onde algo fica, usa-se «estar»: «¿Dónde está…?».']], accept: ['¿Dónde está la farmacia?', 'donde esta la farmacia', 'donde está la farmacia'] },
              { type: 'speak', competency: 'speaking', difficulty: 3, prompt: 'Diz em voz alta a frase abaixo.', say: 'Perdone, ¿dónde está la estación?' },
            ],
          },
        ],
      },
      {
        id: 'es-u3',
        title: 'Unidade 3 · Restaurante e caminhos (contexto: viagens)',
        level: 'A2',
        lessons: [
          {
            id: 'es-u3-l1',
            title: 'Reservar e pedir no restaurante',
            exercises: [
              { type: 'choice', competency: 'vocabulary', difficulty: 1, prompt: '"Primer plato", "segundo plato" e "postre" são...', options: ['Partes de uma refeição', 'Tipos de bebida', 'Formas de pagar'], answer: 'Partes de uma refeição' },
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve. Para quantas pessoas é a reserva?', say: 'Quería reservar una mesa para cuatro personas a las nueve.', options: ['Dos', 'Cuatro', 'Nueve'], answer: 'Cuatro' },
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve outra vez. A que horas é a reserva?', say: 'Quería reservar una mesa para cuatro personas a las nueve.', options: ['A las cuatro', 'A las nueve', 'A las seis'], answer: 'A las nueve' },
              { type: 'choice', competency: 'grammar', difficulty: 2, prompt: 'Ayer ___ en un restaurante muy bueno.', options: ['cenamos', 'cenaremos', 'cenar'], answer: 'cenamos' },
              { type: 'choice', competency: 'grammar', difficulty: 2, prompt: 'Hemos ___ una mesa para dos.', options: ['reservado', 'reservar', 'reservando'], answer: 'reservado' },
              { type: 'choice', competency: 'reading', difficulty: 2, prompt: 'Lê: "Perdone, pero la sopa está fría. ¿Me la puede calentar, por favor?" O que pede o cliente?', options: ['Que aqueçam a sopa', 'Outra sopa diferente', 'A conta'], answer: 'Que aqueçam a sopa' },
              { type: 'order', competency: 'grammar', difficulty: 3, prompt: 'Ordena as palavras para pedir a conta.', words: ['cuenta', 'la', 'trae', 'Nos', 'por', 'favor'], answer: 'Nos trae la cuenta por favor', accept: ['Por favor nos trae la cuenta'] },
              { type: 'write', competency: 'writing', difficulty: 3, prompt: 'Escreve em espanhol: "Sou alérgico a frutos secos."', answer: 'Soy alérgico a los frutos secos.', mistakes: [['^(estoy|tengo) alergi', 'Ser alérgico é uma característica: diz-se «Soy alérgico…». Também se pode dizer «Tengo alergia a los frutos secos».']], accept: ['Soy alérgico a los frutos secos.', 'soy alergico a los frutos secos', 'soy alérgica a los frutos secos', 'soy alergica a los frutos secos', 'soy alérgico a frutos secos'] },
              { type: 'speak', competency: 'speaking', difficulty: 3, prompt: 'Diz em voz alta a frase abaixo.', say: 'Para mí, el pescado del día, por favor.' },
            ],
          },
          {
            id: 'es-u3-l2',
            title: 'Explicar o caminho',
            exercises: [
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve. Que rua deves apanhar?', say: 'Siga por esta calle y tome la segunda a la izquierda. Correos está enfrente de la iglesia.', options: ['La primera a la izquierda', 'La segunda a la izquierda', 'La segunda a la derecha'], answer: 'La segunda a la izquierda' },
              { type: 'listen', competency: 'listening', difficulty: 2, prompt: 'Ouve outra vez. Onde fica o correio?', say: 'Siga por esta calle y tome la segunda a la izquierda. Correos está enfrente de la iglesia.', options: ['Enfrente de la iglesia', 'Al lado de la iglesia', 'Detrás de la iglesia'], answer: 'Enfrente de la iglesia' },
              { type: 'choice', competency: 'vocabulary', difficulty: 2, prompt: 'O que quer dizer "cruce"?', options: ['Cruzamento', 'Ponte', 'Rotunda'], answer: 'Cruzamento' },
              { type: 'choice', competency: 'grammar', difficulty: 3, prompt: '¿Sabe usted dónde ___ el museo?', options: ['está', 'es', 'hay'], answer: 'está' },
              { type: 'choice', competency: 'reading', difficulty: 2, prompt: 'Lê: "Está a unos diez minutos a pie, o puede coger el autobús número 12." O que é verdade?', options: ['Fica a cerca de 10 minutos a pé', 'Fica a 12 minutos a pé', 'Só se chega de autocarro'], answer: 'Fica a cerca de 10 minutos a pé' },
              { type: 'order', competency: 'grammar', difficulty: 2, prompt: 'Ordena as palavras para perguntar "Fica longe daqui?".', words: ['aquí', 'de', 'lejos', 'Está'], answer: 'Está lejos de aquí' },
              { type: 'write', competency: 'writing', difficulty: 3, prompt: 'Escreve em espanhol: "Pode dizer-me onde fica a estação?"', answer: '¿Me puede decir dónde está la estación?', accept: ['¿Me puede decir dónde está la estación?', 'me puede decir donde esta la estacion', 'puede decirme dónde está la estación', 'puede decirme donde esta la estacion', 'me podría decir dónde está la estación', 'me podria decir donde esta la estacion', '¿Podría decirme dónde está la estación?', '¿Me puede decir dónde queda la estación?', '¿Puede decirme dónde queda la estación?'] },
              { type: 'speak', competency: 'speaking', difficulty: 3, prompt: 'Diz em voz alta a frase abaixo.', say: '¿Está lejos de aquí?' },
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
          example: 'My name is Ana.',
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
