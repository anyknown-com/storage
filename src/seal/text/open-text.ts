import { additionalDataOf } from "./additional-data-of";
import { ivLength } from "./constants";
import { keyOf } from "./key-of";
import { parseToken } from "./parse-token";
import type { Json, TextKeys } from "./types";

// Each stage is its own frame, so its copy (sealed bytes, clear bytes) is dropped when the next starts.
const clearOf = (keys: TextKeys, personId: string, token: string) => {
  const { n, sealed } = parseToken(token);

  return crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: sealed.subarray(0, ivLength),
      additionalData: additionalDataOf(personId),
    },
    keyOf(keys, n),
    sealed.subarray(ivLength),
  );
};

const jsonOf = async (keys: TextKeys, personId: string, token: string) =>
  new TextDecoder().decode(await clearOf(keys, personId, token));

// Mark only failures inside a *record* decode. Unwrapping the person's keys can
// also fail with OperationError, before this boundary, and must fail the page.
export class TextDecodeError extends Error {
  constructor(name: string) {
    super("Could not decode sealed text.");
    this.name = name;
  }
}

export async function openText(keys: TextKeys, personId: string, token: string): Promise<Json> {
  try {
    return JSON.parse(await jsonOf(keys, personId, token));
  } catch (error) {
    if (
      error instanceof SyntaxError ||
      (error instanceof DOMException &&
        (error.name === "OperationError" || error.name === "InvalidCharacterError"))
    )
      throw new TextDecodeError(error.name);

    throw error;
  }
}
