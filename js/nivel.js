// Teste de nível por blocos: a lógica, sem ecrã (o ecrã está em js/placement.js).
//
// 1. Base A1 (mostrada como "Nível A1"): até 2 perguntas por área, só nas áreas que o idioma tem.
//    Respostas saltadas ou sem verificação (ok === null) não contam.
//    Menos de 50% certas: Pré-A1. De 50% a 69%: A1 em consolidação. Em ambos os casos o teste acaba.
//    70% ou mais: A1, e começa a subida.
// 2. Subida: um bloco de 4 perguntas por nível (A2, B1, B2, C1), só de escolha e de ouvir.
//    3 certas no bloco: o nível fica alcançado. 2 erros no bloco: o teste acaba no nível anterior.
//    Entre níveis, o aluno escolhe continuar ou parar.
//
// O estado é um objeto simples (guardável em JSON), para o diagnóstico poder ser pausado e retomado.
const LevelTest = (() => {
  const VERSION = 2;
  const PER_AREA = 2;
  const CLIMB = ['A2', 'B1', 'B2', 'C1'];
  const BLOCK_SIZE = 4;
  const PASS = 3;
  const FAIL = 2;
  const MIN_BASE = 4; // perguntas mínimas na base para o teste fazer sentido
  const LOW_CONFIDENCE_BELOW = 8;

  const LABELS = {
    'Pré-A1': 'Pré-A1 (a começar)',
    'A1-': 'A1 (em consolidação)',
  };

  // Escolhe a base: até PER_AREA itens por área, alternando as áreas (uma de cada, depois a segunda de cada).
  // "byArea" é { área: [{ key, ... }] } já ordenado do mais simples para o mais difícil.
  function pickBase(byArea, areaOrder) {
    const areas = areaOrder.filter((a) => (byArea[a] || []).length);
    const out = [];
    for (let round = 0; round < PER_AREA; round++) {
      areas.forEach((a) => {
        if (byArea[a][round]) out.push(byArea[a][round].key);
      });
    }
    return { keys: out, areas };
  }

  // Bloco de um nível: até BLOCK_SIZE chaves, primeiro as de ouvir, evitando as já vistas quando possível.
  function pickBlock(pool, seen) {
    const seenSet = new Set(seen || []);
    const fresh = pool.filter((p) => !seenSet.has(p.key));
    const source = fresh.length >= BLOCK_SIZE ? fresh : pool;
    const listen = source.filter((p) => p.type === 'listen');
    const rest = source.filter((p) => p.type !== 'listen');
    return [...listen.slice(0, 1), ...rest, ...listen.slice(1)].slice(0, BLOCK_SIZE).map((p) => p.key);
  }

  // Níveis da subida com perguntas suficientes neste idioma.
  function climbLevels(poolsByLevel) {
    return CLIMB.filter((l) => (poolsByLevel[l] || []).length >= BLOCK_SIZE);
  }

  function start(baseKeys, levels) {
    return {
      v: VERSION,
      phase: 'base',
      base: baseKeys.slice(),
      i: 0,
      counted: 0,
      correct: 0,
      levels: levels.slice(),
      reached: null,
      level: null,
      block: [],
      bi: 0,
      bOk: 0,
      bBad: 0,
      next: null,
      seen: baseKeys.slice(),
      answered: 0,
    };
  }

  function startBlock(s, level, poolsByLevel) {
    const block = pickBlock(poolsByLevel[level] || [], s.seen);
    return {
      ...s,
      phase: 'block',
      level,
      block,
      bi: 0,
      bOk: 0,
      bBad: 0,
      next: null,
      seen: [...s.seen, ...block.filter((k) => !s.seen.includes(k))],
    };
  }

  const nextLevelAfter = (s, level) => {
    const idx = s.levels.indexOf(level);
    return idx >= 0 ? s.levels[idx + 1] || null : s.levels[0] || null;
  };

  // Regista uma resposta (true, false, ou null = não conta) e devolve o novo estado.
  function answer(s, ok, poolsByLevel) {
    if (s.phase === 'base') {
      const n = { ...s, i: s.i + 1 };
      if (ok !== null && ok !== undefined) {
        n.counted++;
        n.answered++;
        if (ok) n.correct++;
      }
      if (n.i < n.base.length) return n;
      if (!n.counted) return { ...n, phase: 'done', reached: null };
      const rate = n.correct / n.counted;
      if (rate < 0.5) return { ...n, phase: 'done', reached: 'Pré-A1' };
      if (rate < 0.7) return { ...n, phase: 'done', reached: 'A1-' };
      const first = n.levels[0];
      const withA1 = { ...n, reached: 'A1' };
      return first ? startBlock(withA1, first, poolsByLevel) : { ...withA1, phase: 'done' };
    }
    if (s.phase === 'block') {
      const n = { ...s, bi: s.bi + 1 };
      if (ok !== null && ok !== undefined) {
        n.answered++;
        if (ok) n.bOk++;
        else n.bBad++;
      }
      if (n.bOk >= PASS) {
        const next = nextLevelAfter(n, n.level);
        const passed = { ...n, reached: n.level };
        return next ? { ...passed, phase: 'checkpoint', next } : { ...passed, phase: 'done' };
      }
      if (n.bBad >= FAIL || n.bi >= n.block.length) return { ...n, phase: 'done' };
      return n;
    }
    return s;
  }

  // No ponto de paragem: continuar para o nível seguinte, ou parar aqui.
  function continueClimb(s, poolsByLevel) {
    if (s.phase !== 'checkpoint' || !s.next) return s;
    return startBlock(s, s.next, poolsByLevel);
  }

  function stop(s) {
    return { ...s, phase: 'done' };
  }

  // Chave da pergunta que está a ser mostrada, ou null.
  function current(s) {
    if (s.phase === 'base') return s.base[s.i] || null;
    if (s.phase === 'block') return s.block[s.bi] || null;
    return null;
  }

  function progress(s) {
    if (s.phase === 'base') return { label: `Nível A1 · pergunta ${s.i + 1} de ${s.base.length}`, now: s.i, max: s.base.length };
    if (s.phase === 'block') return { label: `Nível ${s.level} · pergunta ${s.bi + 1} de ${s.block.length}`, now: s.bi, max: s.block.length };
    return null;
  }

  function result(s) {
    const code = s.reached;
    return {
      code,
      level: code ? LABELS[code] || code : null,
      confidence: s.answered < LOW_CONFIDENCE_BELOW ? 'baixa' : 'média',
      total: s.answered,
      top: s.levels.length ? s.levels[s.levels.length - 1] : 'A1',
    };
  }

  return {
    VERSION,
    CLIMB,
    BLOCK_SIZE,
    MIN_BASE,
    pickBase,
    pickBlock,
    climbLevels,
    start,
    answer,
    continueClimb,
    stop,
    current,
    progress,
    result,
  };
})();
