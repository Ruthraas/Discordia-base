# Firestore no Brasil — passo a passo do Screen Share

> **PLANO NÃO IMPLEMENTADO.** O aplicativo hoje usa somente o Realtime Database
> (`firebaseio.com`, EUA). Não existe código de Firestore no projeto. Este
> documento descreve a migração futura; nada aqui está em produção.

## O que essa mudança melhora

O banco atual do Screen Share usa Realtime Database com endereço `firebaseio.com`, hospedado nos Estados Unidos. Criar o Cloud Firestore em `southamerica-east1 (São Paulo)` pode deixar mais rápidas as operações de:

- abrir a lista de grupos;
- criar, editar e apagar grupos;
- entrar por convite;
- atualizar presença e enviar os pequenos sinais usados para iniciar uma transmissão.

Isso **não reduz diretamente o ping do vídeo**. Depois que a transmissão começa, tela e áudio tentam viajar diretamente entre os computadores. Para melhorar rotas que não conseguem conexão direta seria necessário um servidor TURN, que é outro componente.

## Antes de começar 

- Use o mesmo projeto Firebase já configurado: `screenshare-36bcf`.
- Não apague nem desative o Realtime Database atual.
- Não altere `client/firebase-config.js`: o Firestore usa a mesma configuração do aplicativo Web.
- Criar o banco não migra os grupos existentes automaticamente.
- O aplicativo só poderá usar o Firestore depois que o código da integração e a migração dos dados forem publicados.

## 1. Abrir o projeto correto

1. Entre em <https://console.firebase.google.com/>.
2. Abra o projeto **Screen Share** (`screenshare-36bcf`).
3. No menu lateral, abra **Build**.
4. Clique em **Firestore Database**.

## 2. Criar o banco em São Paulo

1. Clique em **Criar banco de dados**.
2. Se o console perguntar a edição, escolha **Standard**.
3. Escolha **Modo de produção**. Não use o modo de teste, porque ele libera acesso temporário demais.
4. Na localização, selecione exatamente:

   ```text
   southamerica-east1 (São Paulo)
   ```

5. Revise a região antes de confirmar. A localização do banco não pode ser alterada depois.
6. Clique em **Criar** e aguarde a conclusão.

O Realtime Database continuar nos Estados Unidos não impede o Firestore de ficar em São Paulo; são recursos separados.

## 3. Confirmar a autenticação

1. No menu lateral, abra **Build > Authentication**.
2. Entre em **Sign-in method** ou **Método de login**.
3. Confirme que **E-mail/senha** continua ativado.
4. Não recrie os usuários: o Firestore e o Realtime Database usam as mesmas contas do projeto.

## 4. Publicar regras iniciais seguras

Abra **Firestore Database > Regras**, mantenha uma regra fechada enquanto o aplicativo ainda não foi migrado e clique em **Publicar**:

```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

Essa regra impede qualquer acesso enquanto o banco está vazio. Na migração, ela será substituída por regras específicas e testadas para grupos, convites, perfis, presença e sinais. Não use regras abertas de “modo de teste”.

## 5. Verificar a região

1. Volte à tela **Dados** do Firestore.
2. Abra as informações do banco.
3. Confirme que a localização exibida é `southamerica-east1`.
4. Não é necessário criar coleções manualmente; a versão migrada do Screen Share criará a estrutura necessária.

## 6. O que fazer depois

Depois de concluir os passos acima, informe apenas que o Firestore de São Paulo foi criado. A próxima alteração no aplicativo deverá:

1. trocar grupos, convites, presença e sinalização para o Firestore;
2. migrar os grupos existentes do Realtime Database;
3. manter uma cópia de segurança durante a transição;
4. testar duas contas em redes diferentes;
5. medir separadamente a resposta do banco e o ping real da transmissão;
6. somente então deixar de usar o Realtime Database antigo.

## Custos

O Firestore possui cota gratuita, mas não é ilimitado. Grupos pequenos e sinais curtos normalmente consomem pouco; ainda assim, acompanhe **Uso** e **Orçamento e alertas** no console. Não habilite cobrança sem entender os limites do projeto.

Referências oficiais:

- <https://firebase.google.com/docs/firestore/locations>
- <https://firebase.google.com/docs/firestore/quickstart>
- <https://firebase.google.com/docs/firestore/security/get-started>
- <https://firebase.google.com/docs/firestore/pricing>
