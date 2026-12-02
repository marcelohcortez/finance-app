# Morrow Android app (APK): plan, decisions and how it works

Written 2026-12-02. This is the single reference for how the phone app is built, what was decided,
what is done, and what still needs doing. The web version keeps working as before.

## 1. Goal

- Install Morrow on a phone as an Android app (an `.apk`), while the web version stays in use.
- Keep improving both from the same code.
- Download each version of the APK from GitHub, with numbered versions: 0.1, 0.2, 0.3 and so on.
- Keep the repository private for now.

## 2. Decisions agreed

| # | Decision | Notes |
|---|---|---|
| 1 | Repository stays **private** | Already private (`marcelohcortez/finance-app`). |
| 2 | Default branch is **`master`** | Switched on 2026-12-02. It used to be `feature/mcp-oauth-server`. |
| 3 | Use **Capacitor** | It wraps the built web app in a native Android shell. Chosen over a Trusted Web Activity because the APK then contains the UI of its own version, so "APK 0.2" means "UI 0.2". |
| 4 | App id **`se.marcelohcortez.morrow`**, name **Morrow** | Confirmed 2026-12-02. It is only the app's identifier on the phone, written like a reversed web address by convention. It is not a real address and no domain is needed. **It cannot change after the first release** without becoming a different app. |
| 5 | The current version is **0.1.0** | `package.json` is the single place the version is set. |
| 6 | **Fingerprint sign-in is added, password stays** | Phone app only, opt-in. See section 6. |
| 7 | **Placeholder** icon and splash | The real artwork comes later. See section 9. |
| 8 | Bank linking is **web-only for now** | After the bank step the redirect returns to the website, not the app. See section 8. |
| 9 | The release is built by **GitHub Actions** on a version tag | This machine has Java 17 and no Android SDK, and Capacitor 8 needs Java 21, so the APK is built in CI. |
| 10 | The **signing key lives in the repo root**, git-ignored | `morrow-release.keystore` and `morrow-release-key.txt` (password and details). Created 2026-12-02. **You are backing it up later.** See section 7. |
| 11 | The example site in the docs is corrected | `MCP_SETUP.md`, `NEXT_STEPS.md` and a comment in `api/_lib/oauth.ts` now name the real deployment, `https://finance-app-web-alpha.vercel.app`. |

## 3. How it is built

- **Web app:** unchanged. Vercel keeps deploying `master` continuously.
- **Phone app:** the same code, built with `VITE_API_BASE_URL` set. Capacitor copies the built files into
  `finance-app-web/android`, and Gradle produces a signed APK.
- **Capacitor version:** pinned to the 8.x line. The two fingerprint plugins support Capacitor 8, and Capacitor 9
  needs Node 24 or newer.
- **API address:** inside the app, a relative `/api/...` would point at the app itself. All 15 client calls now
  go through `apiUrl()` (`client/src/lib/native.ts`). On the web it returns the relative path as before. In the
  app it prefixes `https://finance-app-web-alpha.vercel.app`.
- **CORS:** the API routes the client calls (`admin/users`, `connections/[action]`, `oauth/connections`,
  `oauth/connections/[clientId]`) are wrapped in `withCors` (`api/_lib/cors.ts`). It allows only the app's
  origins (`https://localhost`, `http://localhost`, `capacitor://localhost`), answers preflight requests, and never
  allows credentials. Extra origins can be added with the `CORS_ALLOWED_ORIGINS` environment variable on Vercel.
- **Routing:** the app uses hash routes (`#/bills`), because it serves local files with no server to answer a
  path like `/bills`. The web keeps normal paths.
- **Phone screen:** the viewport covers the notch area and `env(safe-area-inset-*)` padding keeps content
  clear of the status bar and gesture bar. These values are zero on desktop.
- **Android settings:** `USE_BIOMETRIC` permission added, and Android backups are turned off, since a restored
  backup would bring back a saved login that no longer opens.

## 4. Versioning

- `package.json` holds the version as `0.1.0`. It is shown in Settings, under About, as "Morrow version 0.1.0 ·
  Android app" or "Web".
- **Tags and file names use the short form:** `v0.1`, `v0.2`, and `v0.2.1` for a fix. The APK is
  `morrow-0.1.apk`.
- **Android version code** must always go up, so it is `major × 10000 + minor × 100 + patch`:

  | Version | Code |
  |---|---|
  | 0.1 | 100 |
  | 0.2 | 200 |
  | 0.2.1 | 201 |
  | 0.10 | 1000 |
  | 1.0 | 10000 |

  Minor and patch must stay at 99 or less.
- The rules live in `scripts/lib/version.mjs` and are tested. The release script and the workflow both use them.
- The workflow refuses to build a tag that does not match `package.json`.

## 5. Releasing a version

From `finance-app-web`, on `master`, with everything committed:

