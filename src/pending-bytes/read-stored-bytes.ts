import type { Query } from "../query";
import { storedBytes } from "./stored-bytes";

const select = `with ${storedBytes} select bytes::float8 as bytes from stored`;

export async function readStoredBytes(query: Query, personId: string): Promise<number> {
  const [row] = await query<{ bytes: number }>(select, [personId]);

  return row.bytes;
}
