// Version rules shared by the release script and the Android build.
//
// package.json holds the version as 0.1.0. Release tags and file names use the short form, 0.1 for
// 0.1.0 and 0.2.1 for a fix. Android needs an integer that always goes up, so it is built from the
// parts: major * 10000 + minor * 100 + patch (0.1.0 -> 100, 0.2.1 -> 201, 1.0.0 -> 10000).

export function parseVersion(text) {
  const match = /^v?(\d+)\.(\d+)(?:\.(\d+))?$/.exec(String(text).trim());
  if (!match) throw new Error(`Not a version like 0.1 or 0.1.2: "${text}"`);
  const [, major, minor, patch] = match;
  const parsed = { major: Number(major), minor: Number(minor), patch: Number(patch ?? 0) };
  if (parsed.minor > 99 || parsed.patch > 99) throw new Error(`Minor and patch must be 99 or less: "${text}"`);
  return parsed;
}

// 0.1.0, the form package.json uses.
export const formatVersion = ({ major, minor, patch }) => `${major}.${minor}.${patch}`;

// 0.1 for 0.1.0, 0.2.1 for a fix. Used in tags and file names.
export const shortVersion = ({ major, minor, patch }) => (patch === 0 ? `${major}.${minor}` : `${major}.${minor}.${patch}`);

export const tagFor = (version) => `v${shortVersion(version)}`;

export const versionCode = ({ major, minor, patch }) => major * 10000 + minor * 100 + patch;

export function compareVersions(a, b) {
  return a.major - b.major || a.minor - b.minor || a.patch - b.patch;
}

// Whether a tag such as v0.1 names the same version as package.json's 0.1.0.
export function tagMatchesVersion(tag, packageVersion) {
  return compareVersions(parseVersion(tag), parseVersion(packageVersion)) === 0;
}
