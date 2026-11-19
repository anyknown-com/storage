import type { StoredFile } from "../../file/file";
import type { Store } from "../../store";
import type { MemoryFileKind, MemoryLink, MemoryRead, MemoryState, MemoryWho } from "../memory";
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

const select = `${memorySelect}
  where m.person_id = $1 and m.state = 'live' and not m.purge_pending
  order by m.created_at desc, m.id`;

export async function readMemories(store: Store, personId: string): Promise<Memory[]> {
  const rows = await store.query<JsonMemory>(select, [personId]);

  return Promise.all(rows.map((row) => memoryOf(store, personId, row, 300)));
}
