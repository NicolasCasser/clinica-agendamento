# MODELO DE DADOS — CONSULTAFÁCIL

**Projeto:** Sistema Web de Agendamento para Clínicas  
**Banco de dados:** PostgreSQL 17  
**ORM:** TypeORM  
**Identificadores:** UUID v7  
**Gerenciamento do schema:** Migrations explícitas (`synchronize: false`)  
**Fuso horário:** America/Sao_Paulo

---

# 1. VISÃO GERAL

O banco de dados do ConsultaFácil será responsável por armazenar usuários, pacientes, profissionais, disponibilidades, bloqueios de horários, agendamentos, sessões e registros de auditoria.

A modelagem considera uma clínica com múltiplos profissionais e três perfis de acesso: administrador, recepcionista e profissional.

O modelo prioriza:

- Integridade referencial.
- Preservação do histórico.
- Controle de acesso.
- Prevenção de conflitos de horários.
- Proteção dos dados pessoais.
- Controle de concorrência.
- Rastreabilidade das operações relevantes.

Todos os identificadores primários utilizarão UUID v7, armazenados no PostgreSQL como `UUID`. A geração será realizada pela aplicação.

## 1.1 Convenções de nomenclatura

Os identificadores técnicos utilizarão inglês, seguindo as convenções comuns do ecossistema TypeScript e PostgreSQL.

| Elemento | Convenção | Exemplo |
|---|---|---|
| Entidades e classes | PascalCase | `Appointment` |
| Tabelas do banco | snake_case | `appointments` |
| Propriedades TypeScript | camelCase | `professionalId` |
| Colunas do banco | snake_case | `professional_id` |
| Tipos ENUM | PascalCase | `AppointmentStatus` |
| Valores dos ENUMs | snake_case | `scheduled` |

Os textos explicativos e as regras de negócio permanecerão em português. A interface também apresentará os valores dos ENUMs traduzidos para facilitar a compreensão dos usuários.

# 2. TIPOS ENUM

Os tipos enumerados serão utilizados para restringir os valores permitidos em determinados campos do banco de dados.

Os identificadores e seus valores serão mantidos em inglês, enquanto a aplicação será responsável por apresentar as respectivas traduções na interface.

## 2.1 UserRole

Representa os perfis de acesso dos usuários.

| Valor armazenado | Exibição na interface |
|---|---|
| `administrator` | Administrador |
| `receptionist` | Recepcionista |
| `professional` | Profissional |

## 2.2 AppointmentStatus

Representa a situação de um agendamento.

| Valor armazenado | Exibição na interface |
|---|---|
| `scheduled` | Agendado |
| `cancelled` | Cancelado |
| `completed` | Concluído |

## 2.3 WeekDay

Representa os dias da semana utilizados nas disponibilidades recorrentes.

| Valor armazenado | Exibição na interface |
|---|---|
| `monday` | Segunda-feira |
| `tuesday` | Terça-feira |
| `wednesday` | Quarta-feira |
| `thursday` | Quinta-feira |
| `friday` | Sexta-feira |
| `saturday` | Sábado |
| `sunday` | Domingo |

## 2.4 AuditAction

Representa os tipos de operações registradas na auditoria.

| Valor |
|---|
| `appointment_created` |
| `appointment_cancelled` |
| `appointment_completed` |
| `account_deactivated` |
| `availability_changed` |

## 2.5 AuditEntity

Identifica a entidade afetada por uma operação.

| Valor |
|---|
| `appointment` |
| `user` |
| `recurring_availability` |
| `availability_block` |

# 3. ENTIDADES

## 3.1 User

Armazena os dados de identificação, autenticação e autorização dos usuários do sistema.

**Tabela:** `users`

