import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, open, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { AuthError, tokenRecord, type Store } from "./oauth.ts";

// Only constant scripts enter the command line. Send dynamic data via stdin.
function powershell(script: string, input: string) {
  const root = process.env.SystemRoot;
  if (process.platform !== "win32" || !root)
    throw new AuthError("Windows PowerShell is required.");
  return new Promise<string>((resolve, reject) => {
    const fail = () => reject(new AuthError("Windows operation failed."));
    const child = execFile(
      join(root, "System32/WindowsPowerShell/v1.0/powershell.exe"),
      [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        "$ErrorActionPreference='Stop'; " + script,
      ],
      {
        windowsHide: true,
        cwd: join(root, "System32"),
        timeout: 10000,
        env: {
          SystemRoot: root,
          USERPROFILE: process.env.USERPROFILE,
          LOCALAPPDATA: process.env.LOCALAPPDATA,
        },
      },
      (error, out) => (error ? fail() : resolve(out.trim())),
    );
    child.stdin?.on("error", fail);
    child.stdin?.end(input);
  });
}

export async function openBrowser(url: URL) {
  if (
    url.origin !== "https://www.linkedin.com" ||
    url.username ||
    url.password ||
    url.hash ||
    url.pathname !== "/oauth/v2/authorization"
  )
    throw new AuthError("Unexpected authorization destination.");
  await powershell(
    "Start-Process -FilePath ([Console]::In.ReadToEnd())",
    url.href,
  );
}

async function protect(operation: "Protect" | "Unprotect", bytes: Buffer) {
  const output = await powershell(
    "Add-Type -AssemblyName System.Security; $data=[Convert]::FromBase64String([Console]::In.ReadToEnd()); " +
      "$result=[Security.Cryptography.ProtectedData]::" +
      operation +
      "($data,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser); [Console]::Write([Convert]::ToBase64String($result))",
    bytes.toString("base64"),
  );
  if (!output) throw new Error();
  return Buffer.from(output, "base64");
}

// Hold across consent and exchange too, so logout cannot race a pending save.
export async function withSessionLock<T>(
  directory: string,
  run: () => Promise<T>,
) {
  const lock = join(directory, "session.dpapi.lock");
  await mkdir(directory, { recursive: true });
  const handle = await open(lock, "wx").catch(
    (error: NodeJS.ErrnoException) => {
      if (error.code === "EEXIST")
        throw new AuthError(
          "Session busy. Wait for login or logout to finish. See README for interrupted sessions.",
        );
      throw new AuthError("Cannot lock local session.");
    },
  );
  try {
    return await run();
  } finally {
    await handle.close();
    await rm(lock);
  }
}

async function restrictFile(file: string) {
  // Pass Unicode paths as data, independent of the console code page.
  await powershell(
    "$path=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String([Console]::In.ReadToEnd())); " +
      "$user=[Security.Principal.WindowsIdentity]::GetCurrent().User; " +
      "$acl=[Security.AccessControl.FileSecurity]::new(); $acl.SetAccessRuleProtection($true,$false); " +
      "$acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new($user,'FullControl','Allow')); " +
      "[IO.File]::SetAccessControl($path,$acl)",
    Buffer.from(file).toString("base64"),
  );
}

export function windowsStore(directory: string): Store {
  const file = join(directory, "session.dpapi");
  const failure = () =>
    new AuthError(
      "Protected storage unavailable or damaged. Check Windows permissions and DPAPI.",
    );
  return {
    async read() {
      try {
        const encrypted = await readFile(file);
        return tokenRecord(
          JSON.parse((await protect("Unprotect", encrypted)).toString()),
        );
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
        throw failure();
      }
    },
    async save(token) {
      const temp = file + "." + randomUUID();
      try {
        const encrypted = await protect(
          "Protect",
          Buffer.from(JSON.stringify(tokenRecord(token))),
        );
        await mkdir(directory, { recursive: true });
        await writeFile(temp, encrypted, { flag: "wx" });
        await restrictFile(temp);
        await rename(temp, file);
      } catch {
        await rm(temp, { force: true }).catch(() => undefined);
        throw failure();
      }
    },
    async remove() {
      try {
        await rm(file, { force: true });
      } catch {
        throw failure();
      }
    },
  };
}
