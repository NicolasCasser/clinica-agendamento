# Backup e restauração — ConsultaFácil

Este documento cobre os requisitos `RNF-024` a `RNF-028` e `RS-019` no escopo operacional do MVP.

| Requisito | Como é atendido |
| --- | --- |
| `RNF-024` — Backup periódico | Script `scripts/backup.sh` e agendamento via cron |
| `RNF-025` — Retenção de 30 dias | Remoção automática de dumps com mais de 30 dias |
| `RNF-026` — Separação do volume principal | Diretório de backup fora do volume `postgres_data`, com cópia externa recomendada |
| `RNF-027` — Restauração testada | Procedimento de restauração em banco separado e validação com `psql` |
| `RNF-028` — Falha de backup | Log, código de saída diferente de zero, até 3 tentativas e alerta via monitoramento |
| `RS-019` — Proteção dos backups | Acesso restrito ao diretório, permissões do sistema e criptografia no armazenamento externo |

## Pré-requisitos

- Serviços do Docker Compose configurados no `.env` da raiz.
- PostgreSQL em execução:
  ```bash
  docker compose up -d --wait postgres
  ```
- Espaço em disco suficiente para o dump completo.

## Backup manual

O script usa `pg_dump` no formato customizado, gera um arquivo com data/hora UTC, valida que o arquivo não está vazio, tenta novamente em caso de falha e aplica a retenção.

```bash
./scripts/backup.sh
```

Saída esperada:

```text
2026-12-01T02:00:00+00:00 backup concluído: /caminho/do/projeto/backups/clinicadb_20261201T020000Z.dump
2026-12-01T02:00:00+00:00 retenção aplicada: 30 dias
```

Variáveis opcionais:

| Variável | Padrão | Descrição |
| --- | --- | --- |
| `BACKUP_DIR` | `./backups` | Diretório de destino |
| `BACKUP_RETENTION_DAYS` | `30` | Dias de retenção |
| `BACKUP_MAX_ATTEMPTS` | `3` | Tentativas antes de falhar |
| `BACKUP_LOG_FILE` | `$BACKUP_DIR/backup.log` | Arquivo de log |

Exemplo com armazenamento separado do volume principal:

```bash
BACKUP_DIR=/mnt/backups-consultafacil ./scripts/backup.sh
```

O diretório deve ter permissões restritas. Exemplo:

```bash
install -d -m 700 /mnt/backups-consultafacil
```

## Agendamento periódico

Exemplo de cron diário às 02:00:

```cron
0 2 * * * cd /caminho/do/projeto && ./scripts/backup.sh >> /var/log/consultafacil-backup.log 2>&1
```

O script registra cada tentativa e retorna código diferente de zero após esgotar as tentativas. O monitoramento deve tratar esse código como alerta para a equipe responsável.

## Cópia externa

O volume `postgres_data` não deve ser o único local do backup. Após a geração, copie o dump para outro host, NAS ou armazenamento de objetos com controle de acesso. Recomenda-se criptografia em repouso e retenção alinhada aos 30 dias.

Exemplo com `scp`:

```bash
scp backups/clinicadb_20261201T020000Z.dump usuario@servidor-backup:/backups/consultafacil/
```

## Restauração

A restauração padrão é feita em um banco separado para validação, evitando sobrescrever o banco principal por engano.

```bash
./scripts/restore.sh backups/clinicadb_20261201T020000Z.dump clinicadb_restore
```

O script:

1. Recusa restaurar sobre o banco principal sem `FORCE_RESTORE_CURRENT=1`.
2. Remove o banco de destino de teste, se existir.
3. Cria o banco de destino.
4. Executa `pg_restore`.
5. Consulta a contagem de usuários para validar a restauração.

Validação manual complementar:

```bash
docker compose exec -T postgres psql \
  -U postgres \
  -d clinicadb_restore \
  -c "SELECT COUNT(*) AS pacientes FROM patients;"
```

### Substituição do banco principal

Somente após validar o banco restaurado e com uma janela de manutenção:

1. Gere um backup atual do banco principal.
2. Pare o backend:
   ```bash
   docker compose stop backend frontend
   ```
3. Restaure no banco principal:
   ```bash
   FORCE_RESTORE_CURRENT=1 ./scripts/restore.sh backups/arquivo.dump clinicadb
   ```
4. Suba os serviços:
   ```bash
   docker compose up -d
   ```
5. Valide o health check e os fluxos principais.

## Teste de restauração

O procedimento foi validado em ambiente local com PostgreSQL 17:

```bash
# 1. Gerar um dump do banco de teste
set -a
. ./.env
set +a
docker compose exec -T postgres pg_dump \
  -U "$POSTGRES_USER" \
  -d clinicadb_test \
  --format=custom \
  --no-owner \
  --no-privileges > /tmp/clinicadb_test.dump

# 2. Restaurar em um banco separado
docker compose exec -T postgres dropdb -U "$POSTGRES_USER" --if-exists clinicadb_restore
docker compose exec -T postgres createdb -U "$POSTGRES_USER" clinicadb_restore
docker compose exec -T postgres pg_restore \
  -U "$POSTGRES_USER" \
  -d clinicadb_restore \
  --no-owner \
  --no-privileges < /tmp/clinicadb_test.dump

# 3. Validar a estrutura e os dados
docker compose exec -T postgres psql \
  -U "$POSTGRES_USER" \
  -d clinicadb_restore \
  -c "SELECT COUNT(*) AS usuarios FROM users;"
```

Após a validação, remova o banco temporário e o dump local:

```bash
docker compose exec -T postgres dropdb -U "$POSTGRES_USER" --if-exists clinicadb_restore
rm -f /tmp/clinicadb_test.dump
```

## Boas práticas

- Nunca versionar dumps ou arquivos `.env` com credenciais.
- Restringir a leitura dos backups aos responsáveis pela operação.
- Testar a restauração periodicamente, não apenas a geração do backup.
- Registrar data, responsável e resultado de cada teste.
- Monitorar falhas do cron e do código de saída do script.
- Revisar a retenção conforme exigências legais e operacionais.
