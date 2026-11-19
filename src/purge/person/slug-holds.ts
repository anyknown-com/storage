import { slugHoldLength } from "../../app/slug-hold-length";

export const slugHolds = (personId: string) => `held as (
    insert into app_slug_hold (slug, person_id, held_until)
    select slug, ${personId}::uuid, now() + ${slugHoldLength}
    from (
      select slug from app where person_id = ${personId}::uuid
      union select slug from app_slug_hold where person_id = ${personId}::uuid and held_until > now()
    ) as kept
    where not (select held from loss)
    on conflict (slug) do update
      set person_id = excluded.person_id,
        held_until = greatest(app_slug_hold.held_until, excluded.held_until)
  )`;
