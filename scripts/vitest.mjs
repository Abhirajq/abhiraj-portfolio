// Runs Vitest with the working directory's drive letter upper-cased.
// On Windows, a cwd spelled "c:\..." (as some editors launch shells) makes Vitest load two
// copies of its runner, and every suite fails with "Cannot read properties of undefined
// (reading 'config')". On other platforms this is a plain pass-through.
import { spawnSync } from "node:child_process";
import { join } from "node:path";

const cwd = process.cwd().replace(/^[a-z]:/, (drive) => drive.toUpperCase());
const bin = join(cwd, "node_modules", "vitest", "vitest.mjs");
const result = spawnSync(process.execPath, [bin, ...process.argv.slice(2)], { cwd, stdio: "inherit" });
process.exit(result.status ?? 1);
