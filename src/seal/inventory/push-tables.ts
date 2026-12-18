import type { TableSeal } from "../types";

export const pushTables = {
  apns_device: {
    token: "clear",
    person_id: "clear",
    bundle: "clear",
    created_at: "clear",
  },
  push_subscription: {
    endpoint: "clear",
    person_id: "clear",
    p256dh: "clear",
    auth: "clear",
    created_at: "clear",
  },
} as const satisfies Record<string, TableSeal>;
