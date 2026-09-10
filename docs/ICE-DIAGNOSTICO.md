# Teste de ICE sem recovery automático

Esta etapa desativa os timers de restart de 8 s / 5 s, o restart na
reconexão da sinalização e os pedidos de restart de clientes antigos.
Falhas não encerram automaticamente a tentativa: pare de assistir e inicie
novamente para tentar outra vez. O restart manual permanece para testes.

## Sessão na rede afetada

1. Execute a versão atual nos dois computadores e inicie uma transmissão.
2. Aguarde a conexão ou a falha nativa, sem parar/reiniciar a transmissão.
3. Se continuar aguardando, exporte um diagnóstico após 30 s e outro após
   60 s, mantendo a tentativa ativa. Esses tempos são pontos de coleta,
   não prazos garantidos para o ICE falhar.
4. Exporte os JSONs dos dois computadores antes de sair da sessão.

O JSON identifica `automaticIceRecovery: false`. Observe os estados de ICE,
sinalização e gathering, `remote-candidate-added`, `remote-candidate-error`,
`ice-candidate-error` e `candidatePairs`. Os pares incluem tipos/protocolos,
contadores de requisições/respostas STUN, bytes e RTT quando disponível.
Uma resposta SDP aplicada ou uma track recebida não prova fluxo de vídeo.

Se conectar sem os reinícios, isso sustenta a hipótese de interferência do
recovery. Se falhar, compare os pares e os erros dos dois lados antes de
atribuir a causa à rede ou decidir sobre TURN. O teste local automatizado
valida mídia no Chromium, mas não reproduz NAT ou sinalização Firebase.

## Próxima etapa, após observar a tentativa inicial

Reintroduzir recovery com testes para `failed` e `disconnected` persistente,
grace period, limite de tentativas e apenas um restart pendente. Revalidar
o estado ao disparar o timer, cancelar após recuperação e nunca iniciar
uma nova oferta com sinalização diferente de `stable`. O tempo em
`checking`, isoladamente, não deve disparar reinícios periódicos.
