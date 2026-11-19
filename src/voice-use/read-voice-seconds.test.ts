import { expect, it } from "vitest";
import { ann, database } from "./fixture";
import { readVoiceSeconds } from "./read-voice-seconds";
import { reserveVoice } from "./reserve-voice";

it("adds today's openai and nova seconds and leaves out polish calls and other days", async () => {
  const store = await database();
  const today = new Date().toISOString().slice(0, 10);

  await reserveVoice(store, ann, today, "openai", 600, 3_600);
  await reserveVoice(store, ann, today, "nova", 120, 7_200);
  await reserveVoice(store, ann, today, "polish", 5, 200);
  await reserveVoice(store, ann, "2026-01-01", "nova", 900, 7_200);

  expect(await readVoiceSeconds(store, ann)).toBe(720);
});
