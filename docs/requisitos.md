# Especificação de Requisitos de Software
## Sistema Web de Agendamento para Clínica

**Arquivo:** `docs/requisitos.md`  
**Versão:** 1.1  
**Data:** 27 de outubro de 2026  
**Status:** Consolidado para revisão e aprovação da equipe

---

## 1. Finalidade

Este documento especifica os requisitos funcionais, regras de negócio, requisitos não funcionais, restrições técnicas e critérios de aceitação do sistema web de agendamento para uma clínica com múltiplos profissionais.

O documento deverá orientar o desenvolvimento do MVP e servir como referência para implementação, testes e validação.

A criação das entidades de domínio e das migrações do banco de dados deverá aguardar a revisão e a aprovação dos requisitos e das regras de negócio.

## 2. Escopo do sistema

### 2.1 Objetivo

O sistema permitirá que a equipe administrativa gerencie pacientes, profissionais, disponibilidades e agendamentos. Os profissionais poderão consultar a própria agenda, administrar a própria disponibilidade e concluir os próprios atendimentos.

### 2.2 Incluído no MVP

- Autenticação e autorização por papel.
- Administração de contas de usuário.
- Cadastro e manutenção de profissionais.
- Cadastro e manutenção de pacientes.
- Configuração de disponibilidades recorrentes e bloqueios pontuais.
- Criação, consulta, cancelamento e conclusão de agendamentos.
- Prevenção de conflitos de agenda.
- Preservação do histórico dos registros.
- Auditoria interna de operações críticas.
- Backup e restauração documentados.
- Testes automatizados das regras críticas do backend.
- Testes manuais dos principais fluxos da interface.
- Interface responsiva em português do Brasil.
- Paginação, pesquisa e filtros básicos.
- Documentação da API por Swagger/OpenAPI.
- Execução local por Docker Compose.

### 2.3 Fora do escopo do MVP

- Cadastro, login ou agendamento pelo próprio paciente.
- Portal do paciente.
- Prontuário, diagnósticos, prescrições e registros clínicos.
- Pagamentos, faturamento e convênios.
- Notificações automáticas por e-mail ou SMS.
- Integração com calendários externos.
- Gestão automática de feriados.
- Tipos de consulta com durações diferentes.
- Alteração individual da duração de um agendamento.
- Impressão de agendas.
- Exportação de listas para CSV ou outros formatos.
- Central de notificações.
- Internacionalização e suporte a múltiplos fusos horários.
- Hospedagem pública ou infraestrutura de produção.
- Exclusão física de contas e agendamentos pela interface.
- Carga inicial automatizada de dados de demonstração.
- Pipeline complexo de integração contínua.

## 3. Atores e papéis

### 3.1 Administrador

Responsável pela administração geral do sistema. Pode gerenciar contas, profissionais, disponibilidades, pacientes e agendamentos, respeitando as regras de negócio.

### 3.2 Recepcionista

Responsável pelo atendimento administrativo, cadastro e manutenção de pacientes, criação e cancelamento de agendamentos e consulta das agendas.

### 3.3 Profissional

Responsável por consultar a própria agenda, gerenciar a própria disponibilidade e concluir os próprios atendimentos elegíveis.

### 3.4 Paciente

O paciente é uma pessoa cadastrada no sistema, mas não possui conta de usuário nem acesso direto à aplicação no MVP.

## 4. Requisitos funcionais

### 4.1 Autenticação e contas

**RF-001 — Autenticação de usuários**

O sistema deverá permitir que usuários cadastrados e ativos se autentiquem por meio de suas credenciais.

**RF-002 — Ausência de cadastro público**

O sistema não deverá oferecer cadastro público de contas.

**RF-003 — Criação de contas**

Somente o administrador poderá criar contas de usuário.

**RF-004 — Papéis de usuário**

O sistema deverá suportar os papéis administrador, recepcionista e profissional.

**RF-005 — Vínculo de conta profissional**

Cada conta com papel profissional deverá estar vinculada a um único registro profissional.

**RF-006 — Desativação de conta**

O administrador poderá desativar uma conta de usuário.

**RF-007 — Reativação de conta**

O administrador poderá reativar uma conta anteriormente desativada.

**RF-008 — Bloqueio de conta desativada**

Uma conta desativada não poderá autenticar-se nem acessar funcionalidades protegidas.

**RF-009 — Invalidação de sessões na desativação**

Ao desativar uma conta, o sistema deverá invalidar todas as sessões ou tokens associados a ela.

**RF-010 — Preservação do histórico de contas**

A desativação de uma conta não deverá excluir seu histórico nem seus vínculos com registros existentes.

**RF-011 — Ausência de exclusão de contas**

O sistema não deverá permitir a exclusão física de contas pela interface.

**RF-012 — Redefinição administrativa de senha**

O administrador poderá redefinir a senha de outro usuário por meio de uma senha temporária segura.

