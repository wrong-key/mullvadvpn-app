import { DaemonAppUpgradeEvent } from '../shared/daemon-rpc-types';
import { SubscriptionListener } from './daemon-rpc';

export default class AppUpgrade {
  public constructor(_daemonRpc: unknown) {}

  public registerIpcListeners() {
    // App upgrade flow removed in self-hosted desktop mode.
  }

  public subscribeEvents() {
    return new SubscriptionListener<DaemonAppUpgradeEvent>(() => {}, () => {});
  }
}
