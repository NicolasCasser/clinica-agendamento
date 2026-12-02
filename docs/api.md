# API — ConsultaFácil

Contrato REST da API do ConsultaFácil. A documentação interativa fica em `/api/docs` e o documento OpenAPI em `/api/docs-json`.

## Visão geral

| Item | Valor |
| --- | --- |
| URL local | `http://localhost:3000/api` |
| Swagger | `http://localhost:3000/api/docs` |
| OpenAPI JSON | `http://localhost:3000/api/docs-json` |
| Formato | JSON (`application/json`) |
| Autenticação | `Authorization: Bearer <accessToken>` |
| Fuso operacional | `America/Sao_Paulo` |
| Identificadores | UUID v7 |
| Datas e horas | ISO 8601 com fuso, por exemplo `2030-01-07T10:00:00-03:00` |

Todas as rotas, exceto `POST /auth/login` e `GET /health`, exigem um access token válido. O token é um JWT HS256 associado a uma sessão persistida no banco.

### Sessão e troca obrigatória de senha

- A sessão expira após **8 horas** absolutas ou **30 minutos** de inatividade.
- O logout revoga a sessão atual.
- A desativação de uma conta revoga todas as sessões do usuário.
- Enquanto `mustChangePassword` for `true`, somente `GET /auth/me`, `POST /auth/logout` e `POST /auth/change-password` são permitidos. As demais rotas retornam `403`.

### Papéis

| Papel | Valor |
| --- | --- |
| Administrador | `administrator` |
| Recepcionista | `receptionist` |
| Profissional | `professional` |

### Paginação

As listas paginadas usam 20 registros por página:

```json
{
  "data": [],
  "meta": {
    "total": 0,
    "page": 1,
    "pageSize": 20,
    "totalPages": 0
  }
}
```

O parâmetro `page` é opcional e começa em `1`. A listagem de usuários não é paginada.

### Envelope de erro

Todos os erros usam o mesmo formato:

```json
{
  "statusCode": 409,
  "error": "Conflict",
  "message": "Já existe um agendamento ativo para este profissional no período informado.",
  "timestamp": "2026-12-01T12:00:00.000Z",
  "path": "/api/appointments"
}
```

Em erros de validação, `message` pode ser uma lista de mensagens.

| Código | Uso geral |
| --- | --- |
| `400` | Dados inválidos, regra de entrada violada ou referência inexistente |
| `401` | Token ausente, inválido, expirado ou sessão revogada |
| `403` | Papel sem permissão ou troca de senha obrigatória pendente |
| `404` | Recurso não encontrado |
| `409` | Conflito de unicidade, versão, sobreposição, disponibilidade ou transição de estado |
| `500` | Erro interno não exposto ao cliente |
| `503` | Banco indisponível no health check |

---

## Health

### `GET /health`

Público. Verifica a API e a conexão com o PostgreSQL.

**Resposta `200`**

```json
{
  "status": "ok",
  "database": "up",
  "timestamp": "2026-12-01T12:00:00.000Z"
}
```

**Erros:** `503` quando o banco não responde.

---

## Auth

### `POST /auth/login`

Público. Autentica um usuário ativo.

**Corpo**

| Campo | Tipo | Obrigatório | Regras |
| --- | --- | --- | --- |
| `email` | string | sim | e-mail válido, até 254 caracteres |
| `password` | string | sim | até 72 caracteres |

**Resposta `200`**

```json
{
  "accessToken": "eyJ...",
  "tokenType": "Bearer",
  "expiresIn": 28800,
  "user": {
    "id": "0192...",
    "name": "Maria Silva",
    "email": "maria@clinica.example",
    "role": "receptionist",
    "isActive": true,
    "mustChangePassword": false
  }
}
```

**Regras**

- Credenciais inválidas, conta inativa e conta bloqueada retornam a mesma mensagem genérica `401`.
- Após 5 falhas consecutivas, o login fica bloqueado por 5 minutos.
- O login bem-sucedido zera falhas e desbloqueia a conta.

### `POST /auth/logout`

Autenticado. Revoga a sessão atual.

**Resposta `204`:** sem corpo.

**Erros:** `401`.

### `GET /auth/me`

Autenticado. Permite `mustChangePassword = true`.

**Resposta `200`:** `UserResponse`.

### `POST /auth/change-password`

Autenticado. Permite `mustChangePassword = true`.

**Corpo**