**RF-013 — Troca obrigatória após redefinição**

O usuário cuja senha tenha sido redefinida deverá alterá-la antes de acessar outras funcionalidades protegidas.

**RF-014 — Redefinição sem reativação**

A redefinição de senha não deverá reativar uma conta desativada.

**RF-015 — Alteração da própria senha**

Todo usuário autenticado poderá alterar sua própria senha mediante informação da senha atual.

**RF-016 — Ausência de recuperação por e-mail**

O MVP não deverá oferecer recuperação de senha por e-mail.

### 4.2 Gestão de profissionais

**RF-017 — Cadastro de profissionais**

O administrador poderá cadastrar registros de profissionais.

**RF-018 — Manutenção de profissionais**

O administrador poderá editar os dados dos profissionais cadastrados.

**RF-019 — Duração padrão de atendimento**

Cada profissional deverá possuir uma duração padrão de atendimento expressa em minutos.

**RF-020 — Desativação de profissional**

O administrador poderá desativar um registro profissional, respeitando as regras de agendamentos futuros.

**RF-021 — Exclusão de profissional**

A desativação do registro profissional deverá preservar seu histórico.

**RF-022 — Separação entre conta e registro profissional**

O estado do registro profissional deverá ser independente do estado da conta de usuário associada.

**RF-023 — Exclusão de profissionais das novas opções de agendamento**

Profissionais desativados não deverão aparecer como opções para novos agendamentos.

**RF-024 — Bloqueio de desativação com agendamentos futuros**

Se houver agendamentos futuros com status `agendado` para o profissional, o sistema deverá impedir a desativação e informar a quantidade de agendamentos pendentes.

**RF-025 — Resolução manual de agendamentos**

Antes de tentar desativar o profissional novamente, o administrador deverá cancelar ou reorganizar manualmente os agendamentos pendentes.

### 4.3 Gestão de pacientes

**RF-026 — Cadastro de pacientes**

O administrador e a recepcionista poderão cadastrar pacientes.

**RF-027 — Consulta de pacientes**

O administrador e a recepcionista poderão consultar pacientes cadastrados.

**RF-028 — Edição de pacientes**

O administrador e a recepcionista poderão editar dados cadastrais dos pacientes.

**RF-029 — Pesquisa de pacientes existentes**

Antes de cadastrar um paciente, o sistema deverá permitir pesquisar pacientes existentes.

**RF-030 — Alerta de telefone duplicado**

Quando o telefone informado já estiver cadastrado, o sistema deverá alertar o usuário para verificar o possível cadastro existente.

**RF-031 — Permissão para continuar após alerta**

O sistema deverá permitir prosseguir com o cadastro após o alerta de telefone duplicado, pois um mesmo telefone pode ser compartilhado por pessoas diferentes.

**RF-032 — Inativação de pacientes**

O administrador e a recepcionista poderão inativar pacientes, respeitando as regras relativas a agendamentos futuros.

**RF-033 — Preservação do histórico do paciente**

A inativação de um paciente deverá preservar seu histórico e os registros de agendamento existentes.

**RF-034 — Exclusão de pacientes das novas opções de agendamento**

Pacientes inativos não deverão aparecer como opções para novos agendamentos.

**RF-035 — Bloqueio de inativação com agendamentos futuros**

Se houver agendamentos futuros com status `agendado` para o paciente, a inativação deverá ser bloqueada até que esses agendamentos sejam resolvidos.

**RF-036 — Consulta restrita de pacientes pelo profissional**

O profissional poderá consultar apenas os dados básicos de pacientes que tenham agendamentos vinculados a ele.

**RF-037 — Proibição de pesquisa geral pelo profissional**

O profissional não poderá navegar ou pesquisar no diretório geral de pacientes.

**RF-038 — Proibição de edição de pacientes pelo profissional**

O profissional não poderá editar os dados cadastrais dos pacientes.

### 4.4 Gestão de disponibilidade

**RF-039 — Disponibilidade recorrente semanal**

O sistema deverá permitir configurar períodos recorrentes semanais de disponibilidade para cada profissional.

**RF-040 — Bloqueios pontuais**

O sistema deverá permitir configurar bloqueios pontuais por data e horário para um profissional.

**RF-041 — Gestão administrativa da disponibilidade**

O administrador poderá gerenciar a disponibilidade de qualquer profissional.

**RF-042 — Gestão da própria disponibilidade**

O profissional poderá gerenciar somente a própria disponibilidade.

**RF-043 — Restrição de disponibilidade à recepção**

A recepcionista não poderá alterar a disponibilidade dos profissionais.

**RF-044 — Consulta de disponibilidade**

O sistema deverá considerar os períodos disponíveis e os bloqueios ao apresentar opções de agendamento.

**RF-045 — Bloqueio de horários indisponíveis**

O sistema deverá impedir agendamentos fora dos períodos disponíveis ou dentro de bloqueios.

