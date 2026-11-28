# Revisão do banco de questões

Este documento descreve como um item passa de rascunho a publicado. O banco está em `js/banco.js`.

## Princípios

- Criar um item não o torna validado. Todos os itens atuais estão em `draft`.
- A aplicação nunca altera o estado de um item. Só uma pessoa identificada o faz, editando o ficheiro.
- Só itens `published` e bem formados aparecem em lições ou diagnóstico.
- As lições atuais (`js/lessons.js`) não passam por este banco. Estão desativadas enquanto o estado do idioma não for `validado` (função `courseValidated` em `js/lessons.js`). Hoje nenhum idioma está validado, por isso as lições e o diagnóstico estão desativados e a aplicação mostra um aviso.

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
- Teste de nível rápido: aparece logo após o nome e só usa itens publicados de escolha múltipla de Pré-A1 e A1 (`Bank.quickItems`). Enquanto não houver itens publicados, mostra que o teste não está disponível e permite continuar.
- A classificação do teste rápido é indicativa (`Bank.levelFromQuick`): A1 com pelo menos 70% de acertos nas perguntas de A1, com um mínimo de duas perguntas de A1 e três respostas no total.
- Testes: `node tests/banco.test.js`.
