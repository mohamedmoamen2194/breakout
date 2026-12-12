import { mkdir, copyFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const source = path.join(root, "public", "Icon.svg");
const outDir = path.join(root, "public", "icons");

async function main() {
  await mkdir(outDir, { recursive: true });

  await sharp(source).resize(192, 192).png().toFile(path.join(outDir, "icon-192.png"));
  await sharp(source).resize(512, 512).png().toFile(path.join(outDir, "icon-512.png"));
  await sharp(source)
    .resize(180, 180)
    .png()
    .toFile(path.join(outDir, "apple-touch-icon.png"));

  const maskableSize = 512;
  const markSize = Math.round(maskableSize * 0.74);
  const offset = Math.round((maskableSize - markSize) / 2);
  const mark = await sharp(source)
    .resize(markSize, markSize)
    .png()
    .toBuffer();

  await sharp({
    create: {
      width: maskableSize,
      height: maskableSize,
      channels: 4,
      background: "#ED6431",
    },
  })
    .composite([{ input: mark, left: offset, top: offset }])
    .png()
    .toFile(path.join(outDir, "maskable-512.png"));

  await copyFile(source, path.join(root, "src", "app", "icon.svg"));

  console.log("Generated PWA icons in public/icons and src/app/icon.svg");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