**RF-046 — Agendamento integral no período disponível**

O horário completo do agendamento deverá caber dentro de um período de disponibilidade.

**RF-047 — Rejeição de alteração incompatível com agendamentos existentes**

Se uma alteração da disponibilidade recorrente ou a inclusão de um bloqueio invalidar agendamentos existentes com status `agendado`, o sistema deverá rejeitar a alteração.

**RF-048 — Preservação da disponibilidade anterior**

Quando uma alteração for rejeitada por afetar agendamentos existentes, a disponibilidade anteriormente configurada deverá permanecer inalterada.

**RF-049 — Resolução prévia dos conflitos de disponibilidade**

O usuário deverá resolver os agendamentos afetados antes de tentar novamente a alteração da disponibilidade.

### 4.5 Agendamentos

**RF-050 — Criação de agendamentos**

O administrador e a recepcionista poderão criar agendamentos.

**RF-051 — Associação do agendamento**

Cada agendamento deverá estar associado a um paciente e a um profissional.

**RF-052 — Cálculo automático do término**

O backend deverá calcular automaticamente o horário de término a partir do início e da duração padrão do profissional.

**RF-053 — Intervalos de início**

Os horários de início disponíveis deverão seguir intervalos iguais à duração padrão do profissional.

**RF-054 — Validação de duração**

O backend deverá validar que a duração configurada para o profissional é positiva.

**RF-055 — Proibição de início no passado**

O sistema não deverá permitir a criação de agendamentos cujo início esteja no passado.

**RF-056 — Validação do estado do profissional**

O sistema deverá impedir a criação de novos agendamentos para profissionais desativados.

**RF-057 — Validação do estado do paciente**

O sistema deverá impedir a criação de novos agendamentos para pacientes inativos.

**RF-058 — Validação da disponibilidade**

O backend deverá validar a disponibilidade do profissional ao criar um agendamento.

**RF-059 — Prevenção de sobreposição**

O sistema deverá impedir a criação de agendamentos que se sobreponham a outros agendamentos ativos do mesmo profissional.

**RF-060 — Validação no backend**

As regras de criação de agendamento deverão ser verificadas no backend, independentemente das validações da interface.

**RF-061 — Proteção contra conflitos concorrentes**

O sistema deverá impedir que operações simultâneas criem agendamentos incompatíveis para o mesmo profissional.

**RF-062 — Ausência de horizonte máximo**

O sistema não deverá impor um horizonte máximo fixo para agendamentos futuros.

**RF-063 — Identificador do agendamento**

Cada agendamento deverá possuir um identificador numérico interno único, exibido quando necessário.

**RF-064 — Ausência de código formatado**

O MVP não deverá criar um código de agendamento formatado separado do identificador interno.

### 4.6 Consulta de agendas

**RF-065 — Consulta de todas as agendas pelo administrador**

O administrador poderá consultar as agendas de todos os profissionais.

**RF-066 — Consulta de todas as agendas pela recepção**

A recepcionista poderá consultar as agendas de todos os profissionais.

**RF-067 — Consulta da própria agenda pelo profissional**

O profissional poderá consultar somente a própria agenda.

**RF-068 — Paginação de listas**

As listas longas deverão apresentar 20 registros por página.

**RF-069 — Pesquisa por nome**

O sistema deverá oferecer pesquisa simples por nome de paciente e profissional, conforme as permissões do usuário.

**RF-070 — Filtros básicos**

O sistema deverá oferecer filtros básicos por data e status, conforme aplicável.

**RF-071 — Respeito às permissões nas consultas**

As pesquisas, filtros e paginações deverão respeitar as permissões do usuário e não poderão revelar registros não autorizados.

### 4.7 Cancelamento e conclusão

**RF-072 — Cancelamento pela administração**

O administrador poderá cancelar agendamentos elegíveis.

**RF-073 — Cancelamento pela recepção**

A recepcionista poderá cancelar agendamentos elegíveis.

**RF-074 — Proibição de cancelamento pelo profissional**

O profissional não poderá cancelar agendamentos.

**RF-075 — Registro do cancelamento**

O sistema deverá registrar quem cancelou o agendamento e quando ocorreu o cancelamento.

**RF-076 — Preservação de agendamentos cancelados**

Agendamentos cancelados deverão permanecer no histórico.

**RF-077 — Ausência de exclusão física de agendamentos**

O sistema não deverá permitir a exclusão física de agendamentos pela interface.

**RF-078 — Ausência de reativação direta**

Um agendamento cancelado não poderá ser reativado diretamente.

**RF-079 — Reagendamento por cancelamento e nova criação**

A alteração de data ou horário deverá ser realizada mediante cancelamento do agendamento anterior e criação de um novo.

**RF-080 — Ausência de vínculo obrigatório entre reagendamentos**

O MVP não exigirá vínculo explícito entre o agendamento cancelado e o novo agendamento.

