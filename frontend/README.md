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

A estrutura de frontend está criada. As telas e a integração com a API serão implementadas nas próximas etapas; por isso, os critérios de aceitação de interface ainda não estão concluídos.
