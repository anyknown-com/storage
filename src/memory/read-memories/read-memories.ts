import type { StoredFile } from "../../file/file";
import type { Query } from "../../query";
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

const select = `${memorySelect(300)}
  where m.person_id = $1 and m.state = 'live' and not m.purge_pending
  order by m.created_at desc, m.id`;

export async function readMemories(query: Query, personId: string): Promise<Memory[]> {
  return (await query<JsonMemory>(select, [personId])).map(memoryOf);
}
