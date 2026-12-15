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

## Phase 3

- A bearer token authorizes whoever presents it. Fix the destination in code and reject redirects. An unexpired local record can still receive a remote 401. A 403 usually points to permission or product access.
- TypeScript checks our assumptions during development. Validate external bytes and claims before trusting the result. A syntactically valid profile is still untrusted text for future tools.
- Fetch can resolve on HTTP errors. Map status codes to safe messages, bound stream size and cancel slow reads. A 429 is a reason to wait. Never apply a read retry policy blindly to a write.
- Inject the storage reader and HTTP function to test without credentials. A mocked response proves handling. Only an authorized live request proves current endpoint access.
- A successful HTTP status and JSON content type do not prove the bytes match the expected schema. Isolate byte decoding, JSON parsing and field validation. Reproducing a plausible failure with synthetic input establishes a test case. Confirmation of a live cause requires evidence from that response.

## Phase 4

- The host (eventually Codex) manages what an agent may use. Its MCP client discovers and calls tools. The server translates those requests into existing application operations. Keep HTTP and authentication rules in their owning modules.
- JSON-RPC pairs requests and responses with IDs. On stdio each line is a message. Extra stdout logs can break parsing. Diagnostics belong on stderr. Closing stdin tells the child to shut down.
- Modern clients can discover capabilities and declare the protocol version per request. Older clients initialize a session first. Discovery lists schemas, while invocation actually runs the operation.
- Schema validation enforces empty inputs. Annotations only describe expected effects. Unknown tools fail at the protocol boundary. A rate limit is a tool outcome that a client can understand and act on.
- The model should treat external text as data. A read can still disclose personal information. Check client access, confirmation policy and storage isolation before connecting real accounts.

## Phase 5

- A user-level registration follows the Codex host. Trusted project settings are closer overrides. Command-line overrides take precedence, subject to managed constraints.
- Codex starts a subprocess over pipes, potentially on first use. Absolute paths remove working-directory and shell startup assumptions. A direct Node launch avoids npm banners and an extra shell. Existing processes retain the code already loaded.
- Discovery is metadata. A read-only profile call still releases personal information to the client and model. Limiting the final answer does not filter the underlying result. Check both invocation approval and structured output in a fresh session.
- Removing one registration is a targeted rollback. It leaves local credentials, upstream consent and unrelated settings alone.
- The owner verified both Codex clients across workspaces. A global launch path ties future sessions to whatever is built there. Keeping development dependencies separate protects the approved build.

## Phase 6A

A worktree separates build files. A provider can still invalidate tokens across worktrees. Check product access, actual consent and endpoint authorization separately. A content hash detects changes only when a trusted party controls the approved reference. Whoever holds the bearer can bypass a local approval check.

Developer Support confirmed that the subject can identify the author within one app. Moving publishing to another app requires resolving the author again. Product entitlement and individual consent remain separate checks.

## Read-only stabilization

A permissive decoder can replace invalid bytes and leave syntactically valid JSON. Test malformed bytes inside an ignored string to distinguish decoding from parsing. A valid JSON response with a charset parameter should still work.
