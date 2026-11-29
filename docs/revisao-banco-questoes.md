# Revisão do banco de questões

Este documento descreve como um item passa de rascunho a publicado. O banco está em `js/banco.js`.

## Princípios

- Criar um item não o torna validado. Todos os itens atuais estão em `draft`.
- A aplicação nunca altera o estado de um item. Só uma pessoa identificada o faz, editando o ficheiro.
- Só itens `published` e bem formados aparecem em lições ou diagnóstico.
- Parte das lições (`js/lessons.js`) recebe exercícios publicados deste banco, indicados no campo `bank` de cada lição. As lições e o diagnóstico só ficam ativos quando o estado do idioma é `validado` (função `courseValidated` em `js/lessons.js`). Hoje os três idiomas estão validados pelo utilizador, por isso as lições e o diagnóstico estão ativos.

## Estados

| Estado | Significado | Elegível? |
|---|---|---|
| `draft` | Rascunho, não revisto | Não |
| `needs_review` | Pronto para revisão | Não |
| `reviewed` | Revisto por pessoa identificada, ainda não aprovado para uso | Não |
| `needs_revision` | Revisor pediu alterações | Não |
| `published` | Aprovado e disponível | Sim |

## Campos obrigatórios por item

- `id`, `lang` (en, fr, es), `level` (Pré-A1 a C2), `competency` (listening, reading, speaking, writing)
- `subskill` (vocabulário, gramática ou outra categoria descritiva)
- `type`: um dos tipos que a aplicação executa (choice, listen, order, match, write, speak)
- `answer`, e `options` nos exercícios de escolha, ou `words` nos de ordenação
- `qecrRef`: referência ao descritor do QECR que o item pretende avaliar
- `source`: de onde vem o conteúdo (autor e situação de autorização). Obrigatório nos itens importados de outra fonte.
- `state`, `reviewer`, `reviewedAt`, `reviewerNotes`

Para `reviewed` e `published`, `reviewer` e `reviewedAt` são obrigatórios. O código recusa o item se faltarem.

## Procedimento de aprovação (manual, em dois passos)

1. Passo 1, revisão de conteúdo. A pessoa revisora lê o item e preenche a lista abaixo. Se tudo estiver bem, muda `state` para `reviewed`, preenche `reviewer` com o nome completo e `reviewedAt` com a data (AAAA-MM-DD), e escreve observações em `reviewerNotes`.
2. Passo 2, decisão de publicação. Uma segunda pessoa, ou a responsável do projeto, confirma e muda `state` para `published`. Se não houver segunda pessoa disponível, o item fica em `reviewed` até haver. Não se publica sem este passo.

Nenhum passo pode ser feito pela aplicação nem por um assistente de IA.

## Lista de revisão por item

- [ ] A resposta certa está correta e é a única aceitável (ou as variantes aceites estão listadas).
- [ ] O item avalia a competência e o subtema declarados, e não outra coisa.
- [ ] O nível do texto e do vocabulário corresponde ao nível declarado (verificar com a referência do QECR).
- [ ] O enunciado é claro, sem ambiguidades nem pistas na própria pergunta.
- [ ] O feedback explica o erro sem dar a resposta de outro item.
- [ ] Não há erros ortográficos ou gramaticais no português, inglês, francês ou espanhol.
- [ ] Para exercícios de áudio ou fala, a transcrição corresponde ao que se ouve (quando houver áudio).
- [ ] O item não reproduz material com direitos de autor sem licença.

## Referências oficiais

- Quadro Europeu Comum de Referência para as Línguas (QECR), Companion volume, Conselho da Europa: www.coe.int/lang-cefr.
- As pessoas revisoras devem usar estas referências. Um item só é validado se a revisão for feita por uma pessoa com competência na língua. A aplicação não faz essa validação.

## Relação com a aplicação

- `Bank.eligible()` devolve apenas itens publicados e bem formados.
- Teste de nível por blocos (`js/nivel.js`): os blocos de A2 a C1 usam só itens publicados de escolha e de ouvir deste banco, 4 por nível. Um nível só entra no teste se tiver pelo menos 4 itens assim. Publicar ou despublicar itens muda, por isso, até onde o teste vai em cada idioma.
- O antigo teste rápido (`Bank.quickItems`, `Bank.levelFromQuick`) foi retirado.
- Testes: `node tests/banco.test.js` e `node tests/nivel.test.js`.
