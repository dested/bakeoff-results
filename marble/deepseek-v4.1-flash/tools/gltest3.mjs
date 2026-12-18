import { chromium } from 'playwright-core';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
for (const args of [
  ['--no-sandbox','--autoplay-policy=no-user-gesture-required','--ignore-gpu-blocklist','--use-angle=vulkan','--enable-features=Vulkan'],
  ['--no-sandbox','--ignore-gpu-blocklist','--use-angle=vulkan','--enable-features=Vulkan'],
  ['--no-sandbox','--use-angle=vulkan','--enable-features=Vulkan','--ignore-gpu-blocklist'],
]) {
  const b = await chromium.launch({ executablePath: exe, headless: true, args, env: { ...process.env, DISPLAY: ':61' } });
  const p = await b.newPage({ viewport: { width: 800, height: 600 } });
  const info = await p.evaluate(() => {
    const c = document.createElement('canvas'); const gl = c.getContext('webgl2');
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const a = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'x';
    const c2 = document.createElement('canvas'); const gl2 = c2.getContext('webgl2', {antialias:true, powerPreference:'high-performance', stencil:false});
    return { a, b: gl2 ? gl2.getParameter(gl2.RENDERER) : 'none' };
  });
  console.log(JSON.stringify(args.slice(1,3)), info);
  await b.close();
}
