import { describe, expect, it } from "vitest";
import { setAuthUser } from "../../person-plan/set-auth-user";
import { testStore } from "../../seal/test-store";
import { ann, database } from "./fixture";
import { inventoryOf } from "./inventory-of";

const apps = ["00000000-0000-0000-0000-0000000000b1", "00000000-0000-0000-0000-0000000000b2"];

describe("inventoryOf", () => {
  it("lists the person's app ids, workspace scopes, prefixes and auth user ids", async () => {
    const query = await database();

    await query(
      `insert into app (id, person_id, slug, title, version)
      values ($1, $3, 'one', 'One', 1), ($2, $3, 'two', 'Two', 1)`,
      [...apps, ann],
    );
    await query(
      `insert into workspace (person_id, scope, revision) values ($1, 'main', gen_random_uuid())`,
      [ann],
    );
    await query(
      `insert into "user" (id, name, email, "emailVerified")
      values ('user-1', 'Ann', 'ann@example.com', true)`,
    );
    await setAuthUser(await testStore(query), ann, "user-0");

    expect(await inventoryOf(query, ann)).toEqual({
      keys: [],
      prefixes: [
        `${ann}/`,
        `actions/${ann}/`,
        `workspaces/${ann}/`,
        `claude/${ann}/`,
        `apps/${apps[0]}/`,
        `apps/${apps[1]}/`,
      ],
      appIds: apps,
      workspaceScopes: ["main"],
      authUserIds: ["user-0", "user-1"],
    });
  });

  it("is null for an unknown person", async () => {
    const query = await database();

    expect(await inventoryOf(query, "00000000-0000-0000-0000-000000000009")).toBeNull();
  });
});
