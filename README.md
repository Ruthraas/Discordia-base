# Screen Share

Aplicativo Windows minimalista para compartilhar uma janela ou a tela inteira dentro de um grupo privado, sem câmera ou chamada de voz.

O novo modo **Internet** usa contas Firebase por e-mail/senha e não exige Radmin. Para ativá-lo, siga o [passo a passo do Firebase](docs/FIREBASE.md). O modo local mantém as contas antigas por nome e senha. A integração online requer a configuração do seu projeto; não está ativa no instalador já publicado.

## Download para os amigos

Envie aos seus amigos somente este link:

```text
https://github.com/Ruthraas/Discordia/releases/latest
```

Na página, a pessoa baixa o instalador `Screen-Share-Setup-0.5.2.exe`. Ela não precisa receber a pasta do projeto, criar `.env`, instalar Node.js nem executar comandos.

A versão `0.3.0` introduziu a atualização automática. Quem já a possui receberá a `0.5.2` dentro do próprio aplicativo, com progresso do download e a opção **Reiniciar e instalar**.

## Novidades da versão 0.5.2

Esta release refina a marca Screen Share, moderniza a tela de login e deixa a atmosfera (clareza, granulação e tipografia) ajustável antes da autenticação. O modo Internet com Firebase continua disponível. [Leia as notas da versão](docs/releases/0.5.2.md).

- convite inteligente `discordia://` com IP Radmin e grupo em um único link, QR Code e entrada automática depois do login;
- histórico de servidores com favoritos;
- diagnóstico de latência, oscilação, falhas de resposta e estado das conexões WebRTC, com exportação em JSON;
- qualidade automática que altera bitrate e FPS separadamente para cada pessoa assistindo;
- volume e mute por transmissão, mute global, Picture-in-Picture e layouts para 1, 2, 4 ou 6 telas;
- gravação local em WebM somente após autorização de quem está transmitindo;
- anotações compartilhadas sobre as transmissões;
- controle remoto opcional para tela inteira, com pedido explícito, autorização por sessão e encerramento com `Esc`;
- convites revogáveis, temporários e com limite de usos;
- remoção, bloqueio e desbloqueio de integrantes por administradores;
- notificações de novas transmissões e atalhos globais;
- atualização do Electron e auditoria das dependências sem vulnerabilidades conhecidas.

Atualize anfitrião e convidados. [Leia as notas da versão e os limites](docs/releases/0.5.2.md).

O teste HTTP mede respostas ao anfitrião e não determina sozinho a capacidade para 1080p60. O controle remoto é experimental, depende das permissões do Windows e fica limitado a telas inteiras; use Ctrl+Shift+X no anfitrião para revogar imediatamente. A gravação exige autorização e salva em WebM diretamente no disco. Desenhos desaparecem em 15 segundos; o apontador desaparece ao ficar parado.

Para verificar o projeto: npm test valida o servidor e as regras; npm run test:collaboration conecta duas janelas com transmissão sintética, gravação real em WebM e autorização/revogação de controle sem enviar comandos ao desktop.

## Correção da versão 0.4.2

- convites agora aceitam letras minúsculas, espaços, hífen e texto copiado junto do código;
- o botão de convite usa o clipboard nativo do aplicativo no Windows;
- mensagens de erro distinguem código inexistente de conexão com o servidor errado;
- códigos de convite existentes continuam válidos.

## Refinamento visual da versão 0.4.1

- retorno à paleta preta/cinza com verde suave do Discordia original;
- grupos organizados como workspaces em uma sidebar vertical;
- modo compacto inspirado em navegadores minimalistas, reduzindo a sidebar a uma faixa de ícones;
- palco maior, superfícies discretas, cantos menores e menos peso visual;
- todas as modalidades de transmissão, grupos e personalização da versão 0.4.0 foram preservadas.

## Novidades da versão 0.4.0

