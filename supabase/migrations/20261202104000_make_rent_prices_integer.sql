alter table public.spaces
  alter column preco_arrendamento type bigint
  using round(preco_arrendamento)::bigint;
