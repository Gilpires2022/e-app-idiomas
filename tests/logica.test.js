const vm = require('vm');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', 'js') + path.sep;
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

let failures = 0;
const ok = (cond, msg) => { if (!cond) { failures++; console.log('FALHOU:', msg); } else console.log('ok -', msg); };

// ---- Ambiente simulado do browser ----
function makeEnv(store) {
  const localStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
  };
  const document = { getElementById: () => null };
  return { localStorage, document, Date, console, JSON, Math, Object, Array, String, Number, Set, Map, Promise };
}

function loadProgress(store) {
  const ctx = makeEnv(store);
  vm.createContext(ctx);
  vm.runInContext(read('lessons.js') + '\n' + read('progress.js') + '\nthis.P = Progress;', ctx);
  return ctx.P;
}

// ---- 1. Migração do progresso antigo ----
{
  const store = { 'e-app-idiomas:progress': JSON.stringify({ xp: 50, streak: 3, completed: { 'en-u1-l1': 1 } }) };
  const P = loadProgress(store);
  ok(P.data.xp === 50, 'migração: XP antigo passa para o perfil');
  ok(P.profiles().length === 1 && P.profiles()[0].name === 'Eu', 'migração: cria o perfil "Eu"');
  ok(P.isDone('en-u1-l1'), 'migração: lições concluídas mantidas');
  ok('e-app-idiomas:progress' in store, 'migração: chave antiga mantida como cópia de segurança');
}

// ---- 1b. Lição feita só com metade certa; abaixo disso fica "a rever" ----
{
  const P = loadProgress({});
  P.completeLesson('en-u1-l1', 2 / 7);
  ok(!P.isDone('en-u1-l1') && P.needsReview('en-u1-l1') && P.isAttempted('en-u1-l1'), 'lição a 29%: tentada, a rever, não feita');
  P.completeLesson('en-u1-l1', 0.5);
  ok(P.isDone('en-u1-l1') && !P.needsReview('en-u1-l1'), 'lição a 50%: feita');
  ok(!P.isAttempted('en-u1-l2') && !P.needsReview('en-u1-l2'), 'lição por abrir: nem feita nem a rever');
}

// ---- 2. Perfis isolados ----
{
  const store = {};
  const P = loadProgress(store);
  ok(P.data.xp === 0 && P.profiles()[0].name === 'Eu', 'primeira utilização: perfil "Eu" vazio');
  P.addXp(30);
  P.recordEvidence('en', 'vocabulary', true);
  const id = P.createProfile('  Maria  ');
  ok(id && P.activeProfile().name === 'Maria', 'criar perfil: nome limpo e perfil ativo');
  ok(P.data.xp === 0 && P.evidenceFor('en').vocabulary === undefined, 'perfil novo começa vazio');
  P.addXp(5);
  const first = P.profiles().find((p) => p.name === 'Eu').id;
  P.switchProfile(first);
  ok(P.data.xp === 30, 'trocar de perfil: XP do perfil "Eu" intacto');
  ok(P.evidenceFor('en').vocabulary.total === 1, 'trocar de perfil: evidências do perfil "Eu" intactas');
  // Recarregar a app mantém o perfil ativo
  const P2 = loadProgress(store);
  ok(P2.activeProfile().name === 'Eu' && P2.data.xp === 30, 'recarregar: volta ao perfil ativo guardado');
  ok(P.createProfile('   ') === null, 'nome vazio não cria perfil');
  ok(P.profiles().length === 2, 'nomes vazios não entram na lista');
}

// ---- 3. Reiniciar e idioma ----
{
  const store = {};
  const P = loadProgress(store);
  P.setLang('fr');
  ok(P.lang === 'fr', 'idioma guardado no perfil');
  P.addXp(40);
  P.resetActive();
  ok(P.data.xp === 0 && P.data.lang === 'fr', 'reiniciar: apaga progresso, mantém idioma');
  ok(P.activeProfile().name === 'Eu', 'reiniciar: mantém o nome do perfil');
  P.setLang('xx');
  ok(P.lang === 'en', 'idioma desconhecido volta a inglês');
}

