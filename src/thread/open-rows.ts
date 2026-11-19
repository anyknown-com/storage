import type { Store } from "../store";
import { openRow } from "./open-row";
import type { ThreadRow } from "./row";

export const openRows = <Row extends ThreadRow>(store: Store, personId: string, rows: Row[]) =>
  Promise.all(rows.map((row) => openRow(store, personId, row)));
