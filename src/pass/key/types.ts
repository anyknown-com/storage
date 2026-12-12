export type NewDeviceKey = {
  personId: string;
  keyId: string;
  publicKey: Uint8Array;
  name: string;
};

export type StoredDeviceKey = {
  keyId: string;
  publicKey: Uint8Array;
  name: string;
  madeAt: Date;
};