| Campo | Tipo | Obrigatório | Regras |
| --- | --- | --- | --- |
| `currentPassword` | string | sim | até 72 caracteres |
| `newPassword` | string | sim | 8 a 72 caracteres |

**Resposta `204`:** sem corpo. A senha e `mustChangePassword` são atualizados.

**Erros:** `400` para senha atual inválida ou nova senha fora dos limites; `401`.

---

## Users

Todas as rotas exigem papel `administrator`.

### `POST /users`

Cria uma conta. A conta nasce ativa e com `mustChangePassword = true`.

**Corpo**

| Campo | Tipo | Obrigatório | Regras |
| --- | --- | --- | --- |
| `name` | string | sim | 1 a 150 caracteres |
| `email` | string | sim | e-mail válido, até 254 caracteres, único |
| `password` | string | sim | 8 a 72 caracteres |
| `role` | string | sim | `administrator`, `receptionist` ou `professional` |

**Resposta `201`:** `UserResponse`.

**Erros:** `400`, `409` para e-mail já cadastrado, `403`.

### `GET /users`

Lista contas ordenadas por nome.

**Resposta `200`:** array de `UserResponse`.

### `POST /users/:id/reset-password`

Redefine a senha para uma senha temporária e marca `mustChangePassword = true`.

**Corpo**

| Campo | Tipo | Obrigatório | Regras |
| --- | --- | --- | --- |
| `temporaryPassword` | string | sim | 8 a 72 caracteres |

**Resposta `204`:** sem corpo.

**Regras:** não desativa, não reativa, não desbloqueia e não revoga sessões existentes.

**Erros:** `400`, `404`, `403`.

### `PATCH /users/:id/active`

Ativa ou desativa uma conta.

**Corpo**

| Campo | Tipo | Obrigatório |
| --- | --- | --- |
| `isActive` | boolean | sim |

**Resposta `200`:** `UserResponse`.

**Regras:** a desativação revoga todas as sessões e registra auditoria `account_deactivated`.

**Erros:** `400`, `404`, `403`.

### UserResponse

| Campo | Tipo |
| --- | --- |
| `id` | UUID |
| `name` | string |
| `email` | string |
| `role` | `administrator` \| `receptionist` \| `professional` |
| `isActive` | boolean |
| `mustChangePassword` | boolean |

---

## Professionals

### `POST /professionals`

Papel `administrator`. Cadastra um profissional.

**Corpo**

| Campo | Tipo | Obrigatório | Regras |
| --- | --- | --- | --- |
| `name` | string | sim | 1 a 150 caracteres |
| `defaultAppointmentDurationMinutes` | inteiro | sim | 5 a 240 |
| `userId` | UUID ou `null` | não | conta com papel `professional` ainda não vinculada |

**Resposta `201`:** `ProfessionalResponse`.

**Erros**

- `400` se a conta não existir ou não tiver papel `professional`.
- `409` se a conta já estiver vinculada a outro profissional.
- `403` para papéis diferentes de administrador.

### `GET /professionals`

Autenticado. Lista e pesquisa profissionais.

**Query**

| Parâmetro | Tipo | Regras |
| --- | --- | --- |
| `page` | inteiro | mínimo 1, padrão 1 |
| `search` | string | até 150 caracteres, pesquisa por nome |
| `isActive` | boolean | filtra ativos/inativos |

**Resposta `200`:** lista paginada de `ProfessionalResponse`.

### `GET /professionals/:id`

Autenticado. Consulta um profissional.

**Resposta `200`:** `ProfessionalResponse`.

**Erros:** `404`.

### `PATCH /professionals/:id`

Papel `administrator`. Atualiza nome e/ou duração.

**Corpo**

| Campo | Tipo | Obrigatório | Regras |
| --- | --- | --- | --- |
| `name` | string | não | 1 a 150 caracteres |
| `defaultAppointmentDurationMinutes` | inteiro | não | 5 a 240 |
| `version` | inteiro | sim | versão atual do registro |

**Resposta `200`:** `ProfessionalResponse`.

**Erros:** `400`, `404`, `409` para versão desatualizada, `403`.

### `PATCH /professionals/:id/active`

Papel `administrator`. Ativa ou desativa um profissional.

**Corpo**

| Campo | Tipo | Obrigatório |
| --- | --- | --- |
| `isActive` | boolean | sim |
| `version` | inteiro | sim |

**Resposta `200`:** `ProfessionalResponse`.

**Regras:** a desativação é bloqueada com `409` enquanto existirem agendamentos futuros `scheduled`. A mensagem informa a quantidade pendente.

