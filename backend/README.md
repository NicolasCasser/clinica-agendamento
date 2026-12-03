# Backend — ConsultaFácil

API REST do ConsultaFácil, construída com NestJS, TypeScript, TypeORM e PostgreSQL.

## Requisitos

- Node.js 24
- PostgreSQL 17 (local ou via Docker Compose na raiz do repositório)
- Arquivo `backend/.env` baseado em `backend/.env.example`

## Execução

```bash
npm ci
npm run migration:run
npm run start:dev
```

- API: `http://localhost:3000/api`
- Swagger: `http://localhost:3000/api/docs`
- Health: `http://localhost:3000/api/health`

O guia completo, incluindo Docker Compose e execução do frontend, está no [`README.md`](../README.md) da raiz.

## Scripts

| Comando | Descrição |
| --- | --- |
| `npm run build` | Compila a aplicação |
| `npm run start:dev` | Executa com watch mode |
| `npm run start:prod` | Executa o build compilado |
| `npm run lint` | Executa o ESLint |
| `npm test` | Testes unitários |
| `npm run test:e2e` | Testes e2e com PostgreSQL real |
| `npm run test:cov` | Testes unitários com cobertura |
| `npm run migration:show` | Lista migrations e estado |
| `npm run migration:run` | Aplica migrations pendentes |
| `npm run migration:revert` | Reverte a última migration |
| `npm run migration:generate -- src/database/migrations/Nome` | Gera migration por diferença de schema |
| `npm run seed:admin` | Cria o primeiro administrador (idempotente) |
| `npm run seed:admin:prod` | Executa o seed com o build compilado |

## Banco de dados

- `synchronize: false` e `migrationsRun: false` em todos os ambientes.
- O schema inicial está em `src/database/migrations/`.
- O `DataSource` usado pela CLI está em `src/database/data-source.ts`.
- A aplicação usa `autoLoadEntities`; a CLI carrega as entidades por padrão de arquivo.

## Seed do primeiro administrador

Não existe cadastro público de usuários. Depois de aplicar as migrations, crie o primeiro administrador com:

```bash
SEED_ADMIN_PASSWORD='uma-senha-segura' npm run seed:admin
```

Variáveis aceitas pelo seed:

| Variável | Obrigatória | Padrão |
| --- | --- | --- |
| `SEED_ADMIN_PASSWORD` | sim, para criar ou redefinir | — |
| `SEED_ADMIN_NAME` | não | `Administrador` |
| `SEED_ADMIN_EMAIL` | não | `admin@clinica.example` |
| `SEED_ADMIN_MUST_CHANGE_PASSWORD` | não | `true` |

A senha deve ter entre 8 e 72 caracteres e é armazenada com bcrypt (custo 12). O seed é idempotente: se já existir um usuário com o e-mail informado, ele não altera nada.

Para redefinir a senha de um administrador existente:

```bash
SEED_ADMIN_PASSWORD='uma-senha-segura' npm run seed:admin -- --reset-password
```

A redefinição também zera falhas de login, remove o bloqueio e aplica `SEED_ADMIN_MUST_CHANGE_PASSWORD`.

No Docker, execute o seed compilado em um container avulso, sem subir a API:

```bash
docker compose run --rm --no-deps \
  -e SEED_ADMIN_PASSWORD='uma-senha-segura' \
  backend npm run seed:admin:prod
```

## Testes e2e

O banco de teste é separado do banco de desenvolvimento. `test/setup-e2e.ts` define `DB_DATABASE=clinicadb_test` quando a variável não foi informada.

```bash
docker compose exec postgres sh -c 'createdb -U "$POSTGRES_USER" clinicadb_test'
DB_DATABASE=clinicadb_test npm run migration:run
npm run test:e2e
```

## Organização

```text
src/
├── common/          # filtros, pipes, decorators, enums e utilitários
├── config/          # validação e leitura do ambiente
├── database/        # opções do TypeORM, DataSource e migrations
├── health/          # endpoint de saúde
└── modules/
    ├── appointments/
    ├── audit/
    ├── auth/
    ├── availability/
    ├── patients/
    ├── professionals/
    ├── sessions/
    └── users/
```

## Documentação

- [`docs/api.md`](../docs/api.md)
- [`docs/backup-restore.md`](../docs/backup-restore.md)
- [`docs/relatorio.md`](../docs/relatorio.md)
- [`docs/criterios-de-aceitacao.md`](../docs/criterios-de-aceitacao.md)
