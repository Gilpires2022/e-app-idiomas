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

  function speak(text, lang, { onStart, onEnd } = {}) {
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
    u.rate = rate;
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

  // Ouve o aluno e devolve o texto reconhecido (Promise).
  function listen(lang) {
    return new Promise((resolve, reject) => {
      if (!Rec) return reject(new Error('reconhecimento de voz indisponível neste browser'));
      const r = new Rec();
      r.lang = LANG[lang] || 'en-GB';
      r.interimResults = false;
      r.maxAlternatives = 1;
      let settled = false;
      // Tempo limite: se o browser não responder (ex.: sem permissão silenciosa), a app não fica presa.
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        try {
          r.abort();
        } catch {
          // ignorar: o reconhecimento pode já ter terminado
        }
        reject(new Error('no-speech'));
      }, 12000);
      r.onresult = (e) => {
        settled = true;
        clearTimeout(timer);
        resolve(e.results[0][0].transcript);
      };
      r.onerror = (e) => {
        settled = true;
        clearTimeout(timer);
        reject(new Error(e.error));
      };
      r.onend = () => {
        clearTimeout(timer);
        if (!settled) reject(new Error('não ouvi nada'));
      };
      r.start();
    });
  }

  const canRecord = !!(window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

  // Grava a voz do aluno para ele ouvir e comparar com o modelo.
  // Devolve um objeto com stop(), que resolve para um Blob com a gravação.
  async function startRecording() {
    if (!canRecord) throw new Error('gravação não suportada neste browser');
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const recorder = new MediaRecorder(stream);
    const chunks = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size) chunks.push(e.data);
    };
    recorder.start();
    return {
      stop: () =>
        new Promise((resolve) => {
          recorder.onstop = () => {
            stream.getTracks().forEach((t) => t.stop());
            resolve(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }));
          };
          recorder.stop();
        }),
    };
  }

  return {
    speak,
    stop,
    setRate,
    listen,
    startRecording,
    supportsVoice: !!Rec,
    supportsTTS: !!synth,
    canRecord,
  };
})();
