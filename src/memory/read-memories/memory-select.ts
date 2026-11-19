export function memorySelect(cut: number | null): string {
  const body =
    cut === null
      ? `m.body, false as "bodyCut"`
      : `left(m.body, ${cut}) as body, length(m.body) > ${cut} as "bodyCut"`;

  return `select m.id,
    case when i.id is null then null else jsonb_build_object('id', i.id, 'title', i.title) end as scope,
    m.read, m.title, m."when", ${body}, m.source, m.agreed, m.scope_by as "scopeBy",
    m.read_by as "readBy", m.state, m.replaces, m.replaced_by as "replacedBy",
    (select coalesce(jsonb_agg(a.attachment order by a.at, a.name), '[]') from (
        select mf.added_at as at, f.name, jsonb_build_object('kind', mf.kind, 'addedAt', mf.added_at,
          'file', jsonb_build_object('id', f.id, 'name', f.name, 'mediaType', f.media_type,
            'size', f.size, 'width', f.width, 'height', f.height)) as attachment
        from memory_file as mf join file as f on f.person_id = mf.person_id and f.id = mf.file_id
          and not f.purge_pending
        where mf.person_id = m.person_id and mf.memory_id = m.id
        union all
        select (l->>'addedAt')::timestamptz, l->>'name', jsonb_build_object('kind', 'link',
          'url', l->'url', 'name', l->'name', 'addedAt', l->'addedAt', 'changedAt', l->'changedAt',
          'state', l->'state')
        from jsonb_array_elements(m.links) as l
      ) as a) as attachments,
    u.uses, u."usedAt", m.from_seq::int as "fromSeq", m.seq::int as rev,
    m.created_at as "createdAt", m.state_at as "stateAt"
  from memory as m
  left join item as i on i.person_id = m.person_id and i.id = m.scope_id
  cross join lateral (
    select count(*)::int as uses, max(t.created_at) as "usedAt" from thread as t
    where t.person_id = m.person_id and t.kind in ('response', 'result')
      and t.body->'read'->'opened' ? m.id::text
  ) as u`;
}
