# Self-hosted WireGuard adaptation: repo change map

This document maps the **important code areas** you would need to change if you want to repurpose this app as a client for a single self-hosted WireGuard endpoint (without Mullvad APIs/proxies), while keeping WireGuard-specific client features (for example split tunneling).

## 1) Decide product scope first (critical)

Before editing code, choose one of these approaches:

- **A. Thin fork (recommended): desktop only, WireGuard only, single endpoint/profile.**
- **B. Full fork: desktop + Android + iOS and keep parity with all current features.**

If you do not narrow scope, the amount of required work is very large. The current repository is deeply integrated with Mullvad account/device/API/relay flows.

---

## 2) Core architectural decoupling

### 2.1 Remove Mullvad API dependency from daemon runtime

The daemon currently treats API connectivity as a first-class subsystem (availability, access methods, endpoint changes, relay updates, version checks).

Primary modules to refactor or replace:

- `mullvad-daemon/src/api.rs`
- `mullvad-daemon/src/api_address_updater.rs`
- `mullvad-daemon/src/access_method.rs`
- `mullvad-daemon/src/relay_list/mod.rs`
- `mullvad-daemon/src/version/*`
- `mullvad-daemon/src/device/api.rs`
- `mullvad-daemon/src/device/service.rs`

Expected result:

- No background API runtime.
- No API availability gate for connection logic.
- No bridge/proxy/access-method state machine.
- No relay list downloader/cache/ETag updater.

### 2.2 Replace account/device model with local tunnel profile model

Current flow is account-number + Mullvad device provisioning + API-backed key/account state.

Replace with local persisted profile(s), e.g.:

- WireGuard private key
- Interface addresses (v4/v6)
- Peer public key
- Peer endpoint (host:port)
- Optional preshared key
- DNS servers
- Allowed IPs
- Keepalive

Main code areas tied to current model:

- `mullvad-daemon/src/device/mod.rs`
- `mullvad-types/src/account.rs`
- `mullvad-types/src/device.rs`
- `mullvad-types/src/wireguard.rs`
- `mullvad-daemon/src/tunnel.rs`

Important: keep secret handling constraints (private key in secure storage where available).

### 2.3 Introduce a first-class “Custom WireGuard profile” tunnel source

The tunnel parameters generator currently depends on relay selector + account/device data.

Needed change:

- Make tunnel generation use your local profile as the primary source.
- Avoid failures tied to missing relay list/account/auth.

Main file:

- `mullvad-daemon/src/tunnel.rs`

---

## 3) Relay/bridge/obfuscation feature surface pruning

You said you only need one self-hosted WireGuard instance and no Mullvad APIs/proxies.

Therefore either remove or hard-disable these feature families end-to-end:

- Relay selection constraints and relay list UX
- Multihop entry/exit relay selection
- Bridge selection
- API access methods
- WireGuard-over-*
- DAITA and Mullvad-specific transport features
- Mullvad relay IP overrides/custom relay lists (unless you want to repurpose them)

Main dependency zones:

- `mullvad-relay-selector/*`
- `mullvad-types/src/relay_*`
- `mullvad-daemon/src/relay_list/*`
- `mullvad-daemon/src/settings/*` (relay-related fields)
- Desktop/mobile settings screens that expose relay and obfuscation controls

---

## 4) Management interface (RPC) redesign

The gRPC management API currently includes many Mullvad-specific account/device/relay/update methods.

You should define a reduced API contract for your fork:

Keep:

- connect/disconnect/reconnect/state
- split tunneling controls
- generic tunnel options you still support (MTU, IPv6 toggle, DNS options)

Replace/add:

- `SetWireGuardProfile`
- `GetWireGuardProfile`
- import/export from `.conf`
- key generation endpoint (optional)

Remove/deprecate:

- account CRUD/login/logout/voucher/www-auth
- list/remove Mullvad devices
- relay list/update/bridge methods
- API access method methods
- app upgrade and version checks if you no longer host update metadata

Primary file:

- `mullvad-management-interface/proto/management_interface.proto`

Then regenerate and update bindings for:

- daemon
- CLI
- desktop Electron bridge package
- Android/iOS bindings where applicable

---

## 5) Frontend changes (desktop/mobile)

### 5.1 Desktop (Electron)

Main package:

- `desktop/packages/mullvad-vpn/*`

Must remove/replace UI flows for:

- login/account history/account expiry/voucher/device revocation
- relay location picker and bridge/API method settings
- upgrade/version telemetry panes that rely on Mullvad services

