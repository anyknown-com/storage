// person = a person id; platform = the owner of the global ceiling row
export type UsageOwners = { person: string; platform: string };

export type UsageCaps = { person: number; platform: number };

export type UsageReservation = { owners: UsageOwners; day: string; kind: string; amount: number };

export type UsageRow = { kind: string; amount: number };

export const today = `(now() at time zone 'utc')::date`;
