// Banco de questões: formato dos dados e filtro por estado editorial.
//
// REGRA: criar uma questão aqui NÃO a torna validada. Só uma pessoa identificada pode registar a revisão,
// editando este ficheiro (ver docs/revisao-banco-questoes.md). A aplicação nunca promove um item sozinha.
//
// Estados editoriais:
//   draft           rascunho ainda não revisto
//   needs_review    preparado para revisão
//   reviewed        revisto por uma pessoa identificada
//   needs_revision  requer alterações
//   published       aprovado e disponível para uso
//
// Só itens "published" e bem formados são elegíveis para lições ou diagnóstico.
// O conteúdo atual das lições (js/lessons.js) é um conjunto separado e não passa por este banco.

function createBank(initialItems) {
  const STATES = ['draft', 'needs_review', 'reviewed', 'needs_revision', 'published'];
  const ELIGIBLE_STATES = ['published'];
  const LANGS = ['en', 'fr', 'es'];
  const LEVELS = ['Pré-A1', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  const SKILLS = ['listening', 'reading', 'speaking', 'writing'];
  // Tipos que a aplicação já executa.
  const TYPES = ['choice', 'listen', 'order', 'match', 'write', 'speak'];

  const items = initialItems.map((i) => ({ ...i }));

  // Lista de problemas de um item. Lista vazia = item bem formado.
  function problems(item) {
    const p = [];
    if (!item.id) p.push('falta identificador');
    if (!LANGS.includes(item.lang)) p.push('idioma inválido');
    if (!LEVELS.includes(item.level)) p.push('nível inválido');
    if (!SKILLS.includes(item.competency)) p.push('competência inválida');
    if (!TYPES.includes(item.type)) p.push('tipo de exercício não suportado pela aplicação');
    if (!STATES.includes(item.state)) p.push('estado editorial inválido');
    if (item.type === 'choice' && Array.isArray(item.options) && !item.options.includes(item.answer)) {
      p.push('resposta certa fora das opções');
    }
    if (item.type === 'order' && Array.isArray(item.words)) {
      const a = String(item.answer || '').split(' ').slice().sort().join(' ');
      const b = item.words.slice().sort().join(' ');
      if (a !== b) p.push('palavras do exercício não correspondem à resposta');
    }
    if (item.state === 'reviewed' || item.state === 'published') {
      if (!item.reviewer || !item.reviewedAt) p.push('marcado como revisto sem revisor identificado e data');
    }
    return p;
  }

  // Itens que podem aparecer em lições ou diagnóstico: só publicados e bem formados.
  function eligible(filter = {}) {
    return items.filter(
      (i) =>
        ELIGIBLE_STATES.includes(i.state) &&
        problems(i).length === 0 &&
        (!filter.lang || i.lang === filter.lang) &&
        (!filter.level || i.level === filter.level) &&
        (!filter.competency || i.competency === filter.competency)
    );
  }

  // Perguntas do teste rápido: só publicadas, de escolha múltipla, de níveis Pré-A1 e A1.
  const QUICK_LEVELS = ['Pré-A1', 'A1'];
  function quickItems(lang) {
    return eligible({ lang }).filter((i) => i.type === 'choice' && QUICK_LEVELS.includes(i.level));
  }

  // Classificação indicativa. Precisa de pelo menos 3 respostas no total e 2 em perguntas de A1.
  // A1 se pelo menos 70% das respostas de A1 estiverem certas; caso contrário Pré-A1. Sem dados suficientes: null.
  function levelFromQuick(results) {
    if (results.length < 3) return null;
    const a1 = results.filter((r) => r.level === 'A1');
    if (a1.length < 2) return null;
    const ratio = a1.filter((r) => r.ok).length / a1.length;
    return ratio >= 0.7 ? 'A1' : 'Pré-A1';
  }

  // Contagem por estado editorial.
  function summary() {
    const out = {};
    STATES.forEach((s) => (out[s] = 0));
    items.forEach((i) => {
      if (out[i.state] !== undefined) out[i.state]++;
    });
    return out;
  }

  return {
    STATES,
    LEVELS,
    SKILLS,
    TYPES,
    items: () => items.map((i) => ({ ...i })),
    problems,
    eligible,
    quickItems,
    levelFromQuick,
    summary,
  };
}

// Itens iniciais: todos em rascunho. Não são conteúdo validado.
const DRAFT_ITEMS = [
  {
    id: 'en-a2-reading-rotina-001',
    lang: 'en',
    level: 'A2',
    competency: 'reading',
    subskill: 'compreensão de texto curto',
    theme: 'rotina diária',
    objective: 'Encontrar uma informação concreta num texto curto sobre a rotina.',
    qecrRef: 'Compreensão escrita, A2: textos curtos e simples (QECR, Companion volume).',
    type: 'choice',
    instructions: 'Lê o texto e escolhe a resposta certa.',
    prompt: 'Anna gets up at seven. She has coffee and then she goes to work by bus. What time does Anna get up?',
    options: ['At six', 'At seven', 'At eight'],
    answer: 'At seven',
    feedback: 'O texto diz que a Anna acorda às sete.',
    state: 'draft',
    reviewer: null,
    reviewedAt: null,
    reviewerNotes: '',
  },
  {
    id: 'en-a2-grammar-transporte-002',
    lang: 'en',
    level: 'A2',
    competency: 'reading',
    subskill: 'gramática: ordem das palavras',
    theme: 'transportes',
    objective: 'Construir uma frase simples no presente com a terceira pessoa.',
    qecrRef: 'Gramática em contexto, A2 (QECR, Companion volume).',
    type: 'order',
    instructions: 'Ordena as palavras para formar a frase.',
    prompt: 'Ordena as palavras para dizer "Ela vai para o trabalho de autocarro".',
    words: ['bus', 'by', 'work', 'to', 'goes', 'She'],
    answer: 'She goes to work by bus',
    feedback: 'Na terceira pessoa do singular, o verbo "go" passa a "goes".',
    state: 'draft',
    reviewer: null,
    reviewedAt: null,
    reviewerNotes: '',
  },
  {
    id: 'es-a1-vocab-despedida-001',
    lang: 'es',
    level: 'A1',
    competency: 'reading',
    subskill: 'vocabulário',
    theme: 'cumprimentos',
    objective: 'Reconhecer a palavra para uma despedida simples.',
    qecrRef: 'Vocabulário de sobrevivência, A1 (QECR, Companion volume).',
    type: 'choice',
    instructions: 'Escolhe a tradução certa.',
    prompt: 'Como se diz "Adeus" em espanhol?',
    options: ['Hola', 'Adiós', 'Gracias'],
    answer: 'Adiós',
    feedback: '"Adiós" é a despedida; "Hola" é o cumprimento.',
    state: 'draft',
    reviewer: null,
    reviewedAt: null,
    reviewerNotes: '',
  },
];

const Bank = createBank(DRAFT_ITEMS);
