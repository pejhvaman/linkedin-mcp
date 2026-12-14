import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer, request } from "node:http";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { receiveCode } from "../src/auth/callback.ts";

const state = randomUUID();
const path = "/auth/linkedin/callback";
const good = path + "?state=" + state + "&code=" + randomUUID();
async function bind(port = 0) {
  const server = createServer().listen(port, "127.0.0.1");
  await once(server, "listening");
  return server;
}
async function available() {
  const server = await bind();
  const address = server.address();
  assert.ok(address && typeof address === "object");
  server.close();
  return address.port;
}
function send(
  port: number,
  target: string,
  host = "127.0.0.1",
  authority = "localhost:" + port,
) {
  return new Promise<number | undefined>((resolve, reject) => {
    const req = request(
      { host, port, path: target, headers: { Host: authority }, agent: false },
      (res) => {
        res.resume();
        resolve(res.statusCode);
      },
    );
    req.on("error", reject);
    req.end();
  });
}
const signal = new AbortController().signal;

test("reject unrelated paths, host, missing, duplicate and wrong state, accept once and close", async () => {
  const port = await available();
  const replies: number[] = [];
  const code = await receiveCode(
    state,
    async () => {
      for (const target of [
        "/",
        "/a/.." + good,
        path + "?code=x",
        good + "&state=x",
        good + "#fragment",
        path + "?state=bad",
      ]) {
        replies.push((await send(port, target)) ?? 0);
      }
      replies.push((await send(port, good, "127.0.0.1", "example.org")) ?? 0);
      await send(port, good);
    },
    signal,
    port,
    5000,
  );
  assert.deepEqual(replies, [404, 404, 400, 400, 404, 400, 404]);
  assert.ok(good.endsWith(code));
  await assert.rejects(send(port, good), { code: "ECONNREFUSED" });
  (await bind(port)).close();
});

test("IPv6 loopback accepts the registered localhost Host", async (t) => {
  const port = await available();
  const probe = createServer().listen(port, "::1");
  try {
    await once(probe, "listening");
  } catch {
    t.skip("IPv6 unavailable");
    return;
  }
  probe.close();
  await receiveCode(
    state,
    async () => {
      await send(port, good, "::1");
    },
    signal,
    port,
    5000,
  );
  await assert.rejects(send(port, good, "::1"), { code: "ECONNREFUSED" });
});

test("denied, missing and duplicate code end the session with sanitized errors", async () => {
  for (const suffix of [
    "&error=access_denied&error_description=" + randomUUID(),
    "",
    "&code=x&code=y",
    "&code=%00",
  ]) {
    const port = await available();
    await assert.rejects(
      receiveCode(
        state,
        async () => {
          await send(port, path + "?state=" + state + suffix);
        },
        signal,
        port,
        5000,
      ),
      {
        message: suffix.startsWith("&error")
          ? "Authorization denied or interrupted."
          : "Invalid authorization code.",
      },
    );
    (await bind(port)).close();
  }
});

test("timeout, browser failure, cancellation and occupied port clean up", async () => {
  const port = await available();
  await assert.rejects(
    receiveCode(state, async () => {}, signal, port, 30),
    /timed out/,
  );
  await assert.rejects(
    receiveCode(
      state,
      async () => {
        throw new Error(randomUUID());
      },
      signal,
      port,
    ),
    { message: "Could not open browser." },
  );
  const controller = new AbortController();
  await assert.rejects(
    receiveCode(state, async () => controller.abort(), controller.signal, port),
    /cancelled/,
  );
  const busy = await bind(port);
  let opened = false;
  try {
    await assert.rejects(
      receiveCode(
        state,
        async () => {
          opened = true;
        },
        signal,
        port,
      ),
      /Cannot bind/,
    );
    assert.equal(opened, false);
  } finally {
    busy.close();
  }
});
