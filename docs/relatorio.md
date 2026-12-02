# Relatório do Projeto Integrador — ConsultaFácil

## 1. Identificação

**Projeto:** ConsultaFácil — sistema web de gerenciamento de agendamentos para clínicas.

**Escopo desta entrega:** backend do MVP, infraestrutura Docker, documentação da API, testes de integração e registro das decisões de segurança, ética e operação.

**Tecnologias:** NestJS 11, TypeScript, TypeORM, PostgreSQL 17, React, Vite, Tailwind CSS, Docker, Docker Compose e Nginx.

## 2. Objetivo e escopo

O objetivo é permitir que uma clínica gerencie contas, profissionais, pacientes, disponibilidades e agendamentos, respeitando permissões por papel e preservando o histórico das operações.

O MVP cobre:

- autenticação com JWT Bearer e sessões persistidas;
- administração de contas pelo perfil administrador;
- cadastro e pesquisa de pacientes;
- cadastro de profissionais e vínculo opcional com conta de acesso;
- disponibilidade recorrente semanal e bloqueios pontuais;
- criação, consulta, cancelamento e conclusão de agendamentos;
- validação de conflitos de horário e concorrência;
- auditoria de operações sensíveis;
- migrations versionadas, testes automatizados e documentação operacional.

Fora do escopo atual: interface completa do frontend, integração de pagamentos, prontuário eletrônico, notificações externas, exportação de dados e aplicativo móvel.

## 3. Arquitetura

```text
Navegador
   │
   ├── Frontend React/Vite (Nginx em produção)
   │        └── /api → proxy para o backend
   │
   └── API NestJS
            ├── Guards de autenticação e autorização
            ├── DTOs e validação global
            ├── Services com regras de negócio
            ├── TypeORM
            └── PostgreSQL 17
```

O backend é a fonte de verdade para permissões, validações e persistência. O frontend não acessa o banco diretamente.

### Decisões técnicas relevantes

- `synchronize: false` e `migrationsRun: false` em todos os ambientes.
- Migrations explícitas e revisadas, incluindo `CHECK`, índices parciais, `btree_gist` e exclusion constraints.
- UUID v7 gerado na aplicação.
- Versionamento otimista com `@VersionColumn` para recursos editáveis.
- Locks de recurso (`pg_advisory_xact_lock`) para criação de agendamentos e alterações de disponibilidade.
- Fuso operacional `America/Sao_Paulo`.

## 4. Cronograma executado

| Etapa | Escopo | Situação |
| --- | --- | --- |
| 1 | Fundação, variáveis de ambiente, opções do TypeORM e migrations | Concluída |
| 2 | Schema inicial com tabelas, ENUMs, FKs, `CHECK`, índices e exclusion constraints | Concluída |
| 3 | Prefixo `/api`, validação global, envelope de erros, Swagger e health check | Concluída |
| 4 | Autenticação, sessões, usuários, papéis, bloqueio por tentativas e auditoria | Concluída |
| 5 | Profissionais, pacientes e disponibilidade | Concluída |
| 6 | Agendamentos, consulta de agendas, transições de estado e concorrência | Concluída |
| 7 | README, `docs/api.md`, Docker Compose com healthchecks, backup/restauração e revisão dos critérios | Concluída nesta entrega |
| 8 | Interface completa do frontend e testes manuais de usabilidade | Pendente |
| 9 | Vídeo de demonstração e apresentação final | Pendente |

## 5. Requisitos atendidos no backend

| Grupo | Situação |
| --- | --- |
| Autenticação e contas (`RF-001` a `RF-016`) | Implementado |
| Profissionais (`RF-017` a `RF-027`) | Implementado |
| Pacientes (`RF-028` a `RF-039`) | Implementado |
| Disponibilidade (`RF-040` a `RF-049`) | Implementado |
| Agendamentos (`RF-050` a `RF-064`) | Implementado |
| Consulta de agendas (`RF-065` a `RF-071`) | Implementado |
| Cancelamento e conclusão (`RF-072` a `RF-083`) | Implementado |
| Auditoria e histórico (`RF-084` a `RF-089`) | Implementado no escopo do MVP |

A revisão detalhada dos critérios de aceitação está em [`criterios-de-aceitacao.md`](criterios-de-aceitacao.md).

## 6. Segurança

### 6.1 Autenticação

