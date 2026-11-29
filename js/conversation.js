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
        <div class="hint"></div>
        <div class="controls">
          <select class="speed" aria-label="Velocidade da voz">
            <option value="0.7">Lento</option>
            <option value="0.9" selected>Normal</option>
            <option value="1.1">Rápido</option>
          </select>
          <button class="btn primary mic" type="button">🎤 Falar</button>
        </div>
        <form class="typing">
          <input type="text" placeholder="Ou escreve aqui..." autocomplete="off" aria-label="A tua resposta">
          <button class="btn primary" type="submit">Enviar</button>
        </form>
      </div>`;

    const q = (sel) => container.querySelector(sel);
    const chat = q('.chat');
    const hint = q('.hint');
    const mic = q('.mic');
    const form = q('.typing');
    const input = form.querySelector('input');
    const speed = q('.speed');

    Avatar.mount(q('.avatar-slot'), partner);
    Speech.setRate(parseFloat(speed.value));
    speed.onchange = () => Speech.setRate(parseFloat(speed.value));

    if (!Speech.supportsVoice) {
      mic.disabled = true;
      mic.title = 'Reconhecimento de voz não disponível neste browser';
    }

    let step = 0;
    let correct = 0;
    let busy = false;
    let finished = false;

    function bubble(text, who) {
      chat.appendChild(el('div', 'bubble ' + who, text));
      chat.scrollTop = chat.scrollHeight;
    }

    function partnerSay(text, after) {
      busy = true;
      bubble(text, 'partner');
      Speech.speak(text, lang, {
        onStart: () => Avatar.setSpeaking(true),
        onEnd: () => {
          Avatar.setSpeaking(false);
          busy = false;
          if (after) after();
        },
      });
    }

    function handleUser(raw) {
      const text = (raw || '').trim();
      if (!text || busy || finished) return;
      bubble(text, 'me');
      hint.textContent = '';

      const current = scenario.steps[step];
      const ok = current.hints.some((h) => matchesHint(text, h));

      if (ok) {
        // Só conta como acerto à primeira tentativa do passo.
        if (!current.retried) correct++;
        step++;
        if (step < scenario.steps.length) {
          partnerSay(scenario.steps[step].say);
        } else {
          finished = true;
          partnerSay(scenario.closing, () => onDone({ correct, total: scenario.steps.length }));
        }
      } else {
        current.retried = true;
        hint.textContent = `Tenta algo como: "${current.example}"`;
        partnerSay(current.retry);
      }
    }

    form.onsubmit = (e) => {
      e.preventDefault();
      handleUser(input.value);
      input.value = '';
    };

    mic.onclick = async () => {
      if (busy || finished) return;
      mic.disabled = true;
      mic.textContent = '🎤 A ouvir...';
      try {
        handleUser(await Speech.listen(lang));
      } catch (err) {
        hint.textContent = 'Não consegui ouvir (' + err.message + '). Escreve a resposta.';
      } finally {
        mic.disabled = false;
        mic.textContent = '🎤 Falar';
      }
    };

    partnerSay(scenario.steps[0].say);
  }

  return { start };
})();
