# Guia de testes manuais

Estes testes têm de ser feitos por uma pessoa, num navegador real, no computador e no telemóvel. O assistente não consegue executá-los: não tem acesso ao microfone, às permissões do browser nem a um telemóvel.

Antes de começar: na pasta do projeto, executar `python -m http.server 8000` e abrir `http://localhost:8000` (no Windows, usa `python`). Usar o **Chrome** ou o **Edge**. Depois de cada alteração, usar Ctrl+F5 para recarregar sem cache.

Para cada passo, anotar: **passou / falhou / não consegui fazer**, e uma descrição do que aconteceu.

## 1. Navegação e lições

1. Abrir a app. Confirmar que aparece o nome do curso, o estado "Por validar" e a lista de lições.
2. Abrir "Olá!" e responder a todos os exercícios. Confirmar que o avanço e o feedback funcionam.
3. Carregar em ✕ durante uma lição. Confirmar que volta ao início sem erros.
4. Concluir uma lição. Confirmar o resultado e o XP.

## 2. Perfis e separação do progresso

0. No primeiro arranque (sem perfil com nome), a app pergunta "Como te chamas?". Escrever o nome e continuar. Confirmar que o nome aparece no perfil e nos botões de reinício.
1. Anotar o XP atual do perfil com o nome escolhido.
2. Carregar em "+ Novo perfil", escrever outro nome e criar. Confirmar que o novo perfil fica ativo, com XP zero.
3. Concluir uma lição no novo perfil.
4. Trocar para o perfil do passo 1. Confirmar que o XP anotado no passo 1 se mantém e que a lição do outro perfil não aparece como concluída.
5. Fechar o browser, reabrir a app e confirmar que o perfil ativo se mantém.

## 3. Reinício do progresso

1. No perfil de teste, carregar em "Reiniciar o progresso". Carregar em Cancelar no aviso. Confirmar que nada mudou.
2. Repetir e confirmar. Confirmar que o XP e as lições ficam a zero e que o nome do perfil se mantém.
3. Confirmar que o outro perfil não foi afetado.

## 4. Diagnóstico e estados de dados insuficientes

1. Num perfil novo, depois do nome, confirmar que aparece "Queres ver o teu nível?" com o número de perguntas, "Começar o teste" e "Saltar por agora".
2. Em inglês, abrir "Meu percurso e diagnóstico". Confirmar que "Fazer diagnóstico" está ativo e que a página diz "entre 12 e 28 perguntas e vai até C1".
3. Iniciar o diagnóstico. Confirmar que o progresso aparece em texto ("Nível A1 · pergunta 1 de 12"). Na fala, "Prefiro não falar agora" não conta como erro.
4. Acertar 70% ou mais na base. Confirmar que aparece "Nível A2 · pergunta 1 de 4". Acertar 3 de 4 e confirmar o ponto de paragem "Chegaste a A2", com "Continuar para B1" e "Parar aqui".
5. No meio de um bloco, carregar em "Pausar". Recarregar a página, abrir o percurso e confirmar que "Continuar o diagnóstico" está no topo e retoma na mesma pergunta.
6. Errar 2 perguntas num bloco. Confirmar que o teste acaba e que o resultado é o nível anterior, com a frase sobre o nível, a confiança ("baixa" ou "média") e "Neste idioma, o teste vai até C1".
7. Confirmar que as áreas com poucas respostas aparecem como "Dados insuficientes" ou "Ainda não avaliado", e não como fortes ou fracas.
8. Em espanhol e em francês, confirmar que o teste vai até B2.

## 5. Autoavaliação

1. Carregar em "Indicar áreas a praticar". Confirmar que as dez opções aparecem.
2. Escolher "Escrever" e "Gramática". Guardar. Confirmar que as áreas aparecem nas recomendações.
3. Escolher "Ainda não tenho a certeza" e depois "Prefiro descobrir". Confirmar que a primeira se desmarca (opções de incerteza excluem-se entre si).
4. Carregar em "Avançar sem alterar". Confirmar que a seleção anterior se mantém.

## 6. Respostas escritas previstas e não previstas

