import { build } from "esbuild";
import { copyFileSync, mkdirSync, rmSync } from "node:fs";
rmSync("dist", { recursive: true, force: true }); mkdirSync("dist");
await build({ entryPoints: ["src/app/main.tsx"], bundle: true, minify: true, format: "iife", target: "chrome120", jsx: "automatic", jsxImportSource: "preact", outfile: "dist/app.js", legalComments: "none" });
await build({ entryPoints: ["src/app/app.css"], bundle: true, minify: true, external: ["*.woff2"], outfile: "dist/app.css" });
for (const [a, b] of [["src/app/index.html", "index.html"], ["src/app/icon.svg", "icon.svg"], ["src/fonts/besley-latin-wght-normal.woff2", "besley.woff2"], ["src/fonts/source-sans-3-latin-wght-normal.woff2", "source-sans-3.woff2"], ["src/fonts/besley-LICENSE.txt", "besley-LICENSE.txt"], ["src/fonts/source-sans-3-LICENSE.txt", "source-sans-3-LICENSE.txt"]]) copyFileSync(a, "dist/" + b);
console.log("built dist/");
