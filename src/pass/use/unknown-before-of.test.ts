import { describe, expect, it } from "vitest";
import type { Store } from "../../store";
import { ann, authUse, bob, cloudflare, database, provisionUse } from "./fixture";
import { proposePassUse } from "./propose-pass-use";
import type { PassUseProposal } from "./types";
import { unknownBeforeOf } from "./unknown-before-of";

const next = "00000000-0000-0000-0000-0000000000f1";

const older = "00000000-0000-0000-0000-0000000000f2";

const nextOf = (use: PassUseProposal, change: Partial<PassUseProposal> = {}) => ({
  ...use,
  actionId: next,
  ...change,
});

const tenTwentyOne = "2026-11-19T10:21:00.000Z";

async function endedUnknown(store: Store, use: PassUseProposal, endedAt = tenTwentyOne) {
  await proposePassUse(store, use);
  await store.query(
    "update pass_use set state = 'unknown', ended_at = $3 where person_id = $1 and action_id = $2",
    [use.personId, use.actionId, endedAt],
  );
}

async function unknownBeforeOfNext(store: Store, use: PassUseProposal) {
  await proposePassUse(store, use);

  return unknownBeforeOf(store, ann, next);
}

describe("unknownBeforeOf", () => {
  it("is the end time when an earlier use of the same request ended unknown, in any goal", async () => {
    const store = await database();

    await endedUnknown(store, authUse);

    expect(await unknownBeforeOfNext(store, nextOf(authUse, { goalId: bob }))).toBe(tenTwentyOne);
    expect(await unknownBeforeOf(store, ann, authUse.actionId)).toBeNull();
  });

  it("is the end time of the newest unknown use", async () => {
    const store = await database();
    const newer = "2026-11-19T11:05:00.000Z";

    await endedUnknown(store, authUse);
    await endedUnknown(store, nextOf(authUse, { actionId: older }), newer);

    expect(await unknownBeforeOfNext(store, nextOf(authUse))).toBe(newer);
  });

  it("is the end time for the same provision target with another with field", async () => {
    const store = await database();
    const otherWith = { itemId: cloudflare, revision: 1, field: "other" };

    await endedUnknown(store, provisionUse);

    expect(await unknownBeforeOfNext(store, nextOf(provisionUse, { with: otherWith }))).toBe(
      tenTwentyOne,
    );
  });

  it("is null for another URL, method or field", async () => {
    for (const change of [
      { arguments: { method: "GET", url: "https://api.example.com/you" } },
      { arguments: { method: "HEAD", url: "https://api.example.com/me" } },
      { field: "other" },
    ]) {
      const store = await database();

      await endedUnknown(store, authUse);

      expect(await unknownBeforeOfNext(store, nextOf(authUse, change))).toBeNull();
    }
  });

  it("is null when the earlier use ended in another state", async () => {
    const store = await database();

    await proposePassUse(store, authUse);
    await store.query("update pass_use set state = 'done' where action_id = $1", [
      authUse.actionId,
    ]);

    expect(await unknownBeforeOfNext(store, nextOf(authUse))).toBeNull();
  });
});
