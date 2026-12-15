# LinkedIn MCP — ChatGPT to Codex handoff

> Historical snapshot from 2026-12-15. Phase 5 subsequently merged at 58efc47. Developer Support confirmed same-app author identification and product eligibility during Phase 6A. Publishing remains disabled pending review. Consult PROJECT_CONTEXT.md and the latest owner instructions before acting on the earlier plan below.

## Read this first

This handoff transfers the planning, mentorship, decisions and approval checkpoints from the ChatGPT conversation into the existing Codex session for `D:\Projects\linkedin-mcp`. The user wants to continue entirely in Codex. Treat the repository, its Git history, AGENTS.md and living documentation as the source of truth for implementation details. This handoff records user-confirmed live tests and agent-reported implementation results; it is not an independent code audit. Reconcile discrepancies before proceeding. Do not restart the project or repeat successful authorization unnecessarily.

**Current checkpoint:** Phase 5 manual verification succeeded and final approval was granted in ChatGPT. The last prompt actually submitted to Codex was “Phase 4 Final Approval and Phase 5 — Global Codex MCP Integration.” Codex returned its Phase 5 preparation report; the user then manually registered and verified the integration. The Phase 5 final approval and Phase 6 publishing prompt was prepared in ChatGPT but NEVER submitted to Codex. Phase 6 has NOT started. This handoff is the next implementation instruction. First reconcile Git state, then finalize Phase 5 and proceed to Phase 6 subject to the gates below. Do not repeat registration or completed live verification.

## Authoritative continuation record (2026-12-15)

The latest Codex report is titled “Phase 5 — Global Codex integration prepared.” It reports HEAD `2d6afd47d0fc57fa0c033df423ddb01cd87195f6`, with `main`, `feat/mcp-server` and `feat/codex-integration` at that commit, current branch `feat/codex-integration`, and exactly five modified unstaged documentation files: README.md, PROJECT_CONTEXT.md, ARCHITECTURE_DECISIONS.md, LEARNING_PROGRESS.md and AGENTS.md. No Phase 5 source/dependency/lockfile changes. No Phase 6 investigation or implementation started. The report's pending manual registration and verification entries are historical: the user subsequently explicitly confirmed all manual checks succeeded, including CLI, VS Code, unrelated workspace, tool permissions, approval behavior and structured profile retrieval. Phase 5 is operationally approved; its Git finalization remains pending. Do not re-register, reauthorize, or repeat live tests. Verify actual Git state before modifying it; stop on unexpected differences. The following Phase 5/6 instructions are the previously agreed next prompt in consolidated form, not a record of work already performed.

## Goals and working agreement

Build a personal LinkedIn MCP integration for Codex CLI and VS Code, initially local on Windows, with secure authenticated reads and eventually explicitly approved text publishing. Later evaluate ChatGPT integration. This is also a practical backend, OAuth, MCP, distributed systems and AI-agent engineering learning project. Keep business logic reusable for a separate future AI-powered LinkedIn content application (English/Persian, extensible languages), without turning this personal server into a SaaS product. Work and documentation in English. Balance learning with delivery speed; explain significant decisions and practical concepts, avoid premature infrastructure. Use current official documentation and stable compatible dependencies; verify rather than assuming old examples remain valid.

Maintain README.md, AGENTS.md, PROJECT_CONTEXT.md, ARCHITECTURE_DECISIONS.md and LEARNING_PROGRESS.md as living documents. Use feature branches, review and test before local commits/merges, preserve existing branches, no remote/push/destructive Git operations without authorization. Report actual results, assumptions, blockers, security tradeoffs, files, commands and next checkpoint. Do not disclose secrets or personal profile values in reports or tracked files.

## Environment and application