| Propriedade TypeScript | Coluna PostgreSQL | Tipo PostgreSQL | Restrições |
|---|---|---|---|
| id | id | UUID | PK |
| name | name | VARCHAR(150) | NOT NULL |
| email | email | VARCHAR(254) | NOT NULL, UNIQUE |
| passwordHash | password_hash | VARCHAR | NOT NULL |
| role | role | UserRole | NOT NULL |
| isActive | is_active | BOOLEAN | NOT NULL, DEFAULT TRUE |
| mustChangePassword | must_change_password | BOOLEAN | NOT NULL, DEFAULT FALSE |
| failedLoginAttempts | failed_login_attempts | INTEGER | NOT NULL, DEFAULT 0 |
| lockedUntil | locked_until | TIMESTAMPTZ | NULL |
| version | version | INTEGER | NOT NULL, DEFAULT 1 |
| createdAt | created_at | TIMESTAMPTZ | NOT NULL |
| updatedAt | updated_at | TIMESTAMPTZ | NOT NULL |

**Regras de negócio:**

- O e-mail será utilizado como identificador de login.
- O e-mail deverá ser normalizado para letras minúsculas e sem espaços externos.
- O e-mail deverá ser único.
- As senhas serão armazenadas exclusivamente como hash seguro.
- O perfil será definido pelo ENUM `UserRole`.
- Somente administradores poderão criar contas.
- As contas poderão ser desativadas e reativadas, mas não excluídas pela aplicação.
- Usuários desativados não poderão autenticar.
- Usuários com `mustChangePassword = TRUE` deverão alterar a senha antes de acessar as demais funcionalidades protegidas.
- Cinco tentativas consecutivas malsucedidas provocarão bloqueio de cinco minutos.
- Após o período de bloqueio, o contador será zerado e `lockedUntil` voltará a `NULL`.
- Uma autenticação bem-sucedida também zerará o contador.
- A propriedade `version` será utilizada no controle de concorrência otimista.

## 3.2 Patient

Armazena os dados cadastrais básicos dos pacientes.

**Tabela:** `patients`

| Propriedade TypeScript | Coluna PostgreSQL | Tipo PostgreSQL | Restrições |
|---|---|---|---|
| id | id | UUID | PK |
| fullName | full_name | VARCHAR(150) | NOT NULL |
| phone | phone | VARCHAR(11) | NOT NULL |
| email | email | VARCHAR(254) | NULL |
| isActive | is_active | BOOLEAN | NOT NULL, DEFAULT TRUE |
| version | version | INTEGER | NOT NULL, DEFAULT 1 |
| createdAt | created_at | TIMESTAMPTZ | NOT NULL |
| updatedAt | updated_at | TIMESTAMPTZ | NOT NULL |

**Regras de negócio:**

- Nome completo e telefone são obrigatórios.
- E-mail é opcional e não possui restrição de unicidade.
- Telefones serão armazenados somente com dígitos.
- O sistema poderá alertar sobre telefones já cadastrados, sem impedir automaticamente o cadastro.
- Não haverá CPF, endereço, data de nascimento ou dados clínicos no MVP.
- Pacientes poderão ser inativados, mas não excluídos.
- Pacientes inativos não poderão receber novos agendamentos.
- A inativação será impedida enquanto houver agendamentos futuros com status `scheduled`.
- A propriedade `version` será utilizada no controle de concorrência otimista.

## 3.3 Professional

Armazena os dados dos profissionais que realizam atendimentos.

**Tabela:** `professionals`

| Propriedade TypeScript | Coluna PostgreSQL | Tipo PostgreSQL | Restrições |
|---|---|---|---|
| id | id | UUID | PK |
| userId | user_id | UUID | FK, NULL, UNIQUE |
| name | name | VARCHAR(150) | NOT NULL |
| defaultAppointmentDurationMinutes | default_appointment_duration_minutes | INTEGER | NOT NULL |
| isActive | is_active | BOOLEAN | NOT NULL, DEFAULT TRUE |
| version | version | INTEGER | NOT NULL, DEFAULT 1 |
| createdAt | created_at | TIMESTAMPTZ | NOT NULL |
| updatedAt | updated_at | TIMESTAMPTZ | NOT NULL |

