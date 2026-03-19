import { RoutePath } from '../../../shared/routes';
import { LoginState } from '../../redux/account/reducers';

export function getNavigationBase(connectedToDaemon: boolean, _loginState: LoginState): RoutePath {
  if (connectedToDaemon) {
    return RoutePath.main;
  }

  return RoutePath.launch;
}
