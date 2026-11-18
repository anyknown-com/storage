import type { Query } from "../query";
import { columns, type FileInsert, type NewFile, type StoredFile } from "./file";

const insert = `insert into file (person_id, id, name, key, media_type, size, width, height)
  values ($1, $2, $3, $4, $5, $6, $7, $8)
  on conflict (person_id, id) do nothing
  returning ${columns}`;

const select = `select ${columns} from file where person_id = $1 and id = $2`;

export async function insertFile(query: Query, file: NewFile): Promise<FileInsert> {
  const params = [
    file.personId,
    file.id,
    file.name,
    file.key,
    file.mediaType,
    file.size,
    file.width,
    file.height,
  ];

  const [inserted] = await query<StoredFile>(insert, params);

  if (inserted) return { file: inserted, won: true };

  const [stored] = await query<StoredFile>(select, [file.personId, file.id]);

  return { file: stored, won: false };
}
