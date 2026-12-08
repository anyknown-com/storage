create function move_adopt_person(signed_in uuid, local_id uuid, budget bigint) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare stored jsonb; owned record; has boolean; begin
  select to_jsonb(p) into stored from person p where p.id = signed_in for update; if not found
  then return null; end if; if signed_in = local_id and (stored->>'importing')::boolean
  then update person set import_budget = budget where id = signed_in; return stored; end if
  ; for owned in select c.relname, a.attname from pg_attribute a join pg_class c on c.oid = a.attrelid
    where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and not a.attisdropped
      and c.relname <> 'person_key'
      and (a.attname = 'person_id' or (c.relname, a.attname) in (('usage', 'owner'), ('app_comment', 'author')))
  loop execute format('select exists (select from %I where %I::text = $1::text)', owned.relname, owned.attname)
    into has using signed_in; if has then return null; end if; end loop
  ; delete from person_key where person_id = signed_in; delete from person where id = signed_in; return stored; end
$$;

revoke execute on function move_adopt_person(uuid, uuid, bigint) from public;

create function move_person_importing(person uuid) returns boolean
language sql
security definer
set search_path = public, pg_temp
as $$
  select importing from person where id = move_person_importing.person for share
$$;

revoke execute on function move_person_importing(uuid) from public;
