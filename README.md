# Discordia

Aplicativo Windows minimalista para compartilhar uma janela ou a tela inteira dentro de um grupo privado. Não há e-mail, câmera nem chamada de voz: cada conta usa somente nome de usuário e senha.

## Download para os amigos

Envie aos seus amigos somente este link:

```text
https://github.com/Ruthraas/Discordia/releases/latest
```

Na página, a pessoa baixa `Discordia-Setup-0.3.0.exe`. Ela não precisa receber a pasta do projeto, criar `.env`, instalar Node.js nem executar comandos. Basta instalar o Discordia e o Radmin VPN.

Essa versão `0.3.0` é a instalação inicial com atualização automática. Depois dela, o próprio aplicativo consulta as versões publicadas no GitHub, mostra o progresso e oferece **Reiniciar e instalar**. Não será necessário mandar outro `.exe` manualmente.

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

1. Instale e abra o `Discordia-Setup-0.3.0.exe`.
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

1. Instale e abra o mesmo `Discordia-Setup-0.3.0.exe`.
2. Escolha **Entrar em um servidor**.
3. No campo **IP do anfitrião no Radmin**, digite o IP `26.x.x.x` recebido.
4. Clique em **Criar conta** e escolha o próprio nome de usuário e senha.
5. Dentro do aplicativo, clique no botão `+`, cole o código de convite do grupo e entre.

As contas são criadas no servidor do anfitrião. Portanto, cada amigo deve fazer o cadastro enquanto o Discordia do anfitrião estiver aberto.

### 5. Compartilhar e assistir

1. Qualquer integrante do grupo pode clicar em **Compartilhar tela**.
2. Escolha **Tela inteira** ou **Janelas**.
3. Selecione a miniatura desejada e confira o nome da fonte.
4. Clique em **Iniciar transmissão**.
5. Os outros integrantes verão o card **Transmitindo** ao lado do nome.
6. Clique em **Assistir** para abrir aquela transmissão no palco principal.
7. Use **Parar transmissão** quando terminar.

## Atualizações automáticas pelo GitHub

As Releases públicas de `Ruthraas/Discordia` são a fonte oficial de atualização. O Radmin continua sendo usado somente para contas, grupos, presença e transmissão de tela; ele não distribui instaladores.

Para publicar uma versão futura:

1. Altere a versão em `package.json` e `package-lock.json`. O comando `npm.cmd version patch` faz isso e cria o commit e a tag automaticamente.
2. Envie o commit e a tag com `git push --follow-tags`.
3. O workflow `.github/workflows/release.yml` gera o instalador no Windows e cria a GitHub Release.
4. O workflow envia os três arquivos exigidos pelo atualizador: o `.exe`, o `.blockmap` e o `latest.yml`.
5. Quem já tem o Discordia instalado recebe a nova versão dentro do próprio aplicativo.

Exemplo para passar de `0.3.0` para `0.3.1`:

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
- várias pessoas podem transmitir simultaneamente;
- cada integrante escolhe qual transmissão assistir;
- vídeo WebRTC direto pela rede Radmin;
- servidor embutido no mesmo `.exe`;
- atualização automática por GitHub Releases;
- tema preto/cinza com textura granulada e abertura animada.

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
- A transmissão inclui vídeo da tela, sem microfone, câmera ou áudio do computador.
- O instalador sem certificado pode exibir o aviso de “Editor desconhecido” do Windows.