**Regras de negócio:**

- A duração padrão deverá ser um número inteiro entre 5 e 240 minutos.
- O horário final dos agendamentos será calculado a partir da duração padrão do profissional.
- Não haverá duração personalizada por consulta.
- Um profissional poderá existir sem possuir conta de acesso.
- Quando houver conta, o vínculo será exclusivo.
- Um usuário com perfil `professional` deverá estar vinculado a exatamente um registro de profissional.
- Administradores e recepcionistas não possuirão vínculo com profissionais.
- Profissionais poderão ser inativados, mas não excluídos.
- A inativação será impedida enquanto existirem agendamentos futuros com status `scheduled`.
- A propriedade `version` será utilizada no controle de concorrência otimista.

## 3.4 RecurringAvailability

Armazena os períodos semanais de disponibilidade de cada profissional.

**Tabela:** `recurring_availabilities`

| Propriedade TypeScript | Coluna PostgreSQL | Tipo PostgreSQL | Restrições |
|---|---|---|---|
| id | id | UUID | PK |
| professionalId | professional_id | UUID | FK, NOT NULL |
| weekday | weekday | WeekDay | NOT NULL |
| startTime | start_time | TIME | NOT NULL |
| endTime | end_time | TIME | NOT NULL |
| version | version | INTEGER | NOT NULL, DEFAULT 1 |
| createdAt | created_at | TIMESTAMPTZ | NOT NULL |
| updatedAt | updated_at | TIMESTAMPTZ | NOT NULL |

**Regras de negócio:**

- Cada registro representa um período de disponibilidade em determinado dia da semana.
- Um profissional poderá possuir vários períodos no mesmo dia.
- O horário final deverá ser posterior ao inicial.
- Períodos consecutivos serão permitidos.
- Períodos sobrepostos para o mesmo profissional e dia da semana serão rejeitados.
- Administradores poderão gerenciar qualquer disponibilidade.
- Profissionais poderão gerenciar somente suas próprias disponibilidades.
- Recepcionistas não poderão modificar disponibilidades.
- Alterações que invalidem agendamentos existentes deverão ser rejeitadas.
- A propriedade `version` será utilizada no controle de concorrência otimista.

Os campos `startTime` e `endTime` utilizarão `TIME` com precisão de minutos.

## 3.5 AvailabilityBlock

Armazena períodos específicos em que um profissional não poderá receber agendamentos.

**Tabela:** `availability_blocks`

| Propriedade TypeScript | Coluna PostgreSQL | Tipo PostgreSQL | Restrições |
|---|---|---|---|
| id | id | UUID | PK |
| professionalId | professional_id | UUID | FK, NOT NULL |
| startAt | start_at | TIMESTAMPTZ | NOT NULL |
| endAt | end_at | TIMESTAMPTZ | NOT NULL |
| version | version | INTEGER | NOT NULL, DEFAULT 1 |
| createdAt | created_at | TIMESTAMPTZ | NOT NULL |
| updatedAt | updated_at | TIMESTAMPTZ | NOT NULL |

**Regras de negócio:**

- O horário final deverá ser posterior ao inicial.
- Não serão permitidos bloqueios sobrepostos para o mesmo profissional.
- Bloqueios consecutivos serão permitidos.
- Bloqueios de profissionais diferentes poderão coincidir.
- Bloqueios terão prioridade sobre as disponibilidades recorrentes.
- A criação ou alteração de um bloqueio que invalide agendamentos existentes deverá ser rejeitada.
- Administradores poderão gerenciar qualquer bloqueio.
- Profissionais poderão gerenciar somente seus próprios bloqueios.
- Recepcionistas não poderão modificar bloqueios.
- A propriedade `version` será utilizada no controle de concorrência otimista.

## 3.6 Appointment

