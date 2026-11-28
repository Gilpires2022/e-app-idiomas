// Ponto de entrada: ecrã inicial, lições e conversas.
(function () {
  const screen = document.getElementById('screen');
  const code = 'en'; // curso ativo; francês e espanhol entram aqui quando tiverem conteúdo
  const course = COURSES[code];

  function allLessons() {
    return course.units.flatMap((u) => u.lessons);
  }

  function home() {
    Speech.stop();
    screen.innerHTML = '';
    const lessons = allLessons();
    const doneCount = lessons.filter((l) => Progress.isDone(l.id)).length;

    const wrap = el('section', 'home');
    const card = el('div', 'course-card');
    card.innerHTML = `
      <div class="flag">${course.flag}</div>
      <div><h1>${course.name}</h1><p>${doneCount}/${lessons.length} lições concluídas</p></div>`;
    wrap.appendChild(card);

    course.units.forEach((unit) => {
      wrap.appendChild(el('h2', 'unit', unit.title));
      unit.lessons.forEach((lesson) => {
        const row = el('button', 'lesson-row');
        const done = Progress.isDone(lesson.id);
        row.innerHTML = `
          <span class="lesson-icon">${done ? '✅' : '📘'}</span>
          <span>${lesson.title}</span>
          <span class="lesson-meta">${done ? Math.round(Progress.data.completed[lesson.id] * 100) + '%' : ''}</span>`;
        row.onclick = () => runLesson(lesson);
        wrap.appendChild(row);
      });
    });

    wrap.appendChild(el('h2', 'unit', 'Conversa com avatar'));
    (SCENARIOS[code] || []).forEach((scenario) => {
      const row = el('button', 'lesson-row');
      row.innerHTML = `<span class="lesson-icon">💬</span><span>${scenario.title}</span>`;
      row.onclick = () => runConversation(scenario);
      wrap.appendChild(row);
    });

    screen.appendChild(wrap);
  }

  function runLesson(lesson) {
    const total = lesson.exercises.length;
    let index = 0;
    let correct = 0;

    function step() {
      if (index >= total) return finish();
      screen.innerHTML = '';
      const back = el('button', 'btn back', '✕');
      back.onclick = home;
      const bar = el('div', 'progress');
      const fill = el('div', 'fill');
      fill.style.width = (index / total) * 100 + '%';
      bar.appendChild(fill);
      const exerciseBox = el('div', 'exercise');
      screen.append(back, bar, exerciseBox);
      Exercises.render(lesson.exercises[index], course.lang, exerciseBox, (ok) => {
        if (ok) correct++;
        index++;
        step();
      });
    }

    function finish() {
      const ratio = correct / total;
      const xp = correct * 10 + (correct === total ? 20 : 0);
      const previous = Progress.data.completed[lesson.id] || 0;
      Progress.addXp(xp);
      Progress.completeLesson(lesson.id, Math.max(previous, ratio));

      screen.innerHTML = '';
      const result = el('div', 'result');
      result.innerHTML = `
        <h1>Lição concluída! 🎉</h1>
        <p>${correct}/${total} certas</p>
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
    back.onclick = home;
    const box = el('div', 'conv-box');
    screen.append(back, box);

    Conversation.start(scenario, course.lang, box, course.partner, ({ correct, total }) => {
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
  Progress.render();
  home();
})();
