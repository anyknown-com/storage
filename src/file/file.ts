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

export type FileInsert = { file: StoredFile; won: boolean };

export type SentCursor = Pick<SentFile, "inputSeq" | "id">;

export type FreeFileDelete = { key: string } | "attached" | "none";

export const columns = `id, name, key, media_type as "mediaType", size, width, height,
  input_seq::int as "inputSeq", created_at as "createdAt"`;
