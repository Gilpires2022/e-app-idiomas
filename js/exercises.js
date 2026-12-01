// Renderiza cada tipo de exercício e devolve se a resposta foi certa.
const Exercises = (() => {
  // Percentagem de palavras do alvo que aparecem no que foi dito (0 a 1).
  function similarity(said, target) {
    const heard = ' ' + norm(said) + ' ';
    const words = norm(target).split(' ');
    const hits = words.filter((w) => heard.includes(' ' + w + ' ')).length;
    return hits / words.length;
  }

  // Mensagens compreensíveis para falhas do microfone ou do reconhecimento, com o passo a dar em cada aparelho.
  // Uma falha de voz não é tratada como erro linguístico.
  function voiceErrorText(code) {
    const c = String(code || '');
    const tail = ' Isto não conta como erro.';
    const write = ' Também podes responder por escrito abaixo.';
    if (c.includes('not-allowed') || c.includes('service-not-allowed') || c.includes('NotAllowed')) {
      if (Speech.isIOS)
        return (
          'O microfone ou o ditado estão bloqueados. No iPhone: Definições › Safari › Microfone › Permitir, e Definições › Geral › Teclado › Ativar ditado.' +
          (Speech.isStandalone ? ' Se abriste a app pelo ícone do ecrã principal, experimenta abri-la no Safari.' : '') +
          write + tail
        );
      if (Speech.isAndroid)
        return 'O microfone está bloqueado para esta página. No Chrome, toca no ícone ao lado do endereço (ou ⋮ › Definições › Definições de sites › Microfone) e escolhe Permitir. Confirma também que o Chrome tem acesso ao microfone nas definições do telemóvel.' + write + tail;
      return 'O microfone não tem permissão. Clica no cadeado ao lado do endereço, permite o microfone e tenta outra vez.' + write + tail;
    }
    if (c.includes('audio-capture') || c.includes('NotFound') || c.includes('NotReadable'))
      return 'Não consegui usar o microfone. Pode estar a ser usado por outra app (por exemplo, uma chamada). Fecha-a e tenta outra vez.' + write + tail;
    if (c.includes('no-audio') || c.includes('no-sound')) {
      if (Speech.isAndroid)
        return 'O microfone abriu, mas o reconhecimento de voz do telemóvel não recebeu som. No Android, quem ouve é a app Google. Abre Definições › Aplicações › Google › Permissões › Microfone e escolhe Permitir. Depois tenta outra vez. Se continuar, faz o teste do microfone em baixo.' + write + tail;
      return 'O microfone abriu, mas não chegou som. Verifica se o microfone certo está escolhido e não está em silêncio, ou faz o teste do microfone em baixo.' + write + tail;
    }
    if (c.includes('no-match'))
      return 'Ouvi som, mas não percebi palavras. Ouve o modelo, fala um pouco mais alto e perto do telemóvel.' + write + tail;
    if (c.includes('no-speech') || c.includes('não ouvi nada'))
      return 'Não ouvi nada. Carrega em Falar, espera pelo sinal "A ouvir" e fala perto do telemóvel.' + write + tail;
    if (c.includes('network'))
      return 'O reconhecimento de voz precisa de internet e a ligação falhou. Verifica a rede e tenta outra vez.' + write + tail;
    if (c.includes('language-not-supported'))
      return 'O reconhecimento de voz deste aparelho não tem este idioma.' + write + tail;
    if (c.includes('insecure'))
      return 'O microfone só funciona quando a página abre em https://. Abre a app pelo endereço oficial.' + write + tail;
    if (c.includes('busy'))
      return 'O microfone ainda estava ocupado. Espera um segundo e tenta outra vez.' + tail;
    if (c.includes('unsupported'))
      return 'Este browser não tem reconhecimento de voz. Usa o Chrome (Android ou computador) ou o Safari (iPhone).' + write + tail;
    return 'O reconhecimento de voz não funcionou neste browser. Tenta outra vez ou usa o Chrome.' + write + tail;
  }

  // Mostra o exercício dentro de "container" e chama onAnswer(ok) quando o aluno clica em Continuar.
  function render(ex, lang, container, onAnswer, opts = {}) {
    container.innerHTML = '';
    // O enunciado é o título do ecrã e recebe o foco quando o exercício aparece,
    // para teclado e leitores de ecrã não ficarem perdidos no topo da página.
    // Num grupo (várias perguntas sobre o mesmo texto), cada pergunta é um subtítulo e o texto fica por cima, uma só vez.
    const inGroup = !!opts.inGroup;
    const prompt = el(inGroup ? 'h2' : 'h1', inGroup ? 'prompt group-q' : 'prompt', inGroup ? opts.question || ex.prompt : ex.prompt);
    prompt.tabIndex = -1;
    container.appendChild(prompt);
    // Exercícios de leitura: o texto fica sempre à vista, em todas as perguntas que dependem dele.
    if (ex.passage && !inGroup) {
      const passage = el('blockquote', 'passage', ex.passage);
      passage.lang = lang;
      container.appendChild(passage);
    }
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
    // "explain": explicações (texto ou lista de textos) que aparecem debaixo da resposta certa quando o aluno erra.
    const done = (ok, info, customTitle, keyLabel, explain) => {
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
      const notes = ok === false ? [].concat(explain || []).filter(Boolean) : [];
      if (notes.length) {
        const list = el('ul', 'explain-list');
        notes.forEach((n) => {
          const li = el('li');
          if (typeof n === 'string') li.textContent = n;
          else li.appendChild(n);
          list.appendChild(li);
        });
        feedback.appendChild(list);
      }
      // Um erro com resposta conhecida vai para a lista "Para rever" do fim da lição.
      const review = ok === false && info ? { prompt: ex.prompt, answer: info, lang: done.keyLang } : null;
      container.classList.add('answered');
      // Num grupo não há "Continuar" por pergunta: a resposta fica registada e o grupo tem um só botão no fim.
      if (inGroup) return onAnswer(ok, { attempts, review });
      const next = el('button', 'btn primary', 'Continuar');
      next.onclick = () => onAnswer(ok, { attempts, review });
      feedback.appendChild(next);
      // Depois de responder, a única ação principal é "Continuar", e o foco passa para lá
      // (o botão clicado fica desativado e o foco perder-se-ia).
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
    // Escuta num grupo: a gravação toca-se no topo do grupo, por isso a pergunta mostra só as opções.
    if (inGroup && ex.type === 'listen') buildChoice(ex, lang, body, done);
    else builders[ex.type](ex, lang, body, done);
    if (!answered && !inGroup) {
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

  // Explicação para uma escolha errada: a do próprio item ("explain"), ou o retorno do banco quando diz mais
  // do que a resposta; na escuta, também a frase que se ouviu.
  function choiceExplain(ex, chosen, lang) {
    const out = [];
    if (ex.type === 'listen' && ex.say && ex.say !== ex.answer) out.push(withLang('A gravação dizia: ', ex.say, lang));
    const table = typeof EXPLICACOES !== 'undefined' ? EXPLICACOES : {};
    const own = (ex.explainWrong && ex.explainWrong[chosen]) || ex.explain || table[ex.id] || table[ex.prompt];
    if (own) out.push(own);
    else if (ex.feedback && !/^A resposta certa é/.test(ex.feedback)) out.push(ex.feedback);
    else if (ex.type === 'choice') {
      // Leitura: mostra a frase do texto onde está a resposta (a que partilha mais palavras com ela).
      const quote = sentenceWithAnswer(ex.prompt || '', ex.answer, lang);
      if (quote) out.push(withLang('O texto diz: ', quote, lang));
    }
    return out;
  }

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
        done(right, ex.answer, null, null, right ? null : choiceExplain(ex, opt, lang));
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
      // Algumas frases aceitam mais de uma ordem certa (ex.: "In the morning I always…").
      if ([ex.answer, ...(ex.accept || [])].some((a) => norm(a) === norm(built))) return done(true, ex.answer);
      const got = norm(built).split(' ');
      const want = norm(ex.answer).split(' ');
      const misplaced = want.filter((w, k) => got[k] !== w).length;
      // Onde a ordem se desvia: as palavras certas do início e a que vem a seguir.
      let k = 0;
      while (k < want.length && got[k] === want[k]) k++;
      const shown = ex.answer.split(' ');
      const where = k === 0
        ? withLang('A frase começa por ', shown[0], lang)
        : withLang(`As primeiras ${k === 1 ? 'palavra está certa' : k + ' palavras estão certas'}. Depois de «${shown[k - 1]}» vem `, shown[k] || '', lang);
      const tips = [where];
      if (lang === 'en' && /^(do|does|did|is|are|can|could|how|what|where)$/.test(want[0]) && got[0] !== want[0])
        tips.push('Nas perguntas em inglês, o auxiliar (do, does, is, can…) ou a palavra interrogativa vem antes do sujeito.');
      if (lang === 'en' && want.includes('always') && got.indexOf('always') !== want.indexOf('always'))
        tips.push('Palavras como «always», «usually» e «never» ficam antes do verbo principal: «I always drink».');
      if (lang === 'fr' && want.includes('pas')) tips.push('Na negação, «ne» e «pas» ficam à volta do verbo: «il n\'aime pas».');
      if (lang === 'es' && want[0] === 'no') tips.push('Em espanhol, «no» fica antes do verbo e dos pronomes: «no le gusta».');
      done(false, ex.answer, misplaced <= 2 && want.length > 2 ? 'Quase! A ordem está perto.' : null, null, tips);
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

    // Botões depois de uma resposta não aceite: tentar outra vez, ver a resposta (conta como erro)
    // e, quando a frase pode estar certa por outras palavras, continuar sem verificação.
    function actions(allowSkip) {
      const retry = el('button', 'btn primary', 'Tentar outra vez');
      retry.onclick = () => {
        report.innerHTML = '';
        report.classList.remove('diagnosed');
        input.focus();
      };
      const giveUp = el('button', 'btn', 'Ver a resposta e continuar');
      giveUp.onclick = () => {
        input.disabled = true;
        done(false, ex.answer);
      };
      report.append(retry, giveUp);
      if (allowSkip) {
        const skip = el('button', 'btn', 'A minha frase também está certa: continuar');
        skip.onclick = () => {
          input.disabled = true;
          done(null, ex.answer);
        };
        report.append(skip);
      }
      retry.focus({ preventScroll: true });
    }

    // Explicações próprias do exercício (enganos previsíveis), em lista.
    function showNotes(notes) {
      if (!notes.length) return;
      const list = el('ul', 'diag-list');
      notes.forEach((n) => list.appendChild(el('li', 'diag-hint', n)));
      report.appendChild(list);
    }

    // Frase perto de uma resposta prevista: cada diferença, uma a uma, com a explicação quando a há.
    function showDiagnosis(diag) {
      report.innerHTML = '';
      report.classList.add('diagnosed');
      const n = diag.spans.length;
      report.appendChild(el('p', 'diag-title', n === 1 ? 'Estás muito perto! Só há uma parte a acertar.' : `Estás perto! Há ${n} partes a acertar.`));
      showNotes(diag.notes);
      const list = el('ul', 'diag-list');
      diag.spans.forEach((s) => {
        const li = el('li');
        const got = s.got.join(' ');
        const want = s.want.join(' ');
        let line;
        if (s.kind === 'order') line = mixed('', ['Escreveste ', { t: got }, '; diz-se ', { t: want }, '.']);
        else if (!s.got.length) line = mixed('', ['Falta ', { t: want }, s.after ? ' depois de ' : ' no início', s.after ? { t: s.after } : '', '.']);
        else if (!s.want.length) line = mixed('', ['Aqui ', { t: got }, ' está a mais.']);
        else line = mixed('', ['Em vez de ', { t: got }, ', aqui usa-se ', { t: want }, '.']);
        li.appendChild(line);
        if (s.hint && (s.kind !== 'order' || s.own)) li.appendChild(el('p', 'diag-hint', s.hint));
        list.appendChild(li);
      });
      report.appendChild(list);
      report.appendChild(el('p', 'small diag-label', 'A frase fica assim:'));
      const target = el('p', 'diag-target');
      target.appendChild(withLang('', diag.target, lang));
      report.appendChild(target);
      report.appendChild(el('p', 'muted small', 'Enganos fazem parte de aprender. Tenta outra vez.'));
      actions(false);
    }

    // Frase longe de todas as respostas previstas: não se inventam erros. Mostra as explicações do exercício
    // que se aplicam e uma resposta certa, e deixa continuar se a frase estiver certa por outras palavras.
    function showFar(diag) {
      report.innerHTML = '';
      report.classList.add('diagnosed');
      report.appendChild(el('p', 'diag-title', 'Esta frase está muito diferente das respostas previstas, por isso não consigo apontar cada erro com segurança.'));
      showNotes(diag ? diag.notes : []);
      report.appendChild(el('p', 'small diag-label', 'Uma resposta certa:'));
      const target = el('p', 'diag-target');
      target.appendChild(withLang('', (diag && diag.target) || ex.answer, lang));
      report.appendChild(target);
      report.appendChild(el('p', 'muted small', 'Compara com a tua frase e tenta outra vez.'));
      actions(true);
    }

    function showMiss() {
      const diag = diagnoseWriting(input.value, [ex.answer, ...(ex.accept || [])], lang, ex.mistakes);
      if (diag && diag.close) return showDiagnosis(diag);
      showFar(diag);
    }

    const submit = () => {
      const said = norm(input.value);
      if (!said) return;
      done.attempt();
      const result = checkWritten(input.value, ex, lang);
      if (result) {
        input.disabled = true;
        // Certo, mas sem acentos: conta como certo e mostra com carinho a forma com acentos.
        if (result === 'accents') {
          done(true, ex.answer, 'Correto! 🎉 Repara só nos acentos: ' + ex.answer);
        } else done(true, ex.answer);
        return;
      }
      showMiss();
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

  // Expressão oral, num só fluxo: Ouvir → Falar → verificação automática → comparar a pronúncia.
  // 1) Conteúdo: logo que o aluno acaba de falar, a app mostra o que ouviu e as palavras certas/em falta.
  //    Não há botão "Comparar" à parte: o retorno imediato ajuda mais a aprender e poupa um toque.
  // 2) Pronúncia: por baixo do resultado, o aluno ouve a própria voz ao lado do modelo e avalia-se.
  //    No computador a voz é gravada enquanto fala; no telemóvel (onde gravar e reconhecer ao mesmo tempo
  //    falha) há um botão para se gravar a seguir. Não existe nota automática de pronúncia.
  function buildSpeak(ex, lang, body, done) {
    // A nota de privacidade fica por baixo do resultado (e de "Continuar").
    const extras = el('div', 'speak-extras');
    body.parentNode.appendChild(extras);

    // A frase a dizer fica sempre à vista, no idioma da lição.
    const target = el('p', 'say-target', ex.say);
    target.lang = lang;
    body.appendChild(target);

    // 1. Ouvir: velocidade normal ou devagar.
    const listenRow = el('div', 'speak-listen');
    const model = el('button', 'btn play', '🔊 Ouvir');
    model.dataset.keep = '';
    model.setAttribute('aria-label', 'Ouvir a frase');
    model.onclick = () => Speech.speak(ex.say, lang);
    const slow = el('button', 'btn play', '🐢 Devagar');
    slow.dataset.keep = '';
    slow.setAttribute('aria-label', 'Ouvir a frase devagar');
    slow.onclick = () => Speech.speak(ex.say, lang, { rate: 0.6 });
    listenRow.append(model, slow);
    body.appendChild(listenRow);

    const live = el('div', 'listening-live');
    live.setAttribute('aria-live', 'polite');
    const out = el('div', 'transcript', '');
    let lastTyped = false;
    const wordsBox = el('div', 'word-check');
    const compare = el('div', 'compare');
    let tries = 0;
    let over = false;
    let lastBlob = null;

    // Mostra cada palavra do modelo: verde se foi reconhecida, vermelha se não.
    // Tocar numa palavra faz ouvir só essa palavra.
    function showWords(heard) {
      wordsBox.innerHTML = '';
      const h = ' ' + norm(heard) + ' ';
      ex.say.split(/\s+/).forEach((w) => {
        const ok = h.includes(' ' + norm(w) + ' ');
        const chip = el('button', 'chip ' + (ok ? 'done' : 'wrong'), w);
        chip.type = 'button';
        chip.dataset.keep = '';
        chip.lang = lang;
        chip.onclick = () => Speech.speak(w.replace(/[.,!?¿¡"]/g, ''), lang, { rate: 0.7 });
        chip.appendChild(srText(ok ? '(reconhecida; toca para ouvir)' : '(não reconhecida; toca para ouvir)'));
        wordsBox.appendChild(chip);
      });
      wordsBox.appendChild(
        el(
          'p',
          'muted small',
          lastTyped
            ? 'Mostra que palavras foram escritas.'
            : 'Verde: a app reconheceu a palavra. Vermelho: não reconheceu. Toca numa palavra para a ouvir.'
        )
      );
    }

    // Comparar a pronúncia: a voz do aluno ao lado do modelo, logo abaixo do resultado.
    function showCompare() {
      if (lastTyped) return;
      compare.innerHTML = '';
      compare.appendChild(el('p', 'compare-title', 'Compara a tua pronúncia'));
      const row = el('div', 'compare-row');
      const modelAgain = el('button', 'btn play', '🔊 Modelo');
      modelAgain.dataset.keep = '';
      modelAgain.onclick = () => Speech.speak(ex.say, lang);
      if (lastBlob) {
        const url = URL.createObjectURL(lastBlob);
        const audio = el('audio');
        audio.src = url;
        audio.preload = 'auto';
        const mine = el('button', 'btn play', '▶ A minha voz');
        mine.dataset.keep = '';
        mine.onclick = () => {
          Speech.stop();
          audio.currentTime = 0;
          audio.play().catch(() => {});
        };
        row.append(mine, modelAgain);
        compare.appendChild(row);
      } else {
        row.append(modelAgain);
        compare.appendChild(row);
      }
      if (Speech.canRecord && !Speech.canRecordWhileListening) {
        compare.appendChild(recordButton(lastBlob ? '⏺ Gravar outra vez' : '⏺ Gravar-me para ouvir'));
      }
      if (lastBlob) {
        compare.appendChild(el('p', 'muted small', 'Ouve a tua voz e depois o modelo. Compara os sons, o ritmo e a entoação.'));
        compare.appendChild(el('p', '', 'Como ficou, comparada com o modelo?'));
        const fb = el('p', 'muted small', '');
        const btns = el('div', 'compare-row');
        Object.keys(REFLECTION).forEach((label) => {
          const b = el('button', 'btn', label);
          b.dataset.keep = '';
          b.onclick = () => (fb.textContent = REFLECTION[label]);
          btns.appendChild(b);
        });
        compare.append(btns, fb);
      }
    }

    // Telemóvel: gravação separada, depois de falar (toca para começar, toca para parar; pára sozinha aos 8 s).
    function recordButton(label) {
      const recBtn = el('button', 'btn', label);
      recBtn.dataset.keep = '';
      let recorder = null;
      let autoStop = null;
      const finishRec = async () => {
        clearTimeout(autoStop);
        const r = recorder;
        recorder = null;
        lastBlob = await r.stop();
        showCompare();
      };
      recBtn.onclick = async () => {
        if (recorder) return finishRec();
        try {
          recorder = await Speech.startRecording();
          recBtn.textContent = '⏹ Parar gravação';
          recBtn.classList.add('recording');
          autoStop = setTimeout(() => recorder && finishRec(), 8000);
        } catch (err) {
          recBtn.after(el('p', 'muted small', voiceErrorText(err.name || err.message)));
        }
      };
      return recBtn;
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
      showCompare();
      if (ok) {
        over = true;
        return done(true);
      }
      if (tries >= 2) {
        over = true;
        return done(false, ex.say, score >= 0.5 ? 'Quase! Faltaram algumas palavras.' : null);
      }
      out.textContent += score >= 0.5 ? ' — quase! Ouve as palavras a vermelho e tenta outra vez.' : ' — ouve o modelo e tenta outra vez.';
    }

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
    }

    // Saídas sempre disponíveis: responder por escrito ou saltar. Saltar não conta como erro.
    const alt = el('div', 'speak-alt');
    typeBtn = el('button', 'btn quiet', 'Responder por escrito');
    typeBtn.onclick = () => {
      addTyping();
      typing.querySelector('input').focus();
    };
    const skipBtn = el('button', 'btn quiet', 'Saltar');
    skipBtn.onclick = () => {
      over = true;
      done(null, null, 'Exercício saltado. Não conta como erro.');
    };
    alt.append(typeBtn, skipBtn);

    if (Speech.supportsVoice) {
      // 2. Falar: um toque abre o microfone; termina sozinho na pausa, ou com novo toque.
      const mic = el('button', 'btn primary speak-mic', '🎤 Falar');
      let listening = false;
      mic.onclick = async () => {
        if (listening) {
          Speech.stopListening();
          return;
        }
        listening = true;
        mic.classList.add('listening');
        mic.textContent = '⏳ A abrir o microfone...';
        live.textContent = '';
        out.textContent = '';
        // No computador, grava ao mesmo tempo para depois comparar. Começa em paralelo e nunca atrasa
        // nem bloqueia o reconhecimento: se a gravação falhar, a verificação continua a funcionar.
        let recording = Speech.canRecordWhileListening ? Speech.startRecording().catch(() => null) : null;
        const stopRecording = async () => {
          if (!recording) return null;
          const pending = recording;
          recording = null;
          const rec = await Promise.race([pending, new Promise((r) => setTimeout(() => r(null), 800))]);
          if (rec) return rec.stop();
          pending.then((late) => late && late.stop()); // se abrir tarde, fecha-a logo
          return null;
        };
        try {
          const text = await Speech.listen(lang, {
            onStart: () => {
              mic.textContent = '🔴 A ouvir... fala agora (toca para terminar)';
            },
            onInterim: (t) => {
              live.textContent = '… ' + t;
            },
          });
          lastBlob = (await stopRecording()) || lastBlob;
          live.textContent = '';
          grade(text);
        } catch (err) {
          await stopRecording();
          live.textContent = '';
          let code = err.message;
          // Se o browser recusou, confirmamos se foi a permissão do site, para dar o passo certo.
          if (code === 'not-allowed' && (await Speech.micPermission()) === 'granted') code = 'service-not-allowed';
          out.textContent = voiceErrorText(code);
          addTyping();
        } finally {
          listening = false;
          mic.classList.remove('listening');
          mic.textContent = tries ? '🎤 Falar outra vez' : '🎤 Falar';
          if (over) mic.disabled = true;
        }
      };
      listenRow.after(mic);
      body.append(live, out, wordsBox, compare, alt);
    } else {
      body.append(out, wordsBox, compare, alt);
      out.textContent = voiceErrorText('unsupported');
      addTyping();
    }

    // Aviso de privacidade curto; o pormenor abre-se a pedido.
    const privacy = el('details', 'privacy');
    privacy.append(
      el('summary', '', 'O áudio pode sair do aparelho. Saber mais'),
      el('p', '', 'Para reconhecer a fala, o navegador pode processar o áudio no dispositivo ou enviá-lo ao seu próprio serviço de reconhecimento. A tua gravação fica só neste aparelho e desaparece ao sair do exercício. A aplicação não controla este processamento. Se preferires não usar o microfone, podes responder por escrito.')
    );
    if (Speech.supportsVoice || Speech.canRecord) extras.appendChild(micTest(lang));
    if (Speech.supportsVoice || Speech.canRecord) extras.appendChild(privacy);
  }

  // Teste do microfone, passo a passo, para descobrir onde a voz se perde:
  // 1) o browser recebe som do microfone? 2) o reconhecimento de voz ouve e devolve texto?
  function micTest(lang) {
    const box = el('details', 'mic-test');
    box.appendChild(el('summary', '', 'O microfone não funciona? Fazer um teste'));
    const go = el('button', 'btn', '▶ Começar o teste');
    go.dataset.keep = '';
    const meter = el('div', 'mic-meter');
    const bar = el('span', '');
    meter.appendChild(bar);
    const log = el('ol', 'mic-log');
    const verdict = el('p', 'mic-verdict', '');
    box.append(el('p', 'muted small', 'Diz "Good morning" duas vezes: primeiro para medir o som, depois para o reconhecimento.'), go, meter, log, verdict);
    const line = (t) => log.appendChild(el('li', '', t));

    go.onclick = async () => {
      go.disabled = true;
      log.innerHTML = '';
      verdict.textContent = '';
      meter.style.display = 'block';
      line('Passo 1: fala agora (3 segundos)...');
      let max = 0;
      try {
        max = await Speech.measureMic(3000, (v) => (bar.style.width = Math.min(100, Math.round(v * 250)) + '%'));
      } catch (err) {
        line('O browser não deixou usar o microfone (' + (err.name || err.message) + ').');
        verdict.textContent = voiceErrorText(err.name || 'not-allowed');
        go.disabled = false;
        return;
      }
      bar.style.width = '0';
      const somOk = max > 0.04;
      line(somOk ? '✓ O browser recebe som do microfone.' : '✗ O browser não recebeu som (volume ' + Math.round(max * 100) + '%).');
      if (!Speech.supportsVoice) {
        verdict.textContent = 'Este browser não tem reconhecimento de voz. Usa o Chrome.';
        go.disabled = false;
        return;
      }
      line('Passo 2: fala outra vez...');
      const names = {
        start: 'reconhecimento ligado',
        audio: 'microfone aberto pelo reconhecimento',
        sound: 'som detetado',
        speech: 'fala detetada',
        end: 'reconhecimento terminou',
      };
      try {
        const text = await Speech.listen(lang, {
          onEvent: (name, detail) => {
            if (name === 'result') return;
            line(name === 'error' ? 'erro: ' + detail : '• ' + names[name]);
          },
        });
        line('✓ Texto reconhecido: "' + text + '"');
        verdict.textContent = 'Está tudo a funcionar. Podes usar o botão Falar.';
      } catch (err) {
        const c = err.message;
        if (somOk && (c === 'no-audio' || c === 'no-sound') && Speech.isAndroid)
          verdict.textContent =
            'O Chrome ouve o microfone, mas o serviço de voz do Android não. Abre Definições › Aplicações › Google › Permissões › Microfone › Permitir. Se a app Google estiver desativada, ativa-a e atualiza-a na Play Store.';
        else verdict.textContent = voiceErrorText(c);
      }
      go.disabled = false;
    };
    return box;
  }

  return { render, voiceErrorText };
})();
