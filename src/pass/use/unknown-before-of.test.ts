import { describe, expect, it } from "vitest";
import type { Query } from "../../query";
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

async function endedUnknown(query: Query, use: PassUseProposal, endedAt = tenTwentyOne) {
  await proposePassUse(query, use);
  await query(
    "update pass_use set state = 'unknown', ended_at = $3 where person_id = $1 and action_id = $2",
    [use.personId, use.actionId, endedAt],
  );
}

async function unknownBeforeOfNext(query: Query, use: PassUseProposal) {
  await proposePassUse(query, use);

  return unknownBeforeOf(query, ann, next);
}

describe("unknownBeforeOf", () => {
  it("is the end time when an earlier use of the same request ended unknown, in any goal", async () => {
    const query = await database();

    await endedUnknown(query, authUse);

    expect(await unknownBeforeOfNext(query, nextOf(authUse, { goalId: bob }))).toBe(tenTwentyOne);
    expect(await unknownBeforeOf(query, ann, authUse.actionId)).toBeNull();
  });

  it("is the end time of the newest unknown use", async () => {
    const query = await database();
    const newer = "2026-11-19T11:05:00.000Z";

    await endedUnknown(query, authUse);
    await endedUnknown(query, nextOf(authUse, { actionId: older }), newer);

    expect(await unknownBeforeOfNext(query, nextOf(authUse))).toBe(newer);
  });

  it("is the end time for the same provision target with another with field", async () => {
    const query = await database();
    const otherWith = { itemId: cloudflare, revision: 1, field: "other" };

    await endedUnknown(query, provisionUse);

    expect(await unknownBeforeOfNext(query, nextOf(provisionUse, { with: otherWith }))).toBe(
      tenTwentyOne,
    );
  });

  it("is null for another URL, method or field", async () => {
    for (const change of [
      { arguments: { method: "GET", url: "https://api.example.com/you" } },
      { arguments: { method: "HEAD", url: "https://api.example.com/me" } },
      { field: "other" },
    ]) {
      const query = await database();

      await endedUnknown(query, authUse);

      expect(await unknownBeforeOfNext(query, nextOf(authUse, change))).toBeNull();
    }
  });

  it("is null when the earlier use ended in another state", async () => {
    const query = await database();

    await proposePassUse(query, authUse);
    await query("update pass_use set state = 'done' where action_id = $1", [authUse.actionId]);

    expect(await unknownBeforeOfNext(query, nextOf(authUse))).toBeNull();
  });
});
