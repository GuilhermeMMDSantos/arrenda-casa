# Kasa

Plataforma de arrendamento de casas em Angola. A aplicação usa Next.js 16 e
Supabase; a interface pública está em português (Angola).

## Desenvolvimento local

```bash
npm install
npm run dev
```

Configurar no `.env.local` as variáveis públicas:

```text
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

Não colocar chaves `service_role` em variáveis `NEXT_PUBLIC_*`, no browser ou no
controlo de versões. O acesso público da aplicação deve continuar limitado às
políticas de leitura da base de dados.

## Estrutura actual

- A página inicial apresenta e pesquisa anúncios, com localização, fotos,
  compartimentos e contacto directo pelo WhatsApp.
- A página de cada casa apresenta as fotografias e os comentários já publicados.
- Os dados públicos são lidos através do cliente Supabase do servidor, usando as
  tabelas e relações `spaces`, `bairros`, `municipios`, `provincias`,
  `compartimentos`, `tipos_compartimento` e `comments`.

## Próximos passos de backend

As políticas RLS fornecidas permitem leitura pública e reservam escrita ao
backend. Publicação de anúncios, novos comentários, autenticação e moderação
admin precisam de endpoints autenticados e de uma chave de serviço guardada
apenas no ambiente de servidor. Validar também o número de telefone angolano
antes de aceitar uma publicação ou comentário.

As fotografias não devem passar pelo corpo de uma função Vercel. O backend deve
autorizar cada upload e devolver um URL assinado do bucket `spaces`; o browser
envia o ficheiro directamente para o Supabase Storage. Só depois de o upload
ser confirmado o backend regista o caminho da imagem em `compartimentos`.

## Verificações

```bash
npm run lint
npx tsc --noEmit
npm run build
```
