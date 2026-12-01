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
  its: 'it is', wheres: 'where is', whats: 'what is', whos: 'who is', hows: 'how is', thats: 'that is', theres: 'there is',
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
    return `O sujeito é uma só pessoa ou coisa (he, she, it, «the price»…), por isso o verbo no presente leva -s: «${w}».`;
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
  // Sujeito em falta: "Is not only…" -> "It is not only…"
  if (!got.length && want.length === 1 && EN_SUBJECTS.includes(want[0])) {
    return want[0] === 'it' || want[0] === 'there'
      ? `Em inglês, a frase precisa sempre de sujeito. Em português dizemos só «é…» ou «há…», mas em inglês é «${w} is…».`
      : `Em inglês, o sujeito não se omite: tem de aparecer «${w}» antes do verbo.`;
  }
  // a / an
  if (g === 'a' && w === 'an') return 'Antes de uma palavra que começa por som de vogal, usa-se «an» (an apple, an hour).';
  if (g === 'an' && w === 'a') return 'Antes de uma palavra que começa por som de consoante, usa-se «a» (a book, a university).';
  // do / does / did em falta nas negativas e perguntas
  if (!got.length && want.some((x) => ['do', 'does', 'did'].includes(x))) {
    return 'Em inglês, as perguntas e as frases negativas precisam do auxiliar «do», «does» ou «did».';
  }
  // "doesn't likes" -> "doesn't like"
  if (got.length === 1 && want.length === 1 && (got[0] === want[0] + 's' || got[0] === want[0] + 'es') && ['do', 'does', 'did', 'not', 'to', 'can', 'will', 'would', 'should', 'must'].includes(prev)) {
    return `Depois de «${prev}», o verbo fica na forma base, sem -s: «${w}».`;
  }
  // do / does trocados
  if ((g === 'do' && w === 'does') || (g === 'does' && w === 'do')) {
    return '«does» usa-se com he, she, it (uma só pessoa ou coisa); «do» com I, you, we, they.';
  }
  // is / are trocados
  if (got.length === 1 && want.length === 1 && EN_BE.includes(got[0]) && EN_BE.includes(want[0])) {
    return `A forma de «be» depende do sujeito: I am, he/she/it is, we/you/they are. Aqui é «${w}».`;
  }
  // preposições
  if (got.length === 1 && want.length === 1 && EN_PREPS.includes(got[0]) && EN_PREPS.includes(want[0])) {
    return `Aqui a preposição certa é «${w}». As preposições em inglês nem sempre correspondem às do português, por isso vale a pena decorar a expressão inteira.`;
  }
  return null;
}
const EN_SUBJECTS = ['it', 'there', 'i', 'you', 'he', 'she', 'we', 'they'];
const EN_PREPS = ['in', 'on', 'at', 'to', 'for', 'of', 'from', 'with', 'by', 'about'];

// Espanhol: explicações para enganos frequentes de quem fala português.
const ES_SER = ['soy', 'eres', 'es', 'somos', 'sois', 'son', 'fue', 'era'];
const ES_ESTAR = ['estoy', 'estás', 'está', 'estamos', 'estáis', 'están', 'estaba'];
const ES_TENER = ['tengo', 'tienes', 'tiene', 'tenemos', 'tenéis', 'tienen'];
function esHint(got, want, prev, next, target = []) {
  const w = want.join(' ');
  const g1 = got.length === 1 ? got[0] : null;
  const w1 = want.length === 1 ? want[0] : null;
  if (g1 && w1 && ES_SER.includes(g1) && ES_ESTAR.includes(w1))
    return `Aqui usa-se «estar» («${w}»): fala de um estado ou de onde algo está (contento, cansado, en casa), e não do que alguém é.`;
  if (g1 && w1 && ES_ESTAR.includes(g1) && ES_SER.includes(w1))
    return `Aqui usa-se «ser» («${w}»): fala do que alguém ou algo é (profissão, origem, características).`;
  if (got.some((x) => ES_SER.includes(x) || ES_ESTAR.includes(x)) && want.some((x) => ES_TENER.includes(x)) && target.includes('años'))
    return 'Em espanhol, a idade diz-se com «tener»: «Tengo veinte años», como em português «tenho».';
  if ((g1 === 'gusta' && w1 === 'gustan') || (g1 === 'gustan' && w1 === 'gusta'))
    return '«gusta» usa-se com uma coisa ou com um verbo (me gusta leer); «gustan» com várias coisas (me gustan los libros).';
  if (g1 && w1 && ES_ARTICLES[g1] && ES_ARTICLES[w1]) return articleHint(g1, w1, next, ES_ARTICLES);
  if (g1 && w1 && /(ar|er|ir)$/.test(w1) && ['gusta', 'encanta', 'quiero', 'puedo', 'debo', 'a', 'prefiero', 'necesito'].includes(prev || ''))
    return `Depois de «${prev}», o verbo fica no infinitivo: «${w}».`;
  if (!got.length && want.length === 1 && ['a', 'al'].includes(w1) && prev && /^(visit|llam|ayud|ve|conoc)/.test(prev))
    return 'Em espanhol, quando o complemento é uma pessoa, junta-se «a»: «visito a mis abuelos».';
  return null;
}

