import { tokenPartsOf } from "./token-parts-of";
import type { Json } from "./types";

export const isToken = (value: Json): value is string =>
  typeof value === "string" && tokenPartsOf(value) !== null;