- Windows, PowerShell, VS Code; repository `D:\Projects\linkedin-mcp`.
- LinkedIn developer app: personal assistant app; associated Page, user confirmed verification. Products: Sign In with LinkedIn using OpenID Connect and Share on LinkedIn. Portal listed `openid`, `profile`, `email`, `w_member_social`. Current token deliberately requested only `openid profile`.
- Registered redirect: `http://localhost:3000/auth/linkedin/callback`; actual loopback authorization succeeded.
- Microsoft Learn MCP globally registered (`https://learn.microsoft.com/api/mcp`), successfully used for official LinkedIn documentation research. It is a documentation server, not a LinkedIn account integration.
- Reported runtime: project-local Node 26.15.0, npm 11.19.1, system Node 24.22.1, TypeScript 6.0.3. Local runtime retained for compatibility and predictable absolute launch. Versions are historical agent-reported facts; revalidate if relevant, do not upgrade unnecessarily.
- Reported SDK: `@modelcontextprotocol/server` 2.5.0, `@modelcontextprotocol/client` 2.5.0 (dev), Zod 4.6.7. Codex CLI 0.177.4; VS Code extension `openai.chatgpt@26.51209.41427`, bundled CLI same version. Verify current installed versions if needed.
- Local session: `%LOCALAPPDATA%\linkedin-mcp\session.dpapi`, Windows DPAPI CurrentUser with protected ACL, encrypted atomic storage and exclusive session lock. Same-user arbitrary processes are not isolated by DPAPI. Client secret is in ignored local `.env`; never print or inspect real credentials unnecessarily. No assumed refresh token support; manual reauthorization. Logout removes local session, not necessarily provider authorization.

## Completed phases and evidence

| Phase                 | Result                                                                                                   | Git checkpoint (reported)                                                                            |
| --------------------- | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| 1 Foundation          | Strict TS, lint, formatting, native tests, pinned runtime, living docs                                   | `8ba9fd9`                                                                                            |
| 2 OAuth               | Confidential client authorization code flow, secure loopback, DPAPI, user manually authorized            | `d1606c85fb8109e7de694a346c327843442bb99b`                                                           |
| 3 API client          | Typed fixed-endpoint UserInfo, runtime validation, safe errors; live verified                            | `04dc740`                                                                                            |
| 4 MCP                 | Two read-only tools, official SDK, stdio, live verified                                                  | `2d6afd47d0fc57fa0c033df423ddb01cd87195f6`                                                           |
| 5 Codex integration   | Global registration, CLI/IDE and unrelated workspace, approvals and structured output all user-confirmed | Last report: `feat/codex-integration`, five unstaged documentation files; final commit/merge pending |
| 6 Publishing          | Prompt prepared but not submitted; not started                                                           | Pending Phase 5 finalization                                                                         |
| 7 Hardening           | Future                                                                                                   | —                                                                                                    |
| 8 ChatGPT integration | Future, availability/hosting/security to evaluate                                                        | —                                                                                                    |

Last reported automated baseline: 28/28 tests, typecheck/lint/format/build/whitespace checks passed, 107/107 registry signatures and 41 provenance attestations, npm audit reported zero vulnerabilities. These are historical results, not current guarantees. Phase 4 fast-forward merged to main. All branches preserved. No remote reported.

### Implementation details worth retaining