Armazena as consultas agendadas entre pacientes e profissionais.

**Tabela:** `appointments`

| Propriedade TypeScript | Coluna PostgreSQL | Tipo PostgreSQL | Restrições |
|---|---|---|---|
| id | id | UUID | PK |
| patientId | patient_id | UUID | FK, NOT NULL |
| professionalId | professional_id | UUID | FK, NOT NULL |
| startAt | start_at | TIMESTAMPTZ | NOT NULL |
| endAt | end_at | TIMESTAMPTZ | NOT NULL |
| status | status | AppointmentStatus | NOT NULL |
| cancelledAt | cancelled_at | TIMESTAMPTZ | NULL |
| cancelledByUserId | cancelled_by_user_id | UUID | FK, NULL |
| completedAt | completed_at | TIMESTAMPTZ | NULL |
| completedByUserId | completed_by_user_id | UUID | FK, NULL |
| createdAt | created_at | TIMESTAMPTZ | NOT NULL |
| updatedAt | updated_at | TIMESTAMPTZ | NOT NULL |

**Regras de negócio:**

- Todo agendamento deverá possuir paciente e profissional.
- O horário final deverá ser posterior ao inicial.
- O horário final será calculado conforme a duração padrão do profissional.
- Não serão permitidos agendamentos no passado.
- O agendamento deverá estar integralmente dentro de um período de disponibilidade.
- Horários bloqueados não poderão ser utilizados.
- Dois agendamentos ativos do mesmo profissional não poderão apresentar sobreposição.
- Agendamentos de profissionais diferentes poderão ocorrer simultaneamente.
- Apenas agendamentos com status `scheduled` ocuparão horários.
- O cancelamento preservará o registro e armazenará o responsável e o instante da operação.
- A conclusão preservará o registro e armazenará o responsável e o instante da operação.
- Somente administradores e o profissional responsável poderão concluir uma consulta.
- Recepcionistas poderão criar, cancelar e reagendar consultas, mas não concluí-las.
- Reagendamentos serão realizados mediante cancelamento do registro anterior e criação de um novo.
- Agendamentos cancelados ou concluídos não poderão voltar ao status `scheduled`.

**Integridade do status:**

O banco deverá possuir uma restrição `CHECK` que assegure:

- `scheduled`: campos de cancelamento e conclusão nulos.
- `cancelled`: campos de cancelamento preenchidos e campos de conclusão nulos.
- `completed`: campos de conclusão preenchidos e campos de cancelamento nulos.

Também será necessário garantir que `end_at > start_at`.

## 3.7 Session

Armazena as sessões autenticadas dos usuários.

**Tabela:** `sessions`

| Propriedade TypeScript | Coluna PostgreSQL | Tipo PostgreSQL | Restrições |
|---|---|---|---|
| id | id | UUID | PK |
| userId | user_id | UUID | FK, NOT NULL |
| tokenHash | token_hash | VARCHAR | NOT NULL, UNIQUE |
| createdAt | created_at | TIMESTAMPTZ | NOT NULL |
| lastActivityAt | last_activity_at | TIMESTAMPTZ | NOT NULL |
| expiresAt | expires_at | TIMESTAMPTZ | NOT NULL |
| revokedAt | revoked_at | TIMESTAMPTZ | NULL |

**Regras de negócio:**

- Um usuário poderá possuir várias sessões simultâneas.
- Cada sessão pertencerá a um único usuário.
- O token original não será armazenado, somente seu hash.
- O limite absoluto de uma sessão será de oito horas.
- A inatividade máxima será de trinta minutos.
- Sessões expiradas ou revogadas não poderão ser utilizadas.
- A desativação de uma conta invalidará todas as suas sessões.
- Sessões não poderão ser reativadas depois de revogadas.
- Não haverá exclusão física de sessões no MVP.

**Restrições adicionais:**

