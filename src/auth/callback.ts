import { createServer, type Server } from "node:http";
import { once } from "node:events";
import { timingSafeEqual } from "node:crypto";
import { getRedirectUri } from "../config/redirect.ts";
import { AuthError } from "./oauth.ts";

const path = new URL(getRedirectUri()).pathname;

export async function receiveCode(
  state: string,
  open: () => Promise<void>,
  signal: AbortSignal,
  port = 3000,
  timeout = 180000,
) {
  const servers: Server[] = [];
  let consumed = false;
  const result = Promise.withResolvers<string>();
  const cancelled = () => result.reject(new AuthError("Login cancelled."));
  let timer: NodeJS.Timeout | undefined;
  try {
    for (const host of ["127.0.0.1", "::1"]) {
      const server = createServer((req, res) => {
        res.setHeader("Cache-Control", "no-store");
        res.setHeader("Referrer-Policy", "no-referrer");
        res.setHeader("Connection", "close");
        const raw = req.url ?? "";
        const index = raw.indexOf("?");
        if (
          consumed ||
          req.method !== "GET" ||
          req.headersDistinct.host?.length !== 1 ||
          req.headers.host !== "localhost:" + port ||
          raw.includes("#") ||
          raw.slice(0, index < 0 ? undefined : index) !== path
        ) {
          res.writeHead(404).end();
          return;
        }
        const params = new URLSearchParams(
          index < 0 ? "" : raw.slice(index + 1),
        );
        const supplied = Buffer.from(params.get("state") ?? "");
        const expected = Buffer.from(state);
        if (
          params.getAll("state").length !== 1 ||
          supplied.length !== expected.length ||
          !timingSafeEqual(supplied, expected)
        ) {
          res.writeHead(400).end("Invalid authorization state.");
          return;
        }
        consumed = true;
        const code = params.get("code");
        const failure = params.has("error")
          ? "Authorization denied or interrupted."
          : !code ||
              params.getAll("code").length !== 1 ||
              !/^[!-~]+$/.test(code)
            ? "Invalid authorization code."
            : null;
        res
          .writeHead(failure ? 400 : 200, { "Content-Type": "text/plain" })
          .end("Return to your terminal.");
        if (failure || !code)
          result.reject(new AuthError(failure ?? "Missing code."));
        else result.resolve(code);
      });
      servers.push(server);
      server.listen({ host, port, exclusive: true, ipv6Only: host === "::1" });
      try {
        await once(server, "listening");
      } catch (error) {
        if (
          host === "::1" &&
          ["EAFNOSUPPORT", "EADDRNOTAVAIL"].includes(
            (error as NodeJS.ErrnoException).code ?? "",
          )
        )
          continue;
        throw new AuthError(
          "Cannot bind loopback callback. Check port availability.",
        );
      }
      server.on("error", () =>
        result.reject(new AuthError("Callback server failed.")),
      );
    }
    if (signal.aborted) throw new AuthError("Login cancelled.");
    signal.addEventListener("abort", cancelled, { once: true });
    timer = setTimeout(
      () =>
        result.reject(
          new AuthError("Authorization timed out. Run auth:login again."),
        ),
      timeout,
    );
    void Promise.resolve()
      .then(open)
      .catch(() => result.reject(new AuthError("Could not open browser.")));
    return await result.promise;
  } finally {
    consumed = true;
    clearTimeout(timer);
    signal.removeEventListener("abort", cancelled);
    await Promise.all(
      servers
        .filter((s) => s.listening)
        .map(
          (s) =>
            new Promise<void>((resolve) => {
              s.close(() => resolve());
              s.closeAllConnections();
            }),
        ),
    );
  }
}
