// Testes do teste de nível por blocos (js/nivel.js), sem dependências. Correr com: node tests/nivel.test.js
const vm = require('vm');
const fs = require('fs');
const path = require('path');

const JS = path.join(__dirname, '..', 'js');
const read = (f) => fs.readFileSync(path.join(JS, f), 'utf8');

const ctx = { console };
vm.createContext(ctx);
vm.runInContext(read('banco.js') + '\n' + read('nivel.js') + '\nthis.LT = LevelTest; this.Bank = Bank;', ctx);
const LT = ctx.LT;

let failures = 0;
const check = (cond, msg) => {
  if (cond) console.log('ok -', msg);
  else {
    failures++;
    console.log('FALHOU -', msg);
  }
};

// Pools artificiais: 4 perguntas por nível, de A2 a C1.
const pools = {};
LT.CLIMB.forEach((l) => {
  pools[l] = [0, 1, 2, 3, 4].map((n) => ({ key: `B:${l}-${n}`, type: n === 3 ? 'listen' : 'choice' }));
});
const levels = LT.climbLevels(pools);
const base12 = Array.from({ length: 12 }, (_, n) => `L:x#${n}`);
const run = (s, answers) => answers.reduce((st, ok) => LT.answer(st, ok, pools), s);

// 1. Escolha da base: até 2 por área, alternando as áreas
{
  const byArea = {
    listening: [{ key: 'a1' }, { key: 'a2' }, { key: 'a3' }],
    reading: [{ key: 'b1' }],
    speaking: [],
    writing: [{ key: 'c1' }, { key: 'c2' }],
  };
  const b = LT.pickBase(byArea, ['listening', 'reading', 'speaking', 'writing']);
  check(b.keys.join(',') === 'a1,b1,c1,a2,c2', 'base alterna as áreas e tira no máximo 2 de cada');
  check(b.areas.join(',') === 'listening,reading,writing', 'áreas sem perguntas ficam fora da base');
}

// 2. Bloco: 4 perguntas, ouvir primeiro, e evita as já vistas quando há alternativas
{
  const block = LT.pickBlock(pools.A2, []);
  check(block.length === 4, 'bloco tem 4 perguntas');
  check(block[0] === 'B:A2-3', 'bloco começa pela pergunta de ouvir');
  const again = LT.pickBlock(pools.A2, ['B:A2-0']);
  check(!again.includes('B:A2-0'), 'bloco evita perguntas já vistas quando há outras');
  check(LT.climbLevels({ A2: pools.A2, B1: pools.B1.slice(0, 3) }).join(',') === 'A2', 'nível com menos de 4 perguntas não entra na subida');
}

// 3. Base: limiares de Pré-A1, A1 em consolidação e A1
{
  const pre = run(LT.start(base12, levels), Array(12).fill(false).map((_, n) => n < 5));
  check(pre.phase === 'done' && pre.reached === 'Pré-A1', 'menos de 50% na base dá Pré-A1 e acaba');
  const mid = run(LT.start(base12, levels), Array(12).fill(false).map((_, n) => n < 7));
  check(mid.phase === 'done' && mid.reached === 'A1-', 'entre 50% e 69% dá A1 em consolidação e acaba');
  check(LT.result(mid).level === 'A1 (em consolidação)', 'rótulo de A1 em consolidação');
  const good = run(LT.start(base12, levels), Array(12).fill(false).map((_, n) => n < 9));
  check(good.phase === 'block' && good.reached === 'A1' && good.level === 'A2', '70% ou mais passa à subida, começando em A2');
}

// 4. Respostas que não contam (saltadas ou sem verificação)
{
  const s = run(LT.start(base12, levels), [null, null, ...Array(10).fill(true)]);
  check(s.counted === 10 && s.phase === 'block', 'respostas saltadas não contam para a percentagem da base');
  const none = run(LT.start(['k1', 'k2', 'k3', 'k4'], levels), [null, null, null, null]);
  check(none.phase === 'done' && none.reached === null && LT.result(none).level === null, 'sem respostas contadas não há nível');
}

