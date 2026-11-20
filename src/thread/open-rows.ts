import type { Store } from "../store";
import { openRow } from "./open-row";
import type { ThreadRow } from "./row";

const sliceRows = 64;

export async function openRows<Row extends ThreadRow>(store: Store, personId: string, rows: Row[]) {
  const opened: Row[] = [];

  for (let at = 0; at < rows.length; at += sliceRows) {
    const slice = rows.slice(at, at + sliceRows);

    opened.push(...(await Promise.all(slice.map((row) => openRow(store, personId, row)))));
  }

  return opened;
}
