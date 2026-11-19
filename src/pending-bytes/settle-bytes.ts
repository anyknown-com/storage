import type { Query } from "../query";
import type { BytesReservation } from "./pending-bytes";

const statement = `delete from pending_bytes where person_id = $1 and key = $2`;

export async function settleBytes(query: Query, reservation: BytesReservation): Promise<void> {
  await query(statement, [reservation.personId, reservation.key]);
}
