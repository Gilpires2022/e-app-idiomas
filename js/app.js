// Ponto de entrada: perfis, idiomas, ecrã inicial, lições, conversas e percurso personalizado.
(function () {
  const screen = document.getElementById('screen');

  // Idioma ativo do perfil (com fallback para inglês se o guardado não existir).
  const activeLang = () => Progress.lang;
  const course = () => COURSES[activeLang()];

  function allLessons(lang) {
    return COURSES[lang].units.flatMap((u) => u.lessons);
  }

  // Depois de redesenhar o ecrã inicial, devolve o foco ao controlo que o aluno acabou de usar.
  function refocus(key) {
    const target = screen.querySelector(`[data-focus-key="${key}"]`);
    if (target) target.focus({ preventScroll: true });
  }

  // Idiomas e perfis no topo do ecrã inicial.
  function controls(wrap) {
    const box = el('section', 'controls');

    // Rótulos simples (não títulos): o título da página é o nome do curso, logo abaixo.
    const langLabel = el('p', 'controls-label', 'Idioma');
    langLabel.id = 'lang-label';
    const langs = el('div', 'chips');
    langs.setAttribute('role', 'group');
    langs.setAttribute('aria-labelledby', 'lang-label');
    LANGUAGES.forEach((l) => {
      const b = el('button', 'chip', l.available ? l.name : `${l.name} (em breve)`);
      b.disabled = !l.available;
      b.setAttribute('aria-pressed', String(l.code === activeLang()));
      b.dataset.focusKey = 'lang-' + l.code;
      b.onclick = () => {
        Progress.setLang(l.code);
        home();
        refocus('lang-' + l.code);
      };
      langs.appendChild(b);
    });

    const profLabel = el('p', 'controls-label', 'Quem está a estudar?');
    profLabel.id = 'prof-label';
    const profs = el('div', 'chips');
    profs.setAttribute('role', 'group');
    profs.setAttribute('aria-labelledby', 'prof-label');
    Progress.profiles().forEach((p) => {
      const b = el('button', 'chip', p.name);
      b.setAttribute('aria-pressed', String(p.active));
      b.dataset.focusKey = 'prof-' + p.id;
      b.onclick = () => {
        Progress.switchProfile(p.id);
        home();
        refocus('prof-' + p.id);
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
    // Confirmação na própria página (sem janela do browser), como em "Recomeçar do início".
    reset.onclick = () => {
      const box = el('div', 'confirm-box');
      const q = el('p', '', `Apagar todo o progresso de ${active.name}? Isto inclui XP, lições, respostas, autoavaliação e diagnóstico. Não pode ser desfeito.`);
      q.tabIndex = -1;
      const yes = el('button', 'btn danger', 'Sim, apagar o progresso');
      yes.onclick = () => {
        Progress.resetActive();
        home();
      };
      const no = el('button', 'btn', 'Não, manter');
      no.onclick = () => {
        box.replaceWith(reset);
        reset.focus();
      };
      const acts = el('div', 'actions');
      acts.append(yes, no);
      box.append(q, acts);
      reset.replaceWith(box);
      q.focus();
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
      showLevelOffer(activeLang(), home);
    };
    wrap.appendChild(form);
    screen.appendChild(wrap);
    input.focus();
  }

  // Primeiro arranque: oferece o teste de nível (opcional). O teste em si está em js/placement.js.
  function showLevelOffer(lang, next) {
    Speech.stop();
    screen.innerHTML = '';
    const size = Placement.testSize(lang);
    const wrap = el('section', 'level-offer');
    wrap.appendChild(el('h1', '', 'Queres ver o teu nível?'));
    if (!size.ready) {
      wrap.appendChild(el('p', 'notice', `O teste de nível ainda não está disponível neste idioma: ${size.reason}.`));
      const cont = el('button', 'btn primary', 'Continuar');
      cont.onclick = next;
      wrap.appendChild(cont);
      screen.appendChild(wrap);
      return;
    }
    wrap.appendChild(
      el('p', '', `Um teste curto, com entre ${size.min} e ${size.max} perguntas. Começa pelo mais simples e só sobe de nível se estiver a correr bem.`)
    );
    wrap.appendChild(
      el('p', 'muted small', `Podes parar entre níveis ou pausar e continuar mais tarde. Neste idioma, o teste vai até ${size.top}. É indicativo, não uma certificação.`)
    );
    const actions = el('div', 'offer-actions');
    const go = el('button', 'btn primary', 'Começar o teste');
    go.onclick = () => Placement.startTest({ onStartLesson: runLesson, onHome: home });
    const skip = el('button', 'btn quiet', 'Saltar por agora');
    skip.onclick = next;
    actions.append(go, skip);
    wrap.appendChild(actions);
    screen.appendChild(wrap);
    focusTitle(wrap);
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
    // O nível estimado pelo teste aparece no cartão e decide por onde continuar.
    const placement = Progress.placementFor(lang);
    if (placement && placement.level) {
      card.appendChild(el('p', 'course-level', `Nível estimado: ${placement.level}`));
    }
    card.appendChild(review);
    wrap.appendChild(card);

    const validated = courseValidated(lang);
    const units = course().units;
    // Próxima lição: a primeira por fazer do nível estimado (sem estimativa, a partir de A1).
    const nextLesson = suggestedLesson(lang, placementLevelCode(placement), (id) => Progress.isDone(id));
    const currentUnit = nextLesson ? units.find((u) => u.lessons.includes(nextLesson)) : null;

    if (!validated) {
      wrap.appendChild(
        el('p', 'notice', 'As lições deste idioma estão em validação e ficam ativas depois de uma pessoa qualificada as aprovar.')
      );
    } else if (nextLesson) {
      // Uma só ação principal: continuar onde o aluno está.
      const verb = Progress.needsReview(nextLesson.id) ? 'Rever' : doneCount ? 'Continuar' : 'Começar';
      const go = el('button', 'btn primary next-lesson', `${verb}: ${nextLesson.title}`);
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
          el('span', 'unit-title', unit.title.replace(/\s*\(contexto:[^)]*\)\s*$/, '')),
          el('span', 'unit-meta', `${unit.level ? unit.level + ' · ' : ''}${done}/${total}`)
        );
        box.appendChild(summary);
        unit.lessons.forEach((lesson) => {
          const row = el('button', 'lesson-row');
          const isDone = Progress.isDone(lesson.id);
          const toReview = Progress.needsReview(lesson.id);
          const pct = isDone || toReview ? Math.round(Progress.data.completed[lesson.id] * 100) + '%' : '';
          const state = isDone ? `, concluída, ${pct}` : toReview ? `, a rever, ${pct} certas` : '';
          row.setAttribute('aria-label', `${lesson.title}${state}`);
          row.innerHTML = `
            <span class="lesson-icon" aria-hidden="true">${isDone ? '✅' : toReview ? '🔁' : '📘'}</span>
            <span>${lesson.title}</span>
            <span class="lesson-meta${toReview ? ' review' : ''}">${toReview ? 'a rever · ' + pct : pct}</span>`;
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
    focusTitle(wrap);
  }

  // Ecrã de fim (lição ou conversa): título honesto conforme o resultado, o que rever e o próximo passo.
  // review: [{ prompt?, answer, lang }]; actions: [{ label, onClick }] (a primeira é a principal).
  function endScreen({ title, summary, xp, reviewTitle, review, actions }) {
    screen.innerHTML = '';
    const result = el('section', 'result');
    result.appendChild(el('h1', '', title));
    if (summary) result.appendChild(el('p', 'result-summary', summary));
    if (xp) result.appendChild(el('p', 'xp', `+${xp} XP`));

    if (review && review.length) {
      const box = el('div', 'result-review');
      box.appendChild(el('h2', '', reviewTitle));
      const list = el('ul');
      review.slice(0, 3).forEach((item) => {
        const li = el('li');
        if (item.prompt) li.appendChild(el('p', 'muted small', item.prompt));
        const row = el('div', 'review-line');
        const line = el('p', 'review-answer');
        line.appendChild(withLang('', item.answer, item.lang));
        row.appendChild(line);
        li.appendChild(row);
        // Só se ouve o que está numa só língua estrangeira (não "Hello = Olá").
        if (item.lang && !item.lang.startsWith('pt')) {
          const play = el('button', 'btn play', '🔊 Ouvir');
          play.setAttribute('aria-label', `Ouvir: ${item.answer}`);
          play.onclick = () => Speech.speak(item.answer, item.lang);
          row.appendChild(play);
        }
        list.appendChild(li);
      });
      box.appendChild(list);
      if (review.length > 3) {
        const more = review.length - 3;
        box.appendChild(
          el('p', 'muted small review-more', more === 1 ? 'Há mais 1 para rever. Repetir mostra-o outra vez.' : `Há mais ${more} para rever. Repetir mostra-os outra vez.`)
        );
      }
      result.appendChild(box);
    }

    const acts = el('div', 'result-actions');
    actions.forEach((a, i) => {
      const b = el('button', i === 0 ? 'btn primary' : 'btn', a.label);
      b.onclick = a.onClick;
      acts.appendChild(b);
    });
    result.appendChild(acts);
    screen.appendChild(result);
    focusTitle(result);
  }

  // Próxima lição sugerida (a primeira por fazer do nível estimado), depois de gravar o progresso.
  function nextSuggested(lang, exceptId) {
    return suggestedLesson(lang, placementLevelCode(Progress.placementFor(lang)), (id) => id === exceptId || Progress.isDone(id));
  }

  // Sair de uma lição ou conversa já começada pede confirmação na página (perde as respostas desta vez).
  // "started" diz se já houve alguma resposta; antes disso, sai logo.
  function exitButton(label, question, started) {
    const back = el('button', 'btn back', '✕ Sair');
    back.setAttribute('aria-label', label);
    back.onclick = () => {
      if (!started()) return home();
      if (screen.querySelector('.exit-confirm')) return;
      const box = el('div', 'exit-confirm');
      box.setAttribute('role', 'group');
      box.setAttribute('aria-label', label);
      const q = el('p', '', question);
      q.tabIndex = -1;
      const stay = el('button', 'btn primary', 'Continuar');
      const leave = el('button', 'btn', 'Sair');
      leave.onclick = home;
      stay.onclick = () => {
        box.remove();
        back.focus();
      };
      const acts = el('div', 'actions');
      acts.append(stay, leave);
      box.append(q, acts);
      back.after(box);
      window.scrollTo(0, 0);
      q.focus({ preventScroll: true });
    };
    return back;
  }

  function runLesson(lesson) {
    const lang = activeLang();
    if (!courseValidated(lang)) return home();
    const total = lesson.exercises.length;
    let index = 0;
    let correct = 0;
    let skipped = 0; // exercícios saltados (resposta sem verificação): não contam como erro
    const review = []; // erros com a resposta certa, para o fim

    function step() {
      if (index >= total) return finish();
      screen.innerHTML = '';
      const exerciseBox = el('div', 'exercise');
      const back = exitButton(
        'Sair da lição',
        'Sair da lição? Perdes as respostas desta vez. O que já tinhas feito antes fica guardado.',
        () => index > 0 || exerciseBox.classList.contains('answered')
      );
      const bar = el('div', 'progress');
      bar.setAttribute('role', 'progressbar');
      bar.setAttribute('aria-valuemin', '0');
      bar.setAttribute('aria-valuemax', String(total));
      bar.setAttribute('aria-valuenow', String(index));
      bar.setAttribute('aria-valuetext', `Exercício ${index + 1} de ${total}`);
      const fill = el('div', 'fill');
      fill.style.width = (index / total) * 100 + '%';
      bar.appendChild(fill);
      // O progresso também em texto, à vista.
      const size = groupSize(lesson.exercises, index);
      const label = el('p', 'lesson-progress', size > 1 ? `Exercícios ${index + 1} a ${index + size} de ${total}` : `Exercício ${index + 1} de ${total}`);
      label.setAttribute('aria-hidden', 'true');
      screen.append(back, bar, label, exerciseBox);
      const ex = lesson.exercises[index];
      if (size > 1) return runGroup(exerciseBox, size);
      Exercises.render(ex, lang, exerciseBox, (ok, meta) => {
        if (ok) correct++;
        if (ok === null) skipped++;
        if (meta.review) review.push(meta.review);
        Progress.recordEvidence(lang, ex.competency, ok, { attempts: meta.attempts });
        index++;
        step();
      });
    }

    // Várias perguntas sobre o mesmo texto ou gravação: o texto (ou o botão para ouvir) no topo, uma só vez,
    // e todas as perguntas por baixo, para o aluno poder voltar ao texto. Um só "Continuar" no fim.
    function runGroup(box, size) {
      const items = lesson.exercises.slice(index, index + size);
      const first = items[0];
      const listening = !first.passage;
      const lead = /e responde:|\. Pergunta:/.test(first.prompt) ? first.prompt.split(/ e responde:|\. Pergunta:/)[0] : listening ? 'Ouve' : 'Lê o texto';
      const title = el('h1', 'prompt', `${lead} e responde às ${size} perguntas.`);
      title.tabIndex = -1;
      box.appendChild(title);
      const top = el('div', 'group-source');
      top.id = 'group-source';
      if (listening) {
        const play = el('button', 'btn play', '🔊 Ouvir');
        play.onclick = () => Speech.speak(first.say, lang);
        const slow = el('button', 'btn play', '🐢 Devagar');
        slow.setAttribute('aria-label', 'Ouvir devagar');
        slow.onclick = () => Speech.speak(first.say, lang, { rate: 0.6 });
        const row = el('div', 'speak-listen');
        row.append(play, slow);
        top.appendChild(row);
      } else {
        const passage = el('blockquote', 'passage', first.passage);
        passage.lang = lang;
        top.appendChild(passage);
      }
      box.appendChild(top);
      let left = size;
      const cont = el('button', 'btn primary group-next', 'Continuar');
      cont.hidden = true;
      items.forEach((ex, k) => {
        const item = el('section', 'exercise group-item');
        item.setAttribute('aria-label', `Pergunta ${k + 1} de ${size}`);
        box.appendChild(item);
        Exercises.render(ex, lang, item, (ok, meta) => {
          if (ok) correct++;
          if (ok === null) skipped++;
          if (meta.review) review.push(meta.review);
          Progress.recordEvidence(lang, ex.competency, ok, { attempts: meta.attempts });
          left--;
          if (!left) {
            box.classList.add('answered');
            cont.hidden = false;
            cont.focus({ preventScroll: true });
            cont.scrollIntoView({ block: 'nearest' });
          }
        }, { inGroup: true, question: `${k + 1}. ${groupQuestion(ex.prompt)}` });
        // Voltar ao texto sem perder o sítio: um toque leva ao topo do grupo.
        if (k > 0) {
          const up = el('button', 'btn-link', listening ? '↑ Ouvir outra vez' : '↑ Rever o texto');
          up.onclick = () => {
            if (listening) Speech.speak(first.say, lang);
            else top.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
          };
          item.querySelector('.group-q').after(up);
        }
      });
      cont.onclick = () => {
        index += size;
        step();
      };
      box.appendChild(cont);
      focusTitle(screen);
    }

    function finish() {
      const answered = total - skipped;
      const ratio = answered ? correct / answered : 0;
      const xp = correct * 10 + (correct === total ? 20 : 0);
      const previous = Progress.data.completed[lesson.id] || 0;
      Progress.addXp(xp);
      Progress.completeLesson(lesson.id, Math.max(previous, ratio));

      // O título diz a verdade sobre o resultado, sempre com calor: o esforço conta, a festa fica para quando acerta tudo.
      const skippedNote = skipped
        ? ` ${skipped === 1 ? 'Saltaste 1 exercício, que não conta' : `Saltaste ${skipped} exercícios, que não contam`} como erro.`
        : '';
      let title;
      let summary;
      if (!answered) {
        title = 'Lição percorrida';
        summary = 'Saltaste todos os exercícios, por isso ainda não há resultado. Quando puderes, experimenta outra vez.';
      } else if (ratio === 1) {
        title = 'Tudo certo! 🎉';
        summary = `Acertaste ${answered === 1 ? 'no único exercício' : `nos ${answered} exercícios`}.` + skippedNote;
      } else if (ratio >= 0.7) {
        title = 'Boa lição!';
        summary = `Acertaste ${correct} de ${answered}. Vê abaixo o que ficou por acertar.` + skippedNote;
      } else if (ratio >= 0.4) {
        title = 'Lição feita, com pontos a rever';
        summary = `Acertaste ${correct} de ${answered}. Rever as respostas abaixo ajuda a fixá-las.` + skippedNote;
      } else {
        title = 'Esta ainda custa, e é normal';
        summary = `Acertaste ${correct} de ${answered}. À segunda vez já vais reconhecer mais.` + skippedNote;
      }

      // Próximo passo: a lição seguinte; se a lição custou muito, repetir passa a ser a ação principal.
      const next = nextSuggested(lang, lesson.id);
      const struggled = answered > 0 && ratio < 0.5;
      const again = { label: 'Repetir esta lição', onClick: () => runLesson(lesson) };
      const actions = [];
      if (struggled) actions.push(again);
      if (next) actions.push({ label: `Próxima lição: ${next.title}`, onClick: () => runLesson(next) });
      if (!struggled && ratio < 1) actions.push(again);
      actions.push({ label: 'Voltar ao início', onClick: home });

      endScreen({ title, summary, xp, reviewTitle: 'Para rever', review, actions });
    }

    step();
  }

  function runConversation(scenario) {
    screen.innerHTML = '';
    const box = el('div', 'conv-box');
    const back = exitButton(
      'Sair da conversa',
      'Sair da conversa? Esta conversa não fica guardada.',
      () => !!box.querySelector('.bubble.me')
    );
    const partnerName = (course().partner && course().partner.name) || 'o avatar';
    const title = el('h1', 'conv-title', `Conversa: ${scenario.title}`);
    title.tabIndex = -1;
    const goal = el('p', 'muted small', `Responde ao que ${partnerName} disser, a falar ou a escrever. Se não acertares, há uma sugestão.`);
    screen.append(back, title, goal, box);
    focusTitle(screen);

    const lang = activeLang();
    Conversation.start(scenario, lang, box, course().partner, ({ correct, total, missed = [] }) => {
      const xp = 10 + correct * 10;
      Progress.addXp(xp);
      Progress.completeLesson(scenario.id, correct / total);

      const all = correct === total;
      const title = all ? 'Tudo à primeira! 💬' : 'Conversa concluída';
      let summary;
      if (all) summary = `Respondeste às ${total} falas de ${partnerName} sem precisar de sugestão.`;
      else if (!correct) summary = 'Todas as falas precisaram de uma sugestão, e isso também é praticar. À segunda vez já sai mais fácil.';
      else {
        const rest = total - correct;
        summary = `Respondeste a ${correct} de ${total} falas à primeira. ${rest === 1 ? 'A outra saiu' : `As outras ${rest} saíram`} com uma sugestão, e isso também é praticar.`;
      }
      const review = missed.map((answer) => ({ answer, lang }));
      // Como na lição: se custou muito, repetir a conversa passa a ser a ação principal.
      const next = courseValidated(lang) ? nextSuggested(lang) : null;
      const struggled = correct / total < 0.5;
      const again = { label: 'Repetir a conversa', onClick: () => runConversation(scenario) };
      const actions = [];
      if (struggled) actions.push(again);
      if (next) actions.push({ label: `Próxima lição: ${next.title}`, onClick: () => runLesson(next) });
      if (!all && !struggled) actions.push(again);
      actions.push({ label: 'Voltar ao início', onClick: home });
      endScreen({ title, summary, xp, reviewTitle: 'Frases para treinar', review, actions });
    });
  }

  Progress.touchStreak();
  home();
})();