**RF-081 — Conclusão pelo administrador**

O administrador poderá marcar como concluído qualquer agendamento elegível.

**RF-082 — Conclusão pelo profissional responsável**

O profissional poderá marcar como concluídos somente os próprios agendamentos elegíveis.

**RF-083 — Proibição de conclusão pela recepção**

A recepcionista não poderá marcar agendamentos como concluídos.

### 4.8 Auditoria e histórico

**RF-084 — Auditoria de criação de agendamento**

O sistema deverá registrar eventos de auditoria referentes à criação de agendamentos.

**RF-085 — Auditoria de cancelamento de agendamento**

O sistema deverá registrar eventos de auditoria referentes ao cancelamento de agendamentos.

**RF-086 — Auditoria de conclusão de agendamento**

O sistema deverá registrar eventos de auditoria referentes à conclusão de agendamentos.

**RF-087 — Auditoria de desativação de conta**

O sistema deverá registrar eventos de auditoria referentes à desativação de contas.

**RF-088 — Auditoria de alterações de disponibilidade**

O sistema deverá registrar eventos de auditoria referentes às alterações de disponibilidade.

**RF-089 — Dados mínimos da auditoria**

Cada evento de auditoria deverá registrar o usuário responsável, o instante da operação e o tipo de operação.

**RF-090 — Ausência de tela própria de auditoria**

Os registros de auditoria serão internos e não haverá tela própria para consultá-los no MVP.

**RF-091 — Ausência de exclusão automática da auditoria**

O sistema não deverá excluir automaticamente os registros de auditoria no MVP.

### 4.9 Interface e comunicação com o usuário

**RF-092 — Interface em português do Brasil**

A interface deverá apresentar textos e mensagens em português do Brasil.

**RF-093 — Identificação do usuário autenticado**

A interface deverá exibir o nome e o papel do usuário autenticado.

**RF-094 — Opção de logout**

A interface deverá disponibilizar uma opção para encerrar a sessão.

**RF-095 — Mensagens temporárias de resultado**

O sistema deverá apresentar mensagens temporárias de sucesso, erro ou conflito.

**RF-096 — Mensagens seguras**

As mensagens apresentadas ao usuário deverão ser compreensíveis e não deverão expor detalhes técnicos internos.

**RF-097 — Indicação de indisponibilidade do backend**

Quando o backend estiver indisponível, a interface deverá informar que a operação não foi confirmada.

**RF-098 — Confirmação real das operações**

A interface não poderá apresentar uma operação como concluída sem confirmação do servidor.

**RF-099 — Nova tentativa manual**

Após uma falha de comunicação, o usuário poderá iniciar manualmente uma nova tentativa.

**RF-100 — Preservação temporária de formulários**

Após uma falha, o sistema deverá preservar temporariamente os valores do formulário na tela quando isso for viável e seguro.

**RF-101 — Ausência de reenvio automático**

O sistema não deverá reenviar automaticamente uma operação protegida após falha de conexão ou expiração de sessão.

**RF-102 — Ausência de persistência local dos formulários**

Os valores preservados temporariamente após falhas não deverão ser armazenados em armazenamento local persistente do navegador.

## 5. Regras de negócio

### RN-001 — Uma clínica

O MVP representa uma única clínica, que poderá ter vários profissionais.

### RN-002 — Responsabilidade pelo agendamento

Somente administrador e recepcionista poderão criar agendamentos.

### RN-003 — Criação de contas

Somente o administrador poderá criar contas de usuário.

### RN-004 — Vínculo profissional

Cada conta com papel profissional estará vinculada a um único registro profissional.

### RN-005 — Duração do atendimento

A duração do agendamento será derivada da duração padrão configurada para o profissional.

### RN-006 — Duração positiva

A duração padrão de atendimento deverá ser um valor positivo em minutos.

### RN-007 — Horários de início

Os horários de início seguirão intervalos iguais à duração padrão do profissional.

### RN-008 — Ajuste integral à disponibilidade

Um agendamento deverá caber integralmente dentro de um período disponível.

### RN-009 — Bloqueios

Um horário bloqueado não poderá receber novo agendamento.

### RN-010 — Sobreposição por profissional

Não poderá haver sobreposição entre agendamentos com status `agendado` para o mesmo profissional.

### RN-011 — Estados dos agendamentos

Os únicos estados de agendamento no MVP serão `agendado`, `cancelado` e `concluído`.

### RN-012 — Estado inicial

Todo novo agendamento deverá começar com status `agendado`.

### RN-013 — Transições permitidas

As únicas transições de estado permitidas serão:

- `agendado` → `cancelado`.
- `agendado` → `concluído`.

### RN-014 — Cancelados e concluídos não bloqueiam horários

Somente agendamentos `agendado` bloquearão horários para fins de conflito.

### RN-015 — Agendamentos no passado

Um novo agendamento não poderá ter início no passado.

