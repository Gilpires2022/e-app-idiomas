# e-app-idiomas

App familiar para aprender inglês, espanhol e francês: lições com exercícios tipo Duolingo, conversas com um avatar (ideia inspirada no Loora e no Praktika) e um percurso personalizado.

Estado: **versão de teste**. Inglês com 3 lições A1; espanhol e francês com 1 lição cada, ainda por validar por um falante nativo.

## Como correr

É uma aplicação web estática, sem instalação nem passos de compilação.

1. Na pasta do projeto, executa: `python -m http.server 8000`
2. Abre no browser: http://localhost:8000 (no Windows, usa `python`; `python3` pode não existir)

Para o reconhecimento de voz (o aluno falar), usa o **Chrome** ou o **Edge**. Esse recurso exige HTTPS ou `localhost`. Sem microfone, os exercícios de fala passam a pedir a resposta escrita.

## Estrutura

```
index.html          ecrã principal
css/style.css       visual (pensado para telemóvel primeiro)
js/util.js          funções auxiliares
js/progress.js      perfis, XP, sequência diária, evidências e migração do progresso antigo (localStorage)
js/speech.js        voz: síntese (o avatar fala) e reconhecimento (o aluno fala)
js/avatar.js        avatar ilustrado com boca animada
js/lessons.js       conteúdo: idiomas, áreas, lições e cenários de conversa
js/exercises.js     tipos de exercício: escolha, ouvir, ordenar, ligar pares, escrever, falar
js/conversation.js  conversa guiada com o avatar
js/nivel.js         teste de nível por blocos: as regras, sem ecrã
js/placement.js     percurso personalizado: diagnóstico, autoavaliação, comparação e recomendações
js/app.js           ecrã inicial, perfis, idiomas, lições e navegação
```

## Perfis e idiomas

- **Primeiro arranque:** a app pergunta o nome, que fica associado ao perfil, e depois oferece o teste de nível (opcional, com "Saltar por agora"). Perfis criados com o botão **+ Novo perfil** pedem o nome ao ser criados.
- **Perfis:** cada pessoa da família tem o seu perfil, com XP, lições, respostas, autoavaliação e diagnóstico próprios. Escolhe-se no topo do ecrã inicial. Um perfil novo cria-se com o botão **+ Novo perfil**.
- **Reiniciar:** o botão **Reiniciar o progresso** apaga só o perfil ativo, depois de confirmar. O nome e o idioma mantêm-se.
- **Guardado no aparelho:** o progresso fica no browser deste telemóvel ou computador. Não há conta nem sincronização entre aparelhos. Limpar os dados do browser apaga o progresso.
- **Migração:** o progresso guardado pela versão anterior passa automaticamente para o perfil "Eu". A chave antiga (`e-app-idiomas:progress`) não é apagada, por segurança.
- **Idioma:** escolhe-se no topo do ecrã inicial, e fica guardado em cada perfil.

## Percurso personalizado

Acessível pelo botão **Meu percurso e diagnóstico** no ecrã inicial. As lições continuam disponíveis sem fazer o diagnóstico.

- **Disponibilidade:** o diagnóstico só começa num idioma validado com pelo menos 4 perguntas na base. Caso contrário, a app explica o que falta; as lições e a autoavaliação continuam disponíveis.
- **Diagnóstico (teste de nível por blocos):** é o único teste de nível da app, com entre 12 e 28 perguntas (as regras estão em `js/nivel.js`).
  - **Base A1:** até 2 perguntas por área, só nas áreas que o idioma tem. Menos de 50% de acertos dá Pré-A1, de 50% a 69% dá A1 em consolidação, e em ambos os casos o teste acaba. Com 70% ou mais, começa a subida.
  - **Subida:** um bloco de 4 perguntas por nível, só de escolha e de ouvir, publicadas no banco. 3 certas alcançam o nível; ao segundo erro no bloco o teste acaba no nível anterior. Em inglês vai até C1; em espanhol e francês, até B2.
  - **Entre níveis**, o aluno escolhe "Continuar" ou "Parar aqui".
  - **Pausa:** pode ser pausado e retomado no mesmo sítio, e "Continuar o diagnóstico" aparece no topo do percurso.
  - **Fala:** pode ser saltada, e fica registado que não foi avaliada. Respostas saltadas ou sem verificação não contam para a percentagem.
- **Autoavaliação:** dez opções, em que o utilizador escolhe as áreas que quer praticar. As opções de incerteza ("Ainda não tenho a certeza", "não tenho dificuldade específica", "prefiro descobrir") não contam como prova de ausência de dificuldades e excluem-se entre si. Pode avançar sem alterar nada.
- **Comparação:** cada área mostra se a autoavaliação coincide com os resultados. Uma área indicada como difícil com bom desempenho recebe a indicação de que vale a pena ganhar confiança.
- **Estimativa:** nível QECR/CEFR apenas como estimativa, com uma frase sobre o que o nível quer dizer, a confiança ("baixa" com menos de 8 respostas contadas, "média" nos outros casos, nunca "alta") e até onde o teste vai nesse idioma.
- **Recomendações e evolução:** as áreas que precisam de prática aparecem primeiro, com a lição sugerida. A tendência compara as respostas mais recentes com as anteriores.

