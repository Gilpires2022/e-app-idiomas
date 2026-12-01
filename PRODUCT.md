# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Público em geral, de todas as idades: famílias e pessoas que aprendem sozinhas, de crianças a adultos. Cada pessoa tem o seu perfil no aparelho (XP, lições, respostas, autoavaliação e diagnóstico próprios). Língua materna: português, nas variantes de Portugal e do Brasil.

Origem: a app nasceu como ferramenta de uma família; o alvo confirmado passou a ser pessoas fora dessa família.

## Product Purpose
Aprender inglês, espanhol e francês com lições de exercícios curtos, conversas guiadas com um avatar e um percurso personalizado (diagnóstico, autoavaliação, comparação entre os dois e recomendações por área).

O sucesso mede-se por uma mistura de três objetivos, sem prioridade fixa entre eles:
- apoio à escola e a exames (níveis QECR/CEFR);
- comunicar de verdade (falar e perceber);
- criar um hábito diário de prática curta.

## Positioning
- Honestidade sobre o que a app avalia: o nível QECR é só uma estimativa com grau de confiança; áreas sem dados aparecem como "sem evidência suficiente"; respostas escritas não previstas não são marcadas como erradas; não há nota automática de pronúncia.
- Autoavaliação comparada com o desempenho real, área a área, incluindo o caso "achas que é difícil, mas estás bem".
- Conversas com guião escrito à mão; a app nunca diz que usa IA quando não usa.
- Sem conta: o progresso fica no aparelho.

## Operating Context
- Telemóvel primeiro; também computador.
- Voz: síntese (o avatar fala) e reconhecimento (o aluno fala) pelo browser; reconhecimento só em Chrome/Edge, com HTTPS ou localhost. Sem microfone, os exercícios de fala aceitam resposta escrita.
- Fala: Ouvir (normal ou devagar) → Falar → verificação automática das palavras → comparar a própria voz com o modelo, logo abaixo. No computador a voz é gravada enquanto se fala; no telemóvel a gravação é um passo à parte, porque gravar e reconhecer ao mesmo tempo disputam o microfone.
- Vários perfis no mesmo aparelho, escolhidos no topo do ecrã inicial.

## Capabilities and Constraints
- Aplicação web estática (HTML, CSS e JavaScript simples), sem compilação nem bibliotecas de componentes.
- Tipos de exercício: escolha, ouvir, ordenar, ligar pares, escrever, falar. Cada exercício tem área (`competency`) e dificuldade (`difficulty`).
- Áreas: compreensão oral, compreensão escrita, vocabulário, gramática, expressão escrita, expressão oral.
- Conteúdo atual: inglês de A1 a C1; espanhol e francês com lições A1 e A2 (café, compras, gostos, caminhos, restaurante). Todos os cursos estão "por validar" (`review` em `js/lessons.js`); só uma revisão humana feita pode mudar esse estado.
- Progresso em `localStorage`: sem sincronização entre aparelhos; limpar os dados do browser apaga-o.
- Chaves de serviços (voz, IA) nunca no repositório nem no código do browser; qualquer serviço externo passa por um servidor intermédio (ver `docs/arquitetura-futura-ia.md`, não implementado).
- Interface em pt-PT e pt-BR, com a variante escolhida por perfil. Os textos existem nas duas variantes. Ainda não implementado: o código atual só tem pt-PT.

Decisões em aberto:
- Publicação: ainda não publicada (Cloudflare adiado).
- Contas e sincronização para um público alargado: não decidido.
- Conversas com IA e avaliação automática de pronúncia: dependem de custos, privacidade, consentimento e retenção, ainda não definidos.
- Proteção de dados de menores, sendo um público de todas as idades: não definido.

## Brand Commitments
- Nome: e-app-idiomas.
- Voz: português claro e direto, sem exageros; diz o que a app não faz.

## Evidence on Hand
- Conteúdo das lições e banco de questões: `js/lessons.js`, `js/banco.js`; revisão em `docs/revisao-banco-questoes.md` e `docs/lista-revisao-conteudo.md`.
- Testes: `tests/logica.test.js`, `tests/banco.test.js`, `tests/navegador-smoke.py`; passos manuais em `docs/testes-manuais.md`.
- Não existem: utilizadores externos, testemunhos, resultados de aprendizagem medidos, validação por falantes nativos. Não inventar nenhum destes.

## Product Principles
1. Não afirmar mais do que se mede: estimativas com confiança, ausência de dados dita como tal.
2. Avaliação sem castigo: uma resposta não prevista não conta como erro; mais tentativas não indicam falta de competência.
3. O aluno decide: as lições funcionam sem diagnóstico, a fala pode ser saltada, a autoavaliação pode ficar como está.
4. Privacidade por defeito: dados no aparelho, nada enviado para fora sem consentimento explícito.
5. Serve uma criança e um adulto no mesmo aparelho, cada um no seu perfil.

## Accessibility & Inclusion
- Contraste de texto acima de 4,5:1 e de componentes acima de 3:1; foco visível; `prefers-reduced-motion` respeitado; alvos de toque de pelo menos 48 px.
- A cor nunca é o único sinal de acerto ou erro.
- Alternativa escrita sempre que se pede voz.
- Público de todas as idades, incluindo crianças que leem pouco.
