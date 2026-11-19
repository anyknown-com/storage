import type { PassValue } from "./types";

export function valueParams(values: PassValue[]): unknown[] {
  return [
    values.map(({ field }) => field),
    values.map(({ value }) => value.keyId),
    values.map(({ value }) => value.iv),
    values.map(({ value }) => value.sealed),
  ];
}
