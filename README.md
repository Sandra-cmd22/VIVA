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

O `pnpm db:seed` **limpa** eventos e usuários com senha; **mantém** contas só com login social (Google, `password_hash` nulo) e cria 20 estabelecimentos de Limoeiro com e-mail `estab.*@viva-test.local` (dados em `backend/prisma/data/estabelecimentos-limoeiro.json`).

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

### PWA e notificações

O build gera `manifest.webmanifest` e service worker (cache do app + rede primeiro para `/api`). Em produção, sirva front e API no mesmo host ou defina `VITE_API_URL` apontando para a API.

**Lembretes no celular:** instale o app na tela inicial, ative **Perfil → Notificações** e use **Lembrete** no evento. Com **Web Push** configurado no backend, o servidor envia o aviso mesmo com o app fechado.

```bash
cd backend
pnpm push:vapid-keys   # copie VAPID_PUBLIC_KEY e VAPID_PRIVATE_KEY para backend/.env
```

Reinicie o backend após definir as chaves. `GET /api/health` retorna `push: true` quando estiver ativo.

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
| `backend/.env` | `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Login social (OAuth Web) |
| `.env` (raiz) | `VITE_GOOGLE_CLIENT_ID` | Mesmo Client ID no frontend |

**Mapas e busca de endereço** usam **OpenStreetMap + Leaflet** (gratuito). O link “Abrir no mapa” leva ao Google Maps no celular/navegador do usuário, sem custo para a plataforma.

No [Google Cloud Console](https://console.cloud.google.com/apis/credentials), configure o cliente OAuth **Aplicativo da Web** com origem JavaScript autorizada (ex.: `http://localhost:8443`).