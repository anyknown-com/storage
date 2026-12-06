import type { StoredFile } from "../../file/file";
import type { Store } from "../../store";
import type {
  MemoryCategory,
  MemoryFileKind,
  MemoryLink,
  MemoryRead,
  MemoryState,
  MemoryWho,
} from "../memory";
import { type JsonMemory, memoryOf } from "./memory-of";
import { memorySelect } from "./memory-select";

export type MemoryAttachment =
  | {
      kind: MemoryFileKind;
      file: Pick<StoredFile, "id" | "name" | "mediaType" | "size" | "width" | "height">;
      addedAt: Date;
    }
  | ({ kind: "link"; addedAt: Date; changedAt: Date | null } & Pick<
      MemoryLink,
      "url" | "name" | "state"
    >);

export type Memory = {
  id: string;
  scope: { id: string; title: string } | null;
  read: MemoryRead;
  title: string;
  when: string | null;
  body: string;
  bodyCut: boolean;
  source: MemoryWho;
  agreed: boolean;
  scopeBy: MemoryWho;
  readBy: MemoryWho;
  cite: boolean;
  category: MemoryCategory | null;
  state: MemoryState;
  replaces: string | null;
  replacedBy: string | null;
  attachments: MemoryAttachment[];
  uses: number;
  usedAt: Date | null;
  fromSeq: number | null;
  rev: number;
  createdAt: Date;
  stateAt: Date;
};

const live = `${memorySelect}
  where m.person_id = $1 and m.state = 'live' and not m.purge_pending`;

const select = `${live}
  order by m.created_at desc, m.id`;

const cited = `${live} and m.cite
  order by m.created_at desc, m.id`;

async function memoriesOf(store: Store, personId: string, sql: string): Promise<Memory[]> {
  const rows = await store.query<JsonMemory>(sql, [personId]);

  return Promise.all(rows.map((row) => memoryOf(store, personId, row, 300)));
}

export function readMemories(store: Store, personId: string): Promise<Memory[]> {
  return memoriesOf(store, personId, select);
}

export function readCitedMemories(store: Store, personId: string): Promise<Memory[]> {
  return memoriesOf(store, personId, cited);
}
