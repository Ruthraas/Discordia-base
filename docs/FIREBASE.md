# Screen Share sem Radmin — configuração do Firebase

## Publicar regras do painel administrativo

O painel de acompanhamento da versão 0.7.3 depende das regras presentes em `firebase/database.rules.json`. No computador do responsável pelo projeto, execute:

```powershell
npx firebase-tools login
npx firebase-tools deploy --only database --project screenshare-36bcf
```

A autenticação da CLI abre o navegador. Não coloque a senha da conta em arquivos ou comandos. Depois da publicação, somente a conta administradora definida nas regras poderá ler os registros reunidos; cada usuário pode gravar apenas os próprios eventos.

Este guia configura **contas por e-mail/senha, grupos, convites e sinalização** no Firebase. Áudio e vídeo seguem diretamente entre os computadores via WebRTC: não são gravados no banco nem enviados ao Firebase Storage.

O código já oferece o botão **ENTRAR PELA INTERNET**, mas ele só funciona depois de você criar o projeto, publicar as regras e preencher a configuração abaixo. Não criei uma conta ou projeto externo em seu nome.

## 1. Crie um projeto gratuito

1. Abra o [console do Firebase](https://console.firebase.google.com/) e entre com sua conta Google.
2. Clique em **Criar projeto**, escolha um nome e guarde o **ID do projeto**.
3. O Google Analytics é opcional; pode desativá-lo para manter a configuração simples.
4. Mantenha o plano **Spark**. Não vincule cartão/conta de faturamento e não faça upgrade para **Blaze**.

No Spark, exceder uma franquia pode interromper o serviço; não significa uso ilimitado. Vincular faturamento ao projeto muda essa condição. [Entenda os planos oficiais](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans).

## 2. Ative contas por e-mail e senha

1. No menu **Criação / Build → Authentication**, clique em **Começar**.
2. Em **Método de login / Sign-in method**, habilite **E-mail/senha**.
3. Não é necessário ativar login por link, telefone/SMS, Google ou autenticação anônima.
4. Em **Templates / Modelos**, você pode personalizar a mensagem de redefinição de senha.

No modo Internet, o usuário informa **nome, e-mail e senha ao cadastrar** e **e-mail e senha ao entrar**. O botão **Esqueci minha senha** usa o e-mail informado. O SDK mantém a sessão e renova os tokens; a senha não é salva pelo Discordia. O e-mail não é publicado na lista de integrantes. [Guia oficial de autenticação](https://firebase.google.com/docs/auth/web/start).

## 3. Crie o Realtime Database

1. Abra **Criação / Build → Realtime Database**. É o **Realtime Database**, não o Cloud Firestore.
2. Clique em **Criar banco de dados** e escolha a região disponível mais conveniente para seu grupo.
3. Selecione **modo bloqueado**. Não use modo de teste com leitura e escrita públicas.
4. Copie a URL exibida no painel, por exemplo:

   ```text
   https://seu-projeto-default-rtdb.firebaseio.com
   ```

   Algumas regiões usam `https://seu-projeto-default-rtdb.REGIAO.firebasedatabase.app`. Copie a URL real; não a adivinhe.

5. Abra a aba **Regras**, substitua o conteúdo pelo arquivo [firebase/database.rules.json](../firebase/database.rules.json) inteiro e clique em **Publicar**.

As regras negam acesso por padrão: integrantes leem apenas seus grupos; o proprietário administra o grupo; convites permitem entrada autenticada; cada mensagem de conexão identifica o remetente autenticado. Não troque as regras por `".read": true` / `".write": true`. A configuração pública abaixo não substitui as regras. [Como funcionam as regras](https://firebase.google.com/docs/database/security).

## 4. Registre um aplicativo Web

1. Na engrenagem, abra **Configurações do projeto → Geral → Seus aplicativos**.
2. Clique no ícone **Web (`</>`)** e dê o nome `Discordia Desktop`.
3. Não é necessário ativar Firebase Hosting.
4. Copie os valores do objeto `firebaseConfig` apresentado.
5. Abra [client/firebase-config.js](../client/firebase-config.js) e preencha:

   ```js
   window.DISCORDIA_FIREBASE_CONFIG = {
     apiKey: 'SUA_WEB_API_KEY',
     authDomain: 'seu-projeto.firebaseapp.com',
     projectId: 'seu-projeto',
     databaseURL: 'URL_REAL_DO_REALTIME_DATABASE',
     appId: 'SEU_APP_ID_WEB'
   };
   ```

Esses são dados de configuração **públicos**, incluídos no instalador. **Não** coloque JSON de conta de serviço, `private_key`, chave Admin SDK, senha ou credenciais pessoais no projeto. Não precisamos deles para essa integração.

Não copie os imports de CDN do exemplo do console: o aplicativo já compila o SDK para um arquivo local. O login atual é e-mail/senha, sem popup ou redirecionamento Google.

## 5. Abra o aplicativo

No PowerShell, dentro da pasta do projeto:

```powershell
npm.cmd install
npm.cmd start
```

O comando compila automaticamente o pequeno pacote de Firebase usado pelo aplicativo.

1. Clique em **ENTRAR PELA INTERNET**.
2. Abra **CRIAR CONTA** e cadastre nome, e-mail e senha.
3. Crie um grupo e clique em **COPIAR CONVITE**.
4. Seu amigo usa o mesmo aplicativo configurado, cria a própria conta e cola o convite em **Entrar em um grupo**.
5. Um convite Internet tem o formato `discordia://join?project=ID_DO_PROJETO&code=CODIGO`. O registro do protocolo no Windows é feito pelo instalador.
6. Compartilhe uma tela e peça ao amigo para assistir. No modo Internet nenhum dos dois precisa abrir o Radmin nem hospedar o servidor local.

Cada pessoa deve usar sua própria conta. Grupos e contas do modo local continuam separados; **não há migração automática** dos usuários antigos para e-mails Firebase.

## 6. Gere o instalador para os amigos

Depois de preencher a configuração e publicar as regras:

```powershell
npm.cmd run dist
```

Envie o instalador gerado na pasta `release`. Todos precisam usar um instalador configurado para **o mesmo projeto Firebase**. Não precisam instalar Node.js ou configurar o Firebase individualmente.

Para uma futura release no GitHub, a configuração pública precisa estar no código utilizado pela automação. Este guia não publica uma release nem cria serviços pagos.

## 7. Limites e diferenças desta primeira versão online

- **Sem retransmissor TURN pago:** usa STUN para tentar uma conexão direta. Certos roteadores, CGNAT e firewalls impedem essa conexão. Nesse caso, Firebase conectado não significa que o vídeo conseguirá passar. O modo local/Radmin permanece como alternativa. [Limitação do WebRTC](https://webrtc.org/getting-started/turn-server).
- **Sem promessa de 1080p60:** o upload, o computador e a fonte de captura continuam limitando resolução e FPS. Cada espectador aumenta o upload de quem transmite.
- **Administração online:** o proprietário pode editar, apagar, remover/bloquear integrantes e renovar convites com validade. Delegação de administradores e limite de usos permanecem apenas no modo local nesta etapa.
- **Controle remoto:** desativado no modo Internet nesta primeira integração. Transmissão com áudio, multitelas, volume individual, anotações e gravação com autorização continuam usando a interface existente.
- **Sinalização não é vídeo:** o banco guarda pequenos dados de presença e conexão. Mensagens são removidas após recebimento, com limpeza adicional enquanto o emissor está aberto. Encerramentos abruptos podem deixar resíduos; monitore o uso do banco.
- **Proteja a franquia:** distribua o aplicativo entre pessoas de confiança. Regras controlam permissões, mas não são uma defesa completa contra abuso de cadastro ou esgotamento de quota.

Na consulta de setembro de 2026, o Spark inclui **100 conexões simultâneas**, **1 GB armazenado** e **10 GB/mês de download** no Realtime Database. Os limites pertencem ao projeto inteiro, não a cada usuário; confirme os valores no [preçário oficial](https://firebase.google.com/pricing). Não usamos Cloud Functions, Cloud Storage, SMS ou serviços TURN com excedentes cobrados.

## Problemas comuns

| Mensagem/sintoma | O que conferir |
| --- | --- |
| Firebase ainda não configurado | Preencher os cinco campos e reiniciar/recompilar o app. |
| Operação não permitida | Ativar E-mail/senha em Authentication. |
| Sem permissão / `PERMISSION_DENIED` | Publicar as regras no Realtime Database correto; confirmar a conta e o grupo. |
| Convite de outro projeto | Usar o instalador do mesmo projeto Firebase que criou o grupo. |
| Entrei na sala, mas o vídeo não conecta | A rede pode exigir TURN; teste outra rede ou use o modo local/Radmin. |
| Funcionou no desenvolvimento, não no instalador | Gerar novamente o instalador depois de preencher a configuração. |
| Serviço parou no Spark | Conferir **Uso e faturamento** e a aba **Uso** do banco. Não ativar Blaze apenas para contornar o aviso. |

## Validação curta sugerida

Use duas contas e dois computadores: cadastrar/entrar, criar/entrar em grupo, transmitir, fechar e reabrir sem perder a sessão, remover um integrante e conferir que ele perdeu o acesso. Não é necessário criar uma bateria nova de testes para seguir este guia.
