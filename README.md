# ConsultaFácil

Sistema web de gerenciamento de agendamentos para clínicas. O backend concentra as regras de negócio, permissões, autenticação e integridade dos dados; o frontend consome a API.

## Stack

- **Backend:** NestJS 11, TypeScript, TypeORM, PostgreSQL 17
- **Frontend:** React, TypeScript, Vite, Tailwind CSS
- **Infraestrutura:** Docker, Docker Compose, Nginx
- **Autenticação:** JWT Bearer com sessões persistidas no PostgreSQL
- **Senhas:** bcrypt com custo 12

## Estrutura

```text
.
├── backend/                 # API NestJS
│   ├── src/
│   ├── test/                # Testes e2e com PostgreSQL real
│   ├── .env.example
│   └── Dockerfile
├── frontend/                # Aplicação React/Vite
│   ├── src/
│   ├── nginx.conf           # Proxy /api e fallback da SPA
│   └── Dockerfile
├── docs/
│   ├── requisitos.md
│   ├── modelos-de-dados.md
│   ├── api.md
│   ├── backup-restore.md
│   ├── criterios-de-aceitacao.md
│   ├── relatorio.md
│   └── insomnia-consultafacil.json
├── docker-compose.yml
└── .env.example             # Variáveis do Docker Compose
```

## Pré-requisitos

- Node.js 24 e npm
- Docker e Docker Compose (para o PostgreSQL e para a execução completa)
- Cliente PostgreSQL (`psql`, `createdb`, `pg_dump`) para operações locais de banco

## Configuração dos ambientes

O projeto usa dois arquivos de ambiente:

### 1. `.env` na raiz

Usado pelo Docker Compose para o PostgreSQL, backend e frontend.

```bash
cp .env.example .env
```

Defina uma senha de banco e um `JWT_SECRET` com pelo menos 32 caracteres. O Compose recusa a inicialização sem as variáveis obrigatórias.

### 2. `backend/.env`

Usado ao executar a API fora do Docker.

```bash
cp backend/.env.example backend/.env
```

Ajuste `DB_PASSWORD` para o mesmo valor de `POSTGRES_PASSWORD` do `.env` da raiz e configure `JWT_SECRET`, `JWT_ISSUER` e `JWT_AUDIENCE`.

Principais variáveis do backend:

| Variável | Descrição | Padrão |
| --- | --- | --- |
| `NODE_ENV` | `development`, `test` ou `production` | `development` |
| `PORT` | Porta HTTP da API | `3000` |
| `CORS_ORIGIN` | Origens permitidas, separadas por vírgula | `http://localhost:5173` |
| `TZ` | Fuso operacional | `America/Sao_Paulo` |
| `DB_HOST` / `DB_PORT` | Endereço do PostgreSQL | `localhost` / `5432` |
| `DB_USERNAME` / `DB_PASSWORD` | Credenciais do banco | — |
| `DB_DATABASE` | Nome do banco | `clinicadb` |
| `DB_LOGGING` | Loga SQL quando `true` | `false` |
| `JWT_SECRET` | Segredo HS256 com no mínimo 32 caracteres | — |
| `JWT_ISSUER` / `JWT_AUDIENCE` | Claims `iss` e `aud` | `consultafacil-api` / `consultafacil-web` |
| `SEED_ADMIN_*` | Configuração do seed do primeiro administrador | ver `backend/.env.example` |

## Execução com Docker Compose

O Compose sobe três serviços com healthcheck:

- `postgres` — PostgreSQL 17, volume `postgres_data`
- `backend` — API NestJS em `http://localhost:3000`
- `frontend` — Nginx servindo a SPA em `http://localhost:8080` e encaminhando `/api` para o backend

As migrations **não** são executadas automaticamente no start da aplicação. Na primeira execução:

```bash
docker compose up -d --wait postgres
docker compose build backend
docker compose run --rm --no-deps backend npm run migration:run:prod
docker compose run --rm --no-deps \
  -e SEED_ADMIN_PASSWORD='uma-senha-segura' \
  backend npm run seed:admin:prod
docker compose up -d --build
```

Verifique a saúde:

