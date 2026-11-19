export type DataKey = { n: number; wrapped: Uint8Array; iv: Uint8Array; ringKeyId: string };

export type DataKeyRow = DataKey & { personId: string };
