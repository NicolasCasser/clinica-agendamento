# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Administrador** — gestão geral: contas de usuário, profissionais, disponibilidades, pacientes e agendamentos.
- **Recepcionista** — atendimento administrativo: cadastro e manutenção de pacientes, criação e cancelamento de agendamentos, consulta de todas as agendas.
- **Profissional** — consulta da própria agenda, gestão da própria disponibilidade e conclusão dos próprios atendimentos.
- **Paciente** — pessoa cadastrada no sistema, sem conta de usuário e sem acesso à aplicação no MVP.

O uso principal ocorre em computadores da recepção da clínica; a interface também precisa permanecer utilizável em tablets e celulares (RNF-001).

## Product Purpose

ConsultaFácil é um sistema web de gerenciamento de agendamentos para clínicas com múltiplos profissionais, desenvolvido como projeto do Integrador VI (UCPEL). O sucesso do produto é **a entrega de um MVP completo e documentado que atenda aos critérios de aceitação CA-001 a CA-009** (`docs/criterios-de-aceitacao.md`), demonstrado em sala com dados fictícios (confirmação do usuário: entrega acadêmica; uso real em clínica não é o objetivo do MVP).

## Positioning

Um MVP de agendamento para clínica única (RN-001) em que **todas as regras de negócio — disponibilidade, bloqueios, sobreposição, transições de estado, permissões — são validadas exclusivamente no backend**, de modo que a API não aceita operações que a interface pudesse deixar passar. A documentação de requisitos aprovada (`docs/requisitos.md`) funciona como contrato vinculante entre equipe e implementação.

## Operating Context

- Especificação consolidada e aprovada: `docs/requisitos.md` (v1.1) com 102 RFs, 34 RNs, 23 RSs, 36 RNFs e critérios de aceitação; mudanças exigem aprovação formal da equipe.
- Documentação operacional: `docs/api.md` + Swagger em `/api/docs`, `docs/modelos-de-dados.md`, `docs/backup-restore.md`, `docs/criterios-de-aceitacao.md`, `docs/relatorio.md`, coleção Insomnia em `docs/insomnia-consultafacil.json`.
- Execução local por Docker Compose (PostgreSQL 17 + API NestJS + SPA Nginx); sem infraestrutura de produção nem serviços pagos obrigatórios.
- Operação em fuso `America/Sao_Paulo`; datas `dd/mm/aaaa`, horários 24h.
- Interface e mensagens integralmente em português do Brasil (RF-092).
- Testes: unitários e e2e (PostgreSQL real em banco separado `clinicadb_test`); fluxos de interface verificados manualmente (RNF-022).
- Fluxo de trabalho da equipe: Git com branches por tarefa, commits pequenos, revisão básica antes da branch principal; sem CI complexo.

## Capabilities and Constraints

**Escopo do MVP (in):** autenticação e autorização por papel; administração de contas; profissionais; pacientes; disponibilidades recorrentes e bloqueios; criação/consulta/cancelamento/conclusão de agendamentos; prevenção de conflitos; auditoria interna; backup/restauração documentados; paginação de 20 registros; pesquisa por nome e filtros por data/status; API documentada por Swagger.

**Fora de escopo (não deve aparecer no produto):** portal do paciente, cadastro/agendamento pelo paciente, prontuário ou dados clínicos, pagamentos/convênios, notificações por e-mail/SMS, integração com calendários, horizonte máximo de agendamento, duração individual por agendamento, exportação CSV, exclusão física pela interface, i18n, hospedagem de produção.

**Restrições técnicas fixas:** React + TypeScript + Vite + Tailwind no frontend; NestJS + TypeORM + PostgreSQL no backend; `synchronize: false` com migrações versionadas; JWT Bearer com sessões persistidas; Docker Compose; variáveis de ambiente sem `.env` versionado; Swagger/OpenAPI.

**Regras operacionais duráveis:** sessão de 8h no máximo e expirada em 30 min de inatividade; bloqueio de login após 5 falhas por 5 min; senha mínima de 8 caracteres; estados de agendamento apenas `agendado`/`cancelado`/`concluído` com transições `agendado → cancelado` e `agendado → concluído`; reagendamento por cancelamento + nova criação; histórico sempre preservado (sem exclusão física).

