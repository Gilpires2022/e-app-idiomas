# Lista de verificação para revisão de conteúdo

Documento para um revisor humano (professor de línguas, falante nativo com formação em ensino, ou equivalente). Serve para rever cada exercício antes de o conteúdo ser considerado revisto.

**Importante:** o assistente que escreveu o conteúdo não o pode marcar como revisto. Só uma revisão humana efetivamente realizada permite alterar o estado para "revisto". Enquanto isso não acontecer, o conteúdo fica como "por validar".

## Estados

| Estado | Significado |
|---|---|
| `rascunho` | Texto ainda em preparação. Não aparece na app. |
| `por-validar` | Escrito, mas sem revisão humana. Estado atual de todo o conteúdo. |
| `revisto` | Revisto por uma pessoa qualificada, com data e nome do revisor registados nesta lista. |
| `necessita-de-correcao` | A revisão encontrou problemas. Não deve ser usado até estar corrigido. |

Quando um curso passar a "revisto", altera o campo `review` em `js/lessons.js` e regista aqui a revisão. Não alterar o estado sem esta lista preenchida.

## Dados do revisor (preencher uma vez por revisão)

- Nome ou identificação do revisor:
- Qualificação (ex.: professor de inglês, falante nativo com formação):
- Data da revisão:
- Idioma e variante linguística revistos (ex.: inglês britânico, português europeu como língua de apoio):

## Checklist por exercício

Copia este bloco para cada exercício de `js/lessons.js` e preenche.

```
Exercício: [id da lição] · [tipo: choice / listen / order / match / write / speak]
Idioma e variante:
Nível pretendido (QECR) e competência avaliada:
Objetivo pedagógico:
Estado: [rascunho / por-validar / revisto / necessita-de-correcao]

[ ] Naturalidade e adequação ao contexto (soa como algo que um falante diria?)
[ ] Gramática, ortografia e pontuação
[ ] Vocabulário apropriado ao nível indicado
[ ] Clareza das instruções (o aluno percebe o que fazer sem ajuda?)
[ ] Existe mais de uma resposta correta? Se sim, quais?
[ ] Variantes que devem ser aceites (no caso de `write`, a lista `accept`)
[ ] Correspondência entre pergunta, resposta esperada e feedback
[ ] Dificuldade adequada ao nível indicado
[ ] Adequação cultural e ausência de ambiguidades não intencionais
[ ] Áudio (`listen`, `say`): a pronúncia de referência está correta? Se não houver áudio gravado por falante nativo, marcar "não avaliado" (a voz é a síntese do browser)
[ ] Transcrição: o que é dito corresponde ao texto escrito?

Alterações sugeridas:

Revisor e data:
```

## Quadro de referência (QECR)

Fonte oficial: Conselho da Europa, *Common European Framework of Reference for Languages: Learning, teaching, assessment – Companion volume* (volume complementar, com o conjunto completo de descritores ilustrativos que substitui o de 2001). Disponível em **www.coe.int/lang-cefr**. Confirme antes de usar se existe tradução para português; caso contrário, consulte a versão inglesa.

- Use os descritores "can-do" pertinentes para a competência e o nível indicados em cada exercício.
- Este documento não reproduz descritores. Consulte a publicação oficial.
- Não afirme que o conteúdo está alinhado oficialmente com o QECR sem uma revisão feita com esses descritores.
- A app apresenta os níveis como estimativas. Nenhum resultado é certificação oficial.

## Áreas de maior risco

- **Escrita (`write`):** a app só aceita as variantes listadas em `accept`. Verifique se a lista cobre formulações naturais comuns e se não aceita formulações erradas.
- **Fala (`speak`):** a app verifica se as palavras foram reconhecidas pelo browser. Não avalia a pronúncia. O revisor deve dizer se a frase modelo é natural para o nível.
- **Áudio (`listen`):** a síntese de voz do browser varia de navegador para navegador. Um falante deve confirmar se a frase soa correta.
