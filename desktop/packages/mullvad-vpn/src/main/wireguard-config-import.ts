import { ConnectionConfig, RelaySettings } from '../shared/daemon-rpc-types';

export class WireguardConfigImportError extends Error {}

type ParsedConfig = {
  interface: Record<string, string>;
  peer: Record<string, string>;
};

export function parseWireguardConfigToRelaySettings(rawConfig: string): RelaySettings {
  const parsed = parseIniLikeWireguard(rawConfig);

  const privateKey = required(parsed.interface, 'PrivateKey');
  const addresses = parseCsv(required(parsed.interface, 'Address'));
  const publicKey = required(parsed.peer, 'PublicKey');
  const allowedIps = parseCsv(required(parsed.peer, 'AllowedIPs'));
  const endpoint = required(parsed.peer, 'Endpoint');

  const { host, port } = parseEndpoint(endpoint);
  const ipv4Address = addresses.find((address) => address.includes('.'));
  const ipv6Address = addresses.find((address) => address.includes(':'));

  if (!ipv4Address) {
    throw new WireguardConfigImportError('WireGuard config must contain at least one IPv4 Address.');
  }

  const configEndpointHost = isIpAddress(host) ? host : '127.0.0.1';

  const connectionConfig: ConnectionConfig = {
    wireguard: {
      tunnel: {
        privateKey,
        addresses,
      },
      peer: {
        publicKey,
        addresses: allowedIps,
        endpoint: formatEndpoint(configEndpointHost, port),
      },
      ipv4Gateway: stripCidr(ipv4Address),
      ipv6Gateway: ipv6Address ? stripCidr(ipv6Address) : undefined,
    },
  };

  return {
    customTunnelEndpoint: {
      host,
      config: connectionConfig,
    },
  };
}

function parseIniLikeWireguard(rawConfig: string): ParsedConfig {
  let section: 'interface' | 'peer' | undefined;
  const parsed: ParsedConfig = { interface: {}, peer: {} };

  for (const originalLine of rawConfig.split(/\r?\n/)) {
    const line = originalLine.trim();
    if (!line || line.startsWith('#') || line.startsWith(';')) {
      continue;
    }

    if (line.startsWith('[') && line.endsWith(']')) {
      const sectionName = line.slice(1, -1).trim().toLowerCase();
      if (sectionName === 'interface') {
        section = 'interface';
      } else if (sectionName === 'peer') {
        section = 'peer';
      } else {
        section = undefined;
      }
      continue;
    }

    if (!section) {
      continue;
    }

    const equalsIndex = line.indexOf('=');
    if (equalsIndex === -1) {
      continue;
    }

    const key = line.slice(0, equalsIndex).trim();
    const value = line.slice(equalsIndex + 1).trim();

    if (key) {
      parsed[section][key] = value;
    }
  }

  if (Object.keys(parsed.interface).length === 0 || Object.keys(parsed.peer).length === 0) {
    throw new WireguardConfigImportError(
      'Invalid WireGuard config: expected [Interface] and [Peer] sections.',
    );
  }

  return parsed;
}

function required(map: Record<string, string>, key: string): string {
  const value = map[key];
  if (!value) {
    throw new WireguardConfigImportError(`Missing required WireGuard config key: ${key}`);
  }
  return value;
}

function parseCsv(value: string): string[] {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

function stripCidr(address: string): string {
  return address.split('/')[0];
}

function parseEndpoint(endpoint: string): { host: string; port: number } {
  const trimmed = endpoint.trim();

  if (trimmed.startsWith('[')) {
    const closingBracket = trimmed.indexOf(']');
    if (closingBracket === -1) {
      throw new WireguardConfigImportError('Invalid endpoint format.');
    }
    const host = trimmed.slice(1, closingBracket);
    const portPart = trimmed.slice(closingBracket + 1);
    if (!portPart.startsWith(':')) {
      throw new WireguardConfigImportError('Invalid endpoint format, missing port.');
    }
    const port = Number(portPart.slice(1));
    if (!Number.isInteger(port) || port <= 0 || port > 65535) {
      throw new WireguardConfigImportError('Invalid endpoint port.');
    }
    return { host, port };
  }

  const lastColon = trimmed.lastIndexOf(':');
  if (lastColon === -1) {
    throw new WireguardConfigImportError('Invalid endpoint format, expected host:port.');
  }

  const host = trimmed.slice(0, lastColon);
  const port = Number(trimmed.slice(lastColon + 1));

  if (!host) {
    throw new WireguardConfigImportError('Invalid endpoint host.');
  }

  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new WireguardConfigImportError('Invalid endpoint port.');
  }

  return { host, port };
}

function isIpAddress(host: string): boolean {
  if (host.includes(':')) {
    return true;
  }
  const parts = host.split('.');
  if (parts.length !== 4) {
    return false;
  }
  return parts.every((part) => {
    const parsed = Number(part);
    return part !== '' && Number.isInteger(parsed) && parsed >= 0 && parsed <= 255;
  });
}

function formatEndpoint(host: string, port: number): string {
  return host.includes(':') ? `[${host}]:${port}` : `${host}:${port}`;
}
