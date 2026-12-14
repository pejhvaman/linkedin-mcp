import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { LinkedInClient, LinkedInError } from "../src/linkedin/client.ts";
import { profileCommand, schemaCommand } from "../src/linkedin/cli.ts";

const accessToken = randomUUID();
const store = {
  read: async () => ({ accessToken, expiresAt: Date.now() + 60000 }),
};
const client = (request: typeof fetch) => new LinkedInClient(store, request);

test("UserInfo GET sends only the intended headers and returns whitelisted claims as JSON", async () => {
  const claims = {
    sub: "member",
    name: "Example Member",
    given_name: "Example",
    family_name: "Member",
    locale: "en-US",
    picture: "https://example.org/avatar",
    email: "member@example.org",
    email_verified: false,
  };
  let correct = false;
  const instance = client(async (input, init) => {
    const headers = new Headers(init?.headers);
    correct =
      input === "https://api.linkedin.com/v2/userinfo" &&
      init?.method === "GET" &&
      init.redirect === "manual" &&
      init.signal instanceof AbortSignal &&
      headers.get("authorization") === "Bearer " + accessToken &&
      headers.get("accept") === "application/json" &&
      [...headers].length === 2;
    return Response.json(
      { ...claims, unknown: accessToken },
      { headers: { "Content-Type": "application/json; charset=utf-8" } },
    );
  });
  const result = await profileCommand(instance);
  assert.ok(correct);
  assert.equal(result.exitCode, 0);
  assert.ok(!result.output.includes(accessToken));
  assert.deepEqual(JSON.parse(result.output), claims);
  assert.deepEqual(
    await client(async () => Response.json({ sub: "member" })).getMyProfile(),
    { sub: "member" },
  );
});

test("missing, expired and unreadable credentials stop before fetch", async () => {
  let calls = 0;
  for (const [code, read] of [
    ["missing", async () => null],
    ["expired", async () => ({ accessToken, expiresAt: Date.now() })],
    [
      "storage",
      async () => {
        throw new Error(accessToken);
      },
    ],
  ] as const) {
    const instance = new LinkedInClient({ read }, async () => {
      calls++;
      throw new Error();
    });
    await assert.rejects(instance.getMyProfile(), { code });
    const result = await profileCommand(instance);
    assert.equal(result.exitCode, 1);
    assert.ok(!result.output.includes(accessToken));
  }
  assert.equal(calls, 0);
});

test("errors ignore provider bodies, do not retry or follow redirects, parse only safe retry values", async () => {
  for (const [status, code] of [
    [302, "redirect"],
    [307, "redirect"],
    [401, "unauthorized"],
    [403, "forbidden"],
    [429, "limited"],
    [500, "server"],
    [503, "server"],
    [400, "http"],
  ] as const) {
    let calls = 0;
    const instance = client(async (input, init) => {
      calls++;
      assert.equal(input, "https://api.linkedin.com/v2/userinfo");
      assert.equal(init?.redirect, "manual");
      return new Response(accessToken, {
        status,
        headers: {
          Location: "https://example.org/" + accessToken,
          "Retry-After": "120",
        },
      });
    });
    await assert.rejects(
      instance.getMyProfile(),
      (error) =>
        error instanceof LinkedInError &&
        error.code === code &&
        !error.message.includes(accessToken) &&
        error.retryAfterSeconds ===
          ([429, 503].includes(status) ? 120 : undefined),
    );
    assert.equal(calls, 1);
  }
  const limited = (value: string) =>
    client(
      async () =>
        new Response(null, { status: 429, headers: { "Retry-After": value } }),
    ).getMyProfile();
  await assert.rejects(
    limited(accessToken),
    (error) =>
      error instanceof LinkedInError &&
      error.retryAfterSeconds === undefined &&
      !error.message.includes(accessToken),
  );
  await assert.rejects(
    limited(new Date(Date.now() + 60000).toUTCString()),
    (error) =>
      error instanceof LinkedInError &&
      !!error.retryAfterSeconds &&
      error.retryAfterSeconds <= 60,
  );
});

test("invalid schemas, unsafe URLs and reflected credentials never reach CLI", async () => {
  for (const data of [
    null,
    {},
    [],
    { sub: 1 },
    { sub: " " },
    { sub: "x", name: accessToken },
    { sub: "x", picture: "javascript:void(0)" },
    { sub: "x", email_verified: "yes" },
    { sub: "x", locale: {} },
    { sub: "x", email: 42 },
    { sub: "x", error: "failure" },
    { sub: "x", name: "a\u001b[0m" },
  ]) {
    const instance = client(async () => Response.json(data));
    await assert.rejects(instance.getMyProfile(), { code: "invalid" });
    assert.deepEqual(await profileCommand(instance), {
      exitCode: 1,
      output: "Invalid LinkedIn UserInfo response.",
    });
  }
});

test("reject non-JSON, malformed UTF-8/JSON and oversized streamed data", async () => {
  const headers = { "Content-Type": "application/json" };
  await assert.rejects(client(async () => new Response("{}")).getMyProfile(), {
    code: "content",
  });
  for (const data of [accessToken, new Uint8Array([255])]) {
    await assert.rejects(
      client(async () => new Response(data, { headers })).getMyProfile(),
      { code: "invalid" },
    );
  }
  let cancelled = false;
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(65536));
      controller.enqueue(new Uint8Array(1));
    },
    cancel() {
      cancelled = true;
    },
  });
  await assert.rejects(
    client(async () => new Response(body, { headers })).getMyProfile(),
    { code: "oversized" },
  );
  assert.ok(cancelled);
});

