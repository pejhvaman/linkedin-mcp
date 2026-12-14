import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { join } from "node:path";
import { windowsStore } from "./auth/windows.ts";
import { createServer } from "./mcp/server.ts";

function start() {
  const base = process.env.LOCALAPPDATA;
  if (process.platform !== "win32" || !base || !/^[a-z]:[\\/]/i.test(base))
    throw new Error();
  const store = windowsStore(join(base, "linkedin-mcp"));
  return serveStdio(() => createServer(store), {
    onerror: () => console.error("MCP transport error."),
  });
}

let handle: ReturnType<typeof start> | undefined;
function stop() {
  const running = handle;
  handle = undefined;
  void running?.close().catch(() => {
    process.exitCode = 1;
  });
}
function fatal() {
  console.error("LinkedIn MCP server failed.");
  process.exitCode = 1;
  stop();
}
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
process.once("uncaughtException", fatal);
process.once("unhandledRejection", fatal);
try {
  handle = start();
} catch {
  fatal();
}
