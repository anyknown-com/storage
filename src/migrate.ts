import { migrations } from "./migrations";
import type { Query } from "./query";

export async function migrate(query: Query): Promise<string[]> {
  await query(
    "create table if not exists migration (name text primary key, applied_at timestamptz not null default now())",
  );

  const rows = await query<{ name: string }>("select name from migration");
  const done = new Set(rows.map((row) => row.name));
  const applied: string[] = [];

  for (const { name, sql } of migrations) {
    if (done.has(name)) continue;

    for (const statement of statements(sql)) await query(statement);
    await query("insert into migration (name) values ($1)", [name]);
    applied.push(name);
  }

  return applied;
}

function statements(sql: string): string[] {
  return sql
    .split(/;\s*$/m)
    .map((statement) => statement.trim())
    .filter(Boolean);
}
