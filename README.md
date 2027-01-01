# OpenCode Mobile (Android client for OpenCode)

**English** | [Русский](README.ru.md)

Android client for the [OpenCode](https://github.com/sst/opencode) AI coding agent. It connects to your own `opencode serve` server and lets you drive coding sessions from a phone: live chat, tool approvals, diffs, subagents, model switching and notifications.

This is a fork of [dzianisv/opencode-mobile](https://github.com/dzianisv/opencode-mobile), built with Expo / React Native. It supports **both opencode API generations** — opencode 1.x (V1) and opencode 2.x (V2) — and detects which one your server speaks automatically.

**Current version: 0.3.26 (91)**. Installs over 0.3.25. Every build runs the test suite plus an Android emulator smoke test.

## Download

- **[opencode-mobile-v2.apk](https://github.com/cfyz1297/opencode-v1-v2-mobile/releases/latest/download/opencode-mobile-v2.apk)** (~100 MB)
- All releases: [GitHub Releases](https://github.com/cfyz1297/opencode-v1-v2-mobile/releases)

The APK is signed with a permanent release key (since 0.2.9), so new versions install over old ones. If you are on a build older than 0.2.9, uninstall it once.

## Features

- **Live chat** with streaming text, reasoning, tool calls and diffs in the model's order
- **Approvals and questions** as inline cards where the agent asked them; they also reach you as notifications while the app is in the background
- **Subagents** with live status and a tap into the child session
- **Model picker, favourites, hidden models and reasoning-effort selection**
- **Long sessions** with a message navigator, prompt-based history paging (5/10/25/50/All) and loaded-history preservation on refresh
- **Activity folded per answer** into one expandable row with live timer and tool summary
- **Files and photos** in prompts, edit/revert messages, session compaction summaries
- **Connections**: multiple servers, passwords in Android Keystore, Cloudflare/ngrok tunnel wizard, connection diagnostics
- **Privacy**: no telemetry, no account, fixed-text notifications, optional biometric lock, encrypted offline history
- **Tablet and landscape** layouts; optional message timestamps in Settings → Display

## Android server in Termux

The companion server for Android is **[opencode-termux](https://github.com/cfyz1297/opencode-termux)** — OpenCode 2 compiled for Bionic, so it runs directly in Termux without glibc, proot or a compatibility layer. The intended phone-only setup is the server and this app on the same device over `127.0.0.1`.

```bash
curl -fsSL https://raw.githubusercontent.com/cfyz1297/opencode-termux/main/install.sh | bash
OPENCODE_SERVER_PASSWORD=yourpassword opencode serve --hostname 0.0.0.0 --port 4096
```

> Server repository: **https://github.com/cfyz1297/opencode-termux**

Update the server with `opencode upgrade` or by re-running the install command.

## Connect to a server

In the app choose **Add Connection** and enter the server address, username `opencode` and your `OPENCODE_SERVER_PASSWORD`.

### Desktop or VPS (opencode 2.x / V2)

```bash
curl -fsSL https://opencode.ai/v2/install | bash
OPENCODE_SERVER_PASSWORD=yourpassword opencode serve --hostname 0.0.0.0 --port 4096
```

Connect to `http://IP:4096`. The transport is auto-detected; **Settings → Server → Server API** can force `v1` or `v2` if needed.

### opencode 1.x / V1

Install opencode 1.18.x (`npm install -g opencode-ai`) and run `opencode serve` as usual. The same APK detects `/session` and `/global/event` automatically. Servers older than 1.18.x are not supported.

### Tunnels

If your server is not reachable directly, the connection screen can guide you through a Cloudflare named tunnel or ngrok. Plain `http://` sends the password and transcript unencrypted; use loopback, a private network or HTTPS.

## What is different from the original

This fork keeps the original app's core idea — a native Android client for `opencode serve` — and adds:

- **V1 + V2 support** in one APK with automatic detection, while upstream is V1-only
- **No store dependency**: APK is distributed from GitHub Releases only, signed with a permanent key
- **Subagents** shown inline in the launching tool card with live status and navigation into the child session
- **Long-session tools**: message navigator, prompt-based history paging, session recovery after a dead stream
- **Android extras**: Cloudflare/ngrok tunnel wizard, encrypted offline history, biometric lock, tablet/landscape layout, optional message timestamps
- Own test runner with coverage gates and an Android CUA smoke test on every build

### Removed compared to the original

- **Telemetry**: Sentry and PostHog are removed; the app sends no analytics or crash reports
- **Stores and extra platforms**: no Google Play, F-Droid, EAS or iOS builds — only the GitHub Releases APK
- **OpenCode Connect waitlist and cloud onboarding** (not part of this fork)
- **Provider OAuth sign-in**: provider connections use an API key only
- Upstream marketing/docs-site and store metadata files are not carried in this fork

## Build and test

```bash
git clone https://github.com/cfyz1297/opencode-v1-v2-mobile
cd opencode-v1-v2-mobile
npm install
npm run android          # development build
npm run check:versions   # package.json / app.json / lockfile / Gradle parity
npm run typecheck
npm test
npm run test:coverage    # 80% minimum coverage gates
```

Release APKs are built by GitHub Actions on every push to `main` and on `v*` tags, then smoke-tested on an Android emulator.

## Links

- [opencode-termux](https://github.com/cfyz1297/opencode-termux) — OpenCode 2 server for Android / Termux
- [Upstream project](https://github.com/dzianisv/opencode-mobile)
- [OpenCode](https://github.com/sst/opencode)
- [CHANGELOG.md](CHANGELOG.md) — release history
- [HANDOFF.md](HANDOFF.md) — engineering notes

## License

MIT — see [LICENSE](LICENSE). Credits: [dzianisv/opencode-mobile](https://github.com/dzianisv/opencode-mobile) (upstream) and [sst/opencode](https://github.com/sst/opencode).
