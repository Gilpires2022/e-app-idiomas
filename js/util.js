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
// Os teclados dos telemóveis às vezes metem caracteres invisíveis, espaços especiais, hífenes
// tipográficos (‐ ‑ – —) ou aspas curvas. Tudo isso é tratado como o caractere simples equivalente.
// O hífen conta como espaço, para "twenty-five" e "twenty five" serem a mesma resposta.
const INVISIBLE = /[\u00AD\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g;
const DASHES = /[\p{Pd}\u2212]/gu;
const NOT_WORD = /[^\p{L}\p{N}\p{M}\s]/gu;
const norm = (s) =>
  String(s)
    .normalize('NFKC')
    .replace(INVISIBLE, '')
    .toLowerCase()
    .replace(DASHES, ' ')
    .replace(NOT_WORD, '')
    .replace(/\s+/g, ' ')
    .trim();

// Chave para comparar respostas escritas: além de norm(), aceita as formas curtas do inglês
// ("I'm" = "I am", "don't" = "do not") e a elisão do francês ("j'ai" = "j ai").
const EN_CONTRACTIONS = {
  im: 'i am', ive: 'i have', id: 'i would', youre: 'you are', youve: 'you have', youll: 'you will', hes: 'he is',
  shes: 'she is', theyre: 'they are', theyve: 'they have', theyll: 'they will', weve: 'we have', itll: 'it will',
  dont: 'do not', doesnt: 'does not', didnt: 'did not', isnt: 'is not', arent: 'are not', wasnt: 'was not',
  werent: 'were not', havent: 'have not', hasnt: 'has not', hadnt: 'had not', cant: 'can not', cannot: 'can not',
  wont: 'will not', wouldnt: 'would not', couldnt: 'could not', shouldnt: 'should not', mustnt: 'must not',
  wouldve: 'would have', couldve: 'could have', shouldve: 'should have', mightve: 'might have', mustve: 'must have',
  wheres: 'where is', whats: 'what is', whos: 'who is', hows: 'how is', thats: 'that is', theres: 'there is',
};
function answerKey(s, lang) {
  let t = norm(s);
  if (lang === 'en') {
    // "I'd" é "I had" antes de um particípio ("I'd studied") e "I would" no resto ("I'd travel").
    const w = t.split(' ');
    t = w
      .map((x, k) => (x === 'id' && w[k + 1] && (/ed$/.test(w[k + 1]) || Object.values(EN_IRREGULAR).some((f) => f[1] === w[k + 1])) ? 'i had' : EN_CONTRACTIONS[x] || x))
      .join(' ');
  }
  if (lang === 'fr') t = t.replace(/(^| )(j|l|d|m|t|s|n|c|qu) (?=\p{L})/gu, '$1$2');
  return t;
}
// A mesma chave sem acentos, para reconhecer uma resposta certa escrita sem acentos.
const withoutAccents = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC');

// Resultado de uma resposta escrita: 'ok' (igual a uma prevista), 'accents' (só faltam ou sobram acentos),
// ou null. "patterns" são expressões regulares sobre a chave, para perguntas abertas com muitas respostas certas.
function checkWritten(text, ex, lang) {
  const key = answerKey(text, lang);
  if (!key) return null;
  const keys = [ex.answer, ...(ex.accept || [])].map((a) => answerKey(a, lang));
  const patterns = (ex.patterns || []).map((p) => (p instanceof RegExp ? p : new RegExp(p, 'u')));
  if (keys.includes(key) || patterns.some((p) => p.test(key))) return 'ok';
  const bare = withoutAccents(key);
  if (keys.some((k) => withoutAccents(k) === bare) || patterns.some((p) => p.test(bare))) return 'accents';
  return null;
}

// ---- Diagnóstico de escrita (sem rede) ----
// Compara a frase do aluno com a resposta prevista mais próxima, palavra a palavra, e descreve as
// diferenças com uma explicação quando reconhece um erro de estrutura frequente (por exemplo "had win" em vez
// de "won"). Só diagnostica quando a frase está perto de uma resposta prevista; longe disso devolve null,
// porque não sabemos se a formulação está errada.

// Inglês: passado e particípio de verbos irregulares frequentes (base: [passado, particípio]).
const EN_IRREGULAR = {
  win: ['won', 'won'], go: ['went', 'gone'], see: ['saw', 'seen'], eat: ['ate', 'eaten'], have: ['had', 'had'],
  do: ['did', 'done'], make: ['made', 'made'], take: ['took', 'taken'], come: ['came', 'come'], get: ['got', 'got'],
  give: ['gave', 'given'], buy: ['bought', 'bought'], think: ['thought', 'thought'], write: ['wrote', 'written'],
  read: ['read', 'read'], speak: ['spoke', 'spoken'], drink: ['drank', 'drunk'], run: ['ran', 'run'], meet: ['met', 'met'],
  leave: ['left', 'left'], find: ['found', 'found'], know: ['knew', 'known'], say: ['said', 'said'], tell: ['told', 'told'],
  begin: ['began', 'begun'], swim: ['swam', 'swum'], sing: ['sang', 'sung'], sleep: ['slept', 'slept'], feel: ['felt', 'felt'],
  keep: ['kept', 'kept'], lose: ['lost', 'lost'], pay: ['paid', 'paid'], send: ['sent', 'sent'], spend: ['spent', 'spent'],
  teach: ['taught', 'taught'], bring: ['brought', 'brought'], catch: ['caught', 'caught'], fly: ['flew', 'flown'],
  drive: ['drove', 'driven'], ride: ['rode', 'ridden'], break: ['broke', 'broken'], choose: ['chose', 'chosen'],
  forget: ['forgot', 'forgotten'], become: ['became', 'become'], sit: ['sat', 'sat'], stand: ['stood', 'stood'],
  understand: ['understood', 'understood'], wear: ['wore', 'worn'], be: ['was', 'been'], hear: ['heard', 'heard'],
  build: ['built', 'built'], sell: ['sold', 'sold'], fall: ['fell', 'fallen'], grow: ['grew', 'grown'], throw: ['threw', 'thrown'],
};
const EN_AUX_PERFECT = ['had', 'has', 'have'];
const EN_BE = ['am', 'is', 'are', 'was', 'were'];

// Forma base de um passado ou particípio (irregular ou regular em -ed), ou null.
function enBaseOf(word) {
  for (const [base, forms] of Object.entries(EN_IRREGULAR)) if (forms.includes(word)) return base;
  if (/ied$/.test(word)) return word.slice(0, -3) + 'y';
  if (/ed$/.test(word)) return word.slice(0, -2);
  return null;
}
function enPast(base) {
  return EN_IRREGULAR[base] ? EN_IRREGULAR[base][0] : null;
}
function enIsPastOf(past, base) {
  if (EN_IRREGULAR[base]) return EN_IRREGULAR[base][0] === past;
  return past === base + 'ed' || past === base + 'd' || (base.endsWith('y') && past === base.slice(0, -1) + 'ied');
}

// Explicação para uma diferença {got, want} (listas de palavras normalizadas), ou null se não houver uma clara.
function enHint(got, want, prev) {
  const g = got.join(' ');
  const w = want.join(' ');
  // "had win" -> "won": passado simples em vez de had/has/have + verbo
  if (got.length === 2 && want.length === 1 && EN_AUX_PERFECT.includes(got[0]) && enIsPastOf(want[0], got[1])) {
    const pp = EN_IRREGULAR[got[1]] ? EN_IRREGULAR[got[1]][1] : want[0];
    return `Aqui basta o passado simples: «${w}». Com «${got[0]}», o verbo teria de ir para o particípio («${got[0]} ${pp}»), e isso muda o sentido da frase.`;
  }
  // "have win" -> "have won": depois de have/has/had vem o particípio
  if (got.length === 1 && want.length === 1 && EN_IRREGULAR[got[0]] && EN_IRREGULAR[got[0]][1] === want[0] && (EN_AUX_PERFECT.includes(prev) || EN_IRREGULAR[got[0]][0] !== want[0])) {
    return `Depois de «have», «has» ou «had», o verbo vai para o particípio: «${w}».`;
  }
  // "win" -> "won": a ação já aconteceu
  if (got.length === 1 && want.length === 1 && enIsPastOf(want[0], got[0])) {
    return `Esta ação já aconteceu, por isso o verbo vai para o passado: «${w}».`;
  }
  // "winned" -> "won": verbo irregular
  if (got.length === 1 && want.length === 1 && /ed$/.test(got[0]) && enBaseOf(want[0]) && enPast(enBaseOf(want[0])) === want[0]) {
    return `«${enBaseOf(want[0])}» é um verbo irregular: o passado é «${w}», sem -ed.`;
  }
  // "live" -> "lives": he/she/it
  if (got.length === 1 && want.length === 1 && (want[0] === got[0] + 's' || want[0] === got[0] + 'es' || (got[0].endsWith('y') && want[0] === got[0].slice(0, -1) + 'ies'))) {
    return `Com «he», «she» ou «it», o verbo no presente leva -s: «${w}».`;
  }
  // "I have 20 years" -> "I am 20 years old": a idade diz-se com be
  if (got.some((x) => EN_AUX_PERFECT.includes(x)) && want.some((x) => EN_BE.includes(x))) {
    return 'Em inglês, a idade diz-se com o verbo «be» (am, is, are), e não com «have» como em português.';
  }
  // be em falta
  if (!got.length && want.length === 1 && EN_BE.includes(want[0])) {
    return `Em inglês, o verbo «be» não pode faltar aqui: «${w}».`;
  }
  // "me" -> "my"
  if (g === 'me' && w === 'my') return 'Para dizer «o meu» ou «a minha», usa-se «my».';
  return null;
}

// Distância de edição entre duas listas de palavras, com as diferenças agrupadas em troços.
function wordDiff(a, b) {
  const n = a.length;
  const m = b.length;
  const d = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= m; j++)
      d[i][j] = a[i - 1] === b[j - 1] ? d[i - 1][j - 1] : 1 + Math.min(d[i - 1][j - 1], d[i - 1][j], d[i][j - 1]);
  // Caminho de volta: iguais primeiro, depois troca, depois apagar/inserir.
  const ops = [];
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && a[i - 1] === b[j - 1] && d[i][j] === d[i - 1][j - 1]) {
      ops.push({ op: '=', ai: i - 1, bj: j - 1 }); i--; j--;
    } else if (i > 0 && j > 0 && d[i][j] === d[i - 1][j - 1] + 1) {
      ops.push({ op: '~', ai: i - 1, bj: j - 1 }); i--; j--;
    } else if (i > 0 && d[i][j] === d[i - 1][j] + 1) {
      ops.push({ op: '-', ai: i - 1 }); i--;
    } else {
      ops.push({ op: '+', bj: j - 1 }); j--;
    }
  }
  ops.reverse();
  const spans = [];
  let cur = null;
  let lastB = -1; // última palavra igual da resposta prevista (para dizer "depois de …")
  let equal = 0;
  ops.forEach((o) => {
    if (o.op === '=') {
      equal++;
      lastB = o.bj;
      cur = null;
      return;
    }
    if (!cur) {
      cur = { got: [], want: [], afterB: lastB, gotIdx: [], wantIdx: [] };
      spans.push(cur);
    }
    if (o.op !== '+') { cur.got.push(a[o.ai]); cur.gotIdx.push(o.ai); }
    if (o.op !== '-') { cur.want.push(b[o.bj]); cur.wantIdx.push(o.bj); lastB = o.bj; }
  });
  return { distance: d[n][m], equal, spans };
}

