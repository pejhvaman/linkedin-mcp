# Project context

Phase 2 merged locally into main at d1606c8. Phase 3 merged locally at 04dc740 after owner verification. Phase 4 merged locally at 2d6afd4 following owner verification. Phase 5 approved on 2026-12-15. Goal: a reusable local integration for the consenting member, initially through Codex on Windows. Windows CLI login uses the confidential authorization code flow with a temporary loopback listener and user-scoped DPAPI. Local status and logout work offline. The owner reports completing browser consent with the configured localhost callback and seeing an unexpired local session. After a validation failure, the owner confirmed an object locale, successful normalization and a live UserInfo read with exit code 0. This verifies remote access at that time only. The local stdio server is implemented. Both SDK protocol generations were tested with isolated storage and mocked HTTP. The owner reports a successful live verifier run using 2026-07-28. Two tools were discovered, offline status reported local authorization with remote validity unverified, the profile call returned structured data with normalized locale, and the verifier exited 0. The owner confirmed global registration, tool restrictions, profile approval and structured retrieval from Codex CLI, VS Code and an unrelated workspace. These are owner-reported live results.

The owner reports Share on LinkedIn and Sign In with LinkedIn using OpenID Connect enabled. Available scopes are `openid`, `profile`, `email` and `w_member_social`. The login requested openid and profile. Current validity and access to other endpoints remain unverified. No credentials are needed for development checks.

## Work remaining in approval order

1. Preserve the verified CLI behavior and encrypted session.
2. Native PKCE and refresh eligibility remain unconfirmed.
3. Phase 4: preserve the verified read-only tool contracts.
4. Phase 5 is operational. Preserve the registered read-only build, dependencies and two-tool allowlist. Use a separate development worktree with its own dependencies for experimental changes.
5. Phase 6A research complete. Defer 6B onwards until the owner explicitly resumes publishing.
6. Phase 7 read-only v1.0.0 source checkpoint. OAuth now rejects unexpected media types and malformed UTF-8. Deployment and live verification of this revision require separate approval.
7. Phase 8: evaluate remote Streamable HTTP, ChatGPT eligibility and reuse separately.

| Tool and roadmap         | Permission and effect                                                                              |
| ------------------------ | -------------------------------------------------------------------------------------------------- |
| linkedin_get_auth_status | Local expiry and authorization metadata only                                                       |
| linkedin_get_my_profile  | Read own basic profile with openid and profile                                                     |
| linkedin_preview_post    | Local text preparation only                                                                        |
| linkedin_publish_post    | Disabled by default. Requires w_member_social, endpoint eligibility and independent human approval |

## Phase 6A eligibility resolved on 2026-12-16

Phase 5 merged at 58efc47. Keep the registered main checkout unchanged. Use linkedin-mcp-publishing on the current development branch for isolated builds. [Eligibility findings](ARCHITECTURE_DECISIONS.md#phase-6a-eligibility-review) reflect the owner's portal evidence and Developer Support reply. No publishing consent or live write has been tested.

The separate personal-first content application owns sourcing, drafting, carousel export and manual review. Its first version can operate without LinkedIn credentials or MCP. Revisit publishing only if manual posting becomes a real constraint.

Before 6B, resolve production session protection and independent human approval. Both checkouts currently target the same Windows session directory. Do not request new scopes. Confirm Unicode counting and escaping before finalizing preview validation.
