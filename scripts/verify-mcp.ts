import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { fileURLToPath } from "node:url";
import { createInterface } from "node:readline/promises";

const client = new Client(
  { name: "linkedin-local-check", version: "1.0.0" },
  { versionNegotiation: { mode: "auto" } },
);
const terminal = createInterface({
  input: process.stdin,
  output: process.stdout,
});
try {
  const base = process.env.LOCALAPPDATA;
  if (!base || !process.stdin.isTTY) throw new Error();
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [fileURLToPath(new URL("../dist/index.js", import.meta.url))],
      env: { LOCALAPPDATA: base },
    }),
  );
  console.error("Connected:", client.getNegotiatedProtocolVersion());
  const { tools } = await client.listTools();
  for (const tool of tools) console.error(tool.name, tool.description);
  for (const [name, prompt] of [
    ["linkedin_get_auth_status", "Check local authorization offline?"],
    [
      "linkedin_get_my_profile",
      "Make one LIVE LinkedIn request and display private profile data?",
    ],
  ] as const) {
    if (
      (await terminal.question(prompt + " Type yes to proceed: ")).trim() !==
      "yes"
    )
      break;
    const result = await client.callTool({ name, arguments: {} });
    if (result.isError) {
      console.error(JSON.stringify(result.content));
      process.exitCode = 1;
      break;
    }
    process.stdout.write(
      JSON.stringify(result.structuredContent, null, 2) + "\n",
    );
    if (name === "linkedin_get_auth_status") {
      const info = result.structuredContent;
      if (
        !info ||
        typeof info !== "object" ||
        !("status" in info) ||
        info.status !== "authorized"
      ) {
        console.error("Profile check skipped. No current local authorization.");
        break;
      }
    }
  }
} catch {
  console.error(
    "MCP verification failed. Check the build and Windows session.",
  );
  process.exitCode = 1;
} finally {
  terminal.close();
  await client.close().catch(() => {
    console.error("MCP shutdown failed.");
    process.exitCode = 1;
  });
}