**Decisões do `docs/requisitos.md` §11 — resolvidas e implementadas no backend:**

1. Limites de campos — definidos nos DTOs (ex.: nome 150, e-mail 254, senha por `PASSWORD_MAX_LENGTH`).
2. Hash de senhas — bcrypt com custo 12.
3. Sessões/tokens — JWT Bearer HS256 (`JWT_ISSUER`/`JWT_AUDIENCE`) com sessões persistidas no PostgreSQL.
4. Concorrência sem sobreposição — constraint `EXCLUDE USING gist` com `btree_gist` na migration + `pg_advisory_xact_lock` para lock de recursos.
5. Versionamento de registros —Lock otimista com `@VersionColumn` do TypeORM.
6. Periodicidade de backup — script `scripts/backup.sh` com cron diário às 02:00 e retenção de 30 dias (`docs/backup-restore.md`).
7. Tentativas de backup — até 3 tentativas, log, alerta via código de saída para o monitoramento.
9. Contratos de endpoints e formato de erros — definidos em `docs/api.md` e Swagger.

**Decisões que permanecem em aberto:**

8. Política formal de retenção de auditoria — pendente de revisão legal e operacional (`docs/relatorio.md`).
10. Detalhes de layout e organização das telas — frontend ainda em estrutura inicial; os critérios de aceitação de interface permanecem pendentes.

## Brand Commitments

- Nome **ConsultaFácil** (confirmação do usuário: é o único compromisso de marca).
- Não existe logo, identidade visual criada nem manual institucional a preservar. O trabalho futuro pode estabelecer a identidade visual do zero.
- Voz do sistema: mensagens compreensíveis, seguras (sem detalhes técnicos internos) e em pt-BR (RF-096, RNF-008).

## Evidence on Hand

- Especificação completa e aprovada: `docs/requisitos.md`.
- Backend implementado com testes (unitários e e2e) — módulos auth, users, professionals, patients, availability, appointments, audit, sessions, health.
- Documentação: `docs/api.md`, `docs/modelos-de-dados.md`, `docs/backup-restore.md`, `docs/criterios-de-aceitacao.md`, `docs/relatorio.md`.
- Coleção Insomnia para demonstração da API: `docs/insomnia-consultafacil.json`.
- Frontend: apenas scaffold Vite/React (`frontend/src/App.tsx` é a tela de exemplo); nenhuma interface do produto existe ainda.
- **Ausências que o trabalho futuro não deve fabricar:** sem depoimentos, estudos de caso, métricas de uso, presenças na imprensa ou clientes reais; sem dados reais de pacientes (somente dados fictícios, RS-018); sem logo.

## Product Principles

1. **A regra mora no backend.** A interface pode validar para ergonomia, mas nenhuma garantia vale sem confirmação do servidor (RF-060, RF-098).
2. **Nada se apaga; tudo se desativa.** Contas, pacientes, profissionais e agendamentos preservam histórico e vínculos ao serem desativados, inativados ou cancelados (RN-026).
3. **O documento de requisitos é contrato.** Escopo e regras mudam apenas por aprovação formal da equipe; o MVP respeita o fora-de-escopo com a mesma seriedade do dentro-de-escopo.
4. **Falha é comunicada, nunca disfarçada de sucesso.** Erros de comunicação são honestos, preservam o formulário temporariamente e deixam a nova tentativa nas mãos do usuário (RF-097–RF-101).
5. **Demonstração limpa.** O produto roda e se demonstra com dados fictícios, do jeito documentado, sem dependência de serviços externos.

## Accessibility & Inclusion

- Requisito estabelecido (RNF-007): contraste adequado, texto legível, campos identificados, mensagens de erro claras e navegação por teclado nas operações principais.
- Interface em português do Brasil para falantes nativos; legibilidade em prioridade para uso em computadores da recepção, mantendo usabilidade em tablets e celulares (RNF-001).
