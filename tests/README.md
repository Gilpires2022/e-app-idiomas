# Testes

Há dois tipos de testes. Os automatizados não precisam de instalar nada além do Node.js (para a lógica) e, para o teste de navegador, do Playwright. Os testes manuais estão em `docs/testes-manuais.md`.

## Automatizados

### Lógica (sem dependências)

Verifica o progresso e os perfis (migração, separação, reinício), as tentativas, os estados de revisão, a coerência de todos os exercícios e a ausência de referências a pistas.

```
node tests/logica.test.js
```

Deve terminar com "Todos os testes passaram".

### Teste de nível (sem dependências)

Verifica as regras do teste de nível por blocos (`js/nivel.js`): escolha da base, limiares de Pré-A1 e A1, subida com 3 certas em 4, paragem ao segundo erro, ponto de paragem entre níveis, confiança nunca "alta", estado guardável para pausa e os níveis disponíveis em cada idioma.

```
node tests/nivel.test.js
```

Deve terminar com "Todos os testes do teste de nível passaram".

### Navegador (parcial)

Verifica o arranque da app, a escrita com e sem resposta prevista, o aviso de voz, a contagem de tentativas e a disponibilidade do diagnóstico por idioma. Não testa microfone nem permissões.

Uma vez: `pip install playwright` e depois `python -m playwright install chromium`.

Com o servidor a correr (`python -m http.server 8000`, na pasta do projeto):

```
python tests/navegador-smoke.py
```

Para outro endereço, `E_APP_URL=http://127.0.0.1:8123/index.html python tests/navegador-smoke.py`.

## Manuais

Os passos estão em `docs/testes-manuais.md`. Incluem permissões do microfone, reconhecimento de fala, alternativa escrita, layout em telemóvel e computador, e recuperação de dados. Não estão automatizados, porque dependem do microfone, das permissões reais e do aparelho.

## O que foi executado

Os testes automatizados são executados a cada alteração pelo autor do projeto. Quaisquer outros resultados devem ser indicados como verificações manuais.

Também: `node tests/banco.test.js` (banco de questões, estados e filtros).
