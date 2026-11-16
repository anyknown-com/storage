import type { Query } from "../query";
import { columns, type NewThreadRow, type ThreadRow } from "./row";

const insert = `insert into thread (person_id, seq, id, kind, item_id, run_id, model, body)
  values ($1, (select coalesce(max(seq), 0) + 1 from thread where person_id = $1), $2, $3, $4, $5, $6, $7)
  on conflict (person_id, id) do nothing
  returning ${columns}`;

const select = `select ${columns} from thread where person_id = $1 and id = $2`;

export async function appendRow(query: Query, row: NewThreadRow): Promise<ThreadRow> {
  const params = [
    row.personId,
    row.id,
    row.kind,
    row.itemId ?? null,
    row.runId ?? null,
    row.model ?? null,
    row.body,
  ];

  const [inserted] = await query<ThreadRow>(insert, params).catch((error: unknown) => {
    // A second writer read the same max(seq); one retry reads the new max.
    if (error instanceof Error && error.message.includes("thread_pkey"))
      return query<ThreadRow>(insert, params);

    throw error;
  });

  if (inserted) return inserted;

  const [stored] = await query<ThreadRow>(select, [row.personId, row.id]);

  return stored;
}
