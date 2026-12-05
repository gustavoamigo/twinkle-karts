// Packs the game into dist/ for hosting (GitHub Pages & friends).
// The game itself runs straight from the source files — this just bundles
// everything (including the vendored three.js) into one small file.
//
//     npm ci && npm run build
//
import { build } from "esbuild";
import { mkdir, copyFile, readFile, writeFile, rm } from "node:fs/promises";

await rm("dist", { recursive: true, force: true });
await mkdir("dist", { recursive: true });

const result = await build({
  entryPoints: ["src/main.js"],
  bundle: true,
  minify: true,
  format: "esm",
  target: ["es2020", "safari14"],
  outfile: "dist/twinkle-karts.js",
  legalComments: "none",
});

if (result.errors.length) {
  console.error(result.errors);
  process.exit(1);
}

let html = await readFile("index.html", "utf8");
html = html.replace("./src/main.js", "./twinkle-karts.js");
await writeFile("dist/index.html", html);

await copyFile("style.css", "dist/style.css");
await copyFile("manifest.webmanifest", "dist/manifest.webmanifest");
await mkdir("dist/icons", { recursive: true });
await copyFile("icons/icon.svg", "dist/icons/icon.svg");
await copyFile(".nojekyll", "dist/.nojekyll");

console.log("🌈 Packed into dist/ — ready to host.");
