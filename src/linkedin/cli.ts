import { join } from "node:path";
import { windowsStore } from "../auth/windows.ts";
import { InvalidProfile, LinkedInClient, LinkedInError } from "./client.ts";

export async function schemaCommand(client: LinkedInClient) {
  try {
    const shape = await client.checkProfileSchema();
    return {
      exitCode: 0,
      output: "UserInfo schema valid. locale: " + shape + ".",
    };
  } catch (error) {
    // Exclude provider data, even retry delays and unexpected error messages.
    const issue =
      error instanceof InvalidProfile
        ? error.issue
        : error instanceof LinkedInError
          ? error.code
          : "unexpected failure";
    return { exitCode: 1, output: "UserInfo check failed. " + issue };
  }
}

export async function profileCommand(
  client: Pick<LinkedInClient, "getMyProfile">,
) {
  try {
    const profile = await client.getMyProfile();
    return { exitCode: 0, output: JSON.stringify(profile, null, 2) };
  } catch (error) {
    return {
      exitCode: 1,
      output:
        error instanceof LinkedInError
          ? error.message
          : "Profile retrieval failed.",
    };
  }
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const base = process.env.LOCALAPPDATA;
  if (args.length > 1 || (args.length === 1 && args[0] !== "--debug-schema")) {
    console.error("Usage: linkedin:profile [--debug-schema]");
    process.exitCode = 1;
  } else if (
    process.platform !== "win32" ||
    !base ||
    !/^[a-z]:[\\/]/i.test(base)
  ) {
    console.error("Windows local app storage required.");
    process.exitCode = 1;
  } else {
    const command = args.length ? schemaCommand : profileCommand;
    const result = await command(
      new LinkedInClient(windowsStore(join(base, "linkedin-mcp"))),
    );
    if (result.exitCode === 0) process.stdout.write(result.output + "\n");
    else console.error(result.output);
    process.exitCode = result.exitCode;
  }
}
