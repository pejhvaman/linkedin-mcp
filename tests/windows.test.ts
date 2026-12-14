import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { windowsStore, withSessionLock } from "../src/auth/windows.ts";
import { status } from "../src/auth/oauth.ts";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

test(
  "isolated Windows DPAPI replacement, corruption, failure and local logout",
  { skip: process.platform !== "win32" },
  async (t) => {
    const dir = await mkdtemp(join(tmpdir(), "linkedin-test-"));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const file = join(dir, "session.dpapi");
    const store = windowsStore(dir);
    assert.match(await status(store), /No local/);
    for (let i = 0; i < 2; i++) {
      const token = {
        accessToken: randomUUID(),
        expiresAt: Date.now() + 50000,
      };
      await store.save(token);
      assert.ok(!(await readFile(file)).includes(token.accessToken));
      assert.ok((await store.read())?.accessToken === token.accessToken);
      const acl = spawnSync(
        "powershell.exe",
        [
          "-NoProfile",
          "-NonInteractive",
          "-Command",
          "$acl=Get-Acl -LiteralPath 'session.dpapi'; $rules=$acl.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier]); " +
            "if (!$acl.AreAccessRulesProtected -or $rules.Count -ne 1 -or $rules[0].IdentityReference -ne [Security.Principal.WindowsIdentity]::GetCurrent().User) { exit 1 }",
        ],
        { cwd: dir, windowsHide: true },
      );
      assert.equal(acl.status, 0);
    }
    await assert.rejects(
      windowsStore(file).save({ accessToken: randomUUID(), expiresAt: 1 }),
      /Protected storage/,
    );
    await writeFile(file, randomUUID());
    await assert.rejects(store.read(), /Protected storage/);
    await store.remove();
    await store.remove();
    assert.equal(await store.read(), null);
  },
);

test("overlapping session changes fail closed and release on failure", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "linkedin-lock-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  let entered = false;
  await assert.rejects(
    withSessionLock(dir, async () => {
      await assert.rejects(
        withSessionLock(dir, async () => {
          entered = true;
        }),
        /Session busy/,
      );
      throw new Error("cancelled");
    }),
    /cancelled/,
  );
  assert.equal(entered, false);
  await withSessionLock(dir, async () => {
    entered = true;
  });
  assert.equal(entered, true);
});

test(
  "isolated CLI status and logout keep stdout empty and never need .env",
  { skip: process.platform !== "win32" },
  async (t) => {
    const dir = await mkdtemp(join(tmpdir(), "linkedin-cli-"));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const file = fileURLToPath(new URL("../src/auth/cli.ts", import.meta.url));
    const run = (command: string) => {
      const child = spawnSync(process.execPath, [file, command], {
        cwd: dir,
        encoding: "utf8",
        timeout: 20000,
        env: {
          LOCALAPPDATA: dir,
          SystemRoot: process.env.SystemRoot,
          USERPROFILE: process.env.USERPROFILE,
        },
      });
      assert.ok(child.stdout === "");
      assert.equal(child.status, 0);
      return child.stderr;
    };
    const store = windowsStore(join(dir, "linkedin-mcp"));
    const value = randomUUID();
    await store.save({ accessToken: value, expiresAt: Date.now() - 1 });
    const expired = run("status");
    assert.ok(!expired.includes(value) && expired.includes("Expired"));
    assert.match(run("logout"), /Local token removed/);
    assert.equal(await store.read(), null);
    assert.match(run("status"), /No local/);
  },
);

test(
  "profile CLI uses the isolated encrypted session without modifying it",
  { skip: process.platform !== "win32" },
  async (t) => {
    const dir = await mkdtemp(join(tmpdir(), "linkedin-profile-"));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const file = fileURLToPath(
      new URL("../src/linkedin/cli.ts", import.meta.url),
    );
    const sessionDir = join(dir, "linkedin-mcp");
    const session = join(sessionDir, "session.dpapi");
    const run = (...args: string[]) =>
      spawnSync(
        process.execPath,
        [
          "--import",
          "data:text/javascript," +
            encodeURIComponent(
              'globalThis.fetch=async()=>Response.json({sub:"synthetic"})',
            ),
          file,
          ...args,
        ],
        {
          cwd: dir,
          encoding: "utf8",
          timeout: 20000,
          env: {
            LOCALAPPDATA: dir,
            SystemRoot: process.env.SystemRoot,
            USERPROFILE: process.env.USERPROFILE,
          },
        },
      );
    const missing = run();
    assert.equal(missing.status, 1);
    assert.ok(
      missing.stdout === "" &&
        missing.stderr.includes("No local authorization"),
    );
    await windowsStore(sessionDir).save({
      accessToken: randomUUID(),
      expiresAt: Date.now() + 60000,
    });
    const before = await readFile(session);
    const result = run();
    assert.equal(result.status, 0);
    assert.ok(
      result.stderr === "" &&
        result.stdout.trim() === JSON.stringify({ sub: "synthetic" }, null, 2),
    );
    const debug = run("--debug-schema");
    assert.equal(debug.status, 0);
    assert.ok(
      debug.stdout.trim() === "UserInfo schema valid. locale: absent." &&
        debug.stderr === "",
    );
    const typo = run("--debug-schemas");
    assert.equal(typo.status, 1);
    assert.equal(typo.stdout, "");
    assert.ok(before.equals(await readFile(session)));
  },
);