- JWT HS256 com `sub`, `sid`, `iat`, `exp`, `iss` e `aud`.
- Sessão persistida na tabela `sessions`; o token é armazenado apenas como hash.
- Expiração absoluta de 8 horas e inatividade de 30 minutos.
- Logout revoga a sessão.
- Desativação da conta revoga todas as sessões.
- Contas criadas ou com senha redefinida recebem `mustChangePassword = true`.
- Enquanto a troca de senha estiver pendente, apenas perfil, logout e troca de senha são acessíveis.

### 6.2 Senhas

- Hash com bcrypt, custo 12.
- Senhas entre 8 e 72 caracteres.
- Cinco falhas consecutivas bloqueiam o login por cinco minutos.
- Mensagens de login não revelam se a conta existe.

### 6.3 Autorização

- Guards globais de autenticação e papéis.
- Permissões aplicadas no backend, independentemente da interface.
- Administrador gerencia contas, profissionais e qualquer disponibilidade.
- Recepcionista cadastra pacientes, cria e cancela agendamentos, mas não cria contas, não altera disponibilidade e não conclui atendimentos.
- Profissional consulta apenas a própria agenda, gerencia apenas a própria disponibilidade e acessa apenas pacientes com agendamentos vinculados.

### 6.4 Integridade e concorrência

- DTOs com validação de tipos, tamanhos, formatos, UUIDs e datas.
- `ValidationPipe` global com rejeição de campos não permitidos.
- Transações para operações compostas.
- Locks por profissional e paciente na criação de agendamentos.
- Versionamento otimista para edições concorrentes.
- Exclusion constraints no PostgreSQL para sobreposição de disponibilidades, bloqueios e agendamentos.
- Verificação de agendamentos futuros antes de desativar profissional ou inativar paciente.

### 6.5 Tratamento de erros e exposição de dados

- Envelope padronizado com `statusCode`, `error`, `message`, `timestamp` e `path`.
- Erros internos retornam mensagem genérica e não expõem stack trace.
- Códigos do PostgreSQL são mapeados para respostas HTTP apropriadas.
- Swagger usa exemplos fictícios, sem credenciais reais.
- `.env` e dumps não são versionados.

### 6.6 Auditoria

A tabela `audit_logs` registra:

- criação, cancelamento e conclusão de agendamentos;
- alteração de disponibilidade e bloqueios;
- desativação de conta.

Os eventos incluem responsável, tipo de operação, entidade afetada, identificador e instante.

## 7. Ética, privacidade e LGPD

### 7.1 Dados tratados

O MVP armazena apenas dados cadastrais mínimos:

- nome;
- telefone;
- e-mail opcional;
- vínculos com profissional e agendamentos.

Não há prontuário, diagnóstico, exame, receita ou dado clínico sensível.

### 7.2 Diretrizes adotadas

- **Minimização:** somente os dados necessários ao agendamento.
- **Finalidade:** dados usados para gestão de agenda e contato administrativo.
- **Segurança:** autenticação, autorização por papel, hash de senha, sessões revogáveis e auditoria.
- **Transparência:** documentação da API e do fluxo de dados.
- **Não discriminação:** nenhuma decisão automatizada de prioridade, elegibilidade ou perfilamento.
- **Dados fictícios:** testes, exemplos e demonstrações usam apenas dados inventados.
- **Preservação:** cancelamentos e conclusões mantêm histórico; não há exclusão física de agendamentos pela API.

### 7.3 Limitações e cuidados

- A base legal, o aviso de privacidade e a política de retenção formal dependem de validação jurídica da clínica.
- O projeto acadêmico não deve ser usado com dados reais de pacientes sem revisão de conformidade.
- A política de retenção de auditoria após o MVP permanece pendente de revisão legal e operacional.
- O acesso aos backups deve ser restrito e os arquivos devem ser protegidos por permissões e criptografia no armazenamento externo.

## 8. Riscos e mitigação

