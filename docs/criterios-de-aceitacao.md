# Revisão dos critérios de aceitação — ConsultaFácil

Revisão dos critérios `CA-001` a `CA-009` de [`requisitos.md`](requisitos.md) ao final da Etapa 7.

**Legenda**

- **Atendido:** implementado e verificável no backend/infraestrutura.
- **Parcial:** parte dependente do frontend ou de validação manual.
- **Pendente:** não implementado nesta entrega.

## CA-001 — Autenticação e contas

| Critério | Situação | Evidência |
| --- | --- | --- |
| Usuários ativos autenticam | Atendido | `POST /api/auth/login` e testes e2e |
| Contas desativadas não acessam funções protegidas | Atendido | Guard valida `isActive` em cada requisição |
| Desativação invalida sessões/tokens | Atendido | `SessionsService.revokeAllForUser` na desativação |
| Administrador cria contas e redefine senhas | Atendido | `POST /api/users` e `POST /api/users/:id/reset-password` |
| Troca de senha temporária obrigatória | Atendido | `mustChangePassword` e guard global |

## CA-002 — Permissões

| Critério | Situação | Evidência |
| --- | --- | --- |
| Recepcionista não cria contas nem altera disponibilidade | Atendido | `RolesGuard` e autorização do serviço de disponibilidade |
| Recepcionista cadastra pacientes e cria/cancela agendamentos | Atendido | Rotas e testes e2e |
| Recepcionista não conclui atendimentos | Atendido | `PATCH /appointments/:id/complete` restrito |
| Profissional consulta apenas a própria agenda | Atendido | Filtro obrigatório por vínculo profissional |
| Profissional gerencia apenas a própria disponibilidade | Atendido | `authorize(..., 'write')` |
| Profissional não cancela agendamentos nem edita pacientes | Atendido | Rotas restritas e testes e2e |
| Backend rejeita acesso não autorizado direto à API | Atendido | Guards globais e testes e2e |

## CA-003 — Gestão de pacientes e profissionais

| Critério | Situação | Evidência |
| --- | --- | --- |
| Pesquisa de pacientes disponível antes do cadastro | Parcial | `GET /api/patients` pronto; tela pendente |
| Telefone duplicado gera alerta sem bloquear | Atendido | `duplicatePhoneWarning` na resposta |
| Pacientes inativos não entram em novos agendamentos | Atendido | Validação na criação e teste e2e |
| Profissionais desativados não entram em novos agendamentos | Atendido | Validação na criação e teste e2e |
| Desativação/inativação bloqueada com agendamentos futuros | Atendido | `409` com quantidade de pendências |

## CA-004 — Disponibilidade

| Critério | Situação | Evidência |
| --- | --- | --- |
| Configurar períodos recorrentes e bloqueios pontuais | Atendido | Rotas de `availability` e `blocks` |
| Rejeitar agendamento fora da disponibilidade ou em bloqueio | Atendido | `AppointmentConflictsService` e testes e2e |
| Alteração inválida é rejeitada sem modificar configuração anterior | Atendido | Transação com rollback e verificação de agendamentos |

## CA-005 — Agendamentos

| Critério | Situação | Evidência |
| --- | --- | --- |
| Duração calculada pela duração padrão | Atendido | `endAt` calculado no service |
| Rejeitar início no passado, paciente inativo e profissional inativo | Atendido | Validações e testes e2e |
| Rejeitar sobreposição para o mesmo profissional | Atendido | Consulta, lock e exclusion constraint |
| Operações concorrentes não criam sobreposição | Atendido | Teste e2e com duas requisições simultâneas |
| Agendamento inicia como `scheduled` | Atendido | Estado inicial definido no service |
| Somente `scheduled` pode ser cancelado/concluído | Atendido | Transições validadas |
| Cancelamentos e conclusões preservam histórico | Atendido | Sem exclusão física e com campos de auditoria |

## CA-006 — Sessões e segurança

| Critério | Situação | Evidência |
| --- | --- | --- |
| Senha com no mínimo 8 caracteres | Atendido | `PASSWORD_MIN_LENGTH = 8` |
| Cinco falhas bloqueiam por cinco minutos | Atendido | `MAX_FAILED_LOGIN_ATTEMPTS` e `LOGIN_LOCK_DURATION_MS` |
| Mensagens não revelam existência da conta | Atendido | Mensagem genérica de credenciais inválidas |
| Sessão expira em 30 minutos de inatividade ou 8 horas | Atendido | Constantes e guard de sessão |
| Logout invalida a sessão | Atendido | `revokedAt` e teste e2e |
| Desativação invalida todas as sessões | Atendido | Revogação transacional |

## CA-007 — Interface e falhas

| Critério | Situação | Evidência |
| --- | --- | --- |
| Interface em português, datas `dd/mm/aaaa` e horário 24h | Pendente | Frontend ainda em estrutura inicial |
| Utilizável em computadores, tablets e celulares | Pendente | Depende da implementação das telas |
| Campos com identificação e mensagens claras | Pendente | Depende da implementação das telas |
| Falha de comunicação não é apresentada como sucesso | Pendente | Depende da integração do frontend |
| Formulários preservam valores sem armazenamento persistente | Pendente | Depende da implementação das telas |

O backend expõe erros claros e códigos HTTP adequados para que a interface implemente esse comportamento.

## CA-008 — Auditoria e histórico

| Critério | Situação | Evidência |
| --- | --- | --- |
| Criação, cancelamento e conclusão auditados | Atendido | `audit_logs` e testes e2e |
| Desativação de conta auditada | Atendido | `account_deactivated` |
| Alteração de disponibilidade auditada | Atendido | `availability_changed` |
| Eventos registram responsável, instante e tipo | Atendido | `userId`, `createdAt`, `action`, entidade e registro |
| Registros não são excluídos automaticamente | Atendido | Não há endpoint de exclusão |
| Senhas e dados desnecessários fora dos logs | Atendido | Auditoria armazena identificadores, não conteúdo sensível |

## CA-009 — Operação e qualidade

| Critério | Situação | Evidência |
| --- | --- | --- |
| Testes automatizados das regras críticas passam | Atendido | `npm test` e `npm run test:e2e` |
| Principais fluxos da interface testados manualmente | Pendente | Depende do frontend |
| Testes de integração usam banco separado | Atendido | `clinicadb_test` via `setup-e2e.ts` |
| PostgreSQL, backend e frontend iniciam pelo Compose | Atendido | Serviços com healthchecks e build validado |
| Migrations versionadas e `synchronize: false` | Atendido | Schema versionado e opções do TypeORM |
| README documenta configuração, execução, testes e migrations | Atendido | `README.md` e `backend/README.md` |
| Backup e restauração documentados e testados | Atendido | `docs/backup-restore.md` e scripts |
| Swagger/OpenAPI sem credenciais ou dados reais | Atendido | Exemplos fictícios e autenticação via token |

## Resumo

| Critério | Situação |
| --- | --- |
| CA-001 | Atendido |
| CA-002 | Atendido |
| CA-003 | Parcial (interface) |
| CA-004 | Atendido |
| CA-005 | Atendido |
| CA-006 | Atendido |
| CA-007 | Pendente (interface) |
| CA-008 | Atendido |
| CA-009 | Parcial (testes manuais de interface pendentes) |

O backend e a infraestrutura atendem aos critérios funcionais e operacionais. A aceitação plena depende da implementação e validação da interface do frontend.
