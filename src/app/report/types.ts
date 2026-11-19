export type AppReport = {
  id: string;
  slug: string;
  appId: string | null;
  reason: string;
  email: string | null;
  ipHash: string;
};
