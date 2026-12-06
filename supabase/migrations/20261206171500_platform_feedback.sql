create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('reclamacao', 'sugestao')),
  body text not null check (char_length(btrim(body)) between 10 and 2000),
  contact_phone text not null check (contact_phone ~ '^\+2449[0-9]{8}$'),
  created_at timestamptz not null default now()
);

create index if not exists feedback_created_idx
  on public.feedback (created_at desc);

alter table public.feedback enable row level security;
revoke all on table public.feedback from public, anon, authenticated;
grant all on table public.feedback to service_role;