Must add:

- profile editor/import (WireGuard config)
- endpoint/key/allowed-ips validation UX
- local status and error messages for profile-based connections

### 5.2 Android / iOS

If you keep mobile apps, repeat equivalent account/relay/API removal and local profile UX additions in:

- `android/*`
- `ios/*`
- `mullvad-ios/*`

If scope is desktop-only, explicitly disable mobile builds in your fork docs/CI.

---

## 6) Settings schema and migration chain

The daemon has extensive persisted settings + migrations.

Areas to review:

- `mullvad-daemon/src/settings/mod.rs`
- `mullvad-daemon/src/migrations/*`
- `mullvad-types/src/settings/*`

Tasks:

- Remove obsolete Mullvad-only fields safely.
- Add profile settings schema.
- Provide migration from existing install state to your new schema.
- Ensure factory reset clears your new profile secrets.

Do not skip migrations if you expect upgrades from existing installs.

---

## 7) Firewall/routing/offline logic audit (security-critical)

Talpid handles most VPN/firewall mechanics and split tunneling, but daemon policy composition currently includes Mullvad assumptions (notably API reachability rules).

You need to audit and adapt policy decisions so they are correct for your model:

- No implicit API allowlist in blocked states.
- Allow only required endpoint(s) for tunnel bootstrap.
- Correct DNS behavior for split tunnel and non-split flows.
- Ensure kill-switch semantics remain intact.

Main code/doc areas:

- `talpid-core/src/firewall/*`
- `talpid-core/src/tunnel_state_machine/*`
- `docs/security.md`
- `docs/split-tunneling.md`

---

## 8) Feature compatibility notes (what will survive with low effort)

Likely reusable with moderate changes:

- Tunnel state machine lifecycle
- Kill switch / lockdown behavior
- Split tunneling engines (platform-specific)
- DNS manager plumbing
- WireGuard tunnel bring-up machinery in talpid/wireguard-go integration

Likely expensive or unnecessary for your use-case:

- Mullvad account/device lifecycle
- Relay intelligence + geo selection
- Obfuscation stack and bridge control plane
- Voucher/payments/update telemetry paths

---

## 9) Build/release/branding adjustments

Must update naming and network defaults to avoid accidental Mullvad service contact:

- Environment defaults in API constants and API endpoint code
- App names/service names/assets
- Problem-report endpoint behavior
- Update channel endpoints/signing metadata

Key areas:

- `mullvad-api/mullvad-api-constants/src/lib.rs`
- `mullvad-api/src/lib.rs`
- `mullvad-daemon/src/version/*`
- desktop/mobile branding assets and installer metadata

---

## 10) Testing matrix you should run before considering it usable

Minimum:

1. Connect/disconnect stability with your single profile.
2. Reconnect after network changes/sleep.
3. Kill switch leakage checks in error paths.
4. Split tunneling by app/process on each target OS.
5. DNS leak checks with split tunnel on/off.
6. IPv4-only / IPv6-only / dual-stack endpoint behavior.
7. App restart + persisted profile + autoconnect behavior.

Nice-to-have:

- WireGuard key rotation policy (local schedule) if you keep feature.
- Import/export compatibility with standard `wg-quick` config style.

---

## 11) Practical implementation order (to avoid dead ends)

1. **Daemon backend first:** create local profile model and connect path without API/relay.
2. **RPC simplification:** remove broken Mullvad-only calls, add profile methods.
3. **Desktop UI rewrite to new RPC:** keep only working controls.
4. **Security/policy audit:** firewall/offline/DNS/split behavior verification.
5. **Cleanup:** delete dead Mullvad account/relay modules and migrations not needed.
6. **Brand/release:** remove API/update/problem-report assumptions.

---

## 12) “Don’t miss” checklist

- [ ] API runtime removed or fully stubbed (no hidden retries/tasks).
- [ ] Account/device auth failures no longer gate tunnel setup.
- [ ] Tunnel generator works from local profile only.
- [ ] Relay list updater disabled/removed.
- [ ] Management proto + all client bindings updated.
- [ ] Desktop login/account/relay views removed or replaced.
- [ ] Split tunneling paths still functional on your OS.
- [ ] Firewall rules audited for no-API model.
- [ ] Settings migration path validated.
- [ ] Update/problem-report endpoints removed or re-pointed.
- [ ] No hardcoded `api.mullvad.net` dependencies left in runtime path.

