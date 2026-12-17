/** Bundles the screens, copies the two typefaces, and imports seed/ into data/pristine.db. */
import { rmSync, mkdirSync, copyFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { importSeed } from "../server/importer";

const root = join(import.meta.dir, "..");
const dist = join(root, "dist");
rmSync(dist, { recursive: true, force: true });
mkdirSync(join(dist, "assets"), { recursive: true });

const out = await Bun.build({
  entrypoints: [join(root, "web/src/main.tsx")],
  outdir: join(dist, "assets"),
  target: "browser",
  minify: true,
  sourcemap: "none",
  splitting: true,
  naming: { entry: "app.[ext]", chunk: "[name]-[hash].[ext]" },
  publicPath: "/assets/",
  define: { "process.env.NODE_ENV": '"production"' },
});
if (!out.success) {
  for (const log of out.logs) console.error(log);
  process.exit(1);
}

const css = await Bun.build({
  entrypoints: [join(root, "web/src/styles.css")],
  outdir: join(dist, "assets"),
  minify: true,
  external: ["/assets/*"],
});
if (!css.success) {
  for (const log of css.logs) console.error(log);
  process.exit(1);
}

const fonts: [string, string][] = [
  ["@fontsource-variable/inter/files/inter-latin-wght-normal.woff2", "inter-latin.woff2"],
  ["@fontsource-variable/inter/files/inter-latin-ext-wght-normal.woff2", "inter-latin-ext.woff2"],
  ["@fontsource-variable/source-serif-4/files/source-serif-4-latin-wght-normal.woff2", "serif-latin.woff2"],
  ["@fontsource-variable/source-serif-4/files/source-serif-4-latin-ext-wght-normal.woff2", "serif-latin-ext.woff2"],
];
for (const [from, to] of fonts) copyFileSync(join(root, "node_modules", from), join(dist, "assets", to));

const version = Date.now().toString(36);
writeFileSync(
  join(dist, "index.html"),
  `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Harbor &amp; Pine · Claims</title>
<link rel="icon" href="/assets/mark.svg" type="image/svg+xml">
<link rel="preload" href="/assets/inter-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/serif-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/styles.css?v=${version}">
</head>
<body>
<div id="root"></div>
<script type="module" src="/assets/app.js?v=${version}"></script>
</body>
</html>
`,
);
writeFileSync(
  join(dist, "assets", "mark.svg"),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#1d5c49"/><path d="M16 4.5l5 7h-2.6l4.3 6h-5v3.2h-3.4v-3.2h-5l4.3-6H11z" fill="#f4f3ee"/><path d="M5 24.2c2.2 0 2.2 1.4 4.4 1.4s2.2-1.4 4.4-1.4 2.2 1.4 4.4 1.4 2.2-1.4 4.4-1.4 2.2 1.4 4.4 1.4" fill="none" stroke="#9fd0c0" stroke-width="1.6" stroke-linecap="round"/></svg>`,
);

// A fresh import: the working copy is made from it the first time the server runs,
// and is left alone after that. Building again must not lose anybody's work.
const data = join(root, "data");
importSeed(join(data, "pristine.db"));
console.log("Built dist/ and data/pristine.db");
if (existsSync(join(data, "portal.db"))) console.log("data/portal.db holds the work done so far and was kept. Delete it to start again from seed/.");
