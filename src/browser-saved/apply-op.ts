import type { Query } from "../query";
import type { Store } from "../store";
import { columns, openRow, type SealedRow } from "./row";
import type { BrowserSavedOp, BrowserSavedReceipt, BrowserSavedRow } from "./types";

type Result = Exclude<BrowserSavedReceipt["result"], "reused" | "full">;
type Stored = { rev: number; result: Result; digest: string };
type Target = [personId: string, profile: string, itemId: string];

export const itemLimit = 50_000;

const activeProfile = `select s.rev::float8 as rev
  from browser_saved_profile s join person p on p.id = s.person_id
  where s.person_id = $1 and s.id = $2 and p.deleting_at is null
  for share of p for update of s`;

const pathToRoot = `with recursive path as (
  select id, parent_id from browser_saved_item
  where person_id = $1 and profile_id = $2 and id = $4 and kind = 'folder' and deleted_at is null
  union
  select i.id, i.parent_id from browser_saved_item i join path on path.parent_id = i.id
  where i.person_id = $1 and i.profile_id = $2 and i.kind = 'folder' and i.deleted_at is null
)
select 1 from path where parent_id is null and not exists (select 1 from path where id = $3)`;

const removeTree = `with recursive subtree as (
  select id, rev from browser_saved_item
  where person_id = $1 and profile_id = $2 and id = $3 and deleted_at is null
  union
  select i.id, i.rev from browser_saved_item i join subtree on i.parent_id = subtree.id
  where i.person_id = $1 and i.profile_id = $2 and i.deleted_at is null
), changed as (
  update browser_saved_item set deleted_at = now(), payload = null, parent_id = null, rev = $4
  where person_id = $1 and profile_id = $2 and id in (select id from subtree)
    and not exists (select 1 from subtree where rev > $5)
  returning id
)
select 1 from changed where id = $3`;

const liveCount = `select count(*)::int as count from browser_saved_item
  where person_id = $1 and profile_id = $2 and deleted_at is null`;

async function currentOf({ query, vault }: Store, target: Target) {
  const [row] = await query<SealedRow>(
    `select ${columns} from browser_saved_item where person_id = $1 and profile_id = $2 and id = $3`,
    target,
  );

  return row ? openRow(vault, target[0], row) : null;
}

async function parentFits(
  query: Query,
  target: Target,
  parent: string | null,
  kind: BrowserSavedRow["kind"],
) {
  if (parent === null) return true;
  if (kind === "pin") return false;

  const found = await query(pathToRoot, [...target, parent]);

  return found.length === 1;
}

async function createItem(
  { query, vault }: Store,
  target: Target,
  change: Extract<BrowserSavedOp["change"], { type: "create" }>,
  next: number,
): Promise<Result | "full"> {
  if (!(await parentFits(query, target, change.parent, change.kind))) return "invalid";

  const [{ count }] = await query<{ count: number }>(liveCount, target.slice(0, 2));

  if (count >= itemLimit) return "full";

  const token = await vault.seal(target[0], change.payload);

  await query(
    `insert into browser_saved_item (person_id,profile_id,id,kind,parent_id,rank,rev,payload)
     values($1,$2,$3,$4,$5,$6,$7,$8)`,
    [...target, change.kind, change.parent, change.rank, next, token],
  );

  return "applied";
}

async function changeItem(
  store: Store,
  target: Target,
  { change, baseRev, knownRev }: BrowserSavedOp,
  current: BrowserSavedRow | null,
  rev: number,
): Promise<Result | "full"> {
  if (knownRev > rev || rev === Number.MAX_SAFE_INTEGER) return "invalid";

  const { query, vault } = store;
  const next = rev + 1;

  if (change.type === "create") {
    return current || baseRev !== 0 ? "stale" : createItem(store, target, change, next);
  }

  if (!current?.payload || current.rev !== baseRev) return "stale";

  switch (change.type) {
    case "rename": {
      const token = await vault.seal(target[0], { ...current.payload, title: change.title });

      await query(
        `update browser_saved_item set payload = $4, rev = $5
         where person_id = $1 and profile_id = $2 and id = $3`,
        [...target, token, next],
      );

      return "applied";
    }
    case "move": {
      if (!(await parentFits(query, target, change.parent, current.kind))) return "invalid";

      await query(
        `update browser_saved_item set parent_id = $4, rank = $5, rev = $6
         where person_id = $1 and profile_id = $2 and id = $3`,
        [...target, change.parent, change.rank, next],
      );

      return "applied";
    }
    case "remove": {
      const removed = await query(removeTree, [...target, next, knownRev]);

      return removed.length ? "applied" : "stale";
    }
  }
}

async function apply(
  store: Store,
  personId: string,
  op: BrowserSavedOp,
): Promise<BrowserSavedReceipt | null> {
  const { query, vault } = store;
  const { profile, opId, itemId, requestDigest } = op;
  const target: Target = [personId, profile, itemId];
  const key = [personId, profile, opId];
  const base = { profile, opId, itemId };
  const [head] = await query<{ rev: number }>(activeProfile, [personId, profile]);

  if (!head) return null;

  const [receipt] = await query<Stored>(
    `select rev::float8 as rev, result, request_digest as digest from browser_saved_op
     where person_id = $1 and profile_id = $2 and op_id = $3`,
    key,
  );

  if (receipt) {
    if ((await vault.open(personId, receipt.digest)) !== requestDigest) {
      return { ...base, result: "reused", rev: head.rev, current: null };
    }

    return {
      ...base,
      result: receipt.result,
      rev: receipt.rev,
      current: await currentOf(store, target),
    };
  }

  const current = await currentOf(store, target);
  const result = await changeItem(store, target, op, current, head.rev);

  if (result === "full") return { ...base, result, rev: head.rev, current };

  const rev = result === "applied" ? head.rev + 1 : head.rev;

  if (result === "applied") {
    await query("update browser_saved_profile set rev = $3 where person_id = $1 and id = $2", [
      personId,
      profile,
      rev,
    ]);
  }

  const token = await vault.seal(personId, requestDigest);

  await query(
    `insert into browser_saved_op (person_id,profile_id,op_id,request_digest,rev,result)
     values ($1,$2,$3,$4,$5,$6)`,
    [...key, token, rev, result],
  );

  return {
    ...base,
    result,
    rev,
    current: result === "applied" ? await currentOf(store, target) : current,
  };
}

export async function applyBrowserSavedOp(
  store: Store,
  personId: string,
  op: BrowserSavedOp,
): Promise<BrowserSavedReceipt | null> {
  await store.query("begin");

  try {
    const receipt = await apply(store, personId, op);

    await store.query("commit");

    return receipt;
  } catch (error) {
    await store.query("rollback");

    throw error;
  }
}