| Risco | Impacto | Mitigação adotada |
| --- | --- | --- |
| Vazamento do segredo JWT | Alto | Segredo apenas em `.env` ignorado, mínimo de 32 caracteres e validação na inicialização |
| Uso de dados reais em testes | Alto | Testes e exemplos com dados fictícios; banco de teste separado |
| Divergência de schema | Alto | `synchronize: false`, migrations versionadas e revisão do SQL |
| Concorrência na criação de agendamentos | Alto | Advisory lock, transação e exclusion constraint |
| Alteração de disponibilidade invalidando agenda | Alto | Verificação de agendamentos futuros e rollback transacional |
| Sessão roubada | Alto | Token vinculado a sessão persistida, hash do token e revogação |
| Backend disponível sem banco | Médio | Health check com `SELECT 1` e Docker healthchecks |
| Falha de backup | Alto | Script com retentativas, log, código de saída e recomendação de monitoramento |
| Backup no mesmo volume do banco | Alto | `BACKUP_DIR` externo e cópia para armazenamento separado |
| Fuso horário incorreto | Médio | Fuso operacional fixo e filtros por data local |
| Erro de validação não tratado | Médio | Validação global, filtro de exceções e mapeamento de erros do PostgreSQL |
| Interface incompleta | Alto para aceitação | Critérios de interface registrados como pendentes; backend pronto para consumo |
| Dependência de cron do host | Médio | Documentação de cron, log e integração com monitoramento |
| Bibliotecas nativas no Docker | Médio | Imagem Debian com Node 24 e validação do build da imagem |

## 9. Testes e qualidade

### 9.1 Testes automatizados

- Testes unitários para autenticação, usuários, token, guards, validação e filtro de exceções.
- Testes e2e com PostgreSQL real para autenticação, gestão, disponibilidade e agendamentos.
- Banco de teste separado: `clinicadb_test`.
- O arquivo `backend/test/setup-e2e.ts` força o banco de teste quando `DB_DATABASE` não é informado.
- Os dados criados pelos testes são removidos ao final.

Comandos:

```bash
cd backend
npm test
npm run test:e2e
```

### 9.2 Cobertura funcional dos testes e2e

- login, troca obrigatória de senha, logout e revogação;
- permissões por papel;
- criação e edição de usuários, profissionais e pacientes;
- duplicidade de telefone sem bloqueio;
- disponibilidade, bloqueios e sobreposição;
- bloqueio de inativação com agendamentos futuros;
- criação de agendamento com duração calculada;
- início no passado, paciente/profissional inativo e horário inválido;
- disponibilidade, bloqueio, alinhamento de intervalo e sobreposição;
- duas criações simultâneas do mesmo horário;
- consulta de agendas com filtros e paginação;
- transições de cancelamento e conclusão;
- auditoria das operações.

### 9.3 Qualidade de código

- TypeScript com `strict: true`.
- ESLint e Prettier.
- Separação entre controllers, services, DTOs, entidades e módulos.
- Migrations revisadas e ausência de `synchronize`.

## 10. Operação

- Docker Compose com PostgreSQL, backend e frontend.
- Healthchecks para os três serviços.
- Migrations executadas explicitamente, nunca no start da aplicação.
- Swagger em `/api/docs`.
- Backup e restauração documentados em [`backup-restore.md`](backup-restore.md).
- Instruções de execução do zero no [`README.md`](../README.md).

## 11. Entregáveis acadêmicos

| Entregável | Situação |
| --- | --- |
| Código backend do MVP | Concluído |
| Documentação de requisitos e modelo de dados | Concluída |
| Contrato da API | Concluído em `docs/api.md` e Swagger |
| Relatório com riscos, cronograma e segurança/ética | Este documento |
| Revisão dos critérios de aceitação | `docs/criterios-de-aceitacao.md` |
| Backup e restauração documentados | `docs/backup-restore.md` |
| Vídeo de demonstração | Pendente |
| Apresentação final | Pendente |
| Interface completa do frontend | Pendente |

## 12. Pendências e próximos passos

1. Implementar as telas do frontend e integrar com a API.
2. Validar usabilidade, responsividade e acessibilidade.
3. Executar os fluxos principais manualmente e registrar evidências.
4. Configurar cron e monitoramento do backup no ambiente de demonstração.
5. Revisar a política de retenção de auditoria e o aviso de privacidade com apoio jurídico.
6. Gravar o vídeo de demonstração.
7. Preparar a apresentação final.

## 13. Conclusão

O backend do ConsultaFácil atende ao núcleo funcional do MVP, com autenticação, autorização, integridade transacional, concorrência controlada, auditoria e documentação operacional. A infraestrutura Docker e os documentos de API, backup e critérios de aceitação permitem reproduzir o ambiente e avaliar o projeto. A conclusão plena dos critérios de aceitação depende da implementação da interface e da execução dos testes manuais previstos.
