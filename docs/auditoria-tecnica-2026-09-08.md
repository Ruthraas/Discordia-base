# Presente de cortesia — Auditoria técnica

> **DOCUMENTO HISTÓRICO — instantâneo de 08/09/2026, superado.**
> As pendências abaixo já foram resolvidas: presença resiliente e tela cheia
> (0.7.8), modularização de `firebase-client.js` em `internet-socket.cjs` /
> `group-service.cjs` / `database-http.cjs` (0.7.9), recuperação WebRTC e teto de
> `RTCPeerConnection` (0.7.10–0.7.11), remoção do modo antigo / T5c e redesenho do
> login (0.8.0). O repositório foi renomeado para `Screen-Share`. Mantido apenas
> como registro do diagnóstico original. Estado atual: `README.md` e
> `docs/releases/`.

**Screen Share · 08/09/2026, ~01h30**
Branch: `fix/presenca-e-limpeza` (na época: não mergeada, não pushed)

---

## 1. Contexto e escopo

App Electron/Windows de compartilhamento de tela em grupos privados.
Backend: **Firebase** — Auth (e-mail/senha) + **Realtime Database** para
grupos, convites, presença e sinalização WebRTC. Vídeo e áudio vão **direto
entre os participantes** por WebRTC; o banco só guarda sinalização.

Depois de muitas releases de correção pontual (0.5.x → 0.7.7), o fluxo
essencial quebrava de forma repetitiva. O objetivo do trabalho foi tornar
**confiável** o caminho:

> logar → criar grupo → enviar convite → quem tem o código entra e
> **aparece na lista de presença de todos** → compartilhar tela (com áudio
> da janela) nas qualidades 720p / 1080p e 30 / 60 fps.

E, junto, sanear o que estava desatualizado para o trabalho não regredir de
novo.

---

## 2. Diagnóstico

Feito lendo praticamente todo o código-fonte + duas auditorias focadas
(inventário de desatualização; auditoria de presença / WebRTC / testes).

### 2.1 Bugs

| # | Sintoma | Causa-raiz |
|---|---|---|
| **A** | Convidado entra, **todos o veem**, mas os que já estavam na sala somem da lista — inclusive de si mesmos. Sem aparecer na lista, não há botão "ASSISTIR", logo não dá para ver a tela nem testar qualidade. | **`InternetSocket` (`client/firebase-client.js`) perdia a presença para sempre a cada oscilação do Realtime Database.** O RTDB oscila o tempo todo (troca de rede, Wi-Fi, PC voltando do sleep, renovação de token, timeout de proxy/NAT a cada ~60 s ocioso). Em toda oscilação o servidor executa o `onDisconnect().remove()` registrado e **apaga o nó de presença** daquela pessoa. Ao reconectar, `join()` fazia curto-circuito na primeira linha (`if (this.room === id) return;`), porque o evento `offline` nunca limpava `this.room`. Resultado: a presença **nunca era regravada** e o `onDisconnect` (que é *one-shot*) **nunca re-armado**. Quem acabou de entrar tinha presença "fresca" e aparecia por alguns segundos; quem já tinha sofrido um blip, não. |
| **B** | "Sem permissão. Confira as regras do Realtime Database…" ao criar grupo. | **Já corrigido** em releases anteriores (`e74532f`, `dd7e282`, `4561651`, `fa532d8`): as regras exigem a membership gravada **antes** de o convidado ler `rooms/$id`; o `requestGroupOverRest` foi reordenado e o fallback REST passou a autenticar com o ID token do Firebase. Mantido no escopo só como *regression guard*. |
| **C** | Botão "Tela cheia" funciona na transmissão de terceiros, **não na própria prévia**. | Duas coisas somadas em `client/app.js`: (1) `renderStreamGrid` fazia `tile.className = …` **incondicionalmente a cada render** (~2 s), apagando a classe `theater-fullscreen` do fallback; (2) `requestFullscreen()` no `<article>` da prévia local é recusado por alguns builds Windows/Electron, e o `catch {}` **vazio** escondia o motivo. Tiles remotos entram em fullscreen **nativo** (que não depende de classe) e por isso sobrevivem ao re-render. |

### 2.2 Fragilidades correlatas confirmadas na auditoria

- **`renderPresence` "pisca"**: `this.members` e `this.presence` são atualizados
  por dois listeners independentes; enquanto um chega atrasado, o gate
  `if (!this.members[id]) continue;` derruba participantes válidos da lista, e
  o handler de `presence` no `app.js` **substitui `state.participants`
  inteiro**, chegando a derrubar conexões WebRTC ativas.
