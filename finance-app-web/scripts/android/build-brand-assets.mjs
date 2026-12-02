// Builds every icon and splash image from the brand files in the repo's imgs/ folder.
//
//   node scripts/android/build-brand-assets.mjs --web      favicon files for the website (client/public)
//   node scripts/android/build-brand-assets.mjs --icons    assets/icon-*.png, the input of capacitor-assets
//   node scripts/android/build-brand-assets.mjs --splash   Android launch screens and the Android 12 splash icon
//
// `pnpm android:assets` runs --icons, then capacitor-assets (which writes the launcher icons), then --splash.
// To change the look, replace the files in imgs/ and run `pnpm android:assets` (and `node ... --web`).
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const root = path.resolve(import.meta.dirname, "..", "..");
const imgs = path.resolve(root, "..", "imgs");
const markSvg = path.join(imgs, "logos", "morrow-botanical-column-mark-dark-bg.svg");
const faviconDir = path.join(imgs, "favicons");
const splashDir = path.join(imgs, "splash");
const res = path.join(root, "android", "app", "src", "main", "res");

const BRAND_GREEN = { r: 17, g: 49, b: 39, alpha: 1 }; // #113127, the icon and splash background
// The mark's drawing spans x 20-100, y 11-99.5 of its 120-unit box. Its centre and the farthest
// corner from it (59.6 units) decide how large it can be inside a circular launcher mask.
const MARK_CENTRE = { x: 60, y: 55.25 };
const MARK_RADIUS_UNITS = 59.6;

function need(file) {
  if (!existsSync(file)) {
    console.error(`Missing brand file: ${file}`);
    process.exit(1);
  }
  return file;
}

// The mark on a square canvas, `pxPerUnit` pixels per drawing unit, centred, transparent background.
async function markPng(size, pxPerUnit) {
  const view = size / pxPerUnit;
  const viewBox = `${MARK_CENTRE.x - view / 2} ${MARK_CENTRE.y - view / 2} ${view} ${view}`;
  const svg = readFileSync(need(markSvg), "utf-8").replace(/<svg[^>]*>/, (tag) =>
    tag.replace(/viewBox="[^"]*"/, `viewBox="${viewBox}"`).replace(/width="[^"]*"/, `width="${size}"`).replace(/height="[^"]*"/, `height="${size}"`),
  );
  return sharp(Buffer.from(svg), { density: 300 }).resize(size, size).png().toBuffer();
}

const solid = (width, height, background = BRAND_GREEN) => sharp({ create: { width, height, channels: 4, background } });

async function buildWeb() {
  const out = path.join(root, "client", "public");
  mkdirSync(out, { recursive: true });
  copyFileSync(need(path.join(faviconDir, "morrow-botanical-column-favicon-500x500.svg")), path.join(out, "favicon.svg"));
  const rounded = need(path.join(faviconDir, "morrow-botanical-column-favicon-rounded-500x500.png"));
  const square = need(path.join(faviconDir, "morrow-botanical-column-favicon-square-500x500.png"));
  await sharp(rounded).resize(32, 32).png().toFile(path.join(out, "favicon-32.png"));
  await sharp(rounded).resize(192, 192).png().toFile(path.join(out, "icon-192.png"));
  await sharp(rounded).resize(512, 512).png().toFile(path.join(out, "icon-512.png"));
  // iPhones round the corners themselves, so this one is the full square.
  await sharp(square).resize(180, 180).png().toFile(path.join(out, "apple-touch-icon.png"));
  console.log("Wrote the website favicons to client/public");
}

async function buildIcons() {
  const out = path.join(root, "assets");
  mkdirSync(out, { recursive: true });
  // Adaptive icon: Android shows only the middle 66% of the foreground, in a circle on some phones.
  const foreground = await markPng(1024, (1024 * 0.333) / MARK_RADIUS_UNITS);
  await sharp(foreground).toFile(path.join(out, "icon-foreground.png"));
  await solid(1024, 1024).png().toFile(path.join(out, "icon-background.png"));
  // Older phones get a plain square icon, so the mark can be larger.
  await solid(1024, 1024).composite([{ input: await markPng(1024, 7.4) }]).png().toFile(path.join(out, "icon-only.png"));
  // capacitor-assets wants a splash source too; the real splash images are written by --splash afterwards.
  const stub = await solid(2732, 2732).composite([{ input: await markPng(1024, 7.4), gravity: "center" }]).png().toBuffer();
  writeFileSync(path.join(out, "splash.png"), stub);
  writeFileSync(path.join(out, "splash-dark.png"), stub);
  console.log("Wrote assets/icon-foreground.png, icon-background.png, icon-only.png (and splash stubs)");
}

async function buildSplash() {
  const portrait = need(path.join(splashDir, "morrow-botanical-column-splash-android-1080x2400.png"));
  const icon12 = need(path.join(splashDir, "morrow-botanical-column-android12-splash-icon-1080x1080.png"));
  // Every splash.png the Android project has (portrait, landscape, light and dark): the supplied image is
  // fitted inside each one and the rest is filled with the same green, so it never stretches or crops.
  let count = 0;
  for (const dir of readdirSync(res).filter((name) => name.startsWith("drawable"))) {
    const target = path.join(res, dir, "splash.png");
    if (!existsSync(target)) continue;
    const { width, height } = await sharp(target).metadata();
    const fitted = await sharp(portrait).resize(width, height, { fit: "contain", background: BRAND_GREEN }).flatten({ background: BRAND_GREEN }).png().toBuffer();
    writeFileSync(target, fitted);
    count++;
  }
  // Android 12 and newer draw the icon on a coloured background themselves (see styles.xml).
  await sharp(icon12).png().toFile(path.join(res, "drawable", "splash_icon.png"));
  console.log(`Wrote ${count} launch screens and the Android 12 splash icon`);
}

const flags = new Set(process.argv.slice(2));
if (!flags.size) {
  console.error("Usage: build-brand-assets.mjs --web | --icons | --splash");
  process.exit(1);
}
if (flags.has("--web")) await buildWeb();
if (flags.has("--icons")) await buildIcons();
if (flags.has("--splash")) await buildSplash();
