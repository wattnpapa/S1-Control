import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/**
 * Windows und macOS unterscheiden Groß- und Kleinschreibung in Dateinamen
 * nicht. `MonitorListen.tsx` neben `monitorListen.ts` baut unter Linux und
 * scheitert dort am Typecheck, weil `./monitorListen.js` beide meint.
 * Verglichen wird deshalb ohne Endung.
 */
const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function gleichlautende(dateien: readonly string[]): readonly string[] {
  const gesehen = new Map<string, string>();
  const paare: string[] = [];
  for (const datei of dateien) {
    const modul = datei.replace(/\.(?:[cm]?[jt]s|[jt]sx)$/, "");
    const schluessel = modul.toLowerCase();
    const frueher = gesehen.get(schluessel);
    if (frueher !== undefined && frueher !== modul) paare.push(`${frueher} <-> ${modul}`);
    gesehen.set(schluessel, modul);
  }
  return paare;
}

describe("Dateinamen", () => {
  it("keine zwei Module unterscheiden sich nur in der Groß- und Kleinschreibung", () => {
    const dateien = execFileSync("git", ["ls-files", "apps", "packages", "bau"], { cwd: WURZEL, encoding: "utf8", maxBuffer: 1 << 26 }).split("\n").filter((d) => d !== "");
    expect(dateien.length).toBeGreaterThan(100);
    expect(gleichlautende(dateien)).toEqual([]);
  });

  it("erkennt ein solches Paar auch bei verschiedener Endung", () => {
    expect(gleichlautende(["a/MonitorListen.tsx", "a/monitorListen.ts", "a/Andere.ts"])).toEqual(["a/MonitorListen <-> a/monitorListen"]);
  });
});
