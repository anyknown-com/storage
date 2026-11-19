export const deletedLater: Partial<Record<string, string>> = {
  app_slug_hold: "held_until > now() or slug in (select slug from app)",
  person_key: "true",
  purge_job: `"what" = 'account'`,
};
