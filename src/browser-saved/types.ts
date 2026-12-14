export type BrowserSavedPayload = { title: string; url: string | null };

type Placement = { parent: string | null; rank: number };

type Kind = "folder" | "bookmark" | "pin";

export type BrowserSavedRow = Placement & {
  id: string;
  kind: Kind;
  rev: number;
  payload: BrowserSavedPayload | null;
};

export type BrowserSavedPage = {
  profile: string;
  after: number;
  rev: number;
  rows: BrowserSavedRow[];
  next: { rev: number; id: string } | null;
};

export type BrowserSavedOp = {
  profile: string;
  opId: string;
  itemId: string;
  baseRev: number;
  knownRev: number;
  requestDigest: string;
  change:
    | ({ type: "create"; kind: Kind; payload: BrowserSavedPayload } & Placement)
    | { type: "rename"; title: string }
    | ({ type: "move" } & Placement)
    | { type: "remove" };
};

export type BrowserSavedReceipt = Pick<BrowserSavedOp, "profile" | "opId" | "itemId"> & {
  rev: number;
  result: "applied" | "stale" | "invalid" | "reused" | "full";
  current: BrowserSavedRow | null;
};
