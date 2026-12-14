import type { Store } from "../auth/oauth.ts";
import { parseUserInfo, type UserInfo } from "./userinfo.ts";

const endpoint = "https://api.linkedin.com/v2/userinfo";
const messages = {
  missing: "No local authorization. Check auth:status.",
  expired: "Local authorization expired. Review authorization before retrying.",
  storage:
    "Cannot read the protected session. Check Windows storage permissions.",
  unauthorized:
    "LinkedIn rejected authorization (401). The token may be expired or revoked.",
  forbidden:
    "LinkedIn denied access (403). Check app products and granted permissions.",
  limited: "LinkedIn rate limit reached (429). Wait before retrying.",
  server: "LinkedIn service error. Try again later.",
  redirect: "LinkedIn redirect rejected.",
  http: "Unexpected LinkedIn HTTP status.",
  network: "LinkedIn connection failed. Check connectivity.",
  timeout: "LinkedIn request timed out.",
  cancelled: "LinkedIn request cancelled.",
  content: "Expected a JSON response from LinkedIn.",
  oversized: "LinkedIn response exceeded 64 KiB.",
  invalid: "Invalid LinkedIn UserInfo response.",
};

export class LinkedInError extends Error {
  readonly code: keyof typeof messages;
  readonly retryAfterSeconds: number | undefined;
  constructor(code: keyof typeof messages, delay?: number) {
    super(
      messages[code] +
        (delay === undefined ? "" : " Retry after " + delay + " seconds."),
    );
    this.code = code;
    this.retryAfterSeconds = delay;
  }
}

export class InvalidProfile extends LinkedInError {
  readonly issue: string;
  constructor(issue: string) {
    super("invalid");
    this.issue = issue;
  }
}

function retryDelay(header: string | null) {
  if (!header) return;
  if (/^\d+$/.test(header)) {
    const n = Number(header);
    return Number.isSafeInteger(n) ? n : undefined;
  }
  const timestamp = Date.parse(header);
  if (
    Number.isFinite(timestamp) &&
    new Date(timestamp).toUTCString() === header
  )
    return Math.max(0, Math.ceil((timestamp - Date.now()) / 1000));
}

function httpError(response: Response) {
  const { status } = response;
  if (
    response.redirected ||
    (status >= 300 && status < 400) ||
    (response.url && response.url !== endpoint)
  )
    return new LinkedInError("redirect");
  if (status === 200) return;
  if (status === 401) return new LinkedInError("unauthorized");
  if (status === 403) return new LinkedInError("forbidden");
  if (status === 429 || status === 503)
    return new LinkedInError(
      status === 429 ? "limited" : "server",
      retryDelay(response.headers.get("retry-after")),
    );
  return new LinkedInError(status >= 500 ? "server" : "http");
}

async function readProfile(response: Response, token: string) {
  const failure = httpError(response);
  if (failure) {
    await response.body?.cancel();
    throw failure;
  }
  if (
    response.headers
      .get("content-type")
      ?.split(";")[0]
      ?.trim()
      .toLowerCase() !== "application/json"
  ) {
    await response.body?.cancel();
    throw new LinkedInError("content");
  }
  if (!response.body) throw new InvalidProfile("Missing response body.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.byteLength;
    if (size > 65536) throw new LinkedInError("oversized");
    chunks.push(chunk);
  }
  if (!size) throw new InvalidProfile("Empty response body.");
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(
      Buffer.concat(chunks),
    );
  } catch {
    throw new InvalidProfile("Invalid UTF-8.");
  }
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new InvalidProfile("Malformed JSON.");
  }
  const parsed = parseUserInfo(value, token);
  if ("issue" in parsed) throw new InvalidProfile(parsed.issue);
  return parsed;
}

export class LinkedInClient {
  private readonly store: Pick<Store, "read">;
  private readonly request: typeof fetch;
  constructor(store: Pick<Store, "read">, request: typeof fetch = fetch) {
    this.store = store;
    this.request = request;
  }

  async getMyProfile(signal?: AbortSignal): Promise<UserInfo> {
    return (await this.fetchProfile(signal)).profile;
  }

  async checkProfileSchema(signal?: AbortSignal) {
    return (await this.fetchProfile(signal)).localeShape;
  }

  private async fetchProfile(signal?: AbortSignal) {
    if (signal?.aborted) throw new LinkedInError("cancelled");
    let token;
    try {
      token = await this.store.read();
    } catch {
      throw new LinkedInError("storage");
    }
    if (!token) throw new LinkedInError("missing");
    if (token.expiresAt <= Date.now()) throw new LinkedInError("expired");
    const timeout = AbortSignal.timeout(15000);
    const active = signal ? AbortSignal.any([signal, timeout]) : timeout;
    try {
      active.throwIfAborted();
      const response = await this.request(endpoint, {
        method: "GET",
        redirect: "manual",
        signal: active,
        headers: {
          Accept: "application/json",
          Authorization: "Bearer " + token.accessToken,
        },
      });
      return await readProfile(response, token.accessToken);
    } catch (error) {
      if (signal?.aborted) throw new LinkedInError("cancelled");
      if (
        timeout.aborted ||
        (error instanceof Error && error.name === "TimeoutError")
      )
        throw new LinkedInError("timeout");
      if (error instanceof LinkedInError) throw error;
      throw new LinkedInError("network");
    }
  }
}
