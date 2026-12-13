export type StoredFile = {
  id: string;
  name: string;
  key: string;
  mediaType: string;
  size: number;
  width: number | null;
  height: number | null;
  inputSeq: number | null;
  createdAt: Date;
};

export type SentFile = StoredFile & { inputSeq: number };

export type NewFile = Omit<StoredFile, "inputSeq" | "createdAt"> & { personId: string };

export type FileInsert =
  | { answer: "won" | "lost"; file: StoredFile }
  | { answer: "gone" | "no-intent" };

export type SentCursor = Pick<SentFile, "inputSeq" | "id">;

export type FreeFileDelete = { key: string } | "attached" | "none";

export type LostFile = { personId: string; id: string; lostAt: Date };

export type LiveFile = { personId: string; id: string; key: string };

export const columns = `id, name, key, media_type as "mediaType", size, width, height,
  input_seq::int as "inputSeq", created_at as "createdAt"`;

export const scrubbed = `name = null, key = null, media_type = null, size = null, width = null,
  height = null, purge_pending = true, purged_at = coalesce(file.purged_at, now())`;

export const unsentBefore = `f.input_seq is null and not f.purge_pending and f.lost_at is null
    and f.created_at < $1
    and not exists (select from memory_file as m where m.person_id = f.person_id and m.file_id = f.id)
    and not exists (select from person as p
      where p.id = f.person_id and (p.deleting_at is not null or p.importing))`;

export const attached = `(f.input_seq is not null or exists (
      select from memory_file as mf
      join memory as m on m.person_id = mf.person_id and m.id = mf.memory_id
      where mf.person_id = f.person_id and mf.file_id = f.id and not m.purge_pending
    ))`;

export const lostAttachment = `f.lost_at is not null and not f.purge_pending and f.purged_at is null
    and ${attached}`;