```bash
docker compose ps
curl http://localhost:3000/api/health
```

Acesse:

- Frontend: `http://localhost:8080`
- API: `http://localhost:3000/api`
- Swagger: `http://localhost:3000/api/docs`
- OpenAPI JSON: `http://localhost:3000/api/docs-json`

Para encerrar sem apagar os dados:

```bash
docker compose down
```

Para apagar também o volume do banco:

```bash
docker compose down -v
```

## Execução local

### PostgreSQL via Docker

```bash
docker compose up -d --wait postgres
```

### Backend

```bash
cd backend
npm ci
npm run migration:run
SEED_ADMIN_PASSWORD='uma-senha-segura' npm run seed:admin
npm run start:dev
```

A API fica disponível em `http://localhost:3000/api` e o Swagger em `http://localhost:3000/api/docs`.

### Frontend

```bash
cd frontend
npm ci
npm run dev
```

O Vite inicia em `http://localhost:5173`.

## Migrations

O schema é versionado; `synchronize` permanece desativado em todos os ambientes.

```bash
cd backend
npm run migration:show       # lista o estado das migrations
npm run migration:run        # aplica migrations pendentes
npm run migration:revert     # reverte a última migration
```

Para gerar uma migration a partir das entidades:

```bash
cd backend
npm run migration:generate -- src/database/migrations/NomeDaMigration
```

Revise sempre o SQL gerado. Restrições de exclusão, `CHECK`, `btree_gist` e índices parciais devem ser conferidos manualmente.

## Seed do primeiro administrador

Não há cadastro público. Depois das migrations, crie o primeiro administrador:

```bash
cd backend
SEED_ADMIN_PASSWORD='uma-senha-segura' npm run seed:admin
```

O seed é idempotente: se o e-mail já existir, nada é alterado. Para redefinir a senha:

```bash
SEED_ADMIN_PASSWORD='uma-senha-segura' npm run seed:admin -- --reset-password
```

Variáveis opcionais: `SEED_ADMIN_NAME` (padrão `Administrador`), `SEED_ADMIN_EMAIL` (padrão `admin@clinica.example`) e `SEED_ADMIN_MUST_CHANGE_PASSWORD` (padrão `true`). A senha deve ter entre 8 e 72 caracteres. Detalhes no [`backend/README.md`](backend/README.md).

## Testes

### Unitários

```bash
cd backend
npm test
```

### Integração/e2e

Os testes e2e usam PostgreSQL real em um banco separado. O arquivo `backend/test/setup-e2e.ts` força `DB_DATABASE=clinicadb_test` quando a variável não é definida explicitamente.

Na primeira execução:

```bash
docker compose exec postgres sh -c 'createdb -U "$POSTGRES_USER" clinicadb_test'
cd backend
DB_DATABASE=clinicadb_test npm run migration:run
npm run test:e2e
```

Os testes limpam os dados que criam. Não use o banco de desenvolvimento nem dados reais de pacientes nos testes.

## API

O contrato completo está em [`docs/api.md`](docs/api.md) e no Swagger. Resumo dos grupos:

- `auth` — login, logout, perfil e troca de senha
- `users` — administração de contas
- `professionals` — cadastro e gestão de profissionais
- `patients` — cadastro e pesquisa de pacientes
- `availability` — disponibilidades recorrentes e bloqueios
- `appointments` — criação, consulta, cancelamento e conclusão
- `health` — disponibilidade da API e do banco

## Backup e restauração

O procedimento operacional está em [`docs/backup-restore.md`](docs/backup-restore.md), incluindo retenção, armazenamento separado, restauração de teste e tratamento de falhas.

## Segurança e ética

As decisões de segurança, privacidade e ética estão registradas em [`docs/relatorio.md`](docs/relatorio.md). O projeto usa apenas dados fictícios de demonstração e testes.

## Estado do MVP

O backend cobre autenticação, contas, profissionais, pacientes, disponibilidade e agendamentos. O frontend ainda está em estrutura inicial; os critérios de aceitação de interface permanecem pendentes. A revisão completa está em [`docs/criterios-de-aceitacao.md`](docs/criterios-de-aceitacao.md).
