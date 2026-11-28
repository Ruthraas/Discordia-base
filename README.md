# Screen Share

Aplicativo para Windows e Linux para compartilhar uma janela ou a tela inteira em grupos privados. A entrada é feita por e-mail e senha, sem câmera, chamada de voz ou VPN adicional.

## Baixar

A versão atual é a `0.8.2`. Baixe `Screen-Share-Setup-0.8.2.exe` em:

https://github.com/Ruthraas/Screen-Share/releases/latest

O instalador já contém tudo o que o usuário precisa. Não é necessário instalar Node.js nem configurar o projeto.

## Linux (x86-64)

Gere o AppImage com `npm ci` e `npm run dist:linux`. O arquivo fica em `release/`.
Para abri-lo, marque-o como executável e execute-o. O AppImage usa FUSE 2. Se ele não estiver disponível, execute `./Screen-Share-0.8.2-x86_64.AppImage --appimage-extract-and-run`.

No X11, escolha a fonte dentro do aplicativo. No Wayland, clique em **Iniciar transmissão** e escolha a fonte no seletor do sistema. O Wayland requer PipeWire e um portal de captura compatível com o ambiente gráfico. A versão Linux transmite vídeo. A captura do áudio do computador e o controle remoto estão disponíveis no Windows.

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

```powershell
npm install
npm start
```

Configuração do serviço de contas: [docs/FIREBASE.md](docs/FIREBASE.md).

Notas da versão: [docs/releases/0.8.2.md](docs/releases/0.8.2.md).

Plano futuro (não implementado) de mover o banco para São Paulo: [docs/FIRESTORE-BRASIL.md](docs/FIRESTORE-BRASIL.md).