**Erros:** `400`, `404`, `409`, `403`.

### ProfessionalResponse

| Campo | Tipo |
| --- | --- |
| `id` | UUID |
| `userId` | UUID ou `null` |
| `name` | string |
| `defaultAppointmentDurationMinutes` | inteiro |
| `isActive` | boolean |
| `version` | inteiro |
| `createdAt` | data/hora ISO |
| `updatedAt` | data/hora ISO |

---

## Patients

### `POST /patients`

Papéis `administrator` e `receptionist`. Cadastra um paciente.

**Corpo**

| Campo | Tipo | Obrigatório | Regras |
| --- | --- | --- | --- |
| `fullName` | string | sim | 1 a 150 caracteres |
| `phone` | string | sim | 8 a 11 dígitos; a formatação é removida |
| `email` | string ou `null` | não | e-mail válido, até 254 caracteres; sem unicidade |

**Resposta `201`**

```json
{
  "patient": {
    "id": "0192...",
    "fullName": "João da Silva",
    "phone": "53999999999",
    "email": "joao@example.com",
    "isActive": true,
    "version": 1,
    "createdAt": "2026-12-01T12:00:00.000Z",
    "updatedAt": "2026-12-01T12:00:00.000Z"
  },
  "duplicatePhoneWarning": false
}
```

`duplicatePhoneWarning` é `true` quando já existe outro paciente com o mesmo telefone. O cadastro não é bloqueado.

**Erros:** `400`, `403`.

### `GET /patients`

Papéis `administrator` e `receptionist`. Lista e pesquisa pacientes.

Profissionais não acessam o diretório geral e recebem `403`.

**Query**

| Parâmetro | Tipo | Regras |
| --- | --- | --- |
| `page` | inteiro | mínimo 1, padrão 1 |
| `search` | string | até 150 caracteres; pesquisa nome e telefone |
| `phone` | string | 8 a 11 dígitos, busca exata |
| `isActive` | boolean | filtra ativos/inativos |

**Resposta `200`:** lista paginada de `PatientResponse`.

### `GET /patients/:id`

Autenticado.

- Administrador e recepcionista consultam qualquer paciente.
- Profissional consulta apenas paciente com pelo menos um agendamento vinculado a ele, em qualquer status.

**Resposta `200`:** `PatientResponse`.

**Erros:** `404`; `403` para profissional sem vínculo.

### `PATCH /patients/:id`

Papéis `administrator` e `receptionist`. Atualiza dados cadastrais.

**Corpo**

| Campo | Tipo | Obrigatório | Regras |
| --- | --- | --- | --- |
| `fullName` | string | não | 1 a 150 caracteres |
| `phone` | string | não | 8 a 11 dígitos |
| `email` | string ou `null` | não | envie `null` para remover |
| `version` | inteiro | sim | versão atual do registro |

**Resposta `200`:** `PatientResponse`.

**Erros:** `400`, `404`, `409` para versão desatualizada, `403`.

### `PATCH /patients/:id/active`

Papéis `administrator` e `receptionist`. Ativa ou inativa um paciente.

**Corpo**

| Campo | Tipo | Obrigatório |
| --- | --- | --- |
| `isActive` | boolean | sim |
| `version` | inteiro | sim |

**Resposta `200`:** `PatientResponse`.

**Regras:** a inativação é bloqueada com `409` enquanto existirem agendamentos futuros `scheduled`.

**Erros:** `400`, `404`, `409`, `403`.

### PatientResponse

| Campo | Tipo |
| --- | --- |
| `id` | UUID |
| `fullName` | string |
| `phone` | string |
| `email` | string ou `null` |
| `isActive` | boolean |
| `version` | inteiro |
| `createdAt` | data/hora ISO |
| `updatedAt` | data/hora ISO |

---

## Availability

A disponibilidade pertence a um profissional e é composta por períodos semanais recorrentes e bloqueios pontuais.

### Permissões

| Operação | Administrador | Recepcionista | Profissional |
| --- | --- | --- | --- |
| Consultar | qualquer | qualquer | somente a própria |
| Criar/editar/remover | qualquer | não | somente a própria |

### `GET /professionals/:professionalId/availability`

Autenticado, respeitando a tabela acima.

**Resposta `200`**

```json
{
  "recurringAvailabilities": [
    {
      "id": "0192...",
      "professionalId": "0192...",
      "weekday": "monday",
      "startTime": "08:00",
      "endTime": "12:00",
      "version": 1,
      "createdAt": "2026-12-01T12:00:00.000Z",
      "updatedAt": "2026-12-01T12:00:00.000Z"
    }
  ],
  "blocks": []
}
```