### RN-016 — Conclusão de agendamento

Somente um agendamento com status `agendado` poderá ser concluído.

### RN-017 — Cancelados não podem ser concluídos

Um agendamento cancelado não poderá ser marcado como concluído.

### RN-018 — Sem estado de confirmação

Não haverá estado separado de confirmação de agendamento.

### RN-019 — Sem duração individual

A duração não poderá ser alterada individualmente por agendamento.

### RN-020 — Sem horizonte máximo fixo

Qualquer data futura poderá ser utilizada, desde que todas as regras de disponibilidade e consistência sejam atendidas.

### RN-021 — Desativação de profissional

A desativação de um profissional será bloqueada enquanto houver agendamentos futuros com status `agendado`. O sistema informará a quantidade de pendências.

### RN-022 — Inativação de paciente

A inativação de um paciente será bloqueada enquanto houver agendamentos futuros com status `agendado`.

### RN-023 — Resolução manual de pendências

Agendamentos que impedem a desativação de um profissional ou a inativação de um paciente deverão ser resolvidos manualmente antes de uma nova tentativa.

### RN-024 — Alteração de disponibilidade

Uma alteração de disponibilidade que invalide agendamentos existentes com status `agendado` deverá ser rejeitada sem modificar a configuração anterior.

### RN-025 — Concorrência

A criação de agendamentos e a alteração de disponibilidade deverão ser protegidas contra operações simultâneas inconsistentes.

### RN-026 — Histórico preservado

Contas, pacientes, profissionais e agendamentos deverão preservar os registros históricos pertinentes quando desativados, inativados ou cancelados.

### RN-027 — Reagendamento

O reagendamento será feito pelo cancelamento do agendamento anterior e pela criação de um novo.

### RN-028 — Identificador

O agendamento utilizará um ID numérico interno único, sem código formatado adicional.

### RN-029 — Fuso horário

O fuso horário operacional será `America/Sao_Paulo`.

### RN-030 — Acesso do profissional a pacientes

O profissional poderá consultar dados básicos apenas de pacientes com agendamentos vinculados a ele. Não poderá pesquisar o diretório geral nem editar os dados cadastrais.

### RN-031 — Acesso à disponibilidade

O administrador poderá alterar a disponibilidade de qualquer profissional; o profissional poderá alterar apenas a própria; a recepcionista não poderá alterá-la.

### RN-032 — Sem exclusão física pela interface

Não haverá exclusão física de contas ou agendamentos pela interface. A correção de um agendamento incorreto deverá ser feita por cancelamento.

### RN-033 — Exportação

O MVP não oferecerá exportação de listas para CSV ou outros formatos.

### RN-034 — Retenção da auditoria

Os registros de auditoria não terão prazo fixo nem exclusão automática no MVP. A política de retenção deverá ser revisada conforme as obrigações legais e a necessidade.

## 6. Requisitos de segurança e privacidade

### RS-001 — Armazenamento de senhas

As senhas deverão ser armazenadas somente como hashes produzidos por algoritmo apropriado para senhas, com salt e custo computacional adequado.

### RS-002 — Proibição de senhas em texto puro

Senhas não poderão ser armazenadas em texto puro nem registradas em logs.

### RS-003 — Tamanho mínimo da senha

As senhas deverão ter no mínimo oito caracteres. Não haverá outras regras obrigatórias de composição no MVP.

### RS-004 — Limitação de tentativas

Após cinco falhas consecutivas de autenticação, novas tentativas deverão ser bloqueadas por cinco minutos.

### RS-005 — Mensagens de autenticação

As mensagens de erro de autenticação não deverão revelar se a conta informada existe.

### RS-006 — Duração máxima da sessão

Cada sessão terá duração máxima de oito horas, sem renovação automática.

### RS-007 — Expiração por inatividade

A sessão deverá expirar após 30 minutos de inatividade.

### RS-008 — Logout

O logout deverá invalidar a sessão encerrada.

### RS-009 — Invalidação por desativação

A desativação de uma conta deverá invalidar todas as sessões ou tokens associados à conta.

### RS-010 — Múltiplas sessões

O sistema permitirá múltiplas sessões simultâneas por conta, respeitados os limites de duração e inatividade.

### RS-011 — Validação da sessão no backend

O backend deverá verificar a validade da sessão e o estado ativo da conta nas operações protegidas.

### RS-012 — Autorização no servidor

Todas as operações protegidas deverão validar no backend o papel do usuário e, quando aplicável, o vínculo com o registro ou recurso solicitado.

### RS-013 — Limitação de acesso a pacientes

O backend deverá verificar se o profissional possui vínculo com o agendamento antes de permitir acesso aos dados básicos do paciente associado.

### RS-014 — Minimização dos dados de pacientes

O MVP coletará somente nome completo, telefone e, opcionalmente, e-mail para fins de identificação, contato e agendamento.

### RS-015 — Ausência de dados clínicos

