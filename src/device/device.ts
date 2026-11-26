export type DevicePlatform = "mac" | "windows" | "linux";

export type StoredDevice = {
  id: string;
  name: string;
  platform: DevicePlatform;
  exec: boolean;
  createdAt: Date;
  seenAt: Date;
};

export type DeviceRow = Pick<StoredDevice, "name" | "platform" | "exec"> & {
  personId: string;
  secretHash: string;
};

export const columns = `id, name, platform, exec, created_at as "createdAt", seen_at as "seenAt"`;