- **`close(4001)` (multi-sessão)** usava relógio local (`Date.now()` da
  construção do socket). Com clock skew entre duas máquinas do mesmo usuário,
  cada uma julga a outra "mais antiga" e as duas ficam em **loop de
  login/logout**.
- **`synchronizeSession`** chamava `clearActiveGroup()` (para de compartilhar,
  para de assistir, esconde a sala) sempre que `groups()` perdia o grupo ativo
  — e `groups()` devolve `null` para o grupo em qualquer `PERMISSION_DENIED`
  transitório (token expirando, corrida de regras logo após entrar). Ou seja:
  **um blip de auth durante uma reconexão te expulsava da sala.**
- **Recuperação WebRTC sem estado terminal**: com STUN-only e NAT
  simétrico/bloqueado, `schedulePeerRecovery` re-arma para sempre a cada 5 s e
  o tile fica em "Conectando ao palco…" indefinidamente, sem mensagem de "não
  foi possível conectar".
- **STUN-only, sem TURN** (confirmado em `firebase-client.js` e em
  `app.js` `DEFAULT_ICE_SERVERS`): qualquer par onde nenhum lado consegue uma
  rota server-reflexive alcançável (NAT simétrico, UDP bloqueado, CGNAT↔CGNAT)
  **não conecta o vídeo**, mesmo com o Firebase online.
- **CI rodava quase só código morto**: dos 18 testes, 5 exercitavam o servidor
  local aposentado; um regression em `firebase-client.js` ou na sinalização
  Firebase-mode passava verde.

---

## 3. O que foi feito

Branch `fix/presenca-e-limpeza`, 3 commits.

```
1f74b4f  docs: atualiza guias para o modo Internet
8f0560e  build: versão em fonte única e remoção do modo Radmin/servidor local
b647bd3  fix: mantém presença após reconexão e corrige tela cheia da prévia
```

### 3.1 `b647bd3` — Correções

#### BUG A — presença resiliente a reconexão · `client/firebase-client.js`

- **Novo método `enterPresence()`**: regrava o nó de presença **e** re-arma o
  `onDisconnect().remove()`. Idempotente — seguro chamar na entrada e de novo
  a cada reconexão ou troca de compartilhamento.
- Chamado em **três pontos**:
  1. `join()` no fast-path (`this.room === id`) — antes era um `return` seco.
  2. no callback de reconexão dentro de `start()` (`connected` volta a `true`).
  3. no `handle()` de `share-started` / `share-stopped` — agora guarda
     `this.shareState` e faz **`set` completo** da presença, em vez de um
     `update` parcial que omitia `username`/`started` e **falhava na
     validação** das regras contra um nó recém-apagado.
- `leave()` passa a limpar `this.shareState`.
- **`renderPresence()` → `summarizePresence()` puro** em `client/advanced.js`
  (módulo UMD, testável em Node como os demais helpers):
  - não zera a lista quando o snapshot de `members` ainda não chegou —
    usa o `username` que vem no próprio payload de presença;
  - `close(4001)` só dispara se a sessão concorrente for uma **instância
    diferente** *e* claramente mais nova (**margem de 10 s** → tolera clock
    skew entre duas máquinas do usuário).
- Coberto por 4 casos novos em `tests/advanced.test.js`.

#### BUG C — tela cheia da prévia · `client/app.js`

- `renderStreamGrid` deixa de fazer `tile.className = …`; usa `classList.add` /
  `classList.toggle`, preservando `theater-fullscreen`. Um tile em modo teatro
  também não fica mais `hidden` num flap de presença.
- `toggleStreamFullscreen`:
  - para de engolir o erro — chama `recordClientError(error, 'tela cheia')`;
  - para a **prévia local**, pede `requestFullscreen` no elemento `<video>`
    (aceito de forma confiável no Electron) em vez do `<article>`; tiles
    remotos continuam com fullscreen do `<article>` (mantém a camada de
    anotação visível);
  - uma única chamada de `requestFullscreen` mantém a *transient activation*
    do clique válida; o modo teatro é só o último recurso e agora **sobrevive
    aos re-renders**.

#### Hazard de reconexão · `client/app.js`

- `synchronizeSession` **não chama mais `clearActiveGroup()`** quando um
  `PERMISSION_DENIED` transitório derruba a sala ativa de `groups()`. A sala
  fica aberta; uma exclusão real continua chegando como `group-deleted` (do
  listener de `rooms/$id`).

