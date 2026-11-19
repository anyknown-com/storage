import type { Query } from "../query";
import { type NewFile, unsentBefore } from "./file";

const select = `select f.person_id as "personId", f.id from file as f where ${unsentBefore}
  order by f.created_at, f.person_id, f.id
  limit $2`;

export function readUnsentBefore(
  query: Query,
  before: Date,
  limit: number,
): Promise<Pick<NewFile, "personId" | "id">[]> {
  return query<Pick<NewFile, "personId" | "id">>(select, [before, limit]);
}
