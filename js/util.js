// Funções auxiliares partilhadas por todos os ficheiros.

// Cria um elemento HTML com classe e texto (o texto é sempre inserido como texto, nunca como HTML).
const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};

// Normaliza texto para comparar respostas: minúsculas, sem pontuação e espaços simples.
const norm = (s) =>
  String(s)
    .toLowerCase()
    .replace(/[.,!?¿¡'"’]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

// Baralha um array (sem alterar o original).
const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
