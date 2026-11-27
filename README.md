# Kasa de renda

Plataforma de arrendamento de casas em Angola. A aplicação usa Next.js 16 e
Supabase; a interface pública está em português (Angola).

## Desenvolvimento local

```bash
npm install
npm run dev
```

Configurar no `.env.local`:

```text
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
ADMIN_EMAIL=
ADMIN_SESSION_SECRET=
CRON_SECRET=
```

`SUPABASE_SERVICE_ROLE_KEY` e `ADMIN_SESSION_SECRET` são segredos de servidor:
nunca os prefixar com `NEXT_PUBLIC_`, enviar ao browser ou guardar no controlo
de versões. Gera o segredo de sessão com `openssl rand -base64 32`. Configura as
mesmas variáveis privadas no ambiente de produção da Vercel.
Gera `CRON_SECRET` com `openssl rand -hex 32` e configura-o no ambiente
Production da Vercel; o valor protege a rota de limpeza automática.

## Estrutura actual

- A página inicial apresenta e pesquisa anúncios, com localização, fotos,
  compartimentos e contacto directo pelo WhatsApp.
- O formulário publica uma casa e envia as fotografias directamente para o
  Supabase Storage com URLs assinados, sem transportar os ficheiros pela Vercel.
- A página de cada casa apresenta as fotografias, aceita comentários com telefone
  angolano e apresenta os comentários já publicados.
- `/admin/login` autentica a conta admin e `/admin` permite apagar anúncios e
  respectivos ficheiros do Storage, além de criar, editar e apagar municípios e
  bairros.
- Os anúncios e respectivas fotografias são apagados automaticamente quando
  completam 30 dias. A limpeza é executada diariamente às 02:00 UTC pela Vercel.
- Os dados públicos são lidos através do cliente Supabase do servidor, usando as
  tabelas e relações `spaces`, `bairros`, `municipios`, `provincias`,
  `compartimentos`, `tipos_compartimento` e `comments`.

## Preparar Supabase e a conta admin

1. Executa `supabase/seeds/locations-and-room-types.sql` no SQL Editor do
   Supabase para carregar as províncias e tipos de compartimento iniciais.
2. Executa `supabase/migrations/20261125183300_limit_space_photo_uploads.sql`
   no SQL Editor. Isto limita o bucket `spaces` a JPEG, PNG ou WebP de até 8 MB.
3. Cria ou actualiza a conta admin localmente com `npm run admin:create`. O
   comando pede email e palavra-passe sem os mostrar no terminal e guarda apenas
   um hash bcrypt na tabela `utilizadores`.
4. Define `ADMIN_EMAIL` para o mesmo email provisionado e `ADMIN_SESSION_SECRET`
   com pelo menos 32 bytes, tanto localmente como no ambiente Vercel.
5. Inicia sessão em `/admin/login` e adiciona municípios e bairros no painel.
   São necessários para activar o formulário público de anúncios.

As rotas de escrita usam `SUPABASE_SERVICE_ROLE_KEY` apenas no servidor. A
interface pública não recebe essa chave; as fotografias são enviadas directamente
para o Storage através de URLs temporários assinados. O limite do bucket é
necessário para que o tamanho máximo também seja imposto pelo Supabase.

O acesso admin usa um cookie HTTP-only, SameSite strict e assinado com
`ADMIN_SESSION_SECRET`, com validade de 12 horas. A tabela `utilizadores` não
tem coluna de função no schema fornecido; por isso, apenas a conta cujo email
corresponde a `ADMIN_EMAIL` pode iniciar sessão como admin.

A limpeza automática é configurada em `vercel.json` e protegida por
`CRON_SECRET`. Define esse segredo na Vercel antes do deploy de produção; a
Vercel não executa Cron Jobs em deployments de preview. Cada execução processa
até 50 anúncios expirados, incluindo as fotografias do Storage; se houver mais,
as execuções diárias seguintes continuam a limpeza.

## Verificações

```bash
npm run lint
npx tsc --noEmit
npm run build
```
