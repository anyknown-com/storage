export const lineage = (appId: "$1" | "$2") => `recursive lineage(version) as (
    select shared_version from app where id = ${appId} and shared_version is not null
      and visibility <> 'private' and not purge_pending and taken_down_at is null
    union all
    select coalesce(v.restored_from, v.version - 1)
    from lineage as l join app_version as v on v.app_id = ${appId} and v.version = l.version
    where v.version > 1 and (v.restored_from is null or v.restored_from < v.version)
  )`;

export const delivered = `(c.fixed_in_version is not null and c.fixed_in_version in (select version from lineage))`;