Cada exercício indica a área que avalia (`competency`) e o grau de dificuldade (`difficulty`), em `js/lessons.js`.

**Limitações atuais**

- Pouco conteúdo: o diagnóstico de cada área precisa de pelo menos 2 respostas para dar uma indicação, por isso muitas áreas aparecem como "sem evidência suficiente".
- Expressão escrita: a correção só aceita as respostas previstas (com variantes escritas à mão). Uma formulação não prevista não é marcada como errada: a app mostra o que encontrou, um exemplo, e deixa tentar outra vez ou continuar sem verificação (essa resposta não conta nas estatísticas). Não avalia o estilo nem a qualidade do texto.
- Reconhecimento de voz: para reconhecer a fala, o navegador pode processar o áudio no dispositivo ou enviá-lo ao seu próprio serviço de reconhecimento. A aplicação não controla esta escolha. Se preferires não usar o microfone, podes responder por escrito. A aplicação não envia áudio por iniciativa própria. Não há avaliação automática de pronúncia.
- Expressão oral: o conteúdo é verificado pelo reconhecimento de voz do browser. A pronúncia é comparada pelo próprio aluno, gravando a voz e ouvindo-a ao lado do modelo. Não há nota automática de pronúncia; essa avaliação fica para um serviço pago, que exige um servidor intermédio para guardar a chave.
- Conversas: apenas com guião, em inglês. Não há respostas geradas por IA.

**Validação do conteúdo**

- Inglês: revisto pelo assistente. Antes de usar com as crianças ou em contexto de exame, convém uma leitura por um falante nativo.
- Francês e espanhol: primeiras lições escritas pelo assistente. Precisam de validação por um falante nativo antes de serem usadas como referência.
- Unidades de dia a dia (A1: café, compras, gostos, caminhos) e de viagem (A2: restaurante, explicar o caminho), em inglês, espanhol e francês: exercícios originais, inspirados nos temas do curso de principiantes da EU Academy. Nenhum texto, áudio ou vídeo foi copiado, porque as lições desse curso exigem conta e a licença de reutilização não está confirmada. Ainda por rever.
- Nenhuma das validações inclui a pronúncia, que só se avalia ouvindo.

## Tentativas

Cada submissão efetiva de resposta conta como uma tentativa: uma resposta escolhida, uma verificação de escrita, uma frase reconhecida ou escrita na fala. Abrir um exercício, navegar ou clicar sem submeter não conta. O número fica guardado com a evidência de cada área e aparece no percurso como média por exercício. É apenas contexto: mais tentativas não indicam, por si só, falta de competência. Registos antigos, sem este campo, não recebem um valor inventado.

## Estado do conteúdo

Cada curso tem um estado de revisão (`review` em `js/lessons.js`). Atualmente todos os cursos estão como "por validar". Só uma revisão humana efetivamente feita pode alterá-lo, e a lista de verificação está em `docs/lista-revisao-conteudo.md`.

## Testes e documentação

- `tests/logica.test.js`: testes de lógica (`node tests/logica.test.js`).
- `tests/nivel.test.js`: regras do teste de nível por blocos (`node tests/nivel.test.js`).
- `tests/navegador-smoke.py`: teste de navegador parcial. Ver `tests/README.md`.
- `docs/testes-manuais.md`: passos para testar o microfone, permissões, layout e recuperação de dados. Estes testes têm de ser feitos por uma pessoa.
- `docs/arquitetura-futura-ia.md`: como seria uma futura integração com IA, com servidor intermédio. Não está implementada.

## Adicionar conteúdo

- **Nova lição:** copia uma lição em `js/lessons.js` e altera os exercícios. Tipos disponíveis: `choice`, `listen`, `order`, `match`, `write` (escrita, com `accept` a lista de respostas aceites, em minúsculas) e `speak`.
- **Novo idioma:** acrescenta a entrada em `LANGUAGES` e um curso em `COURSES` com a mesma estrutura.
- **Nova conversa:** acrescenta um cenário em `SCENARIOS`, com os passos, as palavras-chave (`hints`) e a mensagem final.

## Próximos passos

- Conversa com respostas geradas pelo Claude. A chave da API não pode ficar no browser, por isso deve passar por um servidor intermédio (por exemplo, um Cloudflare Worker).
- Mais lições por nível, em todos os idiomas.
- Avatares mais expressivos.

## Banco de questões

- `js/banco.js` guarda as questões por idioma, nível e competência, com estado editorial.
- Os 219 itens atuais estão publicados (138 em inglês, 41 em espanhol e 40 em francês). Parte deles entra nas lições (campo `bank` em `js/lessons.js`) e no teste de nível.
- Só itens publicados e revistos por uma pessoa identificada são elegíveis. O procedimento está em `docs/revisao-banco-questoes.md`.
- Teste: `node tests/banco.test.js`.
