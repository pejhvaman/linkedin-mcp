# Learning progress

## Phase 1

- Node executes erasable TypeScript directly in tests. It strips types without checking them. The compiler checks both source and tests, then a separate build emits only application JavaScript.
- Test the boundary before integrating. A URL parser may normalize a path containing `..`. Comparing the original string first catches a registration mismatch. Binding a future listener to loopback is a separate control.
- Authentication establishes identity. Authorization grants limited actions. A listed app permission alone proves neither consent nor endpoint access.
- Review exercise: compare the callback tests with the build output. Check that bad input never appears in errors and tests are absent from dist. Ask for the actual check results before approving Phase 2.

## Phase 2

- OAuth delegates access. OpenID Connect adds identity claims. We request basic identity scopes but make no claim about who signed in. That would require a verified identity source.
- A confidential client can restrict access to its app secret. A public client cannot safely ship one. PKCE ties a code to a verifier held by the initiator. Random state ties the browser response to our pending session and helps prevent login CSRF.
- The browser returns a short-lived code to a temporary loopback port. The backend trades it for a bearer token. Anyone holding that token could use its permissions. Protect it even in diagnostics.
- DPAPI protects disk contents. Running code under the same user can still decrypt them. Local expiry and deletion cannot prove remote validity or revocation.
- Injecting a fake fetch tests request and response handling without contacting LinkedIn. Real loopback sockets catch binding and shutdown problems. Isolated Windows tests exercise the actual OS encryption boundary. None proves the provider accepts our redirect.
- Atomic file replacement prevents partial reads. A separate lock across the whole login prevents an older exchange from undoing a concurrent logout.