**Erros:** `403`, `404`.

### `POST /professionals/:professionalId/availability`

Cria um período recorrente.

**Corpo**

| Campo | Tipo | Obrigatório | Regras |
| --- | --- | --- | --- |
| `weekday` | string | sim | `monday` a `sunday` |
| `startTime` | string | sim | `HH:mm` |
| `endTime` | string | sim | `HH:mm`, posterior ao início |

**Resposta `201`:** `RecurringAvailabilityResponse`.

**Regras**

- Períodos sobrepostos no mesmo dia e profissional são rejeitados com `409`.
- Períodos consecutivos são permitidos.
- A alteração é revertida se invalidar agendamentos futuros `scheduled`.

**Erros:** `400`, `403`, `404`, `409`.

### `PATCH /professionals/:professionalId/availability/:id`

Atualiza um período recorrente.

**Corpo:** campos opcionais `weekday`, `startTime`, `endTime` e `version` obrigatório.

**Resposta `200`:** `RecurringAvailabilityResponse`.

**Erros:** `400`, `403`, `404`, `409` para versão desatualizada, sobreposição ou agendamentos afetados.

### `DELETE /professionals/:professionalId/availability/:id?version=1`

Remove um período recorrente. A versão vai na query string.

**Resposta `204`:** sem corpo.

**Erros:** `400`, `403`, `404`, `409`.

### `POST /professionals/:professionalId/blocks`

Cria um bloqueio pontual.

**Corpo**

| Campo | Tipo | Obrigatório | Regras |
| --- | --- | --- | --- |
| `startAt` | ISO 8601 | sim | instante inicial |
| `endAt` | ISO 8601 | sim | posterior ao início |

**Resposta `201`:** `AvailabilityBlockResponse`.

**Regras:** bloqueios sobrepostos para o mesmo profissional são rejeitados com `409`; a alteração é revertida se invalidar agendamentos futuros `scheduled`.

**Erros:** `400`, `403`, `404`, `409`.

### `PATCH /professionals/:professionalId/blocks/:id`

Atualiza um bloqueio.

**Corpo:** `startAt` e `endAt` opcionais; `version` obrigatório.

**Resposta `200`:** `AvailabilityBlockResponse`.

**Erros:** `400`, `403`, `404`, `409`.

### `DELETE /professionals/:professionalId/blocks/:id?version=1`

Remove um bloqueio. A versão vai na query string.

**Resposta `204`:** sem corpo.

**Erros:** `400`, `403`, `404`, `409`.

### RecurringAvailabilityResponse

| Campo | Tipo |
| --- | --- |
| `id` | UUID |
| `professionalId` | UUID |
| `weekday` | `monday` a `sunday` |
| `startTime` | `HH:mm` |
| `endTime` | `HH:mm` |
| `version` | inteiro |
| `createdAt` | data/hora ISO |
| `updatedAt` | data/hora ISO |

### AvailabilityBlockResponse

| Campo | Tipo |
| --- | --- |
| `id` | UUID |
| `professionalId` | UUID |
| `startAt` | data/hora ISO |
| `endAt` | data/hora ISO |
| `version` | inteiro |
| `createdAt` | data/hora ISO |
| `updatedAt` | data/hora ISO |

---

## Appointments

### `POST /appointments`

Papéis `administrator` e `receptionist`. Cria um agendamento.

**Corpo**

| Campo | Tipo | Obrigatório | Regras |
| --- | --- | --- | --- |
| `patientId` | UUID | sim | paciente existente e ativo |
| `professionalId` | UUID | sim | profissional existente e ativo |
| `startAt` | ISO 8601 | sim | início no futuro |

**Resposta `201`**

```json
{
  "id": "0192...",
  "patientId": "0192...",
  "patientName": "João da Silva",
  "professionalId": "0192...",
  "professionalName": "Dra. Ana Souza",
  "startAt": "2030-01-07T10:00:00.000Z",
  "endAt": "2030-01-07T10:30:00.000Z",
  "status": "scheduled",
  "cancelledAt": null,
  "cancelledByUserId": null,
  "completedAt": null,
  "completedByUserId": null,
  "createdAt": "2026-12-01T12:00:00.000Z",
  "updatedAt": "2026-12-01T12:00:00.000Z"
}
```

**Regras de criação**

