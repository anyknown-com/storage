import type { Query } from "./query";
import type { Json } from "./seal";

export type Vault = {
  seal: (personId: string, value: Json) => Promise<string>;
  open: (personId: string, token: string) => Promise<Json>;
};

export type Store = { query: Query; vault: Vault };
