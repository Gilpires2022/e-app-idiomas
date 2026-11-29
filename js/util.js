// Funções auxiliares partilhadas por todos os ficheiros.

// Cria um elemento HTML com classe e texto (o texto é sempre inserido como texto, nunca como HTML).
const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};

// Depois de trocar de ecrã, põe o foco no título (h1) do novo ecrã, para teclado e leitores de ecrã
// não ficarem perdidos no topo da página.
// Também volta ao topo da página: o ecrã anterior podia estar a meio de um deslize.
function focusTitle(root) {
  window.scrollTo(0, 0);
  const h = root && root.querySelector('h1');
  if (!h) return;
  if (!h.hasAttribute('tabindex')) h.tabIndex = -1;
  h.focus({ preventScroll: true });
}

// Texto com um troço noutra língua, para o leitor de ecrã ler cada parte com a voz certa.
// Ex.: withLang('Resposta: ', 'Good morning', 'en') -> "Resposta: " em português e "Good morning" em inglês.
function withLang(prefix, text, lang) {
  const frag = document.createDocumentFragment();
  if (prefix) frag.appendChild(document.createTextNode(prefix));
  const span = document.createElement('span');
  span.textContent = text;
  if (lang) span.lang = lang;
  frag.appendChild(span);
  return frag;
}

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