- O término é calculado pela duração padrão do profissional.
- O início deve seguir intervalos iguais à duração, contados a partir do início do período de disponibilidade.
- O agendamento deve caber integralmente em um único período recorrente.
- O período não pode coincidir com bloqueio.
- Não pode haver sobreposição com outro agendamento `scheduled` do mesmo profissional.
- Paciente e profissional devem estar ativos.
- O início não pode estar no passado.
- A criação é transacional e protegida por lock por profissional/paciente e pela exclusion constraint do PostgreSQL.

**Erros:** `400` para dados inválidos, início no passado, paciente/profissional inativo ou desalinhamento de intervalo; `404` para paciente/profissional inexistente; `409` para disponibilidade, bloqueio ou sobreposição; `403`.

### `GET /appointments`

Autenticado. Lista agendas.

**Query**

| Parâmetro | Tipo | Regras |
| --- | --- | --- |
| `page` | inteiro | mínimo 1, padrão 1 |
| `date` | `AAAA-MM-DD` | filtra pelo dia local de início |
| `status` | string | `scheduled`, `cancelled` ou `completed` |
| `professionalId` | UUID | profissional deve consultar apenas o próprio |
| `patientId` | UUID | filtra por paciente |
| `search` | string | até 150 caracteres; nome do paciente ou do profissional |

**Permissões**

- Administrador e recepcionista consultam todas as agendas.
- Profissional consulta somente a própria agenda. Se informar outro `professionalId`, recebe `403`.

**Resposta `200`:** lista paginada de `AppointmentResponse`.

**Erros:** `400`, `403`.

### `GET /appointments/:id`

Autenticado. Consulta um agendamento.

**Resposta `200`:** `AppointmentResponse`.

**Erros:** `404`; `403` se o profissional não for o responsável.

### `PATCH /appointments/:id/cancel`

Papéis `administrator` e `receptionist`. Cancela um agendamento.

**Resposta `200`:** `AppointmentResponse` com `status = "cancelled"`, `cancelledAt` e `cancelledByUserId` preenchidos.

**Regras**

- Somente `scheduled` pode ser cancelado.
- O registro é preservado; não há exclusão física.
- A operação gera auditoria `appointment_cancelled`.

**Erros:** `404`; `409` se o status não for `scheduled`; `403`.

### `PATCH /appointments/:id/complete`

Papéis `administrator` e `professional`. Conclui um agendamento.

**Resposta `200`:** `AppointmentResponse` com `status = "completed"`, `completedAt` e `completedByUserId` preenchidos.

**Regras**

- Somente `scheduled` pode ser concluído.
- Administrador conclui qualquer agendamento; profissional conclui somente os próprios.
- Recepcionista recebe `403`.
- A operação gera auditoria `appointment_completed`.

**Erros:** `404`; `409` se o status não for `scheduled`; `403`.

### AppointmentResponse

| Campo | Tipo |
| --- | --- |
| `id` | UUID |
| `patientId` | UUID |
| `patientName` | string |
| `professionalId` | UUID |
| `professionalName` | string |
| `startAt` | data/hora ISO |
| `endAt` | data/hora ISO |
| `status` | `scheduled` \| `cancelled` \| `completed` |
| `cancelledAt` | data/hora ISO ou `null` |
| `cancelledByUserId` | UUID ou `null` |
| `completedAt` | data/hora ISO ou `null` |
| `completedByUserId` | UUID ou `null` |
| `createdAt` | data/hora ISO |
| `updatedAt` | data/hora ISO |

---

## Fluxos principais

### Primeiro acesso

1. Administrador autentica em `POST /auth/login`.
2. Administrador cria contas em `POST /users`.
3. A conta criada autentica e altera a senha em `POST /auth/change-password`.
4. A conta passa a acessar as demais rotas conforme o papel.

### Configuração de agenda

1. Administrador cria a conta profissional e o registro em `POST /professionals`, vinculando `userId`.
2. Administrador ou o próprio profissional cadastra períodos em `POST /professionals/:id/availability`.
3. Bloqueios pontuais são cadastrados em `POST /professionals/:id/blocks`.
4. Recepção cadastra pacientes em `POST /patients`.
5. Recepção ou administração cria agendamentos em `POST /appointments`.
6. A recepção pode cancelar; administração e o profissional responsável podem concluir.

### Auditoria

As operações abaixo não possuem endpoint próprio; são registradas na tabela `audit_logs`:

- criação, cancelamento e conclusão de agendamentos;
- alteração de disponibilidade e bloqueios;
- desativação de conta.