- OAuth: 256-bit single-use state, constant-time comparison, exact callback path/Host, IPv4/IPv6 loopback, 3-minute authorization timeout, 15-second token timeout, bounded response, safe browser URL, sanitized errors, shutdown and cancellation. PKCE not assumed supported for this confidential flow. Failed authorization should preserve valid existing session. Forced termination can leave stale lock; documented limitation.
- UserInfo: GET `https://api.linkedin.com/v2/userinfo`, bearer token, no unnecessary marketing version headers. Fixed destination, reject redirects, 15-second deadline, 64 KiB cap, strict UTF-8/JSON/schema, no automatic retries, safe error normalization and Retry-After guidance. Dependency injection for fetch and credential reader. No profile persistence.
- Actual live UserInfo initially failed validation because locale was structured (subsequent live diagnostic confirmed object). Validator accepts documented string or structured language/country, normalizes to string, rejects malformed/null claims. Live CLI returned six fields (`sub`, `name`, `given_name`, `family_name`, `picture`, `locale`), locale `en-US`, exit 0. Do not copy actual identifiers or photo URLs.
- MCP: `src/index.ts`, `src/mcp/server.ts`, `scripts/verify-mcp.ts`, `tests/mcp.test.ts`; existing auth and API layers reused. `linkedin_get_auth_status` offline, states missing/authorized/expired/unreadable, expiry and `remoteValidity: unverified`; `linkedin_get_my_profile` fixed UserInfo, no arguments. Both strict schemas, read-only annotations, profile open-world. Structured profile output with short text summary to minimize duplication. Experimental SDK middleware sanitizes unknown-tool names; retained with tests, review on upgrade. Protocol-only stdout, stderr diagnostics, cancellation propagated, clean EOF shutdown. Reported support for 2025-11-25 and 2026-07-28 protocol generations.
- User manually ran `npm.cmd run build` and `npm.cmd run --silent mcp:verify`, connected with protocol 2026-07-28, discovered both tools, explicitly confirmed offline and live profile operations, got authorized status, normalized locale, exit 0. This verifies real MCP-to-LinkedIn flow, not publishing.
- Phase 5 user explicitly confirmed global registration, tool permissions, CLI integration, unrelated workspace integration, VS Code integration, approval behavior and structured profile retrieval. Do not require repeating these merely to close the phase.

## Global production integration — protect it

Existing user-level registration `linkedin` in `~/.codex/config.toml` (reported `%USERPROFILE%\.codex\config.toml`):

```toml
[mcp_servers.linkedin]
command = 'D:\Projects\linkedin-mcp\.tools\node.exe'
args = ['D:\Projects\linkedin-mcp\dist\index.js']
enabled_tools = ["linkedin_get_auth_status", "linkedin_get_my_profile"]
tools.linkedin_get_my_profile.approval_mode = "prompt"
```

This is the recommended configuration that the user reported verifying; inspect only relevant effective settings if needed. Do not expose full config or change unrelated registrations/settings. Other registrations reported: microsoft-learn, postman-mcp, playwright, cua_repl, node_repl, disabled codex_app. No secrets in MCP configuration. Codex starts the server automatically; local Windows identity required for DPAPI. A final answer limited to name/locale does not prevent the model from receiving other structured fields.

**Critical:** global registration points to the mutable `dist/index.js` checkout. Before Phase 6 builds, isolate development artifacts and dependencies from the trusted production runtime (e.g. separate worktree/build with isolated dependencies). Do not overwrite the globally registered artifact with unreviewed code. Keep the two-tool allowlist unchanged. If isolation requires global config changes, stop for approval. A separate build directory alone may not isolate mutable shared dependencies; evaluate the complete runtime dependency chain.

Useful existing commands (only run build/check in the original checkout before experimental changes, or in isolated development context):

```powershell
cd D:\Projects\linkedin-mcp
$env:Path = "$PWD\.tools;$env:Path"
npm.cmd run auth:status
npm.cmd run --silent linkedin:profile -- --debug-schema
npm.cmd run --silent mcp:verify
npm.cmd run check
codex.cmd mcp get linkedin
codex.cmd mcp list
```

Targeted rollback: `codex.cmd mcp remove linkedin` or set `enabled = false` in its existing table and restart sessions; do not execute without user intent. No global config changes authorized for Phase 6.

## Phase 5 Final Approval and Phase 6 — Secure LinkedIn Content Publishing (next Codex instruction)

Review Phase 5 diff, verify documentation and exclusions, run existing checks without disturbing production, record user-confirmed live verification (no personal values), commit `docs(codex): finalize global LinkedIn MCP integration`, fast-forward/non-destructively merge into main, create `feat/linkedin-publishing`. Stop on unexpected changes/conflicts/security issues. No push. Phase 6 remains uncommitted pending review.

