import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const sourcePath = path.join(root, "public", "Logo.svg");

const BOUNDS = { x: 36.47, y: 1523.17, width: 4280.74, height: 1118.77 };

const tones = [
  { name: "breakout-wordmark.svg", fill: "#ED6431" },
  { name: "breakout-wordmark-inverse.svg", fill: "#FFF8F5" },
  { name: "breakout-wordmark-mono.svg", fill: "#211A16" },
];

async function main() {
  const source = await readFile(sourcePath, "utf8");
  const paths = [...source.matchAll(/<path[^>]*\sd="([^"]+)"[^>]*\/>/g)].map(
    (match) => match[1],
  );

  if (paths.length === 0) {
    throw new Error("No paths found in Logo.svg");
  }

  for (const tone of tones) {
    const body = paths
      .map(
        (d) =>
          `<path d="${d}" fill="${tone.fill}" fill-rule="evenodd" clip-rule="evenodd"/>`,
      )
      .join("");

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${BOUNDS.x} ${BOUNDS.y} ${BOUNDS.width} ${BOUNDS.height}" role="img" aria-label="BreakOut">${body}</svg>`;

    await writeFile(path.join(root, "public", tone.name), svg, "utf8");
    console.log(`Wrote public/${tone.name}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
