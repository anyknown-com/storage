import { isToken, type Json } from "../text";

export const isChunkArray = (value: Json): value is string[] =>
  Array.isArray(value) && value.length > 0 && value.every(isToken);