- interface completamente redesenhada como um estúdio de transmissão, com navegação e ações no topo;
- bolhas animadas mostrando quem está conectado e quem está ao vivo;
- áudio do computador opcional durante o compartilhamento no Windows;
- quatro perfis de qualidade: automática, 720p30, 1080p30 e 1080p60;
- controle de bitrate e adaptação do WebRTC às condições de cada conexão;
- modo foco e modo multitelas, com até seis transmissões simultâneas;
- controles para destacar, minimizar, restaurar, fechar e colocar cada transmissão em tela cheia;
- edição e exclusão de grupos pelo proprietário;
- cores de destaque e fundo personalizáveis;
- intensidade da textura granulada configurável;
- reconexão progressiva, recuperação de conexões WebRTC, fila de candidatos ICE e heartbeat do servidor.

## Passo a passo completo com o Radmin VPN

O Discordia não depende de servidor do Google, STUN, TURN ou nuvem. Os computadores conversam pela LAN virtual criada pelo Radmin VPN.

Não existe um anfitrião fixo ou uma conta especial. **Qualquer pessoa da rede Radmin pode hospedar**: basta clicar em **Hospedar neste PC** e enviar o próprio IP Radmin aos demais. Cada anfitrião mantém suas próprias contas e grupos no próprio computador.

### 1. Preparar a rede Radmin

No computador que será o anfitrião:

1. Instale e abra o Radmin VPN.
2. Clique em **Criar rede**.
3. Escolha um nome e uma senha para a rede Radmin.
4. Envie o nome e a senha dessa rede ao seu amigo.

No computador do amigo:

1. Instale e abra o Radmin VPN.
2. Clique em **Entrar em rede**.
3. Digite exatamente o nome e a senha enviados pelo anfitrião.
4. Aguarde até os dois computadores aparecerem online na lista.

Antes de abrir o Discordia, clique com o botão direito no computador anfitrião dentro do Radmin e use **Ping**. Se o ping responder, a LAN virtual está funcionando.

### 2. Iniciar o servidor no computador anfitrião

1. Instale e abra o `Screen-Share-Setup-0.5.2.exe`.
2. Na tela inicial, escolha **Hospedar neste PC**.
3. O Discordia localizará o adaptador Radmin e mostrará algo como `Servidor ativo em 26.123.45.67:3210`.
4. Se o Firewall do Windows perguntar, permita o Discordia na rede usada pelo Radmin. Não é necessário desligar o firewall.
5. Envie somente o IP `26.x.x.x` mostrado pelo Discordia ao seu amigo. Não envie `http://` nem precisa escrever `:3210`.

Na primeira vez, o anfitrião precisa clicar em **Hospedar neste PC**. O Discordia grava esse computador como anfitrião; nas próximas aberturas ele tentará iniciar o servidor automaticamente quando o Radmin estiver conectado.

### 3. Criar a conta do anfitrião

1. O IP do próprio anfitrião já ficará preenchido.
2. Clique em **Criar conta**.
3. Escolha um nome de usuário e uma senha com pelo menos seis caracteres.
4. Entre no aplicativo, crie um grupo e clique em **Copiar convite**.

### 4. Conectar o computador do amigo

1. Instale e abra o mesmo `Screen-Share-Setup-0.5.2.exe`.
2. Escolha **Entrar em um servidor**.
3. No campo **IP do anfitrião no Radmin**, digite o IP `26.x.x.x` recebido.
4. Clique em **Criar conta** e escolha o próprio nome de usuário e senha.
5. Dentro do aplicativo, clique no botão `+`, cole o código de convite do grupo e entre.

As contas são criadas no servidor do anfitrião. Portanto, cada amigo deve fazer o cadastro enquanto o Discordia do anfitrião estiver aberto.

### 5. Compartilhar e assistir

1. Qualquer integrante do grupo pode clicar em **Compartilhar tela**.
2. Escolha **Tela inteira** ou **Janelas** e selecione a miniatura desejada.
3. Escolha a qualidade. O modo **Auto** permite até Full HD a 60 fps e deixa o WebRTC adaptar o envio à conexão; os outros modos fixam limites mais econômicos ou mais nítidos.
4. Ative **Áudio do computador** se quiser transmitir também o som do Windows.
5. Clique em **Iniciar transmissão**.
6. Os outros integrantes verão a bolha da pessoa e o card marcados como transmissão ao vivo.
7. Use **Foco** para assistir uma transmissão ou **Multitelas** para acompanhar até seis ao mesmo tempo.
8. Em cada tela é possível destacar, minimizar, restaurar, abrir em tela cheia ou parar de assistir.
9. Use **Parar transmissão** quando terminar.

