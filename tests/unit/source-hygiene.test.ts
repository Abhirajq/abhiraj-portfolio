import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * "Trojan Source" guard: source files must not contain raw bidirectional-control or other
 * invisible format characters, which can make code read differently from how it runs.
 * Write such characters as \u escapes instead.
 */
const ROOT = join(process.cwd(), "src");
const EXTENSIONS = /\.(ts|tsx|css|mjs|js)$/;

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (EXTENSIONS.test(name)) out.push(path);
  }
  return out;
}

describe("source hygiene", () => {
  it("contains no raw invisible format or bidi-control characters", () => {
    const offenders: string[] = [];
    for (const file of walk(ROOT)) {
      const text = readFileSync(file, "utf8");
      for (const [i, line] of text.split("\n").entries()) {
        // \p{Cf} = format characters (bidi controls, zero-width, tags); C1 controls are \u0080-\u009F.
        const match = line.match(/[\p{Cf}\u0080-\u009F]/u);
        if (match) offenders.push(`${file}:${i + 1} U+${match[0].codePointAt(0)!.toString(16).toUpperCase()}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
