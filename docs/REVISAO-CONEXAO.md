# Revisão de conexão e grupos

> Revisão feita para a **0.7.9**. O diagnóstico segue válido; correções
> posteriores (recuperação WebRTC, teto de `RTCPeerConnection`, remoção do modo
> antigo) estão em `docs/releases/`.

## Diagnóstico confirmado no código

O aplicativo usa `firebase/database` e o endpoint
`screenshare-36bcf-default-rtdb.firebaseio.com`. A integração com Firestore não
foi implementada. Criar um banco em São Paulo não transfere dados nem altera
automaticamente o aplicativo. A localização do Firestore no console não foi
verificada nesta revisão.

1. Criar e entrar usavam REST, mas editar, apagar, listar e sair aguardavam
   `.info/connected`. Isso impedia operações HTTPS quando o canal em tempo real
   estava indisponível.
2. Sair apagava `presence/grupo/usuario`, mas as regras só autorizam o convidado
   a apagar cada sessão em `presence/grupo/usuario/sessao`.
3. Depois de falha de WebSocket, o SDK pode preferir JSONP long polling.
   A CSP do aplicativo bloqueia scripts remotos desse transporte. O cliente
   agora seleciona WSS explicitamente, preservando a CSP restritiva.
4. O heartbeat era enfileirado atrás de escritas e podia provocar reinicializações
   desnecessárias. Agora responde independentemente dessa fila. A reconexão do
   Firebase permanece sob controle do SDK, sem recriar o adaptador a cada 12 s.

## Organização e segurança

- `database-http.cjs`: HTTPS autenticado, prazo de resposta incluindo obtenção
  de token, sem cache, sem redirects e sem repetição automática de mutações.
- `group-service.cjs`: operações de grupos, verificação de proprietário,
  exclusão atômica, limpeza das sessões do convidado e validação de rotas.
- `internet-socket.cjs`: presença, ciclo de vida e sinalização isolados.
- `firebase-client.js`: inicialização, conta e composição dos módulos.
- `interface.css`: ajustes visuais e responsivos separados da lógica.

As regras de produção não foram alteradas nem abertas. A autorização definitiva
continua no Firebase. Os testes locais de serviço usam dependências simuladas;
não equivalem a executar as regras publicadas contra contas reais.

A revisão focou esses fluxos. Não é uma auditoria completa de todos os arquivos,
nem uma garantia de ausência de vulnerabilidades. `app.js` ainda concentra
responsabilidades de interface e WebRTC que podem ser separadas em etapas futuras.

## Como confirmar na instalação atualizada

1. Instalar a nova build nos dois computadores. Não basta atualizar o GitHub.
2. Com uma conta proprietária: criar grupo, editar nome e renovar convite.
3. Com outra conta: entrar pelo convite, sair e entrar novamente. Conferir que
   o proprietário continua no grupo.
4. Apagar um grupo de teste como proprietário e conferir que desaparece.
5. Repetir com WARP ligado e desligado, sem alterar regras ou desativar TLS.
6. Desligar a rede por 15 s, religar e conferir presença nos dois computadores.
7. Testar transmissão com duas contas em redes distintas. Se grupos funcionarem
   e o vídeo não conectar, investigar ICE/TURN separadamente.

Não foi possível executar os passos com duas contas e redes reais nesta revisão.
O teste visual usa dados simulados e verifica interface, não conectividade real.

## Limites de rede e migração

WARP não é requisito do aplicativo. VPNs podem mudar a rota; uma rede que bloqueie
WSS ainda impedirá presença/sinalização, embora grupos possam funcionar por HTTPS.
O aplicativo não contorna bloqueios de rede nem valida certificados inválidos.

Vídeo/áudio usam WebRTC, não são enviados pelo banco. A configuração atual contém
STUN, sem um serviço TURN provisionado. Nem São Paulo nem WARP garantem uma rota
direta entre duas redes com NAT restritivo. TURN requer um serviço e credenciais
temporárias emitidas por backend; não colocar um segredo permanente no cliente.

Migração real para Firestore exige confirmar a região, modelar dados e regras,
validar regras em emulador e planejar cópia/compatibilidade com clientes instalados.
Não se deve apontar a versão atual para um banco vazio ou apagar o RTDB.

Referências: https://firebase.google.com/docs/firestore/firestore-for-rtdb
e https://firebase.google.com/docs/reference/js/database