### 3.2 `8f0560e` — Infra e saneamento

#### Fonte única de versão (era ~11 literais espalhados)

- **`scripts/build-firebase.js`** (novo): usa a API do esbuild e injeta
  `--define:__APP_VERSION__` lido do `package.json`. `firebase-client.js` usa
  `APP_VERSION` no `recordAppLog` (o bundle não tem acesso ao `package.json`
  em runtime).
- **`scripts/sync-version.js`** (novo): reescreve os textos de versão em
  `client/index.html`, `client/app.js`, `README.md` e `docs/FIREBASE.md`.
- Amarrado em `prebuild:firebase`, `pretest` e no hook `npm version`.
- Bumpar versão = editar `package.json` (ou `npm version <x>`) e a propagação
  é automática.

#### Remoção do modo Radmin / servidor local

A UI já dizia "MODO ANTIGO — Indisponível nesta versão" e **nada tornava
aquela tela alcançável** (`preload.js` não expõe `startServer`/`getRadminInfo`;
`boot()` força `internet`). O `server/` também nunca era empacotado.

Apagados:
- `server/` (server.js, store.js, auth.js, consent.js, data/.gitkeep)
- `electron/host-server.js`
- `.env.example`
- 8 testes de código morto: `auth.test.js`, `consent.test.js`, `store.test.js`,
  `host-server.test.js`, `network-address.test.js`, `integration.test.js`,
  `packaged-host-smoke.js`, `collaboration-smoke.js`

`package.json`:
- removidos os scripts `server`, `dev`, `test:collaboration`
  (+ `pretest:collaboration`), `dist:portable` (+ `predist:portable`)
- removidas as dependências `ws`, `concurrently`, `wait-on`
- `package-lock.json` sincronizado (`npm install` — 20 pacotes a menos)
- `build.files`: removido o exclude `!electron/host-server.js` (arquivo já não
  existe)

`client/index.html`:
- CSP `connect-src` **sem `http:` e `ws:`** — só eram usados pelos caminhos
  mortos do servidor local (`fetch(state.serverUrl + …)` / `new WebSocket(…)`).
  Restou `'self'` + os hosts HTTPS/WSS do Firebase.

`.gitignore`: removidas as regras órfãs `server/data/*.json` e
`server/data/*.tmp`.

**Resultado dos testes:** 18 → **10**, todos cobrindo código vivo
(≈990 ms → ≈100 ms). O portão de CI (`npm test` antes do `dist`) deixa de ser
majoritariamente código morto.

### 3.3 `1f74b4f` — Documentação

- **`docs/FIREBASE.md`**: botão **"CONTINUAR"** (era "ENTRAR PELA INTERNET");
  TURN no lugar de "modo local/Radmin" como alternativa para redes bloqueadas;
  seção de limitações reescrita sem referência ao modo antigo; versão
  sincronizada.
- **`docs/FIRESTORE-BRASIL.md`**: aviso no topo — **"PLANO NÃO IMPLEMENTADO"**
  (não existe código de Firestore no projeto; o RTDB é us-central e a região
  não muda depois de criada).
- **`README.md`**: versão atual; Firestore-Brasil rebaixado de passo de setup a
  "plano futuro".
- **`docs/releases/0.5.0.md`**: título "Screen Share" como os demais.

---

## 4. O que **não** foi tocado (de propósito)

| Item | Motivo |
|---|---|
| Esquema de protocolo `discordia://` | Trocar quebra todo convite já enviado e o registro de OS nos clientes instalados. |
| `appId com.discordia.app` | Windows trataria a próxima build como outro app → quebra auto-update, install per-user e o caminho de `userData` (gravações, secrets). |
| Chaves `localStorage discordia-*` (tema, layout, sessão) | Renomear reseta as preferências e desloga todo usuário sem ganho real. |
| Repo `Ruthraas/Discordia` + `publish` do electron-updater | Renomear o repo quebra o feed de update dos clientes já instalados. |
| Símbolos internos (`window.discordiaDesktop`, `DiscordiaFirebase`, env `DISCORDIA_*`) | Puro custo de churn. |
| `guia.txt` | Arquivo de trabalho pessoal do Arthur, com uma **edição não-commitada** (typo `granulação` → `granulaçãow` e a última linha sem `\n`). Deixado exatamente como estava. |
| `database-debug.log` | Já ignorado por `*.log`; leftover inofensivo de um `firebase emulators`. |
| Ramos mortos de Radmin em `client/app.js` e `client/index.html` | Ver seção 5 (T5c). |

