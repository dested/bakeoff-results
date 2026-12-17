const { build } = require('esbuild');
const fs = require('fs');
const path = require('path');

const root = __dirname;
const srcDir = path.join(root, 'src');
const outDir = path.join(root, 'dist');

const CSS_TAG = '<link rel="stylesheet" href="styles.css">';
const JS_TAG = '<script src="app.js"></script>';

async function main() {
  const css = await build({
    entryPoints: [path.join(srcDir, 'styles.css')],
    bundle: true,
    minify: true,
    write: false,
    logLevel: 'silent'
  });
  const js = await build({
    entryPoints: [path.join(srcDir, 'app.js')],
    bundle: true,
    minify: true,
    format: 'iife',
    target: ['es2019'],
    write: false,
    logLevel: 'silent'
  });

  const cssText = css.outputFiles[0].text;
  const jsText = js.outputFiles[0].text;
  if (jsText.includes('</script')) throw new Error('bundled JS contains a script-closing sequence');

  let html = fs.readFileSync(path.join(srcDir, 'index.html'), 'utf8');
  if (!html.includes(CSS_TAG)) throw new Error('src/index.html: stylesheet tag not found');
  if (!html.includes(JS_TAG)) throw new Error('src/index.html: script tag not found');
  html = html.replace(CSS_TAG, '<style>' + cssText + '</style>');
  html = html.replace(JS_TAG, '<script>' + jsText + '</script>');

  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, 'index.html');
  fs.writeFileSync(outFile, html);

  const kb = (n) => (n / 1024).toFixed(1) + ' KB';
  const total = Buffer.byteLength(html);
  console.log('built dist/index.html  ' + kb(total) + ' total  (css ' + kb(Buffer.byteLength(cssText)) + ', js ' + kb(Buffer.byteLength(jsText)) + ')');
}

main().catch((err) => {
  console.error(err && err.message ? err.message : err);
  process.exit(1);
});