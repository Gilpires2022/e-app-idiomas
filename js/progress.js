// Progresso do utilizador, separado por perfil (ex.: um perfil por membro da família).
// Cada perfil tem XP, sequência diária, lições, evidências, autoavaliação, diagnóstico e idioma.
// Tudo fica no localStorage do browser deste dispositivo. Não há conta nem sincronização.
//
// Chaves usadas:
//   e-app-idiomas:progress          -> versão anterior (single). Fica intacta como cópia de segurança.
//   e-app-idiomas:profiles          -> lista de perfis e perfil ativo
//   e-app-idiomas:profile:<id>      -> dados de cada perfil
const Progress = (() => {
  const LEGACY_KEY = 'e-app-idiomas:progress';
  const PROFILES_KEY = 'e-app-idiomas:profiles';
  const profileKey = (id) => 'e-app-idiomas:profile:' + id;
  const LOG_LIMIT = 300; // quantas respostas guardar por perfil, para mostrar a evolução
  const NAME_LIMIT = 30;

  const fresh = () => ({
    lang: 'en', // idioma escolhido neste perfil
    xp: 0,
    streak: 0,
    lastDay: null,
    completed: {},
    evidence: {}, // { idioma: { área: { correct, total } } }
    evidenceLog: [], // [{ lang, competency, ok, at }]
    selfAssessment: {}, // { idioma: { ids: [...], updatedAt } }
    placement: {}, // { idioma: { date, level, confidence, total, skipped } }
    diagnosticPos: {}, // { idioma: { index, length, skipped, at } }: onde o diagnóstico foi pausado
  });

  function readJson(key) {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch {
      return null;
    }
  }

  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // O browser pode bloquear o armazenamento (modo privado); a app continua a funcionar.
    }
  }

  // Migração: se ainda não há perfis, o progresso antigo passa a ser o perfil "Eu".
  // O progresso antigo não é apagado; fica na chave antiga como cópia de segurança.
  let index = readJson(PROFILES_KEY);
  if (!index || !Array.isArray(index.list) || index.list.length === 0) {
    const legacy = readJson(LEGACY_KEY) || {};
    const id = 'p1';
    index = { active: id, list: [{ id, name: 'Eu', createdAt: Date.now(), named: false }] };
    writeJson(profileKey(id), { ...fresh(), ...legacy });
    writeJson(PROFILES_KEY, index);
  }
  if (!index.list.some((p) => p.id === index.active)) index.active = index.list[0].id;
  // Perfis antigos não têm o campo "named": o perfil "Eu" ainda não tem nome escolhido; os outros têm.
  index.list.forEach((p) => {
    if (p.named === undefined) p.named = p.name !== 'Eu';
  });

  function loadActive() {
    return { ...fresh(), ...(readJson(profileKey(index.active)) || {}) };
  }

  let data = loadActive();

  function save() {
    writeJson(profileKey(index.active), data);
  }

  const isoDay = (date) => date.toISOString().slice(0, 10);

  // Atualiza a sequência de dias: +1 se estudaste ontem, recomeça em 1 se falhaste um dia.
  function touchStreak() {
    const today = isoDay(new Date());
    if (data.lastDay === today) return;
    const yesterday = isoDay(new Date(Date.now() - 86400000));
    data.streak = data.lastDay === yesterday ? data.streak + 1 : 1;
    data.lastDay = today;
    save();
  }

  function addXp(points) {
    data.xp += points;
    touchStreak();
    save();
    render();
  }

  function completeLesson(id, ratio) {
    data.completed[id] = ratio;
    save();
  }

  // Uma lição conta como feita quando, na melhor vez, acertou pelo menos metade.
  // Abaixo disso foi tentada e fica "a rever": não sobe no contador nem faz avançar o percurso.
  const DONE_RATIO = 0.5;
  function isAttempted(id) {
    return id in data.completed;
  }
  function isDone(id) {
    return isAttempted(id) && data.completed[id] >= DONE_RATIO;
  }
  function needsReview(id) {
    return isAttempted(id) && !isDone(id);
  }

  // Regista uma resposta numa área. Chamado pelas lições e pelo diagnóstico.
  // ok = null significa "resposta guardada sem verificação": não conta nem como certa nem como errada.
  function recordEvidence(lang, competency, ok, extra = {}) {
    if (ok === null || !lang || !competency) return;
    const byArea = (data.evidence[lang] = data.evidence[lang] || {});
    const area = (byArea[competency] = byArea[competency] || { correct: 0, total: 0 });
    area.total++;
    if (ok) area.correct++;
    const entry = { lang, competency, ok: !!ok, at: Date.now() };
    if (typeof extra.ms === 'number') entry.ms = Math.round(extra.ms); // tempo de resposta: informativo, não pontua
    if (typeof extra.attempts === 'number') entry.attempts = extra.attempts; // registos antigos não têm este campo
    data.evidenceLog.push(entry);
    if (data.evidenceLog.length > LOG_LIMIT) {
      data.evidenceLog.splice(0, data.evidenceLog.length - LOG_LIMIT);
    }
    save();
  }

  function evidenceFor(lang) {
    return data.evidence[lang] || {};
  }

  function evidenceLogFor(lang, competency) {
    return data.evidenceLog.filter((e) => e.lang === lang && e.competency === competency);
  }

  function saveSelfAssessment(lang, ids) {
    data.selfAssessment[lang] = { ids: [...ids], updatedAt: Date.now() };
    save();
  }

  function selfAssessmentFor(lang) {
    return data.selfAssessment[lang] || null;
  }

  function savePlacement(lang, result) {
    data.placement[lang] = result;
    save();
  }

  function placementFor(lang) {
    return data.placement[lang] || null;
  }

  // Posição do diagnóstico em curso, para retomar depois de uma pausa.
  function saveDiagnosticPos(lang, pos) {
    if (!data.diagnosticPos) data.diagnosticPos = {};
    data.diagnosticPos[lang] = { ...pos, at: Date.now() };
    save();
  }

  function diagnosticPosFor(lang) {
    return (data.diagnosticPos && data.diagnosticPos[lang]) || null;
  }

  function clearDiagnosticPos(lang) {
    if (data.diagnosticPos && data.diagnosticPos[lang]) {
      delete data.diagnosticPos[lang];
      save();
    }
  }

  // ----- Perfis -----

  // Indica se o perfil ativo ainda precisa de um nome escolhido pela pessoa.
  function needsName() {
    const p = index.list.find((x) => x.id === index.active);
    return !!p && !p.named;
  }

  // Dá um nome ao perfil ativo (usado no primeiro arranque). Devolve false se o nome estiver vazio.
  function renameActive(name) {
    const clean = String(name || '').trim().slice(0, NAME_LIMIT);
    if (!clean) return false;
    const p = index.list.find((x) => x.id === index.active);
    if (!p) return false;
    p.name = clean;
    p.named = true;
    writeJson(PROFILES_KEY, index);
    render();
    return true;
  }

  function profiles() {
    return index.list.map((p) => ({ ...p, active: p.id === index.active }));
  }

  function activeProfile() {
    return { ...index.list.find((p) => p.id === index.active) };
  }

  // Cria um perfil novo e passa a usá-lo. Devolve null se o nome estiver vazio.
  function createProfile(name) {
    const clean = String(name || '').trim().slice(0, NAME_LIMIT);
    if (!clean) return null;
    const id = 'p' + Date.now().toString(36);
    index.list.push({ id, name: clean, createdAt: Date.now(), named: true });
    index.active = id;
    data = fresh();
    save();
    writeJson(PROFILES_KEY, index);
    render();
    return id;
  }

  function switchProfile(id) {
    if (!index.list.some((p) => p.id === id)) return false;
    index.active = id;
    writeJson(PROFILES_KEY, index);
    data = loadActive();
    render();
    return true;
  }

  // Apaga o progresso do perfil ativo, mas mantém o nome e o idioma escolhido.
  function resetActive() {
    const keepLang = data.lang;
    data = { ...fresh(), lang: keepLang };
    save();
    render();
  }

  function setLang(code) {
    data.lang = code;
    save();
  }

  function render() {
    const xp = document.getElementById('xp');
    const streak = document.getElementById('streak');
    // Os emojis são decorativos; o leitor de ecrã lê o texto ("3 dias seguidos", "40 pontos de experiência").
    if (xp) xp.innerHTML = `<span aria-hidden="true">⭐</span> ${data.xp}<span aria-hidden="true"> XP</span><span class="sr-only"> pontos de experiência</span>`;
    if (streak) streak.innerHTML = `<span aria-hidden="true">🔥</span> ${data.streak}<span class="sr-only"> ${data.streak === 1 ? 'dia seguido' : 'dias seguidos'}</span>`;
  }

  return {
    addXp,
    completeLesson,
    isDone,
    isAttempted,
    needsReview,
    render,
    touchStreak,
    recordEvidence,
    evidenceFor,
    evidenceLogFor,
    saveSelfAssessment,
    selfAssessmentFor,
    savePlacement,
    placementFor,
    saveDiagnosticPos,
    diagnosticPosFor,
    clearDiagnosticPos,
    profiles,
    activeProfile,
    createProfile,
    needsName,
    renameActive,
    switchProfile,
    resetActive,
    setLang,
    get lang() {
      return typeof COURSES !== 'undefined' && COURSES[data.lang] ? data.lang : 'en';
    },
    get data() {
      return data;
    },
  };
})();
