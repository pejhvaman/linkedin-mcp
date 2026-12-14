# LinkedIn MCP Server

Local TypeScript project for a personal LinkedIn integration with Codex. Phase 1 provides development tooling and a tested redirect configuration. Authentication, profile access and MCP startup are future work.

## First local check on Windows

1. Open PowerShell in `D:\Projects\linkedin-mcp`. Use [Node 26.15.0 LTS](https://nodejs.org/en/download) and npm. In this checkout, .tools contains a checksum-verified Node binary and an npm.cmd launcher for the system npm CLI (11.19.1). Both are ignored by Git. To use them, use `$env:Path = "$PWD\.tools;$env:Path"` for this session. Check `node -v` and `npm.cmd version`.
2. Run `npm.cmd ci --ignore-scripts` to install the locked development dependencies. Leave .env absent. The example is a template for a later phase.
3. Run `npm.cmd run check`. Success means type checking, lint, formatting, two offline tests and build pass. Look for `dist/config/redirect.js`.

Use `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test` or `npm run build` individually. Use `npm run format` to apply formatting. On Windows, npm.cmd avoids PowerShell script policy issues.

No credential setup, authorization or Codex registration is needed or available yet. Keep secrets out of the repository and chat. See [project status](PROJECT_CONTEXT.md), [design notes](ARCHITECTURE_DECISIONS.md), [review lessons](LEARNING_PROGRESS.md) and [agent instructions](AGENTS.md).