O sistema não armazenará prontuários, diagnósticos, prescrições ou outros registros clínicos no MVP.

### RS-016 — Ausência de dados adicionais

O MVP não coletará CPF, endereço ou data de nascimento dos pacientes.

### RS-017 — Proteção dos logs

Os logs não deverão conter senhas nem dados pessoais desnecessários.

### RS-018 — Dados fictícios em demonstrações

Demonstrações, exemplos da API e testes deverão utilizar dados fictícios, não dados reais de pacientes.

### RS-019 — Proteção dos backups

O acesso aos arquivos de backup deverá ser restrito.

### RS-020 — Configuração de segredos

Os arquivos `.env` locais não deverão ser versionados. O repositório deverá conter um `.env.example` sem segredos reais.

### RS-021 — Documentação segura da API

O Swagger/OpenAPI não deverá expor credenciais nem dados reais de pacientes.

### RS-022 — Consideração da LGPD

O tratamento de dados pessoais deverá considerar a Lei nº 13.709/2018 (LGPD), especialmente os princípios de finalidade, adequação, necessidade, segurança e prevenção.

### RS-023 — Revisão da retenção

A política de retenção de auditoria deverá ser revista conforme a necessidade operacional e as obrigações legais aplicáveis.

## 7. Requisitos não funcionais

### RNF-001 — Responsividade

A interface deverá ser responsiva, priorizando computadores utilizados pela recepção, mas permanecendo utilizável em tablets e celulares.

### RNF-002 — Idioma

A interface deverá utilizar português do Brasil.

### RNF-003 — Formato de data

As datas deverão ser exibidas no formato `dd/mm/aaaa`.

### RNF-004 — Formato de horário

Os horários deverão utilizar o formato de 24 horas.

### RNF-005 — Fuso horário da aplicação

A aplicação deverá utilizar `America/Sao_Paulo` para interpretar e apresentar os horários.

### RNF-006 — Armazenamento de instantes

Os instantes deverão ser armazenados no PostgreSQL usando `timestamptz`, com interpretação correta no fuso horário operacional.

### RNF-007 — Acessibilidade básica

A interface deverá possuir contraste adequado, texto legível, campos identificados, mensagens de erro claras e navegação por teclado nas operações principais.

### RNF-008 — Mensagens de erro seguras

Mensagens apresentadas ao usuário não deverão revelar detalhes técnicos internos. Informações técnicas necessárias ao diagnóstico poderão ser registradas nos logs do servidor, respeitando as regras de privacidade.

### RNF-009 — Falha de conexão

Se o backend estiver indisponível, a interface deverá informar que a operação não foi confirmada e permitir nova tentativa manual.

### RNF-010 — Ausência de sucesso falso

A interface não poderá indicar sucesso sem confirmação do servidor.

### RNF-011 — Preservação temporária de formulário

Quando viável e seguro, os valores de um formulário deverão ser preservados temporariamente na tela após uma falha.

### RNF-012 — Ausência de envio automático após falha

O sistema não deverá reenviar automaticamente operações protegidas após falha de conexão ou expiração da sessão.

### RNF-013 — Ausência de armazenamento local persistente de formulários

Os valores preservados após uma falha não deverão ser gravados em armazenamento local persistente do navegador.

### RNF-014 — Paginação

Listas longas deverão utilizar paginação de 20 registros por página.

### RNF-015 — Mensagens temporárias

Mensagens de sucesso, erro e conflito deverão ser temporárias. Não haverá central de notificações.

### RNF-016 — Identificação e saída do usuário

A interface deverá exibir o nome e o papel do usuário autenticado e disponibilizar uma opção de logout.

### RNF-017 — Migrações explícitas

As alterações estruturais do banco deverão ser implementadas por migrações explícitas e versionadas.

### RNF-018 — Sincronização automática desabilitada

O TypeORM deverá utilizar `synchronize: false`.

### RNF-019 — Configuração documentada

O README deverá documentar configuração, execução, testes, variáveis de ambiente e migrações.

### RNF-020 — Execução local reproduzível

Docker Compose deverá permitir iniciar PostgreSQL, backend e frontend por meio de um procedimento documentado de execução.

### RNF-021 — Testes automatizados

As regras críticas do backend deverão possuir testes automatizados.

### RNF-022 — Testes manuais de interface

Os principais fluxos da interface deverão ser verificados manualmente.

### RNF-023 — Banco de testes separado

Os testes de integração deverão utilizar um banco PostgreSQL separado dos dados de demonstração. Ele poderá estar no mesmo serviço PostgreSQL, desde que seja claramente separado por configuração e nome.

### RNF-024 — Backup periódico

O PostgreSQL deverá possuir backups automáticos e periódicos.

### RNF-025 — Retenção de backup

Os backups deverão ser retidos por 30 dias.

### RNF-026 — Separação dos backups

Os arquivos de backup deverão ser armazenados separadamente do volume principal do banco.

