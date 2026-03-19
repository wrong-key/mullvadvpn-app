import { useCallback, useRef } from 'react';
import { Route, Switch } from 'react-router';

import { RoutePath } from '../../shared/routes';
import SelectLocation from '../components/select-location/SelectLocationContainer';
import { useViewTransitions } from '../lib/transition-hooks';
import Focus, { IFocusHandle } from './Focus';
import {
  AppInfoView,
  DebugView,
  FilterView,
  LaunchView,
  MainView,
  SelectLanguageView,
  SettingsImportView,
  SettingsTextImportView,
  SettingsView,
  SplitTunnelingView,
  UserInterfaceSettingsView,
  VpnSettingsView,
} from './views';

export default function AppRouter() {
  const focusRef = useRef<IFocusHandle>(null);
  const onNavigation = useCallback(() => {
    focusRef.current?.resetFocus();
  }, [focusRef]);

  const currentLocation = useViewTransitions(onNavigation);

  return (
    <>
      <Focus ref={focusRef}>
        <Switch key={currentLocation.key} location={currentLocation}>
          <Route exact path={RoutePath.launch} component={LaunchView} />
          <Route exact path={RoutePath.main} component={MainView} />
          <Route exact path={RoutePath.settings} component={SettingsView} />
          <Route exact path={RoutePath.selectLanguage} component={SelectLanguageView} />
          <Route
            exact
            path={RoutePath.userInterfaceSettings}
            component={UserInterfaceSettingsView}
          />
          <Route exact path={RoutePath.vpnSettings} component={VpnSettingsView} />
          <Route exact path={RoutePath.splitTunneling} component={SplitTunnelingView} />
          <Route exact path={RoutePath.settingsImport} component={SettingsImportView} />
          <Route exact path={RoutePath.settingsTextImport} component={SettingsTextImportView} />
          <Route exact path={RoutePath.debug} component={DebugView} />
          <Route exact path={RoutePath.selectLocation} component={SelectLocation} />
          <Route exact path={RoutePath.filter} component={FilterView} />
          <Route exact path={RoutePath.appInfo} component={AppInfoView} />
        </Switch>
      </Focus>
    </>
  );
}
