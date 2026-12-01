do $$
begin
  if exists (
    select 1
    from public.comments
    group by space_id, numero_de_tel
    having count(*) > 1
  ) then
    raise exception 'Existem números com mais de um comentário no mesmo anúncio. Revise esses registos antes de aplicar esta migração.';
  end if;
end $$;

create unique index comments_space_phone_uq
  on public.comments (space_id, numero_de_tel);
