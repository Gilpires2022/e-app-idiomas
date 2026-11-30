// Conversa com o avatar. O avatar fala uma fala de cada vez e espera pela resposta do aluno.
// A resposta é aceite por microfone ou por escrito, e verifica-se se contém uma das palavras-chave do passo.
const Conversation = (() => {
  // Compara palavras inteiras: "no" não conta dentro de "know".
  function matchesHint(text, hint) {
    return (' ' + norm(text) + ' ').includes(' ' + norm(hint) + ' ');
  }

  function start(scenario, lang, container, partner, onDone) {
    container.innerHTML = `
      <div class="conv">
        <div class="avatar-slot"></div>
        <div class="chat" role="log" aria-live="polite" aria-label="Conversa"></div>
        <div class="hint" aria-live="polite"></div>
        <p class="conv-status" role="status" aria-live="polite"></p>
        <div class="controls">
          <select class="speed" aria-label="Velocidade da voz">
            <option value="0.7">Lento</option>
            <option value="0.9" selected>Normal</option>
            <option value="1.1">Rápido</option>
          </select>
          <button class="btn primary mic" type="button">🎤 Falar</button>
        </div>
        <form class="typing">
          <input type="text" placeholder="Ou escreve aqui..." autocomplete="off" aria-label="A tua resposta" lang="${lang}">
          <button class="btn" type="submit">Enviar</button>
        </form>
      </div>`;

    const q = (sel) => container.querySelector(sel);
    const chat = q('.chat');
    const hint = q('.hint');
    const mic = q('.mic');
    const form = q('.typing');
    const input = form.querySelector('input');
    const speed = q('.speed');
    const status = q('.conv-status');
    const send = form.querySelector('button[type="submit"]');
    const who = (partner && partner.name) || 'O avatar';

    Avatar.mount(q('.avatar-slot'), partner);
    Speech.setRate(parseFloat(speed.value));
    speed.onchange = () => Speech.setRate(parseFloat(speed.value));

    if (!Speech.supportsVoice) {
      send.classList.add('primary'); // sem microfone, escrever é o caminho principal
      mic.disabled = true;
      mic.title = 'Reconhecimento de voz não disponível neste browser';
    }

    let step = 0;
    const total = scenario.steps.length;
    let correct = 0;
    const missed = []; // frases-exemplo dos passos que não saíram à primeira (para treinar no fim)
    let busy = false;
    let finished = false;
    // Passos em que o aluno já precisou de outra tentativa. Fica nesta conversa, não no guião partilhado,
    // para que repetir a conversa volte a contar os acertos à primeira.
    const retried = new Set();

    function bubble(text, kind) {
      const b = el('div', 'bubble ' + kind);
      const t = el('span', 'bubble-text', text);
      t.lang = lang;
      b.appendChild(t);
      // Cada fala da personagem pode ouvir-se outra vez (não enquanto ela está a falar).
      if (kind === 'partner') {
        const again = el('button', 'bubble-play', '🔊');
        again.type = 'button';
        again.setAttribute('aria-label', `Ouvir outra vez: ${text}`);
        again.onclick = () => {
          if (busy) return;
          Speech.speak(text, lang, {
            onStart: () => Avatar.setSpeaking(true),
            onEnd: () => Avatar.setSpeaking(false),
          });
        };
        b.appendChild(again);
      }
      chat.appendChild(b);
      b.scrollIntoView({ block: 'nearest' });
    }

    // Enquanto o avatar fala, não se envia nada (o campo continua a aceitar texto, e nada se perde).
    function setBusy(on) {
      busy = on;
      send.disabled = on || finished;
      if (Speech.supportsVoice) mic.disabled = on || finished;
      const turn = `Resposta ${Math.min(step + 1, total)} de ${total}.`;
      status.textContent = on ? `${who} está a falar…` : finished ? '' : `${turn} É a tua vez.`;
    }

    function partnerSay(text, after) {
      setBusy(true);
      bubble(text, 'partner');
      Speech.speak(text, lang, {
        onStart: () => Avatar.setSpeaking(true),
        onEnd: () => {
          Avatar.setSpeaking(false);
          setBusy(false);
          if (after) after();
        },
      });
    }

    // Reação do avatar à resposta (sorriso ou dúvida), e só depois a fala seguinte.
    // Com "movimento reduzido", a fala segue logo.
    function reactThen(kind, next) {
      setBusy(true);
      Avatar.react(kind);
      const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
      setTimeout(next, reduced ? 0 : 700);
    }

    // Devolve true quando a resposta foi aceite para análise (o campo só se limpa nesse caso).
    function handleUser(raw) {
      const text = (raw || '').trim();
      if (!text || busy || finished) return false;
      bubble(text, 'me');
      hint.textContent = '';

      const current = scenario.steps[step];
      const ok = current.hints.some((h) => matchesHint(text, h));

      if (ok) {
        // Só conta como acerto à primeira tentativa do passo.
        if (!retried.has(step)) correct++;
        step++;
        if (step < scenario.steps.length) {
          reactThen('happy', () => partnerSay(scenario.steps[step].say));
        } else {
          finished = true;
          reactThen('happy', () => partnerSay(scenario.closing, () => onDone({ correct, total: scenario.steps.length, missed })));
        }
      } else {
        if (!retried.has(step)) missed.push(current.example);
        retried.add(step);
        hint.textContent = '';
        hint.appendChild(withLang('Tenta algo como: ', `"${current.example}"`, lang));
        reactThen('doubt', () => partnerSay(current.retry));
      }
      return true;
    }

    form.onsubmit = (e) => {
      e.preventDefault();
      if (handleUser(input.value)) input.value = '';
    };

    mic.onclick = async () => {
      if (busy || finished) return;
      mic.disabled = true;
      mic.textContent = '🎤 A ouvir...';
      Avatar.setListening(true);
      try {
        handleUser(await Speech.listen(lang));
      } catch (err) {
        // A mesma explicação amigável dos exercícios, sem códigos técnicos.
        hint.textContent = Exercises.voiceErrorText(err.message);
      } finally {
        Avatar.setListening(false);
        mic.disabled = busy || finished;
        mic.textContent = '🎤 Falar';
      }
    };

    partnerSay(scenario.steps[0].say);
  }

  return { start };
})();
