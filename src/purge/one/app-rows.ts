import { slugHoldLength } from "../../app/slug-hold-length";
import { scrubbed } from "../../file/file";

export const appRows = `with target as (
    select id, slug from app where person_id = $1 and id = $2::uuid
  ),
  feedback as (
    select seq from thread
    where person_id = $1 and kind = 'input' and body->'app'->>'appId' = $2::text
      and seq not in (select from_seq from memory where person_id = $1 and from_seq is not null)
  ),
  attached as (
    select id from file where person_id = $1 and input_seq in (select seq from feedback)
  ),
  held as (
    insert into app_slug_hold (slug, person_id, held_until)
    select slug, $1, now() + ${slugHoldLength} from target
    on conflict (slug) do update
      set person_id = excluded.person_id, held_until = excluded.held_until
  ),
  versions as (delete from app_version where app_id in (select id from target)),
  viewers as (delete from app_viewer where app_id in (select id from target)),
  comments as (delete from app_comment where app_id in (select id from target)),
  receipts as (delete from app_receipt where app_id in (select id from target)),
  blobs as (
    delete from pending_bytes where person_id = $1 and starts_with(key, 'apps/' || $2 || '/')
  ),
  links as (
    delete from memory_file where person_id = $1 and file_id in (select id from attached)
  ),
  files as (update file set ${scrubbed}, input_seq = null where person_id = $1 and id in (select id from attached)),
  named as (
    delete from thread
    where person_id = $1 and (
      (kind in ('comment', 'takedown') and body->>'appId' = $2::text)
      or seq in (select seq from feedback)
    )
  )
  delete from app where person_id = $1 and id = $2::uuid`;