Before any Phase 6 edits or build, establish isolation of the complete production runtime (compiled files and dependencies). If a significant global configuration change is needed, stop for approval. Review the Phase 5 documentation diff for accuracy, rollback, permissions, privacy and exclusions; record user-confirmed verification and rerun the baseline checks only with trusted Phase 5 code. Do not print full global configuration. Preserve all branches.

### 6A — Research and eligibility (mandatory gate)

Use Microsoft Learn MCP and current official docs to establish self-service Share on LinkedIn eligibility, modern Posts API vs officially supported legacy UGC endpoint, supported API version and retirement, required headers, member author URN, relationship between OIDC `sub` and author ID, text limits/Unicode, visibility/distribution/lifecycle, success receipt headers, errors/rate limits/idempotency. Do not assume `urn:li:person:` + `sub` is valid without documentation. Distinguish product access, available scopes, granted token scopes and endpoint eligibility. Do not probe with live writes or silently fall back to deprecated APIs. If eligibility or author identification cannot be established, report blocker and safe portal verification steps.

Starting references:

- https://learn.microsoft.com/linkedin/consumer/integrations/self-serve/share-on-linkedin
- https://learn.microsoft.com/linkedin/marketing/community-management/shares/posts-api
- https://learn.microsoft.com/linkedin/consumer/integrations/self-serve/sign-in-with-linkedin-v2
- https://learn.microsoft.com/linkedin/shared/authentication/authorization-code-flow
- https://learn.microsoft.com/linkedin/shared/authentication/programmatic-refresh-tokens
- https://modelcontextprotocol.io/specification/latest/server/tools
- https://github.com/modelcontextprotocol/typescript-sdk
- https://developers.openai.com/codex/mcp/

### 6B — Explicit publishing authorization

Default remains `openid profile`. Implement separate explicit publishing mode (illustrative `npm run auth:login -- --publishing`) adding `w_member_social`, no email/unrelated scopes. Track requested vs confirmed granted scopes, never assert permission without evidence. Preserve read-only session compatibility, secure migration and existing session on failure. No automatic escalation, startup authorization, MCP login/logout, real authorization or real token access by agent. User will manually consent after review.

### 6C — Text validation and immutable preview

Text-only individual member posts, no arbitrary author, organization/media/article/poll/scheduling/bulk/engagement/edit/delete. Preserve exact Unicode content, whitespace, URLs, hashtags and visibility; support English/Persian/other languages, emoji and combining characters; verify provider counting and length constraints. No automatic rewriting/translation/generation in service. Proposed `linkedin_preview_post` strict schema (text, supported visibility); immutable record with unique ID, exact text, authenticated author, complete provider operation, creation/expiry, hash and pending approval. Preview must never publish; accurately annotate local state changes. Business logic independent of MCP.

### 6D — Independent human approval (mandatory gate)

Agent must not approve its own write. No `approved: true`, agent-controlled confirmation string, MCP approval tool, bypass environment variable, reusable token or noninteractive CLI approval. A terminal prompt, same-user file ACL/DPAPI, or content hash alone is not an independent boundary against unrestricted same-user shell/filesystem access. Evaluate a trusted user-controlled interface, OS-mediated confirmation or separate approval authority with genuine isolation; document threat model and what is actually protected. Display exact text, account and visibility; bind single-use expiring approval to canonical full operation (author, text, visibility, all relevant provider fields), reject changes/reuse/expiry. No approval secrets in MCP output or Git. If independent boundary cannot be established, stop and present alternatives; only a clearly labeled disabled prototype is acceptable pending user review. Do not weaken this requirement for convenience.

### 6E — Publishing service and durable state

