export type BytesReservation = { personId: string; key: string; bytes: number };

export type BytesIntent = { personId: string; key: string; madeAt: Date; uploadId: string | null };
