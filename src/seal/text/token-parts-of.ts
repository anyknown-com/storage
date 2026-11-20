import { tokenPrefix } from "./constants";

const isDigit = (code: number) => code >= 48 && code <= 57;

const isBase64url = (code: number) =>
  isDigit(code) ||
  (code >= 65 && code <= 90) ||
  (code >= 97 && code <= 122) ||
  code === 95 ||
  code === 45;

// Reads s1.<n>.<base64url> without a RegExp: V8 keeps the subject of the last exec, the whole token.
export function tokenPartsOf(value: string) {
  const start = tokenPrefix.length;
  const dot = value.indexOf(".", start);

  if (!value.startsWith(tokenPrefix) || dot <= start || dot === value.length - 1) return null;
  if (value.charCodeAt(start) === 48) return null;

  for (let at = start; at < dot; at++) if (!isDigit(value.charCodeAt(at))) return null;
  for (let at = dot + 1; at < value.length; at++)
    if (!isBase64url(value.charCodeAt(at))) return null;

  return { n: Number(value.slice(start, dot)), from: dot + 1 };
}
