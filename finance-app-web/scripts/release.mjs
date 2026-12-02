// Bumps the version, commits, tags and pushes. Pushing the tag starts the Android release workflow,
// which builds the APK and attaches it to a GitHub Release.
//
//   pnpm release 0.2            release 0.2: package.json becomes 0.2.0 and the tag is v0.2
//   pnpm release 0.2.1          a fix release on top of 0.2
//   pnpm release 0.1            the first release, when package.json already says 0.1.0 and has no tag yet
//   add --dry-run to see what would happen without changing anything
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { compareVersions, formatVersion, parseVersion, tagFor } from "./lib/version.mjs";

const usage = "Usage: pnpm release <version> [--dry-run]   e.g. pnpm release 0.2";
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const target = args.find((arg) => !arg.startsWith("--"));

function fail(message) {
  console.error(message);
  process.exit(1);
}
if (!target) fail(usage);

const git = (...gitArgs) => execFileSync("git", gitArgs, { encoding: "utf-8", stdio: ["ignore", "pipe", "inherit"] }).trim();

const packagePath = path.resolve(import.meta.dirname, "..", "package.json");
const packageText = readFileSync(packagePath, "utf-8");
const current = parseVersion(JSON.parse(packageText).version);
let next;
try {
  next = parseVersion(target);
} catch (error) {
  fail(`${error.message}\n${usage}`);
}
const tag = tagFor(next);

if (compareVersions(next, current) < 0) fail(`${target} is older than the current version ${formatVersion(current)}.`);
const branch = git("rev-parse", "--abbrev-ref", "HEAD");
if (branch !== "master") fail(`Releases are made from master; you are on ${branch}.`);
const changes = git("status", "--porcelain", "--untracked-files=no");
if (changes) fail(`Commit or stash your changes first:\n${changes}`);
if (git("tag", "--list", tag)) fail(`The tag ${tag} already exists.`);
git("fetch", "origin", "master", "--tags");
if (git("ls-remote", "--tags", "origin", `refs/tags/${tag}`)) fail(`The tag ${tag} already exists on GitHub.`);
if (Number(git("rev-list", "--count", "HEAD..origin/master")) > 0) fail("master is behind origin/master. Pull first.");

const bumping = compareVersions(next, current) > 0;
console.log(`${dryRun ? "[dry run] " : ""}Releasing ${tag}${bumping ? `: package.json ${formatVersion(current)} -> ${formatVersion(next)}` : ` (package.json already at ${formatVersion(current)})`}`);
if (dryRun) {
  console.log(`Would ${bumping ? `commit "Release ${tag}", ` : ""}tag ${tag}, then push master and ${tag}.`);
  process.exit(0);
}

if (bumping) {
  writeFileSync(packagePath, packageText.replace(/("version"\s*:\s*")[^"]+(")/, `$1${formatVersion(next)}$2`));
  git("add", packagePath);
  git("commit", "-m", `Release ${tag}`);
}
git("tag", "-a", tag, "-m", `Morrow ${tag.slice(1)}`);
git("push", "origin", "master");
git("push", "origin", tag);
console.log(`Pushed ${tag}. The Android build starts on GitHub now; the APK appears under Releases when it finishes.`);
