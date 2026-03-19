import { AccountNumber, DeviceEvent, DeviceState, IAccountData, TunnelState } from '../shared/daemon-rpc-types';
import { NotificationSender } from './notification-controller';
import { TunnelStateProvider } from './tunnel-state';

export interface LocaleProvider {
  getLocale(): string;
}

export interface AccountDelegate {
  onDeviceEvent(): void;
}

export default class Account {
  private accountDataValue?: IAccountData;
  private accountHistoryValue?: AccountNumber;
  private deviceStateValue?: DeviceState;

  public constructor(
    _delegate: AccountDelegate & TunnelStateProvider & LocaleProvider & NotificationSender,
    _daemonRpc: unknown,
  ) {}

  public get accountData() {
    return this.accountDataValue;
  }

  public get accountHistory() {
    return this.accountHistoryValue;
  }

  public get deviceState() {
    return this.deviceStateValue;
  }

  public registerIpcListeners() {
    // Account flows are removed in self-hosted desktop mode.
  }

  public isLoggedIn(): boolean {
    return false;
  }

  public updateAccountData = () => {
    // No-op in self-hosted desktop mode.
  };

  public detectStaleAccountExpiry(_tunnelState: TunnelState) {
    // No-op in self-hosted desktop mode.
  }

  public handleDeviceEvent(deviceEvent: DeviceEvent) {
    this.deviceStateValue = deviceEvent.deviceState;
  }

  public setAccountHistory(accountHistory?: AccountNumber) {
    this.accountHistoryValue = accountHistory;
  }
}
