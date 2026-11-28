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
      r.onresult = (e) => {
        settled = true;
        resolve(e.results[0][0].transcript);
      };
      r.onerror = (e) => {
        settled = true;
        reject(new Error(e.error));
      };
      r.onend = () => {
        if (!settled) reject(new Error('não ouvi nada'));
      };
      r.start();
    });
  }

  return {
    speak,
    stop,
    setRate,
    listen,
    supportsVoice: !!Rec,
    supportsTTS: !!synth,
  };
})();
