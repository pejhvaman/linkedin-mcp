import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseEnv } from "node:util";
import { receiveCode } from "./callback.ts";
import { AuthError, authorization, config, exchange, status } from "./oauth.ts";
import { openBrowser, windowsStore, withSessionLock } from "./windows.ts";
import type { Store } from "./oauth.ts";

async function main() {
  const base = process.env.LOCALAPPDATA;
  if (process.platform !== "win32" || !base || !/^[a-z]:[\\/]/i.test(base))
    throw new AuthError("Windows local app storage required.");
  const directory = join(base, "linkedin-mcp");
  const store = windowsStore(directory);
  switch (process.argv[2]) {
    case "status":
      return status(store);
    case "logout":
      await withSessionLock(directory, () => store.remove());
      return "Local token removed. LinkedIn permissions have not been revoked.";
    case "login":
      return withSessionLock(directory, () => login(store));
    default:
      throw new AuthError("Use auth:login, auth:status or auth:logout.");
  }
}

async function login(store: Store) {
  const env = await readFile(".env", "utf8")
    .then(parseEnv)
    .catch(() => {
      throw new AuthError("Configure .env locally before login.");
    });
  const settings = config(env);
  const { state, url } = authorization(settings);
  const controller = new AbortController();
  const cancel = () => controller.abort();
  process.once("SIGINT", cancel);
  process.once("SIGTERM", cancel);
  try {
    console.error(
      "Complete consent in your browser within three minutes. Ctrl+C cancels.",
    );
    const code = await receiveCode(
      state,
      () => openBrowser(url),
      controller.signal,
    );
    const token = await exchange(settings, code, controller.signal);
    if (controller.signal.aborted) throw new AuthError("Login cancelled.");
    await store.save(token);
    return "Authorization saved locally. Run npm run auth:status.";
  } finally {
    process.off("SIGINT", cancel);
    process.off("SIGTERM", cancel);
  }
}

try {
  console.error(await main());
} catch (error) {
  console.error(
    error instanceof AuthError ? error.message : "Authentication failed.",
  );
  process.exitCode = 1;
}