## Atualizações automáticas pelo GitHub

As Releases públicas de `Ruthraas/Discordia` são a fonte oficial de atualização. O Radmin continua sendo usado somente para contas, grupos, presença e transmissão de tela; ele não distribui instaladores.

Para publicar uma versão futura:

1. Altere a versão em `package.json` e `package-lock.json`. O comando `npm.cmd version patch` faz isso e cria o commit e a tag automaticamente.
2. Envie o commit e a tag com `git push --follow-tags`.
3. O workflow `.github/workflows/release.yml` gera o instalador no Windows e cria a GitHub Release.
4. O workflow envia os três arquivos exigidos pelo atualizador: o `.exe`, o `.blockmap` e o `latest.yml`.
5. Quem já tem o Discordia instalado recebe a nova versão dentro do próprio aplicativo.

Exemplo para passar de `0.5.1` para `0.5.2`:

```powershell
npm.cmd version patch
git push --follow-tags
```

Não apague o `latest.yml` nem o `.blockmap` de uma Release: eles permitem que o aplicativo encontre e valide a atualização.

## Se não conectar

Confira nesta ordem:

1. Os dois computadores aparecem online dentro da mesma rede do Radmin VPN.
2. O ping do Radmin para o anfitrião responde.
3. O anfitrião clicou em **Hospedar neste PC** e recebeu a mensagem de servidor ativo.
4. O amigo digitou o IP Radmin do anfitrião, e não o próprio IP.
5. O Discordia está permitido no Firewall do Windows do anfitrião.
6. A porta `3210` não está sendo usada por outro programa.
7. O computador anfitrião continua com o Discordia aberto.

Se o IP Radmin do anfitrião mudar, clique novamente em **Hospedar neste PC** e envie o novo IP aos amigos.

O computador anfitrião precisa permanecer ligado e com o Discordia aberto. O próprio suporte do Radmin recomenda que todos estejam na mesma rede virtual e que o aplicativo anfitrião esteja liberado no firewall.

As contas e os grupos ficam no computador anfitrião, em `%APPDATA%\Discordia\server`. As senhas são derivadas com `scrypt` e salt individual; não são armazenadas em texto puro.

## Recursos

- cadastro e login somente com usuário e senha;
- grupos privados com código de convite;
- presença online;
- seleção visual entre tela inteira e janelas abertas;
- áudio do computador opcional no Windows;
- qualidade ajustável até 1920 × 1080 a 60 fps;
- várias pessoas podem transmitir simultaneamente;
- visualização simultânea de até seis transmissões;
- modos foco, multitelas, minimizado e tela cheia;
- edição e exclusão de grupos pelo proprietário;
- cores e granulação personalizáveis;
- vídeo WebRTC direto pela rede Radmin;
- reconexão automática com recuperação de conexão;
- servidor embutido no mesmo `.exe`;
- atualização automática por GitHub Releases;
- tema minimalista personalizável com textura granulada e abertura animada.

## Desenvolvimento

É necessário Node.js 20 ou mais recente.

```powershell
npm.cmd install
npm.cmd run dev
```

O comando inicia um servidor de desenvolvimento em `127.0.0.1:3210` e abre o aplicativo. Na tela de login, clique em **Usar localhost**.

Para gerar o ícone e o instalador:

```powershell
npm.cmd run icon
npm.cmd run dist
```

O instalador será criado dentro da pasta `release`.

## Limites da versão atual

- O armazenamento usa um arquivo JSON, adequado para grupos pequenos.
- Cada espectador recebe uma conexão direta; o upload do transmissor cresce conforme mais amigos assistem.
- A transmissão não inclui microfone ou câmera. O áudio compartilhado é somente o áudio do computador e pode ser desligado antes de iniciar.
- A captura direta de áudio do computador desta versão é destinada ao Windows.
- O instalador sem certificado pode exibir o aviso de “Editor desconhecido” do Windows.