// 5. Subida: 3 certas passa, 2 erros para
{
  const atA2 = run(LT.start(base12, levels), Array(12).fill(true));
  const passed = run(atA2, [true, false, true, true]);
  check(passed.phase === 'checkpoint' && passed.reached === 'A2' && passed.next === 'B1', '3 certas em 4 alcança o nível e abre o ponto de paragem');
  const failed = run(atA2, [true, false, false]);
  check(failed.phase === 'done' && failed.reached === 'A1', '2 erros no bloco acaba no nível anterior');
  const stopped = LT.stop(passed);
  check(stopped.phase === 'done' && LT.result(stopped).code === 'A2', '"Parar aqui" fica com o nível alcançado');
  const b1 = LT.continueClimb(passed, pools);
  check(b1.phase === 'block' && b1.level === 'B1' && b1.block.length === 4, '"Continuar" abre o bloco do nível seguinte');
  check(b1.block.every((k) => !atA2.block.includes(k)), 'o bloco seguinte não repete perguntas');
}

// 6. Topo da subida e tamanho máximo
{
  let s = run(LT.start(base12, levels), Array(12).fill(true));
  let steps = 0;
  while (s.phase !== 'done' && steps < 40) {
    s = s.phase === 'checkpoint' ? LT.continueClimb(s, pools) : LT.answer(s, true, pools);
    steps++;
  }
  check(s.phase === 'done' && s.reached === 'C1', 'acertar tudo chega a C1 e acaba');
  check(s.answered === 12 + 4 * 3, 'acertar tudo usa 3 certas por nível (12 + 12 respostas)');
  check(LT.result(s).top === 'C1', 'o resultado diz até onde o teste vai');
}

// 7. Confiança: nunca "alta"
{
  const few = run(LT.start(['k1', 'k2', 'k3', 'k4', 'k5'], []), [true, true, true, true, true]);
  check(LT.result(few).confidence === 'baixa', 'menos de 8 respostas contadas dá confiança baixa');
  const many = run(LT.start(base12, []), Array(12).fill(true));
  check(LT.result(many).confidence === 'média', '8 ou mais respostas dá confiança média');
  check(many.phase === 'done' && many.reached === 'A1', 'sem níveis de subida, a base acaba em A1');
}

// 8. Estado guardável (pausa e retoma)
{
  const s = run(LT.start(base12, levels), Array(12).fill(true).concat([true]));
  const copy = JSON.parse(JSON.stringify(s));
  check(LT.current(copy) === LT.current(s) && copy.v === LT.VERSION, 'o estado sobrevive a JSON (pausa e retoma)');
  check(LT.progress(copy).label === 'Nível A2 · pergunta 2 de 4', 'progresso em texto dentro de um bloco');
  check(LT.progress(LT.start(base12, levels)).label === 'Nível A1 · pergunta 1 de 12', 'progresso em texto na base');
}

// 9. Conteúdo real: níveis disponíveis por idioma (escolha e ouvir publicadas)
{
  const real = (lang) => {
    const p = {};
    LT.CLIMB.forEach((level) => {
      p[level] = ctx.Bank.eligible({ lang, level })
        .filter((i) => i.type === 'choice' || i.type === 'listen')
        .map((i) => ({ key: 'B:' + i.id, type: i.type }));
    });
    return LT.climbLevels(p);
  };
  check(real('en').join(',') === 'A2,B1,B2,C1', 'inglês: subida de A2 a C1');
  check(real('es').join(',') === 'A2,B1,B2', 'espanhol: subida até B2');
  check(real('fr').join(',') === 'A2,B1,B2', 'francês: subida até B2');
}

console.log(failures ? `\n${failures} falha(s)` : '\nTodos os testes do teste de nível passaram');
process.exit(failures ? 1 : 0);
