export type ConnectionMethod = "key" | "subscription" | "oauth";

export type ConnectionState = "ok" | "failed";

export type ConnectionModel = {
  id: string;
  label: string;
  owner: string | null;
  thinking: string[];
};

export type Sealed = { secret: Uint8Array; iv: Uint8Array; keyId: string };

export type StoredConnection = {
  provider: string;
  method: ConnectionMethod;
  hint: string;
  revision: string;
  state: ConnectionState;
  models: ConnectionModel[];
  checkedAt: Date;
};

export type StoredSecret = Sealed & { revision: string };

export type ConnectionRow = Sealed &
  Omit<StoredConnection, "revision"> & {
    personId: string;
  };

export const columns = `provider, method, hint, revision, state, models, checked_at as "checkedAt"`;