// Palavras de uma frase como foram escritas (com maiúsculas), alinhadas com as palavras normalizadas.
function displayWords(text, lang) {
  const words = String(text)
    .normalize('NFKC')
    .replace(INVISIBLE, '')
    .split(/[\s\p{Pd}\u2212]+/u)
    .map((w) => w.replace(NOT_WORD, ''))
    .filter((w) => norm(w));
  const keyWords = answerKey(text, lang).split(' ');
  return words.length === keyWords.length ? words : keyWords;
}

// Diagnóstico: { target, spans:[{ got, want, after, hint }] } quando a frase está perto de uma resposta
// prevista e há no máximo 3 troços diferentes; null quando não dá para dizer com segurança o que mudar.
function diagnoseWriting(text, candidates, lang) {
  const said = answerKey(text, lang).split(' ').filter(Boolean);
  if (!said.length) return null;
  let best = null;
  candidates.forEach((c) => {
    const want = answerKey(c, lang).split(' ').filter(Boolean);
    if (want.length < 2) return;
    const diff = wordDiff(said, want);
    if (!best || diff.distance < best.diff.distance) best = { c, want, diff };
  });
  if (!best || !best.diff.distance) return null;
  const { diff, want, c } = best;
  const limit = Math.max(2, Math.ceil(want.length * 0.5));
  if (diff.distance > limit || diff.spans.length > 3 || diff.equal < Math.ceil(want.length / 2)) return null;
  const shown = displayWords(c, lang);
  const shownSaid = displayWords(text, lang);
  return {
    target: c,
    spans: diff.spans.map((s) => ({
      got: s.gotIdx.map((k) => shownSaid[k]),
      want: s.wantIdx.map((k) => shown[k]),
      after: s.afterB >= 0 ? shown[s.afterB] : null,
      hint: lang === 'en' ? enHint(s.got, s.want, s.afterB >= 0 ? want[s.afterB] : null) : null,
    })),
  };
}

// Baralha um array (sem alterar o original).
const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
