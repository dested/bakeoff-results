import { chromium } from 'playwright-core';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
for (const args of [[], ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'], ['--use-gl=egl']]) {
  try {
    const b = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', ...args] });
    const p = await b.newPage({ viewport: { width: 800, height: 600 } });
    const info = await p.evaluate(() => {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2');
      if (!gl) return { ok: false };
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      return { ok: true, renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) };
    });
    console.log(JSON.stringify(args), info);
    await b.close();
  } catch (e) { console.log(JSON.stringify(args), 'ERR', e.message.slice(0,200)); }
}