- `last_activity_at` não poderá ser anterior a `created_at`.
- `expires_at` deverá ser posterior a `created_at`.
- `revoked_at` será nulo enquanto a sessão estiver ativa.

## 3.8 AuditLog

Armazena registros das operações relevantes realizadas pelos usuários.

**Tabela:** `audit_logs`

| Propriedade TypeScript | Coluna PostgreSQL | Tipo PostgreSQL | Restrições |
|---|---|---|---|
| id | id | UUID | PK |
| userId | user_id | UUID | FK, NOT NULL |
| action | action | AuditAction | NOT NULL |
| affectedEntity | affected_entity | AuditEntity | NOT NULL |
| affectedRecordId | affected_record_id | UUID | NOT NULL |
| createdAt | created_at | TIMESTAMPTZ | NOT NULL |

**Regras de negócio:**

- A auditoria registrará criação, cancelamento e conclusão de agendamentos, desativação de contas e alterações de disponibilidade.
- Cada evento possuirá um único usuário responsável.
- Os registros serão imutáveis.
- Não haverá exclusão física ou edição pela aplicação.
- Não serão armazenadas cópias dos dados alterados.
- Senhas, tokens e dados pessoais desnecessários não serão registrados.

O campo `affectedRecordId` não possuirá chave estrangeira, pois poderá referenciar registros de diferentes entidades. A combinação de `affectedEntity` e `affectedRecordId` será validada pela aplicação.

# 4. RELACIONAMENTOS E CARDINALIDADES

| Entidade de origem | Entidade de destino | Cardinalidade | Descrição |
|---|---|---|---|
| User | Session | 1:N | Um usuário poderá possuir várias sessões. |
| User | AuditLog | 1:N | Um usuário poderá gerar vários registros de auditoria. |
| User | Professional | 0:1 | Um usuário poderá estar vinculado a um profissional. |
| Patient | Appointment | 1:N | Um paciente poderá possuir vários agendamentos. |
| Professional | Appointment | 1:N | Um profissional poderá possuir vários agendamentos. |
| Professional | RecurringAvailability | 1:N | Um profissional poderá possuir vários períodos recorrentes. |
| Professional | AvailabilityBlock | 1:N | Um profissional poderá possuir vários bloqueios. |
| User | Appointment | 1:N | Um usuário poderá cancelar vários agendamentos. |
| User | Appointment | 1:N | Um usuário poderá concluir vários agendamentos. |

**Observações:**

- O relacionamento entre `User` e `Professional` utiliza `Professional.userId`, que será nullable e UNIQUE.
- `Appointment.cancelledByUserId` e `Appointment.completedByUserId` são relacionamentos opcionais com `User`.
- Não haverá relacionamento direto entre `Appointment` e `RecurringAvailability` ou `AvailabilityBlock`. Essas entidades serão consultadas durante a validação do agendamento.
- `AuditLog` utilizará referência polimórfica para identificar o registro afetado.

# 5. DIAGRAMA ENTIDADE-RELACIONAMENTO

