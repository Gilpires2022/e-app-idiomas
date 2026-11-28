// Ponto de entrada: perfis, idiomas, ecrã inicial, lições, conversas e percurso personalizado.
(function () {
  const screen = document.getElementById('screen');

  // Idioma ativo do perfil (com fallback para inglês se o guardado não existir).
  const activeLang = () => Progress.lang;
  const course = () => COURSES[activeLang()];

  function allLessons(lang) {
    return COURSES[lang].units.flatMap((u) => u.lessons);
  }

  // Idiomas e perfis no topo do ecrã inicial.
  function controls(wrap) {
    const box = el('section', 'controls');

    const langLabel = el('h2', 'controls-label', 'Idioma');
    langLabel.id = 'lang-label';
    const langs = el('div', 'chips');
    langs.setAttribute('role', 'group');
    langs.setAttribute('aria-labelledby', 'lang-label');
    LANGUAGES.forEach((l) => {
      const b = el('button', 'chip', l.available ? l.name : `${l.name} (em breve)`);
      b.disabled = !l.available;
      b.setAttribute('aria-pressed', String(l.code === activeLang()));
      b.onclick = () => {
        Progress.setLang(l.code);
        home();
      };
      langs.appendChild(b);
    });

    const profLabel = el('h2', 'controls-label', 'Quem está a estudar?');
    profLabel.id = 'prof-label';
    const profs = el('div', 'chips');
    profs.setAttribute('role', 'group');
    profs.setAttribute('aria-labelledby', 'prof-label');
    Progress.profiles().forEach((p) => {
      const b = el('button', 'chip', p.name);
      b.setAttribute('aria-pressed', String(p.active));
      b.onclick = () => {
        Progress.switchProfile(p.id);
        home();
      };
      profs.appendChild(b);
    });
    const addBtn = el('button', 'chip', '+ Novo perfil');
    addBtn.onclick = () => showNewProfile(box);
    profs.appendChild(addBtn);

    box.append(langLabel, langs, profLabel, profs);
    wrap.appendChild(box);
  }

  // Formulário inline para criar um perfil (sem janelas do browser).
  function showNewProfile(box) {
    const form = el('form', 'new-profile');
    const label = el('label', '', 'Nome do novo perfil');
    const input = el('input');
    input.type = 'text';
    input.maxLength = 30;
    input.required = true;
    input.autocomplete = 'off';
    input.id = 'new-profile-name';
    label.htmlFor = input.id;
    const save = el('button', 'btn primary', 'Criar perfil');
    save.type = 'submit';
    const msg = el('p', 'notice', '');
    msg.setAttribute('role', 'status');
    form.append(label, input, save, msg);
    form.onsubmit = (e) => {
      e.preventDefault();
      const id = Progress.createProfile(input.value);
      if (!id) {
        msg.textContent = 'Escreve um nome para o perfil.';
        return;
      }
      home();
    };
    box.appendChild(form);
    input.focus();
  }

  function resetButton(wrap) {
    const active = Progress.activeProfile();
    const reset = el('button', 'btn small', `Reiniciar o progresso de ${active.name}`);
    reset.onclick = () => {
      const ok = window.confirm(
        `Apagar todo o progresso de ${active.name}? Isto inclui XP, lições, respostas, autoavaliação e diagnóstico. Não pode ser desfeito.`
      );
      if (!ok) return;
      Progress.resetActive();
      home();
    };
    wrap.appendChild(reset);
  }

  // Primeiro arranque (ou perfil ainda sem nome): pergunta o nome, para que o perfil fique com o nome da pessoa.
  function showWelcome() {
    Speech.stop();
    screen.innerHTML = '';
    const wrap = el('section', 'welcome');
    wrap.appendChild(el('h1', '', 'Olá! Como te chamas?'));
    wrap.appendChild(
      el('p', 'muted', 'O teu nome fica associado a este perfil neste aparelho. O progresso é guardado só neste browser.')
    );
    const form = el('form', 'new-profile');
    const label = el('label', '', 'Nome');
    const input = el('input');
    input.type = 'text';
    input.maxLength = 30;
    input.required = true;
    input.autocomplete = 'given-name';
    input.id = 'first-name';
    label.htmlFor = input.id;
    const msg = el('p', 'notice', '');
    msg.setAttribute('role', 'status');
    const btn = el('button', 'btn primary', 'Continuar');
    btn.type = 'submit';
    form.append(label, input, btn, msg);
    form.onsubmit = (e) => {
      e.preventDefault();
      if (!Progress.renameActive(input.value)) {
        msg.textContent = 'Escreve o teu nome para continuar.';
        return;
      }
      showQuickTest(activeLang(), home);
    };
    wrap.appendChild(form);
    screen.appendChild(wrap);
    input.focus();
  }

  // Teste de nível rápido: aparece logo a seguir ao nome. Só usa perguntas publicadas.
  function showQuickTest(lang, next) {
    Speech.stop();
    screen.innerHTML = '';
    const items = Bank.quickItems(lang);
    const wrap = el('section', 'quick-test');
    wrap.appendChild(el('h1', '', 'Teste de nível rápido'));
    wrap.appendChild(el('p', 'muted small', 'Serve só como ponto de partida, é indicativo e podes saltá-lo.'));
    const box = el('div', 'quick-box');
    const skip = el('button', 'btn', 'Saltar por agora');
    skip.onclick = next;
    wrap.append(box, skip);
    screen.appendChild(wrap);

    if (!items.length) {
      box.appendChild(
        el('p', 'notice', 'Ainda não há perguntas validadas para este idioma, por isso o teste não está disponível.')
      );
      const cont = el('button', 'btn primary', 'Continuar');
      cont.onclick = next;
      box.appendChild(cont);
      skip.remove();
      return;
    }

    const results = [];
    let i = 0;
    function ask() {
      if (i >= items.length) return finish();
      const item = items[i];
      box.innerHTML = '';
      box.appendChild(el('p', 'muted small', `Pergunta ${i + 1} de ${items.length}`));
      box.appendChild(el('p', 'prompt', item.prompt));
      item.options.forEach((opt) => {
        const b = el('button', 'btn', opt);
        b.onclick = () => {
          results.push({ level: item.level, ok: opt === item.answer });
          i++;
          ask();
        };
        box.appendChild(b);
      });
    }
    function finish() {
      const level = Bank.levelFromQuick(results);
      box.innerHTML = '';
      if (level) {
        Progress.savePlacement(lang, {
          date: new Date().toISOString(),
          level,
          confidence: 'teste-rapido',
          total: results.length,
          skipped: 0,
        });
        box.appendChild(el('p', '', `Estimativa indicativa: ${level}.`));
        box.appendChild(
          el(
            'p',
            'muted small',
            level === 'A1'
              ? 'A1 é o primeiro nível do QECR, o quadro europeu de níveis de línguas: perceber e usar frases simples do dia a dia.'
              : 'Pré-A1 quer dizer que ainda estás antes do primeiro nível do QECR, o quadro europeu de níveis de línguas. As lições começam aí.'
          )
        );
      } else {
        box.appendChild(el('p', 'notice', 'Respondeste a poucas perguntas para haver uma estimativa.'));
      }
      const cont = el('button', 'btn primary', 'Continuar');
      cont.onclick = next;
      box.appendChild(cont);
      skip.remove();
    }
    ask();
  }

  function home() {
    if (Progress.needsName()) return showWelcome();
    Speech.stop();
    Progress.render();
    screen.innerHTML = '';
    const lang = activeLang();
    const lessons = allLessons(lang);
    const doneCount = lessons.filter((l) => Progress.isDone(l.id)).length;

    const wrap = el('section', 'home');
    controls(wrap);

    const card = el('div', 'course-card');
    card.innerHTML = `
      <div class="flag">${course().flag}</div>
      <div><h1>${course().name}</h1><p>${doneCount}/${lessons.length} lições concluídas</p></div>`;
    // "publicNote" é o texto para quem usa a app; "note" é o registo interno da validação e não se mostra.
    const r = course().review;
    const review = el('p', 'muted small', r.publicNote || `Conteúdo: ${REVIEW_STATES[r.status]}.`);
    card.appendChild(review);
    wrap.appendChild(card);

    const validated = courseValidated(lang);
    const units = course().units;
    // Próxima lição: a primeira ainda não concluída, pela ordem do curso.
    const nextLesson = lessons.find((l) => !Progress.isDone(l.id) && l.exercises && l.exercises.length);
    const currentUnit = nextLesson ? units.find((u) => u.lessons.includes(nextLesson)) : null;

    if (!validated) {
      wrap.appendChild(
        el('p', 'notice', 'As lições deste idioma estão em validação e ficam ativas depois de uma pessoa qualificada as aprovar.')
      );
    } else if (nextLesson) {
      // Uma só ação principal: continuar onde o aluno está.
      const go = el('button', 'btn primary next-lesson', `${doneCount ? 'Continuar' : 'Começar'}: ${nextLesson.title}`);
      go.onclick = () => runLesson(nextLesson);
      wrap.appendChild(go);
    } else {
      wrap.appendChild(el('p', 'muted', 'Concluíste todas as lições deste curso. Podes rever qualquer uma abaixo.'));
    }

    const plan = el('button', 'lesson-row');
    plan.innerHTML = `
      <span class="lesson-icon" aria-hidden="true">🧭</span>
      <span>Meu percurso e diagnóstico</span>`;
    plan.onclick = () => Placement.open({ onStartLesson: runLesson, onHome: home });
    wrap.appendChild(plan);

    const scenarios = SCENARIOS[lang] || [];
    scenarios.forEach((scenario) => {
      const row = el('button', 'lesson-row');
      row.innerHTML = `<span class="lesson-icon" aria-hidden="true">💬</span><span>Conversa: ${scenario.title}</span>`;
      row.onclick = () => runConversation(scenario);
      wrap.appendChild(row);
    });

    // Unidades: só a unidade atual vem aberta; as outras abrem-se a pedido, com o nível e o progresso à vista.
    if (validated) {
      wrap.appendChild(el('h2', 'unit', 'Lições'));
      units.forEach((unit) => {
        const total = unit.lessons.length;
        const done = unit.lessons.filter((l) => Progress.isDone(l.id)).length;
        const box = el('details', 'unit-box');
        box.open = unit === currentUnit || (!currentUnit && unit === units[0]);
        const summary = el('summary');
        summary.append(
          el('span', 'unit-title', unit.title),
          el('span', 'unit-meta', `${unit.level ? unit.level + ' · ' : ''}${done}/${total}`)
        );
        box.appendChild(summary);
        unit.lessons.forEach((lesson) => {
          const row = el('button', 'lesson-row');
          const isDone = Progress.isDone(lesson.id);
          const pct = isDone ? Math.round(Progress.data.completed[lesson.id] * 100) + '%' : '';
          row.setAttribute('aria-label', `${lesson.title}${isDone ? ', concluída, ' + pct : ''}`);
          row.innerHTML = `
            <span class="lesson-icon" aria-hidden="true">${isDone ? '✅' : '📘'}</span>
            <span>${lesson.title}</span>
            <span class="lesson-meta">${pct}</span>`;
          row.onclick = () => runLesson(lesson);
          box.appendChild(row);
        });
        wrap.appendChild(box);
      });
    }

    // Ações raras e destrutivas ficam recolhidas, longe das lições.
    const tools = el('details', 'profile-tools');
    tools.appendChild(el('summary', '', 'Perfil e dados'));
    tools.appendChild(
      el('p', 'muted small', 'O progresso fica guardado só neste browser. Reiniciar apaga o progresso deste perfil.')
    );
    resetButton(tools);
    wrap.appendChild(tools);
    screen.appendChild(wrap);
  }

  function runLesson(lesson) {
    const lang = activeLang();
    if (!courseValidated(lang)) return home();
    const total = lesson.exercises.length;
    let index = 0;
    let correct = 0;
    let skipped = 0; // exercícios saltados (resposta sem verificação): não contam como erro

    function step() {
      if (index >= total) return finish();
      screen.innerHTML = '';
      const back = el('button', 'btn back', '✕');
      back.setAttribute('aria-label', 'Sair da lição');
      back.onclick = home;
      const bar = el('div', 'progress');
      bar.setAttribute('role', 'progressbar');
      bar.setAttribute('aria-valuemin', '0');
      bar.setAttribute('aria-valuemax', String(total));
      bar.setAttribute('aria-valuenow', String(index));
      const fill = el('div', 'fill');
      fill.style.width = (index / total) * 100 + '%';
      bar.appendChild(fill);
      const exerciseBox = el('div', 'exercise');
      screen.append(back, bar, exerciseBox);
      const ex = lesson.exercises[index];
      Exercises.render(ex, lang, exerciseBox, (ok, meta) => {
        if (ok) correct++;
        if (ok === null) skipped++;
        Progress.recordEvidence(lang, ex.competency, ok, { attempts: meta.attempts });
        index++;
        step();
      });
    }

    function finish() {
      const answered = total - skipped;
      const ratio = answered ? correct / answered : 0;
      const xp = correct * 10 + (correct === total ? 20 : 0);
      const previous = Progress.data.completed[lesson.id] || 0;
      Progress.addXp(xp);
      Progress.completeLesson(lesson.id, Math.max(previous, ratio));

      screen.innerHTML = '';
      const result = el('div', 'result');
      result.innerHTML = `
        <h1>Lição concluída! 🎉</h1>
        <p>${correct} de ${answered} certas${skipped ? ` · ${skipped} ${skipped === 1 ? 'saltado' : 'saltados'}` : ''}</p>
        <p class="xp">+${xp} XP</p>`;
      const btn = el('button', 'btn primary', 'Continuar');
      btn.onclick = home;
      result.appendChild(btn);
      screen.appendChild(result);
    }

    step();
  }

  function runConversation(scenario) {
    screen.innerHTML = '';
    const back = el('button', 'btn back', '✕');
    back.setAttribute('aria-label', 'Sair da conversa');
    back.onclick = home;
    const box = el('div', 'conv-box');
    screen.append(back, box);

    Conversation.start(scenario, activeLang(), box, course().partner, ({ correct, total }) => {
      const xp = 10 + correct * 10;
      Progress.addXp(xp);
      Progress.completeLesson(scenario.id, correct / total);

      screen.innerHTML = '';
      const result = el('div', 'result');
      result.innerHTML = `
        <h1>Conversa concluída! 💬</h1>
        <p>${correct}/${total} respostas certas à primeira</p>
        <p class="xp">+${xp} XP</p>`;
      const btn = el('button', 'btn primary', 'Voltar');
      btn.onclick = home;
      result.appendChild(btn);
      screen.appendChild(result);
    });
  }

  Progress.touchStreak();
  home();
})();
