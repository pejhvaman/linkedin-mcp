# LinkedIn MCP Server

Local TypeScript project for a personal LinkedIn integration with Codex. Phase 2 provides Windows authorization commands. Live authorization is unverified. Profile access and MCP startup are future work.

## First local check on Windows

1. Open PowerShell in `D:\Projects\linkedin-mcp`. Use [Node 26.15.0 LTS](https://nodejs.org/en/download) and npm. In this checkout, .tools contains a checksum-verified Node binary and an npm.cmd launcher for the system npm CLI (11.19.1). Both are ignored by Git. To use them, use `$env:Path = "$PWD\.tools;$env:Path"` for this session. Check `node -v` and `npm.cmd version`.
2. Run `npm.cmd ci --ignore-scripts` to install the locked development dependencies. Leave .env absent. Tests use synthetic data.
3. Run `npm.cmd run check`. Success means type checking, lint, formatting, offline tests and build pass. Look for `dist/config/redirect.js`.

Use `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test` or `npm run build` individually. Use `npm run format` to apply formatting. On Windows, npm.cmd avoids PowerShell script policy issues.

Checks require no credentials. Codex registration is deferred. Keep secrets out of the repository and chat. See [project status](PROJECT_CONTEXT.md), [design notes](ARCHITECTURE_DECISIONS.md), [review lessons](LEARNING_PROGRESS.md) and [agent instructions](AGENTS.md).

## First real authorization (only after separate approval)

1. Use a private Windows account with Windows PowerShell, an interactive default browser and the runtime above. Start in the repository root. Verify that only trusted users can read this checkout and your local app data. Keep HTTP debugging and terminal recording off.
2. In the LinkedIn Developer Portal, check the existing application Auth tab. The configured URI must be exactly `http://localhost:3000/auth/linkedin/callback`. LinkedIn's confidential flow guide specifies HTTPS. If the portal rejects this localhost URI, stop and review the registration. Do not expose port 3000 publicly.
3. In PowerShell run `if (!(Test-Path -LiteralPath .env)) { Copy-Item -LiteralPath .env.example -Destination .env }`. Open .env locally in VS Code. Fill LINKEDIN_CLIENT_ID and LINKEDIN_CLIENT_SECRET with the app values. Keep LINKEDIN_REDIRECT_URI unchanged. Save as UTF-8. This file is plaintext and ignored by Git. Never paste values into chat, command arguments or screenshots. Only login reads this file. Remove it when no longer needed.
4. Run `npm.cmd run auth:login`. Review the browser consent for openid and profile. Cancel unexpected permissions. Finish within three minutes or use Ctrl+C to cancel. Check the terminal for successful storage. Never share the callback URL. A previous grant can allow LinkedIn to skip the prompt.
5. Run `npm.cmd run auth:status`. Expect a UTC expiration, without a token. This local check does not contact LinkedIn. Repeat login to replace an expired or rejected session. Use one login at a time.
6. To disconnect locally run `npm.cmd run auth:logout`, then check status for no local authorization. This deletes %LOCALAPPDATA%\\linkedin-mcp\\session.dpapi. It leaves .env and LinkedIn permissions intact. Manage remote access separately in LinkedIn account settings.

If port 3000 is occupied, close your own conflicting listener before retrying. On denial, timeout or failed exchange, start a fresh login. If storage is unavailable, check Windows PowerShell, DPAPI and directory permissions. Do not fall back to plaintext. A failed replacement can leave an older local session whose remote validity is unknown.

### Interrupted sessions

Login and logout exclude one another until completion. If a command reports a busy session, wait for the other command to finish. A forced exit can leave a stale lock. Only after confirming that no login or logout is running, delete just `%LOCALAPPDATA%\linkedin-mcp\session.dpapi.lock` in Explorer and retry. Leave the encrypted session file in place. The saved token requires a local Windows filesystem supporting user-specific file permissions.
