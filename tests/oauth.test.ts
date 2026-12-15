import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  authorization,
  config,
  exchange,
  status,
  type Store,
} from "../src/auth/oauth.ts";

const secret = randomUUID();
const settings = config({
  LINKEDIN_CLIENT_ID: "local",
  LINKEDIN_CLIENT_SECRET: secret,
});
const signal = new AbortController().signal;

test("configuration fails closed and authorization exposes only the intended parameters", () => {
  assert.throws(() => config({}));
  assert.throws(() =>
    config({
      LINKEDIN_CLIENT_ID: "x",
      LINKEDIN_CLIENT_SECRET: secret,
      LINKEDIN_REDIRECT_URI: "http://example.org",
    }),
  );
  const { url, state } = authorization(settings);
  assert.equal(
    url.origin + url.pathname,
    "https://www.linkedin.com/oauth/v2/authorization",
  );
  assert.match(state, /^[\w-]{43}$/);
  assert.notEqual(state, authorization(settings).state);
  assert.deepEqual(Object.fromEntries(url.searchParams), {
    client_id: "local",
    response_type: "code",
    redirect_uri: settings.redirect,
    state,
    scope: "openid profile",
  });
});

test("form exchange, no redirects, conservative expiry and local status", async () => {
  const code = randomUUID();
  const value = randomUUID();
  const before = Date.now();
  let valid = false;
  const token = await exchange(settings, code, signal, async (input, init) => {
    const form = init?.body;
    valid =
      input === "https://www.linkedin.com/oauth/v2/accessToken" &&
      init?.method === "POST" &&
      init.redirect === "error" &&
      form instanceof URLSearchParams &&
      form.get("code") === code &&
      form.get("client_secret") === secret &&
      form.get("grant_type") === "authorization_code" &&
      form.get("redirect_uri") === settings.redirect &&
      form.get("client_id") === "local";
    return Response.json({
      access_token: value,
      expires_in: 30,
      id_token: randomUUID(),
    });
  });
  assert.ok(valid);
  assert.ok(token.accessToken === value);
  assert.deepEqual(Object.keys(token), ["accessToken", "expiresAt"]);
  assert.ok(
    token.expiresAt >= before + 30000 && token.expiresAt <= Date.now() + 30000,
  );
  const store: Store = {
    read: async () => token,
    save: async () => {},
    remove: async () => {},
  };
  const message = await status(store, before);
  assert.ok(message.includes("Expires") && !message.includes(value));
  assert.match(await status(store, token.expiresAt), /Expired.*auth:login/);
});

test("exchange errors never echo request, provider or parsing details", async () => {
  for (const mock of [
    async () => {
      throw new Error(secret);
    },
    async () => new Response(secret, { status: 401 }),
    async () => new Response(secret),
    ...[
      null,
      {},
      { access_token: secret, expires_in: 30, error: "invalid_grant" },
      { access_token: secret, expires_in: 30, token_type: "other" },
      { access_token: secret, expires_in: 30, extra: "x".repeat(65536) },
      { access_token: "", expires_in: 1 },
      ...[0, -1, 1.5, "60", Number.MAX_SAFE_INTEGER].map((expires_in) => ({
        access_token: secret,
        expires_in,
      })),
    ].map((data) => async () => Response.json(data)),
  ]) {
    await assert.rejects(exchange(settings, randomUUID(), signal, mock), {
      message:
        "Token exchange failed. Check app settings and retry auth:login.",
    });
  }
});

test("exchange requires JSON and rejects malformed UTF-8 even in ignored fields", async () => {
  const body = JSON.stringify({
    access_token: randomUUID(),
    expires_in: 30,
    extra: "!",
  });
  const bytes = Buffer.from(body);
  bytes[bytes.indexOf("!")] = 0xff;
  const headers = { "Content-Type": "application/json; charset=utf-8" };
  for (const response of [
    new Response(body),
    new Response(bytes, { headers }),
  ]) {
    await assert.rejects(
      exchange(settings, randomUUID(), signal, async () => response),
      /Token exchange failed/,
    );
  }
  await exchange(
    settings,
    randomUUID(),
    signal,
    async () => new Response(body, { headers }),
  );
});
