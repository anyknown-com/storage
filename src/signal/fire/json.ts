import type { ThreadRow } from "../../thread/row";
import type { StoredSignal } from "../signal";

export type JsonSignal = Omit<StoredSignal, "nextAt" | "retryAt" | "createdAt" | "updatedAt"> &
  Record<"nextAt" | "retryAt", string | null> &
  Record<"createdAt" | "updatedAt", string>;

export type JsonRow = Omit<ThreadRow, "createdAt"> & { createdAt: string };

const date = (value: string | null) => (value === null ? null : new Date(value));

export const json = (value: unknown) =>
  value === null || value === undefined ? null : JSON.stringify(value);

export const rowOf = (row: JsonRow): ThreadRow => ({ ...row, createdAt: new Date(row.createdAt) });

export const signalOf = (signal: JsonSignal): StoredSignal => ({
  ...signal,
  nextAt: date(signal.nextAt),
  retryAt: date(signal.retryAt),
  createdAt: new Date(signal.createdAt),
  updatedAt: new Date(signal.updatedAt),
});
