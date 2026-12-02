/// <reference types="node" />

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import * as fs from "node:fs";
import * as path from "node:path";
import { runInNewContext } from "node:vm";

const script = fs.readFileSync(
  path.join(process.cwd(), "scripts/build-native-module.js"),
  "utf8",
);
const root = "/workspace";
const home = "/Users/build$team";
const version = "3.3$version";
const binDir = path.join(home, ".rbenv", "versions", version, "bin");
const originalPath = "/usr/bin:/bin";

let execSync: ReturnType<typeof jest.fn>;

function runBuild(podAvailable: boolean) {
  execSync = jest.fn((command: string, _options: unknown) => {
    if (command === "pod --version" && !podAvailable) throw new Error();
  });
  const fakeFs = {
    existsSync: (name: string) =>
      [
        path.join(root, "native"),
        path.join(root, "native", "ios"),
        path.join(root, "ios"),
        path.join(root, "ios", "Podfile"),
        path.join(home, ".rbenv", "versions"),
        path.join(binDir, "pod"),
      ].includes(name),
    readdirSync: (name: string) =>
      name === path.join(root, "ios") ? ["Brainly.xcworkspace"] : [version],
  };
  runInNewContext(script, {
    require: (name: string) => {
      if (name === "child_process") return { execSync };
      if (name === "fs") return fakeFs;
      if (name === "os") return { homedir: () => home };
      if (name === "path") return path;
      throw new Error(`Unexpected module: ${name}`);
    },
    process: {
      argv: ["node", "build-native-module.js", "ios"],
      cwd: () => root,
      env: { PATH: originalPath, KEEP_ME: "present" },
    },
    console: { log() {}, warn() {}, error() {} },
  });
}

beforeEach(() => {
  execSync = jest.fn();
});

describe("native iOS build CocoaPods selection", () => {
  it("passes the fallback path and Ruby version literally in the environment", () => {
    runBuild(false);

    expect(execSync).toHaveBeenCalledWith(
      "pod install",
      expect.objectContaining({
        cwd: path.join(root, "ios"),
        env: {
          PATH: `${binDir}${path.delimiter}${originalPath}`,
          RBENV_VERSION: version,
          KEEP_ME: "present",
        },
      }),
    );
  });

  it("uses the existing environment when CocoaPods is already available", () => {
    runBuild(true);

    expect(execSync).toHaveBeenCalledWith("pod install", {
      stdio: "inherit",
      cwd: path.join(root, "ios"),
    });
  });
});
