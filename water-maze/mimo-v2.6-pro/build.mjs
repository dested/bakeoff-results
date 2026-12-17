import { build } from "esbuild";
import { mkdirSync, copyFileSync, writeFileSync, readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const dist = join(__dirname, "dist");

mkdirSync(dist, { recursive: true });

await build({
  entryPoints: [join(__dirname, "src/main.jsx")],
  bundle: true,
  minify: true,
  sourcemap: false,
  target: ["chrome120"],
  format: "iife",
  outfile: join(dist, "app.js"),
  loader: { ".jsx": "jsx", ".js": "jsx" },
  define: { "process.env.NODE_ENV": '"production"' },
});

copyFileSync(join(__dirname, "index.html"), join(dist, "index.html"));

console.log("Build complete -> dist/");
