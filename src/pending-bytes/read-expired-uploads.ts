import type { Query } from "../query";
import type { BytesIntent } from "./pending-bytes";

type Upload = BytesIntent & { uploadId: string };

const select = `select person_id as "personId", key, made_at as "madeAt", upload_id as "uploadId"
  from pending_bytes where upload_id is not null and made_at < $1`;

export function readExpiredUploads(query: Query, before: Date): Promise<Upload[]> {
  return query<Upload>(select, [before]);
}
