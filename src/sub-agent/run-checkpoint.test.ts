import { expect, it } from "vitest";
import { actAs, appRole, withLoopRoles } from "../move/loop-roles";
import { createPurgeJob } from "../purge/job/create-purge-job";
import { fileJob } from "../purge/job/fixture";
import { expectSealed } from "../seal/expect-sealed";
import { createSubThread } from "../sub-thread/create-sub-thread";
import { ann, bob, database, research, researchRow } from "../sub-thread/fixture";
import {
  claimRunCheckpoint,
  deleteRunCheckpoint,
  listRunCheckpoints,
  putRunCheckpoint,
  readRunCheckpoint,
} from "./run-checkpoint";

const key = { personId: ann, epoch: 0, subThreadId: null, taskId: "render", seq: 40 };
const body = { request: "Export", pending: ["tool"], jobs: ["job"], remaining: 8 };

it("claims once and fences an earlier worker after recovery and deletion", async () => {
  const store = await database();

  await withLoopRoles(store.query);
  await actAs(store.query, appRole);

  const first = await putRunCheckpoint(store, key, 0, body);

  expect(first).toEqual({ ...key, version: 1, claimed: false, body, updatedAt: expect.any(Date) });
  expect(await putRunCheckpoint(store, key, 0, body)).toBeNull();
  expect(await readRunCheckpoint(store, key)).toEqual(first);

  const claims = await Promise.all([
    claimRunCheckpoint(store, key, 1),
    claimRunCheckpoint(store, key, 1),
  ]);

  expect(claims.filter(Boolean)).toEqual([
    expect.objectContaining({ version: 2, claimed: true, body }),
  ]);
  expect(await claimRunCheckpoint(store, key, 2)).toBeNull();
  expect(await putRunCheckpoint(store, key, 1, body)).toBeNull();

  const receipt = { results: ["output.glb"], pending: [] };

  expect(await putRunCheckpoint(store, key, 2, receipt)).toMatchObject({
    version: 3,
    claimed: false,
    body: receipt,
  });
  expect(await deleteRunCheckpoint(store, key, 2)).toBe(false);
  expect(await claimRunCheckpoint(store, key, 3)).toMatchObject({ version: 4, body: receipt });
  await expectSealed(store.query, "run_checkpoint");
  expect(await deleteRunCheckpoint(store, key, 4)).toBe(true);
  expect(await deleteRunCheckpoint(store, key, 4)).toBe(false);
  expect(await putRunCheckpoint(store, key, 0, body)).toBeNull();
  expect(await putRunCheckpoint(store, key, 5, body)).toBeNull();
  expect(await readRunCheckpoint(store, key)).toBeNull();
  expect(await listRunCheckpoints(store, ann, 0)).toEqual([]);
  expect(await store.query("select body from run_checkpoint")).toEqual([{ body: null }]);
});

it("separates account, thread, task and sequence", async () => {
  const store = await database();
  const side = { ...key, subThreadId: research };

  await createSubThread(store, researchRow);

  const main = await putRunCheckpoint(store, key, 0, body);
  const worker = await putRunCheckpoint(store, side, 0, "worker");

  expect(await listRunCheckpoints(store, ann, 0, null)).toEqual([main]);
  expect(await listRunCheckpoints(store, ann, 0, research)).toEqual([worker]);
  expect(await listRunCheckpoints(store, ann, 0)).toHaveLength(2);
  expect(await readRunCheckpoint(store, { ...key, personId: bob })).toBeNull();
  expect(await claimRunCheckpoint(store, { ...key, seq: 41 }, 1)).toBeNull();
  expect(await deleteRunCheckpoint(store, { ...key, taskId: "other" }, 1)).toBe(false);
  expect(await readRunCheckpoint(store, side)).toEqual(worker);
});

it("erases old bodies at the purge fence and blocks late writes even with a current epoch on deletion", async () => {
  const store = await database();
  const other = { ...key, personId: bob };
  const fresh = { ...key, epoch: 1 };

  await putRunCheckpoint(store, key, 0, body);
  await putRunCheckpoint(store, other, 0, body);
  await createPurgeJob(store.query, fileJob(crypto.randomUUID()));
  expect(await store.query("select person_id from run_checkpoint")).toEqual([{ person_id: bob }]);
  expect(await putRunCheckpoint(store, key, 0, body)).toBeNull();
  expect(await putRunCheckpoint(store, fresh, 0, body)).toMatchObject({ version: 1 });
  await store.query("update person set deleting_at = now() where id = $1", [ann]);
  expect(await readRunCheckpoint(store, fresh)).toBeNull();
  expect(await listRunCheckpoints(store, ann, 1)).toEqual([]);
  expect(await claimRunCheckpoint(store, fresh, 1)).toBeNull();
  expect(await putRunCheckpoint(store, fresh, 1, body)).toBeNull();
  expect(await putRunCheckpoint(store, { ...fresh, seq: 42 }, 0, body)).toBeNull();
  await store.query("delete from person where id = $1", [bob]);
  expect(await readRunCheckpoint(store, other)).toBeNull();
});
