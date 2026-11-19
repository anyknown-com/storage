import { additionalDataOf } from "./additional-data-of";
import { base64urlOf } from "./base64url-of";
import { ivLength } from "./constants";
import { keyOf } from "./key-of";
import type { Json, TextKeys } from "./types";

export async function sealText(keys: TextKeys, personId: string, value: Json): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(ivLength));

  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: additionalDataOf(personId) },
    keyOf(keys, keys.current),
    new TextEncoder().encode(JSON.stringify(value)),
  );

  const sealed = new Uint8Array(ivLength + ciphertext.byteLength);

  sealed.set(iv);
  sealed.set(new Uint8Array(ciphertext), ivLength);

  return `s1.${keys.current}.${base64urlOf(sealed)}`;
}
