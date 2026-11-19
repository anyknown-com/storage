import { describe, expect, it } from "vitest";
import { ann, database, day } from "./fixture";
import { reserveVoice } from "./reserve-voice";
import { settleVoice } from "./settle-voice";

const balances = "select amount from voice_use order by day";

describe("settleVoice", () => {
  it("gives back unused seconds on the reservation's day only", async () => {
    const query = await database();
    const reservation = await reserveVoice(query, ann, day, "openai", 60, 60);

    await reserveVoice(query, ann, "2026-11-20", "openai", 60, 60);

    await settleVoice(query, reservation!, 20);

    expect(await query(balances)).toEqual([{ amount: 20 }, { amount: 60 }]);
  });

  it("never goes below 0", async () => {
    const query = await database();
    const reservation = await reserveVoice(query, ann, day, "openai", 60, 60);

    await settleVoice(query, reservation!, 0);
    await settleVoice(query, reservation!, 0);

    expect(await query(balances)).toEqual([{ amount: 0 }]);
  });

  it("keeps the reservation when usage is unknown", async () => {
    const query = await database();
    const reservation = await reserveVoice(query, ann, day, "openai", 60, 60);

    await settleVoice(query, reservation!, null);

    expect(await query(balances)).toEqual([{ amount: 60 }]);
  });
});
