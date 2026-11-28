// Testes do banco de questões (sem dependências). Correr com: node tests/banco.test.js
const vm = require('vm');
const fs = require('fs');
const path = require('path');

const JS = path.join(__dirname, '..', 'js');
const read = (f) => fs.readFileSync(path.join(JS, f), 'utf8');

// Carrega banco.js num contexto isolado e devolve a fábrica createBank e o banco real.
function load() {
  const ctx = { console };
  vm.createContext(ctx);
  vm.runInContext(read('banco.js') + '\nthis.createBank = createBank; this.Bank = Bank;', ctx);
  return ctx;
}

let failures = 0;
const check = (cond, msg) => {
  if (cond) console.log('ok -', msg);
  else {
    failures++;
    console.log('FALHOU -', msg);
  }
};

const { createBank, Bank: real } = load();
const clone = (o) => JSON.parse(JSON.stringify(o));
const REVIEW = { reviewer: 'Revisor identificado (teste)', reviewedAt: '2026-11-28' };
const publish = (item) => ({ ...clone(item), state: 'published', ...REVIEW });

// 1. Itens iniciais
check(real.items().filter((i) => !i.id.includes('-nivelamento-')).every((i) => i.state === 'published'), 'itens iniciais e adaptados estão publicados por decisão do utilizador');
check(real.items().filter((i) => i.id.startsWith('en-nivelamento-')).every((i) => i.state === 'published'), 'perguntas dos testes A, B e C estão publicadas (validadas pelo utilizador)');
check(real.items().every((i) => real.problems(i).length === 0), 'itens iniciais estão bem formados');
check(real.eligible().length === 219, 'só os 219 itens publicados são elegíveis; rascunhos não');
check(real.summary().draft === 0 && real.summary().reviewed === 0 && real.summary().published === 219, 'resumo: 0 rascunhos, 219 publicados');

// 2. Estados
check(real.STATES.join(',') === 'draft,needs_review,reviewed,needs_revision,published', 'estados editoriais definidos');

// 3. Itens publicados
const pub = createBank([publish(real.items()[0])]);
check(pub.eligible().length === 1, 'publicado com revisor e data é elegível');

const semRevisor = createBank([{ ...clone(real.items()[0]), state: 'published', reviewer: null, reviewedAt: null }]);
check(semRevisor.eligible().length === 0, 'publicado sem revisor não é elegível');
check(semRevisor.problems(semRevisor.items()[0]).some((p) => p.includes('sem revisor')), 'publicado sem revisor é assinalado');

const revisto = createBank([{ ...clone(real.items()[0]), state: 'reviewed', ...REVIEW }]);
check(revisto.eligible().length === 0, 'revisto mas não publicado não é elegível');

['draft', 'needs_review', 'needs_revision'].forEach((s) => {
  const b = createBank([{ ...publish(real.items()[0]), state: s }]);
  check(b.eligible().length === 0, `estado "${s}" não é elegível`);
});

// 4. Validações de conteúdo
const tipo = { ...clone(real.items()[0]), type: 'video' };
check(real.problems(tipo).some((p) => p.includes('não suportado')), 'tipo de exercício não suportado é rejeitado');

const foraOpcoes = { ...clone(real.items()[0]), answer: 'At nine' };
check(real.problems(foraOpcoes).some((p) => p.includes('fora das opções')), 'resposta fora das opções é rejeitada');

const ordemErrada = { ...clone(real.items()[1]), answer: 'She goes to school by bus' };
check(real.problems(ordemErrada).some((p) => p.includes('não correspondem')), 'palavras que não batem com a resposta são rejeitadas');

const semId = { ...clone(real.items()[0]), id: '' };
check(real.problems(semId).includes('falta identificador'), 'item sem identificador é rejeitado');

