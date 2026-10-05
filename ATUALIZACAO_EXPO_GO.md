# Como publicar uma atualização para os testadores (Expo Go)

Guia rápido para publicar mudanças de código no app já distribuído via Expo Go,
sem precisar gerar um novo build/APK.

## Link fixo de distribuição

Esse é o link que os testadores usam para abrir o app pelo Expo Go (mesma rede ou não):

```
exp://u.expo.dev/535225cc-b299-4197-9f76-333cf87c225a?channel-name=preview
```

Projeto: `@matheusbrmartinss-team/homecare-paliative` (conta de equipe, não mais a pessoal).
Convidar alguém para colaborar no projeto (acesso ao dashboard/builds, não necessário
para só testar): https://expo.dev/accounts/matheusbrmartinss-team/settings/members

> Se esse link parar de funcionar (ex: "Something went wrong"), use como alternativa
> a página de update específica que aparece no terminal após publicar (veja abaixo) —
> abra essa página **no navegador do celular** e use o botão "Open in Expo Go".

## Passo a passo para publicar uma atualização

1. Confirme que está logado na conta pessoal correta:

   ```
   npx eas-cli whoami
   ```

   O projeto pertence à conta de equipe `matheusbrmartinss-team`, mas você pode publicar
   estando logado com seu usuário pessoal (`matheus.brmartins`), desde que seja membro
   dessa equipe. Se aparecer erro de permissão, rode `npx eas-cli login` (login pelo
   navegador) e confira se seu usuário tem acesso à equipe.

2. Publique a atualização (rodar os dois comandos — Android e iOS separados,
   porque este projeto não usa `--platform all`):

   ```
   npx eas-cli update --branch preview --message "descreva o que mudou" --platform android
   npx eas-cli update --branch preview --message "descreva o que mudou" --platform ios
   ```

3. Pronto. Quem já tinha aberto o app pelo Expo Go só precisa **fechar e reabrir**
   o app (ou puxar para recarregar) para receber a versão nova automaticamente,
   sem precisar de um link novo.

## Se o Node do sistema reclamar de versão (EBADENGINE)

Este projeto (SDK 57 / React Native 0.86) exige Node **>= 22.13**. Se o Node instalado
globalmente for mais antigo, prefixe os comandos com o Node correto, por exemplo:

```
export PATH="/c/Users/mathe/AppData/Local/claude-node/node-v22.23.3-win-x64:$PATH"
```

## "Not compatible with this version of Expo Go"

O Expo Go das lojas só roda o SDK mais recente da Expo. Quando sair um SDK novo,
o app precisa ser atualizado (`npx expo install expo@^<versão> && npx expo install --fix`)
e o update republicado, senão os testadores com Expo Go atualizado verão esse erro.

(ajuste o caminho se o Node portátil tiver sido movido ou removido)

## Troubleshooting

- **"Something went wrong" no Expo Go**: geralmente é `runtimeVersion` incompatível.
  O app.json já está com `"policy": "sdkVersion"`, que é o correto para testar
  direto no Expo Go (não usar `"appVersion"`, que é só para builds nativos customizados).
- **Update não aparece na aba "Updates" do site**: confira se está olhando a conta
  certa no seletor do dashboard (`matheus.brmartins`), e confirme via CLI:
  ```
  npx eas-cli update:list --branch preview --json
  ```
  Isso mostra a verdade no servidor, independente de bug de exibição no site.
- **Erro de permissão ao publicar**: geralmente é login na conta errada. Rode
  `npx eas-cli whoami` para checar.

## Quando fizer sentido gerar um APK/IPA de verdade

Esse fluxo de update serve só para mudanças de **código JS** (telas, lógica, estilos).
Se algo mudar em código nativo (novo módulo nativo, ícone do app, permissões, etc.),
aí sim é preciso gerar um build novo com `eas build`, não só publicar update.
