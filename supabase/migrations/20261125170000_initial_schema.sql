create table public.utilizadores (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  senha_hash text not null,
  created_at timestamptz default now()
);

create unique index utilizadores_email_uq
  on public.utilizadores (lower(email));

create table public.provincias (
  id smallint generated always as identity primary key,
  nome text not null unique
);

create table public.municipios (
  id integer generated always as identity primary key,
  provincia_id smallint not null references public.provincias(id) on delete restrict,
  nome text not null,
  unique (provincia_id, nome)
);

create table public.bairros (
  id integer generated always as identity primary key,
  municipio_id integer not null references public.municipios(id) on delete restrict,
  nome text not null,
  unique (municipio_id, nome)
);

create index municipios_provincia_idx
  on public.municipios (provincia_id);
create index bairros_municipio_idx
  on public.bairros (municipio_id);

create table public.tipos_compartimento (
  id smallint generated always as identity primary key,
  nome text not null unique
);

create table public.spaces (
  id uuid primary key default gen_random_uuid(),
  numero_de_tel text not null
    check (numero_de_tel ~ '^\+?[0-9]{9,15}$'),
  preco_arrendamento numeric(12, 2) not null
    check (preco_arrendamento >= 0),
  approved boolean not null default false,
  bairro_id integer not null references public.bairros(id),
  rua text,
  created_at timestamptz default now()
);

create index spaces_bairro_idx on public.spaces (bairro_id);
create index spaces_tel_idx on public.spaces (numero_de_tel);
create index spaces_preco_idx on public.spaces (preco_arrendamento);

create table public.compartimentos (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces(id) on delete cascade,
  tipo_id smallint not null references public.tipos_compartimento(id) on delete restrict,
  foto_path text not null,
  created_at timestamptz default now()
);

create index compartimentos_space_idx
  on public.compartimentos (space_id);
create index compartimentos_tipo_idx
  on public.compartimentos (tipo_id);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces(id) on delete cascade,
  numero_de_tel text not null
    check (numero_de_tel ~ '^\+?[0-9]{9,15}$'),
  body text not null,
  approved boolean not null default false,
  created_at timestamptz default now()
);

create index comments_space_idx on public.comments (space_id);
create index comments_tel_idx on public.comments (numero_de_tel);
create index comments_moderation_idx
  on public.comments (approved, created_at desc);

create view public.space_photos
with (security_invoker = true) as
select
  c.id as compartimento_id,
  c.space_id,
  c.tipo_id,
  t.nome as tipo,
  c.foto_path as path,
  c.created_at
from public.compartimentos c
join public.tipos_compartimento t on t.id = c.tipo_id;

create view public.space_compartimentos_resumo
with (security_invoker = true) as
select
  c.space_id,
  c.tipo_id,
  t.nome as tipo,
  count(*)::int as quantidade
from public.compartimentos c
join public.tipos_compartimento t on t.id = c.tipo_id
group by c.space_id, c.tipo_id, t.nome;

-- RLS é activado depois da criação das tabelas; as policies definem as leituras permitidas.
alter table public.utilizadores enable row level security;
alter table public.provincias enable row level security;
alter table public.municipios enable row level security;
alter table public.bairros enable row level security;
alter table public.spaces enable row level security;
alter table public.tipos_compartimento enable row level security;
alter table public.compartimentos enable row level security;
alter table public.comments enable row level security;

revoke all on table public.utilizadores from public, anon, authenticated;

create policy "ler provincias" on public.provincias
  for select to anon, authenticated using (true);

create policy "ler municipios" on public.municipios
  for select to anon, authenticated using (true);

create policy "ler bairros" on public.bairros
  for select to anon, authenticated using (true);

create policy "ler espacos" on public.spaces
  for select to anon, authenticated using (approved);

create policy "ler tipos compartimento" on public.tipos_compartimento
  for select to anon, authenticated using (true);

create policy "ler compartimentos" on public.compartimentos
  for select to anon, authenticated
  using (
    exists (
      select 1
      from public.spaces
      where spaces.id = compartimentos.space_id
        and spaces.approved
    )
  );

create policy "ler comentarios" on public.comments
  for select to anon, authenticated
  using (
    approved
    and exists (
      select 1
      from public.spaces
      where spaces.id = comments.space_id
        and spaces.approved
    )
  );

grant usage on schema public to anon, authenticated, service_role;
grant select on
  public.provincias,
  public.municipios,
  public.bairros,
  public.tipos_compartimento,
  public.spaces,
  public.compartimentos,
  public.comments,
  public.space_photos,
  public.space_compartimentos_resumo
to anon, authenticated;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

alter default privileges in schema public
  grant all on tables to service_role;
alter default privileges in schema public
  grant all on sequences to service_role;

insert into storage.buckets (id, name, public)
values ('spaces', 'spaces', true)
on conflict (id) do update
set name = excluded.name, public = excluded.public;

create policy "ler imagens spaces" on storage.objects
  for select to anon, authenticated
  using (
    bucket_id = 'spaces'
    and exists (
      select 1
      from public.compartimentos
      join public.spaces on spaces.id = compartimentos.space_id
      where compartimentos.foto_path = storage.objects.name
        and spaces.approved
    )
  );
