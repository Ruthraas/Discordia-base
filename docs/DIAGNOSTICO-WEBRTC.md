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
4. **Enquanto o tile ainda estiver em "Conectando ao palco…"** (não depois de
   desistir), em cada PC: menu **Diagnóstico** (ou `Ctrl+Shift+D`) → **Exportar
   diagnóstico**. Salva um JSON.
5. Mandem os **dois** JSON (o de quem transmite e o de quem assiste).

Enquanto uma conexão não fecha, um amostrador grava os pares de candidatos ICE
a cada 2 s no trace (evento `ice-probe`). O que importa em cada par:

- `requestsSent > 0` e `responsesReceived === 0` em **todos** os pares →
  as checagens ICE saem e **nada responde** → firewall ou isolamento de
  clientes no Wi-Fi. **Não é** problema de TURN nem de código.
- `state: "succeeded"` em algum par → a rota existe; o problema é adiante.

### Teste de rede paralelo (decisivo)

Nos 2 PCs, na mesma rede:

```powershell
ipconfig                 # anota o IPv4 de cada um
ping <ip-do-outro-pc>    # do outro PC
```

- `ping` falha → bloqueio na rede (isolamento de AP ou firewall). WebRTC P2P
  não tem chance; nem TURN resolve isso entre os dois na mesma LAN.
- `ping` responde mas o vídeo não conecta → bloqueio específico de UDP
  (firewall do `electron.exe`). Libere o app no Windows Defender Firewall
  (perfil Rede privada) nos dois PCs e repita.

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
