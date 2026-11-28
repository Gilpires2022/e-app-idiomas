# Arquitetura futura para conversas com IA

**Estado atual:** as conversas com o avatar são guiadas por guião, escrito à mão em `js/lessons.js`. Não há respostas geradas por IA e nenhum serviço externo está ligado. Este documento descreve uma possível evolução e **não está implementado**.

## Porque um servidor intermédio

A chave de uma API de IA dá acesso pago e não pode estar no código que o browser descarrega. Qualquer pessoa pode abrir as ferramentas do browser e ler o código. Por isso, a app nunca deve chamar o fornecedor de IA diretamente.

## Arquitetura possível

```
Browser (app)  ──pedido──▶  Servidor intermédio  ──pedido com chave──▶  Fornecedor de IA
                             (segredo guardado no servidor)
```

1. A app envia ao servidor apenas o texto necessário para a conversa, sem dados pessoais desnecessários.
2. O servidor valida o pedido: tamanho máximo, formato, idioma permitido.
3. O servidor limita a frequência de pedidos por dispositivo ou por perfil, para controlar custos.
4. O servidor chama o fornecedor, com a chave guardada como segredo de ambiente, nunca no código.
5. O servidor devolve a resposta ou um erro compreensível à app.
6. A app mostra claramente quando a resposta vem de IA e quando não está disponível.

**Uma possibilidade de implementação** seria um Cloudflare Worker, que é um pequeno serviço que corre na Cloudflare. Esta opção **não está configurada** e não existe nenhum Worker neste projeto.

## Condições antes de publicar

Nenhuma das seguintes condições está cumprida. Têm de ser decididas antes de qualquer ligação a um serviço externo:

- **Custos:** orçamento mensal máximo, preço por pedido do fornecedor escolhido e limites de utilização.
- **Privacidade:** quais os dados enviados, durante quanto tempo o fornecedor os guarda e se os usa para treino.
- **Consentimento:** pedido explícito à família antes de enviar qualquer texto ou áudio a um serviço externo.
- **Retenção:** o servidor não deve guardar as conversas, ou deve guardá-las só durante o tempo necessário, com prazo definido.
- **Erros e limites:** mensagens compreensíveis para o utilizador quando o serviço estiver indisponível, ou quando o limite de utilização for atingido.
- **Transparência:** a app só deve dizer que uma conversa usa IA quando isso for verdade.

## O que não deve ser feito

- Colocar chaves de API no código da app, nos ficheiros do projeto, no README ou em qualquer ficheiro publicado.
- Enviar áudio para um serviço externo sem uma decisão explícita e transparente.
- Dizer que as conversas são geradas por IA enquanto forem guiadas por guião.

## Ligação com a pronúncia

Uma avaliação futura de pronúncia seguiria o mesmo princípio: o áudio só seria enviado com consentimento explícito, através de um servidor intermédio, e a escolha do fornecedor exigiria confirmar idiomas suportados, custos, tratamento do áudio e condições de privacidade.
