# e-app-idiomas

App familiar para aprender inglês, espanhol e francês: lições com exercícios tipo Duolingo e conversas com um avatar (ideia inspirada no Loora e no Praktika).

Estado: **primeira versão (MVP)**, só inglês, com uma lição e uma conversa de exemplo.

## Como correr

É uma aplicação web estática, sem instalação nem passos de compilação.

1. Na pasta do projeto, executa: `python3 -m http.server 8000`
2. Abre no browser: http://localhost:8000

Para o reconhecimento de voz (o aluno falar), usa o **Chrome** ou o **Edge**. Esse recurso exige HTTPS ou `localhost`. Sem microfone, os exercícios de fala passam a pedir a resposta escrita.

## Estrutura

```
index.html          ecrã principal
css/style.css       visual (pensado para telemóvel primeiro)
js/util.js          funções auxiliares
js/progress.js      XP, sequência diária e lições concluídas (localStorage)
js/speech.js        voz: síntese (o avatar fala) e reconhecimento (o aluno fala)
js/avatar.js        avatar ilustrado com boca animada
js/lessons.js       conteúdo: cursos, lições e cenários de conversa
js/exercises.js     tipos de exercício: escolha, ouvir, ordenar, ligar pares, falar
js/conversation.js  conversa guiada com o avatar
js/app.js           navegação entre ecrãs
```

## Adicionar conteúdo

- **Nova lição:** copia uma lição em `js/lessons.js` e altera os exercícios. Os tipos disponíveis são `choice`, `listen`, `order`, `match` e `speak`.
- **Nova conversa:** acrescenta um cenário em `SCENARIOS`, com os passos, as palavras-chave (`hints`) e a mensagem final.

## Próximos passos

- Conversa com respostas geradas pelo Claude. A chave da API não pode ficar no browser, por isso deve passar por um servidor intermédio (por exemplo, um Cloudflare Worker).
- Francês e espanhol, com a mesma estrutura.
- Perfis separados para cada familiar.
- Mais tipos de exercício e lições por nível.
- Avatares mais expressivos.
