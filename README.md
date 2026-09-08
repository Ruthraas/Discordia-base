# Screen Share

Aplicativo Windows minimalista para compartilhar uma janela ou a tela inteira em grupos privados. A entrada é feita por e-mail e senha, sem câmera, chamada de voz ou VPN adicional.

## Baixar

A versão atual é a `0.7.0`. Baixe `Screen-Share-Setup-0.7.0.exe` em:

https://github.com/Ruthraas/Discordia/releases/latest

O instalador já contém tudo o que o usuário precisa. Não é necessário instalar Node.js nem configurar o projeto.

## Como usar

1. Abra o Screen Share e entre ou crie sua conta.
2. Teste sua Internet na própria tela de entrada.
3. Crie um grupo ou cole o convite enviado por um amigo.
4. Escolha `Compartilhar tela`, a fonte, o áudio e a qualidade.
5. Quem estiver no grupo pode assistir em foco, multitelas ou tela cheia.

O proprietário pode editar ou apagar o grupo diretamente na barra do espaço.

## Aparência e perfil

Antes de entrar, é possível ajustar clareza, granulação e tamanho do texto. As mesmas opções continuam disponíveis nas configurações internas. O perfil permite alterar nome, bio e cor do avatar.

## Conexão

Contas, grupos, convites e presença usam o serviço online configurado para o Screen Share. Vídeo e áudio procuram uma conexão direta entre os participantes. O modo automático ajusta a transmissão quando a Internet oscila.

O diagnóstico informa, em linguagem simples, se a Internet está respondendo e mede a transmissão quando houver uma tela ativa.

## Desenvolvimento

```powershell
npm install
npm start
```

Configuração do serviço de contas: [docs/FIREBASE.md](docs/FIREBASE.md).

Preparação do banco em São Paulo: [docs/FIRESTORE-BRASIL.md](docs/FIRESTORE-BRASIL.md).

Notas da versão: [docs/releases/0.7.0.md](docs/releases/0.7.0.md).

