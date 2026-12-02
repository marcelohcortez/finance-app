// Writes placeholder app icon and splash images into assets/, but only for files that do not exist
// yet, so real artwork is never overwritten. To use your own artwork, put files with these names in
// assets/ and run `pnpm android:assets`. Pass --force to regenerate the placeholders.
//   icon-only.png        1024x1024  full icon, for devices without adaptive icons
//   icon-foreground.png  1024x1024  transparent background, logo inside the centre 66%
//   icon-background.png  1024x1024  solid or textured background layer
//   splash.png           2732x2732  launch screen, logo in the centre
//   splash-dark.png      2732x2732  launch screen for dark mode
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const PINE = "#173b36";
const LIME = "#c7f36b";
const force = process.argv.includes("--force");
const out = path.resolve(import.meta.dirname, "..", "..", "assets");
mkdirSync(out, { recursive: true });

// A bold "M" drawn with strokes, so no font is needed. `size` is the canvas size, `scale` how much of
// the canvas the letter fills.
function mark(size, scale) {
  const unit = (size * scale) / 100;
  const left = (size - 100 * unit) / 2;
  const top = (size - 100 * unit) / 2;
  const x = (n) => left + n * unit;
  const y = (n) => top + n * unit;
  return `<path d="M ${x(18)} ${y(82)} L ${x(18)} ${y(18)} L ${x(50)} ${y(58)} L ${x(82)} ${y(18)} L ${x(82)} ${y(82)}"
    fill="none" stroke="${LIME}" stroke-width="${12 * unit}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

const svg = (size, body) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${body}</svg>`);

const files = {
  "icon-only.png": svg(1024, `<rect width="1024" height="1024" fill="${PINE}"/>${mark(1024, 0.6)}`),
  "icon-foreground.png": svg(1024, mark(1024, 0.4)),
  "icon-background.png": svg(1024, `<rect width="1024" height="1024" fill="${PINE}"/>`),
  "splash.png": svg(2732, `<rect width="2732" height="2732" fill="${PINE}"/>${mark(2732, 0.22)}`),
  "splash-dark.png": svg(2732, `<rect width="2732" height="2732" fill="${PINE}"/>${mark(2732, 0.22)}`),
};

for (const [name, buffer] of Object.entries(files)) {
  const target = path.join(out, name);
  if (existsSync(target) && !force) {
    console.log(`kept existing ${path.relative(process.cwd(), target)}`);
    continue;
  }
  await sharp(buffer).png().toFile(target);
  console.log(`wrote ${path.relative(process.cwd(), target)}`);
}
