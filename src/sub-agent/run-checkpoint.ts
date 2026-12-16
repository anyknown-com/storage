import type { Json } from "../seal";
import type { Store } from "../store";

export type RunCheckpointKey = {
  personId: string;
  epoch: number;
  subThreadId: string | null;
  taskId: string;
  seq: number;
};

export type RunCheckpoint = RunCheckpointKey & {
  version: number;
  claimed: boolean;
  updatedAt: Date;
  body: Json;
};

type Stored = RunCheckpoint & { body: string };

const columns = `person_id as "personId", epoch::float8 as epoch, sub_thread_id as "subThreadId",
  task_id as "taskId", seq::float8 as seq, version, claimed, updated_at as "updatedAt", body`;

const owner = "select from person where id = $1 and purge_epoch = $2 and deleting_at is null";
const scope = "person_id = $1 and epoch = $2 and body is not null";
const exact = `${scope} and sub_thread_id is not distinct from $3 and task_id = $4 and seq = $5`;
const writable = `${exact} and version = $6 and exists (${owner} for share)`;
const advance = "version = version + 1, updated_at = now()";

const insert = `insert into run_checkpoint (person_id, epoch, sub_thread_id, task_id, seq, body)
  select $1, $2, $3, $4, $5, $6 where exists (${owner} for share)
  on conflict do nothing returning ${columns}`;

const update = `update run_checkpoint set ${advance}, claimed = false, body = $7
  where ${writable} returning ${columns}`;

const claim = `update run_checkpoint set ${advance}, claimed = true
  where ${writable} and not claimed returning ${columns}`;

const remove = `update run_checkpoint set ${advance}, claimed = false, body = null
  where ${writable} returning version`;

const select = `select ${columns} from run_checkpoint where ${exact} and exists (${owner})`;

const list = `select ${columns} from run_checkpoint where ${scope} and exists (${owner})
  and ($3::boolean or sub_thread_id is not distinct from $4)
  order by updated_at, seq, task_id, sub_thread_id`;

const params = ({ personId, epoch, subThreadId, taskId, seq }: RunCheckpointKey) => [
  personId,
  epoch,
  subThreadId,
  taskId,
  seq,
];

async function open({ vault }: Store, row: Stored): Promise<RunCheckpoint> {
  return { ...row, body: await vault.open(row.personId, row.body) };
}

async function one(store: Store, statement: string, values: unknown[]) {
  const [row] = await store.query<Stored>(statement, values);

  return row ? open(store, row) : null;
}

export async function putRunCheckpoint(
  store: Store,
  key: RunCheckpointKey,
  version: number,
  body: Json,
) {
  const token = await store.vault.seal(key.personId, body);

  return version === 0
    ? one(store, insert, [...params(key), token])
    : one(store, update, [...params(key), version, token]);
}

export function claimRunCheckpoint(store: Store, key: RunCheckpointKey, version: number) {
  return one(store, claim, [...params(key), version]);
}

export function readRunCheckpoint(store: Store, key: RunCheckpointKey) {
  return one(store, select, params(key));
}

export async function deleteRunCheckpoint(store: Store, key: RunCheckpointKey, version: number) {
  const rows = await store.query(remove, [...params(key), version]);

  return rows.length === 1;
}

export async function listRunCheckpoints(
  store: Store,
  personId: string,
  epoch: number,
  subThreadId?: string | null,
) {
  const rows = await store.query<Stored>(list, [
    personId,
    epoch,
    subThreadId === undefined,
    subThreadId ?? null,
  ]);

  return Promise.all(rows.map((row) => open(store, row)));
}