// 5. Filtros (só publicados)
const pool = createBank([
  publish(real.items()[0]),
  publish(real.items()[1]),
  publish(real.items()[2]),
]);
check(pool.eligible().length === 3, 'três itens publicados são todos elegíveis');
check(pool.eligible({ lang: 'en' }).length === 2, 'filtro por idioma');
check(pool.eligible({ lang: 'en', level: 'A2' }).length === 2, 'filtro por idioma e nível');
check(pool.eligible({ level: 'B1' }).length === 0, 'nível sem itens devolve lista vazia');
check(pool.eligible({ competency: 'writing' }).length === 0, 'competência sem itens devolve lista vazia');

// 6. A fábrica devolve cópias (não se pode alterar o banco por fora)
const copia = real.items();
const estadoAntes = real.items()[0].state;
copia[0].state = 'needs_review';
check(real.items()[0].state === estadoAntes, 'alterar a cópia devolvida não altera o banco');

// 7. Código da aplicação não promove itens
const appFiles = ['app.js', 'placement.js', 'exercises.js', 'lessons.js', 'progress.js', 'conversation.js'];
const promove = appFiles.some((f) => /\.state\s*=\s*['"](reviewed|published)['"]|state:\s*['"](reviewed|published)['"]/.test(read(f)));
check(!promove, 'nenhum ficheiro da aplicação define estado revisto ou publicado');

// 8. Lições atuais continuam carregadas (conteúdo separado)
const lc = { console };
vm.createContext(lc);
vm.runInContext(read('util.js') + '\n' + read('lessons.js') + '\nthis.C = COURSES;', lc);
check(Object.keys(lc.C).length === 3, 'cursos das lições continuam carregados');

// 9. Lições e diagnóstico desativados enquanto o conteúdo não for validado
const lc2 = { console };
vm.createContext(lc2);
vm.runInContext(read('util.js') + '\n' + read('lessons.js') + '\nthis.cv = courseValidated;', lc2);
check(lc2.cv('en') === true && lc2.cv('fr') === true && lc2.cv('es') === true, 'cursos validados pelo utilizador ficam ativos');
vm.runInContext('COURSES.en.review.status = "revisto"; this.cv2 = courseValidated("en");', lc2);
check(lc2.cv2 === false, 'curso revisto mas não validado continua desativado');

// 10. Teste rápido: só perguntas publicadas, de escolha múltipla, de Pré-A1 e A1
const quickPool = createBank([
  publish(real.items()[2]),
  publish({ ...real.items()[0], level: 'B1' }),
]);
check(quickPool.quickItems('es').length === 1, 'teste rápido inclui item de escolha de A1');
check(quickPool.quickItems('en').length === 0, 'teste rápido exclui níveis acima de A1');
check(createBank(real.items().map((i) => ({ ...i, state: 'draft' }))).quickItems('en').length === 0, 'teste rápido sem publicadas fica vazio');
check(real.quickItems('en').length === 26, 'teste rápido usa as perguntas de escolha de A1 publicadas (26)');
check(real.items().filter((i) => i.level === 'A1' && i.lang === 'en').length === 32, 'itens de inglês A1 (lote inicial, teste de nivelamento, Versões A, B e C e adaptações) estão no banco');
check(real.items().filter((i) => i.source).length === 210, 'os 210 itens importados ou adaptados têm fonte registada');

// 11. Classificação do teste rápido
check(real.levelFromQuick([{ level: 'A1', ok: true }]) === null, 'uma resposta não dá classificação');
check(real.levelFromQuick([{ level: 'A1', ok: true }, { level: 'Pré-A1', ok: true }, { level: 'Pré-A1', ok: true }]) === null, 'sem duas respostas de A1 não há classificação');
const bons = [{ level: 'A1', ok: true }, { level: 'A1', ok: true }, { level: 'Pré-A1', ok: false }];
check(real.levelFromQuick(bons) === 'A1', 'acertos de A1 a partir de 70% dão A1');
const maus = [{ level: 'A1', ok: false }, { level: 'A1', ok: false }, { level: 'Pré-A1', ok: true }];
check(real.levelFromQuick(maus) === 'Pré-A1', 'acertos baixos em A1 dão Pré-A1');

console.log(failures ? `\n${failures} falha(s)` : '\nTodos os testes do banco passaram');
process.exit(failures ? 1 : 0);
