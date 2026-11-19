import { describe, expect, it } from "vitest";
import { ann, database, readPerson } from "./fixture";
import { setAuthUser } from "./set-auth-user";

const bob = "00000000-0000-0000-0000-000000000002";

describe("setAuthUser", () => {
  it("stores the auth user id", async () => {
    const query = await database();

    await setAuthUser(query, ann, "user_1");

    expect((await readPerson(query)).authUserId).toBe("user_1");
  });

  it("refuses an auth user id another person has", async () => {
    const query = await database();

    await query("insert into person (id, email) values ($1, $2)", [bob, "bob@example.com"]);
    await setAuthUser(query, ann, "user_1");

    await expect(setAuthUser(query, bob, "user_1")).rejects.toThrow("person_auth_user_id_key");
    expect((await readPerson(query, bob)).authUserId).toBeNull();
  });
});