// Francês: explicações para enganos frequentes de quem fala português.
const FR_ETRE = ['suis', 'es', 'est', 'sommes', 'êtes', 'sont'];
const FR_AVOIR = ['jai', 'ai', 'as', 'a', 'avons', 'avez', 'ont'];
function frHint(got, want, prev, next, target = []) {
  const w = want.join(' ');
  const g1 = got.length === 1 ? got[0] : null;
  const w1 = want.length === 1 ? want[0] : null;
  if (got.some((x) => FR_ETRE.includes(x)) && want.some((x) => FR_AVOIR.includes(x)) && target.includes('ans'))
    return 'Em francês, a idade diz-se com «avoir»: «J\'ai vingt ans», como em português «tenho».';
  if (!got.length && w1 && ['ne', 'n'].includes(w1))
    return 'A negação em francês tem duas partes, à volta do verbo: «ne … pas» (je ne parle pas). Aqui falta o «ne».';
  if (!got.length && w1 === 'pas')
    return 'A negação em francês tem duas partes, à volta do verbo: «ne … pas». Aqui falta o «pas».';
  if (got.length === 2 && w1 && ['je', 'le', 'la', 'de', 'me', 'te', 'se', 'ne', 'que'].includes(got[0]) && (w1 === got[0][0] + got[1] || w1 === 'qu' + got[1]))
    return `Antes de uma palavra que começa por vogal, «${got[0]}» perde a vogal e leva apóstrofo («${got[0].slice(0, -1)}'…»).`;
  if (g1 && w1 && FR_ARTICLES[g1] && FR_ARTICLES[w1]) return articleHint(g1, w1, next, FR_ARTICLES);
  if (g1 && w1 && /(er|ir|re)$/.test(w1) && ['aime', 'aimer', 'adore', 'veux', 'peux', 'dois', 'vais', 'va', 'faut', 'préfère', 'voudrais', 'et'].includes(prev || ''))
    return `Depois de «${prev}», o verbo fica no infinitivo: «${w}».`;
  if (g1 && w1 && FR_ETRE.includes(g1) && FR_ETRE.includes(w1))
    return `A forma de «être» depende do sujeito: je suis, tu es, il/elle est, nous sommes, vous êtes, ils sont. Aqui é «${w}».`;
  return null;
}

// Artigos: [género, número]. Explica a diferença de género ou de número com a palavra seguinte.
const ES_ARTICLES = { el: ['m', 's'], la: ['f', 's'], los: ['m', 'p'], las: ['f', 'p'], un: ['m', 's'], una: ['f', 's'], unos: ['m', 'p'], unas: ['f', 'p'] };
const FR_ARTICLES = { le: ['m', 's'], la: ['f', 's'], les: ['x', 'p'], un: ['m', 's'], une: ['f', 's'], des: ['x', 'p'] };
function articleHint(g, w, noun, table) {
  const [gg, gn] = table[g];
  const [wg, wn] = table[w];
  const n = noun ? `«${noun}»` : 'a palavra seguinte';
  if (gn !== wn) return `${n} está no ${wn === 'p' ? 'plural' : 'singular'}, por isso o artigo é «${w}».`;
  if (gg !== wg && wg !== 'x') return `${n} é uma palavra ${wg === 'f' ? 'feminina' : 'masculina'} nesta língua, por isso o artigo é «${w}». O género nem sempre é igual ao do português.`;
  return `Aqui o artigo certo é «${w}».`;
}

