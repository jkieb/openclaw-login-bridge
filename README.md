# OpenClaw Login Bridge — BETA

**BETA / EXPERIMENTAL — NO WARRANTY OR GUARANTEE.** Linux demo only. It has not been independently security-audited. Do not use it for production, real credentials or real accounts. See [LICENSE](LICENSE).

The optional OpenClaw tool **login_bridge_request** sends one of two fixed profile names to a separately run local Unix-socket demo service. It returns only a fixed status. No real login, TOTP, password handling, session transfer, or browser automation is implemented. No tool argument can specify a URL, executable, socket path, or arbitrary payload. The demo has no network access in the example systemd unit.

| Profile | Status | Meaning |
| --- | --- | --- |
| demo-ok | demo_ok | Simulated success only |
| demo-manual | demo_manual | Simulated manual approval required |

Unknown input returns **invalid_profile**; a rejected or unavailable service returns **unavailable**.

## Local evaluation

- Run **npm test** on Linux with Node 26.15.1 or later in the 26.x line. The packaged SDK compatibility target is OpenClaw 2026.12.24.
- To evaluate the transport in a test OpenClaw profile, install the plugin using the normal external plugin workflow and allow the optional tool only for the test agent. Do not enable it globally or use your production profile for evaluation.
- For a Linux systemd evaluation, review the example units in **systemd/**. An administrator places only **demo-service.js** and **client.js** in root-owned **/opt/openclaw-login-bridge/** and adjusts **ExecStart** to a trusted Node 26 binary if necessary. Install the two units in **/etc/systemd/system/**. Create the system group **openclaw-login-bridge** and grant only the test Gateway user membership; restart that user's Gateway service after membership changes. Then reload systemd and start **openclaw-login-bridge.socket**. No service or socket is installed by the plugin.
- Without the socket, the tool returns **unavailable**. To stop evaluation, stop both the example socket and service and remove the tool from your test agent's allowlist.

## Security scope

Access to the socket is controlled by Linux filesystem permissions; any process with that access can request any demo profile. The optional tool allowlist limits which agents see the tool, not which other processes can call the socket. Account separation does not protect against root, a Gateway user with unrestricted sudo, or users who can change the service files. This is a feasibility prototype, **not an authenticator or a secure credential store**. Before implementing a real adapter, define approval and per-profile access controls, and keep credentials and any resulting session outside agent-visible output.
