// Renderiza cada tipo de exercício e devolve se a resposta foi certa.
const Exercises = (() => {
  // Percentagem de palavras do alvo que aparecem no que foi dito (0 a 1).
  function similarity(said, target) {
    const heard = ' ' + norm(said) + ' ';
    const words = norm(target).split(' ');
    const hits = words.filter((w) => heard.includes(' ' + w + ' ')).length;
    return hits / words.length;
  }

  // Mostra o exercício dentro de "container" e chama onAnswer(ok) quando o aluno clica em Continuar.
  function render(ex, lang, container, onAnswer) {
    container.innerHTML = '';
    container.appendChild(el('h2', 'prompt', ex.prompt));
    const body = el('div', 'body');
    const feedback = el('div', 'feedback');
    container.append(body, feedback);

    let answered = false;
    const done = (ok, info) => {
      if (answered) return;
      answered = true;
      body.querySelectorAll('button').forEach((b) => (b.disabled = true));
      feedback.className = 'feedback ' + (ok ? 'ok' : 'bad');
      feedback.innerHTML = '';
      feedback.appendChild(el('strong', '', ok ? 'Correto! 🎉' : 'Quase...'));
      if (!ok && info) feedback.appendChild(el('div', 'answer-key', 'Resposta: ' + info));
      const next = el('button', 'btn primary', 'Continuar');
      next.onclick = () => onAnswer(ok);
      feedback.appendChild(next);
    };

    const builders = {
      choice: buildChoice,
      listen: buildListen,
      order: buildOrder,
      match: buildMatch,
      speak: buildSpeak,
    };
    builders[ex.type](ex, lang, body, done);
  }

  function buildChoice(ex, lang, body, done) {
    shuffle(ex.options).forEach((opt) => {
      const b = el('button', 'btn opt', opt);
      b.onclick = () => {
        b.classList.add(opt === ex.answer ? 'right' : 'wrong');
        if (opt !== ex.answer) {
          body.querySelectorAll('.opt').forEach((x) => {
            if (x.textContent === ex.answer) x.classList.add('right');
          });
        }
        done(opt === ex.answer, ex.answer);
      };
      body.appendChild(b);
    });
  }

  function buildListen(ex, lang, body, done) {
    const play = el('button', 'btn play', '🔊 Ouvir');
    play.onclick = () => Speech.speak(ex.say, lang);
    body.appendChild(play);
    buildChoice(ex, lang, body, done);
  }

  // O aluno toca nas palavras para as colocar na ordem certa; tocar numa palavra da resposta devolve-a.
  function buildOrder(ex, lang, body, done) {
    const bank = el('div', 'bank');
    const answer = el('div', 'answer');
    const check = el('button', 'btn primary', 'Verificar');
    const chosen = [];

    function redraw() {
      bank.innerHTML = '';
      answer.innerHTML = '';
      ex.words.forEach((w, i) => {
        if (chosen.includes(i)) return;
        const b = el('button', 'chip', w);
        b.onclick = () => {
          chosen.push(i);
          redraw();
        };
        bank.appendChild(b);
      });
      chosen.forEach((i) => {
        const b = el('button', 'chip used', ex.words[i]);
        b.onclick = () => {
          chosen.splice(chosen.indexOf(i), 1);
          redraw();
        };
        answer.appendChild(b);
      });
      check.disabled = chosen.length !== ex.words.length;
    }

    check.onclick = () => {
      const built = chosen.map((i) => ex.words[i]).join(' ');
      done(norm(built) === norm(ex.answer), ex.answer);
    };

    body.append(answer, bank, check);
    redraw();
  }

  // Ligar cada palavra inglesa à tradução: primeiro escolhe a da esquerda, depois a da direita.
  function buildMatch(ex, lang, body, done) {
    const left = el('div', 'col');
    const right = el('div', 'col');
    let selected = null;
    let matched = 0;
    let mistakes = 0;

    ex.pairs.forEach(([en]) => {
      const b = el('button', 'chip', en);
      b.onclick = () => {
        left.querySelectorAll('.chip.sel').forEach((x) => x.classList.remove('sel'));
        b.classList.add('sel');
        selected = { en, btn: b };
      };
      left.appendChild(b);
    });

    shuffle(ex.pairs.map((p) => p[1])).forEach((pt) => {
      const b = el('button', 'chip', pt);
      b.onclick = () => {
        if (!selected) return;
        const correctPt = ex.pairs.find((p) => p[0] === selected.en)[1];
        if (pt === correctPt) {
          selected.btn.classList.add('done');
          selected.btn.disabled = true;
          b.classList.add('done');
          b.disabled = true;
          matched++;
          selected = null;
          if (matched === ex.pairs.length) {
            done(mistakes === 0, mistakes ? ex.pairs.map((p) => p.join(' = ')).join(' · ') : null);
          }
        } else {
          mistakes++;
          b.classList.add('wrong');
          setTimeout(() => b.classList.remove('wrong'), 500);
        }
      };
      right.appendChild(b);
    });

    body.append(left, right);
  }

  // O aluno ouve o modelo e diz a frase. Com microfone usa reconhecimento de voz; sem ele, escreve.
  function buildSpeak(ex, lang, body, done) {
    const model = el('button', 'btn play', '🔊 Ouvir modelo');
    const out = el('div', 'transcript', '');
    let tries = 0;
    let over = false;

    model.onclick = () => Speech.speak(ex.say, lang);

    function grade(text) {
      if (over) return;
      tries++;
      const ok = similarity(text, ex.say) >= 0.8;
      out.textContent = `Ouvi: "${text}"`;
      if (ok) {
        over = true;
        return done(true);
      }
      if (tries >= 2) {
        over = true;
        return done(false, ex.say);
      }
      out.textContent += ' — tenta outra vez.';
    }

    body.append(model, out);

    if (Speech.supportsVoice) {
      const mic = el('button', 'btn primary', '🎤 Falar');
      mic.onclick = async () => {
        mic.disabled = true;
        mic.textContent = '🎤 A ouvir...';
        try {
          grade(await Speech.listen(lang));
        } catch (err) {
          out.textContent = 'Não consegui ouvir: ' + err.message;
        } finally {
          mic.textContent = '🎤 Falar';
          if (!over) mic.disabled = false;
        }
      };
      body.appendChild(mic);
    } else {
      const form = el('form', 'typing');
      const input = el('input');
      input.type = 'text';
      input.placeholder = 'Escreve o que dirias...';
      input.autocomplete = 'off';
      const send = el('button', 'btn primary', 'Enviar');
      send.type = 'submit';
      form.append(input, send);
      form.onsubmit = (e) => {
        e.preventDefault();
        grade(input.value);
      };
      body.appendChild(form);
    }
  }

  return { render };
})();
