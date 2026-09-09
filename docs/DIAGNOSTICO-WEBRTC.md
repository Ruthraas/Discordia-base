# Diagnóstico de vídeo (WebRTC)

Instrumentação temporária para descobrir **por que a transmissão não aparece** e
**de onde vem a latência**. Adicionada na branch `diag/webrtc-instrumentation`;
não muda comportamento, só registra.

## Como usar no teste com 2 PCs

1. Nos dois computadores, rode a build desta branch (`npm start`).
2. (Opcional) Antes de testar, no DevTools de cada um
   (`Ctrl+Shift+I` → Console):

   ```js
   localStorage.setItem('screenshare-webrtc-debug', 'true')
   ```

   Isso espelha o rastro no console em tempo real. Sem o flag, o rastro é
   gravado mesmo assim e sai na exportação.
3. Um compartilha a tela, o outro clica em **Assistir**. Espere ~20 s mesmo se
   nada aparecer.
4. Em cada PC: menu **Diagnóstico** (ou `Ctrl+Shift+D`) → **Exportar
   diagnóstico**. Salva um JSON.
5. Mandem os **dois** JSON (o de quem transmite e o de quem assiste).

No console também dá para ler o rastro a qualquer momento:

```js
copy(JSON.stringify(screenShareWebrtcTrace(), null, 2))
```

## O que o rastro responde

Cada linha tem `role` (`publisher`/`viewer`), `peer` (id curto), `event` e
`detail`. A sequência esperada de um lado que assiste:

```
watch-request-in? (só no publisher)
peer-created → offer-out/offer-in → answer-out/answer-in
local-candidate (host/srflx/relay) …  ← tipos importam
remote-candidate …
iceconnectionstatechange: checking → connected
connection-state: connected
selected-pair: { route: "srflx -> srflx", rttMs: … }
track-in (viewer)
```

Leitura do `selected-pair.route`:

| route | significado |
|---|---|
| `host -> host` | P2P direto na LAN. Ideal. |
| `srflx -> srflx` | P2P pela Internet via STUN. OK. |
| `relay -> …` / `… -> relay` | Passou por um TURN. |
| `sem par ICE nomeado` + `iceconnectionstatechange` parando em `checking`/`failed` | **A rede bloqueou o P2P.** Na mesma LAN isso costuma ser candidato `host` como `mdns` que não resolve + roteador sem hairpin. Fora da LAN, é NAT simétrico → precisa de TURN. |

Se `track-in` aparece mas a tela não pinta → problema de render/autoplay, não de
rede.

## Depois do diagnóstico

Remover esta instrumentação ou mantê-la atrás do flag, conforme o que a causa
exigir. A branch não deve ir para uma release como está.
