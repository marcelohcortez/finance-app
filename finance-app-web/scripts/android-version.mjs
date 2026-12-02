// Prints the version facts the Android build needs, from package.json.
//   node scripts/android-version.mjs                 print them as JSON
//   node scripts/android-version.mjs --github-output  also append them to $GITHUB_OUTPUT (for the workflow)
//   node scripts/android-version.mjs --check-tag v0.1 fail unless the tag names package.json's version
import { appendFileSync, readFileSync } from "node:fs";
import path from "node:path";
import { formatVersion, parseVersion, shortVersion, tagFor, tagMatchesVersion, versionCode } from "./lib/version.mjs";

const packageJson = JSON.parse(readFileSync(path.resolve(import.meta.dirname, "..", "package.json"), "utf-8"));
const version = parseVersion(packageJson.version);

const checkIndex = process.argv.indexOf("--check-tag");
if (checkIndex !== -1) {
  const tag = process.argv[checkIndex + 1];
  if (!tag || !tagMatchesVersion(tag, packageJson.version)) {
    console.error(`Tag "${tag}" does not match package.json version ${packageJson.version}. Run \`pnpm release <version>\` to bump and tag together.`);
    process.exit(1);
  }
}

const facts = {
  version: formatVersion(version),
  shortVersion: shortVersion(version),
  tag: tagFor(version),
  versionName: formatVersion(version),
  versionCode: versionCode(version),
};

console.log(JSON.stringify(facts, null, 2));

if (process.argv.includes("--github-output") && process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT, Object.entries(facts).map(([key, value]) => `${key}=${value}\n`).join(""));
}
