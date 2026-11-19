export const slugHeldByOther = (slug: string, personId: string) =>
  `exists (select 1 from app_slug_hold
    where slug = ${slug} and person_id <> ${personId} and held_until > now())`;
