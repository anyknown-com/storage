import { describe, expect, it } from "vitest";
import { ann, appended, bob, database, goal } from "../action/fixture";
import type { PermissionBody } from "./permission";
import { readPermissions } from "./read-permissions";

function permission(
  scope: string,
  kind: string,
  level: PermissionBody["level"],
  by: PermissionBody["by"] = "person",
): PermissionBody {
  return { scope, kind, level, by };
}

describe("readPermissions", () => {
  it("reads the newest level of each scope and kind", async () => {
    const store = await database();

    await appended(store, ann, "permission", permission(goal, "mail", "direct", "answer"));
    await appended(store, ann, "permission", permission("none", "mail", "never"));
    await appended(store, ann, "permission", permission(goal, "mail", "ask", "talk"));
    await appended(store, ann, "permission", permission(goal, "write", "direct"));
    await appended(store, bob, "permission", permission(goal, "mail", "direct"));

    expect(await readPermissions(store, ann)).toEqual([
      { scope: goal, kind: "mail", level: "ask" },
      { scope: goal, kind: "write", level: "direct" },
      { scope: "none", kind: "mail", level: "never" },
    ]);
  });

  it("reads nothing for a person with no permission rows", async () => {
    const store = await database();

    await appended(store, bob, "permission", permission(goal, "mail", "direct"));

    expect(await readPermissions(store, ann)).toEqual([]);
  });
});
