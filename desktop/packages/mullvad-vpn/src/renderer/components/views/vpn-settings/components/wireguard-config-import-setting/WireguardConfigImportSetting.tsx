import { useCallback } from 'react';

import { messages } from '../../../../../../shared/gettext';
import log from '../../../../../../shared/logging';
import { useAppContext } from '../../../../../context';
import { Button } from '../../../../../lib/components';

export function WireguardConfigImportSetting() {
  const { showOpenDialog, importWireguardConfigFile } = useAppContext();

  const importConfig = useCallback(async () => {
    const selected = await showOpenDialog({
      properties: ['openFile'],
      buttonLabel: messages.gettext('Import'),
      filters: [{ name: 'WireGuard config', extensions: ['conf'] }],
    });

    const path = selected.filePaths[0];
    if (!path) {
      return;
    }

    try {
      await importWireguardConfigFile(path);
    } catch (error) {
      const typedError = error as Error;
      log.error('Failed to import WireGuard config', typedError.message);
    }
  }, [importWireguardConfigFile, showOpenDialog]);

  return (
    <Button onClick={importConfig}>
      <Button.Text>
        {messages.pgettext('vpn-settings-view', 'Import WireGuard config')}
      </Button.Text>
    </Button>
  );
}
