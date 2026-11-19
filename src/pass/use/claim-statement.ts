import { recipientSql } from "./recipient-sql";
import { useColumns } from "./use-columns";

const lockedItem = (role: string, itemId: string, field: string) => `select '${role}' as role,
    i.revision as "claimedRevision", i.key_id as "cardKeyId", i.iv as "cardIv", i.card,
    v.key_id as "valueKeyId", v.iv as "valueIv", v.sealed
  from used as u
  join pass_item as i on i.person_id = u.person_id and i.id = u.${itemId}
  join pass_value as v on v.person_id = i.person_id and v.item_id = i.id and v.field = u.${field}
  for share of i, v`;

export const claimStatement = `with open as (select pass_person_open($1)),
  used as (
    select u.* from pass_use as u cross join open
    where u.person_id = $1 and u.goal_id = $2 and u.action_id = $3
    for update of u
  ),
  item as (${lockedItem("item", "item_id", "field")}),
  with_item as (${lockedItem("with", "with_item_id", "with_field")}),
  covering as (
    select g.unresolved from used as u join pass_grant as g
      on g.person_id = u.person_id and g.goal_id = u.goal_id and g.item_id = u.item_id
      and g.revision = u.revision and g.field = u.field and g.kind = u.kind
      and g.recipient = ${recipientSql("u")}
    for share of g
  ),
  verdict as (
    select u.state, case
      when u.state not in ('proposed', 'approved') then 'not-open'
      when (select "claimedRevision" from item) is distinct from u.revision
        or (u.kind = 'provision'
          and (select "claimedRevision" from with_item) is distinct from u.with_revision)
        then 'stale'
      when u.state = 'approved' or exists (select 1 from covering where not unresolved) then null
      else 'not-approved' end as refused
    from used as u
  ),
  sending as (
    update pass_use as p set state = 'sending', claimed_at = now() from verdict as v
    where p.person_id = $1 and p.goal_id = $2 and p.action_id = $3 and v.refused is null
    returning p.*
  ),
  claimed as (select * from item union all select * from with_item)
  select v.refused, v.state as "priorState", ${useColumns("s")}, c.*
  from verdict as v left join sending as s on true
  left join claimed as c on s.action_id is not null`;
