// Voz: síntese (o avatar fala) e reconhecimento (o aluno fala).
// Usa as APIs integradas do browser, por isso são gratuitas.
// O reconhecimento de voz funciona melhor no Chrome e no Edge, e exige HTTPS (ou localhost).
const Speech = (() => {
  const synth = window.speechSynthesis || null;
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  const LANG = { en: 'en-GB', es: 'es-ES', fr: 'fr-FR' };
  const voices = {};
  let rate = 0.9; // 0.7 = lento, 0.9 = normal, 1.1 = rápido

  // As vozes podem demorar a carregar, por isso só guardamos quando encontramos uma.
  function voiceFor(lang) {
    if (!synth) return null;
    if (!voices[lang]) {
      const found = synth
        .getVoices()
        .find((v) => v.lang.replace('_', '-').toLowerCase().startsWith(LANG[lang].toLowerCase()));
      if (found) voices[lang] = found;
    }
    return voices[lang] || null;
  }

  function speak(text, lang, { onStart, onEnd, rate: customRate } = {}) {
    if (!synth) {
      if (onEnd) onEnd();
      return;
    }
    synth.cancel();
    let ended = false;
    const end = () => {
      if (ended) return;
      ended = true;
      if (onEnd) onEnd();
    };
    const u = new SpeechSynthesisUtterance(text);
    u.lang = LANG[lang] || 'en-GB';
    u.rate = customRate || rate;
    const voice = voiceFor(lang);
    if (voice) u.voice = voice;
    u.onstart = () => onStart && onStart();
    u.onend = end;
    u.onerror = end;
    synth.speak(u);
  }

  function stop() {
    if (synth) synth.cancel();
  }

  function setRate(value) {
    rate = value;
  }

  const ua = navigator.userAgent || '';
  const isIOS = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isMobile = isIOS || isAndroid || !!(navigator.userAgentData && navigator.userAgentData.mobile);
  // App instalada no ecrã principal (no iPhone, aí o reconhecimento de voz não funciona).
  const isStandalone =
    (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;

  // Estado da permissão do microfone: 'granted', 'denied', 'prompt' ou 'unknown' (browser não diz).
  async function micPermission() {
    try {
      const p = await navigator.permissions.query({ name: 'microphone' });
      return p.state;
    } catch {
      return 'unknown';
    }
  }

  let active = null; // reconhecimento em curso, para o poder terminar com stopListening()

  // Ouve o aluno e devolve o texto reconhecido (Promise).
  // Opções: onStart() quando o microfone abre; onInterim(texto) enquanto o aluno fala.
  // Notas de compatibilidade:
  // - Pára a voz do modelo antes de ouvir (no Android, os dois ao mesmo tempo falham).
  // - Usa resultados parciais: no Android o reconhecimento termina por vezes sem resultado "final",
  //   e assim aproveitamos o que já foi ouvido em vez de dizer "não ouvi nada".
  // - Termina sozinho após uma pausa; stopListening() termina mais cedo e entrega o que ouviu.
  function listen(lang, { onStart, onInterim, onEvent } = {}) {
    return new Promise((resolve, reject) => {
      if (!Rec) return reject(new Error('unsupported'));
      if (window.isSecureContext === false) return reject(new Error('insecure'));
      stop();
      if (active) {
        try {
          active.abort();
        } catch {
          // ignorar
        }
      }
      const r = new Rec();
      r.lang = LANG[lang] || 'en-GB';
      r.interimResults = true;
      r.continuous = false;
      r.maxAlternatives = 1;
      let finalText = '';
      let interimText = '';
      let lastError = '';
      let settled = false;
      // O que o browser chegou a receber: ajuda a explicar porque não houve texto.
      const got = { audio: false, sound: false, speech: false };
      const ev = (name, detail) => onEvent && onEvent(name, detail);
      // Sem texto: o erro do browser, ou o ponto onde o som deixou de chegar.
      const noTextError = () =>
        new Error(lastError && lastError !== 'no-speech' ? lastError : got.speech || got.sound ? 'no-match' : got.audio ? 'no-sound' : 'no-audio');
      const finish = (err, text) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (active === r) active = null;
        if (err) reject(err);
        else resolve(text);
      };
      const heard = () => (finalText || interimText).trim();
      // Tempo limite: se o browser não responder, a app não fica presa.
      const timer = setTimeout(() => {
        try {
          r.stop();
        } catch {
          // ignorar
        }
        setTimeout(() => (heard() ? finish(null, heard()) : finish(noTextError())), 1500);
      }, 10000);
      r.onstart = () => {
        ev('start');
        if (onStart) onStart();
      };
      r.onaudiostart = () => {
        got.audio = true;
        ev('audio');
      };
      r.onsoundstart = () => {
        got.sound = true;
        ev('sound');
      };
      r.onspeechstart = () => {
        got.speech = true;
        ev('speech');
      };
      r.onresult = (e) => {
        let fin = '';
        let tmp = '';
        for (let i = 0; i < e.results.length; i++) {
          const t = e.results[i][0].transcript;
          if (e.results[i].isFinal) fin = isAndroid ? t : (fin + ' ' + t);
          else tmp = isAndroid ? t : (tmp + ' ' + t);
        }
        // No Android cada resultado traz a frase toda até ali; noutros browsers, partes seguidas.
        finalText = fin.trim();
        interimText = tmp.trim();
        if (onInterim) onInterim((finalText + ' ' + interimText).trim());
        ev('result', (finalText + ' ' + interimText).trim());
      };
      r.onerror = (e) => {
        lastError = e.error || 'erro';
        ev('error', lastError);
      };
      r.onend = () => {
        ev('end');
        const t = heard();
        if (t) finish(null, t);
        else finish(noTextError());
      };
      active = r;
      try {
        r.start();
      } catch (err) {
        finish(new Error(err && err.name === 'InvalidStateError' ? 'busy' : 'start-failed'));
      }
    });
  }

  // Mede o volume do microfone durante "ms" milissegundos (teste do microfone).
  // onLevel(0..1) é chamado várias vezes; resolve para o volume máximo.
  async function measureMic(ms, onLevel) {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const AC = window.AudioContext || window.webkitAudioContext;
    const ctx = new AC();
    const src = ctx.createMediaStreamSource(stream);
    const an = ctx.createAnalyser();
    an.fftSize = 512;
    src.connect(an);
    const data = new Uint8Array(an.fftSize);
    let max = 0;
    await new Promise((resolve) => {
      const t0 = Date.now();
      const tick = () => {
        an.getByteTimeDomainData(data);
        let peak = 0;
        for (const v of data) peak = Math.max(peak, Math.abs(v - 128) / 128);
        max = Math.max(max, peak);
        if (onLevel) onLevel(peak);
        if (Date.now() - t0 < ms) setTimeout(tick, 60);
        else resolve();
      };
      tick();
    });
    stream.getTracks().forEach((t) => t.stop());
    ctx.close();
    return max;
  }

  // Termina a escuta já e entrega o que foi ouvido até agora.
  function stopListening() {
    if (!active) return;
    try {
      active.stop();
    } catch {
      // ignorar
    }
  }

  const canRecord = !!(window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  // Gravar e reconhecer ao mesmo tempo: no computador funciona; no telemóvel os dois disputam o microfone
  // e o reconhecimento deixa de ouvir. Por isso, no telemóvel a gravação é um passo separado.
  const canRecordWhileListening = canRecord && !isMobile;

  // Grava a voz do aluno para ele ouvir e comparar com o modelo.
  // Devolve um objeto com stop(), que resolve para um Blob com a gravação.
  async function startRecording() {
    if (!canRecord) throw new Error('gravação não suportada neste browser');
    stop();
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const recorder = new MediaRecorder(stream);
    const chunks = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size) chunks.push(e.data);
    };
    recorder.start();
    let stopped = null;
    return {
      stop: () => {
        if (stopped) return stopped;
        stopped = new Promise((resolve) => {
          recorder.onstop = () => {
            stream.getTracks().forEach((t) => t.stop());
            resolve(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }));
          };
          try {
            recorder.stop();
          } catch {
            stream.getTracks().forEach((t) => t.stop());
            resolve(new Blob(chunks, { type: 'audio/webm' }));
          }
        });
        return stopped;
      },
    };
  }

  return {
    speak,
    stop,
    setRate,
    listen,
    stopListening,
    micPermission,
    measureMic,
    startRecording,
    supportsVoice: !!Rec,
    supportsTTS: !!synth,
    canRecord,
    canRecordWhileListening,
    isIOS,
    isAndroid,
    isStandalone,
  };
})();