---

## 5. Pendências

| Prioridade | Item | Nota |
|---|---|---|
| **1** | **Teste manual do caminho feliz** | Portão de aceitação real do BUG A/C — antes de qualquer release. Roteiro na seção 6. |
| 2 | **T5c — remoção dos ramos mortos de Radmin** em `client/app.js` (`detectRadmin`, `hostOnThisComputer`, `copyHostIp`, `rememberServer`/`readRecentServers`/`renderRecentServers`, todos os `!state.internet`, `state.radminIp`, `state.isHost`, chaves `localStorage discordia-session`/`-host-mode`/`-recent-servers`, import de `serverUrlFromRadminIp`) e `client/index.html` (`#connection-choice`, campo server-url, `#radmin-status`, `#local-ip-button`, `#recent-servers`, `#host-status-card`, rótulos "MODO ANTIGO"); mover `serverIpForDisplay` para util e apagar `client/network-address.js` | Casa com o **redesenho da tela de login** que o Arthur pediu no `guia.txt` (login único e minimalista, config de tema antes de logar). Merece um pass focado. `tests/ui-smoke.js` ajusta junto (hoje ainda clica `#join-mode-button` e assere convite Radmin `discordia://join?host=26.x`). |
| 2 | **Teste de estado do `InternetSocket`** (offline→open, re-arme do onDisconnect, `share-started` sobrevivendo à reconexão) | Precisa de emulador Firebase (`firebase.json` já tem o bloco `emulators`) ou de um pequeno refactor para injeção de dependências. A lógica pura de presença já está coberta em `tests/advanced.test.js`. |
| 3 | **Estado terminal de "não conectou"** na recuperação WebRTC | Após N tentativas, mostrar ao usuário que a rede exige TURN, em vez de "Conectando…" para sempre. |
| **Arthur** | **Servidor TURN** (coturn próprio ou serviço) | Bloqueio real de conectividade em CGNAT / NAT simétrico. Fora deste trabalho — decisão de custo. |
| Arthur | `npm outdated` real → avaliar bump de `electron` (44 → 45/46), `firebase` (12.x minor), `esbuild` | Requer rodar `npm outdated` na máquina. |
| Arthur | `guia.txt` — reverter ou commitar o typo | — |
| Arthur | Pasta `release/` (~1,4 GB de instaladores 0.1.0–0.7.0 + `zip.zip`) no disco | Git-ignorada; pura ocupação de disco. |

---

## 6. Verificação

### Automática

```powershell
npm test          # 10/10 — helpers (inclui presença), gravação, controle remoto
npm run test:ui   # smoke Electron — app sobe, tira screenshots em artifacts/
```

### Manual — caminho feliz (o que importa), **2 contas em 2 PCs**

1. Logar nos dois → 1º cria grupo → **COPIAR CONVITE** → 2º cola e entra.
2. **Confirmar que os dois aparecem na lista de presença de ambos.**
3. Num dos PCs: desligar o Wi-Fi ~15 s e religar.
   **Confirmar que ninguém sumiu da lista** (era exatamente aqui que quebrava).
4. Repetir o passo 3 enquanto um está compartilhando — a transmissão tem que
   sobreviver à oscilação e continuar listada como "ao vivo".
5. Compartilhar **janela** com áudio; testar 720p30 / 1080p30 / 1080p60.
   (Obs.: áudio de janela isolada no Windows costuma vir só ao compartilhar a
   **tela inteira** — o app já avisa quando a fonte inicia sem áudio.)
6. "Tela cheia" na transmissão do outro **e na própria prévia** (botão PRÉVIA
   aparece quando você está compartilhando).
7. Console do Firebase → RTDB → aba **Uso**: a presença não deve acumular nós
   órfãos após as reconexões.

### Se o vídeo não conectar entre redes diferentes

É esperado sem TURN (NAT simétrico / CGNAT). Não é regressão — ver pendência do
servidor TURN.

---

## 7. Estado do repositório

- Branch **`fix/presenca-e-limpeza`** — não mergeada, não pushed.
- **Sem** bump de versão, **sem** tag, **sem** `npm run dist`.
- Working tree limpa exceto `guia.txt` (edição pré-existente do Arthur).
- Clientes já instalados (0.7.7) convivem com este dev build no mesmo RTDB — o
  formato do nó de presença mudou de forma compatível (menos chaves quando não
  se está compartilhando; consumidores já tratam campos ausentes).
