import { describe, expect, it } from "vitest";
import { ann, database, day } from "./fixture";
import { reserveVoice } from "./reserve-voice";
import { settleVoice } from "./settle-voice";

const balances = "select amount from voice_use order by day";

describe("settleVoice", () => {
  it("gives back unused seconds on the reservation's day only", async () => {
    const store = await database();
    const reservation = await reserveVoice(store, ann, day, "openai", 60, 60);

    await reserveVoice(store, ann, "2026-11-20", "openai", 60, 60);

    await settleVoice(store, reservation!, 20);

    expect(await store.query(balances)).toEqual([{ amount: 20 }, { amount: 60 }]);
  });

  it("never goes below 0", async () => {
    const store = await database();
    const reservation = await reserveVoice(store, ann, day, "openai", 60, 60);

    await settleVoice(store, reservation!, 0);
    await settleVoice(store, reservation!, 0);

    expect(await store.query(balances)).toEqual([{ amount: 0 }]);
  });
});
