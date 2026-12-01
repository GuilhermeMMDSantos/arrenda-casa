do $$
begin
  if exists (
    select 1
    from public.comments
    where approved
    group by space_id
    having count(*) > 10
  ) then
    raise exception 'Existem anúncios com mais de 10 comentários aprovados. Revise esses registos antes de aplicar esta migração.';
  end if;
end $$;

alter table public.spaces
  add column approved_comments_count integer not null default 0
  constraint spaces_approved_comments_count_check
  check (approved_comments_count between 0 and 10);

update public.spaces as space
set approved_comments_count = comment_counts.total
from (
  select space_id, count(*)::integer as total
  from public.comments
  where approved
  group by space_id
) as comment_counts
where space.id = comment_counts.space_id;

create function public.maintain_approved_comment_count()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if tg_op = 'INSERT' then
    if new.approved then
      update public.spaces
      set approved_comments_count = approved_comments_count + 1
      where id = new.space_id
        and approved_comments_count < 10;
      if not found then
        raise exception using
          errcode = 'P0001',
          message = 'Este anúncio já atingiu o limite de 10 comentários aprovados.';
      end if;
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    if old.approved then
      update public.spaces
      set approved_comments_count = approved_comments_count - 1
      where id = old.space_id
        and approved_comments_count > 0;
    end if;
    return old;
  end if;

  if old.space_id is not distinct from new.space_id then
    if old.approved is distinct from new.approved then
      if new.approved then
        update public.spaces
        set approved_comments_count = approved_comments_count + 1
        where id = new.space_id
          and approved_comments_count < 10;
        if not found then
          raise exception using
            errcode = 'P0001',
            message = 'Este anúncio já atingiu o limite de 10 comentários aprovados.';
        end if;
      else
        update public.spaces
        set approved_comments_count = approved_comments_count - 1
        where id = old.space_id
          and approved_comments_count > 0;
      end if;
    end if;
    return new;
  end if;

  if old.approved then
    update public.spaces
    set approved_comments_count = approved_comments_count - 1
    where id = old.space_id
      and approved_comments_count > 0;
  end if;

  if new.approved then
    update public.spaces
    set approved_comments_count = approved_comments_count + 1
    where id = new.space_id
      and approved_comments_count < 10;
    if not found then
      raise exception using
        errcode = 'P0001',
        message = 'Este anúncio já atingiu o limite de 10 comentários aprovados.';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.maintain_approved_comment_count() from public, anon, authenticated;
grant execute on function public.maintain_approved_comment_count() to service_role;

create trigger comments_approved_count_trigger
  after insert or update of approved, space_id or delete on public.comments
  for each row
  execute function public.maintain_approved_comment_count();
