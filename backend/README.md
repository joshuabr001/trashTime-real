# Backend do TrashTime

API REST em Express e TypeScript. O PostgreSQL guarda usuários, caminhões,
rotas, sessões de rastreamento e posições GPS. O cidadão consulta rotas e
localizações recentes; o app do motorista envia coordenadas autenticado.

## Preparar o ambiente

Na pasta `backend`:

1. Copie `.env.example` para `.env` e troque `AUTH_SECRET` por uma chave
   aleatória com pelo menos 32 caracteres.
2. Inicie o PostgreSQL com `docker compose up -d postgres`.
3. Execute `npm run db:generate` e `npm run db:migrate`.
4. Para criar o primeiro administrador, preencha temporariamente
   `ADMIN_EMAIL`, `ADMIN_PASSWORD` (mínimo de 12 caracteres) e, se quiser,
   `ADMIN_NAME` no `.env`; execute `npm run admin:create` e remova essas três
   variáveis do arquivo depois.
5. Inicie a API com `npm run dev`.

A API fica em `http://localhost:3333`. `GET /health` verifica se o processo
está respondendo. Para produção, configure as variáveis no ambiente do serviço,
execute `npm run db:deploy` e use `npm start`.

## Perfis

- `citizen`: pode criar conta e consultar rotas e caminhões com GPS recente.
- `driver`: conta criada como cidadão e promovida por administrador; pode
  iniciar/encerrar rastreamento do caminhão atribuído e enviar posições.
- `admin`: criado pelo comando inicial; pode listar usuários, promover motoristas,
  cadastrar caminhões e configurar rotas e paradas.

O cadastro público sempre cria cidadãos. Nunca aceite `role` enviado no corpo
do cadastro. A API não oferece uma rota pública para criar administradores.

## Endpoints

| Método e caminho | Acesso | Uso |
| --- | --- | --- |
| `POST /users` | público | Criar conta de cidadão (`name`, `email`, `password`). |
| `POST /sessions` | público | Login; devolve token Bearer e dados básicos do usuário. |
| `GET /users/me` | autenticado | Consultar a própria conta. |
| `GET /users` | admin | Listar usuários sem dados de senha. |
| `PATCH /users/:userId/role` | admin | Promover para `driver` ou voltar para `citizen`. |
| `GET /trucks` | admin | Listar caminhões e motorista atribuído. |
| `POST /trucks` | admin | Cadastrar caminhão (`code`, `name`, `licensePlate?`). |
| `PATCH /trucks/:truckId/driver` | admin | Atribuir ou remover motorista (`driverId`, UUID ou `null`). |
| `GET /routes?region=...` | público | Consultar rotas ativas e suas paradas. |
| `POST /routes` | admin | Cadastrar rota (`name`, `region`, `description?`, `truckId?`). |
| `POST /routes/:routeId/stops` | admin | Adicionar parada com ordem, endereço e coordenadas opcionais. |
| `POST /tracking/start` | motorista | Iniciar sessão (`truckId`, `routeId?`). |
| `POST /tracking/:sessionId/positions` | motorista dono da sessão | Enviar latitude, longitude, precisão opcional e `recordedAt?`. |
| `POST /tracking/:sessionId/stop` | motorista dono da sessão | Encerrar sessão. |
| `GET /tracking/active` | público | Consultar caminhões em operação que enviaram GPS nos últimos cinco minutos. |
| `GET /tracking/trucks` | motorista | Listar somente os caminhões ativos atribuídos ao motorista autenticado. |

Após o login, envie `Authorization: Bearer <token>` nas rotas protegidas. A
posição deve trazer latitude entre -90 e 90 e longitude entre -180 e 180.
`recordedAt` aceita data/hora ISO 8601; se omitido, o servidor usa o horário
de recebimento.

## Fluxo do rastreamento

1. O administrador cadastra caminhão e rota, promove uma conta para motorista
   e atribui esse motorista ao caminhão.
2. O motorista faz login e inicia uma sessão com `truckId` e, opcionalmente,
   `routeId`.
3. O app Android envia uma posição para o endpoint da sessão repetidamente.
4. O cidadão consulta `GET /tracking/active`. A API não retorna identidade do
   motorista e oculta sessões sem posição recente.
5. O motorista encerra a sessão ao terminar. O banco mantém as posições como
   histórico.

Há índices no banco que impedem duas sessões abertas para o mesmo caminhão ou
motorista, inclusive se duas requisições de início ocorrerem ao mesmo tempo.
Este backend recebe as coordenadas do app; não consulta rastreadores municipais
nem envia relatos à prefeitura.

## Gestão e agenda

As rotas de gestão usam token de administrador:

- `PATCH /trucks/:truckId` altera `code`, `name`, `licensePlate` ou `active`. Caminhões são desativados em vez de removidos para preservar o histórico.
- `GET /routes/manage` lista rotas ativas e inativas, paradas e agendas.
- `PATCH /routes/:routeId` altera os dados da rota ou define `active: false`.
- `PATCH` e `DELETE /routes/:routeId/stops/:stopId` editam e removem paradas.
- `POST /routes/:routeId/schedules` cria um horário semanal, com `weekday` de 1 (segunda-feira) a 7 (domingo), `startTime` e `endTime` em `HH:mm`.
- `PATCH` e `DELETE /routes/:routeId/schedules/:scheduleId` mantêm a agenda.

Os horários representam a hora local da região da rota. A API não converte fusos horários.

## Atualização ao vivo

O cidadão também pode abrir `GET /tracking/stream` com `EventSource`. A API envia um evento chamado `trucks` quando a lista de posições muda e verifica o banco a cada cinco segundos. O endpoint não exige login porque só transmite identificação do caminhão, rota e posição recente. `GET /tracking/active` continua disponível para consulta pontual.

O motorista pode chamar `GET /tracking/mine` com token para recuperar a sessão ativa ao reabrir o app. A origem web autorizada pelo CORS fica em `FRONTEND_ORIGIN` (por padrão, `http://localhost:5173`).

## Dados do cidadão e relatos

- `GET /users/me/address` e `PUT /users/me/address` leem e salvam o endereço da conta cidadã. O CEP é guardado sem hífen; latitude e longitude são opcionais. O app pode buscar o CEP no ViaCEP e geocodificar o endereço pelo Photon antes de enviar esses dados.
- `POST /reports` abre um relato autenticado com `requestId` UUID, `type`, `region`, `location` e `description`. Repetir o mesmo `requestId` para a mesma conta devolve o relato existente.
- `GET /reports/mine` lista os relatos do cidadão autenticado.
- `GET /reports?status=open&region=...` lista relatos para o administrador, com filtros opcionais.
- `PATCH /reports/:reportId/status` altera o estado para `open`, `in_progress` ou `resolved`.

Relatos ficam armazenados no TrashTime; esta API não os encaminha à prefeitura.

## Área atendida

O sistema está configurado para Belém do Pará. O endereço residencial aceita o município de Belém (com ou sem acento na entrada) e exige estado `PA`; a API grava os valores padronizados `Belém` e `PA`. O campo `region` das rotas representa o bairro ou região de Belém. Os horários de coleta usam o fuso `America/Belem`.
