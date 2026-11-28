# Direção visual: "caderno de casa"

## Ideia
A app é um caderno de estudo de uma família, não um produto de tecnologia. O visual evita o padrão
genérico de app de IA (azul, gradientes, cartões com sombras, emojis em grande). Usa papel quente,
tinta escura, um só acento e tipografia de livro.

## Cor
| Token | Valor | Uso | Contraste |
|---|---|---|---|
| `--paper` | #F6F1E8 | Fundo | — |
| `--card` | #FFFDF8 | Superfícies | — |
| `--ink` | #23201B | Texto principal | 14,4:1 sobre o papel |
| `--muted` | #5E574C | Texto secundário | 6,3:1 sobre o papel |
| `--clay` | #A23E1C | Ação principal (botão) | branco sobre argila 6,5:1 |
| `--olive` | #3B6B3A | Acerto, progresso | 6,3:1 com branco |
| `--red` | #8E2424 | Erro | 7,0:1 sobre vermelho-claro |
| `--focus` | #7A4F00 | Anel de foco | 6,3:1 sobre o papel |
| `--edge` | #8C8273 | Contorno de controlos | 3,4:1 (limite para componentes) |

Regra: a cor de acerto e de erro nunca é o único sinal. Há sempre texto ou ícone.

## Tipografia
- Títulos: Georgia (com fallback para Iowan Old Style e Palatino). Não precisa de download, por isso funciona offline.
- Texto: pilha de sistema (system-ui), para ser nativa em cada aparelho.
- Escala: texto 17 px, linha 1,55; título 32 px; enunciado de exercício 22,4 px; etiquetas de secção em versaletes.

## Espaço
Escala de 4 px: 4, 8, 12, 16, 24, 32. Largura máxima 640 px. Alvos de toque de pelo menos 48 px.

## Hierarquia por ecrã
1. Ecrã inicial: o cartão escuro do curso é o ponto focal. Depois, uma ação (percurso), as lições em lista e a conversa.
2. Exercício: o enunciado em serifa, as escolhas em linhas, uma só ação primária.
3. Retorno: faixa lateral colorida, não um bloco cheio.

## Forma
Sem sombras pesadas. Separadores de 1 px, cantos de 12 a 18 px, pílulas só para escolhas e idiomas.

## Acessibilidade
- Contrastes de texto acima de 4,5:1 e de componentes acima de 3:1.
- Foco visível em todos os controlos.
- Movimento reduzido respeitado (`prefers-reduced-motion`).

## Fora do âmbito desta versão
- Modo escuro (próximo passo).
- Substituir os emojis dos ícones por um conjunto próprio.
- Bibliotecas de componentes (daisyUI, Flowbite, shadcn). Foram avaliadas e não entram: a app é HTML e JavaScript simples,
  e uma biblioteca traria um visual padrão difícil de distinguir.