// Explicação geral, quando não há uma regra da língua: troca de forma, acento, palavra em falta ou a mais.
function genericHint(got, want) {
  if (got.length === 1 && want.length === 1) {
    const [g, w] = [got[0], want[0]];
    if (withoutAccents(g) === withoutAccents(w)) return `É a palavra certa, só muda o acento: «${w}».`;
    let k = 0;
    while (k < g.length && k < w.length && g[k] === w[k]) k++;
    if (k >= 3 || (k >= 2 && Math.min(g.length, w.length) <= 4)) return `É a palavra certa, mas noutra forma: «${w}».`;
  }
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
  const out = [];
  String(text)
    .normalize('NFKC')
    .replace(INVISIBLE, '')
    .split(/[\s\p{Pd}−]+/u)
    .forEach((tok) => {
      const clean = tok.replace(/[^\p{L}\p{N}\p{M}'’]/gu, '').replace(/^['’]+|['’]+$/g, '');
      if (!norm(clean)) return;
      const k = answerKey(clean, lang).split(' ');
      if (k.length === 1) out.push(clean);
      else k.forEach((w, i) => out.push(i === 0 && /^\p{Lu}/u.test(clean) ? w[0].toUpperCase() + w.slice(1) : w));
    });
  const keyWords = answerKey(text, lang).split(' ');
  return out.length === keyWords.length ? out : keyWords;
}

// Diagnóstico de uma resposta escrita que não foi aceite.
// Devolve { target, close, spans:[{ got, want, after, hint, kind }], notes:[...] }:
//   close = a frase está perto de uma resposta prevista, e cada troço diferente é explicado
//           (com a razão quando há uma regra conhecida, ou só com o que mudar quando não há);
//   notes = explicações próprias do exercício ("mistakes": [[expressão regular, explicação], …]) que se aplicam.
// Quando a frase está longe de tudo (close = false), não se inventam erros: só as notas e a frase certa.
// Devolve null para uma frase vazia ou igual a uma prevista.
function diagnoseWriting(text, candidates, lang, mistakes) {
  const key = answerKey(text, lang);
  const said = key.split(' ').filter(Boolean);
  if (!said.length) return null;
  const notes = (mistakes || [])
    .filter(([re]) => (re instanceof RegExp ? re : new RegExp(re, 'u')).test(key))
    .map(([, hint]) => hint);
  let best = null;
  candidates.forEach((c) => {
    const want = answerKey(c, lang).split(' ').filter(Boolean);
    if (!want.length) return;
    const diff = wordDiff(said, want);
    const score = diff.distance / Math.max(want.length, said.length);
    if (!best || score < best.score) best = { c, want, diff, score };
  });
  if (!best || !best.diff.distance) return null;
  const { diff, want, c } = best;
  const shown = displayWords(c, lang);
  const shownSaid = displayWords(text, lang);
  const close = diff.equal >= Math.max(1, Math.ceil(want.length * 0.4)) && diff.spans.length <= 6 && want.length >= 2;
  if (!close) return { target: c, close: false, spans: [], notes };

  // Junta "the only" / "only the": a mesma palavra fora do sítio é um só erro de ordem.
  const raw = diff.spans.map((sp) => ({ ...sp }));
  const merged = [];
  for (let k = 0; k < raw.length; k++) {
    const a = raw[k];
    const b = raw[k + 1];
    if (b) {
      const startB = (a.wantIdx.length ? a.wantIdx[a.wantIdx.length - 1] : a.afterB) + 1;
      const between = [];
      for (let j = startB; j <= b.afterB; j++) between.push(j);
      const same = (x, y) => x.length && x.join(' ') === y.join(' ');
      const swapA = !a.want.length && !b.got.length && same(a.got, b.want);
      const swapB = !a.got.length && !b.want.length && same(a.want, b.got);
      if (between.length >= 1 && between.length <= 3 && (swapA || swapB)) {
        const mid = between.map((j) => shown[j]);
        merged.push({
          kind: 'order',
          got: swapA ? [...a.gotIdx.map((i) => shownSaid[i]), ...mid] : [...mid, ...b.gotIdx.map((i) => shownSaid[i])],
          want: swapA ? [...mid, ...b.wantIdx.map((i) => shown[i])] : [...a.wantIdx.map((i) => shown[i]), ...mid],
          afterB: a.afterB,
        });
        k++;
        continue;
      }
    }
    merged.push({ ...a, got: a.gotIdx.map((i) => shownSaid[i]), want: a.wantIdx.map((i) => shown[i]) });
  }
  const low = (arr) => arr.map((x) => answerKey(x, lang)).join(' ').split(' ').filter(Boolean);
  const expanded = [];
  merged.forEach((sp) => {
    const n = sp.got.length;
    if (sp.kind !== 'order' && n > 1 && n === sp.want.length) {
      const g = low(sp.got);
      const w = low(sp.want);
      if ([...g].sort().join(' ') === [...w].sort().join(' ')) return expanded.push({ ...sp, kind: 'order' });
      // Mesmo número de palavras: cada troca explica-se à parte (gusta -> gustan, la -> los).
      if (!(lang === 'en' ? enHint(g, w, null) : lang === 'es' ? esHint(g, w, null, null, want) : lang === 'fr' ? frHint(g, w, null, null, want) : null))
        return sp.got.forEach((x, i) =>
          expanded.push({ kind: 'diff', got: [x], want: [sp.want[i]], afterB: i === 0 ? sp.afterB : -2, wantIdx: sp.wantIdx ? [sp.wantIdx[i]] : null, prevWord: i === 0 ? null : sp.want[i - 1] })
        );
    }
    expanded.push(sp);
  });
  const left = [...notes];
  const spans = expanded.map((sp) => {
      const g = low(sp.got);
      const w = low(sp.want);
      const prev = sp.prevWord ? answerKey(sp.prevWord, lang) : sp.afterB >= 0 ? want[sp.afterB] : null;
      const nextIdx = sp.wantIdx && sp.wantIdx.length ? sp.wantIdx[sp.wantIdx.length - 1] + 1 : sp.afterB + 1;
      const next = want[nextIdx] || null;
      let hint = null;
      if (sp.kind === 'order') hint = `A ordem das palavras muda: diz-se «${sp.want.join(' ')}».`;
      else if (lang === 'en') hint = enHint(g, w, prev);
      else if (lang === 'es') hint = esHint(g, w, prev, next, want);
      else if (lang === 'fr') hint = frHint(g, w, prev, next, want);
      if (!hint && sp.kind !== 'order') hint = genericHint(g, w);
      // Uma explicação própria do exercício que fala desta palavra substitui a explicação geral.
      const words = sp.want.concat(sp.got).filter((x) => x.length >= 3).map((x) => x.toLowerCase());
      const own = left.find((n) => words.some((x) => n.toLowerCase().includes(x)));
      if (own) left.splice(left.indexOf(own), 1);
      return { kind: sp.kind || 'diff', got: sp.got, want: sp.want, after: sp.prevWord || (sp.afterB >= 0 ? shown[sp.afterB] : null), hint: own || hint, own: !!own };
  });
  return { target: c, close: true, notes: left, spans };
}

// Num enunciado de leitura (texto + pergunta), a frase do texto que contém a resposta, ou null.
// Só se o enunciado tiver um texto com várias frases e a resposta partilhar com uma delas uma palavra com conteúdo.
function sentenceWithAnswer(prompt, answer, lang) {
  const parts = String(prompt).split(/\n\s*\n/);
  const text = parts.length > 1 ? parts.slice(0, -1).join(' ') : (String(prompt).match(/"([^"]{20,})"/) || [])[1];
  if (!text) return null;
  const sentences = text.split(/(?<=[.!?])\s+/).filter((x) => x.trim());
  if (sentences.length < 2) return null;
  const want = answerKey(answer, lang).split(' ').filter((w) => w.length >= 3);
  let best = null;
  sentences.forEach((sn) => {
    const words = new Set(answerKey(sn, lang).split(' '));
    const hits = want.filter((w) => words.has(w) || [...words].some((x) => x.length >= 4 && (x.startsWith(w.slice(0, 4)) && w.length >= 4))).length;
    if (hits && (!best || hits > best.hits)) best = { sn: sn.trim(), hits };
  });
  return best ? best.sn : null;
}

// Perguntas sobre o mesmo texto (ou a mesma gravação) seguidas numa lição: quantas são a partir de "start".
// Duas ou mais formam um grupo, mostrado num só ecrã com o texto por cima e as perguntas por baixo.
function groupSize(exercises, start) {
  const first = exercises[start];
  const key = (ex) => (ex.passage ? 'p:' + ex.passage : ex.type === 'listen' && ex.say && /Pergunta:|Ouve outra vez|^Ouve\./.test(ex.prompt || '') ? 's:' + ex.say : null);
  const k = first && key(first);
  if (!k) return 1;
  let n = 1;
  while (exercises[start + n] && key(exercises[start + n]) === k) n++;
  return n;
}
// A pergunta sem a instrução repetida: "Lê o texto da Sarah e responde: How old…?" -> "How old…?".
function groupQuestion(prompt) {
  return String(prompt)
    .replace(/^.*?\be responde:\s*/, '')
    .replace(/^.*?\bPergunta:\s*/, '')
    .replace(/^Ouve( outra vez)?\.\s*/, '');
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
