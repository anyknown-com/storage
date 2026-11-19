export const storedBytes = `blobs as (
    select distinct v.app_id, f->>'sha256' as sha256, (f->>'size')::bigint as size
    from app a
    join app_version v on v.app_id = a.id
    cross join jsonb_array_elements(v.manifest->'files') as f
    where a.person_id = $1
  ),
  stored as (
    select (select coalesce(sum(size), 0) from file where person_id = $1)
      + (select coalesce(sum(size), 0) from blobs)
      + (select coalesce(sum(bytes), 0) from workspace where person_id = $1)
      as bytes
  )`;
