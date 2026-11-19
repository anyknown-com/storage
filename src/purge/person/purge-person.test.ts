import { describe, expect, it } from "vitest";
import { abDatabase, ann, bob, remaining } from "./fixture";
import { purgePerson } from "./purge-person";

describe("purgePerson", () => {
  it("deletes Ann with her comment and viewer entry on Bob's app, keeps Bob's app whole, and can run again", async () => {
    const query = await abDatabase();

    await purgePerson(query, ann);
    await purgePerson(query, ann);

    expect(await remaining(query)).toEqual({
      person: [bob],
      thread: [bob],
      item: [],
      app: ["bob-app"],
      app_version: ["bob v1", "bob v2"],
      app_comment: ["bob on bob"],
      app_viewer: ["cy@example.com"],
      app_receipt: [bob],
      user: ["user-bob"],
      session: ["token-bob"],
      account: [],
      verification: ["one-time-token:ott-bob", "sign-in-otp-bob@example.com"],
      usage: [bob, "platform"],
      purge_job: ["account"],
    });
  });
});
