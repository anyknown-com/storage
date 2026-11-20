export const frozenSeqs = `select (r->>'seq')::bigint as seq
  from purge_job as j cross join jsonb_array_elements(j.inventory->'frozenRows') as r
  where j.person_id = $1 and j.state = 'open'`;
