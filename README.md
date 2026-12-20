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
| `backend/.env` | `UPLOAD_DIR` | Pasta de imagens em desenvolvimento (`backend/uploads`) |
| `backend/.env` | `SUPABASE_STORAGE_BUCKET` | Bucket público para capas/avatars em produção |
| `backend/.env` | `ADMIN_EMAILS` | E-mails autorizados a moderar eventos (vírgula) |
| `backend/.env` | `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Login social (OAuth Web) |
| `.env` (raiz) | `VITE_GOOGLE_CLIENT_ID` | Mesmo Client ID no frontend |

**Mapas e busca de endereço** usam **OpenStreetMap + Leaflet** (gratuito). O link “Abrir no mapa” leva ao Google Maps no celular/navegador do usuário, sem custo para a plataforma.

No [Google Cloud Console](https://console.cloud.google.com/apis/credentials), configure o cliente OAuth **Aplicativo da Web** com origem JavaScript autorizada (ex.: `http://localhost:8443` e o domínio de produção na Vercel).

## Deploy na Vercel (multi-service)

O repositório inclui `vercel.json` com dois serviços:

| Serviço | Pasta | Público? | Função |
|--------|--------|----------|--------|
| `app` | `.` (Vite) | Sim — `/*` (exceto rotas abaixo) | SPA + PWA |
| `backend` | `backend` (Fastify) | Via rewrite | API em `/api/*` e arquivos em `/uploads/*` |

Rotas públicas (rewrites, do mais específico ao catch-all):

1. `/api/(.*)` → serviço `backend`
2. `/uploads/(.*)` → serviço `backend`
3. `/(.*)` → serviço `app`

O frontend chama a API com base **`/api`** (padrão em `src/api/client.ts`); não é necessário `VITE_API_URL` quando front e API estão no mesmo domínio.

**Variáveis no painel Vercel** (mínimo para o backend funcionar):

- `DATABASE_URL` — Postgres gerenciado (Vercel Postgres, Neon, Supabase DB, etc.)
- `JWT_SECRET`
- `APP_PUBLIC_URL` — URL do site (ex.: `https://seu-projeto.vercel.app`)
- `CRON_SECRET` — token para `GET /api/cron/reminders` (lembretes push no serverless)
- OAuth / VAPID / Supabase conforme `backend/.env.example`
- `SUPABASE_STORAGE_BUCKET` + chaves Supabase (uploads persistentes no serverless)
- `ADMIN_EMAILS` (moderação: aprovar/rejeitar em **Perfil → Moderação**)

Opcional na raiz (build do `app`): `VITE_GOOGLE_CLIENT_ID`, `VITE_SUPABASE_*`.

**Bindings serviço-a-serviço:** o browser fala com `/api` no mesmo host; não há chamadas server-side do `app` ao `backend`, então **nenhum binding** foi declarado. Se no futuro houver SSR ou funções na raiz que chamem a API, adicione no serviço chamador:

```json
"bindings": [
  { "type": "service", "service": "backend", "format": "url", "env": "BACKEND_URL" }
]
```

e use `process.env.BACKEND_URL` no código (somente em runtime, não no build).

Local com os dois serviços:

```bash
vercel dev
```

**Uploads em produção:** configure **Supabase Storage** (bucket público `viva-media` ou o nome em `SUPABASE_STORAGE_BUCKET`). Sem isso, `POST /events` com capa falha na Vercel. Em desenvolvimento local, arquivos ficam em `backend/uploads` e são servidos em `/uploads`.

**Moderação:** novos eventos ficam em `pending_approval` até um e-mail listado em `ADMIN_EMAILS` aprovar em **Perfil → Moderação de eventos**.

Após o primeiro deploy, rode migrações no banco (`cd backend && pnpm exec prisma migrate deploy`, ou no CI).

**Se `/api/health` abre a mesma tela do site:** o rewrite não está chegando no serviço `backend`. No painel Vercel, confira **dois** deploys (Services: `app` + `backend`), faça redeploy dos dois e teste com:

```bash
curl -sS "https://SEU-DOMINIO.vercel.app/api/health"
```

Deve retornar **JSON**, não HTML. Depois do deploy do app, limpe o service worker (aba anônima ou DevTools → Application → Unregister).

**Cadastro/login não funciona em produção?** Confira nesta ordem:

1. `GET /api/health` → `database` deve ser `true`. Se `false`, falta ou está errado o `DATABASE_URL` no serviço **`backend`** (não só no app).
2. **Supabase Postgres na Vercel:** use a URL do **Transaction pooler** (porta **6543**, com `?pgbouncer=true`), não a conexão direta `:5432` para funções serverless.
3. Rode `prisma migrate deploy` no mesmo banco da `DATABASE_URL` de produção.
4. No navegador, DevTools → Rede → `POST /api/auth/register`: leia o JSON de erro (a mensagem agora vem do servidor).
5. Não defina `VITE_API_URL` apontando para `localhost` no build do serviço **app**.

Documentação: [Vercel Services](https://vercel.com/docs/services), [Fastify na Vercel](https://vercel.com/docs/frameworks/backend/fastify).