import { tokenPattern } from "./constants";
import type { Json } from "./types";

export const isToken = (value: Json): value is string =>
  typeof value === "string" && tokenPattern.test(value);
