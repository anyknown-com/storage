export const appRows = `with target as (
    select id from app where person_id = $1 and id = $2::uuid
  ),
  versions as (delete from app_version where app_id in (select id from target)),
  viewers as (delete from app_viewer where app_id in (select id from target)),
  comments as (delete from app_comment where app_id in (select id from target)),
  receipts as (delete from app_receipt where app_id in (select id from target)),
  blobs as (
    delete from pending_bytes where person_id = $1 and starts_with(key, 'apps/' || $2 || '/')
  )
  delete from app where person_id = $1 and id = $2::uuid`;
