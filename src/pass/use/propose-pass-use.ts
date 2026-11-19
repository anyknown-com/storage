import type { Json } from "../../seal";
import { sameJson } from "../../signal/report/same-json";
import type { Store } from "../../store";
import { personClosed } from "./person-closed";
import type { PassUseProposal, PassUseState } from "./types";

const statement = `with open as (select pass_person_open($1)),
  inserted as (
    insert into pass_use (person_id, goal_id, action_id, item_id, revision, field, kind,
      arguments, with_item_id, with_revision, with_field)
    select $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::integer, $6::text, $7::text, $8::jsonb,
      $9::uuid, $10::integer, $11::text
    from open
    on conflict (person_id, goal_id, action_id) do nothing
    returning state, arguments
  )
  select state, true as same, arguments from inserted
  union all
  select state, item_id = $4 and revision = $5 and field = $6 and kind = $7
    and with_item_id is not distinct from $9 and with_revision is not distinct from $10
    and with_field is not distinct from $11 as same, arguments
  from pass_use where person_id = $1 and goal_id = $2 and action_id = $3`;

type Proposed = { state: PassUseState; same: boolean; arguments: string };

export async function proposePassUse(
  { query, vault }: Store,
  use: PassUseProposal,
): Promise<{ state: PassUseState } | "conflict" | "closed"> {
  const params = [
    use.personId,
    use.goalId,
    use.actionId,
    use.itemId,
    use.revision,
    use.field,
    use.kind,
    JSON.stringify(await vault.seal(use.personId, use.arguments as Json)),
    use.with?.itemId ?? null,
    use.with?.revision ?? null,
    use.with?.field ?? null,
  ];

  const run = () => query<Proposed>(statement, params);

  try {
    const [first] = await run();
    const proposed = first ?? (await run())[0];

    if (!proposed) throw new Error("Could not store the Pass use");

    const same =
      proposed.same && sameJson(await vault.open(use.personId, proposed.arguments), use.arguments);

    return same ? { state: proposed.state } : "conflict";
  } catch (error) {
    if (personClosed(error)) return "closed";

    throw error;
  }
}