### RNF-027 — Restauração testada

O procedimento de restauração deverá ser documentado e testado.

### RNF-028 — Falha de backup

As falhas de backup deverão ser registradas, gerar alerta à equipe responsável e provocar novas tentativas automáticas em quantidade limitada. Após esgotadas as tentativas, será necessária intervenção manual.

### RNF-029 — Controle de versão

O desenvolvimento deverá utilizar Git, branches por tarefa, branches de curta duração, commits pequenos e revisão básica antes da integração à branch principal.

### RNF-030 — Sem CI complexo

O projeto não exigirá pipeline complexo de integração contínua.

### RNF-031 — Sem dependências pagas obrigatórias

A execução do MVP não deverá depender de serviços externos pagos.

### RNF-032 — Sem produção pública obrigatória

A entrega do MVP não exigirá infraestrutura de produção nem hospedagem pública.

### RNF-033 — Documentação da API

A API deverá possuir documentação interativa Swagger/OpenAPI.

### RNF-034 — Dados de demonstração

A demonstração utilizará dados fictícios cadastrados manualmente pela interface, sem mecanismo automatizado de carga inicial.

### RNF-035 — Limites de campos

Os campos deverão ter limites máximos de tamanho definidos durante o detalhamento do modelo de dados. A validação deverá ocorrer no frontend e no backend.

### RNF-036 — Concorrência em edições

Quando um registro tiver sido alterado desde sua leitura, o sistema deverá detectar a versão desatualizada nos casos aplicáveis, rejeitar a gravação conflitante e solicitar atualização dos dados.

## 8. Requisitos de dados

Esta seção registra os dados e as restrições já decididos. Não substitui o detalhamento posterior das entidades e dos campos técnicos.

### RD-001 — Dados do paciente

Os dados do paciente no MVP serão nome completo, telefone e e-mail opcional.

### RD-002 — Ausência de dados clínicos

Não deverão existir dados de prontuário, diagnósticos ou prescrições no escopo do MVP.

### RD-003 — Identificador do agendamento

Cada agendamento terá um identificador numérico interno único.

### RD-004 — Duração do profissional

O registro profissional deverá conter a duração padrão do atendimento em minutos, com validação de valor positivo.

### RD-005 — Estados do agendamento

O estado do agendamento será um dos seguintes: `agendado`, `cancelado` ou `concluído`.

### RD-006 — Histórico preservado

O cancelamento de agendamentos e a inativação de pacientes, profissionais e contas deverão preservar os registros históricos e vínculos necessários.

### RD-007 — Registro de cancelamento

O sistema deverá preservar o responsável e o instante do cancelamento.

### RD-008 — Dados de auditoria

Cada evento de auditoria deverá conter responsável, instante da operação e tipo de operação, sem incluir senhas ou dados pessoais desnecessários.

### RD-009 — Dados de sessão

A implementação deverá manter as informações necessárias para controlar duração máxima, inatividade, logout e invalidação por desativação da conta.

### RD-010 — Instantes e fuso horário

Os instantes serão armazenados com suporte a fuso horário no PostgreSQL, e a aplicação deverá interpretá-los conforme `America/Sao_Paulo`.

### RD-011 — Integridade dos agendamentos

A persistência deverá suportar as validações necessárias para evitar sobreposição de agendamentos ativos do mesmo profissional, inclusive em operações concorrentes.

### RD-012 — Versionamento de registros

Os registros sujeitos a edições concorrentes deverão permitir detectar alterações ocorridas desde a leitura, nos casos aplicáveis.

### RD-013 — Migrações

O esquema do banco deverá evoluir por migrações versionadas, executadas de forma controlada.

## 9. Restrições técnicas

### RT-001 — Frontend

O frontend deverá utilizar React com TypeScript, Vite e Tailwind CSS.

### RT-002 — Backend

O backend deverá utilizar NestJS.

### RT-003 — Banco de dados

O banco de dados deverá ser PostgreSQL.

### RT-004 — ORM

O acesso ao banco deverá utilizar TypeORM.

### RT-005 — Orquestração local

Docker Compose deverá orquestrar os serviços necessários para execução local do MVP.

### RT-006 — Variáveis de ambiente

A configuração deverá utilizar variáveis de ambiente. Arquivos locais `.env` não poderão ser versionados.

### RT-007 — Configuração de exemplo

O repositório deverá conter `.env.example` sem credenciais reais.

### RT-008 — Documentação da API

A API deverá utilizar Swagger/OpenAPI para documentação interativa.

### RT-009 — Migrações controladas

O TypeORM deverá operar com `synchronize: false`, e as alterações de esquema deverão ser realizadas por migrações explícitas e versionadas.

### RT-010 — Aprovação antes da modelagem

A criação das entidades de domínio e migrações deverá aguardar a revisão e aprovação deste documento e das regras de negócio.

## 10. Critérios de aceitação