test("network, timeout and cancellation errors are distinct and sanitized", async () => {
  for (const [name, code] of [
    ["TypeError", "network"],
    ["TimeoutError", "timeout"],
  ]) {
    const instance = client(async () => {
      throw new DOMException(accessToken, name);
    });
    await assert.rejects(instance.getMyProfile(), { code });
    assert.ok(!(await profileCommand(instance)).output.includes(accessToken));
  }
  const controller = new AbortController();
  const instance = client(async (_, options) => {
    controller.abort(accessToken);
    options?.signal?.throwIfAborted();
    throw new Error();
  });
  await assert.rejects(instance.getMyProfile(controller.signal), {
    code: "cancelled",
  });
  const result = await profileCommand({
    getMyProfile: async () => {
      throw new Error(accessToken);
    },
  });
  assert.deepEqual(result, {
    exitCode: 1,
    output: "Profile retrieval failed.",
  });
});

test("the 15 second deadline also aborts a pending response stream", async (t) => {
  const deadline = new AbortController();
  let duration = 0;
  t.mock.method(AbortSignal, "timeout", (ms: number) => {
    duration = ms;
    return deadline.signal;
  });
  const instance = client(async (_, options) => {
    const body = new ReadableStream({
      start(controller) {
        options?.signal?.addEventListener(
          "abort",
          () => controller.error(new Error(accessToken)),
          { once: true },
        );
        setImmediate(() => deadline.abort());
      },
    });
    return new Response(body, {
      headers: { "Content-Type": "application/json" },
    });
  });
  await assert.rejects(instance.getMyProfile(), { code: "timeout" });
  assert.equal(duration, 15000);
});

test("structured locale normalizes while text stays unchanged and diagnostics suppress values", async () => {
  for (const [locale, expected, shape] of [
    [{ country: "US", language: "en", extra: accessToken }, "en-US", "object"],
    [{ language: "fr" }, "fr", "object"],
    ["zh-Hant-TW", "zh-Hant-TW", "string"],
  ] as const) {
    const data = {
      sub: "private-id",
      name: "Private Name",
      picture: "https://example.org/private",
      email: "private@example.org",
      locale,
      [accessToken]: accessToken,
    };
    const instance = client(async () => Response.json(data));
    const profile = await instance.getMyProfile();
    assert.equal(profile.locale, expected);
    assert.ok(!JSON.stringify(profile).includes(accessToken));
    assert.deepEqual(await schemaCommand(instance), {
      exitCode: 0,
      output: "UserInfo schema valid. locale: " + shape + ".",
    });
  }
});

test("schema failures identify the first fixed field and rule without dynamic names or data", async () => {
  for (const [data, issue] of [
    [{ [accessToken]: accessToken }, "sub expected string, received missing."],
    [{ sub: null }, "sub expected string, received null."],
    [
      { sub: "x".repeat(256) },
      "sub requires nonblank safe ASCII text up to 255 characters.",
    ],
    [
      { sub: "id", picture: "http://example.org/private" },
      "picture requires an HTTPS URL without embedded credentials.",
    ],
    [{ sub: "id", email: null }, "email expected string, received null."],
    [{ sub: "id", name: accessToken }, "name failed safe text validation."],
    [
      { sub: "id", email_verified: "private" },
      "email_verified expected boolean, received string.",
    ],
    [
      { sub: "id", locale: null },
      "locale expected string or object, received null.",
    ],
    [
      { sub: "id", locale: [] },
      "locale expected string or object, received array.",
    ],
    [
      { sub: "id", locale: { country: "US" } },
      "locale.language expected string, received missing.",
    ],
    [
      { sub: "id", locale: { language: accessToken } },
      "locale.language requires two lowercase letters.",
    ],
    [
      { sub: "id", locale: { language: "fr", country: null } },
      "locale.country expected string, received null.",
    ],
    [
      { sub: "id", locale: { language: "fr", country: "fr" } },
      "locale.country requires two uppercase letters.",
    ],
  ] as const) {
    const result = await schemaCommand(client(async () => Response.json(data)));
    assert.deepEqual(result, {
      exitCode: 1,
      output: "UserInfo check failed. " + issue,
    });
  }
});

test("diagnostics separate decoding, JSON, body and transport failures without leaking data", async () => {
  const headers = { "content-type": "application/json" };
  for (const [body, issue] of [
    [null, "Missing response body."],
    ["", "Empty response body."],
    [new Uint8Array([255]), "Invalid UTF-8."],
    [accessToken, "Malformed JSON."],
    ["x".repeat(65537), "oversized"],
  ] as const) {
    const result = await schemaCommand(
      client(async () => new Response(body, { headers })),
    );
    assert.deepEqual(result, {
      exitCode: 1,
      output: "UserInfo check failed. " + issue,
    });
  }
  const result = await schemaCommand(
    client(
      async () =>
        new Response(accessToken, {
          status: 429,
          headers: { "retry-after": "12345" },
        }),
    ),
  );
  assert.deepEqual(result, {
    exitCode: 1,
    output: "UserInfo check failed. limited",
  });
});
