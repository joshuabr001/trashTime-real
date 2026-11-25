# TrashTime Motorista

Aplicativo Android em React Native, TypeScript e Expo SDK 58. Usa o backend da pasta `backend/`. O cidadão acompanha as posições pelo frontend web.

## Preparação

1. Inicie o banco e o backend como descrito no README do backend.
2. Na gestão web, autorize uma conta como motorista e atribua um caminhão ativo a ela.
3. Na pasta `mobile/`, execute `npm install` e copie `.env.example` para `.env`.
4. Configure `EXPO_PUBLIC_API_URL`. No emulador Android, use `http://10.0.2.2:3333`. No celular físico, use o IPv4 do PC (consulte `ipconfig`), por exemplo `http://192.168.1.20:3333`. PC e celular precisam estar na mesma rede e a porta 3333 deve estar acessível. `localhost` no celular aponta para o próprio celular.

## Instalar no Android

O rastreamento em segundo plano precisa de um build Android próprio; não funciona no Expo Go nem no navegador.

Com Android Studio, SDK Android, JDK e um emulador ou celular com depuração USB configurados:

```powershell
cd mobile
npm run android
```

Esse comando gera o projeto nativo, compila e instala o app. Nas próximas sessões, use `npm start` e abra o app instalado. Alterar permissões/plugins exige recompilar; alterar a URL da API exige reiniciar o Metro.

Alternativa sem Android Studio: use uma conta Expo para gerar um APK na nuvem:

```powershell
npx eas-cli@latest login
npx eas-cli@latest build:configure
npx eas-cli@latest build --platform android --profile development
```

Instale o APK no celular e execute `npm start`. O perfil `preview` gera um APK independente do Metro. Configure `EXPO_PUBLIC_API_URL` no ambiente do build; para uso fora da rede local, precisa ser uma API publicada com HTTPS. A URL pública não é um segredo; nunca coloque chaves privadas nela. Nenhum build foi enviado automaticamente à nuvem.

## Usar

- Entre com uma conta de motorista.
- Escolha um dos caminhões atribuídos à conta e uma rota compatível (ou sem rota).
- Toque em **Iniciar coleta**, leia a explicação e permita localização em segundo plano. No Android, selecione **Permitir o tempo todo** nas configurações quando solicitado.
- Uma notificação persistente informa o compartilhamento. A tela mostra o último envio confirmado, precisão e eventuais erros.
- Abra o mapa web: a posição aparece quando o primeiro ponto chega ao backend.
- Toque em **Encerrar coleta**. Sem rede, o GPS para e o encerramento fica pendente. Quando voltar a conexão, toque em **Confirmar encerramento**.
- Se o token expirar, o GPS para. Use **Entrar novamente**, autentique a mesma conta e retome ou encerre a coleta.

## Comportamento e limites

O app solicita atualizações a cada 10 segundos e 10 metros; o Android pode variar a frequência. Ele envia somente o ponto mais recente, com data real de captura, e descarta pontos com mais de dois minutos. Falhas temporárias de rede são tentadas novamente na próxima localização. Esta versão não armazena histórico offline.

Bloquear a tela é diferente de forçar a parada do aplicativo. Forçar parada, reiniciar o aparelho, revogar permissões ou restrições do fabricante podem interromper o serviço. Reabra o app, atualize os dados e use **Retomar compartilhamento**. O app não inicia o GPS automaticamente ao abrir.

HTTP está habilitado para desenvolvimento local. Antes de distribuição de produção, configure uma API HTTPS e desabilite `usesCleartextTraffic` em `app.json`. O identificador Android inicial é `com.trashtime.motorista`.

## Estrutura

- `src/app/index.tsx`: tela do motorista, login e comandos.
- `src/app/_layout.tsx`: configuração da navegação Expo Router.
- `src/lib/api.ts`: tipos e requisições HTTP com timeout.
- `src/lib/storage.ts`: token e estado local no armazenamento seguro do Android.
- `src/lib/tracking.ts`: tarefa de GPS, permissões, retomada e encerramento.
- `index.ts`: registra a tarefa antes de carregar a interface.

O backend ganhou `GET /tracking/trucks`, autenticado e exclusivo para motoristas, que retorna somente seus veículos ativos. As demais chamadas usam `/sessions`, `/routes`, `/tracking/mine`, `/tracking/start`, `/tracking/:id/positions` e `/tracking/:id/stop`.

## Verificação

```powershell
npm run typecheck
npm run lint
npm test
```

Os testes simulam o GPS e as respostas HTTP. Para validar o Android real: iniciar uma coleta, conferir o mapa web, bloquear a tela e acompanhar novos horários de envio, testar perda de rede, encerrar offline, reconectar e confirmar o encerramento. GPS em segundo plano e notificações precisam dessa verificação no aparelho.

Referências: [Expo Location SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/location/), [TaskManager](https://docs.expo.dev/versions/v58.0.0/sdk/task-manager/).
