import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parseEnv } from "node:util";
import { getRedirectUri } from "../src/config/redirect.ts";

const callback = "http://localhost:3000/auth/linkedin/callback";

test("the default and example match the registered callback exactly", () => {
  const example = parseEnv(
    readFileSync(new URL("../.env.example", import.meta.url), "utf8"),
  );
  assert.equal(example.LINKEDIN_REDIRECT_URI, callback);
  assert.equal(getRedirectUri(), callback);
  assert.equal(getRedirectUri(callback), callback);
});

test("rejects altered callbacks without reflecting input", () => {
  for (const value of [
    "",
    " " + callback,
    callback + "/",
    callback + "?extra",
    callback + "#fragment",
    callback.replace("localhost", "localhost.example.org"),
    callback.replace("localhost", "localhost@example.org"),
    callback.replace("3000", "3001"),
    callback.replace("/auth", "/other/../auth"),
  ]) {
    assert.throws(() => getRedirectUri(value), {
      message:
        "LINKEDIN_REDIRECT_URI must match the registered local callback.",
    });
  }
});
