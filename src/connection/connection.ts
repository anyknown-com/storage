export type ConnectionMethod = "key" | "subscription" | "oauth";

export type ConnectionState = "ok" | "failed";

export type ConnectionModel = {
  id: string;
  label: string;
  owner: string | null;
  thinking: string[];
};

export type Sealed = { secret: Uint8Array; iv: Uint8Array; keyId: string };

// Only a Claude subscription row has no secret: the sign-in lives in the person's container.
export type NoSecret = { secret: null; iv: null; keyId: null };

export type StoredConnection = {
  provider: string;
  method: ConnectionMethod;
  hint: string;
  revision: string;
  state: ConnectionState;
  models: ConnectionModel[];
  checkedAt: Date;
  cloud: boolean;
  mac: boolean;
};

export type StoredSecret = Sealed & { revision: string };

export type AgentSecret = NoSecret & { revision: string };

export type ConnectionSecret = StoredSecret | AgentSecret;

export type ConnectionRow = (Sealed | NoSecret) &
  Omit<StoredConnection, "revision" | "cloud" | "mac"> & {
    personId: string;
    cloud?: boolean;
    mac?: boolean;
  };

export const columns = `provider, method, hint, revision, state, models, checked_at as "checkedAt", cloud, mac`;