Minimal suitable durable storage outside repo, evaluate atomic files vs embedded DB based on concurrency/recovery needs. States may include pending_approval, approved, rejected, expired, publishing, published, failed, outcome_unknown. Explicit transitions, atomic claim/consume, concurrent duplicate prevention, crash recovery, retention/cleanup, no credentials in records. Proposed `linkedin_publish_post` accepts preview ID only, never replacement text/author/visibility/approval flags. Before any write verify disabled-by-default feature gate, valid authorization and scope evidence, immutable approved operation, expiry/hash/author match, concurrency lock, unused approval; durably transition to in-progress. Fixed HTTPS destination, redirect rejection, deadlines, size limits, sanitized errors. No generic authenticated POST. No automatic retries after ambiguous network/5xx/timeout/cancellation; remote write may have succeeded. Persist uncertain outcome, block unsafe repeat and require manual reconciliation. Investigate provider idempotency; do not claim exactly-once absent guarantee. Receipt includes operation/preview ID, provider post ID and timestamp where available, safe status; do not invent URLs or claim public visibility from API acceptance alone.

### 6F — Development MCP integration and feature gate

Use existing SDK/Zod, strict schemas and structured results, accurate local/external side effects and open-world annotations, preserve read-only tools. `LINKEDIN_ENABLE_PUBLISHING=false` by default; dedicated non-secret configuration if needed, no unnecessary `.env` loading. Consider hiding write tool when disabled. Feature gate and host approvals are additional safeguards, not independent human approval. Development-only tools; never expand global allowlist or replace trusted production build in this phase.

### 6G — Automated verification

Synthetic credentials, mocked HTTP, isolated state, test-only approval dependencies without production bypasses. Cover read-only session compatibility, explicit scope handling and failed authorization preservation; content boundaries/Unicode/exact text; immutable previews, full-operation hash, approval rejection/expiry/reuse/tampering, concurrency and recovery; correct endpoint/headers/body/author, receipts, disabled/missing scope/approval, 400/401/403/429/5xx/network/timeout/cancellation, unknown outcomes and no unsafe retry; MCP discovery/schema/annotations/structured results, no external writes from preview, unauthorized publish rejection, mocked success, existing tools and protocol lifecycle/redaction. Run existing and new tests, strict TS/lint/format/build/whitespace/dependency checks as relevant, isolated from production. Report actual results.

### 6H–6J — Later checkpoints, not authorized now

After review: user manually verifies developer portal and approval architecture, explicitly consents to additional OAuth scope, tests local preview/reject/expiry and mocked publication. First real post requires separate explicit approval of exact text, account, visibility and execution; no automatic test post or assumed private/draft visibility. Then separately review production release and global allowlist changes. Phase 7 hardening and Phase 8 remote/ChatGPT integration remain deferred.

## Scope and stopping conditions

Authorized next work: Phase 5 final review/commit/merge, Phase 6 branch, official research, artifact isolation, implementation and mocked tests through 6G subject to eligibility and independent approval gates. No real token decryption/access by agent, real LinkedIn requests, actual OAuth escalation, enabling live publishing, external writes, global config changes, remote Git operations, remote hosting or Phase 7. Do not commit/merge Phase 6 before review. Stop on unresolved eligibility, author identity, approval isolation, or production protection blockers rather than weakening controls.

At checkpoint report: Git results and branch/status; official references and eligibility/version/author evidence; auth changes; architecture and dependency decisions; approval threat model and limitations; production isolation; state transitions/duplicate and unknown-outcome handling; schemas/feature gate; files; actual tests/security results; exact manual next steps; unresolved blockers and practical learning lessons. Distinguish verified facts from assumptions. Keep the user in control of live operations.

## Suggested first Codex message

Read this handoff and the repository's AGENTS.md and living documentation. Inspect Git status/history and reconcile the actual checkpoint. Phase 5 manual verification is approved. Continue from the Phase 5 final checkpoint and Phase 6 plan above, starting with the pending Phase 5 commit and merge. Preserve the global read-only production integration, honor all scope and approval gates, and report any discrepancy or blocker before proceeding. Continue acting as my implementation partner and backend/MCP engineering mentor in this Codex session.
