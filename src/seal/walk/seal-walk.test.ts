import { describe, expect, it } from "vitest";
import { openWalk, sealWalk } from ".";
import { type Json, NotATokenError, openText, sealText } from "../text";
import { randomTextKey, textKeysOf } from "../text/fixture";

const ann = "6f1c0d2e-4b7a-4c1e-9a3b-2d5e8f7a1c90";

async function codec() {
  const keys = textKeysOf(1, { 1: await randomTextKey() });

  return {
    seal: (value: Json) => sealText(keys, ann, value),
    open: (token: string) => openText(keys, ann, token),
  };
}

describe("sealWalk and openWalk", () => {
  it("keeps structural paths clear and seals a new key with its name", async () => {
    const { seal, open } = await codec();
    const paths = ["kind", "items.*.id"];

    const body = {
      kind: "input",
      items: [{ id: "i1", title: "買菜" }],
      reminderNote: "call the clinic",
    };

    const sealed = await sealWalk(body, paths, seal);
    const stored = JSON.stringify(sealed);

    expect(sealed).toMatchObject({ kind: "input", items: [{ id: "i1" }] });
    expect(stored).not.toContain("reminderNote");
    expect(stored).not.toContain("title");
    expect(stored).not.toContain("call the clinic");
    expect(await openWalk(sealed, paths, open)).toEqual(body);
  });

  it("seals a number and a boolean", async () => {
    const { seal, open } = await codec();
    const sealed = await sealWalk({ kind: "display", size: 14, dark: true }, ["kind"], seal);
    const whole = await sealWalk(14, [], seal);

    expect(Object.keys(sealed ?? {})).toEqual(["kind", "~"]);
    expect(JSON.stringify(sealed)).not.toMatch(/14|true|size|dark/);
    expect(whole).toMatch(/^s1\.1\./);
    expect(await openWalk(sealed, ["kind"], open)).toEqual({
      kind: "display",
      size: 14,
      dark: true,
    });
    expect(await openWalk(whole, [], open)).toBe(14);
  });

  it("opens a token that SQL copied into a clear object", async () => {
    const { seal, open } = await codec();
    const title = await seal("醫院掛號");
    const stored = { kind: "done", title, item: { id: "i1", title } };

    expect(await openWalk(stored, ["kind", "item"], open)).toEqual({
      kind: "done",
      title: "醫院掛號",
      item: { id: "i1", title: "醫院掛號" },
    });
  });

  it("refuses a clear value in a sealed place", async () => {
    const { open } = await codec();

    await expect(openWalk({ kind: "input", text: "clear" }, ["kind"], open)).rejects.toBeInstanceOf(
      NotATokenError,
    );
  });
});