// ---- 4. Conteúdo: validação estrutural ----
{
  const ctx = makeEnv({});
  vm.createContext(ctx);
  vm.runInContext(read('util.js') + '\n' + read('lessons.js') + '\n' + read('banco.js') + '\nthis.C = COURSES; this.Comp = COMPETENCIES; this.L = LANGUAGES;', ctx);
  const { C, Comp, L } = ctx;
  const norm = (s) => String(s).toLowerCase().replace(/[.,!?¿¡'"’]/g, '').replace(/\s+/g, ' ').trim();
  const comps = new Set(Comp.map((c) => c.id));
  const ids = new Set();
  let exCount = 0;
  let problems = 0;
  const bad = (msg) => { problems++; console.log('  conteúdo:', msg); };
  for (const lang of Object.keys(C)) {
    const course = C[lang];
    ok(L.some((l) => l.code === lang && l.available), `idioma ${lang} marcado como disponível`);
    for (const unit of course.units) for (const lesson of unit.lessons) {
      ok(!ids.has(lesson.id), `id de lição único: ${lesson.id}`);
      ids.add(lesson.id);
      for (const ex of lesson.exercises) {
        exCount++;
        const where = `${lesson.id} (${ex.type}: ${ex.prompt})`;
        if (!comps.has(ex.competency)) bad('área inexistente em ' + where);
        if (![1, 2, 3].includes(ex.difficulty)) bad('dificuldade inválida em ' + where);
        if (ex.type === 'choice' && !ex.options.includes(ex.answer)) bad('resposta fora das opções em ' + where);
        if (ex.type === 'listen' && (!ex.say || !ex.options.includes(ex.answer))) bad('escuta incompleta em ' + where);
        if (ex.type === 'order') {
          const a = ex.answer.split(' ').sort().join(' ');
          const w = ex.words.slice().sort().join(' ');
          if (a !== w) bad('palavras não correspondem à resposta em ' + where);
        }
        if (ex.type === 'match' && ex.pairs.length < 2) bad('poucos pares em ' + where);
        if (ex.type === 'write') {
          if (!Array.isArray(ex.accept) || !ex.accept.length) bad('escrita sem variantes em ' + where);
          else if (!ex.accept.map(norm).includes(norm(ex.answer))) bad('resposta modelo não aceite em ' + where);
        }
        if (ex.type === 'speak' && !ex.say) bad('oral sem frase em ' + where);
        if (!['choice', 'listen', 'order', 'match', 'write', 'speak'].includes(ex.type)) bad('tipo desconhecido em ' + where);
      }
    }
  }
  ok(problems === 0, `todos os exercícios têm dados coerentes (${exCount} exercícios verificados)`);
  const enLessons = C.en.units.flatMap((u) => u.lessons).length;
  ok(enLessons >= 3, `inglês tem ${enLessons} lições`);
  const writeCount = Object.values(C).flatMap((c) => c.units.flatMap((u) => u.lessons.flatMap((l) => l.exercises))).filter((e) => e.type === 'write').length;
  ok(writeCount >= 2, `há exercícios de escrita (${writeCount})`);
}


// ---- 5. Resposta sem verificação e tempo de resposta ----
{
  const store = {};
  const P = loadProgress(store);
  P.recordEvidence('en', 'writing', null);
  ok(!P.evidenceFor('en').writing, 'resposta sem verificação (null) não conta na evidência');
  ok(P.evidenceLogFor('en', 'writing').length === 0, 'resposta sem verificação não entra no registo');
  P.recordEvidence('en', 'writing', true, { ms: 1234.6 });
  const entry = P.evidenceLogFor('en', 'writing')[0];
  ok(entry && entry.ms === 1235 && entry.ok === true, 'tempo de resposta registado, sem alterar o resultado');
}


// ---- 6. Tentativas, estados de revisão e honestidade da interface ----
{
  const store = {};
  const P = loadProgress(store);
  P.recordEvidence('en', 'writing', false, { attempts: 3 });
  P.recordEvidence('en', 'writing', true);
  const log = P.evidenceLogFor('en', 'writing');
  ok(log[0].attempts === 3, 'tentativas registadas quando fornecidas');
  ok(log[1].attempts === undefined, 'registos sem tentativas não recebem valor inventado');
  // Dados antigos (sem campo attempts) continuam válidos
  const legacy = { 'e-app-idiomas:progress': JSON.stringify({ evidenceLog: [{ lang: 'en', competency: 'reading', ok: true, at: 1 }] }) };
  const P2 = loadProgress(legacy);
  ok(P2.evidenceLogFor('en', 'reading').length === 1 && P2.evidenceLogFor('en', 'reading')[0].attempts === undefined,
    'registos antigos carregam sem tentativas');
}
{
  const ctx = makeEnv({});
  vm.createContext(ctx);
  vm.runInContext(read('util.js') + '\n' + read('lessons.js') + '\n' + read('banco.js') + '\nthis.C = COURSES; this.RS = REVIEW_STATES;', ctx);
  ok(Object.keys(ctx.RS).join(',') === 'rascunho,por-validar,revisto,validado,necessita-de-correcao', 'estados de revisão definidos');
  for (const lang of ['en', 'fr', 'es']) {
    ok(ctx.C[lang].review && ctx.C[lang].review.status === 'validado', `${lang} marcado como validado pelo utilizador`);
  }
}
{
  // A interface não pode referir pistas (função excluída do projeto)
  const fs2 = require('fs');
  const dirFiles = fs2.readdirSync(ROOT).filter((f) => f.endsWith('.js')).map((f) => fs2.readFileSync(path.join(ROOT, f), 'utf8'));
  const html = fs2.readFileSync(path.join(ROOT, '..', 'index.html'), 'utf8');
  const hasHint = [...dirFiles, html].some((t) => /pista|dica de ajuda|pedir ajuda/i.test(t));
  ok(!hasHint, 'sem referências a pistas na interface');
}


// ---- 7. Nome do perfil no primeiro arranque ----
{
  const store = {};
  const P = loadProgress(store);
  ok(P.needsName() === true && P.activeProfile().name === 'Eu', 'perfil inicial pede o nome');
  ok(P.renameActive('   ') === false && P.needsName() === true, 'nome vazio não é aceite');
  ok(P.renameActive('  Lúcia  ') === true, 'nome é guardado');
  ok(P.activeProfile().name === 'Lúcia' && P.needsName() === false, 'perfil passa a ter o nome da pessoa');
  const P2 = loadProgress(store);
  ok(P2.activeProfile().name === 'Lúcia' && P2.needsName() === false, 'nome mantém-se após recarregar');
}
{
  // Dados antigos: perfil "Eu" sem campo named pede nome; perfil com outro nome não pede
  const store = {
    'e-app-idiomas:profiles': JSON.stringify({ active: 'p1', list: [{ id: 'p1', name: 'Eu', createdAt: 1 }, { id: 'p2', name: 'Maria', createdAt: 2 }] }),
    'e-app-idiomas:profile:p1': JSON.stringify({ xp: 5 }),
  };
  const P = loadProgress(store);
  ok(P.needsName() === true, 'perfil "Eu" antigo pede o nome');
  ok(P.switchProfile('p2') && P.needsName() === false, 'perfil antigo com nome não pede o nome');
  ok(P.switchProfile('p1') && P.data.xp === 5, 'dados do perfil antigo mantidos');
}
{
  const store = {};
  const P = loadProgress(store);
  P.createProfile('Ana');
  ok(P.needsName() === false, 'perfil criado com nome não pede o nome');
}

// ---- Próxima lição a partir do nível estimado ----
{
  const ctx = { console };
  vm.createContext(ctx);
  vm.runInContext(read('util.js') + '\n' + read('lessons.js') + '\n' + read('banco.js') + '\nthis.S = suggestedLesson; this.code = placementLevelCode; this.lvl = lessonLevel;', ctx);
  const none = () => false;
  const first = ctx.S('en', null, none);
  ok(first && ctx.lvl('en', first.id) === 'A1', 'sem estimativa: começa numa lição de A1');
  const a2 = ctx.S('en', 'A2', none);
  ok(a2 && ctx.lvl('en', a2.id) === 'A2', 'estimativa A2: sugere a primeira lição de A2');
  const a2ids = new Set(vm.runInContext("COURSES.en.units.filter(u => u.level === 'A2').flatMap(u => u.lessons).map(l => l.id)", ctx));
  const afterA2 = ctx.S('en', 'A2', (id) => a2ids.has(id));
  ok(afterA2 && ctx.lvl('en', afterA2.id) === 'B1', 'lições de A2 feitas: passa ao nível acima');
  const esB2 = ctx.S('es', 'B2', none);
  ok(esB2 && ctx.lvl('es', esB2.id) === 'A2', 'curso sem lições de B2 (espanhol): usa o nível abaixo mais próximo');
  ok(ctx.S('en', 'A1-', none).id === first.id && ctx.S('en', 'Pré-A1', none).id === first.id, 'Pré-A1 e A1 em consolidação começam em A1');
  ok(ctx.code({ level: 'A1 (em consolidação)' }) === 'A1' && ctx.code({ code: 'B1', level: 'B1' }) === 'B1', 'código do nível tirado de estimativas novas e antigas');
  ok(ctx.code(null) === null, 'sem estimativa não há código');
}

// ---- 7. Diagnóstico de escrita: erros de estrutura descritos com uma explicação ----
{
  const ctx = makeEnv({});
  vm.createContext(ctx);
  vm.runInContext(read('util.js') + '\nthis.D = diagnoseWriting;', ctx);
  const D = ctx.D;
  const a = D('I had win the game', ['I won the game.'], 'en');
  ok(a && a.spans.length === 1 && a.spans[0].got.join(' ') === 'had win' && a.spans[0].want.join(' ') === 'won', '"had win" é apontado como troca por "won"');
  ok(a && /passado simples/.test(a.spans[0].hint), '"had win": explicação do passado simples');
  const b = D('Yesterday I win the race', ['Yesterday I won the race.'], 'en');
  ok(b && /já aconteceu/.test(b.spans[0].hint), '"win" em vez de "won": explicação do passado');
  const c = D('She live in Madrid', ['She lives in Madrid.'], 'en');
  ok(c && /-s/.test(c.spans[0].hint), '"she live": explicação do -s');
  const d = D('I have twenty years', ['I am twenty years old.'], 'en');
  ok(d && d.spans.some((s) => /idade/.test(s.hint || '')), '"I have twenty years": a idade diz-se com "be"');
  const e = D('I have win the game', ['I have won the game.'], 'en');
  ok(e && /particípio/.test(e.spans[0].hint), '"have win": explicação do particípio');
  ok(D('banana', ['I won the game.'], 'en').close === false && !D('banana', ['I won the game.'], 'en').spans.length, 'frase longe de tudo: sem diagnóstico (não se inventa um erro)');
  ok(D('I won the game', ['I won the game.'], 'en') === null, 'frase certa: sem diagnóstico');
  const f = D('Yo tengo veinte año', ['Tengo veinte años.', 'Yo tengo veinte años.'], 'es');
  ok(f && f.spans.length === 1 && f.spans[0].want[0] === 'años' && /noutra forma/.test(f.spans[0].hint), 'outras línguas: a mesma palavra noutra forma');
}

// ---- 8. Escrita: maiúsculas, hífenes e caracteres dos teclados de telemóvel não contam como erro ----
{
  const ctx = makeEnv({});
  vm.createContext(ctx);
  vm.runInContext(read('util.js') + '\n' + read('lessons.js') + '\n' + read('banco.js') + '\nthis.C = COURSES; this.norm = norm; this.D = diagnoseWriting;', ctx);
  const { norm, D } = ctx;
  const accepted = (ex, text) => (ex.accept || []).map(norm).includes(norm(text));
  // O caso reportado: "She is Twenty-five years old" na leitura da Sarah.
  const sarah = ctx.C.en.units.flatMap((u) => u.lessons).flatMap((l) => l.exercises).find((e) => /How old is Sarah/.test(e.prompt));
  ['She is Twenty-five years old', 'She is Twenty‑five years old', 'She is twenty–five years old', 'she is twenty five years old',
   'She is twenty-five years old', 'She​ is twenty-five years old.', 'SHE IS TWENTY-FIVE YEARS OLD!', '  She is  twenty-five years old  ']
    .forEach((t) => ok(accepted(sarah, t), 'Sarah: aceita ' + JSON.stringify(t)));
  ok(!accepted(sarah, 'She is twenty years old'), 'Sarah: idade errada não é aceite');
  // Em todas as línguas: cada resposta prevista continua aceite com Maiúsculas, hífenes tipográficos,
  // apóstrofos curvos, espaços especiais e pontuação final.
  const variants = (a) => [
    a.toUpperCase(),
    a.replace(/(^|\s)(\p{L})/gu, (m, sp, ch) => sp + ch.toUpperCase()),
    a.replace(/-/g, '‑'),
    a.replace(/-/g, ' '),
    a.replace(/'/g, '’'),
    a.replace(/ /g, ' '),
    a + ' !',
  ];
  let count = 0;
  let wrong = [];
  Object.values(ctx.C).forEach((course) => course.units.forEach((u) => u.lessons.forEach((l) => l.exercises.forEach((ex) => {
    if (ex.type !== 'write') return;
    (ex.accept || []).forEach((a) => variants(a).forEach((v) => { count++; if (!accepted(ex, v)) wrong.push(l.id + ': ' + v); }));
  }))));
  ok(count > 0 && !wrong.length, `escrita: ${count} variantes de maiúsculas/hífenes/pontuação aceites` + (wrong.length ? ' — falham: ' + wrong.slice(0, 5).join(' | ') : ''));
  // Erros de estrutura continuam a ser apontados mesmo com maiúsculas e hífenes.
  const a = D('I Had Win the game', ['I won the game.'], 'en');
  ok(a && /passado simples/.test(a.spans[0].hint || ''), '"I Had Win": continua a explicar o passado simples');
  const b = D('Elle a vingt quatre an', ['Elle a vingt-quatre ans.'], 'fr');
  ok(b && b.spans.length === 1 && b.spans[0].want.join(' ') === 'ans', 'francês: "vingt quatre an" aponta só "ans"');
  const c = D('Tiene Veintiocho año', ['Tiene veintiocho años.'], 'es');
  ok(c && c.spans.length === 1 && c.spans[0].want.join(' ') === 'años', 'espanhol: maiúscula não conta, aponta só "años"');
  // Leitura: as perguntas que dependem de um texto mostram-no (campo passage).
  const semTexto = [];
  Object.values(ctx.C).forEach((course) => course.units.forEach((u) => u.lessons.forEach((l) => l.exercises.forEach((ex) => {
    if (/Lê o texto/.test(ex.prompt || '') && !ex.passage) semTexto.push(l.id + ': ' + ex.prompt);
  }))));
  ok(!semTexto.length, 'leitura: todas as perguntas sobre um texto mostram o texto' + (semTexto.length ? ' — falta em: ' + semTexto.join(' | ') : ''));
}

// ---- 9. Escrita: formas curtas, acentos, perguntas abertas e contexto das perguntas ----
{
  const ctx = makeEnv({});
  vm.createContext(ctx);
  vm.runInContext(read('util.js') + '\n' + read('lessons.js') + '\n' + read('banco.js') + '\nthis.C = COURSES; this.check = checkWritten;', ctx);
  const all = Object.entries(ctx.C).flatMap(([lang, c]) => c.units.flatMap((u) => u.lessons.flatMap((l) => l.exercises.map((ex) => ({ lang, l, ex })))));
  const find = (re) => all.find(({ ex }) => re.test(ex.prompt || ''));
  const yes = (re, text, want = 'ok') => {
    const f = find(re);
    ok(f && ctx.check(text, f.ex, f.lang) === want, `${want === 'ok' ? 'aceita' : want === 'accents' ? 'aceita (avisa dos acentos)' : 'não aceita'}: ${JSON.stringify(text)}`);
  };
  yes(/Tenho vinte anos/, "I'm twenty years old");
  yes(/How old is Sarah/, "She's 25");
  yes(/She don't likes apples/, 'She does not like apples');
  yes(/She don't likes apples/, "She doesn't like apples");
  yes(/Ainda não acabei/, "I haven't finished the report yet");
  yes(/Quelle est sa nationalité/, 'Elle est francaise', 'accents');
  yes(/Où travaille-t-elle/, "Elle travaille à l'hôpital");
  yes(/Je suis vingt ans/, "J'ai vingt ans");
  yes(/Je suis vingt ans/, 'J ai vingt ans');
  yes(/Cuál es su profesión/, 'Él es arquitecto');
  yes(/espanhol: "Onde fica a farmácia/, 'Donde esta la farmacia');
  yes(/o que fizeste ontem/, 'Yesterday I played football with my friends.');
  yes(/o que fizeste ontem/, 'I visited my grandmother yesterday');
  yes(/o que fizeste ontem/, 'I go to school tomorrow', null);
  yes(/tens um irmão/, 'I have an older brother.');
  yes(/tens um irmão/, "I've got a brother");
  yes(/farias se tivesses mais tempo/, "If I had more time, I'd learn to play the guitar.");
  yes(/farias se tivesses mais tempo/, 'I would read more books if I had more time');
  yes(/farias se tivesses mais tempo/, 'If I would have more time I travel', null);
  yes(/alguém já tinha saído/, 'When I arrived, my brother had already left.');
  yes(/No sooner/, 'No sooner had I arrived home than it began to rain.');
  yes(/teria passado no exame/, "If I'd studied harder, I would've passed the exam");
  yes(/farias se tivesses mais tempo/, "If I had more time I'd travel more");
  // Nenhuma pergunta depende de contexto que não aparece: escuta com pergunta escrita, escrita com a língua.
  const vagas = all.filter(({ ex }) => /^Ouve e responde\.?$/.test(ex.prompt || '')).map(({ l }) => l.id);
  ok(!vagas.length, 'escuta: todas as perguntas dizem o que se pergunta' + (vagas.length ? ' — falta em: ' + vagas.join(', ') : ''));
  const semLingua = all.filter(({ ex }) => ex.type === 'write' && /^Escreve(:| uma frase)/.test(ex.prompt || '')).map(({ l }) => l.id);
  ok(!semLingua.length, 'escrita: o enunciado diz em que língua escrever' + (semLingua.length ? ' — falta em: ' + semLingua.join(', ') : ''));
  // Ordenar: aceita as outras ordens certas previstas.
  const ord = all.find(({ ex }) => ex.type === 'order' && /always \/ coffee/.test(ex.prompt));
  ok(ord && (ord.ex.accept || []).includes('In the morning I always drink coffee'), 'ordenar: "In the morning I always drink coffee" também é certo');
}

// ---- 10. Explicação erro a erro debaixo de cada resposta errada ----
{
  const ctx = makeEnv({});
  vm.createContext(ctx);
  vm.runInContext(read('util.js') + '\n' + read('lessons.js') + '\n' + read('banco.js') + '\nthis.C = COURSES; this.D = diagnoseWriting; this.check = checkWritten; this.answerKey = answerKey;', ctx);
  const all = Object.entries(ctx.C).flatMap(([lang, c]) => c.units.flatMap((u) => u.lessons.flatMap((l) => l.exercises.map((ex) => ({ lang, ex })))));
  const find = (re) => all.find(({ ex }) => re.test(ex.prompt || ''));
  const diag = (re, text) => { const f = find(re); return ctx.D(text, [f.ex.answer, ...(f.ex.accept || [])], f.lang, f.ex.mistakes); };
  // O caso do Gilberto.
  const preco = /Não é só o preço/;
  const g = diag(preco, "Isn't the only price that worry me, is the quality too.");
  const txt = g ? JSON.stringify(g) : '';
  ok(g && g.close, 'preço: a frase é comparada erro a erro');
  ok(/«It is not…»/.test(txt) || /sujeito/.test(txt), 'preço: explica o sujeito em falta no início');
  ok(/only the price/.test(txt) && /único preço/.test(txt), 'preço: explica «the only price» vs «only the price»');
  ok(g && g.spans.some((s) => s.want.join(' ') === 'worries' && /-s/.test(s.hint || '')), 'preço: explica «worry» -> «worries»');
  ok(g && g.spans.filter((s) => s.want.map((w) => w.toLowerCase()).includes('it')).length >= 1, 'preço: aponta o «it» em falta');
  ok(ctx.check("It isn't only the price that worries me; it's the quality too.", find(preco).ex, 'en') === 'ok', 'preço: a forma certa com «it\'s the quality too» é aceite');
  // Regras por língua.
  const es = ctx.D('Yo soy muy contento hoy', ['Yo estoy muy contento hoy.'], 'es');
  ok(es.close && /estar/.test(es.spans[0].hint), 'espanhol: ser/estar explicado');
  const es2 = ctx.D('Me gusta la libros', ['Me gustan los libros.'], 'es');
  ok(es2.close && es2.spans.some((s) => /gustan/.test(s.hint || '')) && es2.spans.some((s) => /plural/.test(s.hint || '')), 'espanhol: gusta/gustan e artigo no plural');
  const fr = ctx.D('Je suis vingt ans', ["J'ai vingt ans."], 'fr');
  ok(fr.close && fr.spans.some((s) => /avoir/.test(s.hint || '')), 'francês: idade com «avoir»');
  const fr2 = ctx.D('Il parle pas anglais', ['Il ne parle pas anglais.'], 'fr');
  ok(fr2.close && /ne … pas/.test(fr2.spans[0].hint), 'francês: «ne» da negação em falta');
  const fr3 = ctx.D('Je aime lire', ["J'aime lire."], 'fr');
  ok(fr3.close && /apóstrofo/.test(fr3.spans[0].hint || ''), 'francês: elisão «j\'»');
  const en = ctx.D('She doesnt likes apples', ["She doesn't like apples."], 'en');
  ok(en.close && /forma base/.test(en.spans[0].hint || ''), 'inglês: «doesn\'t likes»');
  const en2 = ctx.D('I want a apple', ['I want an apple.'], 'en');
  ok(en2.close && /vogal/.test(en2.spans[0].hint || ''), 'inglês: a / an');
  // Todos os exercícios de escrita: uma resposta com um erro produz sempre uma explicação por troço.
  let semExplicacao = [];
  all.filter(({ ex }) => ex.type === 'write').forEach(({ ex, lang }) => {
    const words = ex.answer.split(' ');
    if (words.length < 3 || ctx.answerKey(ex.answer, lang).split(' ').length < 3 || words.some((w) => /-/.test(w))) return;
    const errada = words.slice(0, -2).concat(words.slice(-1)).join(' '); // tira uma palavra
    if (ctx.check(errada, ex, lang)) return; // tirar a palavra deu outra resposta certa
    const d = ctx.D(errada, [ex.answer, ...(ex.accept || [])], lang, ex.mistakes);
    if (!d || !d.close || !d.spans.length) semExplicacao.push(ex.answer);
  });
  ok(!semExplicacao.length, 'escrita: uma palavra em falta é sempre apontada' + (semExplicacao.length ? ' — falha em: ' + semExplicacao.join(' | ') : ''));
}

// ---- 11. Escolha múltipla: cada pergunta de gramática tem uma explicação para quem erra ----
{
  const ctx = makeEnv({});
  vm.createContext(ctx);
  vm.runInContext(read('util.js') + '\n' + read('explicacoes.js') + '\n' + read('lessons.js') + '\n' + read('banco.js') + '\nthis.C = COURSES; this.E = EXPLICACOES; this.B = DRAFT_ITEMS; this.S = sentenceWithAnswer;', ctx);
  const itens = Object.values(ctx.C).flatMap((c) => c.units.flatMap((u) => u.lessons.flatMap((l) => l.exercises))).concat(ctx.B);
  const falta = itens.filter((ex) => ex.type === 'choice' && /__/.test(ex.prompt) && !(ctx.E[ex.id] || ctx.E[ex.prompt])).map((ex) => ex.id || ex.prompt);
  ok(!falta.length, 'escolha: todas as perguntas de completar têm explicação' + (falta.length ? ' — falta: ' + [...new Set(falta)].slice(0, 8).join(' | ') : ''));
  const orfas = Object.keys(ctx.E).filter((k) => !itens.some((ex) => ex.id === k || ex.prompt === k));
  ok(!orfas.length, 'escolha: nenhuma explicação aponta para uma pergunta que já não existe' + (orfas.length ? ' — ' + orfas.join(' | ') : ''));
  ok(ctx.S('Last weekend Maria went to the beach with her friends. They swam and had lunch at a small café. It rained in the afternoon, so they went home early.\n\nWhy did they go home early?', 'It was raining', 'en') === 'It rained in the afternoon, so they went home early.', 'leitura: mostra a frase do texto com a resposta');
}

// ---- 12. Perguntas sobre o mesmo texto ficam juntas, por baixo do texto ----
{
  const ctx = makeEnv({});
  vm.createContext(ctx);
  vm.runInContext(read('util.js') + '\n' + read('lessons.js') + '\n' + read('banco.js') + '\nthis.C = COURSES; this.G = groupSize; this.Q = groupQuestion;', ctx);
  const lesson = (id) => Object.values(ctx.C).flatMap((c) => c.units.flatMap((u) => u.lessons)).find((l) => l.id === id);
  ['en-u1-l4', 'fr-u1-l2', 'es-u1-l2'].forEach((id) => ok(ctx.G(lesson(id).exercises, 0) === 5, `${id}: as 5 perguntas da leitura ficam juntas`));
  const en = lesson('en-u1-l4').exercises;
  const tom = en.findIndex((e) => /Ouve o Tom/.test(e.prompt));
  ok(ctx.G(en, tom) === 5, 'en-u1-l4: as 5 perguntas da escuta do Tom ficam juntas');
  ok(ctx.G(en, 5) === 1, 'uma pergunta de gramática fica sozinha');
  ok(ctx.Q('Lê o texto da Sarah e responde: How old is Sarah?') === 'How old is Sarah?', 'grupo: a pergunta aparece sem a instrução repetida');
  ok(ctx.Q('Ouve outra vez. A que horas é a reserva?') === 'A que horas é a reserva?', 'grupo: "Ouve outra vez" sai da pergunta');
}

console.log(failures ? `\n${failures} falha(s)` : '\nTodos os testes passaram');
process.exit(failures ? 1 : 0);
