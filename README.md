# Plataforma de Eventos VIVA

Frontend React (Vite) + API Node (Fastify + PostgreSQL + Prisma) com identificadores **UUID**.

## Pré-requisitos

- Node.js 22+
- pnpm
- PostgreSQL 16 (Docker **ou** Postgres já instalado na máquina)

## Banco de dados

**Com Docker:**

```bash
docker compose up -d
```

**Sem Docker** (Postgres local na porta 5432): crie usuário e banco como no `.env` do backend:

```bash
psql -h localhost -d postgres -c "CREATE USER viva WITH PASSWORD 'viva' CREATEDB;"
psql -h localhost -d postgres -c "CREATE DATABASE viva OWNER viva;"
```

Se o usuário `viva` já existir, basta ajustar `DATABASE_URL` em `backend/.env` para o seu Postgres.

## Backend

```bash
cd backend
cp .env.example .env   # se ainda não existir
pnpm install
pnpm exec prisma db push
pnpm db:seed
pnpm dev
```

API em `http://localhost:3000` — health: `GET /api/health`

Conta demo do seed: `demo@viva.local` / `demo1234`

## Frontend

Na raiz do projeto:

```bash
pnpm install
pnpm dev
```

App em `http://localhost:8443`. O Vite faz proxy de `/api` e `/uploads` para o backend.

Para subir API + front juntos: `pnpm dev:all` (dois processos).

### Testes rápidos

```bash
pnpm test:api      # smoke da API (backend em :3000)
pnpm test:build    # build de produção + PWA
```

### PWA

O build gera `manifest.webmanifest` e service worker (cache do app + rede primeiro para `/api`). Em produção, sirva front e API no mesmo host ou defina `VITE_API_URL` apontando para a API.

## Funcionalidades v1

- Cadastro e login (usuário e perfil profissional)
- Listagem e detalhe de eventos (seed + publicações novas)
- Publicar evento com imagem de capa (status `pending_approval`)
- Salvar eventos (agenda/favoritos)
- Compartilhar link `/?event={uuid}`
- Perfil editável (nome, cidade, preferências)

## Variáveis

| Arquivo | Variável | Descrição |
|---------|----------|-----------|
| `backend/.env` | `DATABASE_URL` | Postgres |
| `backend/.env` | `JWT_SECRET` | Assinatura do token |
| `backend/.env` | `APP_PUBLIC_URL` | URL pública para links de compartilhamento |
| `backend/.env` | `UPLOAD_DIR` | Pasta de imagens (`backend/uploads`) |