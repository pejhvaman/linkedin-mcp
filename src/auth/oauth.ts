import { randomBytes } from "node:crypto";
import { getRedirectUri } from "../config/redirect.ts";

export class AuthError extends Error {}
export interface Token {
  accessToken: string;
  expiresAt: number;
}
export interface Store {
  read(): Promise<Token | null>;
  save(token: Token): Promise<void>;
  remove(): Promise<void>;
}

export function config(env: Record<string, string | undefined>) {
  const {
    LINKEDIN_CLIENT_ID: clientId,
    LINKEDIN_CLIENT_SECRET: secret,
    LINKEDIN_REDIRECT_URI: uri,
  } = env;
  if (
    !clientId ||
    !secret ||
    !/^[a-zA-Z0-9_-]+$/.test(clientId) ||
    !/^[!-~]+$/.test(secret)
  )
    throw new AuthError(
      "Check LINKEDIN_CLIENT_ID and LINKEDIN_CLIENT_SECRET in .env.",
    );
  if (uri !== undefined && uri !== getRedirectUri())
    throw new AuthError("Check LINKEDIN_REDIRECT_URI in .env.");
  return { clientId, secret, redirect: getRedirectUri(uri) };
}
type Config = ReturnType<typeof config>;

export function authorization({ clientId, redirect }: Config) {
  const state = randomBytes(32).toString("base64url");
  const url = new URL("https://www.linkedin.com/oauth/v2/authorization");
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: redirect,
    state,
    scope: "openid profile",
  }).toString();
  return { state, url };
}

export function tokenRecord(input: unknown): Token {
  if (
    !input ||
    typeof input !== "object" ||
    !("accessToken" in input) ||
    typeof input.accessToken !== "string" ||
    !/^[!-~]+$/.test(input.accessToken) ||
    !("expiresAt" in input) ||
    typeof input.expiresAt !== "number" ||
    !Number.isSafeInteger(input.expiresAt) ||
    input.expiresAt <= 0 ||
    input.expiresAt > 8.64e15
  )
    throw new AuthError("Invalid token data. Run auth:login again.");
  return { accessToken: input.accessToken, expiresAt: input.expiresAt };
}

export async function exchange(
  settings: Config,
  code: string,
  signal: AbortSignal,
  request: typeof fetch = fetch,
) {
  const started = Date.now();
  try {
    const response = await request(
      "https://www.linkedin.com/oauth/v2/accessToken",
      {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code,
          client_id: settings.clientId,
          client_secret: settings.secret,
          redirect_uri: settings.redirect,
        }),
      },
    );
    if (
      response.status !== 200 ||
      !response.body ||
      response.headers
        .get("content-type")
        ?.split(";")[0]
        ?.trim()
        .toLowerCase() !== "application/json"
    ) {
      await response.body?.cancel();
      throw new Error();
    }
    // Bound decoded bytes even for compressed or chunked responses.
    const chunks: Uint8Array[] = [];
    let size = 0;
    for await (const chunk of response.body) {
      size += chunk.length;
      if (size > 65536) throw new Error();
      chunks.push(chunk);
    }
    const data: unknown = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)),
    );
    if (
      !data ||
      typeof data !== "object" ||
      "error" in data ||
      ("token_type" in data &&
        (typeof data.token_type !== "string" ||
          data.token_type.toLowerCase() !== "bearer")) ||
      !("access_token" in data) ||
      !("expires_in" in data) ||
      typeof data.expires_in !== "number" ||
      !Number.isSafeInteger(data.expires_in) ||
      data.expires_in <= 0
    )
      throw new Error();
    return tokenRecord({
      accessToken: data.access_token,
      expiresAt: started + data.expires_in * 1000,
    });
  } catch {
    throw new AuthError(
      signal.aborted
        ? "Login cancelled."
        : "Token exchange failed. Check app settings and retry auth:login.",
    );
  }
}

export async function inspectAuthorization(
  store: Pick<Store, "read">,
  now = Date.now(),
) {
  const token = await store.read();
  if (!token)
    return { status: "missing", remoteValidity: "unverified" } as const;
  return {
    status: token.expiresAt <= now ? "expired" : "authorized",
    expiresAt: new Date(token.expiresAt).toISOString(),
    remoteValidity: "unverified",
  } as const;
}

export async function status(store: Store, now = Date.now()) {
  const { status: state, expiresAt: expiry } = await inspectAuthorization(
    store,
    now,
  );
  if (state === "missing")
    return "No local authorization. Run npm run auth:login.";
  return state === "expired"
    ? "Expired at " + expiry + ". Run npm run auth:login."
    : "Stored locally. Expires at " + expiry + ". Remote validity unverified.";
}
