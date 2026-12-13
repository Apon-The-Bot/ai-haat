import { execFileSync } from "node:child_process";
import fs from "node:fs";

const trackedFiles = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
  .split("\0")
  .filter(Boolean);

const blockedNames = new Set([".npm-ws-runner.js", "npm-ws-runner.js"]);
const suspiciousFiles = trackedFiles.filter((file) => {
  const basename = file.split(/[\\/]/).pop();
  return blockedNames.has(basename) || file === "init";
});

const packageJson = JSON.parse(fs.readFileSync("package.json", "utf8"));
const scripts = packageJson.scripts ?? {};
const lifecycleScripts = ["preinstall", "install", "postinstall", "prepare"]
  .filter((name) => scripts[name]);
const loaderReferences = Object.entries(scripts)
  .filter(([, command]) => /(?:^|[\s;&|])(?:node|nodejs)\s+(?:init|\.npm-ws-runner\.js|npm-ws-runner\.js)(?:\s|$)/i.test(command))
  .map(([name, command]) => `${name}: ${command}`);

const failures = [];
if (suspiciousFiles.length) failures.push(`blocked files tracked: ${suspiciousFiles.join(", ")}`);
if (lifecycleScripts.length) failures.push(`unexpected npm lifecycle scripts: ${lifecycleScripts.join(", ")}`);
if (loaderReferences.length) failures.push(`hidden loader references: ${loaderReferences.join(" | ")}`);

if (failures.length) {
  console.error("Supply-chain check failed.");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(`Supply-chain check passed (${trackedFiles.length} tracked files, no blocked loaders or install hooks).`);
