// Static sanity checks on the deliverables (no GPU needed).
const fs = require('fs'), path = require('path');
const root = __dirname;
for (const f of ['build', 'run', 'README.md', 'index.html', 'page.js', 'audio.js', 'server.js', 'scene.glsl']) {
  if (!fs.existsSync(path.join(root, f))) { console.error('missing: ' + f); process.exit(1); }
}
const src = fs.readFileSync(path.join(root, 'scene.glsl'), 'utf8');
const code = src.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
for (const [o, c] of [['{', '}'], ['(', ')'], ['[', ']']]) {
  const a = code.split(o).length - 1, b = code.split(c).length - 1;
  if (a !== b) { console.error(`scene.glsl: unbalanced ${o}${c} (${a} vs ${b})`); process.exit(1); }
}
for (const s of ['uniform vec2  uRes', 'uniform float uTime', 'uniform vec4  uPtr', 'out vec4 outColor']) {
  if (!src.includes(s)) { console.error('scene.glsl: expected "' + s + '"'); process.exit(1); }
}
for (const f of fs.readdirSync(root)) {
  const st = fs.statSync(path.join(root, f));
  if (st.isDirectory() && f === 'node_modules') { console.error('node_modules must not be turned in'); process.exit(1); }
}
console.log('files ok, shader balanced');
