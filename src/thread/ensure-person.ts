import type { Store } from "../store";

export type Person = { id: string; email: string; createdAt: Date };

const columns = `id, email, created_at as "createdAt"`;

const insert = `insert into person (id, email) values ($1, $2)
  on conflict (email) do nothing
  returning ${columns}`;

const select = `select ${columns} from person where email = $1`;

export async function ensurePerson(store: Store, email: string): Promise<Person> {
  const [inserted] = await store.query<Person>(insert, [crypto.randomUUID(), email]);

  if (inserted) return inserted;

  const [stored] = await store.query<Person>(select, [email]);

  return stored;
}
