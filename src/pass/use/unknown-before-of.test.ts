import { describe, expect, it } from "vitest";
import type { Query } from "../../query";
import { ann, authUse, bob, cloudflare, database, provisionUse } from "./fixture";
import { proposePassUse } from "./propose-pass-use";
import type { PassUseProposal } from "./types";
import { unknownBeforeOf } from "./unknown-before-of";

const next = "00000000-0000-0000-0000-0000000000f1";

const nextOf = (use: PassUseProposal, change: Partial<PassUseProposal> = {}) => ({
  ...use,
  actionId: next,
  ...change,
});

async function endedUnknown(query: Query, use: PassUseProposal) {
  await proposePassUse(query, use);
  await query("update pass_use set state = 'unknown' where person_id = $1 and action_id = $2", [
    use.personId,
    use.actionId,
  ]);
}

async function unknownBeforeOfNext(query: Query, use: PassUseProposal) {
  await proposePassUse(query, use);

  return unknownBeforeOf(query, ann, next);
}

describe("unknownBeforeOf", () => {
  it("is true when an earlier use of the same request ended unknown, in any goal", async () => {
    const query = await database();

    await endedUnknown(query, authUse);

    expect(await unknownBeforeOfNext(query, nextOf(authUse, { goalId: bob }))).toBe(true);
    expect(await unknownBeforeOf(query, ann, authUse.actionId)).toBe(false);
  });

  it("is true for the same provision target with another with field", async () => {
    const query = await database();
    const otherWith = { itemId: cloudflare, revision: 1, field: "other" };

    await endedUnknown(query, provisionUse);

    expect(await unknownBeforeOfNext(query, nextOf(provisionUse, { with: otherWith }))).toBe(true);
  });

  it("is false for another URL, method or field", async () => {
    for (const change of [
      { arguments: { method: "GET", url: "https://api.example.com/you" } },
      { arguments: { method: "HEAD", url: "https://api.example.com/me" } },
      { field: "other" },
    ]) {
      const query = await database();

      await endedUnknown(query, authUse);

      expect(await unknownBeforeOfNext(query, nextOf(authUse, change))).toBe(false);
    }
  });

  it("is false when the earlier use ended in another state", async () => {
    const query = await database();

    await proposePassUse(query, authUse);
    await query("update pass_use set state = 'done' where action_id = $1", [authUse.actionId]);

    expect(await unknownBeforeOfNext(query, nextOf(authUse))).toBe(false);
  });
});
