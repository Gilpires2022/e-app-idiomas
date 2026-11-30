// Percurso personalizado: diagnóstico inicial, autoavaliação, comparação com os resultados e recomendações.
// Tudo é uma estimativa baseada nos exercícios feitos, não uma certificação oficial.
const Placement = (() => {
  const MIN_EVIDENCE = 2; // respostas mínimas numa área para dar uma primeira impressão
  const SOLID_EVIDENCE = 5; // abaixo disto, a impressão aparece como "Primeiros sinais", sem alarme
  let ctx = { onStartLesson: () => {}, onHome: () => {} };

  const screenEl = () => document.getElementById('screen');

  // Opções da autoavaliação. "area" indica a área de exercícios a que se referem.
  // As opções de incerteza não contam como prova de ausência de dificuldades.
  const SELF_OPTIONS = [
    { id: 'listening', label: 'Compreender o que ouço', area: 'listening' },
    { id: 'reading', label: 'Compreender textos', area: 'reading' },
    { id: 'speaking', label: 'Falar com confiança', area: 'speaking' },
    { id: 'writing', label: 'Escrever', area: 'writing' },
    { id: 'vocabulary', label: 'Memorizar ou usar vocabulário', area: 'vocabulary' },
    { id: 'grammar', label: 'Gramática e construção de frases', area: 'grammar' },
    { id: 'pronunciation', label: 'Pronunciar palavras', area: 'speaking' },
    { id: 'unsure', label: 'Ainda não tenho a certeza', special: true },
    { id: 'none-known', label: 'Acho que não tenho uma dificuldade específica', special: true },
    { id: 'discover', label: 'Prefiro descobrir através dos exercícios', special: true },
  ];
  const UNCERTAIN = ['unsure', 'none-known', 'discover'];

  // Áreas que o utilizador indicou (as opções de incerteza não entram aqui).
  function selfAreas(lang) {
    const ids = (Progress.selfAssessmentFor(lang) || { ids: [] }).ids;
    const areas = new Set();
    ids.forEach((id) => {
      const o = SELF_OPTIONS.find((x) => x.id === id);
      if (o && o.area) areas.add(o.area);
    });
    return areas;
  }

  const STATUS = {
    'nao-avaliado': { label: 'Ainda não avaliado', cls: 'neutral' },
    'so-autoavaliacao': { label: 'Indicada por ti, sem dados ainda', cls: 'neutral' },
    forca: { label: 'Ponto forte', cls: 'ok' },
    confianca: { label: 'Ponto forte, com confiança a ganhar', cls: 'ok' },
    desenvolvimento: { label: 'Em desenvolvimento', cls: '' },
    pratica: { label: 'Área a praticar', cls: 'warn' },
    reforcar: { label: 'Ponto a reforçar', cls: 'warn' },
    'sem-evidencia': { label: 'Dados insuficientes', cls: 'neutral' },
    'sem-conteudo': { label: 'Sem conteúdo ainda', cls: 'neutral' },
  };

  const MESSAGES = {
    forca: 'Os exercícios mostram um bom desempenho nesta área.',
    confianca:
      'Indicaste esta área como uma que queres reforçar, mas os exercícios mostram um bom desempenho. Vale a pena ganhar confiança com mais prática.',
    desenvolvimento: 'Estás no caminho certo; a prática vai consolidar esta área.',
    pratica: 'Indicaste esta área como uma que queres reforçar. Vamos trabalhá-la com exercícios adequados.',
    reforcar: 'Os exercícios sugerem um ponto a reforçar, que ainda não mencionaste. Podemos começar por aqui.',
    'nao-avaliado': 'Ainda não fizeste exercícios desta área, por isso não há nada a comparar.',
    'so-autoavaliacao': 'Indicaste esta área, mas ainda não há exercícios suficientes. Esta recomendação baseia-se só na tua autoavaliação.',
    'sem-evidencia': 'Ainda são precisas mais atividades nesta área para uma estimativa razoável.',
    'sem-conteudo': 'Este idioma ainda não tem exercícios nesta área.',
  };

  // Exercícios de cada área, do mais simples para o mais difícil.
  function itemsByCompetency(lang) {
    const course = COURSES[lang];
    const out = {};
    if (!course) return out;
    course.units.forEach((unit) =>
      unit.lessons.forEach((lesson) =>
        lesson.exercises.forEach((ex) => {
          if (!ex.competency) return;
          (out[ex.competency] = out[ex.competency] || []).push({ ...ex, lesson });
        })
      )
    );
    Object.values(out).forEach((list) => list.sort((a, b) => (a.difficulty || 1) - (b.difficulty || 1)));
    return out;
  }

  function lessonsFor(lang, competency) {
    const course = COURSES[lang];
    if (!course) return [];
    return course.units
      .flatMap((u) => u.lessons)
      .filter((l) => l.exercises.some((ex) => ex.competency === competency));
  }

  // Tendência: compara as últimas 5 respostas com as 5 anteriores.
  function trend(lang, competency) {
    const log = Progress.evidenceLogFor(lang, competency);
    if (log.length < 10) return null;
    const recent = log.slice(-5).filter((e) => e.ok).length / 5;
    const earlier = log.slice(-10, -5).filter((e) => e.ok).length / 5;
    if (recent - earlier >= 0.2) return '↑ a melhorar';
    if (earlier - recent >= 0.2) return '↓ a rever';
    return '→ estável';
  }

  // Média de tentativas por exercício numa área. Só usa registos que têm o campo (os antigos não têm).
  function attemptsAverage(lang, competency) {
    const withData = Progress.evidenceLogFor(lang, competency).filter((e) => typeof e.attempts === 'number');
    if (!withData.length) return null;
    return withData.reduce((sum, e) => sum + e.attempts, 0) / withData.length;
  }

  // Compara a autoavaliação com os resultados observados, para cada área.
  function assess(lang) {
    const items = itemsByCompetency(lang);
    const ev = Progress.evidenceFor(lang);
    const reported = selfAreas(lang);
    return COMPETENCIES.map((c) => {
      const e = ev[c.id] || { correct: 0, total: 0 };
      const rate = e.total ? e.correct / e.total : null;
      const self = reported.has(c.id);
      let status;
      if (!items[c.id]) status = 'sem-conteudo';
      else if (e.total < MIN_EVIDENCE) {
        if (self) status = 'so-autoavaliacao';
        else status = e.total ? 'sem-evidencia' : 'nao-avaliado';
      }
      else if (rate >= 0.7) status = self ? 'confianca' : 'forca';
      else if (rate < 0.5) status = self ? 'pratica' : 'reforcar';
      else status = 'desenvolvimento';
      return {
        competency: c,
        status,
        early: e.total >= MIN_EVIDENCE && e.total < SOLID_EVIDENCE,
        correct: e.correct,
        total: e.total,
        rate,
        reported: self,
        trend: trend(lang, c.id),
        attempts: attemptsAverage(lang, c.id),
      };
    });
  }

  // O que cada nível do QECR quer dizer, numa frase. Aparece junto à estimativa.
  const LEVEL_MEANING = {
    'Pré-A1': 'Pré-A1 quer dizer que ainda estás antes do primeiro nível do QECR. As lições começam aí.',
    'A1-': 'A1 é o primeiro nível do QECR: perceber e usar frases simples do dia a dia. Ainda estás a consolidá-lo.',
    A1: 'A1 é o primeiro nível do QECR: perceber e usar frases simples do dia a dia.',
    A2: 'A2: comunicar em situações simples e habituais, sobre temas do dia a dia.',
    B1: 'B1: lidar com a maior parte das situações de viagem e falar de temas conhecidos.',
    B2: 'B2: conversar com alguma fluência e perceber textos mais complexos.',
    C1: 'C1: usar a língua com flexibilidade, em contextos sociais, de estudo e de trabalho.',
  };

  // Áreas por prioridade: primeiro o que precisa de prática, depois o que falta observar.
  const PRIORITY = {
    pratica: 0,
    reforcar: 1,
    'so-autoavaliacao': 1,
    'sem-evidencia': 2,
    'nao-avaliado': 2,
    desenvolvimento: 3,
    confianca: 4,
    forca: 5,
  };

  function recommendations(lang, rows) {
    return rows
      .filter((r) => PRIORITY[r.status] !== undefined)
      .sort((a, b) => PRIORITY[a.status] - PRIORITY[b.status])
      .slice(0, 3)
      .map((row) => ({ row, lessons: lessonsFor(lang, row.competency.id) }));
  }

  // Perguntas do teste de nível (a lógica está em js/nivel.js):
  //   base  - exercícios das lições de nível A1 (ou sem nível, que são A1), até 2 por área;
  //   blocos - perguntas publicadas do banco, de escolha e de ouvir, de A2 a C1.
  // Cada pergunta tem uma chave estável ("L:lição#posição" ou "B:id"), para o teste poder ser retomado.
  function levelTestPools(lang) {
    const lookup = {};
    const byArea = {};
    const course = COURSES[lang];
    if (course) {
      course.units.forEach((unit) =>
        unit.lessons.forEach((lesson) =>
          (lesson.exercises || []).forEach((ex, idx) => {
            if (!ex.competency) return;
            if (ex.level && ex.level !== 'A1' && ex.level !== 'Pré-A1') return;
            const key = `L:${lesson.id}#${idx}`;
            lookup[key] = { ...ex, lesson };
            // "seen": a lição já foi tentada, e o aluno já viu esta pergunta e a resposta.
            const seen = Progress.isAttempted(lesson.id);
            (byArea[ex.competency] = byArea[ex.competency] || []).push({ key, difficulty: ex.difficulty || 1, seen });
          })
        )
      );
    }
    // Perguntas ainda não vistas primeiro; as das lições feitas só entram se a área não tiver outras.
    Object.values(byArea).forEach((list) => list.sort((a, b) => a.seen - b.seen || a.difficulty - b.difficulty));
    const poolsByLevel = {};
    if (typeof Bank !== 'undefined') {
      LevelTest.CLIMB.forEach((level) => {
        poolsByLevel[level] = Bank.eligible({ lang, level })
          .filter((i) => i.type === 'choice' || i.type === 'listen')
          .map((i) => {
            const key = 'B:' + i.id;
            lookup[key] = i;
            return { key, type: i.type };
          });
      });
    }
    const base = LevelTest.pickBase(byArea, COMPETENCIES.map((c) => c.id));
    const levels = LevelTest.climbLevels(poolsByLevel);
    return { base, poolsByLevel, levels, lookup, min: base.keys.length, max: base.keys.length + levels.length * LevelTest.BLOCK_SIZE };
  }

  // Pausa guardada que ainda serve: do formato atual, por acabar, e com todas as perguntas ainda existentes.
  function resumableDiagnostic(lang, pools = levelTestPools(lang)) {
    const pos = Progress.diagnosticPosFor(lang);
    if (!pos || pos.v !== LevelTest.VERSION || !['base', 'block', 'checkpoint'].includes(pos.phase)) return null;
    if (pos.phase === 'base' && pos.i === 0) return null;
    const keys = [...(pos.base || []), ...(pos.block || [])];
    if (keys.some((k) => !pools.lookup[k])) return null;
    return pos;
  }

  // Texto curto de onde ficou uma pausa.
  function pauseLabel(pos) {
    if (pos.phase === 'checkpoint') return `alcançaste ${pos.reached}, falta decidir se continuas para ${pos.next}`;
    const p = LevelTest.progress(pos);
    return p ? p.label.charAt(0).toLowerCase() + p.label.slice(1) : '';
  }

  // O diagnóstico precisa de um curso validado e de perguntas suficientes na base.
  function diagnosticReady(lang, pools = levelTestPools(lang)) {
    if (!courseValidated(lang)) {
      return { ok: false, reason: 'o conteúdo deste idioma ainda está em validação' };
    }
    if (pools.base.keys.length < LevelTest.MIN_BASE) {
      return { ok: false, reason: 'ainda não há perguntas suficientes para um teste de nível' };
    }
    return { ok: true, reason: '' };
  }

  // Tamanho do teste, para o anunciar antes de começar.
  function testSize(lang = Progress.lang) {
    const pools = levelTestPools(lang);
    const ready = diagnosticReady(lang, pools);
    return { ready: ready.ok, reason: ready.reason, min: pools.min, max: pools.max, top: pools.levels[pools.levels.length - 1] || 'A1' };
  }

  // Uma linha por área: o nome e o estado à vista; a explicação, a nota e as contagens abrem-se ao tocar.
  // Com poucas respostas, o estado aparece como "Primeiros sinais", em tom neutro: não se afirma mais do que se mede.
  function badgeFor(r) {
    // Indicada pelo aluno com uma só resposta: não dizer "sem dados" ao lado de "1 de 1 certa".
    if (r.status === 'so-autoavaliacao' && r.total) return { label: 'Indicada por ti, ainda com poucos dados', cls: 'neutral' };
    if (!r.early) return STATUS[r.status];
    const lean = r.rate >= 0.7 ? ': a correr bem' : r.rate < 0.5 ? ': a praticar' : '';
    return { label: 'Primeiros sinais' + lean, cls: 'neutral' };
  }

  // A explicação de cada estado; com poucas respostas, diz só que é uma primeira impressão.
  function messageFor(r) {
    if (!r.early) return MESSAGES[r.status];
    return `Ainda são poucas respostas (${r.total}), por isso é só uma primeira impressão. Com mais exercícios, a leitura fica mais segura.`;
  }

  function rowFor(r, skipped) {
    const row = el('details', 'comp-row');
    const summary = el('summary');
    const st = skipped && r.total < MIN_EVIDENCE ? { label: 'Não avaliada nesta sessão', cls: 'neutral' } : badgeFor(r);
    summary.append(el('span', 'area-name', r.competency.label), el('span', 'badge ' + st.cls, st.label));
    // A comparação com a autoavaliação fica à vista, sem abrir a linha.
    if (r.reported) {
      const seen = r.total ? `os exercícios: ${r.correct} de ${r.total} ${r.total === 1 ? 'certa' : 'certas'}` : 'ainda sem exercícios feitos';
      summary.appendChild(el('span', 'area-self', `Indicaste esta área · ${seen}`));
    }
    row.appendChild(summary);
    const more = el('div', 'area-more');
    more.appendChild(el('p', 'muted small', messageFor(r)));
    if (r.competency.note) more.appendChild(el('p', 'muted small', r.competency.note));
    if (r.total) {
      more.appendChild(el('p', 'muted small', `${r.correct} de ${r.total} ${r.total === 1 ? 'certa' : 'certas'}${r.trend ? ' · ' + r.trend : ''}`));
    }
    if (r.attempts !== null) {
      more.appendChild(el('p', 'muted small', `Tentativas: em média ${r.attempts.toFixed(1).replace('.', ',')} por exercício.*`));
    }
    row.appendChild(more);
    return row;
  }

  // A ressalva das tentativas aparece uma só vez, por baixo da lista das áreas.
  function areaList(wrap, rows, skipped = new Set()) {
    rows.forEach((r) => wrap.appendChild(rowFor(r, skipped.has(r.competency.id))));
    if (rows.some((r) => r.attempts !== null)) {
      wrap.appendChild(
        el('p', 'muted small area-footnote', '* As tentativas são só contexto: mais tentativas não indicam, por si só, falta de competência.')
      );
    }
  }

  // Cartão da estimativa, a partir do resultado guardado do teste de nível.
  function estimateCard(est) {
    const card = el('div', 'card');
    if (!est || !est.level) {
      card.appendChild(el('p', '', 'Não houve respostas suficientes para estimar um nível.'));
      return card;
    }
    card.appendChild(el('p', 'muted', 'Nível estimado (QECR, só indicativo)'));
    card.appendChild(el('p', 'level', est.level));
    const meaning = LEVEL_MEANING[est.code];
    if (meaning) card.appendChild(el('p', 'small', meaning));
    if (est.confidence && est.total) {
      card.appendChild(el('p', 'muted small', `Confiança: ${est.confidence} · ${est.total} respostas contadas`));
    }
    const reach = est.top ? ` Neste idioma, o teste vai até ${est.top}.` : '';
    card.appendChild(
      el('p', 'muted small', `É uma estimativa a partir de um teste curto, não uma certificação oficial.${reach}`)
    );
    return card;
  }

  // Ecrã principal do percurso: idioma, estimativa, áreas, recomendações e diagnóstico.
  function showPlan(lang = Progress.lang, notice) {
    const screen = screenEl();
    screen.innerHTML = '';
    const wrap = el('section');
    const back = el('button', 'btn back', '← Início');
    back.onclick = ctx.onHome;
    wrap.append(back, el('h1', '', 'O meu percurso'));
    // O idioma muda-se no ecrã inicial; aqui só se diz qual é, para não haver dois seletores.
    const langInfo = LANGUAGES.find((l) => l.code === lang);
    if (langInfo) wrap.appendChild(el('p', 'muted plan-lang', `${langInfo.flag} · ${langInfo.name}. Para mudar de idioma, volta ao início.`));
    if (notice) wrap.appendChild(el('p', 'notice', notice));

    // Diagnóstico em pausa: retomar fica logo no topo, não no fim da página.
    const pools = levelTestPools(lang);
    const ready = diagnosticReady(lang, pools);
    const paused = ready.ok ? resumableDiagnostic(lang, pools) : null;
    if (paused) {
      const resume = el('div', 'card resume-card');
      if (!notice) resume.appendChild(el('p', '', `Tens um diagnóstico em pausa: ${pauseLabel(paused)}.`));
      const go = el('button', 'btn primary', 'Continuar o diagnóstico');
      go.onclick = () => runDiagnostic(lang, true);
      const restart = el('button', 'btn', 'Recomeçar do início');
      // Confirmação na própria página (sem janela do browser): recomeçar perde o sítio da pausa.
      restart.onclick = () => {
        resume.innerHTML = '';
        const q = el('p', '', 'Recomeçar perde o sítio onde paraste. As respostas já dadas continuam guardadas. Queres mesmo recomeçar?');
        q.tabIndex = -1;
        const yes = el('button', 'btn primary', 'Sim, recomeçar');
        yes.onclick = () => runDiagnostic(lang, false);
        const no = el('button', 'btn', 'Não, manter a pausa');
        no.onclick = () => showPlan(lang);
        resume.append(q, yes, no);
        q.focus({ preventScroll: true });
      };
      resume.append(go, restart);
      wrap.appendChild(resume);
    }

    const placement = Progress.placementFor(lang);
    if (placement && placement.level) wrap.appendChild(estimateCard(placement));

    // Sem nível estimado (e sem pausa), o diagnóstico é o passo principal e fica no topo.
    const hasFullDiagnostic = placement && placement.confidence !== 'teste-rapido';
    if (!paused && !hasFullDiagnostic && ready.ok) {
      const startCard = el('div', 'card resume-card');
      startCard.appendChild(
        el('p', '', `Ainda não tens um nível estimado neste idioma. O diagnóstico tem entre ${pools.min} e ${pools.max} perguntas e vai até ${pools.levels[pools.levels.length - 1] || 'A1'}.`)
      );
      const diagTop = el('button', 'btn primary', 'Fazer diagnóstico');
      diagTop.onclick = () => runDiagnostic(lang, false);
      startCard.appendChild(diagTop);
      wrap.appendChild(startCard);
    }

    wrap.appendChild(el('h2', 'unit', 'Áreas'));
    const rows = assess(lang);
    areaList(wrap, rows);

    wrap.appendChild(el('h2', 'unit', 'Recomendado agora'));
    const recs = recommendations(lang, rows);
    if (!recs.length) wrap.appendChild(el('p', 'muted', 'Faz o diagnóstico para receberes recomendações.'));
    // Uma lição por recomendação, e só a primeira recomendação é ação principal.
    // Prefere lições por fazer do nível estimado para cima, e não repete a mesma lição em dois cartões.
    const placedCode = placementLevelCode(placement);
    const minLevel = Math.max(0, LEVEL_ORDER.indexOf(placedCode));
    const levelIdx = (l) => LEVEL_ORDER.indexOf(lessonLevel(lang, l.id));
    const used = new Set();
    // Uma sugestão à vista; as outras ficam recolhidas em "Ver mais".
    let moreBox = null;
    recs.forEach(({ row, lessons }, k) => {
      const card = el('div', 'card');
      card.appendChild(el('p', '', `${row.competency.label}: ${badgeFor(row).label.toLowerCase()}`));
      card.appendChild(el('p', 'muted small', messageFor(row)));
      const free = lessons.filter((l) => !used.has(l.id));
      if (lessons.length && !free.length) {
        card.appendChild(el('p', 'muted small', 'A lição sugerida acima também pratica esta área.'));
      } else if (lessons.length) {
        const lesson =
          free.find((l) => !Progress.isDone(l.id) && levelIdx(l) >= minLevel) ||
          free.find((l) => !Progress.isDone(l.id)) ||
          free[0];
        used.add(lesson.id);
        const done = Progress.isDone(lesson.id);
        const b = el('button', k === 0 && !done ? 'btn primary' : 'btn', `${done ? 'Rever' : 'Praticar'}: ${lesson.title}`);
        b.onclick = () => ctx.onStartLesson(lesson);
        card.appendChild(b);
        if (lessons.length > 1) {
          card.appendChild(el('p', 'muted small', `Há mais ${lessons.length - 1} ${lessons.length - 1 === 1 ? 'lição' : 'lições'} desta área na lista de lições.`));
        }
      } else {
        card.appendChild(el('p', 'muted small', 'Ainda não há exercícios desta área neste idioma.'));
      }
      if (k === 0) return wrap.appendChild(card);
      if (!moreBox) {
        moreBox = el('details', 'more-recs');
        const extra = recs.length - 1;
        moreBox.appendChild(el('summary', '', extra === 1 ? 'Ver mais 1 sugestão' : `Ver mais ${extra} sugestões`));
        wrap.appendChild(moreBox);
      }
      moreBox.appendChild(card);
    });

    wrap.appendChild(
      el('p', 'muted small', 'O diagnóstico é opcional. Podes usar as lições a qualquer momento.')
    );
    if (!ready.ok) {
      wrap.appendChild(
        el('p', 'notice', `O diagnóstico ainda não está disponível neste idioma: ${ready.reason}. Podes indicar as áreas que queres praticar.`)
      );
    }
    const actions = el('div', 'actions');
    // Com um nível já estimado, refazer o diagnóstico é uma ação secundária, no fim.
    if (!paused && hasFullDiagnostic && ready.ok) {
      const diag = el('button', 'btn', 'Atualizar diagnóstico');
      diag.onclick = () => runDiagnostic(lang, false);
      actions.appendChild(diag);
    }
    const selfBtn = el('button', 'btn', 'Indicar áreas a praticar');
    selfBtn.onclick = () =>
      askSelf(lang, new Set(), () => showPlan(lang, 'As áreas que indicaste foram guardadas e aparecem nas recomendações.'));
    const home = el('button', 'btn', 'Voltar ao início');
    home.onclick = ctx.onHome;
    actions.append(selfBtn, home);
    wrap.appendChild(actions);

    screen.appendChild(wrap);
    if (!wrap.querySelector('.resume-card p[tabindex]')) focusTitle(wrap);
  }

  // Diagnóstico: teste de nível por blocos (regras em js/nivel.js).
  // Cada resposta é guardada logo, e o estado do teste também: "Pausar" e "Continuar" retomam no mesmo sítio.
  // Com resume=false, recomeça do início.
  function runDiagnostic(lang, resume = true) {
    const pools = levelTestPools(lang);
    const ready = diagnosticReady(lang, pools);
    if (!ready.ok) {
      return showPlan(lang, `O diagnóstico ainda não está disponível neste idioma: ${ready.reason}.`);
    }
    let state = resume ? resumableDiagnostic(lang, pools) : null;
    if (!state) {
      Progress.clearDiagnosticPos(lang);
      state = LevelTest.start(pools.base.keys, pools.levels);
    }
    // Áreas sem perguntas neste idioma entram como "não avaliadas nesta sessão".
    const skipped = new Set([
      ...(state.skipped || []),
      ...COMPETENCIES.filter((c) => !pools.base.areas.includes(c.id)).map((c) => c.id),
    ]);

    const save = () => Progress.saveDiagnosticPos(lang, { ...state, skipped: [...skipped] });
    const advance = (ok) => {
      state = LevelTest.answer(state, ok, pools.poolsByLevel);
      step();
    };

    function step() {
      if (state.phase === 'done') {
        Progress.clearDiagnosticPos(lang);
        return showFinished(LevelTest.result(state));
      }
      save();
      if (state.phase === 'checkpoint') return showCheckpoint();
      showQuestion();
    }

    // Fim do teste: um momento próprio, com o nível, antes da pergunta sobre as áreas a praticar.
    function showFinished(res) {
      const screen = screenEl();
      screen.innerHTML = '';
      const wrap = el('section', 'checkpoint');
      const title = el('h1', '', 'Teste terminado');
      title.tabIndex = -1;
      wrap.appendChild(title);
      if (res.level) {
        wrap.appendChild(el('p', 'muted', 'O teu nível estimado'));
        wrap.appendChild(el('p', 'level level-reveal', res.level));
      } else {
        wrap.appendChild(el('p', '', 'Não houve respostas suficientes para estimar um nível.'));
      }
      wrap.appendChild(
        el('p', 'muted small', 'Antes de veres os resultados, uma pergunta rápida: em que áreas gostarias de praticar mais? Podes avançar sem escolher.')
      );
      const go = el('button', 'btn primary', 'Continuar');
      go.onclick = () => askSelf(lang, skipped, () => showResults(lang, skipped, res));
      wrap.appendChild(go);
      screen.appendChild(wrap);
      focusTitle(wrap);
    }

    // Barra de topo: "Pausar" e o progresso, também em texto.
    function topBar() {
      const top = el('div', 'diag-top');
      const pause = el('button', 'btn back', 'Pausar');
      pause.onclick = () =>
        showPlan(lang, `Diagnóstico em pausa: ${pauseLabel(state)}. As respostas já dadas ficam guardadas, e podes continuar daqui quando quiseres.`);
      top.appendChild(pause);
      const p = LevelTest.progress(state);
      if (p) {
        const bar = el('div', 'progress');
        bar.setAttribute('role', 'progressbar');
        bar.setAttribute('aria-valuemin', '0');
        bar.setAttribute('aria-valuemax', String(p.max));
        bar.setAttribute('aria-valuenow', String(p.now));
        bar.setAttribute('aria-valuetext', p.label);
        const fill = el('div', 'fill');
        fill.style.width = (p.now / p.max) * 100 + '%';
        bar.appendChild(fill);
        top.append(bar, el('p', 'diag-progress', p.label));
      }
      return top;
    }

    function showQuestion() {
      const ex = pools.lookup[LevelTest.current(state)];
      if (!ex) return advance(null); // pergunta que deixou de existir: segue sem contar
      const shownAt = Date.now();
      const screen = screenEl();
      screen.innerHTML = '';

      const box = el('div', 'exercise');
      const area = COMPETENCIES.find((c) => c.id === ex.competency);
      box.appendChild(el('p', 'diag-label', 'Área: ' + (area ? area.label : '')));
      const body = el('div');
      box.appendChild(body);
      screen.append(topBar(), box);

      const render = () =>
        Exercises.render(ex, lang, body, (ok, meta) => {
          Progress.recordEvidence(lang, ex.competency, ok, { ms: Date.now() - shownAt, attempts: meta.attempts });
          advance(ok);
        });

      if (ex.type === 'speak') {
        // A frase a dizer aparece sempre, antes dos botões, mesmo antes de ligar o microfone.
        const sayTarget = () => {
          const t = el('p', 'say-target', ex.say);
          t.lang = lang;
          return t;
        };
        if (!Speech.supportsVoice) {
          body.appendChild(el('h1', 'prompt', ex.prompt));
          body.appendChild(sayTarget());
          skipped.add(ex.competency);
          body.appendChild(
            el('p', 'notice', 'Este browser não tem reconhecimento de voz, por isso a expressão oral não foi avaliada.')
          );
          const cont = el('button', 'btn primary', 'Continuar');
          cont.onclick = () => advance(null);
          body.appendChild(cont);
          return;
        }
        body.appendChild(el('h1', 'prompt', ex.prompt));
        body.appendChild(sayTarget());
        body.appendChild(
          el('p', 'notice', 'Esta parte avalia a expressão oral com o microfone. Se preferires, podes saltá-la, e isso não conta como erro.')
        );
        focusTitle(screen);
        const use = el('button', 'btn primary', 'Usar o microfone');
        use.onclick = render;
        const skip = el('button', 'btn', 'Prefiro não falar agora');
        skip.onclick = () => {
          skipped.add(ex.competency);
          advance(null);
        };
        body.append(use, skip);
        return;
      }

      render();
    }

    // Entre níveis: o aluno escolhe se tenta o seguinte ou para com o nível alcançado.
    function showCheckpoint() {
      const screen = screenEl();
      screen.innerHTML = '';
      const wrap = el('section', 'checkpoint');
      screen.appendChild(topBar()); // "Pausar" também aqui
      wrap.appendChild(el('h1', '', `Chegaste a ${state.reached}`));
      wrap.appendChild(
        el('p', '', `Acertaste ${state.bOk} de ${state.bi} perguntas de ${state.reached}. Queres tentar o ${state.next}? São mais até ${LevelTest.BLOCK_SIZE} perguntas.`)
      );
      wrap.appendChild(el('p', 'muted small', `Se parares aqui, o resultado fica ${state.reached}.`));
      const actions = el('div', 'actions');
      const go = el('button', 'btn primary', `Continuar para ${state.next}`);
      go.onclick = () => {
        state = LevelTest.continueClimb(state, pools.poolsByLevel);
        step();
      };
      const stop = el('button', 'btn', 'Parar aqui');
      stop.onclick = () => {
        state = LevelTest.stop(state);
        step();
      };
      actions.append(go, stop);
      wrap.appendChild(actions);
      screen.appendChild(wrap);
      focusTitle(wrap);
    }

    step();
  }

  // Autoavaliação: o utilizador escolhe as áreas que quer praticar. As opções de incerteza não contam
  // como prova de que não há dificuldades, e excluem-se entre si. Pode avançar sem alterar nada.
  function askSelf(lang, skipped, onDone = () => showResults(lang, skipped)) {
    const screen = screenEl();
    screen.innerHTML = '';
    const wrap = el('section', 'card');
    wrap.appendChild(el('h1', '', 'Em que áreas gostarias de praticar mais?'));
    wrap.appendChild(el('p', 'muted', 'Podes escolher mais do que uma, mudar a seleção ou avançar sem escolher nada.'));

    const current = new Set((Progress.selfAssessmentFor(lang) || { ids: [] }).ids);
    const groups = {
      areas: el('fieldset', 'check-group'),
      unsure: el('fieldset', 'check-group'),
    };
    groups.areas.appendChild(el('legend', '', 'Áreas'));
    groups.unsure.appendChild(el('legend', '', 'Ou, se não tens a certeza'));
    const inputs = SELF_OPTIONS.map((o) => {
      const label = el('label', 'check');
      const input = el('input');
      input.type = 'checkbox';
      input.value = o.id;
      input.checked = current.has(o.id);
      label.append(input, el('span', '', o.label));
      (o.special ? groups.unsure : groups.areas).appendChild(label);
      return input;
    });
    wrap.append(groups.areas, groups.unsure);
    inputs.forEach((input) => {
      input.addEventListener('change', () => {
        if (!UNCERTAIN.includes(input.value) || !input.checked) return;
        inputs.forEach((other) => {
          if (other !== input && UNCERTAIN.includes(other.value)) other.checked = false;
        });
      });
    });

    const save = el('button', 'btn primary', 'Guardar e continuar');
    save.onclick = () => {
      const ids = inputs.filter((b) => b.checked).map((b) => b.value);
      Progress.saveSelfAssessment(lang, ids);
      onDone();
    };
    const skip = el('button', 'btn', 'Avançar sem alterar');
    skip.onclick = () => onDone();
    wrap.append(save, skip);
    screen.appendChild(wrap);
    focusTitle(wrap);
  }

  // Resultados: estimativa, comparação por área e próximos passos.
  // "res" é o resultado do teste de nível; sem ele usa a estimativa já guardada.
  function showResults(lang, skipped = new Set(), res = null) {
    let est = Progress.placementFor(lang);
    if (res) {
      est = {
        date: Date.now(),
        level: res.level,
        code: res.code,
        confidence: res.confidence,
        total: res.total,
        top: res.top,
        method: 'niveis',
        skipped: [...skipped],
      };
      if (res.level) Progress.savePlacement(lang, est);
    }
    const rows = assess(lang);

    const screen = screenEl();
    screen.innerHTML = '';
    const wrap = el('section');
    wrap.appendChild(el('h1', '', 'Os teus resultados'));
    const picked = (Progress.selfAssessmentFor(lang) || { ids: [] }).ids;
    if (picked.some((id) => UNCERTAIN.includes(id))) {
      wrap.appendChild(
        el('p', 'notice', 'Escolheste uma opção de incerteza. Isto não prova que não há dificuldades: abaixo mostramos apenas o que os exercícios indicam.')
      );
    }
    wrap.appendChild(estimateCard(est));

    // O passo seguinte vem do nível estimado: a primeira lição por fazer desse nível.
    const code = placementLevelCode(est);
    const next = suggestedLesson(lang, code, (id) => Progress.isDone(id));
    // Próximos passos empilhados, a toda a largura, como nos outros ecrãs de fim.
    const actions = el('div', 'result-actions');
    if (next) {
      const where = lessonLevel(lang, next.id);
      if (est && est.level && where) {
        wrap.appendChild(el('p', 'muted small', `Sugestão a partir do teu nível: uma lição de ${where}.`));
      }
      const start = el('button', 'btn primary', `Começar: ${next.title}`);
      start.onclick = () => ctx.onStartLesson(next);
      actions.appendChild(start);
    }
    const plan = el('button', next ? 'btn' : 'btn primary', 'Ver o meu percurso');
    plan.onclick = () => showPlan(lang);
    actions.appendChild(plan);
    wrap.appendChild(actions);

    // Cada área aparece uma só vez: as que ainda não têm dados (ou foram saltadas) dizem-no no próprio estado.
    wrap.appendChild(el('h2', 'unit', 'Por área'));
    areaList(wrap, rows, skipped);

    screen.appendChild(wrap);
    focusTitle(wrap);
  }

  function open(options = {}) {
    ctx = { ...ctx, ...options };
    showPlan(Progress.lang);
  }

  // Primeiro arranque: começa o teste diretamente (o ecrã que o oferece está em js/app.js).
  function startTest(options = {}) {
    ctx = { ...ctx, ...options };
    runDiagnostic(Progress.lang, true);
  }

  return { open, startTest, testSize };
})();
