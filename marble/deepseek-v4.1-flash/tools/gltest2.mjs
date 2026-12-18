import { chromium } from 'playwright-core';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
for (const headless of [false, true]) {
  for (const args of [['--use-gl=angle','--use-angle=gl'], ['--use-gl=desktop'], ['--use-vulkan','--enable-features=Vulkan'], ['--use-angle=vulkan','--enable-features=Vulkan','--ignore-gpu-blocklist']]) {
    try {
      const b = await chromium.launch({ executablePath: exe, headless, args: ['--no-sandbox', ...args], env: { ...process.env, DISPLAY: ':61' } });
      const p = await b.newPage({ viewport: { width: 800, height: 600 } });
      const info = await p.evaluate(() => {
        const c = document.createElement('canvas'); const gl = c.getContext('webgl2');
        if (!gl) return { ok: false };
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        return { ok: true, renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) };
      });
      console.log(headless ? 'headless' : 'headed', JSON.stringify(args), info.renderer || info);
      await b.close();
    } catch (e) { console.log(headless ? 'headless' : 'headed', JSON.stringify(args), 'ERR', e.message.split('\n')[0].slice(0,160)); }
  }
}
