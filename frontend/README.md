# Frontend — ConsultaFácil

Aplicação React com TypeScript, Vite e Tailwind CSS.

## Execução local

```bash
npm ci
npm run dev
```

O Vite inicia em `http://localhost:5173`.

## Scripts

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento com HMR |
| `npm run build` | Verificação de tipos e build de produção |
| `npm run preview` | Pré-visualização do build |
| `npm run lint` | Executa o ESLint |

## Docker

O `Dockerfile` gera os arquivos estáticos e os serve com Nginx. O `nginx.conf` encaminha `/api` para o serviço `backend` e usa fallback para `index.html`, permitindo rotas da SPA.

```bash
docker compose up -d --build frontend
```

A aplicação fica disponível em `http://localhost:8080`.

## Estado atual

As telas do MVP estão implementadas e ligadas à API real:

- **Login**, conta bloqueada por troca de senha e troca de senha
  própria.
- **Agenda do dia** (todo papel): filtros de dia, situação, profissional
  e pesquisa, paginação de 20, confirmação inline de cancelar/concluir
  e criação de agendamento com horários vindos da disponibilidade.
- **Pacientes** e **Profissionais**: pesquisa, paginação, cadastro,
  edição e desativação (com vínculo de conta no cadastro de
  profissionais).
- **Disponibilidade**: períodos recorrentes e bloqueios, por
  profissional.
- **Usuários**: criação, ativação/desativação e redefinição de senha
  (só administrador).

O design system (tokens, componentes e padrões de tela) está
documentado em [`DESIGN.md`](./DESIGN.md). A interface é toda em
pt-BR, sem persistência local de formulários e sem roteador — a sessão
vive em memória e morre ao recarregar. Os critérios de aceitação de
interface dependem dos testes manuais (`docs/criterios-de-aceitacao.md`,
CA-007 e CA-009), executados pelo usuário no ambiente de execução.
