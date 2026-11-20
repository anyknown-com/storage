import { describe, expect, it } from "vitest";
import { isSealedWalk, openWalk, sealWalk } from ".";
import { chunkLength as n, NotAChunkError } from "../chunk";
import { isToken, type Json, NotATokenError, openText, sealText } from "../text";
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

describe("sealWalk with apart keys", () => {
  const paths = ["kind"];
  const apart = ["text"];
  const line = "公車 ΑΣ İß\tline\n";
  const textOf = (length: number) => line.repeat(Math.ceil(length / line.length)).slice(0, length);

  it("stores text as a chunk array outside ~ and thinking inside it", async () => {
    const { seal, open } = await codec();
    const body = { kind: "response", text: "公車到了", thinking: "check the bus" };
    const sealed = (await sealWalk(body, paths, seal, apart)) as Record<string, Json>;

    expect(Object.keys(sealed)).toEqual(["kind", "text", "~"]);
    expect(sealed.text).toHaveLength(1);
    expect((sealed.text as Json[]).every(isToken)).toBe(true);
    expect(await open(sealed["~"] as string)).toEqual({ thinking: "check the bus" });
    expect(JSON.stringify(sealed)).not.toMatch(/公車|bus|thinking/);
  });

  it("gives the body back from openWalk for 0, 1 and 4 chunks", async () => {
    const { seal, open } = await codec();

    for (const [body, count] of [
      [{ kind: "response", thinking: "no text" }, 0],
      [{ kind: "response", text: "" }, 1],
      [{ kind: "response", text: textOf(3 * n + 7), thinking: "long" }, 4],
    ] as const) {
      const sealed = (await sealWalk(body, paths, seal, apart)) as Record<string, Json>;

      expect((sealed.text as Json[] | undefined)?.length ?? 0).toBe(count);
      expect(await openWalk(sealed, paths, open)).toEqual(body);
    }
  });

  it("emits text-cut-plain only for a plain cut", async () => {
    const { seal } = await codec();
    const kinds: string[] = [];
    const plainCut = (kind: string) => kinds.push(kind);

    await sealWalk({ kind: "result", text: textOf(n + 1) }, paths, seal, apart, plainCut);

    expect(kinds).toEqual([]);

    await sealWalk({ kind: "result", text: "-".repeat(n + 1) }, paths, seal, apart, plainCut);

    expect(kinds).toEqual(["text-cut-plain"]);
  });

  it("refuses a chunk array that lost a token", async () => {
    const { seal, open } = await codec();
    const body = { kind: "response", text: textOf(n + 1) };
    const sealed = (await sealWalk(body, paths, seal, apart)) as Record<string, Json>;
    const dropped = { ...sealed, text: (sealed.text as Json[]).slice(1) };

    await expect(openWalk(dropped, paths, open)).rejects.toBeInstanceOf(NotAChunkError);
  });
});

describe("isSealedWalk", () => {
  it("passes a chunked body without opening it and fails a clear text", async () => {
    const { seal } = await codec();
    const rest = await seal({ thinking: "check the bus" });
    const chunks = [await seal([0, 1, "公車到了"])];

    expect(isSealedWalk({ kind: "response", text: chunks, "~": rest }, ["kind"])).toBe(true);
    expect(isSealedWalk({ kind: "response", text: "公車到了", "~": rest }, ["kind"])).toBe(false);
    expect(isSealedWalk({ kind: "response", text: ["公車到了"] }, ["kind"])).toBe(false);
    expect(isSealedWalk({ kind: "response", text: [] }, ["kind"])).toBe(false);
  });
});
