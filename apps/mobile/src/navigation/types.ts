import type { PackageDto, SyncEventType } from '@envio/shared';

export type RootStackParamList = {
  Login: undefined;
  Route: undefined;
  PackageDetail: { pkg: PackageDto };
  Proof: { packageId: string; tipo: SyncEventType };
};