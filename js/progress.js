// Progresso do utilizador: XP, sequência diária e lições concluídas.
// Guardado no localStorage do browser (por dispositivo). Mais tarde pode passar para uma base de dados por perfil.
const Progress = (() => {
  const KEY = 'e-app-idiomas:progress';
  const defaults = { xp: 0, streak: 0, lastDay: null, completed: {} };

  function load() {
    try {
      return { ...defaults, ...JSON.parse(localStorage.getItem(KEY)) };
    } catch {
      return { ...defaults };
    }
  }

  let data = load();

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
      // O browser pode bloquear o armazenamento (modo privado); a app continua a funcionar.
    }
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

  function isDone(id) {
    return id in data.completed;
  }

  function render() {
    document.getElementById('xp').textContent = `⭐ ${data.xp} XP`;
    document.getElementById('streak').textContent = `🔥 ${data.streak}`;
  }

  return {
    addXp,
    completeLesson,
    isDone,
    render,
    touchStreak,
    get data() {
      return data;
    },
  };
})();
