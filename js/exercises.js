// Renderiza cada tipo de exercício e devolve se a resposta foi certa.
const Exercises = (() => {
  // Percentagem de palavras do alvo que aparecem no que foi dito (0 a 1).
  function similarity(said, target) {
    const heard = ' ' + norm(said) + ' ';
    const words = norm(target).split(' ');
    const hits = words.filter((w) => heard.includes(' ' + w + ' ')).length;
    return hits / words.length;
  }

  // Mensagens compreensíveis para falhas do microfone ou do reconhecimento.
  // Uma falha de voz não é tratada como erro linguístico.
  function voiceErrorText(code) {
    const c = String(code || '');
    const tail = ' Isto não conta como erro.';
    if (c.includes('not-allowed')) return 'O microfone não tem permissão. Podes concedê-la nas definições do browser ou responder por escrito abaixo.' + tail;
    if (c.includes('audio-capture')) return 'Não encontrei um microfone. Podes responder por escrito abaixo.' + tail;
    if (c.includes('no-speech') || c.includes('não ouvi nada')) return 'Não ouvi nada. Tenta outra vez ou responde por escrito abaixo.' + tail;
    if (c.includes('network')) return 'O reconhecimento não funcionou por falta de ligação do browser. Podes responder por escrito abaixo.' + tail;
    return 'O reconhecimento de voz não funcionou neste browser. Podes responder por escrito abaixo.' + tail;
  }

  // Mostra o exercício dentro de "container" e chama onAnswer(ok) quando o aluno clica em Continuar.
  function render(ex, lang, container, onAnswer) {
    container.innerHTML = '';
    // O enunciado é o título do ecrã e recebe o foco quando o exercício aparece,
    // para teclado e leitores de ecrã não ficarem perdidos no topo da página.
    const prompt = el('h1', 'prompt', ex.prompt);
    prompt.tabIndex = -1;
    container.appendChild(prompt);
    const body = el('div', 'body');
    const feedback = el('div', 'feedback');
    // O retorno é anunciado pelos leitores de ecrã quando aparece.
    feedback.setAttribute('role', 'status');
    feedback.setAttribute('aria-live', 'polite');
    container.classList.remove('answered');
    container.append(body, feedback);

    let answered = false;
    let attempts = 0;
    // "customTitle" substitui o título do retorno (por exemplo, quando o aluno salta o exercício).
    // "keyLabel" substitui "Resposta: " antes da resposta certa.
    // Um erro claro diz "Ainda não."; "Quase!" fica só para quando a resposta esteve perto.
    // A língua da resposta certa: por omissão a da lição; os construtores podem mudá-la (done.keyLang).
    const done = (ok, info, customTitle, keyLabel) => {
      if (answered) return;
      answered = true;
      if (!attempts) attempts = 1; // uma resposta concluída conta como uma tentativa
      // Fecha a resposta, mas deixa ativos os botões marcados para praticar depois (ouvir o modelo, gravar).
      body.querySelectorAll('button:not([data-keep]), input').forEach((b) => (b.disabled = true));
      feedback.className = 'feedback ' + (ok === true ? 'ok' : ok === false ? 'bad' : 'neutral');
      feedback.innerHTML = '';
      const title = customTitle || (ok === true ? 'Correto! 🎉' : ok === false ? 'Ainda não.' : 'Resposta guardada sem verificação');
      feedback.appendChild(el('strong', '', title));
      const key = (label) => {
        const box = el('div', 'answer-key');
        box.appendChild(withLang(label, info, done.keyLang));
        feedback.appendChild(box);
      };
      if (ok === false && info) key(keyLabel || 'Resposta: ');
      if (ok === null && info) key('Exemplo: ');
      const next = el('button', 'btn primary', 'Continuar');
      // Um erro com resposta conhecida vai para a lista "Para rever" do fim da lição.
      const review = ok === false && info ? { prompt: ex.prompt, answer: info, lang: done.keyLang } : null;
      next.onclick = () => onAnswer(ok, { attempts, review });
      feedback.appendChild(next);
      // Depois de responder, a única ação principal é "Continuar", e o foco passa para lá
      // (o botão clicado fica desativado e o foco perder-se-ia).
      container.classList.add('answered');
      next.focus({ preventScroll: true });
      feedback.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    };

    done.keyLang = lang;

    // Cada submissão efetiva chama done.attempt(). Abrir o exercício ou navegar não conta.
    done.attempt = () => {
      attempts++;
    };

    const builders = {
      choice: buildChoice,
      listen: buildListen,
      order: buildOrder,
      match: buildMatch,
      write: buildWrite,
      speak: buildSpeak,
    };
    builders[ex.type](ex, lang, body, done);
    if (!answered) {
      window.scrollTo(0, 0);
      prompt.focus({ preventScroll: true });
    }
  }

  // Língua das opções: em português quando o enunciado pede o significado ("O que quer dizer?");
  // nos outros casos, a da lição. Um item pode indicá-la explicitamente com "optionsLang".
  const ASKS_MEANING = /o que quer dizer|o que significa|em português/i;
  function optionsLang(ex, lang) {
    if (ex.optionsLang) return ex.optionsLang;
    return ASKS_MEANING.test(ex.prompt || '') ? 'pt-PT' : lang;
  }

  // Texto só para leitores de ecrã, sempre em português (mesmo dentro de um botão noutra língua).
  const srText = (text) => {
    const span = el('span', 'sr-only', ' ' + text);
    span.lang = 'pt-PT';
    return span;
  };

  function buildChoice(ex, lang, body, done) {
    const mark = (btn, text) => btn.appendChild(srText(text));
    const optLang = optionsLang(ex, lang);
    done.keyLang = optLang;
    shuffle(ex.options).forEach((opt) => {
      const b = el('button', 'btn opt', opt);
      b.dataset.value = opt;
      b.lang = optLang;
      b.onclick = () => {
        const right = opt === ex.answer;
        b.classList.add(right ? 'right' : 'wrong');
        mark(b, right ? '(a tua resposta, certa)' : '(a tua resposta, errada)');
        if (!right) {
          body.querySelectorAll('.opt').forEach((x) => {
            if (x.dataset.value === ex.answer) {
              x.classList.add('right');
              mark(x, '(resposta certa)');
            }
          });
        }
        done(right, ex.answer);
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
    bank.setAttribute('role', 'group');
    bank.setAttribute('aria-label', 'Palavras por escolher');
    const answer = el('div', 'answer');
    answer.setAttribute('role', 'group');
    answer.setAttribute('aria-label', 'A tua frase. Toca numa palavra para a tirar.');
    const check = el('button', 'btn primary', 'Verificar');
    const chosen = [];

    // "focusAfter" diz onde pôr o foco depois de redesenhar: na próxima palavra por escolher,
    // ou em "Verificar" quando já não há palavras (o botão tocado desaparece e o foco perder-se-ia).
    function redraw(focusAfter = false) {
      bank.innerHTML = '';
      answer.innerHTML = '';
      ex.words.forEach((w, i) => {
        if (chosen.includes(i)) return;
        const b = el('button', 'chip', w);
        b.lang = lang;
        b.onclick = () => {
          chosen.push(i);
          redraw(true);
        };
        bank.appendChild(b);
      });
      chosen.forEach((i) => {
        const b = el('button', 'chip used', ex.words[i]);
        b.lang = lang;
        b.onclick = () => {
          chosen.splice(chosen.indexOf(i), 1);
          redraw(true);
        };
        answer.appendChild(b);
      });
      check.disabled = chosen.length !== ex.words.length;
      if (focusAfter) {
        const nextWord = bank.querySelector('button');
        (nextWord || check).focus({ preventScroll: true });
      }
    }

    check.onclick = () => {
      const built = chosen.map((i) => ex.words[i]).join(' ');
      if (norm(built) === norm(ex.answer)) return done(true, ex.answer);
      const got = norm(built).split(' ');
      const want = norm(ex.answer).split(' ');
      const misplaced = want.filter((w, k) => got[k] !== w).length;
      done(false, ex.answer, misplaced <= 2 && want.length > 2 ? 'Quase! A ordem está perto.' : null);
    };

    body.append(answer, bank, check);
    redraw();
  }

  // Ligar cada palavra do idioma à tradução: primeiro escolhe a da esquerda, depois a da direita.
  // Um engano pelo caminho é tolerado; com mais, o retorno mostra só os pares que custaram.
  function buildMatch(ex, lang, body, done) {
    done.keyLang = null; // "Hello = Olá": duas línguas na mesma linha
    const grid = el('div', 'match');
    const left = el('div', 'col');
    const right = el('div', 'col');
    const status = el('p', 'match-status');
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    let selected = null;
    let matched = 0;
    let mistakes = 0;
    const missed = new Set(); // palavras da esquerda em que houve engano

    function select(b, word) {
      left.querySelectorAll('[aria-pressed="true"]').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      b.setAttribute('aria-pressed', 'true');
      selected = { word, btn: b };
      status.textContent = `Escolhida: ${word}. Agora toca na tradução.`;
    }

    ex.pairs.forEach(([word]) => {
      const b = el('button', 'chip', word);
      b.lang = lang;
      b.setAttribute('aria-pressed', 'false');
      b.onclick = () => select(b, word);
      left.appendChild(b);
    });

    shuffle(ex.pairs.map((p) => p[1])).forEach((pt) => {
      const b = el('button', 'chip', pt);
      b.onclick = () => {
        if (!selected) {
          status.textContent = 'Escolhe primeiro uma palavra da coluna da esquerda.';
          return;
        }
        const correctPt = ex.pairs.find((p) => p[0] === selected.word)[1];
        if (pt === correctPt) {
          selected.btn.removeAttribute('aria-pressed');
          [selected.btn, b].forEach((x) => {
            x.classList.add('done');
            x.disabled = true;
          });
          matched++;
          status.textContent = `${selected.word} = ${pt}.`;
          selected = null;
          if (matched === ex.pairs.length) {
            status.textContent = '';
            const missedPairs = ex.pairs.filter((p) => missed.has(p[0])).map((p) => p.join(' = ')).join(' · ');
            if (mistakes === 0) done(true);
            else if (mistakes === 1) done(true, null, `Correto! Um engano pelo caminho: ${missedPairs}.`);
            else done(false, missedPairs, 'Ligaste todos os pares, mas alguns custaram.', 'Para rever: ');
          }
        } else {
          mistakes++;
          missed.add(selected.word);
          status.textContent = `${pt} não é a tradução de ${selected.word}. Tenta outra.`;
          b.classList.add('wrong');
          setTimeout(() => b.classList.remove('wrong'), 500);
        }
      };
      right.appendChild(b);
    });

    grid.append(left, right);
    body.append(grid, status);
  }

  // Mensagens de apoio para a autoavaliação da pronúncia. Não são uma nota.
  const REFLECTION = {
    Parecida: 'Ótimo! Continua a ouvir o modelo e a repetir.',
    'Mais ou menos': 'Está no caminho. Ouve o modelo mais uma vez e repete devagar, palavra a palavra.',
    Diferente: 'Não faz mal: é assim que se aprende. Ouve o modelo em velocidade lenta e tenta outra vez.',
  };

  // Escrita: aceita a resposta se corresponder a uma variante prevista (sem maiúsculas nem pontuação).
  // Se não corresponder, NÃO é marcada como errada: mostra o que foi encontrado, um exemplo, e
  // deixa tentar outra vez ou continuar sem verificação. Não avalia o estilo nem a qualidade do texto.
  function buildWrite(ex, lang, body, done) {
    const input = el('textarea', 'write-input');
    input.lang = lang;
    input.rows = 2;
    input.placeholder = 'Escreve aqui';
    input.setAttribute('aria-label', 'A tua resposta escrita');
    const check = el('button', 'btn primary', 'Verificar');
    const note = el('p', 'muted small', 'Aceitam-se diferenças de maiúsculas e de pontuação. Não avalia o estilo do texto.');
    const report = el('div', 'write-report');
    report.setAttribute('role', 'status');
    const keywords = norm(ex.answer).split(' ');
    const accepted = (ex.accept || []).map(norm);

    // Uma frase com uma palavra noutra língua, para o leitor de ecrã: partes em português e partes em "lang".
    const mixed = (cls, parts) => {
      const p = el('p', cls);
      parts.forEach((part) => {
        if (typeof part === 'string') p.appendChild(document.createTextNode(part));
        else {
          // Palavras da língua estudada: entre «» e a negrito, lidas com a voz dessa língua.
          const w = el('strong', 'diag-word');
          w.appendChild(withLang('', part.t, lang));
          p.append('«', w, '»');
        }
      });
      return p;
    };

    // Erro de estrutura reconhecido: diz com calma o que mudar, com a explicação e a frase certa.
    function showDiagnosis(diag) {
      report.innerHTML = '';
      report.classList.add('diagnosed');
      const n = diag.spans.length;
      report.appendChild(el('p', 'diag-title', n === 1 ? 'Estás muito perto! Só há uma parte a acertar.' : `Estás perto! Há ${n} partes a acertar.`));
      const list = el('ul', 'diag-list');
      diag.spans.forEach((s) => {
        const li = el('li');
        const got = s.got.join(' ');
        const want = s.want.join(' ');
        let line;
        if (!s.got.length) line = mixed('', ['Falta ', { t: want }, s.after ? ' depois de ' : '', s.after ? { t: s.after } : '', '.']);
        else if (!s.want.length) line = mixed('', ['Aqui ', { t: got }, ' está a mais.']);
        else line = mixed('', ['Em vez de ', { t: got }, ', aqui usa-se ', { t: want }, '.']);
        li.appendChild(line);
        if (s.hint) li.appendChild(el('p', 'diag-hint', s.hint));
        list.appendChild(li);
      });
      report.appendChild(list);
      report.appendChild(el('p', 'small diag-label', 'A frase fica assim:'));
      const target = el('p', 'diag-target');
      target.appendChild(withLang('', diag.target, lang));
      report.appendChild(target);
      report.appendChild(el('p', 'muted small', 'Enganos de estrutura fazem parte de aprender. Tenta outra vez.'));
      const retry = el('button', 'btn primary', 'Tentar outra vez');
      retry.onclick = () => {
        report.innerHTML = '';
        report.classList.remove('diagnosed');
        input.focus();
      };
      // Ver a resposta conta como erro, sem drama: a frase certa fica no retorno.
      const giveUp = el('button', 'btn', 'Ver a resposta e continuar');
      giveUp.onclick = () => {
        input.disabled = true;
        done(false, ex.answer);
      };
      report.append(retry, giveUp);
      retry.focus({ preventScroll: true });
    }

    function showMiss(said) {
      const diag = diagnoseWriting(input.value, [ex.answer, ...(ex.accept || [])], lang);
      if (diag) return showDiagnosis(diag);
      report.classList.remove('diagnosed');
      const heard = ' ' + said + ' ';
      const found = keywords.filter((w) => heard.includes(' ' + w + ' '));
      const missing = keywords.filter((w) => !found.includes(w));
      report.innerHTML = '';
      report.appendChild(el('p', '', 'Não consegui verificar esta formulação com os critérios desta atividade. Isto não quer dizer que esteja errada.'));
      report.appendChild(el('p', 'small', 'Palavras encontradas: ' + (found.join(', ') || 'nenhuma')));
      report.appendChild(el('p', 'small', 'Podem faltar: ' + (missing.join(', ') || 'nenhuma')));
      const example = el('p', 'small');
      example.appendChild(withLang('Exemplo: ', ex.answer, lang));
      report.appendChild(example);
      const retry = el('button', 'btn', 'Tentar outra vez');
      retry.onclick = () => {
        report.innerHTML = '';
        input.focus();
      };
      const skip = el('button', 'btn', 'Continuar sem verificar');
      skip.onclick = () => {
        input.disabled = true;
        done(null, ex.answer);
      };
      report.append(retry, skip);
    }

    const submit = () => {
      const said = norm(input.value);
      if (!said) return;
      done.attempt();
      if (accepted.includes(said)) {
        input.disabled = true;
        done(true, ex.answer);
        return;
      }
      showMiss(said);
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        submit();
      }
    });
    check.onclick = submit;
    body.append(input, check, note, report);
  }

  // Expressão oral em duas partes:
  // 1) Conteúdo: a frase foi dita corretamente? Usa o reconhecimento do browser (ou escrita, sem microfone).
  // 2) Pronúncia: o próprio aluno grava a voz e compara com o modelo. Não existe nota automática de pronúncia.
  function buildSpeak(ex, lang, body, done) {
    // Comparar a pronúncia e a nota de privacidade ficam por baixo do resultado (e de "Continuar"):
    // primeiro responder e ver o resultado, depois as ferramentas de prática.
    const extras = el('div', 'speak-extras');
    body.parentNode.appendChild(extras);

    // A frase a dizer fica sempre à vista, no idioma da lição.
    const target = el('p', 'say-target', ex.say);
    target.lang = lang;
    body.appendChild(target);

    const model = el('button', 'btn play', '🔊 Ouvir modelo');
    model.dataset.keep = '';
    model.onclick = () => Speech.speak(ex.say, lang);
    body.appendChild(model);

    const out = el('div', 'transcript', '');
    let lastTyped = false;
    const wordsBox = el('div', 'word-check');
    let tries = 0;
    let over = false;

    // Mostra cada palavra do modelo: verde se o browser a reconheceu, vermelha se não.
    function showWords(heard) {
      wordsBox.innerHTML = '';
      const h = ' ' + norm(heard) + ' ';
      ex.say.split(/\s+/).forEach((w) => {
        const ok = h.includes(' ' + norm(w) + ' ');
        const chip = el('span', 'chip ' + (ok ? 'done' : 'wrong'), w);
        chip.lang = lang;
        chip.appendChild(srText(ok ? '(reconhecida)' : '(não reconhecida)'));
        wordsBox.appendChild(chip);
      });
      wordsBox.appendChild(
        el('p', 'muted small', lastTyped ? 'Mostra que palavras foram escritas.' : 'Mostra que palavras foram reconhecidas. Não avalia a pronúncia.')
      );
    }

    function grade(text, typed = false) {
      if (over) return;
      tries++;
      done.attempt();
      const score = similarity(text, ex.say);
      const ok = score >= 0.8;
      lastTyped = typed;
      out.textContent = `${typed ? 'Escreveste' : 'Ouvi'}: "${text}"`;
      showWords(text);
      if (ok) {
        over = true;
        return done(true);
      }
      if (tries >= 2) {
        over = true;
        return done(false, ex.say, score >= 0.5 ? 'Quase! Faltaram algumas palavras.' : null);
      }
      out.textContent += ' — tenta outra vez.';
    }

    body.append(out, wordsBox);

    let typing = null;
    let typeBtn = null;
    // Alternativa escrita: aparece quando o aluno a pede, ou quando o microfone não está disponível ou falha.
    function addTyping() {
      if (typing) return;
      if (typeBtn) typeBtn.remove();
      const form = el('form', 'typing');
      const input = el('input');
      input.type = 'text';
      input.lang = lang;
      input.placeholder = 'Escreve o que dirias...';
      input.autocomplete = 'off';
      input.setAttribute('aria-label', 'Escreve a frase');
      const send = el('button', Speech.supportsVoice ? 'btn' : 'btn primary', 'Enviar');
      send.type = 'submit';
      form.append(input, send);
      form.onsubmit = (e) => {
        e.preventDefault();
        if (input.value.trim()) grade(input.value, true);
      };
      typing = form;
      alt.before(form);
      input.focus();
    }

    // Saídas sempre disponíveis: responder por escrito ou saltar. Saltar não conta como erro.
    const alt = el('div', 'speak-alt');
    typeBtn = el('button', 'btn quiet', 'Responder por escrito');
    typeBtn.onclick = addTyping;
    const skipBtn = el('button', 'btn quiet', 'Saltar');
    skipBtn.onclick = () => {
      over = true;
      done(null, null, 'Exercício saltado. Não conta como erro.');
    };
    alt.append(typeBtn, skipBtn);

    if (Speech.supportsVoice) {
      const mic = el('button', 'btn primary speak-mic', '🎤 Falar');
      mic.onclick = async () => {
        mic.disabled = true;
        mic.textContent = '🎤 A ouvir...';
        try {
          grade(await Speech.listen(lang));
        } catch (err) {
          out.textContent = voiceErrorText(err.message);
          addTyping();
        } finally {
          mic.textContent = '🎤 Falar';
          if (!over) mic.disabled = false;
        }
      };
      model.after(mic);
      body.appendChild(alt);
    } else {
      body.appendChild(alt);
      out.textContent = 'Este browser não tem reconhecimento de voz. Podes responder por escrito abaixo.';
      addTyping();
    }

    // Aviso de privacidade curto; o pormenor abre-se a pedido.
    const privacy = el('details', 'privacy');
    privacy.append(
      el('summary', '', 'O áudio pode sair do aparelho. Saber mais'),
      el('p', '', 'Para reconhecer a fala, o navegador pode processar o áudio no dispositivo ou enviá-lo ao seu próprio serviço de reconhecimento. A aplicação não controla este processamento. Se preferires não usar o microfone, podes responder por escrito.')
    );

    // Pronúncia: gravação do próprio aluno, para ouvir e comparar com o modelo.
    if (Speech.canRecord) {
      const practice = el('details', 'practice');
      practice.appendChild(el('summary', '', 'Comparar a pronúncia'));
      practice.appendChild(el('p', 'muted small', 'Grava a tua voz e ouve-a ao lado do modelo. Não conta para a resposta.'));
      const recBtn = el('button', 'btn', '⏺ Gravar a minha voz');
      recBtn.dataset.keep = '';
      const compare = el('div', 'compare');
      let recorder = null;

      recBtn.onclick = async () => {
        if (!recorder) {
          try {
            recorder = await Speech.startRecording();
            recBtn.textContent = '⏹ Parar gravação';
          } catch (err) {
            compare.textContent = 'Não consegui aceder ao microfone: ' + err.message;
          }
          return;
        }
        const blob = await recorder.stop();
        recorder = null;
        recBtn.textContent = '⏺ Gravar outra vez';
        compare.innerHTML = '';

        const audio = el('audio');
        audio.controls = true;
        audio.src = URL.createObjectURL(blob);
        compare.append(
          el('p', 'muted small', 'Ouve a tua gravação e depois o modelo. Compara o ritmo, os sons e a entoação.'),
          audio
        );
        const modelAgain = el('button', 'btn play', '🔊 Ouvir o modelo outra vez');
        modelAgain.dataset.keep = '';
        modelAgain.onclick = () => Speech.speak(ex.say, lang);
        compare.appendChild(modelAgain);
        compare.appendChild(el('p', '', 'Como achas que ficou a pronúncia, comparada com o modelo?'));
        Object.keys(REFLECTION).forEach((label) => {
          const b = el('button', 'btn', label);
          b.dataset.keep = '';
          b.onclick = () => compare.appendChild(el('p', 'muted small', REFLECTION[label]));
          compare.appendChild(b);
        });
      };

      practice.append(recBtn, compare);
      extras.appendChild(practice);
    } else {
      extras.appendChild(
        el('p', 'muted small', 'Este browser não permite gravar a voz, por isso a pronúncia não pode ser comparada.')
      );
    }

    if (Speech.supportsVoice || Speech.canRecord) extras.appendChild(privacy);
  }

  return { render, voiceErrorText };
})();
