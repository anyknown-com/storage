import type { Query } from "../query";
import type { BytesIntent } from "./pending-bytes";

const statement = `update pending_bytes set upload_id = $3
  where person_id = $1 and key = $2
  returning key`;

export async function recordUploadId(
  query: Query,
  intent: Pick<BytesIntent, "personId" | "key">,
  uploadId: string,
): Promise<boolean> {
  const recorded = await query(statement, [intent.personId, intent.key, uploadId]);

  return recorded.length > 0;
}
