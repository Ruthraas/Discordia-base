# Screen Share

Compartilhe uma janela ou a tela inteira em grupos privados no Windows e no Linux. A entrada é feita por e-mail e senha, sem câmera, chamada de voz ou VPN adicional.

## Baixar

A versão atual é a `0.8.2`. Baixe `Screen-Share-Setup-0.8.2.exe` em:

https://github.com/Ruthraas/Discordia-base/releases/latest

O instalador já contém tudo o que o usuário precisa. Não é necessário instalar Node.js nem configurar o projeto.

## Linux (x86-64)

Gere o AppImage com `npm ci` e `npm run dist:linux`. O arquivo fica em `release/`.
Para abri-lo, marque-o como executável e execute-o. O AppImage usa FUSE 2. Se ele não estiver disponível, execute `./Screen-Share-0.8.2-x86_64.AppImage --appimage-extract-and-run`.

No X11, escolha a fonte dentro do aplicativo. No Wayland, clique em **Iniciar transmissão** e escolha a fonte no seletor do sistema. O Wayland requer PipeWire e um portal de captura compatível com o ambiente gráfico. A versão Linux transmite vídeo. A captura do áudio do computador está disponível no Windows. O controle remoto está desativado nesta versão.

## Como usar

1. Abra o Screen Share e entre ou crie sua conta.
2. Teste sua Internet na própria tela de entrada.
3. Crie um grupo ou cole o convite enviado por um amigo.
4. Escolha `Compartilhar tela`, a fonte, o áudio e a qualidade.
5. Quem estiver no grupo pode assistir em foco, multitelas ou tela cheia.

O proprietário pode editar ou apagar o grupo diretamente na barra do espaço.

## Aparência e perfil

Nas configurações internas é possível ajustar cores, ruído visual, tamanho do texto e curvas dos painéis. O perfil permite alterar nome, bio, foto e cor do avatar.

## Conexão

Contas, grupos, convites e presença usam o serviço online configurado para o Screen Share. Vídeo e áudio procuram uma conexão direta entre os participantes. O modo automático ajusta a transmissão quando a Internet oscila.

O diagnóstico informa, em linguagem simples, se a Internet está respondendo e mede a transmissão quando houver uma tela ativa.

## Desenvolvimento

Use Node.js 22, a versão usada no CI.

```sh
npm ci
npm start
```

- `npm test` executa os testes automatizados.
- `npm run test:webrtc` verifica vídeo e recuperação entre dois clientes em uma sessão gráfica.
- `npm run dist` gera o instalador no Windows. `npm run dist:linux` gera o AppImage no Linux.
- `client/` contém a interface, o WebRTC e o cliente Firebase. `electron/` contém a integração com o sistema. `firebase/` contém as regras do banco. `tests/` contém os testes automatizados.
- O GitHub Actions testa e empacota Windows e Linux nos PRs para `main`. Tags `v*` compatíveis com `package.json` publicam os dois pacotes e os metadados de atualização na mesma release.

Configuração do serviço de contas: [docs/FIREBASE.md](docs/FIREBASE.md).

Notas da versão: [docs/releases/0.8.2.md](docs/releases/0.8.2.md).

Plano futuro (não implementado) de mover o banco para São Paulo: [docs/FIRESTORE-BRASIL.md](docs/FIRESTORE-BRASIL.md).

O [guia original](docs/guia-original.txt) registra os pedidos de interface e conexão que deram origem ao projeto.
