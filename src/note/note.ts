export type NoteAccess = "private" | "read" | "write";

export type StoredNote = {
  id: string;
  title: string;
  preview: string;
  body: string;
  tag: string | null;
  pinned: boolean;
  access: NoteAccess;
  aiEditedAt: Date | null;
  aiSeq: number | null;
  revision: string;
  createdAt: Date;
  updatedAt: Date;
};

export type NoteEntry = Pick<
  StoredNote,
  "id" | "title" | "preview" | "tag" | "pinned" | "access" | "aiEditedAt" | "updatedAt"
>;

export type NewNote = Pick<StoredNote, "id" | "title" | "body"> &
  Partial<Pick<StoredNote, "tag" | "access">> & {
    personId: string;
  };

export type NoteEdit = Partial<Pick<StoredNote, "title" | "body" | "tag" | "pinned" | "access">>;

// the Thread row of the AI run that writes the note
export type NoteAiWrite = { seq: number | null };

export type StoredNoteChange = {
  id: string;
  seq: number | null;
  titleBefore: string;
  bodyBefore: string;
  madeAt: Date;
};

export const entryColumns = `id, title, preview, tag, pinned, access,
  ai_edited_at as "aiEditedAt", updated_at as "updatedAt"`;

export const columns = `${entryColumns}, body, ai_seq::int as "aiSeq", revision,
  created_at as "createdAt"`;

export const previewOf = (body: string) => [...body].slice(0, 120).join("");