1. Abrir a lição "Como te chamas?", chegar ao exercício de escrita e escrever a resposta prevista, por exemplo "Hello, my name is Ana". Confirmar que é aceite (sem diferenças de maiúsculas nem pontuação).
2. Escrever uma formulação diferente, por exemplo "Hi there". Confirmar que aparece a mensagem "Não consegui verificar esta formulação", com as palavras encontradas, as que podem faltar e um exemplo.
3. Confirmar que a resposta **não** aparece marcada como errada (sem "Ainda não." nem "Quase!").
4. Carregar em "Tentar outra vez" e escrever a resposta prevista. Confirmar que é aceite.
5. Repetir o passo 2 e carregar em "Continuar sem verificar". Confirmar que a lição continua.

## 7. Reconhecimento de fala com permissão concedida

1. Abrir uma lição com exercício de fala (por exemplo, "Como te chamas?", último exercício).
2. Confirmar que o aviso "Para reconhecer a fala, o navegador pode processar o áudio…" aparece **antes** de carregar em "Falar".
3. Carregar em "Falar". Quando o browser pedir permissão para o microfone, conceder. O botão fica vermelho com "A ouvir... fala agora".
4. Dizer a frase pedida. Confirmar que o texto aparece enquanto se fala e que, ao parar, a app mostra logo "Ouvi: …" e as palavras a verde ou a vermelho (sem outro botão). Tocar numa palavra faz ouvi-la.
5. Logo abaixo, em "Compara a tua pronúncia": no computador, "A minha voz" toca a gravação do que foi dito; no telemóvel, "Gravar-me para ouvir" grava (toque para parar, ou pára aos 8 s) e depois aparece "A minha voz".
6. Repetir no telemóvel Android (Chrome e app instalada) e no iPhone (Safari).
7. Confirmar que não aparece nenhuma nota automática de pronúncia.

## 8. Reconhecimento de fala sem permissão ou indisponível

1. No Chrome, bloquear o microfone para o endereço (cadeado na barra de endereço). Recarregar e tentar falar.
2. Confirmar a mensagem "O microfone não tem permissão…" e que **não** aparece como erro linguístico.
3. Confirmar que aparece a caixa "Escreve o que dirias…" e que a resposta escrita funciona.
4. Repetir num browser sem reconhecimento de voz (por exemplo, Firefox). Confirmar a mensagem "Este browser não tem reconhecimento de voz" e a alternativa escrita.
5. Repor a permissão do microfone no fim.

## 9. Alternativa escrita

1. Em qualquer exercício de fala, responder por escrito. Confirmar que a resposta é avaliada da mesma forma que a resposta falada.
2. Confirmar que a resposta escrita conta como tentativa (ver a média de tentativas no percurso, quando houver dados).

## 10. Layout em computador e telemóvel

1. No computador, a janela deve ter largura normal. Confirmar que os botões e textos se leem bem.
2. No telemóvel (ou com as ferramentas de programador do browser em modo telemóvel, largura de cerca de 390 pixels), confirmar que:
   - os botões são fáceis de tocar;
   - os textos não se cortam;
   - o cabeçalho com XP e sequência fica visível;
   - a caixa de escrita e os avisos não saem do ecrã.
3. Usar a tecla Tab no computador. Confirmar que o foco aparece (contorno laranja) em botões e campos.

## 11. Recuperação e reinício de dados

1. Fechar e reabrir o browser. Confirmar que o progresso se mantém.
2. Limpar os dados do site nas definições do browser. Confirmar que a app abre sem erros, com progresso vazio.
3. Se houver dados antigos da versão anterior (chave `e-app-idiomas:progress`), confirmar que o progresso aparece no perfil "Eu".

## Registo final

| Área | Resultado | Observações |
|---|---|---|
| 1. Navegação | | |
| 2. Perfis | | |
| 3. Reinício | | |
| 4. Diagnóstico | | |
| 5. Autoavaliação | | |
| 6. Escrita | | |
| 7. Fala com permissão | | |
| 8. Fala sem permissão | | |
| 9. Alternativa escrita | | |
| 10. Layout | | |
| 11. Recuperação | | |
