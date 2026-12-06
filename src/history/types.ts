import type { Json } from "../seal";

export type Header = { id: string; atMs: number; kind: string; line: Json | null };

export type Member = { ordinal: number; entryId: string };

export type Page<Item> = { items: Item[]; more: boolean };

export type HeaderCursor = { atMs: number; id: string };

export type DateBounds = { fromMs: number; toMs: number };

export type Browse = { date?: DateBounds; before?: HeaderCursor; limit: number };

export type ArchiveDelta = Header & { members: string[] };

export type HistoryScope = { settingName: string; archivePrefix: string };
