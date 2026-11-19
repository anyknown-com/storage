export const freshAttempts = (manifest: string, base: string) =>
  `select distinct regexp_replace(f->>'key', '[^/]+$', '') as key
    from jsonb_array_elements(${manifest}->'files') as f
    where not coalesce(${base}->'files' @> jsonb_build_array(jsonb_build_object('key', f->>'key')),
      false)`;