```mermaid
erDiagram
    USER ||--o{ SESSION : possui
    USER ||--o{ AUDIT_LOG : registra
    USER o|--o| PROFESSIONAL : vincula

    PATIENT ||--o{ APPOINTMENT : possui
    PROFESSIONAL ||--o{ APPOINTMENT : realiza

    PROFESSIONAL ||--o{ RECURRING_AVAILABILITY : define
    PROFESSIONAL ||--o{ AVAILABILITY_BLOCK : possui

    USER o|--o{ APPOINTMENT : cancela
    USER o|--o{ APPOINTMENT : conclui

    USER {
        uuid id PK
        varchar name
        varchar email UK
        varchar password_hash
        enum role
        boolean is_active
        boolean must_change_password
        integer failed_login_attempts
        timestamptz locked_until
        integer version
        timestamptz created_at
        timestamptz updated_at
    }

    PATIENT {
        uuid id PK
        varchar full_name
        varchar phone
        varchar email
        boolean is_active
        integer version
        timestamptz created_at
        timestamptz updated_at
    }

    PROFESSIONAL {
        uuid id PK
        uuid user_id FK,UK
        varchar name
        integer default_appointment_duration_minutes
        boolean is_active
        integer version
        timestamptz created_at
        timestamptz updated_at
    }

    RECURRING_AVAILABILITY {
        uuid id PK
        uuid professional_id FK
        enum weekday
        time start_time
        time end_time
        integer version
        timestamptz created_at
        timestamptz updated_at
    }

    AVAILABILITY_BLOCK {
        uuid id PK
        uuid professional_id FK
        timestamptz start_at
        timestamptz end_at
        integer version
        timestamptz created_at
        timestamptz updated_at
    }

    APPOINTMENT {
        uuid id PK
        uuid patient_id FK
        uuid professional_id FK
        timestamptz start_at
        timestamptz end_at
        enum status
        timestamptz cancelled_at
        uuid cancelled_by_user_id FK
        timestamptz completed_at
        uuid completed_by_user_id FK
        timestamptz created_at
        timestamptz updated_at
    }

    SESSION {
        uuid id PK
        uuid user_id FK
        varchar token_hash UK
        timestamptz created_at
        timestamptz last_activity_at
        timestamptz expires_at
        timestamptz revoked_at
    }

    AUDIT_LOG {
        uuid id PK
        uuid user_id FK
        enum action
        enum affected_entity
        uuid affected_record_id
        timestamptz created_at
    }
```

# 6. RESTRIÇÕES E INTEGRIDADE DO BANCO

## 6.1 Chaves primárias

Todas as entidades utilizarão UUID v7 como chave primária.

As chaves estrangeiras também utilizarão o tipo `UUID`.

## 6.2 Chaves estrangeiras

As referências históricas utilizarão `ON DELETE RESTRICT`, impedindo que registros relacionados sejam excluídos fisicamente.

Não haverá exclusão física de entidades pela aplicação no MVP.

## 6.3 Restrições de valores

Serão implementadas restrições para:

- Duração padrão do profissional entre 5 e 240 minutos.
- Horário final posterior ao inicial.
- Contador de falhas de login não negativo.
- Versão maior ou igual a 1.
- Integridade dos campos de cancelamento e conclusão.
- Unicidade dos e-mails de usuários.
- Unicidade dos vínculos entre usuários e profissionais.
- Unicidade dos tokens armazenados como hash.

## 6.4 Prevenção de conflitos

Serão utilizadas restrições de exclusão do PostgreSQL (*Exclusion Constraints*) para:

1. Impedir sobreposição de agendamentos ativos do mesmo profissional.
2. Impedir sobreposição de disponibilidades recorrentes do mesmo profissional e dia da semana.
3. Impedir sobreposição de bloqueios do mesmo profissional.

Todos os intervalos utilizarão a convenção semiaberta `[início, fim)`.

Isso permite períodos consecutivos, mas impede sobreposições.

As operações também utilizarão transações no backend para manter a consistência entre validações e gravações.

## 6.5 Extensão do PostgreSQL

As restrições de exclusão que combinam igualdade de identificadores com sobreposição de intervalos poderão utilizar a extensão `btree_gist`.

A extensão deverá ser habilitada por migration antes da criação das restrições correspondentes.

# 7. ÍNDICES

Os índices serão definidos nas migrations conforme as consultas previstas.

| Tabela | Coluna(s) | Finalidade |
|---|---|---|
| users | email | Busca de login e unicidade |
| patients | full_name | Pesquisa de pacientes |
| patients | phone | Pesquisa e identificação de possíveis duplicidades |
| appointments | professional_id, start_at | Consulta de agenda |
| appointments | patient_id | Consulta do histórico do paciente |
| sessions | user_id | Localização e invalidação de sessões |
| audit_logs | user_id, created_at | Consulta de eventos por responsável e período |
| recurring_availabilities | professional_id, weekday | Consulta da disponibilidade semanal |
| availability_blocks | professional_id, start_at, end_at | Consulta dos bloqueios |

