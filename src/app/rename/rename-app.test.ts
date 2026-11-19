import { describe, expect, it } from "vitest";
import { createApp } from "../create-app";
import { ann, bob, flow, intend, newApp, withApp } from "../fixture";
import { readAppBySlug } from "../read-app-by-slug";
import { renameApp } from "./rename-app";

const other = "00000000-0000-0000-0000-0000000000e2";

const rename = (slug: string) => ({
  personId: ann,
  appId: flow,
  frameId: crypto.randomUUID(),
  slug,
});

describe("renameApp", () => {
  it("moves the slug and holds the old one 30 days for its owner only", async () => {
    const store = await withApp();
    const { query } = store;
    const bobApp = newApp({ personId: bob, id: other, slug: "loop-flow", itemId: null });

    expect(await renameApp(store, rename("new-flow"))).toBe("written");
    expect(await readAppBySlug(store, "loop-flow")).toBeNull();
    expect(await readAppBySlug(store, "new-flow")).toMatchObject({ id: flow });
    expect(await createApp(store, bobApp, { id: crypto.randomUUID() })).toBeNull();

    await query("update app_slug_hold set held_until = now() - interval '1 second'");
    await intend(query, "a", bob);

    expect(await createApp(store, bobApp, { id: crypto.randomUUID() })).not.toBeNull();
  });

  it("refuses a slug another person holds and gives a held slug back to its owner", async () => {
    const store = await withApp();
    const { query } = store;

    await intend(query, "a", bob);
    await createApp(store, newApp({ personId: bob, id: other, slug: "bob-flow", itemId: null }), {
      id: crypto.randomUUID(),
    });
    await renameApp(store, { ...rename("bob-new"), personId: bob, appId: other });

    expect(await renameApp(store, rename("bob-flow"))).toBe("taken");
    expect(await renameApp(store, rename("new-flow"))).toBe("written");
    expect(await renameApp(store, rename("loop-flow"))).toBe("written");
    expect(await readAppBySlug(store, "loop-flow")).toMatchObject({ id: flow });
  });

  it("refuses a taken slug and another person's app, and knows a replayed frame", async () => {
    const store = await withApp();
    const { query } = store;
    const first = rename("new-flow");

    await intend(query, "a");
    await createApp(store, newApp({ id: other, slug: "taken-one" }), { id: crypto.randomUUID() });

    expect(await renameApp(store, rename("taken-one"))).toBe("taken");
    expect(await renameApp(store, { ...rename("bob-flow"), personId: bob })).toBeNull();
    expect(await renameApp(store, first)).toBe("written");
    expect(await renameApp(store, rename("last-flow"))).toBe("written");
    expect(await renameApp(store, first)).toBe("known");
    expect(await readAppBySlug(store, "last-flow")).toMatchObject({ id: flow });
    expect(await readAppBySlug(store, "taken-one")).toMatchObject({ id: other });
  });

  it("refuses an app whose purge is pending", async () => {
    const store = await withApp();
    const { query } = store;

    await query("update app set purge_pending = true where id = $1", [flow]);

    expect(await renameApp(store, rename("new-flow"))).toBeNull();
    expect(await query("select slug from app where id = $1", [flow])).toEqual([
      { slug: "loop-flow" },
    ]);
  });
});
