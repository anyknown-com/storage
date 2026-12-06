import type { Store } from "../store";
import type { Browse, DateBounds, Header, Member, Page } from "./types";

const live = `exists (select from person where id = $1 and purge_epoch = $2 and deleting_at is null)`;

const headerColumns = `id, at_ms::float8 as "atMs", kind, line`;

const browse = `select ${headerColumns} from history_archive
  where person_id = $1 and epoch = $2 and line is not null and ${live}
    and ($3::bigint is null or at_ms >= $3) and ($4::bigint is null or at_ms < $4)
    and ($5::bigint is null or (at_ms, id) < ($5, $6::text))
    and starts_with(id, $8::text) and ($8::text <> '' or not starts_with(id, 'sub:'))
  order by at_ms desc, id desc limit $7`;

const exact = `select ${headerColumns} from history_archive
  where person_id = $1 and epoch = $2 and id = $3 and ${live}`;

const prefix = `select ${headerColumns} from history_archive
  where person_id = $1 and epoch = $2 and id like $3 escape '\\' and ${live}
  order by id limit 2`;

const members = `select ordinal::float8 as ordinal, entry_id as "entryId" from history_member
  where person_id = $1 and epoch = $2 and id = $3 and ${live}
    and ($4::bigint is null or ordinal < $4)
  order by ordinal desc limit $5`;

const prefixed = /^(c|noise)-/;

const literal = (id: string) => id.replace(/[\\%_]/g, "\\$&");

const pageOf = <Item>(rows: Item[], limit: number): Page<Item> => ({
  items: rows.slice(0, limit),
  more: rows.length > limit,
});

function boundsOf(date?: DateBounds): [number | null, number | null] {
  if (date === undefined) return [null, null];

  if (!Number.isSafeInteger(date.fromMs) || !Number.isSafeInteger(date.toMs))
    throw new RangeError("history date bounds are not whole milliseconds");

  if (date.fromMs >= date.toMs) throw new RangeError("history date bounds are empty");

  return [date.fromMs, date.toMs];
}

async function openHeader(
  store: Store,
  personId: string,
  header: Header,
  archivePrefix: string,
): Promise<Header> {
  const id = header.id.slice(archivePrefix.length);

  if (header.line === null) return { ...header, id };

  return { ...header, id, line: await store.vault.open(personId, header.line as string) };
}

const openHeaders = (store: Store, personId: string, headers: Header[], archivePrefix: string) =>
  Promise.all(headers.map((header) => openHeader(store, personId, header, archivePrefix)));

export async function browseHeaders(
  store: Store,
  personId: string,
  epoch: number,
  { date, before, limit }: Browse,
  archivePrefix = "",
): Promise<Page<Header>> {
  const [fromMs, toMs] = boundsOf(date);

  const rows = await store.query<Header>(browse, [
    personId,
    epoch,
    fromMs,
    toMs,
    before?.atMs ?? null,
    before ? archivePrefix + before.id : null,
    limit + 1,
    archivePrefix,
  ]);

  const page = pageOf(rows, limit);

  return { ...page, items: await openHeaders(store, personId, page.items, archivePrefix) };
}

export async function resolveHeader(
  store: Store,
  personId: string,
  epoch: number,
  id: string,
  archivePrefix = "",
): Promise<Header | null> {
  const scoped = archivePrefix + id;
  const [match] = await store.query<Header>(exact, [personId, epoch, scoped]);

  if (match !== undefined) return openHeader(store, personId, match, archivePrefix);
  if (!prefixed.test(id)) return null;

  const candidates = await store.query<Header>(prefix, [personId, epoch, `${literal(scoped)}%`]);

  return candidates.length === 1
    ? openHeader(store, personId, candidates[0]!, archivePrefix)
    : null;
}

export async function memberPage(
  store: Store,
  personId: string,
  epoch: number,
  id: string,
  beforeOrdinal: number | null,
  limit: number,
  archivePrefix = "",
): Promise<Page<Member>> {
  const rows = await store.query<Member>(members, [
    personId,
    epoch,
    archivePrefix + id,
    beforeOrdinal,
    limit + 1,
  ]);

  const page = pageOf(rows, limit);

  return { ...page, items: page.items.toReversed() };
}