O MVP será considerado funcionalmente aceitável quando os seguintes critérios forem atendidos.

### CA-001 — Autenticação e contas

- Usuários ativos conseguem autenticar-se.
- Contas desativadas não conseguem acessar funções protegidas.
- A desativação invalida as sessões ou tokens existentes.
- O administrador consegue criar contas e redefinir senhas.
- O usuário precisa alterar a senha temporária antes de acessar outras funções protegidas.

### CA-002 — Permissões

- A recepcionista não consegue criar contas nem alterar disponibilidades.
- A recepcionista consegue cadastrar pacientes e criar ou cancelar agendamentos.
- A recepcionista não consegue concluir atendimentos.
- O profissional consulta somente a própria agenda e gerencia somente a própria disponibilidade.
- O profissional não consegue cancelar agendamentos ou editar pacientes.
- O backend rejeita tentativas de acesso não autorizado, mesmo quando feitas diretamente à API.

### CA-003 — Gestão de pacientes e profissionais

- A pesquisa de pacientes existentes está disponível antes do cadastro.
- O telefone duplicado gera alerta, sem impedir definitivamente o cadastro.
- Pacientes inativos não aparecem em novos agendamentos.
- Profissionais desativados não aparecem em novos agendamentos.
- A desativação ou inativação é bloqueada quando existem agendamentos futuros `agendado`, informando a quantidade pendente.

### CA-004 — Disponibilidade

- É possível configurar períodos recorrentes e bloqueios pontuais.
- O sistema rejeita agendamentos fora da disponibilidade ou dentro de bloqueios.
- Uma alteração de disponibilidade que invalide agendamentos ativos é rejeitada sem modificar a configuração anterior.

### CA-005 — Agendamentos

- A duração é calculada a partir da duração padrão do profissional.
- O sistema rejeita início no passado, paciente inativo e profissional inativo.
- Não são aceitos agendamentos sobrepostos para o mesmo profissional.
- Operações concorrentes não conseguem criar sobreposição.
- O agendamento inicia com status `agendado`.
- Somente agendamentos `agendado` podem ser cancelados ou concluídos.
- Cancelamentos e conclusões preservam o histórico.

### CA-006 — Sessões e segurança

- A senha possui no mínimo oito caracteres.
- Após cinco falhas consecutivas, o login é bloqueado por cinco minutos.
- As mensagens de autenticação não revelam se a conta existe.
- A sessão expira após 30 minutos de inatividade ou oito horas de duração máxima.
- O logout invalida a sessão.
- A desativação da conta invalida todas as sessões ou tokens existentes.

### CA-007 — Interface e falhas

- A interface utiliza português do Brasil, datas `dd/mm/aaaa` e horário de 24 horas.
- A interface é utilizável em computadores, tablets e celulares.
- Os campos das operações principais possuem identificação e mensagens de erro claras.
- A falha de comunicação não é apresentada como sucesso.
- Os formulários preservam valores temporariamente quando viável, sem armazenamento local persistente nem reenvio automático.

### CA-008 — Auditoria e histórico

- Criação, cancelamento e conclusão de agendamentos são auditados.
- Desativação de conta e alteração de disponibilidade são auditadas.
- Os eventos registram responsável, instante e tipo de operação.
- Os registros de auditoria não são excluídos automaticamente no MVP.
- Senhas e dados pessoais desnecessários não aparecem nos logs.

### CA-009 — Operação e qualidade

- Os testes automatizados das regras críticas passam.
- Os principais fluxos da interface foram testados manualmente.
- Os testes de integração utilizam banco separado dos dados de demonstração.
- O PostgreSQL, o backend e o frontend iniciam conforme a documentação do Docker Compose.
- As migrações são versionadas e `synchronize: false`.
- O README documenta configuração, execução, testes e migrações.
- O backup e a restauração estão documentados e foram testados.
- A documentação Swagger/OpenAPI não expõe credenciais nem dados reais.

## 11. Pendências de detalhamento técnico

Os itens seguintes não constituem novas decisões funcionais. São detalhes que precisam ser definidos antes ou durante a implementação:

1. Limites máximos de caracteres para cada campo.
2. Algoritmo específico de hash de senhas e parâmetros.
3. Implementação técnica das sessões/tokens compatível com os prazos e regras definidos.
4. Mecanismo de banco de dados para garantir ausência de sobreposição em operações concorrentes.
5. Estratégia técnica de versionamento dos registros sujeitos a edição concorrente.
6. Periodicidade exata dos backups.
7. Quantidade máxima de novas tentativas automáticas de backup.
8. Política formal de retenção de auditoria após revisão legal e operacional.
9. Contratos finais dos endpoints e formato de erros da API.
10. Detalhes de layout e organização das telas.

Esses detalhes deverão ser especificados sem alterar requisitos aprovados, salvo se a equipe documentar e aprovar formalmente uma mudança.