```
pnpm release 0.2          # a new version: package.json becomes 0.2.0, tag v0.2
pnpm release 0.2.1        # a fix release
pnpm release 0.1          # the first release, because package.json is already 0.1.0
pnpm release 0.2 --dry-run   # shows what would happen without changing anything
```

The script checks that you are on `master`, that nothing is uncommitted, that you are not behind GitHub, that
the tag is new, and that the version does not go backwards. It then commits (if the version changed), tags,
and pushes `master` and the tag.

The tag starts the **Android release** workflow (`.github/workflows/android-release.yml`):

1. Checks the tag against `package.json`.
2. Installs dependencies, then runs the type check and all tests. A failure stops the release.
3. Builds the web app with the API address, copies it into the Android project, and builds the APK.
4. Signs it, checks the signature, and attaches `morrow-<version>.apk` to a **GitHub Release** with generated notes.

**Test build without releasing:** Actions tab, "Android release", Run workflow. It builds and signs an APK and
keeps it as a downloadable artifact for 30 days. It does not create a Release.

## 6. Fingerprint sign-in

- It works with the fingerprints **already registered on the phone**. The app never sees or stores a
  fingerprint. The phone's own prompt (Android BiometricPrompt) does the check.
- **Opt-in:** on the phone, the sign-in screen shows "Use fingerprint to sign in next time". Tick it and sign in
  with your password once. After that, a "Sign in with fingerprint" button appears.
- **The password still works** everywhere, on the phone and the web. The web never shows any fingerprint option.
- **What is stored:** the email and password, in the phone's secure storage (the Android Keystore). They are
  only read back after the fingerprint check passes.
- **Why the password is stored:** Supabase signs in with email and password, and a saved login is the only way to
  sign in again after signing out. The fingerprint check is a gate in the app, not a key tied to the
  fingerprint hardware. Someone who had already broken into a rooted phone could get past it. This is normal for
  this kind of feature, but it is a trade-off you should know about.
- **If the password changes:** the saved login stops working. The app says so, clears it, and offers the
  tick-box again. It only clears the saved login when the server says the credentials are invalid, so a bad
  connection does not erase it.
- **Turning it off:** Settings, Fingerprint sign-in, Turn off. To turn it on again, sign out and tick the box when
  signing in.
- Code: `client/src/lib/biometricLogin.ts` (tested), `client/src/pages/Login.tsx`, and the Fingerprint section in
  `client/src/components/SettingsView.tsx`. Plugins: `@aparajita/capacitor-biometric-auth` and
  `@aparajita/capacitor-secure-storage`.

## 7. Signing key and secrets (done 2026-12-02)

An APK must be signed to install. The key was created and the secrets were set.

- **Key files, in the repo root:** `morrow-release.keystore` (the key) and `morrow-release-key.txt` (alias, password,
  certificate fingerprint). Both are listed in `.gitignore`, so Git ignores them. Nothing here is committed.
- **Back them up, somewhere that is not this repo.** If the key or its password is lost, new versions can no
  longer update over old ones, and the app has to be uninstalled and reinstalled. Use the same key forever.
- **Why it is in the repo folder anyway:** that was your choice. The risk is that a cloud-sync folder, a zipped
  project, or a forced `git add -f` could carry it along, so keep the ignore rules and avoid zipping the folder
  as it is.
- **Created with:**
  `keytool -genkeypair -storetype PKCS12 -keystore morrow-release.keystore -alias morrow -keyalg RSA -keysize 2048 -validity 10000`
  (valid for 10,000 days, about 27 years).

**Repository secrets, all set** (names only; the values are not written anywhere in the repo):

| Secret | What |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | The keystore file, base64 encoded |
| `ANDROID_KEYSTORE_PASSWORD` | The keystore password |
| `ANDROID_KEY_ALIAS` | `morrow` |
| `ANDROID_KEY_PASSWORD` | The key password (the same as the keystore password for a PKCS12 keystore) |
| `VITE_SUPABASE_URL` | Same value as in `finance-app-web/.env` |
| `VITE_SUPABASE_ANON_KEY` | Same value as in `finance-app-web/.env` |

To re-create a secret after changing a value: `gh secret set NAME`.

## 8. Known limits in 0.1

- **Connecting a new bank** must be done in the web version. In the app, Settings shows a note instead. Banks
  already connected sync in the app as usual. Supporting it in the app needs a deep link so the bank can return
  to the app (planned for 0.3 or later).
- **The MCP and OAuth consent pages** are for the web (they are for claude.ai). They are not part of the app flow.
- **No automatic updates.** A sideloaded APK does not update itself. Download the new APK and install it over
  the old one. It works because the signing key is the same and the version code is higher. An in-app "new
  version available" notice is possible later, but a private repository needs a token to check, so it is
  parked.
- **Older APKs call today's API.** If the API changes in a way an old app cannot handle, the old app breaks. Keep
  API changes backward compatible, or add a minimum-supported-version check later.
