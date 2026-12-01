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
  function listen(lang, { onStart, onInterim } = {}) {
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
        setTimeout(() => (heard() ? finish(null, heard()) : finish(new Error(lastError || 'no-speech'))), 1500);
      }, 15000);
      r.onstart = () => onStart && onStart();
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
      };
      r.onerror = (e) => {
        lastError = e.error || 'erro';
      };
      r.onend = () => {
        const t = heard();
        if (t) finish(null, t);
        else finish(new Error(lastError || 'no-speech'));
      };
      active = r;
      try {
        r.start();
      } catch (err) {
        finish(new Error(err && err.name === 'InvalidStateError' ? 'busy' : 'start-failed'));
      }
    });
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
