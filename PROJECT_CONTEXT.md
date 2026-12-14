# Project context

Phase 1 foundation, pending review. Goal: a reusable local integration for the consenting member, initially through Codex on Windows. The repository currently validates one registered callback string. There is no listener, OAuth command, API request, MCP server or global registration.

The owner reports Share on LinkedIn and Sign In with LinkedIn using OpenID Connect enabled. Available scopes are `openid`, `profile`, `email` and `w_member_social`. Personal consent and endpoint access remain unverified. No credentials are needed for development checks.

## Work remaining in approval order

1. Phase 2: confirm flow and redirect requirements, protect storage and implement separate authorization, expiry, status and reauthorization with mocked exchange and loopback tests.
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
