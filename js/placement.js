// Percurso personalizado: diagnóstico inicial, autoavaliação, comparação com os resultados e recomendações.
// Tudo é uma estimativa baseada nos exercícios feitos, não uma certificação oficial.
const Placement = (() => {
  const MIN_EVIDENCE = 2; // respostas mínimas numa área para concluir algo sobre ela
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
        correct: e.correct,
        total: e.total,
        rate,
        reported: self,
        trend: trend(lang, c.id),
        attempts: attemptsAverage(lang, c.id),
      };
    });
  }

  // Estimativa global. Só usa níveis até ao CONTENT_LEVEL, porque é o que o conteúdo cobre.
  function estimateLevel(lang) {
    const ev = Progress.evidenceFor(lang);
    let correct = 0;
    let total = 0;
    Object.values(ev).forEach((e) => {
      correct += e.correct;
      total += e.total;
    });
    if (!total) return { level: null, confidence: 'nenhuma', total: 0 };
    const rate = correct / total;
    let level;
    if (rate >= 0.8) level = `${CONTENT_LEVEL} (consolidado)`;
    else if (rate >= 0.5) level = `${CONTENT_LEVEL} (em consolidação)`;
    else level = `Pré-${CONTENT_LEVEL} (a começar)`;
    const confidence = total >= 20 ? 'alta' : total >= 10 ? 'média' : 'baixa';
    return { level, confidence, total };
  }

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

  // Todos os exercícios do diagnóstico, do mais simples para o mais difícil.
  function diagnosticQueue(lang) {
    const items = itemsByCompetency(lang);
    return Object.values(items)
      .flat()
      .sort((a, b) => (a.difficulty || 1) - (b.difficulty || 1));
  }

  // Pausa guardada que ainda serve: só se o conteúdo do diagnóstico não mudou entretanto.
  function resumableDiagnostic(lang, queue = diagnosticQueue(lang)) {
    const pos = Progress.diagnosticPosFor(lang);
    if (!pos || pos.length !== queue.length || pos.index <= 0 || pos.index >= queue.length) return null;
    return pos;
  }

  // Diagnóstico só começa se cada área tiver pelo menos 2 exercícios neste idioma.
  const MIN_ITEMS_PER_AREA = 2;
  function diagnosticReady(lang) {
    if (!courseValidated(lang)) {
      return { ok: false, missing: [], reason: 'o conteúdo deste idioma ainda está em validação' };
    }
    const items = itemsByCompetency(lang);
    const missing = COMPETENCIES.filter((c) => (items[c.id] || []).length < MIN_ITEMS_PER_AREA).map((c) => c.label);
    return { ok: missing.length === 0, missing, reason: `faltam exercícios suficientes em ${missing.join(', ')}` };
  }

  function rowFor(r) {
    const row = el('div', 'comp-row');
    const left = el('div');
    left.appendChild(el('strong', '', r.competency.label));
    left.appendChild(el('p', 'muted small', MESSAGES[r.status]));
    if (r.competency.note) left.appendChild(el('p', 'muted small', r.competency.note));
    if (r.total) {
      left.appendChild(el('p', 'muted small', `${r.correct} de ${r.total} certas${r.trend ? ' · ' + r.trend : ''}`));
    }
    if (r.attempts !== null) {
      left.appendChild(
        el(
          'p',
          'muted small',
          `Tentativas: em média ${r.attempts.toFixed(1).replace('.', ',')} por exercício. Este número é só contexto: mais tentativas não indicam, por si só, falta de competência.`
        )
      );
    }
    const st = STATUS[r.status];
    row.append(left, el('span', 'badge ' + st.cls, st.label));
    return row;
  }

  function estimateCard(est) {
    const card = el('div', 'card');
    if (!est.total) {
      card.appendChild(el('p', '', 'Ainda não há respostas suficientes para estimar um nível.'));
      return card;
    }
    card.appendChild(el('p', 'muted', 'Estimativa inicial (QECR / CEFR, só indicativa)'));
    card.appendChild(el('p', 'level', est.level));
    card.appendChild(el('p', 'muted small', `Confiança: ${est.confidence} · ${est.total} respostas analisadas`));
    card.appendChild(
      el(
        'p',
        'muted small',
        `Esta é uma estimativa baseada nos exercícios realizados, não uma certificação oficial. Por agora, a estimativa só distingue níveis até ${CONTENT_LEVEL}, mesmo que já existam lições de níveis superiores.`
      )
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
    if (notice) wrap.appendChild(el('p', 'notice', notice));

    const langs = el('div', 'lang-cards');
    LANGUAGES.forEach((l) => {
      const b = el('button', 'lang-card' + (l.code === lang ? ' active' : ''), `${l.flag} · ${l.name}`);
      if (!l.available) {
        b.disabled = true;
        b.appendChild(el('small', '', 'em preparação'));
      } else {
        b.onclick = () => {
          Progress.setLang(l.code);
          showPlan(l.code);
        };
      }
      langs.appendChild(b);
    });
    wrap.appendChild(langs);

    const est = estimateLevel(lang);
    if (est.total) wrap.appendChild(estimateCard(est));

    wrap.appendChild(el('h2', 'unit', 'Áreas'));
    const rows = assess(lang);
    rows.forEach((r) => wrap.appendChild(rowFor(r)));

    wrap.appendChild(el('h2', 'unit', 'Recomendado agora'));
    const recs = recommendations(lang, rows);
    if (!recs.length) wrap.appendChild(el('p', 'muted', 'Faz o diagnóstico para receberes recomendações.'));
    // Uma lição por recomendação (a primeira por fazer), e só a primeira recomendação é ação principal.
    recs.forEach(({ row, lessons }, k) => {
      const card = el('div', 'card');
      card.appendChild(el('p', '', `${row.competency.label}: ${STATUS[row.status].label.toLowerCase()}`));
      card.appendChild(el('p', 'muted small', MESSAGES[row.status]));
      if (lessons.length) {
        const lesson = lessons.find((l) => !Progress.isDone(l.id)) || lessons[0];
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
      wrap.appendChild(card);
    });

    wrap.appendChild(
      el('p', 'muted small', 'O diagnóstico é opcional. Podes usar as lições a qualquer momento.')
    );
    const ready = diagnosticReady(lang);
    if (!ready.ok) {
      wrap.appendChild(
        el('p', 'notice', `O diagnóstico ainda não está disponível neste idioma: ${ready.reason}. Podes indicar as áreas que queres praticar.`)
      );
    }
    const actions = el('div', 'actions');
    const paused = ready.ok ? resumableDiagnostic(lang) : null;
    // O teste rápido também guarda uma estimativa, mas não é o diagnóstico completo.
    const placement = Progress.placementFor(lang);
    const hasFullDiagnostic = placement && placement.confidence !== 'teste-rapido';
    const diag = el(
      'button',
      'btn primary',
      paused
        ? `Continuar o diagnóstico (pergunta ${paused.index + 1} de ${paused.length})`
        : hasFullDiagnostic
          ? 'Atualizar diagnóstico'
          : 'Fazer diagnóstico'
    );
    diag.onclick = () => runDiagnostic(lang, true);
    diag.disabled = !ready.ok;
    actions.appendChild(diag);
    if (paused) {
      const restart = el('button', 'btn', 'Recomeçar do início');
      restart.onclick = () => runDiagnostic(lang, false);
      actions.appendChild(restart);
    }
    const selfBtn = el('button', 'btn', 'Indicar áreas a praticar');
    selfBtn.onclick = () =>
      askSelf(lang, new Set(), () => showPlan(lang, 'As áreas que indicaste foram guardadas e aparecem nas recomendações.'));
    const home = el('button', 'btn', 'Voltar ao início');
    home.onclick = ctx.onHome;
    actions.append(selfBtn, home);
    wrap.appendChild(actions);

    screen.appendChild(wrap);
  }

  // Diagnóstico: apresenta os exercícios do mais simples para o mais difícil.
  // Cada resposta é guardada logo, e a posição também: "Pausar" e "Continuar" retomam na mesma pergunta.
  // Com resume=false, recomeça do início.
  function runDiagnostic(lang, resume = true) {
    const ready = diagnosticReady(lang);
    if (!ready.ok) {
      return showPlan(lang, `O diagnóstico ainda não está disponível neste idioma: ${ready.reason}.`);
    }
    const queue = diagnosticQueue(lang);
    const saved = resume ? resumableDiagnostic(lang, queue) : null;
    if (!resume) Progress.clearDiagnosticPos(lang);
    const skipped = new Set(saved ? saved.skipped || [] : []);
    let i = saved ? saved.index : 0;

    function next() {
      if (i >= queue.length) {
        Progress.clearDiagnosticPos(lang);
        return askSelf(lang, skipped);
      }
      Progress.saveDiagnosticPos(lang, { index: i, length: queue.length, skipped: [...skipped] });
      const ex = queue[i];
      const shownAt = Date.now();
      const screen = screenEl();
      screen.innerHTML = '';

      const top = el('div', 'diag-top');
      const pause = el('button', 'btn back', 'Pausar');
      pause.onclick = () =>
        showPlan(
          lang,
          `Diagnóstico em pausa na pergunta ${i + 1} de ${queue.length}. As respostas já dadas ficam guardadas, e podes continuar daqui quando quiseres.`
        );
      const bar = el('div', 'progress');
      const fill = el('div', 'fill');
      fill.style.width = (i / queue.length) * 100 + '%';
      bar.appendChild(fill);
      top.append(pause, bar);

      const box = el('div', 'exercise');
      const area = COMPETENCIES.find((c) => c.id === ex.competency);
      box.appendChild(el('p', 'diag-label', 'Área: ' + (area ? area.label : '')));
      const body = el('div');
      box.appendChild(body);
      screen.append(top, box);

      const render = () =>
        Exercises.render(ex, lang, body, (ok, meta) => {
          Progress.recordEvidence(lang, ex.competency, ok, { ms: Date.now() - shownAt, attempts: meta.attempts });
          i++;
          next();
        });

      if (ex.type === 'speak') {
        if (!Speech.supportsVoice) {
          skipped.add(ex.competency);
          body.appendChild(
            el('p', 'notice', 'Este browser não tem reconhecimento de voz, por isso a expressão oral não foi avaliada.')
          );
          const cont = el('button', 'btn primary', 'Continuar');
          cont.onclick = () => {
            i++;
            next();
          };
          body.appendChild(cont);
          return;
        }
        body.appendChild(
          el('p', 'notice', 'Esta parte avalia a expressão oral com o microfone. Se preferires, podes saltá-la. Para reconhecer a fala, o navegador pode processar o áudio no dispositivo ou enviá-lo ao seu próprio serviço de reconhecimento. A aplicação não controla esta escolha. Se preferires não usar o microfone, podes responder por escrito.')
        );
        const use = el('button', 'btn primary', 'Usar o microfone');
        use.onclick = render;
        const skip = el('button', 'btn', 'Prefiro não falar agora');
        skip.onclick = () => {
          skipped.add(ex.competency);
          i++;
          next();
        };
        body.append(use, skip);
        return;
      }

      render();
    }

    next();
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
    const inputs = SELF_OPTIONS.map((o) => {
      const label = el('label', 'check');
      const input = el('input');
      input.type = 'checkbox';
      input.value = o.id;
      input.checked = current.has(o.id);
      label.append(input, el('span', '', o.label));
      wrap.appendChild(label);
      return input;
    });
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
  }

  // Resultados: estimativa, comparação por área e próximos passos.
  function showResults(lang, skipped = new Set()) {
    const est = estimateLevel(lang);
    const rows = assess(lang);
    Progress.savePlacement(lang, {
      date: Date.now(),
      level: est.level,
      confidence: est.confidence,
      total: est.total,
      skipped: [...skipped],
    });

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

    wrap.appendChild(el('h2', 'unit', 'Por área'));
    rows.forEach((r) => wrap.appendChild(rowFor(r)));

    const pending = rows.filter((r) => ['sem-evidencia', 'nao-avaliado', 'sem-conteudo'].includes(r.status));
    const notYet = [
      ...pending.map((r) =>
        r.status === 'sem-conteudo'
          ? `${r.competency.label}: ainda não há exercícios neste idioma`
          : `${r.competency.label}: precisamos de mais respostas`
      ),
      ...[...skipped].map((id) => {
        const c = COMPETENCIES.find((x) => x.id === id);
        return `${c ? c.label : id}: não avaliada nesta sessão`;
      }),
    ];
    if (notYet.length) {
      wrap.appendChild(el('h2', 'unit', 'Ainda por avaliar'));
      const card = el('div', 'card');
      notYet.forEach((t) => card.appendChild(el('p', 'muted small', '• ' + t)));
      wrap.appendChild(card);
    }

    const actions = el('div', 'actions');
    const plan = el('button', 'btn primary', 'Ver o meu percurso');
    plan.onclick = () => showPlan(lang);
    actions.appendChild(plan);
    const recs = recommendations(lang, rows);
    const first = recs.find((r) => r.lessons.length);
    if (first) {
      const start = el('button', 'btn', `Começar: ${first.lessons[0].title}`);
      start.onclick = () => ctx.onStartLesson(first.lessons[0]);
      actions.appendChild(start);
    }
    wrap.appendChild(actions);
    screen.appendChild(wrap);
  }

  function open(options = {}) {
    ctx = { ...ctx, ...options };
    showPlan(Progress.lang);
  }

  return { open };
})();
