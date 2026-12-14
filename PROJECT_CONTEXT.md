# Project context

Phase 2 implemented locally, reviewed offline, awaiting manual live consent by the owner. Goal: a reusable local integration for the consenting member, initially through Codex on Windows. Windows CLI login uses the confidential authorization code flow with a temporary loopback listener and user-scoped DPAPI. Local status and logout work offline. No real authorization, profile lookup, MCP server or global registration.

The owner reports Share on LinkedIn and Sign In with LinkedIn using OpenID Connect enabled. Available scopes are `openid`, `profile`, `email` and `w_member_social`. Personal consent and endpoint access remain unverified. No credentials are needed for development checks.

## Work remaining in approval order

1. Phase 2 manual check: confirm actual app acceptance of HTTP localhost and test browser consent only after approval. Keep the existing callback until verified. No native PKCE enablement or refresh eligibility established.
2. Phase 3: typed native fetch client and authorized GET /v2/userinfo. Validate responses, bound timeouts, normalize errors and rate limits, retry only safe transient reads.
3. Phase 4: local stdio server with strict input and output schemas, annotations, shutdown and protocol tests.
4. Phase 5: register in Codex only after approval and verify CLI and VS Code.
5. Phase 6: establish publishing eligibility, preview, approval and mocked text publishing. No live writes without separate authorization.
6. Phase 7: audit security, dependencies, storage, tests and docs.
7. Phase 8: evaluate remote Streamable HTTP, ChatGPT eligibility and reuse separately.

| Planned tool             | Permission and effect                                                                              |
| ------------------------ | -------------------------------------------------------------------------------------------------- |
| linkedin_get_auth_status | Local expiry and authorization metadata only                                                       |
| linkedin_get_my_profile  | Read own basic profile with openid and profile                                                     |
| linkedin_preview_post    | Local text preparation only                                                                        |
| linkedin_publish_post    | Disabled by default. Requires w_member_social, endpoint eligibility and independent human approval |
