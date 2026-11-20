import { describe, expect, it } from "vitest";
import { isToken, NotATokenError, openText, sealText, UnknownDataKeyError } from ".";
import { base64urlOf } from "./base64url-of";
import { bytesOfBase64url } from "./bytes-of-base64url";
import { randomTextKey, textKeysOf } from "./fixture";

const ann = "6f1c0d2e-4b7a-4c1e-9a3b-2d5e8f7a1c90";
const bob = "0b9e7a4c-2f1d-4e8a-b6c3-5d7f9a1e2c40";

describe("sealText and openText", () => {
  it.each([
    ["zh", "明天早上搭公車去醫院"],
    ["en", "Book the bus to the hospital"],
  ])("opens what it sealed in %s, with a fresh iv each time", async (_, text) => {
    const keys = textKeysOf(1, { 1: await randomTextKey() });
    const first = await sealText(keys, ann, text);
    const second = await sealText(keys, ann, text);

    expect(first).toMatch(/^s1\.1\.[\w-]+$/);
    expect(first).not.toBe(second);
    expect(first).not.toContain(text);
    expect(await openText(keys, ann, first)).toBe(text);
  });

  it("does not open the token of one person for another", async () => {
    const keys = textKeysOf(1, { 1: await randomTextKey() });
    const token = await sealText(keys, ann, "note");

    await expect(openText(keys, bob, token)).rejects.toMatchObject({ name: "OperationError" });
  });

  it("fails when one byte of the token changed", async () => {
    const keys = textKeysOf(1, { 1: await randomTextKey() });
    const [, , body] = (await sealText(keys, ann, "note")).split(".");
    const bytes = bytesOfBase64url(body);

    bytes[20] ^= 1;

    await expect(openText(keys, ann, `s1.1.${base64urlOf(bytes)}`)).rejects.toMatchObject({
      name: "OperationError",
    });
  });

  it("opens a key 1 token while key 2 is current", async () => {
    const one = await randomTextKey();
    const token = await sealText(textKeysOf(1, { 1: one }), ann, { size: 14, dark: true });
    const keys = textKeysOf(2, { 1: one, 2: await randomTextKey() });

    expect(await openText(keys, ann, token)).toEqual({ size: 14, dark: true });
    expect(await sealText(keys, ann, "note")).toMatch(/^s1\.2\./);
  });

  it("names the data key number it does not have", async () => {
    const token = await sealText(textKeysOf(3, { 3: await randomTextKey() }), ann, "note");
    const opened = openText(textKeysOf(1, { 1: await randomTextKey() }), ann, token);

    await expect(opened).rejects.toBeInstanceOf(UnknownDataKeyError);
    await expect(opened).rejects.toMatchObject({ n: 3 });
  });

  it("refuses clear text in a sealed place without echoing it", async () => {
    const opened = openText(textKeysOf(1, { 1: await randomTextKey() }), ann, "a clear title");

    await expect(opened).rejects.toBeInstanceOf(NotATokenError);
    await expect(opened).rejects.not.toThrow("clear title");
  });

  it("decodes base64url as atob does, for every length", () => {
    for (let length = 0; length < 70; length++) {
      const bytes = crypto.getRandomValues(new Uint8Array(length));

      expect(bytesOfBase64url(`s1.1.${base64urlOf(bytes)}`, 5)).toEqual(bytes);
    }

    expect(() => bytesOfBase64url("abcde")).toThrow(DOMException);
    expect(() => bytesOfBase64url("ab+d")).toThrow(DOMException);
  });

  it.each([
    ["s1.1.abc_-9", true],
    ["s1.12.A", true],
    ["s1.0.abc", false],
    ["s1.01.abc", false],
    ["s1..abc", false],
    ["s1.1.", false],
    ["s1.1.ab.c", false],
    ["s1.1.ab=", false],
    ["s2.1.abc", false],
    ["s1.x.abc", false],
  ])("reads %s as a token: %s", (value, token) => {
    expect(isToken(value)).toBe(token);
  });
});