Índices criados automaticamente por restrições de unicidade ou exclusão não deverão ser duplicados.

# 8. CONTROLE DE CONCORRÊNCIA

As entidades editáveis utilizarão controle de concorrência otimista por meio da propriedade `version`.

O mecanismo será aplicado a:

- `User`.
- `Patient`.
- `Professional`.
- `RecurringAvailability`.
- `AvailabilityBlock`.

A versão será incrementada a cada atualização bem-sucedida.

Se um usuário tentar atualizar um registro com uma versão desatualizada, o backend rejeitará a operação e solicitará uma nova consulta dos dados.

As entidades `AuditLog` e `Session` não utilizarão esse mecanismo.

Para agendamentos, a prevenção de conflitos será garantida por transações e restrições de exclusão no PostgreSQL.

# 9. DATAS, HORÁRIOS E FUSO HORÁRIO

O sistema utilizará `America/Sao_Paulo` como referência de horário.

- Instantes de agendamentos, bloqueios, sessões, auditorias e campos de criação e atualização serão armazenados com `TIMESTAMPTZ`.
- Horários de disponibilidades recorrentes utilizarão `TIME`.
- Os horários serão tratados com precisão de minutos.
- A interface apresentará datas no formato `dd/mm/aaaa` e horários no formato de 24 horas.
- A aplicação deverá configurar e tratar explicitamente o fuso horário para evitar divergências entre os componentes.

# 10. SEGURANÇA E PRIVACIDADE

A modelagem considera os seguintes requisitos:

- Armazenamento de senhas por hash seguro.
- Armazenamento de hash dos tokens de sessão.
- Controle de acesso conforme perfil.
- Validação de permissões no backend.
- Preservação do histórico.
- Minimização dos dados pessoais coletados.
- Ausência de dados clínicos no MVP.
- Uso de dados fictícios em demonstrações e testes.
- Auditoria das operações relevantes.
- Proteção das credenciais e variáveis de ambiente.

A modelagem contribui para a proteção dos dados, mas não representa, isoladamente, garantia de conformidade com a LGPD. A conformidade também depende das finalidades e dos procedimentos efetivos de tratamento.

# 11. ESTRATÉGIA DE MIGRATIONS

O schema será controlado por migrations explícitas do TypeORM.

A opção `synchronize` permanecerá desativada.

As migrations deverão contemplar, em ordem adequada:

1. Criação dos tipos ENUM.
2. Criação das tabelas.
3. Definição das chaves primárias e estrangeiras.
4. Definição das restrições `CHECK` e `UNIQUE`.
5. Habilitação da extensão `btree_gist`.
6. Criação das restrições de exclusão.
7. Criação dos índices adicionais.

As migrations deverão possuir operações de reversão quando tecnicamente viável, respeitando a ordem inversa das dependências.

# 12. PONTOS DE IMPLEMENTAÇÃO A VALIDAR

Os seguintes detalhes deverão ser verificados durante a implementação, sem alterar as regras de negócio aprovadas:

- Configuração do TypeORM para UUID v7.
- Mapeamento dos ENUMs do PostgreSQL.
- Implementação das restrições de exclusão por migrations.
- Configuração de `btree_gist`.
- Implementação do controle de concorrência otimista.
- Tratamento transacional de agendamentos e alterações de disponibilidade.
- Normalização de e-mails, telefones e nomes no backend.
- Estratégia de atualização e revogação das sessões.
- Tradução dos valores dos ENUMs na interface.
- Testes de integridade e concorrência no PostgreSQL.

**Observação:** os valores dos ENUMs serão armazenados em inglês no banco e utilizados dessa forma na lógica da aplicação. A tradução para português será responsabilidade da camada de apresentação, sem alterar os valores persistidos.
