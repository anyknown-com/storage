import { describe, expect, it } from "vitest";
import { insertPassGrant } from "../grant/insert-pass-grant";
import { markGrantUnresolved } from "../grant/mark-grant-unresolved";
import { approvePassUse } from "./approve-pass-use";
import { claimPassUse } from "./claim-pass-use";
import {
  advanceItem,
  ann,
  authUse,
  bob,
  closePerson,
  cloudflare,
  database,
  goal,
  provisionUse,
  site,
} from "./fixture";
import { proposePassUse } from "./propose-pass-use";
import { readPassUse } from "./read-pass-use";
import { recipientOf } from "./recipient-of";
import type { PassUseProposal } from "./types";

const bytes = (...values: number[]) => new Uint8Array(values);

const siteClaimed = {
  revision: 1,
  card: { keyId: "k1", iv: bytes(1), sealed: bytes(2) },
  value: { keyId: "k2", iv: bytes(5), sealed: bytes(6) },
};

const keyOf = (use: PassUseProposal) => ({
  personId: use.personId,
  goalId: use.goalId,
  itemId: use.itemId,
  revision: use.revision,
  field: use.field,
  kind: use.kind,
  recipient: recipientOf(use),
});

describe("claimPassUse", () => {
  it("moves an approved use to sending and returns the sealed bytes of that revision once", async () => {
    const query = await database();

    await proposePassUse(query, authUse);
    await approvePassUse(query, ann, authUse.actionId);

    expect(await claimPassUse(query, ann, goal, authUse.actionId)).toEqual({
      use: expect.objectContaining({ actionId: authUse.actionId, state: "sending", with: null }),
      item: siteClaimed,
    });
    expect(await claimPassUse(query, ann, goal, authUse.actionId)).toEqual({
      refused: "not-open",
      state: "sending",
    });
  });

  it("returns both items for a provision", async () => {
    const query = await database();

    await proposePassUse(query, provisionUse);
    await approvePassUse(query, ann, provisionUse.actionId);

    expect(await claimPassUse(query, ann, goal, provisionUse.actionId)).toMatchObject({
      item: siteClaimed,
      with: {
        revision: 1,
        card: { keyId: "k1", iv: bytes(3), sealed: bytes(4) },
        value: { keyId: "k2", iv: bytes(7), sealed: bytes(8) },
      },
    });
  });

  it("refuses a use whose item or with item changed revision and keeps the row", async () => {
    const query = await database();

    for (const use of [authUse, provisionUse]) {
      await proposePassUse(query, use);
      await approvePassUse(query, ann, use.actionId);
    }

    await advanceItem(query, cloudflare);

    expect(await claimPassUse(query, ann, goal, provisionUse.actionId)).toEqual({
      refused: "stale",
    });

    await advanceItem(query, site);

    expect(await claimPassUse(query, ann, goal, authUse.actionId)).toEqual({ refused: "stale" });
    expect((await readPassUse(query, ann, authUse.actionId))?.state).toBe("approved");
  });

  it("claims a proposed use that a resolved grant covers", async () => {
    const query = await database();

    for (const use of [authUse, provisionUse]) await proposePassUse(query, use);

    expect(await claimPassUse(query, ann, goal, authUse.actionId)).toEqual({
      refused: "not-approved",
    });

    await insertPassGrant(query, keyOf(authUse));

    const { id } = await insertPassGrant(query, keyOf(provisionUse));

    await markGrantUnresolved(query, ann, id);

    expect(await claimPassUse(query, ann, goal, authUse.actionId)).toMatchObject({
      item: siteClaimed,
    });
    expect(await claimPassUse(query, ann, goal, provisionUse.actionId)).toEqual({
      refused: "not-approved",
    });
  });

  it("does not claim a GET with an extra header on a grant for the same GET without it", async () => {
    const query = await database();
    const headers = { "notion-version": "2022-06-28" };

    const headed = {
      ...authUse,
      actionId: crypto.randomUUID(),
      arguments: { ...authUse.arguments, headers },
    };

    for (const use of [authUse, headed]) await proposePassUse(query, use);

    await insertPassGrant(query, keyOf(authUse));

    expect(await claimPassUse(query, ann, goal, headed.actionId)).toEqual({
      refused: "not-approved",
    });
    expect(await claimPassUse(query, ann, goal, authUse.actionId)).toMatchObject({
      item: siteClaimed,
    });
  });

  it("does not claim for another person, a missing use or a person being deleted", async () => {
    const query = await database();

    await proposePassUse(query, authUse);
    await approvePassUse(query, ann, authUse.actionId);

    expect(await claimPassUse(query, bob, goal, authUse.actionId)).toEqual({
      refused: "not-approved",
    });

    await closePerson(query, ann);

    expect(await claimPassUse(query, ann, goal, authUse.actionId)).toEqual({ refused: "closed" });
    expect((await readPassUse(query, ann, authUse.actionId))?.state).toBe("approved");
  });
});
