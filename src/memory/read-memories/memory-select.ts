const columns = `select m.id,
    case when i.id is null then null else jsonb_build_object('id', i.id, 'title', i.title) end as scope,
    m.read, m.title, m."when", m.body, m.source, m.agreed, m.scope_by as "scopeBy",
    m.read_by as "readBy", m.state, m.replaces, m.replaced_by as "replacedBy",
    (select coalesce(jsonb_agg(a.attachment order by a.at), '[]') from (
        select mf.added_at as at, jsonb_build_object('kind', mf.kind, 'addedAt', mf.added_at,
          'file', jsonb_build_object('id', f.id, 'name', f.name, 'mediaType', f.media_type,
            'size', f.size, 'width', f.width, 'height', f.height)) as attachment
        from memory_file as mf join file as f on f.person_id = mf.person_id and f.id = mf.file_id
          and not f.purge_pending
        where mf.person_id = m.person_id and mf.memory_id = m.id
        union all
        select (l->>'addedAt')::timestamptz, jsonb_build_object('kind', 'link', 'link', l)
        from jsonb_array_elements(m.links) as l
      ) as a) as attachments,
    coalesce(u.uses, 0) as uses, u."usedAt", m.from_seq::int as "fromSeq", m.seq::int as rev,
    m.created_at as "createdAt", m.state_at as "stateAt"
  from memory as m
  left join item as i on i.person_id = m.person_id and i.id = m.scope_id`;

export const memorySelect = `${columns}
  cross join lateral (
    select count(*)::int as uses, max(t.created_at) as "usedAt" from thread as t
    where t.person_id = m.person_id and t.kind in ('response', 'result')
      and t.body->'read'->'opened' ? m.id::text
  ) as u`;

// $1 is the person: one grouped pass over the thread instead of one scan per memory.
export const personMemorySelect = `${columns}
  left join (
    select o.id, count(distinct t.seq)::int as uses, max(t.created_at) as "usedAt"
    from thread as t
    cross join jsonb_array_elements_text(t.body->'read'->'opened') as o(id)
    where t.person_id = $1 and t.kind in ('response', 'result')
    group by o.id
  ) as u on u.id = m.id::text`;
