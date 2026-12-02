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

## Banco de dados

- `synchronize: false` e `migrationsRun: false` em todos os ambientes.
- O schema inicial está em `src/database/migrations/`.
- O `DataSource` usado pela CLI está em `src/database/data-source.ts`.
- A aplicação usa `autoLoadEntities`; a CLI carrega as entidades por padrão de arquivo.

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