- **Icon and splash are placeholders** (section 9).

## 9. Icon and splash

- Placeholders (a lime "M" on the Morrow green) are in `finance-app-web/assets/`, and the Android sizes are
  generated from them.
- **To use real artwork**, put files with these names in `finance-app-web/assets/`, then run `pnpm android:assets`:

  | File | Size | Notes |
  |---|---|---|
  | `icon-only.png` | 1024 × 1024 | Full icon |
  | `icon-foreground.png` | 1024 × 1024 | Transparent background, logo inside the centre 66% |
  | `icon-background.png` | 1024 × 1024 | Solid or textured background layer |
  | `splash.png` | 2732 × 2732 | Launch screen, logo in the centre |
  | `splash-dark.png` | 2732 × 2732 | Dark-mode launch screen |

- The placeholder script only writes files that do not exist, so it never overwrites your artwork.
  `--force` regenerates the placeholders.

## 10. Installing on the phone

Because the repository is private, downloading a Release needs a GitHub login.

1. On the phone, open GitHub in the browser (signed in) or use the GitHub app, go to the repository's
   **Releases**, and download `morrow-<version>.apk`.
2. Open the file. Android asks to allow **installing unknown apps** for that browser or app. Allow it.
3. Install. To update later, install a newer APK over it.

Private repository limits: GitHub Actions has about 2,000 free minutes a month on the free plan. A build takes
around 5 to 10 minutes.

## 11. What has and has not been checked

**Checked:**
- The type check is clean, and all 182 tests pass (including tests for the API address, CORS, version rules
  and the fingerprint helper). The same checks run again in CI before every build.
- **The APK builds in GitHub Actions.** The test build (Actions run 46852720337, 2026-12-02) took 3 minutes 10
  seconds and produced `morrow-0.1.apk`, 6.1 MB.
- **It is signed with the Morrow key.** `apksigner` reports the certificate `CN=Morrow, O=Marcelo Cortez, C=SE`
  with SHA-256 `CF:1B:59:29:...:7D:9E`, the same as the key in `morrow-release-key.txt`.
- **Inside the APK:** the web app, the live API address, version 0.1.0, the app id `se.marcelohcortez.morrow`, the
  `INTERNET` and `USE_BIOMETRIC` permissions, and the launcher icons.
- The release script's safety checks and `--dry-run` behave as intended.

**Not checked yet, because it needs a phone:**
- The fingerprint prompt, hash routing, safe-area spacing, the back button, and API calls from the app.
- `pnpm release 0.1` itself, meaning the tag-triggered run that creates the GitHub Release. Only the manual test
  build has run, and it does not create a Release.

**Fixed along the way:** the first test build failed because `versionCode (expr).toInteger()` in
`android/app/build.gradle` was read as a call to `versionCode(...)` followed by `.toInteger()` on its empty result.
It now uses plain variables.

## 12. Steps to the first release

1. ~~Confirm the app id.~~ Done: `se.marcelohcortez.morrow`.
2. ~~Create the signing key and the six secrets.~~ Done (section 7). **Back up the key files.**
3. ~~Commit and push.~~ Done: commits `21012bd` and `13be356` on `master`. The web version was redeployed and behaves as before.
4. ~~Run the test build.~~ Done (section 11).
5. **Install the test APK on a phone and try it.** Download `morrow-0.1-apk` from the run's Artifacts at
   https://github.com/marcelohcortez/finance-app/actions/runs/46852720337 (signed in to GitHub; it is a zip
   with the APK inside). Try: sign in with the password, turn on and use the fingerprint, move between tabs, the
   back button, the Transactions page, and a sync.
6. Fix what the phone shows, then `pnpm release 0.1`, which tags `v0.1` and publishes the Release.

## 13. Things noticed along the way

- **Fixed:** `MCP_SETUP.md` and `NEXT_STEPS.md` used `https://morrow-finance.vercel.app` as the example site. That is a different
  site, not your app. They now say `https://finance-app-web-alpha.vercel.app`, which is your deployment.
- **Dependency note:** the two fingerprint plugins also pull in Capacitor's iOS package. It is unused, but it
  is installed.

## 14. Where things are

| What | Where |
|---|---|
| Android project | `finance-app-web/android/` |
| Capacitor config | `finance-app-web/capacitor.config.ts` |
| Release workflow | `.github/workflows/android-release.yml` |
| Version rules, release script | `finance-app-web/scripts/lib/version.mjs`, `scripts/release.mjs`, `scripts/android-version.mjs` |
| API address and native check | `finance-app-web/client/src/lib/native.ts` |
| CORS | `finance-app-web/api/_lib/cors.ts` |
| Fingerprint | `finance-app-web/client/src/lib/biometricLogin.ts` |
| Icon and splash sources | `finance-app-web/assets/` |
